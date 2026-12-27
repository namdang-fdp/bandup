import gc
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any
from xml.etree import ElementTree

import pytest
from azure.cognitiveservices.speech import SpeechSynthesizer
from fake_azure import voice_server

from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    SpeechText,
    SpokenWord,
    Viseme,
    Voiced,
)

VOICE = "en-GB-SoniaNeural"
TICKS = 10_000


def viseme(number: int, at_ms: int) -> dict[str, Any]:
    return {"Type": "Viseme", "Data": {"Offset": at_ms * TICKS, "VisemeId": number}}


def word(text: str, at_ms: int, kind: str = "WordBoundary") -> dict[str, Any]:
    return {
        "Type": "WordBoundary",
        "Data": {
            "Offset": at_ms * TICKS,
            "Duration": 250 * TICKS,
            "text": {"Text": text, "Length": len(text), "BoundaryType": kind},
        },
    }


@asynccontextmanager
async def connected(url: str) -> AsyncIterator[AzureSpeech]:
    speech = AzureSpeech("southeastasia", "SECRET-KEY", voice_url=url)
    try:
        yield speech
    finally:
        await speech.close()


async def test_sound_comes_with_mouth_shapes_and_words() -> None:
    told = [
        viseme(0, 50),
        viseme(4, 100),
        word("Hello", 100),
        word(".", 350, "PunctuationBoundary"),
    ]
    async with voice_server([b"ONE", b"TWO"], told) as server, connected(server.url) as azure:
        voiced = await azure.voice(SpeechText('Hello <you> & "me".', VOICE))
    assert voiced == Voiced(
        b"ONETWO", (Viseme(0, 50), Viseme(4, 100)), (SpokenWord("Hello", 100, 250),)
    )
    [asked] = ElementTree.fromstring(server.ssml[0])  # noqa: S314
    assert (asked.get("name"), asked.text) == (VOICE, 'Hello <you> & "me".')
    assert server.formats == ["audio-24khz-48kbitrate-mono-mp3"]


async def test_silence_is_not_a_result() -> None:
    async with voice_server([], []) as server, connected(server.url) as azure:
        with pytest.raises(ProviderUnclear):
            await azure.voice(SpeechText("Hello", VOICE))


@pytest.mark.parametrize(
    ("status", "kind"),
    [(401, ProviderUnavailable), (429, ProviderUnavailable), (400, ProviderRejected)],
)
async def test_errors(
    status: int, kind: type[ProviderError], caplog: pytest.LogCaptureFixture
) -> None:
    async with voice_server([], [], status) as server, connected(server.url) as azure:
        with pytest.raises(kind) as error:
            await azure.voice(SpeechText("PRIVATE", VOICE))
    ours = [r.getMessage() for r in caplog.records if not r.name.startswith("websockets")]
    assert "SECRET" not in f"{error.value!r} {ours}"


async def test_nothing_of_the_sdk_outlives_a_call() -> None:
    async with voice_server([b"ONE"], []) as server, connected(server.url) as azure:
        await azure.voice(SpeechText("Hello", VOICE))
    assert [o for o in gc.get_objects() if type(o) is SpeechSynthesizer] == []
