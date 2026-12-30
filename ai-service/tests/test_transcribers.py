"""Those who hear listening clips, over real sockets."""

import asyncio
import io
import json
import os
from base64 import b64decode
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from email import message_from_bytes
from typing import Any

import av
import pytest
from fake_azure import closed_port, dropping_server, http_server
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from test_media import tone

from bandup_ai import aws_speech
from bandup_ai.aws_speech import AwsSpeech
from bandup_ai.groq_speech import GroqSpeech
from bandup_ai.providers import (
    ProviderError,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    Transcriber,
    Word,
    flac,
    one_segment,
)

SECRET = "hidden-secret"


def samples(sound: bytes) -> bytes:
    with av.open(io.BytesIO(sound), "r") as file:
        assert file.format.name == "flac"
        [stream] = file.streams.audio
        assert (stream.codec_context.rate, stream.codec_context.channels) == (16_000, 1)
        return b"".join(
            bytes(frame.planes[0])[: 2 * frame.samples] for frame in file.decode(audio=0)
        )


def test_flac_loses_nothing() -> None:
    sound = tone(2.3)
    small = flac(sound)
    assert samples(small) == sound
    assert len(small) < len(sound)


def test_ten_minutes_fit_into_a_request() -> None:
    # Noise, which hardly shrinks.
    noise = os.urandom(32_000) * 600
    assert len(flac(noise)) < 25_000_000


def test_text_needs_the_times_of_its_words() -> None:
    assert one_segment(" ", []) == ()
    with pytest.raises(ValueError):
        one_segment("Hello.", [])


@asynccontextmanager
async def vendor(
    build: Callable[[str], Any], status: int, body: bytes
) -> AsyncIterator[tuple[Transcriber, list[tuple[Request, bytes]]]]:
    asked: list[tuple[Request, bytes]] = []

    async def answer(request: Request) -> Response:
        asked.append((request, await request.body()))
        return Response(body, status)

    async with http_server(answer) as url:
        adapter = build(url)
        try:
            yield adapter, asked
        finally:
            await adapter.close()


def aws(url: str) -> AwsSpeech:
    return AwsSpeech("ap-south-1", "AKIDEXAMPLE", SECRET, url=url)


def transcript(text: str, *items: dict[str, Any]) -> bytes:
    results = {"Transcript": text, "Items": list(items)}
    return json.dumps({"TranscriptResponse": {"Results": results}}).encode()


async def test_aws_hears_words_with_their_times(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "FROM_THE_MACHINE")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "FROM_THE_MACHINE")
    monkeypatch.setenv("AWS_SESSION_TOKEN", "FROM_THE_MACHINE")
    answer = transcript(
        "Hello, 100 people.",
        {"Content": "Hello", "StartTime": 0.5, "EndTime": 0.98},
        {"Content": ","},
        {"Content": "100", "StartTime": 1.0, "EndTime": 1.5},
        {"Content": "people", "StartTime": 1.6, "EndTime": 2.004},
        {"Content": "."},
    )
    sound = tone(2.5)
    async with vendor(aws, 200, answer) as (adapter, asked):
        heard = await adapter.transcribe(sound)
    words = (
        Word("Hello", 500, 480, None, None),
        Word("100", 1000, 500, None, None),
        Word("people", 1600, 404, None, None),
    )
    assert heard == (Segment("Hello, 100 people.", 500, 1504, None, None, words),)
    [(request, sent)] = asked
    assert request.headers["x-amz-target"] == "Transcribe.TranscribeAudio"
    assert "AKIDEXAMPLE" in request.headers["authorization"]
    assert "x-amz-security-token" not in request.headers
    body = json.loads(sent)
    assert body.keys() == {"Media", "Language"}
    assert body["Language"] == "en"
    assert samples(b64decode(body["Media"]["MediaBytes"])) == sound


async def test_aws_gives_up_sooner_on_a_short_line(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(aws_speech, "SHORT_READ_SECONDS", 0.2)

    async def slow(_: Request) -> Response:
        await asyncio.sleep(0.6)
        return Response(transcript(""), 200)

    async with http_server(slow) as url:
        adapter = aws(url)
        try:
            with pytest.raises(ProviderUnclear, match="TIMEOUT"):
                await adapter.transcribe(bytes(15 * 32_000))
            assert await adapter.transcribe(bytes(15 * 32_000 + 2)) == ()
        finally:
            await adapter.close()


async def test_aws_hears_nobody() -> None:
    async with vendor(aws, 200, transcript("")) as (adapter, _):
        assert await adapter.transcribe(bytes(32_000)) == ()


def refused(name: str) -> bytes:
    return json.dumps({"__type": name, "message": "SECRET WORDS"}).encode()


@pytest.mark.parametrize(
    ("status", "body", "kind", "code"),
    [
        (429, refused("LimitExceededException"), ProviderUnavailable, "LimitExceededException"),
        (400, refused("ThrottlingException"), ProviderUnavailable, "ThrottlingException"),
        (
            400,
            refused("UnrecognizedClientException"),
            ProviderUnavailable,
            "UnrecognizedClientException",
        ),
        (400, refused("AccessDeniedException"), ProviderUnavailable, "AccessDeniedException"),
        (403, refused("SomethingNew"), ProviderUnavailable, "HTTP_403"),
        (400, refused("BadRequestException"), ProviderUnclear, "HTTP_400"),
        (500, refused("InternalFailureException"), ProviderUnclear, "HTTP_500"),
        (503, b"<html>", ProviderUnclear, None),
        (200, b"nonsense", ProviderUnclear, None),
        (200, b"{}", ProviderUnclear, "UNREADABLE"),
        (200, transcript("Words without times."), ProviderUnclear, "UNREADABLE"),
    ],
)
async def test_errors_of_aws(
    status: int,
    body: bytes,
    kind: type[ProviderError],
    code: str | None,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level("INFO")
    async with vendor(aws, status, body) as (adapter, asked):
        with pytest.raises(ProviderError) as error:
            await adapter.transcribe(tone(1))
    assert type(error.value) is kind
    assert code is None or error.value.code == code
    # Whoever repeats a call has to write it into the ledger.
    assert len(asked) == 1
    for secret in ("SECRET WORDS", SECRET, "AKIDEXAMPLE"):
        assert secret not in str(error.value) + caplog.text


async def test_aws_cannot_be_reached() -> None:
    adapter = aws(closed_port())
    with pytest.raises(ProviderUnavailable):
        await adapter.transcribe(tone(1))
    await adapter.close()


async def test_aws_hangs_up() -> None:
    async with dropping_server() as url:
        adapter = aws(url)
        with pytest.raises(ProviderUnclear):
            await adapter.transcribe(tone(1))
        await adapter.close()


def groq(url: str) -> GroqSpeech:
    return GroqSpeech(SECRET, url=url)


async def test_groq_hears_words_with_their_times() -> None:
    sound = tone(2.5)
    asked: list[Any] = []

    async def answer(request: Request) -> Response:
        head = f"Content-Type: {request.headers['content-type']}\r\n\r\n".encode()
        fields: dict[Any, Any] = {
            part.get_param("name", header="content-disposition"): part.get_payload(decode=True)
            for part in message_from_bytes(head + await request.body()).walk()
            if not part.is_multipart()
        }
        assert samples(fields.pop("file")) == sound
        asked.append((request.url.path, request.headers["authorization"], fields))
        return JSONResponse(
            {
                "text": " Hello, people.",
                "words": [
                    {"word": " Hello,", "start": 0.5, "end": 0.98},
                    {"word": "people.", "start": 1.6, "end": 2.004},
                ],
            }
        )

    async with http_server(answer) as url:
        adapter = groq(url)
        heard = await adapter.transcribe(sound)
        await adapter.close()
    words = (Word("Hello,", 500, 480, None, None), Word("people.", 1600, 404, None, None))
    assert heard == (Segment("Hello, people.", 500, 1504, None, None, words),)
    assert asked == [
        (
            "/openai/v1/audio/transcriptions",
            f"Bearer {SECRET}",
            {
                "model": b"whisper-large-v3",
                "language": b"en",
                "response_format": b"verbose_json",
                "timestamp_granularities[]": b"word",
            },
        )
    ]


async def test_groq_hears_nobody() -> None:
    async with vendor(groq, 200, b'{"text": "", "words": []}') as (adapter, _):
        assert await adapter.transcribe(bytes(32_000)) == ()


@pytest.mark.parametrize(
    ("status", "body", "kind", "code"),
    [
        (401, b"SECRET WORDS", ProviderUnavailable, "HTTP_401"),
        (403, b"SECRET WORDS", ProviderUnavailable, "HTTP_403"),
        (404, b"SECRET WORDS", ProviderUnavailable, "HTTP_404"),
        (429, b"SECRET WORDS", ProviderUnavailable, "HTTP_429"),
        (400, b"SECRET WORDS", ProviderUnclear, "HTTP_400"),
        (413, b"SECRET WORDS", ProviderUnclear, "HTTP_413"),
        (500, b"SECRET WORDS", ProviderUnclear, "HTTP_500"),
        (200, b"SECRET WORDS", ProviderUnclear, "UNREADABLE"),
        (200, b"{}", ProviderUnclear, "UNREADABLE"),
        (200, b'{"text": "SECRET WORDS"}', ProviderUnclear, "UNREADABLE"),
    ],
)
async def test_errors_of_groq(
    status: int,
    body: bytes,
    kind: type[ProviderError],
    code: str,
    caplog: pytest.LogCaptureFixture,
) -> None:
    caplog.set_level("INFO")
    async with vendor(groq, status, body) as (adapter, asked):
        with pytest.raises(ProviderError) as error:
            await adapter.transcribe(tone(1))
    assert (type(error.value), error.value.code) == (kind, code)
    assert len(asked) == 1
    for secret in ("SECRET WORDS", SECRET):
        assert secret not in str(error.value) + caplog.text


async def test_groq_cannot_be_reached() -> None:
    adapter = groq(closed_port())
    with pytest.raises(ProviderUnavailable):
        await adapter.transcribe(tone(1))
    await adapter.close()


async def test_groq_hangs_up() -> None:
    async with dropping_server() as url:
        adapter = groq(url)
        with pytest.raises(ProviderUnclear):
            await adapter.transcribe(tone(1))
        await adapter.close()
