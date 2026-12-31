"""Reads one text aloud with Amazon Polly and puts it where the backend says.

The better version of a spoken answer and the words of public decks are read this way. The backend
keeps the file, so that nothing is paid for twice.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Request
from pydantic import ConfigDict, Field

from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.clips import check_link
from bandup_ai.listening import MediaUrl
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import SpeechText
from bandup_ai.routes import POLLY, ApiModel, UserRequest

# Polly takes no more in one call.
MAX_CHARACTERS = 3000
MP3 = "audio/mpeg"
# A word or a phrase of a card.
MAX_WORD = 100
# The sounds of British English as dictionaries write them.
IPA = r"^[abdefghijklmnprstuvwzæðŋɐɑɒɔəɛɜɡɪɹʃʊʌʒθːˈˌ͡. ]+$"


class TextToRead(ApiModel):
    text: Annotated[str, Field(min_length=1, max_length=MAX_CHARACTERS, pattern=r"\S")]
    # Writable, for a key that the backend already knows.
    upload_url: MediaUrl


class Reading(TextToRead):
    model_config = ConfigDict(validate_by_name=True)

    voice: str


class ReadText(ApiModel):
    model_config = ConfigDict(validate_by_name=True)

    size_bytes: int


async def _read(steps: Steps, payload: Reading) -> ReadText:
    audio = await steps.synthesize("read", SpeechText(payload.text, payload.voice))
    await steps.store(payload.upload_url, audio, MP3)
    return ReadText(size_bytes=len(audio))


READING = UseCase(
    feature="speaking-better-voice",
    # Polly, and then the three tries to store the file.
    deadline=45,
    routes={"read": Route({POLLY: 20})},
    run=_read,
)


class ReadingRequest(UserRequest):
    input: TextToRead


class WordToRead(ApiModel):
    text: Annotated[
        str,
        Field(min_length=1, max_length=MAX_WORD, pattern=r"^[^\x00-\x1f]*\S[^\x00-\x1f]*$"),
    ]
    # Only for a word that is said in more than one way.
    ipa: Annotated[str | None, Field(max_length=MAX_WORD, pattern=IPA)] = None
    upload_url: MediaUrl


class WordReading(WordToRead):
    model_config = ConfigDict(validate_by_name=True)

    voice: str


async def _say(steps: Steps, payload: WordReading) -> ReadText:
    speech = SpeechText(payload.text, payload.voice, ipa=payload.ipa)
    audio = await steps.synthesize("say", speech)
    await steps.store(payload.upload_url, audio, MP3)
    return ReadText(size_bytes=len(audio))


WORD = UseCase(
    feature="word-sound",
    deadline=30,
    routes={"say": Route({POLLY: 10})},
    run=_say,
)


class WordRequest(UserRequest):
    input: WordToRead


def reading_router() -> APIRouter:
    router = internal_router()

    @router.post("/readings")
    async def read(request: Request, body: ReadingRequest) -> dict[str, Any]:
        voice: str | None = request.app.state.reading_voice
        if voice is None:
            raise ApiError(503, "READING_OFF", "AWS_POLLY_REGION is not set", retry_after=300)
        check_link(request, body.input.upload_url, "uploadUrl")
        runner: OperationRunner = request.app.state.runner
        order = Reading(text=body.input.text, upload_url=body.input.upload_url, voice=voice)
        answer = await runner.run(READING, body.request_id, body.user_id, order)
        return ok({"requestId": str(body.request_id), **answer})

    @router.get("/word-voices")
    async def word_voices(request: Request) -> dict[str, Any]:
        """The voice that reads words now, or nothing while that is off. Costs nothing."""
        voice: str | None = request.app.state.word_voice
        return ok([] if voice is None else [voice])

    @router.post("/word-sounds")
    async def say(request: Request, body: WordRequest) -> dict[str, Any]:
        voice: str | None = request.app.state.word_voice
        if voice is None:
            raise ApiError(503, "READING_OFF", "AWS_POLLY_WORD_VOICE is not set", retry_after=300)
        check_link(request, body.input.upload_url, "uploadUrl")
        runner: OperationRunner = request.app.state.runner
        order = WordReading(
            text=body.input.text, ipa=body.input.ipa, upload_url=body.input.upload_url, voice=voice
        )
        answer = await runner.run(WORD, body.request_id, body.user_id, order)
        return ok({"requestId": str(body.request_id), **answer})

    return router
