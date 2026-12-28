"""Sends one clip to Amazon Transcribe and to Whisper on Groq. CI never runs it.

A minute of sound costs 0.007 USD at AWS and nothing on the free tier of Groq. The app only
asks Groq when AWS fails, so this is how to see that Groq works too. Run from ai-service/ with the real-mode
variables of .env.example and a migrated database:
    uv run python tests/live_transcribers.py clip.mp3
"""

import asyncio
import os
import sys
import time
from pathlib import Path
from uuid import uuid4

from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from bandup_ai.api import ApiError
from bandup_ai.aws_speech import AwsSpeech
from bandup_ai.config import Settings
from bandup_ai.groq_speech import GroqSpeech
from bandup_ai.ledger import Ledger
from bandup_ai.media import decode
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import Transcriber, audio_seconds
from bandup_ai.routes import AWS_STT, GROQ_STT


class Clip(BaseModel):
    path: str


class Heard(BaseModel):
    text: str
    first: list[tuple[str, int, int]]
    words: int


async def hear(steps: Steps, clip: Clip) -> Heard:
    pcm = await asyncio.to_thread(lambda: decode(Path(clip.path).open("rb")))
    segments = await steps.transcribe("transcribe", pcm)
    words = [word for segment in segments for word in segment.words]
    return Heard(
        text=" ".join(segment.text for segment in segments),
        first=[(w.text, w.offset_ms, w.offset_ms + w.duration_ms) for w in words[:8]],
        words=len(words),
    )


async def check(engine: AsyncEngine, target: str, service: Transcriber, clip: Clip) -> bool:
    """Whether the service heard words with times, and the ledger has the seconds."""
    request, started = uuid4(), time.monotonic()
    runner = OperationRunner(
        Ledger(engine), {}, {}, transcribers={target.split(":", 1)[0]: service}
    )
    case = UseCase("live-check", 150, {"transcribe": Route({target: 120})}, hear)
    heard = None
    try:
        answer = await runner.run(case, request, uuid4(), clip)
        heard = Heard.model_validate(answer["result"])
    except ApiError as error:
        print("no answer:", error.code)
    print(f"== {target} in {time.monotonic() - started:.1f}s")
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT status, error_code, input_quantity, cost FROM ai_cost.attempt"
                " WHERE request_id = :request ORDER BY started_at"
            ),
            {"request": request},
        )
        rows = found.all()
    for row in rows:
        print("   ledger", *row)
    if heard is None:
        return False
    print(f"   {heard.words} words, the first ones {heard.first}\n   {heard.text}")
    seconds = audio_seconds(decode(Path(clip.path).open("rb")))
    return heard.words > 0 and rows[-1].input_quantity == seconds


async def main() -> int:
    if len(sys.argv) != 2 or sys.argv[1].startswith("-"):
        print(__doc__)
        return 1
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real, clip = settings.real, Clip(path=sys.argv[1])
    aws = AwsSpeech(
        real.transcribe_region,
        real.aws_key_id.get_secret_value(),
        real.aws_secret.get_secret_value(),
    )
    whisper = GroqSpeech(real.groq_key.get_secret_value())
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    try:
        good = [
            await check(engine, AWS_STT, aws, clip),
            await check(engine, GROQ_STT, whisper, clip),
        ]
    finally:
        await aws.close()
        await whisper.close()
        await engine.dispose()
    print("ok" if all(good) else "FAIL")
    return 0 if all(good) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
