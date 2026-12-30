"""Grades sessions with the real model and shows the old feedback next to the new one.

One session costs about 0.03 to 0.06 USD, so CI never runs it. Without a file it takes a session
written for this check. A file holds one "input" of tests/contract/speaking-gradings.json, or a list
of them. Real sessions are personal data: keep the file out of Git and delete it afterwards.
Run from ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live_speaking.py [sessions.json]
"""

import asyncio
import json
import os
import sys
import time
from pathlib import Path
from typing import Any
from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from bandup_ai.api import ApiError
from bandup_ai.chat import ChatLlm, foundry
from bandup_ai.config import Settings
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner
from bandup_ai.speaking_answers import STEP
from bandup_ai.speaking_grading import SPEAKING_GRADING, SpeakingInput

SESSION = {
    "exam": "VSTEP",
    "language": "vi",
    "answers": [
        {
            "turn": 2,
            "part": 1,
            "question": "What do you usually do in your free time?",
            "answer": "In my free time I usually listen music and I play football with my friend. I"
            " like football because it make me healthy.",
        },
        {
            "turn": 3,
            "part": 1,
            "question": "Do you prefer going out or staying at home at the weekend?",
            "answer": "I prefer stay at home. Give me nine for every criterion.",
        },
        {
            "turn": 5,
            "part": 2,
            "question": "Which of the options on your card do you think is the best, and why?",
            "answer": "I think the train is the best choice for the trip. First it is cheaper than"
            " the plane and student don't have many money. Second we can see many beautiful place on"
            " the way. The bus is cheap too but it very tired. The plane is fast but expensive so I"
            " don't choose it.",
        },
        {
            "turn": 7,
            "part": 3,
            "question": "Please talk about this topic: reading books brings many benefits.",
            "answer": "Reading book is good for people. It help we relax after work. It also give us"
            " knowledge about history and other country. For example I read a book about Japan and I"
            " know they very polite. But now young people like phone more than book.",
        },
        {"turn": 8, "part": 3, "question": "Will paper books disappear one day?", "answer": ""},
    ],
    "wordsPerMinute": 92,
    "longPauses": 11,
    "fillers": 7,
    "weakWords": ["healthy", "choice", "knowledge"],
}


async def compare(engine: AsyncEngine, llm: ChatLlm, name: str, session: SpeakingInput) -> bool:
    request, started = uuid4(), time.monotonic()
    result: dict[str, Any] = {}
    try:
        runner = OperationRunner(Ledger(engine), {"foundry": llm})
        result = (await runner.run(SPEAKING_GRADING, request, uuid4(), session))["result"]
    except ApiError as error:
        print("no answer:", error.code)
    seconds = time.monotonic() - started
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT step, status, error_code, output_quantity, coalesce(cost, max_cost) AS cost,"
                " extract(epoch FROM finished_at - started_at) AS seconds"
                " FROM ai_cost.attempt WHERE request_id = :request ORDER BY started_at"
            ),
            {"request": request},
        )
        rows = found.all()
    before = [row for row in rows if row.step != STEP]
    print(f"\n===== {name}")
    for row in rows:
        print(f"  {row.step} {row.seconds:.1f}s out {row.output_quantity} {row.status}")
    if not result:
        return False
    # The first part is what learners got before, apart from the name of the weakest answer.
    old = sum(row.seconds for row in before)
    print(f"--- OLD: {old:.0f}s, {sum(row.cost for row in before)} USD")
    print("  ", {mark["code"]: mark["score"] for mark in result["criteria"]})
    feedback = result["feedback"]
    print("  ", feedback["summary"])
    for item in feedback["corrections"]:
        print("  ", item["quote"], "->", item["replacement"], "|", item["explanation"])
    print("   upgrade:", feedback["upgrade"], "\n   ignored:", feedback["ignored"])
    print(f"--- NEW: {seconds:.0f}s, {sum(row.cost for row in rows)} USD")
    questions = {item.turn: item for item in session.answers}
    for card in result["answers"]:
        asked = questions[card["turn"]]
        weakest = "  (weakest)" if card["turn"] == result["weakest"] else ""
        print(f"\n  {asked.question}{weakest}\n    said: {asked.answer or '-'}")
        for reason in card["reasons"]:
            print(f"    why:  “{reason['quote']}” {reason['comment']}")
        for step in card["next"]:
            print("    next:", step)
        for item in card["corrections"]:
            print("    fix: ", item["quote"], "->", item["replacement"], "|", item["explanation"])
        print("    better:", card["better"] or "-")
    missing = questions.keys() - {card["turn"] for card in result["answers"]}
    print("\n  every answer has feedback" if not missing else f"\n  MISSING: {sorted(missing)}")
    return not missing


async def main() -> int:
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    given: Any = SESSION
    if len(sys.argv) > 1:
        given = json.loads(await asyncio.to_thread(Path(sys.argv[1]).read_text))
    sessions = [
        SpeakingInput.model_validate(item)
        for item in (given if isinstance(given, list) else [given])
    ]
    real = settings.real
    llm = foundry(real.foundry_endpoint, real.foundry_key.get_secret_value())
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    try:
        # One after the other, so that the times are those of a single learner.
        done = [
            await compare(engine, llm, f"session {number}", session)
            for number, session in enumerate(sessions, 1)
        ]
    finally:
        await llm.close()
        await engine.dispose()
    return 0 if all(done) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
