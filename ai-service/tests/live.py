"""Checks real Azure against the ledger. Costs up to about 0.05 USD, so CI never runs it.

Run from ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live.py
"""

import asyncio
import os
import sys
import time
from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from typing import Any
from uuid import uuid4

from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.chat import ChatLlm, foundry
from bandup_ai.config import Settings
from bandup_ai.content import Untrusted
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import (
    PCM_BYTES_PER_SECOND,
    Assessment,
    Listening,
    LlmReply,
    LlmRequest,
    Segment,
    SpeechText,
    Voice,
    Voiced,
    audio_seconds,
    billable_characters,
)

# Longer than 30 seconds when spoken, which only continuous recognition can score.
PASSAGE = (
    "Many people believe that living in a big city is better than living in the countryside. "
    "Cities offer more jobs, better hospitals and a wide choice of schools. "
    "However, they are also crowded, noisy and expensive. "
    "In the countryside, the air is cleaner and neighbours usually know each other well. "
    "Life moves at a slower pace, and families can grow their own vegetables. "
    "On the other hand, young people often leave because they cannot find suitable work. "
    "In my opinion, the best place to live depends on your age and your goals. "
    "Students may enjoy the energy of a city, while older people often prefer a quiet village."
)
SCHEMA = {
    "type": "object",
    "properties": {"summary": {"type": "string"}},
    "required": ["summary"],
    "additionalProperties": False,
}
Row = tuple[int | None, int | None, int | None]


class Input(BaseModel):
    text: str


class Summary(BaseModel):
    summary: str


class Heard(BaseModel):
    summary: str
    transcript: str
    phrases_in_silence: int
    words: int
    scored_words: int


class Watched:
    """Notes what the real adapters reported, to compare with the ledger."""

    def __init__(self, llm: ChatLlm, speech: AzureSpeech) -> None:
        self._llm = llm
        self._speech = speech
        self.usage: list[Row] = []

    async def _timed[T](self, name: str, call: Awaitable[T]) -> T:
        started = time.monotonic()
        try:
            return await call
        finally:
            print(f"{name}: {time.monotonic() - started:.1f}s")

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        reply = await self._timed("think", self._llm.complete(model, request))
        self.usage.append((reply.input_tokens, reply.cached_tokens, reply.output_tokens))
        return reply

    async def synthesize(self, speech: SpeechText) -> bytes:
        audio = await self._timed("speak", self._speech.synthesize(speech))
        self.usage.append((billable_characters(speech.text), None, None))
        return audio

    async def assess(
        self, pcm: bytes, text: str, example: Callable[[], Assessment]
    ) -> Assessment | None:
        return await self._speech.assess(pcm, text, example)

    async def voices(self) -> tuple[Voice, ...]:
        return await self._speech.voices()

    async def voice(self, speech: SpeechText) -> Voiced:
        return await self._speech.voice(speech)

    def listen(self, heard: Callable[[str], None]) -> AbstractAsyncContextManager[Listening]:
        return self._speech.listen(heard)

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        print(f"listen: {audio_seconds(pcm)}s of audio")
        segments = await self._timed("listen", self._speech.transcribe(pcm))
        self.usage.append((audio_seconds(pcm), None, None))
        return segments


async def converse(steps: Steps, payload: Input) -> Heard:
    answer = await steps.llm(
        "think",
        "Summarise the text in one short sentence.",
        {"text": Untrusted(payload.text)},
        Summary.model_validate_json,
        SCHEMA,
    )
    audio = await steps.synthesize("speak", SpeechText(payload.text, "en-US-JennyNeural", "pcm"))
    segments = await steps.transcribe("listen", audio)
    silence = await steps.transcribe("silence", bytes(3 * PCM_BYTES_PER_SECOND))
    words = [word for segment in segments for word in segment.words]
    return Heard(
        summary=answer.summary,
        transcript=" ".join(segment.text for segment in segments),
        phrases_in_silence=len(silence),
        words=len(words),
        scored_words=sum(word.accuracy is not None for word in words),
    )


LIVE = UseCase(
    feature="live-check",
    deadline=240,
    routes={
        "think": Route({"foundry:gpt-5.4-mini": 60}, 500),
        "speak": Route({"azure-speech:tts-neural": 60}),
        "listen": Route({"azure-speech:stt": 120}),
        "silence": Route({"azure-speech:stt": 30}),
    },
    run=converse,
)


async def main() -> int:
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real = settings.real
    llm = foundry(real.foundry_endpoint, real.foundry_key.get_secret_value())
    speech = AzureSpeech(real.speech_region, real.speech_key.get_secret_value())
    watched = Watched(llm, speech)
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    runner = OperationRunner(Ledger(engine), {"foundry": watched}, {"azure-speech": watched})
    request = uuid4()
    try:
        answer = await runner.run(LIVE, request, uuid4(), Input(text=PASSAGE))
    finally:
        async with engine.connect() as db:
            found = await db.execute(
                text(
                    "SELECT step, status, error_code, input_quantity, cached_input_quantity,"
                    " output_quantity, cost, max_cost FROM ai_cost.attempt"
                    " WHERE request_id = :request ORDER BY started_at"
                ),
                {"request": request},
            )
            rows: list[Any] = list(found)
        for row in rows:
            print("ledger", *row)
        await llm.close()
        await speech.close()
        await engine.dispose()

    result = answer["result"]
    print("adapter", *watched.usage, sep="\n  ")
    print("result", result)
    recorded = [(r.input_quantity, r.cached_input_quantity, r.output_quantity) for r in rows]
    checks = {
        "every call is in the ledger with its usage": recorded == watched.usage,
        "no call costs more than its ceiling": all(r.cost <= r.max_cost for r in rows),
        "most of the passage was heard": len(result["transcript"]) > len(PASSAGE) / 2,
        "silence is an empty transcript": result["phrases_in_silence"] == 0,
        "every word has a score": 0 < result["words"] == result["scored_words"],
    }
    for name, passed in checks.items():
        print("ok  " if passed else "FAIL", name)
    return 0 if all(checks.values()) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
