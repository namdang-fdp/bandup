"""Amazon Polly over real sockets."""

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest
from fake_azure import closed_port, dropping_server, http_server
from starlette.requests import Request
from starlette.responses import Response

from bandup_ai.aws_speech import PollyReader
from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    SpeechText,
)

SECRET = "hidden-secret"
SPEECH = SpeechText("I <b>love</b> my parents & the lake.", "Joanna")


def polly(url: str) -> PollyReader:
    return PollyReader("ap-southeast-1", "AKIDEXAMPLE", SECRET, url=url)


@asynccontextmanager
async def answering(
    status: int, body: bytes, kind: str = "audio/mpeg"
) -> AsyncIterator[tuple[PollyReader, list[tuple[Request, bytes]]]]:
    asked: list[tuple[Request, bytes]] = []

    async def answer(request: Request) -> Response:
        asked.append((request, await request.body()))
        return Response(body, status, media_type=kind)

    async with http_server(answer) as url:
        adapter = polly(url)
        try:
            yield adapter, asked
        finally:
            await adapter.close()


async def test_polly_reads_plain_text_with_a_neural_voice(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "FROM_THE_MACHINE")
    monkeypatch.setenv("AWS_SESSION_TOKEN", "FROM_THE_MACHINE")
    async with answering(200, b"mp3") as (adapter, asked):
        assert await adapter.synthesize(SPEECH) == b"mp3"
    [(request, sent)] = asked
    assert request.url.path == "/v1/speech"
    assert "AKIDEXAMPLE" in request.headers["authorization"]
    assert "x-amz-security-token" not in request.headers
    assert json.loads(sent) == {
        "Engine": "neural",
        "VoiceId": "Joanna",
        "TextType": "text",
        "Text": SPEECH.text,
        "OutputFormat": "mp3",
    }


@pytest.mark.parametrize(
    ("status", "name", "kind"),
    [
        (400, "ThrottlingException", ProviderUnavailable),
        # The key may only listen until the owner has added polly:SynthesizeSpeech.
        (403, "AccessDeniedException", ProviderUnavailable),
        (400, "UnrecognizedClientException", ProviderUnavailable),
        (400, "EngineNotSupportedException", ProviderUnclear),
        (500, "ServiceFailureException", ProviderUnclear),
    ],
)
async def test_errors_of_polly(
    status: int, name: str, kind: type[ProviderError], caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO")
    body = json.dumps({"__type": name, "message": "SECRET WORDS"}).encode()
    async with answering(status, body, "application/json") as (adapter, asked):
        with pytest.raises(ProviderError) as error:
            await adapter.synthesize(SPEECH)
    assert type(error.value) is kind
    # Whoever repeats a call has to write it into the ledger.
    assert len(asked) == 1
    for secret in ("SECRET WORDS", SECRET, "AKIDEXAMPLE", "parents"):
        assert secret not in str(error.value) + caplog.text


async def test_polly_is_told_how_to_say_a_word() -> None:
    async with answering(200, b"mp3") as (adapter, asked):
        await adapter.synthesize(SpeechText("R&D <x>", "Amy", ipa='ˈɹɛkɔːd"'))
    [(_, sent)] = asked
    assert json.loads(sent) == {
        "Engine": "neural",
        "VoiceId": "Amy",
        "TextType": "ssml",
        "Text": (
            '<speak><phoneme alphabet="ipa" ph=\'ˈɹɛkɔːd"\'>R&amp;D &lt;x&gt;</phoneme></speak>'
        ),
        "OutputFormat": "mp3",
    }


async def test_nothing_to_hear_is_no_answer() -> None:
    async with answering(200, b"") as (adapter, _):
        with pytest.raises(ProviderUnclear):
            await adapter.synthesize(SPEECH)
        with pytest.raises(ProviderRejected):
            await adapter.synthesize(SpeechText("Hello.", "Joanna", "pcm"))


async def test_polly_is_away() -> None:
    adapter = polly(closed_port())
    with pytest.raises(ProviderUnavailable):
        await adapter.synthesize(SPEECH)
    await adapter.close()
    async with dropping_server() as url:
        adapter = polly(url)
        with pytest.raises(ProviderUnclear):
            await adapter.synthesize(SPEECH)
        await adapter.close()
