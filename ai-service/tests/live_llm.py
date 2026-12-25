"""Checks the real language models against the ledger, and times them.

Costs less than 0.02 USD and 8 of Groq's 100 free calls per day, so CI never runs it.
Run from ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live_llm.py
"""

import asyncio
import os
import sys
import time
from statistics import median
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from bandup_ai.api import ApiError
from bandup_ai.chat import ChatLlm, cloudflare, foundry, groq
from bandup_ai.config import Settings
from bandup_ai.content import Untrusted
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import LlmReply, LlmRequest
from bandup_ai.routes import CLOUDFLARE, FOUNDRY, GROQ

CALLS = 8
EXAMINER = (
    "You are a friendly English speaking examiner. Reply to the candidate in one or two short"
    " sentences, then ask one follow-up question. Also judge the candidate's mood."
)
ANSWER = (
    "I usually go to the park near my house in the weekend because it have many tree"
    " and I can relax with my friend."
)
SCHEMA = {
    "type": "object",
    "properties": {
        "reply": {"type": "string"},
        "mood": {"type": "string", "enum": ["happy", "neutral", "sad"]},
    },
    "required": ["reply", "mood"],
    "additionalProperties": False,
}


class Input(BaseModel):
    text: str


class Turn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reply: str
    mood: Literal["happy", "neutral", "sad"]


class Watched:
    """Notes what the real adapter reported, to compare with the ledger."""

    def __init__(self, llm: ChatLlm) -> None:
        self._llm = llm
        self.reply: LlmReply | None = None
        self.seconds = 0.0

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        self.reply = None
        started = time.monotonic()
        try:
            self.reply = await self._llm.complete(model, request)
            return self.reply
        finally:
            self.seconds = time.monotonic() - started


async def talk(steps: Steps, payload: Input) -> Turn:
    return await steps.llm(
        "talk", EXAMINER, {"text": Untrusted(payload.text)}, Turn.model_validate_json, SCHEMA
    )


async def call(engine: AsyncEngine, llm: Watched, target: str, route: Route) -> float | None:
    """The seconds a good call took, or None after printing what was wrong."""
    request = uuid4()
    runner = OperationRunner(Ledger(engine), {target.split(":", 1)[0]: llm})
    try:
        await runner.run(
            UseCase("live-check", 90, {"talk": route}, talk), request, uuid4(), Input(text=ANSWER)
        )
    except ApiError as error:
        print("no answer:", error.code)
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT status, error_code, input_quantity, cached_input_quantity,"
                " output_quantity, cost FROM ai_cost.attempt WHERE request_id = :request"
            ),
            {"request": request},
        )
        [row] = found.all()
    reply = llm.reply
    usage = reply and (reply.input_tokens, reply.cached_tokens, reply.output_tokens)
    recorded = (row.input_quantity, row.cached_input_quantity, row.output_quantity)
    good = row.status == "SUCCEEDED" and None not in recorded and recorded == usage
    print(
        "ok  " if good else "FAIL",
        f"{target} {route.effort} {llm.seconds:.2f}s adapter {usage} ledger {recorded}"
        f" {row.status} {row.error_code or ''} {row.cost} USD",
    )
    return llm.seconds if good else None


async def main() -> int:
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real = settings.real
    llms = {
        GROQ: groq(real.groq_key.get_secret_value()),
        CLOUDFLARE: cloudflare(
            real.cloudflare_account_id, real.cloudflare_token.get_secret_value()
        ),
        FOUNDRY: foundry(real.foundry_endpoint, real.foundry_key.get_secret_value()),
    }
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)

    async def measure(target: str) -> list[float | None]:
        watched = Watched(llms[target])
        # One after another, as in a conversation, and long enough to see the slowest answer.
        return [
            await call(engine, watched, target, Route({target: 30}, 300, "low"))
            for _ in range(CALLS)
        ]

    try:
        results = await asyncio.gather(*(measure(target) for target in llms))
        careful = await call(
            engine, Watched(llms[FOUNDRY]), FOUNDRY, Route({FOUNDRY: 60}, 2000, "high")
        )
    finally:
        for llm in llms.values():
            await llm.close()
        await engine.dispose()

    for target, times in zip(llms, results, strict=True):
        good = [seconds for seconds in times if seconds is not None]
        if good:
            print(
                f"{target}: {len(good)}/{CALLS} good,"
                f" median {median(good):.2f}s, slowest {max(good):.2f}s"
            )
    return 0 if careful is not None and all(None not in times for times in results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
