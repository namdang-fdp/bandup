"""Has the real model write one part of a test, solves it again, and prints what it cost.

Two paid calls, or up to twelve when answers are no use: about 0.07 USD for a reading part. The
estimate comes first, as in the form. With --voices it also makes voices.mp3 with one sentence of
every voice that a listening part may use, which is free on F0. CI never runs it.
Run from ai-service/ with the real-mode variables of .env.example and a migrated database:
    uv run python tests/live_generation.py [--exam IELTS] [--part LISTENING_PART_1] [--voices]
"""

import argparse
import asyncio
import os
import shutil
import sys
from io import BytesIO
from pathlib import Path
from typing import IO, Any
from uuid import uuid4

from live_import import kinds, spent
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.api import ApiError
from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.chat import foundry
from bandup_ai.config import Settings
from bandup_ai.generating import (
    GENERATED_PART,
    GUIDES,
    PART_SOLUTION,
    PartBrief,
    PartToSolve,
    estimate,
)
from bandup_ai.ledger import Ledger
from bandup_ai.media import MediaStore
from bandup_ai.operations import OperationRunner
from bandup_ai.providers import ProviderRejected
from bandup_ai.routes import FOUNDRY, TTS
from bandup_ai.speaking import PACE, SPEECH_PIECE, VOICES, PiecesToJoin, PieceToSpeak, join

# As in PartPlanPolicy of the backend.
QUESTIONS = {
    "VSTEP LISTENING_PART_1": (8, 8),
    "VSTEP LISTENING_PART_2": (12, 12),
    "VSTEP LISTENING_PART_3": (15, 15),
    "VSTEP READING": (10, 10),
    "VSTEP SPEAKING_PART_1": (6, 6),
    "IELTS LISTENING": (10, 10),
    "IELTS READING": (13, 14),
    "IELTS SPEAKING_PART_1": (4, 6),
    "IELTS SPEAKING_PART_3": (4, 6),
}


class Memory(MediaStore):
    """Files by link, in place of the storage."""

    def __init__(self) -> None:
        super().__init__(None)
        self.files: dict[str, bytes] = {}

    async def store(self, url: str, content: bytes, content_type: str) -> None:
        self.files[url] = content

    async def fetch(self, url: str, file: IO[bytes], limit: int) -> None:
        shutil.copyfileobj(BytesIO(self.files[url]), file)
        file.seek(0)


def brief(asked: Any) -> PartBrief:
    skill = asked.part.split("_")[0]
    fewest, most = QUESTIONS.get(
        f"{asked.exam} {asked.part}", QUESTIONS.get(f"{asked.exam} {skill}", (1, 1))
    )
    return PartBrief.model_validate(
        {
            "examCode": asked.exam,
            "part": asked.part,
            "questionTypes": kinds(asked.exam, skill),
            "minQuestions": fewest,
            "maxQuestions": most,
            "level": asked.level,
            "topic": asked.topic,
            "samples": [],
        }
    )


async def generate(runner: OperationRunner, ledger: Ledger, asked: Any) -> None:
    wanted = brief(asked)
    cost = estimate(wanted, await ledger.prices([FOUNDRY, TTS]))
    print(f"estimate: {cost.expected:.4f} USD, at most {cost.most:.4f} USD for one version")
    user = uuid4()
    part = (await runner.run(GENERATED_PART, uuid4(), user, wanted))["result"]
    section = part["section"]
    heard = [turn for script in part["scripts"] for turn in script]
    print(section["title"], section["content"]["passage"] or "", sep="\n")
    for turn in heard:
        print(f"{turn['speaker']}: {turn['text']}")
    keys: dict[int, list[str]] = {}
    for group in section["groups"]:
        print("---", group["questionType"], group["instructions"] or "", group["content"]["text"])
        for question in group["questions"]:
            keys[question["number"]] = question["answers"]
            print(question["number"], question["prompt"], question["answers"])
            print("  ", question["explanation"])
    if wanted.skill in ("WRITING", "SPEAKING"):
        return
    passage = section["content"]["passage"] or "\n".join(turn["text"] for turn in heard)
    to_solve = PartToSolve.model_validate(
        {
            "examCode": asked.exam,
            "part": asked.part,
            "passage": passage,
            "groups": [
                {
                    "questionType": group["questionType"],
                    "instructions": group["instructions"],
                    "text": group["content"]["text"],
                    "options": group["content"]["options"],
                    "questions": [
                        {
                            "number": question["number"],
                            "text": question["prompt"]["text"] or "",
                            "options": question["prompt"]["options"],
                        }
                        for question in group["questions"]
                    ],
                }
                for group in section["groups"]
            ],
        }
    )
    solved = (await runner.run(PART_SOLUTION, uuid4(), user, to_solve))["result"]["solutions"]
    # Options by key. For words the backend also forgives capitals and accepts every spelling.
    differ = [s for s in solved if not agrees(s["answers"], keys[s["number"]])]
    for one in differ:
        print("DIFFERENT", one["number"], "key", keys[one["number"]], "solver", one["answers"])
    several = sum(bool(one["others"]) for one in solved)
    unproven = sum(one["quote"] is None for one in solved)
    print(
        f"The solver disagreed on {len(differ)} of {len(solved)} questions"
        f" ({len(differ) / len(solved):.0%}), saw several answers in {several},"
        f" gave no quote in {unproven}"
    )


def agrees(found: list[str], key: list[str]) -> bool:
    given, right = ({text.strip().casefold() for text in texts} for texts in (found, key))
    # A choice has one letter for each answer. A gap takes any of its spellings.
    letters = all(len(text) == 1 for text in right)
    return given == right if letters else bool(given) and given <= right


async def voices(runner: OperationRunner, media: Memory, target: Path) -> None:
    for speaker in VOICES:
        text = f"This is the voice of {speaker.replace('_', ' ').lower()}."
        piece = {"text": text, "speaker": speaker, "uploadUrl": speaker}
        await runner.run(SPEECH_PIECE, uuid4(), uuid4(), PieceToSpeak.model_validate(piece))
    pieces = [{"url": speaker, "pauseMs": 600} for speaker in VOICES]
    joined = await join(
        media, PiecesToJoin.model_validate({"pieces": pieces, "uploadUrl": "joined"})
    )
    await asyncio.to_thread(target.write_bytes, media.files["joined"])
    print(f"{target}: {len(VOICES)} voices, {joined.duration_ms / 1000:.1f} seconds")


async def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--exam", choices=("VSTEP", "IELTS"), default="VSTEP")
    parser.add_argument("--part", default="READING_PASSAGE_1")
    parser.add_argument("--topic", default="The history of clocks")
    parser.add_argument("--level", choices=("B1", "B2", "C1"), default="B2")
    parser.add_argument("--voices", action="store_true")
    asked = parser.parse_args()
    if (asked.exam, asked.part) not in GUIDES:
        parser.error("this exam has no such part")
    settings = Settings.from_env(os.environ)
    if settings.real is None:
        print("Refused: AI_PROVIDER is not real")
        return 1
    real = settings.real
    llm = foundry(real.foundry_endpoint, real.foundry_key.get_secret_value())
    speech = AzureSpeech(real.speech_region, real.speech_key.get_secret_value())
    engine = create_async_engine(settings.database_url.get_secret_value(), hide_parameters=True)
    ledger, media = Ledger(engine), Memory()
    runner = OperationRunner(
        ledger, {"foundry": llm}, {"azure-speech": speech}, media, speech_pace=PACE
    )
    before = await spent(engine)
    print(f"{before} USD in this database before")
    try:
        await generate(runner, ledger, asked)
        if asked.voices:
            await voices(runner, media, Path("voices.mp3"))
    except (ApiError, ProviderRejected) as error:
        print("no answer:", error.code)
        return 1
    finally:
        after = await spent(engine)
        print(f"{after} USD after, so this run cost {after - before} USD")
        await llm.close()
        await speech.close()
        await media.close()
        await engine.dispose()
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
