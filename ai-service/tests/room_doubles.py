"""Stand-ins around a room: Spring, the browser and the voice."""

import asyncio
import math
from array import array
from collections.abc import AsyncIterator, Callable, Iterable
from typing import Any
from uuid import UUID, uuid4

from bandup_ai.providers import PCM_BYTES_PER_SECOND, Segment, SpokenWord, Viseme, Voiced, Word
from bandup_ai.room.backend import Answer, End, Refused, Unreachable
from bandup_ai.room.follow_up import Answered
from bandup_ai.room.machine import Pace, Room
from bandup_ai.room.protocol import About, Close, Hold, Leave, Ready
from bandup_ai.room.script import Part, Plan, Turn

# 50 times as fast: a second of the script takes 20 ms.
FAST = Pace(
    second=0.02,
    ready=5,
    away=0.4,
    check=60,
    before=0.6,
    after=0.3,
    warning=0.15,
    breath=0,
    overtime=1,
    tick=0.005,
)


def loud(seconds: float) -> bytes:
    """Speech with a gap in front, so that it stands out from the noise."""
    count = int(seconds * PCM_BYTES_PER_SECOND / 2)
    quiet = min(320, count)
    wave = (round(8000 * math.sin(i / 5)) for i in range(count - quiet))
    return array("h", [*([5] * quiet), *wave]).tobytes()


def plan(*parts: Part, **changes: Any) -> Plan:
    return Plan(
        **{
            "session_id": uuid4(),
            "user_id": uuid4(),
            "mode": "EXAM",
            "voice": "en-US-JennyNeural",
            "seconds": 600,
            "parts": list(parts) or [part(1, question("What do you do?"))],
            "closing": "That is the end.",
            **changes,
        }
    )


def part(number: int, *turns: Turn, seconds: int | None = 300) -> Part:
    return Part(number=number, code=f"SPEAKING_PART_{number}", seconds=seconds, turns=list(turns))


def question(say: str, answer: int = 60, prepare: int = 0) -> Turn:
    return Turn(say=say, question_id=uuid4(), answer_seconds=answer, prepare_seconds=prepare)


class Spring:
    def __init__(self) -> None:
        self.tickets: dict[str, Plan] = {}
        self.access: list[bool | Exception] = []
        self.answers: list[Answer] = []
        self.ends: list[End] = []
        self.plans: list[UUID] = []
        # Set, it holds up the end of every session.
        self.wait: asyncio.Event | None = None
        # What the next calls to answer raise.
        self.trouble: list[Exception] = []

    async def exchange(self, ticket: str) -> Plan:
        if ticket not in self.tickets:
            raise Refused("TICKET_INVALID")
        self.plans.append(self.tickets[ticket].session_id)
        return self.tickets.pop(ticket)

    async def allowed(self, session: UUID) -> bool:
        answer = self.access.pop(0) if self.access else True
        if isinstance(answer, Exception):
            raise answer
        return answer

    async def recording(self, session: UUID, turn: int) -> str:
        return f"http://media/{turn}"

    async def answer(self, session: UUID, answer: Answer) -> None:
        if self.trouble:
            raise self.trouble.pop(0)
        self.answers.append(answer)

    async def end(self, session: UUID, end: End) -> None:
        if self.wait is not None:
            await self.wait.wait()
        self.ends.append(end)


def said(text: str) -> tuple[Segment, ...]:
    return (Segment(text, 0, 500, 90, 80, (Word(text, 0, 500, 90, None),)),)


class Speech:
    """Understands every sound as the same words, and nothing in silence."""

    def __init__(self) -> None:
        self.spoken: list[str] = []
        self.heard: list[bytes] = []
        self.deaf = False
        self.mute = False
        self.follow_ups: list[str | None] = []
        self.answered: list[Answered] = []
        self.batches: list[bytes] = []
        self.easier: str | None = "In other words, why?"

    def prepare(self, lines: Iterable[str]) -> None:
        pass

    async def say(self, text: str) -> Voiced | None:
        self.spoken.append(text)
        if self.mute:
            return None
        return Voiced(b"MP3", (Viseme(4, 10),), (SpokenWord(text.split()[0], 10, 200),))

    async def hear(
        self, audio: AsyncIterator[bytes], heard: Callable[[str], None], seconds: int
    ) -> tuple[Segment, ...] | None:
        pcm = b""
        async for piece in audio:
            pcm += piece
            heard("I think")
        self.heard.append(pcm)
        if self.deaf:
            return None
        return said("I think so") if max(pcm, default=0) > 100 else ()

    async def again(self, pcm: bytes) -> tuple[Segment, ...] | None:
        self.batches.append(pcm)
        return said("I think so too")

    async def follow_up(self, answered: Answered) -> str | None:
        self.answered.append(answered)
        return self.follow_ups.pop(0) if self.follow_ups else None

    async def explain(self, question: str) -> str | None:
        return self.easier

    async def close(self) -> None:
        pass


class Media:
    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}

    async def store(self, url: str, content: bytes, content_type: str) -> None:
        self.files[url] = content


class Browser:
    """Answers every question for so many seconds, unless a test does it by hand."""

    def __init__(self, room: Room | None = None, talks: float = 1, by_hand: bool = False) -> None:
        self.room = room
        self.talks = talks
        self.by_hand = by_hand
        self.told: list[dict[str, Any]] = []
        self.closed: Close | None = None

    def send(self, message: dict[str, Any]) -> None:
        self.told.append(message)
        if self.by_hand or self.room is None:
            return
        room = self.room
        if message["type"] == "say":
            room.receive(About(type="played", turn=message["turn"]))
        if message["type"] == "listen":
            turn = message["turn"]

            def answer() -> None:
                if self.talks:
                    room.hear(turn, loud(self.talks))
                room.receive(About(type="done", turn=turn))

            asyncio.get_running_loop().call_later(0.01, answer)

    def close(self, code: Close) -> None:
        self.closed = code

    def of(self, kind: str) -> list[dict[str, Any]]:
        return [message for message in self.told if message["type"] == kind]

    async def sees(self, kind: str, count: int = 1) -> dict[str, Any]:
        async with asyncio.timeout(5):
            while len(self.of(kind)) < count:
                await asyncio.sleep(0.002)
        return self.of(kind)[count - 1]

    def says(self, kind: str) -> None:
        """About the newest turn."""
        assert self.room is not None
        if kind in ("ready", "leave"):
            told = Ready(type="ready") if kind == "ready" else Leave(type="leave")
            return self.room.receive(told)
        if kind in ("hold", "go on"):
            return self.room.receive(Hold(type="hold", on=kind == "hold"))
        turn = next(m["turn"] for m in reversed(self.told) if "turn" in m and m["type"] != "sync")
        self.room.receive(About(type=kind, turn=turn))  # type: ignore[arg-type]

    def talk(self, seconds: float) -> None:
        assert self.room is not None
        self.room.hear(self.of("listen")[-1]["turn"], loud(seconds))


UNREACHABLE = Unreachable()
