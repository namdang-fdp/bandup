"""Azure Speech: speech to text through the Speech SDK, the rest over REST.

Only the SDK scores pronunciation in answers longer than 30 seconds.
"""

import asyncio
import base64
import io
import json
import re
import threading
import wave
from collections.abc import AsyncIterator, Callable
from concurrent.futures import Future, ThreadPoolExecutor, wait
from contextlib import asynccontextmanager, suppress
from datetime import timedelta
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
    SpokenWord,
    Viseme,
    Voice,
    Voiced,
    Word,
    http_error,
    post,
)

# A recording without speech is an answer, not a failure.
NO_SPEECH = {"NoMatch", "InitialSilenceTimeout", "BabbleTimeout"}
# Azure counts in units of 100 nanoseconds.
TICKS = 10_000
EVENTS_SECONDS = 1.0
FORMATS = {"mp3": "audio-24khz-96kbitrate-mono-mp3", "pcm": "raw-16khz-16bit-mono-pcm"}


class Recognition(NamedTuple):
    recognizer: sdk.SpeechRecognizer
    # Must stay alive to report that it connected.
    connection: sdk.Connection


class _Listening:
    """Lives on the event loop. The SDK sends the audio from a thread of its own."""

    def __init__(
        self, heard: Callable[[str], None], end: asyncio.Future[ProviderError | None]
    ) -> None:
        self.audio = sdk.audio.PushAudioInputStream(sdk.audio.AudioStreamFormat(16000, 16, 1))
        self._heard = heard
        self._end = end
        self._texts: list[str] = []
        self._phrases: list[str] = []

    def write(self, pcm: bytes) -> None:
        self.audio.write(pcm)

    async def finish(self) -> tuple[Segment, ...]:
        self.audio.close()
        if error := await self._end:
            raise error
        try:
            return tuple(_segment(json.loads(phrase)) for phrase in self._phrases)
        except Exception:  # The message could quote the learner.
            raise ProviderUnclear("UNREADABLE") from None

    def guessed(self, text: str) -> None:
        if text:
            self._heard(" ".join([*self._texts, text]))

    def understood(self, text: str, phrase: str) -> None:
        self._texts.append(text)
        self._phrases.append(phrase)
        self._heard(" ".join(self._texts))

    def ended(self, error: ProviderError | None) -> None:
        if not self._end.done():
            self._end.set_result(error)


class AzureSpeech:
    def __init__(
        self,
        region: str,
        key: str,
        *,
        tts_url: str | None = None,
        stt_url: str | None = None,
        assess_url: str | None = None,
        voice_url: str | None = None,
    ) -> None:
        self._config = (
            sdk.SpeechConfig(endpoint=stt_url, subscription=key)
            if stt_url
            else sdk.SpeechConfig(region=region, subscription=key)
        )
        self._config.speech_recognition_language = "en-US"
        self._config.request_word_level_timestamps()
        self._voice = (
            sdk.SpeechConfig(endpoint=voice_url, subscription=key)
            if voice_url
            else sdk.SpeechConfig(region=region, subscription=key)
        )
        # Half the size of a file to keep: it goes to a browser and is thrown away.
        self._voice.set_speech_synthesis_output_format(
            sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3
        )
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
        async with self.listen(lambda _: None) as listening:
            listening.write(pcm)
            return await listening.finish()

    @asynccontextmanager
    async def listen(self, heard: Callable[[str], None]) -> AsyncIterator[_Listening]:
        loop = asyncio.get_running_loop()
        listening = _Listening(heard, loop.create_future())

        # The SDK calls these from its own thread, perhaps after the loop has closed.
        def tell(action: Callable[..., None], *values: object) -> None:
            with suppress(RuntimeError):
                loop.call_soon_threadsafe(action, *values)

        def guessed(event: Any) -> None:
            tell(listening.guessed, event.result.text)

        def understood(event: Any) -> None:
            # Silence can also be a recognized phrase without text.
            if event.result.reason == sdk.ResultReason.RecognizedSpeech and event.result.text:
                tell(listening.understood, event.result.text, event.result.json)

        def stopped(event: Any) -> None:
            try:
                error = _failure(event)
            except Exception as unexpected:
                error = ProviderUnclear(type(unexpected).__name__)
            if connected.is_set() and isinstance(error, ProviderUnavailable):
                # Refused while reconnecting: audio sent before that may be charged.
                error = ProviderUnclear(error.code)
            tell(listening.ended, error)

        connected = threading.Event()
        # The only reference, so that a traceback cannot keep the recognizer alive. Destroying it
        # on the event loop blocks every request, and while Python exits it blocks forever.
        held = [
            self._recognition(listening.audio, guessed, understood, stopped, connected.set),
        ]
        starting = self._threads.submit(
            lambda: held[0].recognizer.start_continuous_recognition_async().get()
        )
        try:
            await asyncio.wrap_future(starting)
            yield listening
        finally:
            listening.audio.close()
            self._threads.submit(_destroy, held, starting)

    def _recognition(
        self,
        audio: sdk.audio.PushAudioInputStream,
        guessed: Callable[[Any], None],
        understood: Callable[[Any], None],
        stopped: Callable[[Any], None],
        connected: Callable[[], None],
    ) -> Recognition:
        recognizer = sdk.SpeechRecognizer(self._config, sdk.audio.AudioConfig(stream=audio))
        sdk.PronunciationAssessmentConfig(
            grading_system=sdk.PronunciationAssessmentGradingSystem.HundredMark,
            granularity=sdk.PronunciationAssessmentGranularity.Word,
        ).apply_to(recognizer)
        recognizer.recognizing.connect(guessed)
        recognizer.recognized.connect(understood)
        recognizer.canceled.connect(stopped)
        recognizer.session_stopped.connect(stopped)
        connection = sdk.Connection.from_recognizer(recognizer)
        connection.connected.connect(lambda _: connected())
        return Recognition(recognizer, connection)

    async def voice(self, speech: SpeechText) -> Voiced:
        """Only the SDK says how the mouth moves."""
        said = await asyncio.wrap_future(self._threads.submit(self._say, _ssml(speech)))
        if isinstance(said, ProviderError):
            raise said
        return said

    def _say(self, ssml: str) -> Voiced | ProviderError:
        """Returns its errors: a traceback would keep the synthesizer alive."""
        visemes: list[Viseme] = []
        words: list[SpokenWord] = []

        def shaped(event: Any) -> None:
            visemes.append(Viseme(event.viseme_id, event.audio_offset // TICKS))

        def spoke(event: Any) -> None:
            if event.boundary_type == sdk.SpeechSynthesisBoundaryType.Word:
                length = event.duration // timedelta(milliseconds=1)
                words.append(SpokenWord(event.text, event.audio_offset // TICKS, length))

        synthesizer = sdk.SpeechSynthesizer(self._voice, None)
        told = threading.Event()
        synthesizer.viseme_received.connect(shaped)
        synthesizer.synthesis_word_boundary.connect(spoke)
        synthesizer.synthesis_completed.connect(lambda _: told.set())
        synthesizer.synthesis_canceled.connect(lambda _: told.set())
        try:
            result = synthesizer.speak_ssml_async(ssml).get()
            # The result can overtake the last shapes and words. This event comes after them.
            told.wait(EVENTS_SECONDS)
        finally:
            for signal in (
                synthesizer.viseme_received,
                synthesizer.synthesis_word_boundary,
                synthesizer.synthesis_completed,
                synthesizer.synthesis_canceled,
            ):
                signal.disconnect_all()
        if result.reason != sdk.ResultReason.SynthesizingAudioCompleted:
            return _refusal(result.cancellation_details.error_code)
        if not result.audio_data:
            return ProviderUnclear("EMPTY")
        return Voiced(result.audio_data, tuple(visemes), tuple(words))

    async def synthesize(self, speech: SpeechText) -> bytes:
        ssml = _ssml(speech)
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

    async def voices(self) -> tuple[Voice, ...]:
        try:
            response = await self._client.get(f"{self._tts_url}/cognitiveservices/voices/list")
        except httpx2.TransportError:
            raise ProviderUnavailable("CONNECT") from None
        if response.status_code != 200:
            raise http_error(response.status_code)
        try:
            return tuple(voice for item in response.json() if (voice := _voice(item)))
        except ValueError, KeyError, TypeError, AttributeError:
            raise ProviderUnclear("MALFORMED") from None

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


# Children. Nobody takes an exam with them.
_YOUNG = {"en-US-AnaNeural", "en-GB-MaisieNeural"}


def _voice(item: dict[str, Any]) -> Voice | None:
    code, gender = item["ShortName"], item["Gender"].upper()
    if (
        not re.fullmatch(r"en-[A-Z]{2}-[A-Za-z]{1,40}Neural", code)
        # They change their accent with the text.
        or "Multilingual" in code
        or "Turbo" in code
        or code in _YOUNG
        or item.get("Status", "GA") != "GA"
        or gender not in ("FEMALE", "MALE")
    ):
        return None
    return Voice(code, item["DisplayName"], item["Locale"], gender)


def _ssml(speech: SpeechText) -> str:
    return (
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'
        f"<voice name={quoteattr(speech.voice)}>{escape(speech.text)}</voice></speak>"
    )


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
            recognizer.recognizing,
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
    return _refusal(details.code)


def _refusal(code: sdk.CancellationErrorCode) -> ProviderError:
    """Never use the details that come with it: they can quote the service."""
    codes = sdk.CancellationErrorCode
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
    return item["Offset"] // TICKS, item["Duration"] // TICKS
