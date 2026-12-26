"""Reads the script of a listening part aloud, piece by piece, and joins the pieces into one file.

Every piece is an operation of its own: short, so that a learner waits little, and never paid twice.
The audio goes straight to the storage of the backend, through a link that it signed. Samples for
both sides: tests/contract/.
"""

import asyncio
import logging
from collections.abc import Mapping
from tempfile import TemporaryFile
from typing import IO, Annotated, Any, Literal

import av
from fastapi import APIRouter, Request
from pydantic import ConfigDict, Field

from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.clips import check_link
from bandup_ai.listening import MediaUrl
from bandup_ai.media import FORMATS, MediaStore
from bandup_ai.operations import RETRY_AFTER, OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import ProviderRejected, ProviderUnavailable, SpeechText
from bandup_ai.routes import TTS, ApiModel, UserRequest

log = logging.getLogger(__name__)

# The free tier takes 20 texts in 60 seconds:
# https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits
PACE = 3.2
# A learner waits 4 seconds for a turn, so a piece may never take that long.
PIECE_SECONDS = 3.5
MAX_CHARACTERS = 200
MAX_PIECES = 200
MAX_PIECE_BYTES = 2 * 1024 * 1024
MP3 = "audio/mpeg"
RATE = 24_000
BIT_RATE = 96_000

Speaker = Literal["NARRATOR", "WOMAN_1", "MAN_1", "WOMAN_2", "MAN_2"]
VOICES: Mapping[str, str] = {
    "NARRATOR": "en-US-AriaNeural",
    "WOMAN_1": "en-US-JennyNeural",
    "MAN_1": "en-US-GuyNeural",
    "WOMAN_2": "en-GB-SoniaNeural",
    "MAN_2": "en-GB-RyanNeural",
}


class _Reply(ApiModel):
    model_config = ConfigDict(validate_by_name=True)


class PieceToSpeak(ApiModel):
    text: Annotated[str, Field(min_length=1, max_length=MAX_CHARACTERS, pattern=r"\w")]
    speaker: Speaker
    # Writable, for a key that the backend already knows. New on every try, like the links to read.
    upload_url: MediaUrl


class SpokenPiece(_Reply):
    size_bytes: int


async def _speak(steps: Steps, payload: PieceToSpeak) -> SpokenPiece:
    audio = await steps.synthesize("speak", SpeechText(payload.text, VOICES[payload.speaker]))
    # When this fails the operation is not done, and the next try pays for the piece again.
    await steps.store(payload.upload_url, audio, MP3)
    return SpokenPiece(size_bytes=len(audio))


SPEECH_PIECE = UseCase(
    feature="test-generation-speech",
    deadline=90,
    routes={"speak": Route({TTS: PIECE_SECONDS})},
    run=_speak,
)


class PieceToJoin(ApiModel):
    url: MediaUrl
    # Silence after it.
    pause_ms: Annotated[int, Field(ge=0, le=10_000)]


class PiecesToJoin(ApiModel):
    pieces: Annotated[list[PieceToJoin], Field(min_length=1, max_length=MAX_PIECES)]
    upload_url: MediaUrl


class JoinedSpeech(_Reply):
    duration_ms: int
    size_bytes: int


class Joiner:
    """Writes one MP3. Holds a second of sound at a time, however long the file gets."""

    def __init__(self, file: IO[bytes]) -> None:
        self._out = av.open(file, "w", format="mp3")
        self._stream = self._out.add_stream("libmp3lame", rate=RATE, layout="mono")
        self._stream.codec_context.bit_rate = BIT_RATE
        self._fifo = av.AudioFifo()
        self.samples = 0

    def add(self, piece: IO[bytes], pause_ms: int) -> None:
        """Raises ProviderRejected for a piece that is no sound."""
        resampler = av.AudioResampler("s16p", "mono", RATE)
        before = self.samples
        try:
            with av.open(piece, "r", options={"format_whitelist": FORMATS}) as media:
                for frame in media.decode(media.streams.audio[0]):
                    for part in resampler.resample(frame):
                        self._write(part)
            for part in resampler.resample(None):
                self._write(part)
        except av.FFmpegError, IndexError, ValueError:
            raise ProviderRejected("MEDIA_UNREADABLE") from None
        if self.samples == before:
            raise ProviderRejected("MEDIA_UNREADABLE")
        if pause_ms:
            silence = av.AudioFrame("s16p", "mono", RATE * pause_ms // 1000)
            silence.sample_rate = RATE
            silence.planes[0].update(bytes(silence.planes[0].buffer_size))
            self._write(silence)

    def _write(self, frame: av.AudioFrame) -> None:
        frame.pts = None
        self.samples += frame.samples
        self._fifo.write(frame)
        while part := self._fifo.read(self._stream.codec_context.frame_size):
            self._out.mux(self._stream.encode(part))

    def close(self) -> None:
        if rest := self._fifo.read(0, partial=True):
            self._out.mux(self._stream.encode(rest))
        self._out.mux(self._stream.encode(None))
        self._out.close()


# One file at a time: memory for one, and the others wait.
_joining = asyncio.Lock()


async def join(media: MediaStore, wanted: PiecesToJoin) -> JoinedSpeech:
    async with _joining:
        with TemporaryFile() as file:
            joiner = await asyncio.to_thread(Joiner, file)
            try:
                for piece in wanted.pieces:
                    with TemporaryFile() as part:
                        await media.fetch(piece.url, part, MAX_PIECE_BYTES)
                        await asyncio.to_thread(joiner.add, part, piece.pause_ms)
            finally:
                await asyncio.to_thread(joiner.close)
            file.seek(0)
            # 96 kbit/s: ten minutes are 7 MB.
            audio = await asyncio.to_thread(file.read)
        await media.store(wanted.upload_url, audio, MP3)
    return JoinedSpeech(duration_ms=joiner.samples * 1000 // RATE, size_bytes=len(audio))


class SpeechPieceRequest(UserRequest):
    input: PieceToSpeak


class JoinRequest(UserRequest):
    input: PiecesToJoin


def speaking_router() -> APIRouter:
    router = internal_router()

    @router.post("/speech-pieces")
    async def speak(request: Request, body: SpeechPieceRequest) -> dict[str, Any]:
        check_link(request, body.input.upload_url)
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(SPEECH_PIECE, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/joined-speech")
    async def joined(request: Request, body: JoinRequest) -> dict[str, Any]:
        """Free, so it is not in the ledger: the same pieces give the same file."""
        for url in (body.input.upload_url, *(piece.url for piece in body.input.pieces)):
            check_link(request, url)
        try:
            found = await join(request.app.state.media, body.input)
        except ProviderRejected as error:
            raise ApiError(422, error.code, "These pieces cannot be joined") from None
        except ProviderUnavailable as error:
            log.warning("%s media: %s", body.request_id, error.code)
            raise ApiError(
                503, "MEDIA_UNAVAILABLE", "Storage did not answer", retry_after=RETRY_AFTER
            ) from None
        return ok(
            {
                "requestId": str(body.request_id),
                "provider": "bandup",
                "model": "joiner",
                "result": found.model_dump(mode="json", by_alias=True),
            }
        )

    return router
