"""Azure Speech: speech to text through the Speech SDK, text to speech over REST.

Only the SDK scores pronunciation in answers longer than 30 seconds.
"""

import asyncio
import json
from collections.abc import Callable
from contextlib import suppress
from typing import Any
from xml.sax.saxutils import escape, quoteattr

import azure.cognitiveservices.speech as sdk
import httpx2

from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    SpeechText,
    Word,
    http_error,
    post,
)

FORMATS = {"mp3": "audio-24khz-96kbitrate-mono-mp3", "pcm": "raw-16khz-16bit-mono-pcm"}


class AzureSpeech:
    def __init__(
        self, region: str, key: str, *, tts_url: str | None = None, stt_url: str | None = None
    ) -> None:
        self._recognition = (
            sdk.SpeechConfig(endpoint=stt_url, subscription=key)
            if stt_url
            else sdk.SpeechConfig(region=region, subscription=key)
        )
        self._recognition.speech_recognition_language = "en-US"
        self._recognition.request_word_level_timestamps()
        self._releasing: set[asyncio.Task[None]] = set()
        self._tts_url = tts_url or f"https://{region}.tts.speech.microsoft.com"
        self._client = httpx2.AsyncClient(
            headers={"Ocp-Apim-Subscription-Key": key},
            # The operation runner limits the whole call.
            timeout=httpx2.Timeout(None, connect=5),
        )

    async def close(self) -> None:
        await asyncio.gather(*self._releasing)
        await self._client.aclose()

    async def transcribe(self, pcm: bytes) -> tuple[Segment, ...]:
        error, phrases = await self._recognize(pcm)
        if error is not None:
            raise error
        try:
            return tuple(_segment(json.loads(phrase)) for phrase in phrases)
        except Exception:  # The message could quote the learner.
            raise ProviderUnclear("UNREADABLE") from None

    async def _recognize(self, pcm: bytes) -> tuple[ProviderError | None, list[str]]:
        loop = asyncio.get_running_loop()
        ended: asyncio.Future[ProviderError | None] = loop.create_future()
        phrases: list[str] = []

        def end(error: ProviderError | None) -> None:
            if not ended.done():
                ended.set_result(error)

        # The SDK calls these from its own thread, perhaps after the loop has closed.
        def heard(event: Any) -> None:
            if event.result.reason == sdk.ResultReason.RecognizedSpeech:
                phrases.append(event.result.json)

        def stopped(event: Any) -> None:
            with suppress(RuntimeError):
                loop.call_soon_threadsafe(end, _failure(event))

        audio = sdk.audio.PushAudioInputStream(sdk.audio.AudioStreamFormat(16000, 16, 1))
        # The only reference, so that a traceback cannot keep the recognizer alive. Destroying it
        # on the event loop blocks every request, and while Python exits it blocks forever.
        held = [self._recognizer(audio, heard, stopped)]

        def start() -> None:
            held[0].start_continuous_recognition_async().get()
            audio.write(pcm)
            audio.close()

        starting = asyncio.create_task(asyncio.to_thread(start))
        try:
            await asyncio.shield(starting)
            return await ended, phrases
        finally:
            releasing = asyncio.create_task(_release(held, starting))
            self._releasing.add(releasing)
            releasing.add_done_callback(self._releasing.discard)

    def _recognizer(
        self,
        audio: sdk.audio.PushAudioInputStream,
        heard: Callable[[Any], None],
        stopped: Callable[[Any], None],
    ) -> sdk.SpeechRecognizer:
        recognizer = sdk.SpeechRecognizer(self._recognition, sdk.audio.AudioConfig(stream=audio))
        sdk.PronunciationAssessmentConfig(
            grading_system=sdk.PronunciationAssessmentGradingSystem.HundredMark,
            granularity=sdk.PronunciationAssessmentGranularity.Word,
        ).apply_to(recognizer)
        recognizer.recognized.connect(heard)
        recognizer.canceled.connect(stopped)
        recognizer.session_stopped.connect(stopped)
        return recognizer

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


async def _release(held: list[sdk.SpeechRecognizer], starting: asyncio.Task[None]) -> None:
    """Destroy the recognizer in a worker thread: with a service that hangs it takes 10 seconds.

    Destroying it also stops it. Stopping it first would take another 10 seconds.
    """
    with suppress(Exception):
        await starting

    def destroy() -> None:
        # Waits for a callback that is still running, which also holds the recognizer.
        for signal in (held[0].recognized, held[0].canceled, held[0].session_stopped):
            signal.disconnect_all()
        held.clear()

    await asyncio.to_thread(destroy)


def _failure(event: Any) -> ProviderError | None:
    """The SDK connects up to 5 times by itself, but sends no audio until one succeeds."""
    details = getattr(event, "cancellation_details", None)
    if details is None or details.reason != sdk.CancellationReason.Error:
        return None
    codes = sdk.CancellationErrorCode
    # Never use details.error_details: it can quote the service.
    code = details.code
    if code in (codes.AuthenticationFailure, codes.Forbidden, codes.TooManyRequests):
        return ProviderUnavailable(code.name)
    if code == codes.BadRequest:
        return ProviderRejected(code.name)
    return ProviderUnclear(code.name)


def _segment(phrase: dict[str, Any]) -> Segment:
    best = phrase["NBest"][0]
    scores = best.get("PronunciationAssessment", {})
    return Segment(
        best["Display"],
        *_span(phrase),
        scores.get("AccuracyScore"),
        scores.get("FluencyScore"),
        tuple(_word(word) for word in best.get("Words", [])),
    )


def _word(word: dict[str, Any]) -> Word:
    scores = word.get("PronunciationAssessment", {})
    error = scores.get("ErrorType")
    return Word(
        word["Word"],
        *_span(word),
        scores.get("AccuracyScore"),
        None if error == "None" else error,
    )


def _span(item: dict[str, Any]) -> tuple[int, int]:
    """Offset and duration, from units of 100 nanoseconds to milliseconds."""
    return item["Offset"] // 10_000, item["Duration"] // 10_000
