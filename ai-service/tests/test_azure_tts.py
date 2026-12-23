from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from xml.etree import ElementTree

import pytest
from fake_azure import closed_port, http_server
from starlette.requests import Request
from starlette.responses import Response

from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    SpeechText,
)

KEY = "SECRET-KEY"
VOICE = "en-US-JennyNeural"


class Speaker:
    def __init__(self, status: int = 200, body: bytes = b"AUDIO") -> None:
        self.status = status
        self.body = body
        self.requests: list[tuple[dict[str, str], bytes]] = []

    async def handle(self, request: Request) -> Response:
        self.requests.append((dict(request.headers), await request.body()))
        return Response(self.body, self.status)


@asynccontextmanager
async def connected(url: str) -> AsyncIterator[AzureSpeech]:
    speech = AzureSpeech("southeastasia", KEY, tts_url=url)
    try:
        yield speech
    finally:
        await speech.close()


async def say(server: Speaker, speech: SpeechText) -> bytes:
    async with http_server(server.handle) as url, connected(url) as azure:
        return await azure.synthesize(speech)


async def test_text_is_spoken_as_written() -> None:
    server = Speaker()
    text = 'Tom & "Ann" <3 tiếng Việt'
    assert await say(server, SpeechText(text, VOICE)) == b"AUDIO"
    [(headers, body)] = server.requests
    assert headers["ocp-apim-subscription-key"] == KEY
    assert headers["content-type"] == "application/ssml+xml"
    assert headers["x-microsoft-outputformat"] == "audio-24khz-96kbitrate-mono-mp3"
    [voice] = ElementTree.fromstring(body)  # noqa: S314
    assert (voice.get("name"), voice.text) == (VOICE, text)


async def test_pcm_matches_what_transcription_needs() -> None:
    server = Speaker()
    await say(server, SpeechText("hi", VOICE, "pcm"))
    assert server.requests[0][0]["x-microsoft-outputformat"] == "raw-16khz-16bit-mono-pcm"


async def test_a_voice_cannot_add_markup() -> None:
    server = Speaker()
    await say(server, SpeechText("hi", 'x"><break/>'))
    [voice] = ElementTree.fromstring(server.requests[0][1])  # noqa: S314
    assert (voice.get("name"), len(voice)) == ('x"><break/>', 0)


@pytest.mark.parametrize(
    ("status", "kind"),
    [
        (401, ProviderUnavailable),
        (403, ProviderUnavailable),
        (429, ProviderUnavailable),
        (400, ProviderRejected),
        (415, ProviderRejected),
        (502, ProviderUnclear),
        (503, ProviderUnclear),
    ],
)
async def test_errors(
    status: int, kind: type[ProviderError], caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("DEBUG")
    server = Speaker(status, b"SECRET TEXT " + KEY.encode())
    with pytest.raises(kind) as error:
        await say(server, SpeechText("SECRET TEXT", VOICE))
    assert error.value.code == f"HTTP_{status}"
    assert len(server.requests) == 1
    assert "SECRET" not in caplog.text


async def test_no_audio_is_not_a_result() -> None:
    with pytest.raises(ProviderUnclear, match="EMPTY"):
        await say(Speaker(200, b""), SpeechText("hi", VOICE))


async def test_a_refused_connection_is_free() -> None:
    async with connected(closed_port()) as azure:
        with pytest.raises(ProviderUnavailable, match="CONNECT"):
            await azure.synthesize(SpeechText("hi", VOICE))
