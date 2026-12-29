"""Prepares and translates a listening clip, and drafts the transcript of a new one."""

import asyncio
import json
import re
from collections.abc import Callable, Sequence
from functools import partial
from typing import Annotated, Any

from fastapi import APIRouter, Request
from pydantic import Field, TypeAdapter

from bandup_ai.alignment import sentence_times
from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.content import Untrusted
from bandup_ai.listening import (
    ClipPreparation,
    ClipPreparationInput,
    ClipTranslation,
    ClipTranslationInput,
    PreparedSentence,
    TranscriptDraft,
    TranscriptDraftInput,
)
from bandup_ai.media import MediaStore
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.pronunciation import ipa, sounds
from bandup_ai.providers import (
    PCM_BYTES_PER_SECOND,
    Segment,
    Word,
)
from bandup_ai.routes import AWS_STT, GROQ_STT, SMALL, UserRequest

# The backend waits 560 seconds.
DEADLINE = 540.0
LISTEN = Route({AWS_STT: 120, GROQ_STT: 90})
# The order for small jobs, with more time as a batch is longer than their usual answer.
TRANSLATE = Route(dict(zip(SMALL, (40, 45), strict=True)), 6000, "low")

TRANSLATOR = """\
You translate sentences of an English listening exercise into Vietnamese, for Vietnamese learners.
"sentences" is an object of numbered sentences, in the order they are spoken. Answer with an object
that has the same numbers, each with the translation of that sentence alone.
Write natural Vietnamese that stays close to the meaning, and use the sentences around it to choose
the right pronouns and words. Keep names. Do not explain anything and do not add notes.
"""

_Translations = TypeAdapter(
    dict[str, Annotated[str, Field(min_length=1, max_length=4000, pattern=r"\S")]]
)
_TITLES = "Mr|Mrs|Ms|Dr|Prof|St"
_SENTENCE_END = re.compile(
    r"""(?:(?<=[.!?])|(?<=[.!?]["'”’]))(?<!\b[A-Z]\.)\s+(?=["'“‘]?[A-Z0-9])"""
)


def duration_ms(pcm: bytes) -> int:
    return max(1, len(pcm) * 1000 // PCM_BYTES_PER_SECOND)


def _example(sentences: Sequence[Sequence[str]], duration: int) -> tuple[Segment, ...]:
    """What the fake provider hears: every word, evenly over the whole file."""
    step = duration / sum(map(len, sentences))
    segments, spoken = [], 0
    for sentence in sentences:
        words = tuple(
            Word(word, int((spoken + i) * step), int(step * 0.8), 100, None)
            for i, word in enumerate(sentence)
        )
        start, last = words[0].offset_ms, words[-1]
        length = last.offset_ms + last.duration_ms - start
        segments.append(Segment(" ".join(sentence), start, length, 100, 100, words))
        spoken += len(words)
    return tuple(segments)


# A book is published all at once. More recordings in memory could stop the service, and AWS limits
# how many it hears at a time.
_hearing = asyncio.Semaphore(3)


async def _hear(
    steps: Steps, url: str, example: Callable[[int], tuple[Segment, ...]] | None = None
) -> tuple[int, tuple[Segment, ...]]:
    """How long the file is, and what is said in it."""
    async with _hearing:
        pcm = await steps.audio(url)
        duration = duration_ms(pcm)
        play = None if example is None else partial(example, duration)
        return duration, await steps.transcribe("transcribe", pcm, play)


async def _prepare(steps: Steps, payload: ClipPreparationInput) -> ClipPreparation:
    sentences = [sentence.words for sentence in payload.sentences]
    duration, segments = await _hear(steps, payload.media_url, partial(_example, sentences))
    heard = [word for segment in segments for word in segment.words]
    times = await asyncio.to_thread(sentence_times, sentences, heard, duration)
    spoken = iter(await asyncio.to_thread(sounds, [word for words in sentences for word in words]))
    prepared = []
    for number, words in enumerate(sentences, 1):
        start, end = (times and times[number - 1]) or (None, None)
        prepared.append(
            PreparedSentence(
                start_ms=start,
                end_ms=end,
                ipa=[ipa(found) if (found := next(spoken)) else None for _ in words],
            )
        )
    return ClipPreparation(duration_ms=duration, timed=times is not None, sentences=prepared)


CLIP_PREPARATION = UseCase(
    feature="clip-preparation",
    deadline=DEADLINE,
    routes={"transcribe": LISTEN},
    run=_prepare,
)


async def _translate(steps: Steps, payload: ClipTranslationInput) -> ClipTranslation:
    texts = dict(enumerate(payload.sentences, 1))
    names = [str(number) for number in texts]

    def read(reply: str) -> ClipTranslation:
        translations = _Translations.validate_json(reply)
        if translations.keys() != set(names):
            raise ValueError("other sentences than asked")
        return ClipTranslation(translations=[translations[name] for name in names])

    schema: dict[str, Any] = {
        "type": "object",
        "properties": dict.fromkeys(names, {"type": "string"}),
        "required": names,
        "additionalProperties": False,
    }
    example = json.dumps(dict.fromkeys(names, "Bản dịch mẫu của AI giả."))
    return await steps.llm(
        "translate", TRANSLATOR, {"sentences": Untrusted(texts)}, read, schema, example
    )


# The backend waits 120 seconds.
CLIP_TRANSLATION = UseCase(
    feature="clip-translation", deadline=100.0, routes={"translate": TRANSLATE}, run=_translate
)


def lines(text: str) -> list[str]:
    """One sentence each. "Mr. Smith" and "J. Smith" stay together."""
    pieces: list[str] = []
    for piece in _SENTENCE_END.split(text.strip()):
        if pieces and re.search(rf"\b({_TITLES})\.$", pieces[-1]):
            pieces[-1] += f" {piece}"
        elif piece:
            pieces.append(piece)
    return pieces


async def _draft(steps: Steps, payload: TranscriptDraftInput) -> TranscriptDraft:
    duration, segments = await _hear(steps, payload.media_url)
    text = "\n".join(line for segment in segments for line in lines(segment.text))
    return TranscriptDraft(duration_ms=duration, text=text[:20_000])


TRANSCRIPT_DRAFT = UseCase(
    feature="transcript-draft", deadline=DEADLINE, routes={"transcribe": LISTEN}, run=_draft
)


class ClipPreparationRequest(UserRequest):
    input: ClipPreparationInput


class ClipTranslationRequest(UserRequest):
    input: ClipTranslationInput


class TranscriptDraftRequest(UserRequest):
    input: TranscriptDraftInput


def check_link(request: Request, url: str, field: str = "mediaUrl") -> None:
    """Before the operation starts: a wrong setting must not become a stored failure."""
    media: MediaStore = request.app.state.media
    if media.origin is None:
        raise ApiError(503, "MEDIA_OFF", "AI_MEDIA_ORIGIN is not set", retry_after=300)
    if not media.owns(url):
        details = [{"field": f"body.input.{field}", "type": "origin"}]
        raise ApiError(400, "INVALID_REQUEST", "Invalid request", details)


def clips_router() -> APIRouter:
    router = internal_router()

    @router.post("/clip-preparations")
    async def prepare(request: Request, body: ClipPreparationRequest) -> dict[str, Any]:
        check_link(request, body.input.media_url)
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(CLIP_PREPARATION, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/clip-translations")
    async def translate(request: Request, body: ClipTranslationRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(CLIP_TRANSLATION, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    @router.post("/transcript-drafts")
    async def draft(request: Request, body: TranscriptDraftRequest) -> dict[str, Any]:
        check_link(request, body.input.media_url)
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(TRANSCRIPT_DRAFT, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
