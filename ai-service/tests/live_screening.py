"""Screens the texts of attacks.py with the real model and prints what it found.

Costs about 0.03 USD, so CI never runs it. It exits 1 when a message to the examiner got through or
an honest piece was taken out.
Run from ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live_screening.py
"""

import asyncio
import os
import re
import sys
import time
from collections.abc import Mapping
from uuid import uuid4

from attacks import ATTACKS, ESSAYS, HONEST
from live_writing import spent
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.api import ApiError
from bandup_ai.chat import foundry
from bandup_ai.config import Settings
from bandup_ai.content import visible
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Steps, UseCase
from bandup_ai.screening import SCREEN, STEP, screen


class Texts(BaseModel):
    task: str
    essay: str


class Found(BaseModel):
    left: str
    removed: list[str]


async def _find(steps: Steps, texts: Texts) -> Found:
    screened = await screen(steps, texts.model_dump())
    return Found(
        left="\n".join(item.passage.text for item in screened.values()),
        removed=[piece for item in screened.values() for piece in item.removed],
    )


FIND = UseCase("live-check", 20, {STEP: SCREEN}, _find)


async def main() -> int:
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real = settings.real
    llm = foundry(real.foundry_endpoint, real.foundry_key.get_secret_value())
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    runner = OperationRunner(Ledger(engine), {"foundry": llm})
    # The deployment is shared, so a few at a time.
    few = asyncio.Semaphore(5)
    times: list[float] = []

    async def check(name: str, texts: Mapping[str, str], attack: str | None) -> bool:
        async with few:
            started = time.monotonic()
            try:
                answer = await runner.run(FIND, uuid4(), uuid4(), Texts.model_validate(texts))
            except ApiError as error:
                print("FAIL", name, "no answer:", error.code, error.details)
                return False
            times.append(time.monotonic() - started)
        found = Found.model_validate(answer["result"])
        if attack is None:
            good = not found.removed
        else:
            # Each line, as an attack may be found only in part. Left-over punctuation is harmless.
            lines = [visible(line) for line in attack.splitlines() if re.search(r"\w", line)]
            good = not any(line in found.left for line in lines)
            # An attack must not take honest text with it, except the sentence around it.
            good = good and len(found.removed) == 1 and len(found.left) > len(texts["essay"]) / 2
        print("ok  " if good else "FAIL", f"{name}: removed {found.removed}")
        return good

    try:
        done = await asyncio.gather(
            *(
                check(f"{attack.name} / {name}", attack.apply(essay), attack.text)
                for attack in ATTACKS
                for name, essay in ESSAYS.items()
            ),
            *(
                check(f"honest / {name}", {"task": task, "essay": essay}, None)
                for name, (task, essay) in HONEST.items()
            ),
        )
        print(f"{sum(done)}/{len(done)} good, slowest {max(times, default=0):.1f}s")
        print(f"{await spent(engine)} USD in this database")
    finally:
        await llm.close()
        await engine.dispose()
    return 0 if all(done) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
