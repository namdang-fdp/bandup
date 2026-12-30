"""Lets Tom answer sample lines with real models and prints the answers, the time and the cost.

Somebody has to read the answers: no check can say whether Tom stays Tom. CI never runs it. Run from
ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live_tom.py            # typed lines
    uv run python tests/live_tom.py line.mp3   # and one spoken line of at most 15 seconds
"""

import asyncio
import os
import statistics
import sys
import time
from base64 import b64encode
from pathlib import Path
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from tom_lines import LINES

from bandup_ai.api import ApiError
from bandup_ai.aws_speech import AwsSpeech
from bandup_ai.chat import ChatLlm, cloudflare, foundry, groq
from bandup_ai.config import Settings
from bandup_ai.groq_speech import GroqSpeech
from bandup_ai.ledger import Ledger
from bandup_ai.media import decode
from bandup_ai.operations import OperationRunner
from bandup_ai.town import TOM_TURN, TomTurnInput

# Half of the lines should take less (BAND-70).
GOAL = 4.0


def line(text: str | None = None, audio: str | None = None) -> TomTurnInput:
    return TomTurnInput.model_validate(
        {
            "step": "WAVER",
            "drink": "ICED",
            "doubt": "STRONG",
            "recent": [{"speaker": "TOM", "text": "Hmm, is the iced coffee very strong?"}],
            "audio": audio,
            "text": text,
        }
    )


async def ask(
    engine: AsyncEngine, runner: OperationRunner, name: str, payload: TomTurnInput
) -> float | None:
    """The seconds it took, None without an answer."""
    request, started = uuid4(), time.monotonic()
    try:
        answer = await runner.run(TOM_TURN, request, uuid4(), payload)
    except ApiError as error:
        print(f"\n== {name}: no answer, {error.code}")
        return None
    seconds = time.monotonic() - started
    async with engine.connect() as db:
        cost = await db.scalar(
            text("SELECT sum(coalesce(cost, max_cost)) FROM ai_cost.attempt WHERE request_id = :r"),
            {"r": request},
        )
    result = answer["result"]
    print(f"\n== {name}: {seconds:.1f}s {cost} USD, {answer['provider']}")
    print(f"you: {result['heard']}\nTom: {result['say']}")
    print(f"answered: {result['answered']}, suggested: {result['suggested']}")
    return seconds


async def main() -> int:
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real = settings.real
    llms: dict[str, ChatLlm] = {
        "groq": groq(real.groq_key.get_secret_value()),
        "cloudflare": cloudflare(
            real.cloudflare_account_id, real.cloudflare_token.get_secret_value()
        ),
        "foundry": foundry(real.foundry_endpoint, real.foundry_key.get_secret_value()),
    }
    aws = AwsSpeech(
        real.transcribe_region,
        real.aws_key_id.get_secret_value(),
        real.aws_secret.get_secret_value(),
    )
    whisper = GroqSpeech(real.groq_key.get_secret_value())
    lines = {name: line(text=words) for name, words in LINES.items()}
    for path in sys.argv[1:]:
        pcm = decode(await asyncio.to_thread(Path(path).open, "rb"))
        lines[path] = line(audio=b64encode(pcm).decode())
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    try:
        runner = OperationRunner(Ledger(engine), llms, transcribers={"aws": aws, "groq": whisper})
        # One after the other, as a player talks.
        took = [await ask(engine, runner, name, payload) for name, payload in lines.items()]
    finally:
        for llm in llms.values():
            await llm.close()
        await aws.close()
        await whisper.close()
        await engine.dispose()
    done = [seconds for seconds in took if seconds is not None]
    if done:
        middle = statistics.median(done)
        print(f"\nmedian {middle:.1f}s, goal {GOAL:.0f}s, slowest {max(done):.1f}s")
    return 0 if len(done) == len(took) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
