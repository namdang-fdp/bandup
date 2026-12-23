import asyncio
import gc
import time
from collections.abc import AsyncIterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, suppress
from typing import Any

import pytest
from azure.cognitiveservices.speech import SpeechRecognizer
from fake_azure import SpeechServer, speech_server

from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    Word,
)

KEY = "SECRET-KEY"
SECOND = bytes(32_000)
TICKS = 10_000  # per millisecond


def phrase(text: str, start_ms: int, error: str = "None") -> dict[str, Any]:
    time_ = {"Offset": start_ms * TICKS, "Duration": 500 * TICKS}
    return {
        "Id": "1",
        "RecognitionStatus": "Success",
        "DisplayText": f"{text}.",
        **time_,
        "NBest": [
            {
                "Confidence": 0.9,
                "Lexical": text,
                "ITN": text,
                "MaskedITN": text,
                "Display": f"{text}.",
                "PronunciationAssessment": {
                    "AccuracyScore": 91.0,
                    "FluencyScore": 82.0,
                    "PronScore": 88.0,
                },
                "Words": [
                    {
                        "Word": text,
                        **time_,
                        "PronunciationAssessment": {"AccuracyScore": 73.0, "ErrorType": error},
                    }
                ],
            }
        ],
    }


def silence(status: str) -> dict[str, Any]:
    return {"Id": "1", "RecognitionStatus": status, "Offset": 0, "Duration": 1000 * TICKS}


@asynccontextmanager
async def connected(url: str) -> AsyncIterator[AzureSpeech]:
    speech = AzureSpeech("southeastasia", KEY, stt_url=url)
    try:
        yield speech
    finally:
        await speech.close()


async def hear(
    mode: int | str | list[dict[str, Any]], pcm: bytes = SECOND
) -> tuple[tuple[Segment, ...], SpeechServer]:
    async with (
        asyncio.timeout(20),
        speech_server(mode) as server,
        connected(server.url) as azure,
    ):
        return await azure.transcribe(pcm), server


async def test_segments() -> None:
    segments, server = await hear([phrase("hello", 1000), phrase("wold", 2000, "Mispronunciation")])
    assert segments == (
        Segment("hello.", 1000, 500, 91, 82, (Word("hello", 1000, 500, 73, None),)),
        Segment("wold.", 2000, 500, 91, 82, (Word("wold", 2000, 500, 73, "Mispronunciation"),)),
    )
    assert server.keys == {KEY}


async def test_all_audio_arrives() -> None:
    _, server = await hear([phrase("hello", 0)], SECOND * 3)
    # The SDK adds a WAV header.
    assert 0 <= server.audio_bytes - 3 * len(SECOND) < 100


async def test_asks_for_unscripted_pronunciation_by_word() -> None:
    _, server = await hear([phrase("hello", 0)])
    detection = server.contexts[0]["phraseDetection"]
    assert detection["language"] == "en-US"
    asked = detection["enrichment"]["pronunciationAssessment"]
    assert (asked["granularity"], asked["gradingSystem"]) == ("Word", "HundredMark")
    assert not asked.get("referenceText")
    assert not asked.get("enableProsodyAssessment")
    assert "WordTimings" in server.contexts[0]["phraseOutput"]["detailed"]["options"]


@pytest.mark.parametrize("status", ["InitialSilenceTimeout", "NoMatch"])
async def test_silence(status: str) -> None:
    assert (await hear([silence(status)]))[0] == ()


async def test_a_phrase_without_words_is_silence() -> None:
    empty = phrase("", 0) | {"DisplayText": "", "NBest": []}
    segments, _ = await hear([empty, phrase("hello", 1000)])
    assert [segment.text for segment in segments] == ["hello."]


async def test_an_unreadable_cancellation_is_not_a_result(monkeypatch: pytest.MonkeyPatch) -> None:
    def broken(_: Any) -> None:
        raise AttributeError("changed SDK")

    monkeypatch.setattr("bandup_ai.azure_speech._failure", broken)
    with pytest.raises(ProviderUnclear):
        await hear([phrase("hello", 0)])


async def test_two_answers_at_once_do_not_mix() -> None:
    async with (
        speech_server([phrase("one", 0)]) as first,
        speech_server([phrase("two", 0)]) as second,
        connected(first.url) as a,
        connected(second.url) as b,
    ):
        one, two = await asyncio.gather(a.transcribe(SECOND), b.transcribe(SECOND))
    assert ([s.text for s in one], [s.text for s in two]) == (["one."], ["two."])


@pytest.mark.parametrize(
    ("mode", "kind", "code"),
    [
        (401, ProviderUnavailable, "AuthenticationFailure"),
        (403, ProviderUnavailable, "AuthenticationFailure"),
        (429, ProviderUnavailable, "TooManyRequests"),
        (400, ProviderRejected, "BadRequest"),
        (500, ProviderUnclear, "ServiceError"),
        (503, ProviderUnclear, "ServiceUnavailable"),
    ],
)
async def test_errors(
    mode: int, kind: type[ProviderError], code: str, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("DEBUG")
    with pytest.raises(kind) as error:
        await hear(mode)
    assert error.value.code == code
    # The fake server logs what it receives.
    ours = [r.getMessage() for r in caplog.records if not r.name.startswith("websockets")]
    assert "SECRET" not in f"{error.value!r} {ours}"


async def test_a_dropped_connection_may_be_charged() -> None:
    with pytest.raises(ProviderUnclear):
        await hear("drop")


@pytest.mark.parametrize("mode", ["drop-429", "drop-401"])
async def test_a_refused_reconnection_may_be_charged(mode: str) -> None:
    with pytest.raises(ProviderUnclear):
        await hear(mode)


async def test_a_refused_connection_counts_as_unclear() -> None:
    async with connected("ws://127.0.0.1:1/speech") as azure:
        with pytest.raises(ProviderUnclear, match="ConnectionFailure"):
            await azure.transcribe(SECOND)


async def test_a_hanging_service_does_not_hold_the_caller() -> None:
    # Database and model calls look up host names in the default thread pool.
    asyncio.get_running_loop().set_default_executor(ThreadPoolExecutor(1))
    async with speech_server("hang") as server:
        azure = AzureSpeech("southeastasia", KEY, stt_url=server.url)
        started = time.monotonic()
        with pytest.raises(TimeoutError):
            async with asyncio.timeout(0.5):
                await azure.transcribe(SECOND)
        await asyncio.sleep(0.1)
        await asyncio.to_thread(int)
        assert time.monotonic() - started < 1.5
    await azure.close()


@pytest.mark.parametrize("mode", [401, [], "hang"])
async def test_nothing_of_the_sdk_outlives_a_call(mode: Any) -> None:
    """A recognizer that is destroyed while Python exits blocks the exit forever."""
    async with speech_server(mode) as server, connected(server.url) as azure:
        with suppress(ProviderError, TimeoutError):
            async with asyncio.timeout(1):
                await azure.transcribe(SECOND)
    alive = [o for o in gc.get_objects() if type(o) is SpeechRecognizer]
    assert alive == []
