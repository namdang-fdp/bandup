"""Azure Speech: text to speech over REST."""

from xml.sax.saxutils import escape, quoteattr

import httpx2

from bandup_ai.providers import ProviderUnclear, SpeechText, http_error, post

FORMATS = {"mp3": "audio-24khz-96kbitrate-mono-mp3", "pcm": "raw-16khz-16bit-mono-pcm"}


class AzureSpeech:
    def __init__(self, region: str, key: str, *, tts_url: str | None = None) -> None:
        self._tts_url = tts_url or f"https://{region}.tts.speech.microsoft.com"
        self._client = httpx2.AsyncClient(
            headers={"Ocp-Apim-Subscription-Key": key},
            # The operation runner limits the whole call.
            timeout=httpx2.Timeout(None, connect=5),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def synthesize(self, speech: SpeechText) -> bytes:
        ssml = (
            '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'
            f"<voice name={quoteattr(speech.voice)}>{escape(speech.text)}</voice></speak>"
        )
        response = await post(
            self._client,
            f"{self._tts_url}/cognitiveservices/v1",
            content=ssml.encode(),
            headers={
                "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": FORMATS[speech.format],
            },
        )
        if response.status_code != 200:
            raise http_error(response.status_code)
        if not response.content:
            raise ProviderUnclear("EMPTY")
        return response.content
