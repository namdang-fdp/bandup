"""Azure Speech: speech to text through the Speech SDK, the rest over REST.

Only the SDK scores pronunciation in answers longer than 30 seconds.
"""

import asyncio
import base64
import io
import json
import threading
import wave
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor, wait
from contextlib import suppress
from typing import Any, NamedTuple
from xml.sax.saxutils import escape, quoteattr

import azure.cognitiveservices.speech as sdk
import httpx2

from bandup_ai.providers import (
    AssessedWord,
    Assessment,
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    Sound,
    SpeechText,
    Word,
    http_error,
    post,
)

# A recording without speech is an answer, not a failure.
NO_SPEECH = {"NoMatch", "InitialSilenceTimeout", "BabbleTimeout"}
FORMATS = {"mp3": "audio-24khz-96kbitrate-mono-mp3", "pcm": "raw-16khz-16bit-mono-pcm"}


class Recognition(NamedTuple):
    recognizer: sdk.SpeechRecognizer
    # Must stay alive to report that it connected.
    connection: sdk.Connection


class AzureSpeech:
    def __init__(
        self,
        region: str,
        key: str,
        *,
        tts_url: str | None = None,
        stt_url: str | None = None,
        assess_url: str | None = None,
    ) -> None:
        self._config = (
            sdk.SpeechConfig(endpoint=stt_url, subscription=key)
            if stt_url
            else sdk.SpeechConfig(region=region, subscription=key)
        )
        self._config.speech_recognition_language = "en-US"
        self._config.request_word_level_timestamps()
        # Not the default pool: calls that hang would hold up its host name lookups.
        self._threads = ThreadPoolExecutor(32, "speech")
        self._tts_url = tts_url or f"https://{region}.tts.speech.microsoft.com"
        self._assess_url = assess_url or f"https://{region}.stt.speech.microsoft.com"
        self._client = httpx2.AsyncClient(
            headers={"Ocp-Apim-Subscription-Key": key},
            # The operation runner limits the whole call.
            timeout=httpx2.Timeout(None, connect=5),
        )

    async def close(self) -> None:
        await self._client.aclose()
        await asyncio.to_thread(self._threads.shutdown)

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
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
            # Silence can also be a recognized phrase without text.
            if event.result.reason == sdk.ResultReason.RecognizedSpeech and event.result.text:
                phrases.append(event.result.json)

        def stopped(event: Any) -> None:
            try:
                error = _failure(event)
            except Exception as unexpected:
                error = ProviderUnclear(type(unexpected).__name__)
            if connected.is_set() and isinstance(error, ProviderUnavailable):
                # Refused while reconnecting: audio sent before that may be charged.
                error = ProviderUnclear(error.code)
            with suppress(RuntimeError):
                loop.call_soon_threadsafe(end, error)

        connected = threading.Event()
        audio = sdk.audio.PushAudioInputStream(sdk.audio.AudioStreamFormat(16000, 16, 1))
        # The only reference, so that a traceback cannot keep the recognizer alive. Destroying it
        # on the event loop blocks every request, and while Python exits it blocks forever.
        held = [self._recognition(audio, heard, stopped, connected.set)]

        def start() -> None:
            held[0].recognizer.start_continuous_recognition_async().get()
            audio.write(pcm)
            audio.close()

        starting = self._threads.submit(start)
        try:
            await asyncio.wrap_future(starting)
            return await ended, phrases
        finally:
            self._threads.submit(_destroy, held, starting)

    def _recognition(
        self,
        audio: sdk.audio.PushAudioInputStream,
        heard: Callable[[Any], None],
        stopped: Callable[[Any], None],
        connected: Callable[[], None],
    ) -> Recognition:
        recognizer = sdk.SpeechRecognizer(self._config, sdk.audio.AudioConfig(stream=audio))
        sdk.PronunciationAssessmentConfig(
            grading_system=sdk.PronunciationAssessmentGradingSystem.HundredMark,
            granularity=sdk.PronunciationAssessmentGranularity.Word,
        ).apply_to(recognizer)
        recognizer.recognized.connect(heard)
        recognizer.canceled.connect(stopped)
        recognizer.session_stopped.connect(stopped)
        connection = sdk.Connection.from_recognizer(recognizer)
        connection.connected.connect(lambda _: connected())
        return Recognition(recognizer, connection)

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

    async def assess(
        self, pcm: bytes, text: str, example: Callable[[], Assessment]
    ) -> Assessment | None:
        """At most 30 seconds, the limit of this API."""
        options = {
            "ReferenceText": text,
            "GradingSystem": "HundredMark",
            "Granularity": "Phoneme",
            "Dimension": "Comprehensive",
            "EnableMiscue": "True",
            "EnableProsodyAssessment": "True",
            "PhonemeAlphabet": "IPA",
            "NBestPhonemeCount": 3,
        }
        response = await post(
            self._client,
            f"{self._assess_url}/speech/recognition/conversation/cognitiveservices/v1",
            params={"language": "en-US", "format": "detailed"},
            content=_wav(pcm),
            headers={
                "Accept": "application/json",
                "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
                "Pronunciation-Assessment": base64.b64encode(json.dumps(options).encode()).decode(),
            },
        )
        if response.status_code != 200:
            raise http_error(response.status_code)
        try:
            body = response.json()
            if body["RecognitionStatus"] in NO_SPEECH:
                return None
            return _assessment(body["NBest"][0])
        except Exception:  # The message could quote the learner.
            raise ProviderUnclear("UNREADABLE") from None


def _destroy(held: list[Recognition], starting: Future[None]) -> None:
    """Runs in a worker thread: with a service that hangs it takes 10 seconds.

    Destroying a recognizer also stops it. Stopping it first would take another 10 seconds.
    """
    wait([starting])
    try:
        recognizer, connection = held[0]
        # Waits for a callback that is still running, which also holds the recognizer.
        for signal in (
            connection.connected,
            recognizer.recognized,
            recognizer.canceled,
            recognizer.session_stopped,
        ):
            signal.disconnect_all()
    finally:
        held.clear()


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


def _wav(pcm: bytes) -> bytes:
    file = io.BytesIO()
    with wave.open(file, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16000)
        audio.writeframes(pcm)
    return file.getvalue()


def _assessment(best: dict[str, Any]) -> Assessment:
    """Over REST the scores are not in an object of their own, as they are in the SDK."""
    return Assessment(
        best["PronScore"],
        best["AccuracyScore"],
        best["FluencyScore"],
        best["CompletenessScore"],
        best.get("ProsodyScore"),
        tuple(
            AssessedWord(
                word["Word"],
                *_span(word),
                word["AccuracyScore"],
                None if word["ErrorType"] == "None" else word["ErrorType"],
                tuple(_sound(sound) for sound in word.get("Phonemes", [])),
            )
            for word in best["Words"]
        ),
    )


def _sound(sound: dict[str, Any]) -> Sound:
    candidates = tuple((c["Phoneme"], c["Score"]) for c in sound.get("NBestPhonemes", []))
    return Sound(sound["Phoneme"], sound["AccuracyScore"], candidates)


def _span(item: dict[str, Any]) -> tuple[int, int]:
    """Offset and duration, from units of 100 nanoseconds to milliseconds."""
    return item["Offset"] // 10_000, item["Duration"] // 10_000
