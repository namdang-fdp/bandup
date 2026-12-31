import asyncio
import io
import math
import re
from array import array
from collections.abc import AsyncIterator, Callable, Mapping, Sequence
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from dataclasses import dataclass
from typing import Any, Literal, Protocol
from xml.sax.saxutils import escape

import av
import httpx2

from bandup_ai.content import Picture

Effort = Literal["low", "medium", "high"]

# The code of a refusal because of what the text says.
CONTENT_FILTER = "CONTENT_FILTER"


@dataclass(frozen=True)
class LlmRequest:
    system: str
    user: str
    max_output_tokens: int
    schema: Mapping[str, Any] | None = None
    # None leaves it to the model. Reasoning counts against max_output_tokens.
    effort: Effort | None = None
    # What the free provider answers instead of repeating the user's text. Never sent anywhere.
    example: str | None = None
    # Only for models that can see. In the order the user's text counts them.
    pictures: tuple[Picture, ...] = ()


@dataclass(frozen=True)
class LlmReply:
    text: str
    input_tokens: int | None
    output_tokens: int | None
    cached_tokens: int = 0
    # A short code when the text must not be used, although it was paid for.
    problem: str | None = None


class LlmProvider(Protocol):
    """One call, no retries: OperationRunner records and repeats calls."""

    async def complete(self, model: str, request: LlmRequest) -> LlmReply: ...


@dataclass(frozen=True)
class Word:
    text: str
    offset_ms: int
    duration_ms: int
    accuracy: float | None
    error: str | None


@dataclass(frozen=True)
class Segment:
    text: str
    offset_ms: int
    duration_ms: int
    accuracy: float | None
    fluency: float | None
    words: tuple[Word, ...]


@dataclass(frozen=True)
class Voice:
    """Somebody who can speak. The code is what Azure calls it."""

    code: str
    name: str
    locale: str
    gender: Literal["FEMALE", "MALE"]


@dataclass(frozen=True)
class SpeechText:
    text: str
    voice: str
    format: Literal["mp3", "pcm"] = "mp3"
    # How to say the text, for a word that its letters do not settle. Only Polly is told.
    ipa: str | None = None


@dataclass(frozen=True)
class Viseme:
    """The shape of the mouth from this moment on. The numbers are Azure's, 0 to 21."""

    id: int
    offset_ms: int


@dataclass(frozen=True)
class SpokenWord:
    text: str
    offset_ms: int
    duration_ms: int


@dataclass(frozen=True)
class Voiced:
    audio: bytes
    visemes: tuple[Viseme, ...]
    words: tuple[SpokenWord, ...]


@dataclass(frozen=True)
class Sound:
    ipa: str
    score: float
    # What it sounded like, with a score each. May contain the expected sound itself.
    candidates: tuple[tuple[str, float], ...]


@dataclass(frozen=True)
class AssessedWord:
    text: str
    offset_ms: int
    duration_ms: int
    accuracy: float
    # "Omission", "Insertion", "Mispronunciation", or None.
    error: str | None
    sounds: tuple[Sound, ...]


@dataclass(frozen=True)
class Assessment:
    score: float
    accuracy: float
    fluency: float
    completeness: float
    prosody: float | None
    words: tuple[AssessedWord, ...]


class Listening(Protocol):
    """An answer that is recognized while somebody is still speaking."""

    def write(self, pcm: bytes) -> None:
        """Never waits and never fails: a broken connection shows when the answer is finished."""
        ...

    async def finish(self) -> tuple[Segment, ...]:
        """Call it once. No segments means that nobody spoke."""
        ...


class Transcriber(Protocol):
    """All it takes to hear a recording. One call, no retries. PCM is always 16 kHz, 16-bit, mono.

    An example is what the free provider answers. It is never sent anywhere.
    """

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        """No segments means that nobody spoke."""
        ...


class Reader(Protocol):
    """All it takes to read a text aloud. One call, no retries."""

    async def synthesize(self, speech: SpeechText) -> bytes: ...


class SpeechProvider(Transcriber, Reader, Protocol):
    """Everything a learner needs. One call each, no retries."""

    def listen(self, heard: Callable[[str], None]) -> AbstractAsyncContextManager[Listening]:
        """heard gets everything understood so far, again and again. Leaving the block hangs up."""
        ...

    async def assess(
        self, pcm: bytes, text: str, example: Callable[[], Assessment]
    ) -> Assessment | None:
        """Compares a short recording with the text. None means that nobody spoke."""
        ...

    async def voices(self) -> tuple[Voice, ...]:
        """Every standard voice for English."""
        ...

    async def voice(self, speech: SpeechText) -> Voiced:
        """MP3 with what a face needs to say it."""
        ...


PCM_BYTES_PER_SECOND = 32_000
MAX_AUDIO_SECONDS = 600
# Azure cuts speech off at 10 minutes.
MAX_SPEECH_CHARACTERS = 5000


def flac(pcm: bytes) -> bytes:
    """The same sound in about half the bytes: ten minutes must stay under 25 MB as a request."""
    file = io.BytesIO()
    with av.open(file, "w", format="flac") as out:
        stream = out.add_stream("flac", rate=16_000, layout="mono")
        stream.codec_context.format = "s16"
        frame = av.AudioFrame("s16", "mono", len(pcm) // 2)
        frame.sample_rate = 16_000
        frame.planes[0].update(pcm.ljust(frame.planes[0].buffer_size, b"\0"))
        fifo = av.AudioFifo()
        fifo.write(frame)
        while piece := fifo.read(stream.codec_context.frame_size or 4096, partial=True):
            out.mux(stream.encode(piece))
        out.mux(stream.encode(None))
    return file.getvalue()


def one_segment(text: str, words: Sequence[Word]) -> tuple[Segment, ...]:
    """For services that give the times of words, but not of sentences, and score nothing."""
    if not words:
        if text.strip():
            raise ValueError("text without the times of its words")
        return ()
    start, last = words[0].offset_ms, words[-1]
    length = last.offset_ms + last.duration_ms - start
    return (Segment(text.strip(), start, length, None, None, tuple(words)),)


def audio_seconds(pcm: bytes | bytearray) -> int:
    """What Azure charges for: started seconds."""
    return -(-len(pcm) // PCM_BYTES_PER_SECOND)


def billable_characters(text: str) -> int:
    return len(escape(text))


def check_audio(pcm: bytes) -> None:
    if not pcm or len(pcm) % 2 or audio_seconds(pcm) > MAX_AUDIO_SECONDS:
        raise ValueError("audio must be 16-bit PCM of at most 10 minutes")


def check_speech(speech: SpeechText) -> None:
    text = speech.text
    if not text.strip() or len(text) > MAX_SPEECH_CHARACTERS:
        raise ValueError("text must have 1 to 5000 characters")
    if any(ord(char) < 32 and char not in "\t\n\r" for char in text):
        raise ValueError("text must not contain control characters")
    if ":" in speech.voice:
        raise ValueError("voice must not be an HD voice, which has another price")


class ProviderError(Exception):
    """Carries only a short code. Provider messages can quote the learner's text."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class ProviderUnavailable(ProviderError):
    """Not charged, another model may work: rate limit, refused connection, wrong key."""


class ProviderUnclear(ProviderError):
    """Maybe charged: timeout, 5xx, connection lost after sending."""


class ProviderRejected(ProviderError):
    """Maybe charged, and repeating the same request cannot work."""


def http_error(status: int) -> ProviderError:
    """Classify an HTTP answer other than 200."""
    code = f"HTTP_{status}"
    if status in (401, 403, 404, 429):
        return ProviderUnavailable(code)
    if 400 <= status < 500 and status != 408:
        return ProviderRejected(code)
    return ProviderUnclear(code)


async def post(client: httpx2.AsyncClient, url: str, **request: Any) -> httpx2.Response:
    try:
        return await client.post(url, **request)
    except httpx2.ConnectError, httpx2.ConnectTimeout:
        raise ProviderUnavailable("CONNECT") from None
    except httpx2.TransportError:
        raise ProviderUnclear("CONNECTION_LOST") from None


class FakeLlm:
    """Free provider. Plays a script per model: replies, errors, and seconds to wait first."""

    def __init__(
        self, script: Mapping[str, Sequence[LlmReply | Exception | float]] | None = None
    ) -> None:
        self._script = {model: list(items) for model, items in (script or {}).items()}
        self.calls: list[str] = []

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        self.calls.append(model)
        items = self._script.get(model, [])
        while items:
            item = items.pop(0)
            if isinstance(item, float):
                await asyncio.sleep(item)
            elif isinstance(item, Exception):
                raise item
            else:
                return item
        words = len(request.user.split())
        return LlmReply(request.example or request.user, words, words)


def _tone(speech: SpeechText) -> bytes:
    """An MP3 to hear: a tone of its own for every voice, about as long as the words would take."""
    rate, seconds = 24_000, min(len(speech.text) / 15, 20)
    pitch = 200 + sum(speech.voice.encode()) % 400
    wave = (
        int(4000 * math.sin(2 * math.pi * pitch * i / rate)) for i in range(int(rate * seconds))
    )
    file = io.BytesIO()
    with av.open(file, "w", format="mp3") as out:
        stream = out.add_stream("libmp3lame", rate=rate, layout="mono")
        frame = av.AudioFrame("s16p", "mono", int(rate * seconds))
        frame.sample_rate = rate
        frame.planes[0].update(array("h", wave).tobytes().ljust(frame.planes[0].buffer_size, b"\0"))
        fifo = av.AudioFifo()
        fifo.write(frame)
        while part := fifo.read(stream.codec_context.frame_size, partial=True):
            out.mux(stream.encode(part))
        out.mux(stream.encode(None))
    return file.getvalue()


FAKE_ANSWER = (
    "I think this is a good question because people in my city talk about it every day and I have"
    " a few ideas of my own so let me explain what I mean with a small example from my life"
).split()
FAKE_WORD_MS = 400


def _spoken(pcm: bytes | bytearray) -> tuple[Segment, ...]:
    """What the free provider hears: a word for every bit of sound, and nothing in silence."""
    size = FAKE_WORD_MS * PCM_BYTES_PER_SECOND // 1000
    loud = [at for at in range(0, len(pcm), size) if any(pcm[at : at + size])]
    words = [
        Word(
            FAKE_ANSWER[number % len(FAKE_ANSWER)],
            at * 1000 // PCM_BYTES_PER_SECOND,
            FAKE_WORD_MS - 50,
            # Every seventh word is hard to say.
            48 if number % 7 == 6 else 92,
            "Mispronunciation" if number % 7 == 6 else None,
        )
        for number, at in enumerate(loud)
    ]
    sentences = [words[at : at + 12] for at in range(0, len(words), 12)]
    return tuple(
        Segment(
            " ".join(word.text for word in sentence) + ".",
            sentence[0].offset_ms,
            sentence[-1].offset_ms + sentence[-1].duration_ms - sentence[0].offset_ms,
            86,
            80,
            tuple(sentence),
        )
        for sentence in sentences
    )


class _FakeListening:
    def __init__(self, play: Callable[[str, Any], Any], heard: Callable[[str], None]) -> None:
        self._play = play
        self._heard = heard
        self._pcm = bytearray()

    def write(self, pcm: bytes) -> None:
        before = audio_seconds(self._pcm)
        self._pcm += pcm
        if audio_seconds(self._pcm) > before and (said := _spoken(self._pcm)):
            self._heard(" ".join(segment.text for segment in said))

    async def finish(self) -> tuple[Segment, ...]:
        reply: tuple[Segment, ...] = await self._play("listen", _spoken(self._pcm))
        return reply


def _face(speech: SpeechText) -> tuple[tuple[Viseme, ...], tuple[SpokenWord, ...]]:
    """Fits _tone: 15 characters a second."""
    words = [
        SpokenWord(word.group(), word.start() * 1000 // 15, len(word.group()) * 1000 // 15)
        for word in re.finditer(r"[\w']+", speech.text)
    ]
    shapes = [
        Viseme(1 + ord(char) % 21, at * 1000 // 15)
        for at, char in enumerate(speech.text)
        if char.isalpha()
    ]
    return tuple(shapes), tuple(words)


FAKE_VOICES = (
    Voice("en-US-JennyNeural", "Jenny", "en-US", "FEMALE"),
    Voice("en-US-GuyNeural", "Guy", "en-US", "MALE"),
    Voice("en-US-AriaNeural", "Aria", "en-US", "FEMALE"),
    Voice("en-GB-SoniaNeural", "Sonia", "en-GB", "FEMALE"),
    Voice("en-GB-RyanNeural", "Ryan", "en-GB", "MALE"),
    Voice("en-AU-NatashaNeural", "Natasha", "en-AU", "FEMALE"),
    Voice("en-AU-WilliamNeural", "William", "en-AU", "MALE"),
    Voice("en-IE-EmilyNeural", "Emily", "en-IE", "FEMALE"),
)


class FakeSpeech:
    """Free provider. Scripted like FakeLlm, under "stt", "listen", "tts", "voice" and
    "pronunciation"."""

    def __init__(self, script: Mapping[str, Sequence[Any]] | None = None) -> None:
        self._script = {model: list(items) for model, items in (script or {}).items()}

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        hello = Segment("hello", 0, 500, 100, 100, (Word("hello", 0, 500, 100, None),))
        reply: tuple[Segment, ...] = await self._play("stt", example() if example else (hello,))
        return reply

    @asynccontextmanager
    async def listen(self, heard: Callable[[str], None]) -> AsyncIterator[Listening]:
        yield _FakeListening(self._play, heard)

    async def assess(
        self, pcm: bytes, text: str, example: Callable[[], Assessment]
    ) -> Assessment | None:
        reply: Assessment | None = await self._play(
            "pronunciation", example() if any(pcm) else None
        )
        return reply

    async def synthesize(self, speech: SpeechText) -> bytes:
        example = _tone(speech) if speech.format == "mp3" else bytes(PCM_BYTES_PER_SECOND)
        reply: bytes = await self._play("tts", example)
        return reply

    async def voices(self) -> tuple[Voice, ...]:
        reply: tuple[Voice, ...] = await self._play("voices", FAKE_VOICES)
        return reply

    async def voice(self, speech: SpeechText) -> Voiced:
        reply: Voiced = await self._play("voice", Voiced(_tone(speech), *_face(speech)))
        return reply

    async def _play(self, model: str, default: Any) -> Any:
        items = self._script.get(model, [])
        while items:
            item = items.pop(0)
            if isinstance(item, float):
                await asyncio.sleep(item)
            elif isinstance(item, Exception):
                raise item
            else:
                return item
        return default
