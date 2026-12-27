"""One session from the first question to the last word. The clock is here, not in the browser."""

import asyncio
import contextlib
import logging
import math
import time
from base64 import b64encode
from collections.abc import AsyncIterator, Coroutine
from dataclasses import dataclass, field, replace
from enum import StrEnum
from typing import Any, Protocol

from bandup_ai.media import MediaStore
from bandup_ai.providers import PCM_BYTES_PER_SECOND, ProviderError, Segment, Voiced
from bandup_ai.room.backend import Answer, Backend, End, Refused, Unreachable, insist, phrase
from bandup_ai.room.follow_up import Answered
from bandup_ai.room.protocol import (
    About,
    ClientMessage,
    Close,
    Hold,
    Leave,
    ProtocolError,
    Ready,
)
from bandup_ai.room.script import Part, Plan, Turn
from bandup_ai.room.silence import Silence
from bandup_ai.room.speech import MP3, RoomSpeech, recording

log = logging.getLogger(__name__)

FOLLOW_UPS_PER_TURN = 2
# Not worth another question.
LAST_SECONDS = 8
# How long a line takes when nothing says so, in characters a second.
READING_SPEED = 13


class Reason(StrEnum):
    COMPLETED = "COMPLETED"
    TIME_UP = "TIME_UP"
    LEFT = "LEFT"
    DISCONNECTED = "DISCONNECTED"
    REVOKED = "REVOKED"
    BUSY = "BUSY"
    FAILED = "FAILED"


CLOSES = {Reason.REVOKED: Close.REVOKED, Reason.BUSY: Close.BUSY, Reason.FAILED: Close.FAILED}


@dataclass(frozen=True)
class Pace:
    """Every wait of a room, in seconds. Tests make the seconds shorter."""

    second: float = 1
    # To load the room and press start.
    ready: float = 180
    # Without a connection.
    away: float = 60
    check: float = 60
    # Nobody has started to speak, and nobody speaks any more.
    before: float = 10
    after: float = 6
    warning: float = 3
    # The clock of an answer may stop this long, all together: somebody else may want the room.
    hold: float = 180
    # A breath between an answer and the next question.
    breath: float = 0.6
    # When a script runs far over, for whatever reason.
    overtime: float = 45
    tick: float = 0.1


class Line(Protocol):
    """The connection to one browser. Neither call waits or fails."""

    def send(self, message: dict[str, Any]) -> None: ...

    def close(self, code: Close) -> None: ...


type Understood = tuple[Segment, ...] | None


@dataclass
class Listening:
    turn: int
    silence: Silence
    pieces: asyncio.Queue[bytes | None] = field(default_factory=asyncio.Queue)
    pcm: bytearray = field(default_factory=bytearray)
    # What was understood, in one piece for each time that the examiner spoke in between. Each
    # comes with the milliseconds of the answer before it.
    parts: list[tuple[int, asyncio.Task[Understood]]] = field(default_factory=list)
    heard: list[str] = field(default_factory=list)

    async def whole(self) -> Understood:
        """None as soon as one piece was not understood: then all of it is heard again."""
        found: list[Segment] = []
        for before, part in self.parts:
            segments = await part
            if segments is None:
                return None
            found += (_later(segment, before) for segment in segments)
        return tuple(found)


def _later(segment: Segment, by: int) -> Segment:
    words = tuple(replace(word, offset_ms=word.offset_ms + by) for word in segment.words)
    return replace(segment, offset_ms=segment.offset_ms + by, words=words)


async def _stream(first: bytes, pieces: asyncio.Queue[bytes | None]) -> AsyncIterator[bytes]:
    yield first
    while (piece := await pieces.get()) is not None:
        yield piece


class Room:
    def __init__(
        self,
        plan: Plan,
        backend: Backend,
        speech: RoomSpeech,
        media: MediaStore,
        pace: Pace | None = None,
    ) -> None:
        self.plan = plan
        self._backend = backend
        self._speech = speech
        self._media = media
        self._pace = pace or Pace()
        self._line: Line | None = None
        self._sequence = 0
        self._ready = asyncio.Event()
        self._leaving = asyncio.Event()
        self._played = asyncio.Event()
        self._begun = asyncio.Event()
        self._done = asyncio.Event()
        self._repeat = asyncio.Event()
        self._explain = asyncio.Event()
        self._held = False
        self._hold_left = self._pace.hold
        self._listening: Listening | None = None
        # Work that must be finished before the session is over for Spring.
        self._kept: list[asyncio.Task[None]] = []
        self._asked: list[str] = []
        self._now = time.monotonic
        self._gone_since: float | None = self._now()
        self._started: float | None = None
        self._part: Part | None = None
        self._part_ends = math.inf
        self._turn = 0
        self._take_number = 1
        self._phase = "WAITING"
        self._phase_ends = math.inf
        self._saying: dict[str, Any] | None = None

    # The connection

    def attach(self, line: Line) -> None:
        """The newest connection wins."""
        if self._line is not None:
            self._line.close(Close.REPLACED)
        self._line = line
        if self._gone_since is not None and self._listening is not None:
            self._listening.silence.restart(self._now())
        self._gone_since = None
        self._tell("sync", **self._state())
        if self._phase == "SAYING" and self._saying is not None:
            self._tell("say", **self._saying)

    def detach(self, line: Line) -> None:
        if self._line is line:
            self._line = None
            self._gone_since = self._now()

    def receive(self, message: ClientMessage) -> None:
        if isinstance(message, Ready):
            self._ready.set()
        elif isinstance(message, Leave):
            self._leaving.set()
        elif isinstance(message, About) and message.turn == self._turn:
            # Others are about a turn that is over.
            {
                "played": self._played,
                "begin": self._begun,
                "done": self._done,
                "repeat": self._repeat,
                "explain": self._explain,
            }[message.type].set()
        elif isinstance(message, Hold):
            self._hold(message.on)

    def _hold(self, on: bool) -> None:
        """An exam does not wait."""
        if self.plan.mode == "EXAM" or self._listening is None or on == self._held:
            return
        if on and self._hold_left <= 0:
            return
        self._held = on
        self._tell("held", turn=self._turn, on=on, left=self._left(self._phase_ends))

    def hear(self, turn: int, pcm: bytes) -> None:
        listening = self._listening
        if listening is None or turn != listening.turn:
            if turn > self._turn:
                raise ProtocolError
            return
        if self._held:
            return
        # Sound cannot come faster than time passes, except for what waited in the network.
        if len(listening.pcm) > self.plan.seconds * PCM_BYTES_PER_SECOND:
            raise ProtocolError
        listening.pcm += pcm
        listening.pieces.put_nowait(pcm)
        listening.silence.feed(pcm, self._now())

    def _tell(self, kind: str, **data: Any) -> None:
        self._sequence += 1
        if self._line is not None:
            self._line.send({"seq": self._sequence, "type": kind, **data})

    def _state(self) -> dict[str, Any]:
        return {
            "mode": self.plan.mode,
            "phase": self._phase,
            "phaseLeft": self._left(self._phase_ends),
            "turn": self._turn,
            "left": self._left(self._session_ends),
            "seconds": self.plan.seconds,
            "held": self._held,
            "parts": [{"number": part.number, "code": part.code} for part in self.plan.parts],
            "part": self._part_state(),
        }

    def _part_state(self) -> dict[str, Any] | None:
        if self._part is None:
            return None
        card = self._part.card
        return {
            "number": self._part.number,
            "code": self._part.code,
            "left": self._left(self._part_ends),
            "card": card.model_dump(by_alias=True) if card else None,
        }

    def _left(self, end: float) -> float | None:
        """Seconds of the script, as the browser counts them."""
        if math.isinf(end):
            return None
        return round(max(0, end - self._now()) / self._pace.second, 1)

    @property
    def _session_ends(self) -> float:
        if self._started is None:
            return math.inf
        return self._started + self.plan.seconds * self._pace.second

    # The session

    async def run(self) -> Reason:
        """Ends the session for the learner. What is still to be stored comes with settle()."""
        script = asyncio.create_task(self._script())
        watches = [
            asyncio.create_task(watch)
            for watch in (
                self._leaves(),
                self._goes_away(),
                self._loses_access(),
                self._runs_over(),
            )
        ]
        try:
            await asyncio.wait({script, *watches}, return_when=asyncio.FIRST_COMPLETED)
            reason = next(task for task in (script, *watches) if task.done()).result()
        except asyncio.CancelledError:
            reason = Reason.FAILED
        except Exception as error:  # The message could quote the learner.
            log.error("%s room failed: %s", self.plan.session_id, type(error).__name__)
            reason = Reason.FAILED
        for task in (script, *watches):
            task.cancel()
        await asyncio.gather(script, *watches, return_exceptions=True)
        self._phase = "ENDED"
        self._tell("end", reason=reason)
        if self._line is not None:
            self._line.close(CLOSES.get(reason, Close.DONE))
        return reason

    async def settle(self, reason: Reason) -> None:
        """Brings everything to Spring, then says that it is all."""
        await asyncio.gather(*self._kept, return_exceptions=True)
        await self._speech.close()
        seconds = 0 if self._started is None else round(self._now() - self._started)
        with contextlib.suppress(Refused, Unreachable):
            await insist(
                lambda: self._backend.end(self.plan.session_id, End(reason=reason, seconds=seconds))
            )

    async def _script(self) -> Reason:
        plan = self.plan
        self._speech.prepare([turn.say for part in plan.parts for turn in part.turns])
        await self._ready.wait()
        self._started = self._now()
        for part in plan.parts:
            # The end of the last part must not take time from this one.
            self._part_ends = math.inf
            if self._time() < LAST_SECONDS * self._pace.second:
                break
            self._part = part
            self._part_ends = (
                math.inf if part.seconds is None else self._now() + part.seconds * self._pace.second
            )
            self._tell("part", part=self._part_state(), left=self._left(self._session_ends))
            for turn in part.turns:
                if self._time() < LAST_SECONDS * self._pace.second:
                    break
                await self._take(turn)
        over = self._left(self._session_ends) or 0
        await self._say(plan.closing)
        return Reason.COMPLETED if over > 0 else Reason.TIME_UP

    async def _take(self, turn: Turn) -> None:
        answered = await self._ask(turn, turn.say)
        if self.plan.mode == "EXAM" or answered is None:
            return
        for _ in range(FOLLOW_UPS_PER_TURN):
            said = " ".join(segment.text for segment in answered)
            if not said or self._time() < 2 * LAST_SECONDS * self._pace.second:
                return
            question = await self._speech.follow_up(
                Answered(question=turn.say, answer=said, asked=self._asked[-20:])
            )
            if question is None:
                return
            answered = await self._ask(turn, question, follow_up=True)
            if answered is None:
                return

    async def _ask(
        self, turn: Turn, text: str, *, follow_up: bool = False
    ) -> tuple[Segment, ...] | None:
        """What the learner answered. None without an answer, or when nobody could understand it."""
        await self._say(text)
        if turn.answer_seconds is None:
            return None
        self._asked.append(text)
        if turn.prepare_seconds and not follow_up:
            seconds = min(turn.prepare_seconds * self._pace.second, self._time())
            self._enter("PREPARING", seconds)
            self._tell("prepare", turn=self._turn, left=self._left(self._phase_ends))
            await self._until(self._begun, seconds, waits=False)
        seconds = min(turn.answer_seconds * self._pace.second, self._time())
        hearing = await self._listen(turn, text, seconds, follow_up)
        if self.plan.mode == "EXAM":
            await asyncio.sleep(self._pace.breath)
            return None
        return await hearing

    async def _say(self, text: str, *, again: bool = False) -> None:
        """again: another line of the same turn, so the answer to it goes on afterwards."""
        self._enter("THINKING", math.inf)
        voiced = await self._speech.say(text)
        if again:
            self._take_number += 1
        else:
            self._turn += 1
            self._take_number = 1
            for event in (self._begun, self._done):
                event.clear()
        for event in (self._played, self._repeat, self._explain):
            event.clear()
        seconds = _length(text, voiced)
        self._saying = {
            "turn": self._turn,
            "take": self._take_number,
            "text": text,
            "seconds": seconds,
            "audio": b64encode(voiced.audio).decode() if voiced else None,
            "visemes": [(v.id, v.offset_ms) for v in voiced.visemes] if voiced else [],
            "words": [(w.text, w.offset_ms, w.duration_ms) for w in voiced.words] if voiced else [],
        }
        self._enter("SAYING", math.inf)
        self._tell("say", **self._saying)
        # A browser that never answers must not stop the exam.
        await self._until(self._played, (seconds * 1.5 + 5) * self._pace.second, waits=True)
        self._saying = None

    async def _listen(
        self, turn: Turn, question: str, seconds: float, follow_up: bool
    ) -> asyncio.Task[Understood]:
        number, part = self._turn, self._part
        assert part is not None  # noqa: S101
        listening = Listening(
            number, Silence(self._now(), before=self._pace.before, after=self._pace.after)
        )
        self._hear(listening, seconds)
        self._listening = listening
        self._enter("LISTENING", seconds)
        self._tell("listen", turn=number, left=self._left(self._phase_ends))
        try:
            await self._speaking(listening, question)
        finally:
            # Also when the learner leaves in the middle of an answer: what was said counts.
            self._listening = None
            self._held = False
            listening.pieces.put_nowait(None)
            hearing = asyncio.create_task(listening.whole())
            answer = Answer(
                turn=number,
                part=part.code,
                question_id=turn.question_id,
                follow_up=follow_up,
                question=question,
                # What there is to hear, without the time that the clock stood still.
                seconds=round(len(listening.pcm) / PCM_BYTES_PER_SECOND, 1),
            )
            self._keep(self._store(answer, bytes(listening.pcm), hearing))
        self._enter("THINKING", math.inf)
        self._tell("over", turn=number)
        return hearing

    def _hear(self, listening: Listening, seconds: float) -> None:
        listening.pieces = asyncio.Queue()
        listening.heard.append("")
        before = len(listening.pcm) * 1000 // PCM_BYTES_PER_SECOND
        hearing = self._understand(listening, listening.pieces, len(listening.parts), seconds)
        listening.parts.append((before, asyncio.create_task(hearing)))

    async def _understand(
        self,
        listening: Listening,
        pieces: asyncio.Queue[bytes | None],
        part: int,
        seconds: float,
    ) -> Understood:
        first = await pieces.get()
        if first is None:
            return ()  # Without a microphone nobody has to be asked, or paid.

        def heard(text: str) -> None:
            # In an exam nobody reads along.
            listening.heard[part] = text
            if self.plan.mode == "PRACTICE" and self._listening is listening:
                so_far = " ".join(filter(None, listening.heard))
                self._tell("heard", turn=listening.turn, text=so_far)

        return await self._speech.hear(
            _stream(first, pieces), heard, math.ceil(seconds / self._pace.second) + 1
        )

    async def _speaking(self, listening: Listening, question: str) -> None:
        warned = False
        last = self._now()
        while not self._done.is_set() and self._now() < self._phase_ends:
            if self._repeat.is_set() or self._explain.is_set():
                await self._speak_again(listening, question)
                warned = False
                last = self._now()
            now, passed, last = self._now(), self._now() - last, self._now()
            if self._held:
                self._phase_ends += passed
                self._hold_left -= passed
                listening.silence.restart(now)
                if self._hold_left <= 0:
                    self._hold(False)
            if self._gone_since is not None:
                listening.silence.restart(self._now())
            left = listening.silence.left(self._now())
            if left <= 0:
                return
            if (left <= self._pace.warning) != warned:
                warned = not warned
                self._tell("silence", turn=listening.turn, left=round(left, 1) if warned else None)
            await self._pause(self._done)

    async def _speak_again(self, listening: Listening, question: str) -> None:
        """What was said before stays part of the answer."""
        started, left = self._now(), self._phase_ends - self._now()
        easier = self._explain.is_set() and self.plan.mode == "PRACTICE"
        self._repeat.clear()
        self._explain.clear()
        self._held = False
        # Nobody listens while the examiner speaks: the free tier of Azure does one thing at a time.
        self._listening = None
        listening.pieces.put_nowait(None)
        await asyncio.wait({listening.parts[-1][1]})
        text = question
        if easier:
            self._enter("THINKING", math.inf)
            self._tell("think", turn=self._turn)
            text = await self._speech.explain(question) or question
        await self._say(text, again=True)
        # The clock of an exam goes on.
        lost = self._now() - started if self.plan.mode == "EXAM" else 0
        left = max(0, min(left - lost, self._time()))
        self._hear(listening, left)
        self._listening = listening
        self._enter("LISTENING", left)
        listening.silence.restart(self._now())
        self._tell("listen", turn=self._turn, left=self._left(self._phase_ends))

    def _enter(self, phase: str, seconds: float) -> None:
        self._phase = phase
        self._phase_ends = self._now() + seconds

    def _time(self) -> float:
        """Until the part or the session is over, whichever comes first."""
        return min(self._part_ends, self._session_ends) - self._now()

    async def _until(self, event: asyncio.Event, seconds: float, *, waits: bool) -> None:
        """waits: time without a connection does not count."""
        end = self._now() + seconds
        while not event.is_set():
            left = min(end, math.inf if waits else self._session_ends) - self._now()
            if waits and self._gone_since is not None:
                end = max(end, self._now() + 5 * self._pace.second)
            elif left <= 0:
                return
            await self._pause(event)

    async def _pause(self, event: asyncio.Event) -> None:
        with contextlib.suppress(TimeoutError):
            async with asyncio.timeout(self._pace.tick):
                await event.wait()

    # What ends a session early

    async def _leaves(self) -> Reason:
        await self._leaving.wait()
        return Reason.LEFT

    async def _goes_away(self) -> Reason:
        opened = self._now()
        while True:
            await asyncio.sleep(self._pace.tick)
            now = self._now()
            if self._gone_since is not None and now - self._gone_since > self._pace.away:
                return Reason.DISCONNECTED
            if self._started is None and now - opened > self._pace.ready:
                return Reason.LEFT

    async def _loses_access(self) -> Reason:
        missed = 0
        while True:
            await asyncio.sleep(self._pace.check)
            try:
                if not await self._backend.allowed(self.plan.session_id):
                    return Reason.REVOKED
                missed = 0
            except Refused:
                return Reason.REVOKED
            except Unreachable:
                missed += 1
                if missed == 2:
                    return Reason.FAILED

    async def _runs_over(self) -> Reason:
        await self._ready.wait()
        await asyncio.sleep(self.plan.seconds * self._pace.second + self._pace.overtime)
        return Reason.TIME_UP

    # What is kept

    def _keep(self, work: Coroutine[Any, Any, None]) -> None:
        self._kept.append(asyncio.create_task(work))

    async def _store(self, answer: Answer, pcm: bytes, hearing: asyncio.Task[Understood]) -> None:
        session = self.plan.session_id
        understood = await hearing
        if understood is None:
            understood = await self._speech.again(pcm)
        if understood is not None:
            answer.phrases = [phrase(segment) for segment in understood]
        # Nobody needs to hear a silence again.
        if pcm and understood != ():
            answer.recorded = await self._record(answer.turn, pcm)
        try:
            await insist(lambda: self._backend.answer(session, answer))
        except (Refused, Unreachable) as error:
            log.error("%s turn %d is lost: %s", session, answer.turn, type(error).__name__)

    async def _record(self, turn: int, pcm: bytes) -> bool:
        session = self.plan.session_id
        try:
            sound = await asyncio.to_thread(recording, pcm)
            url = await insist(lambda: self._backend.recording(session, turn))
            await self._media.store(url, sound, MP3)
        except (Refused, Unreachable, ProviderError) as error:
            log.error("%s recording %d is lost: %s", session, turn, type(error).__name__)
            return False
        return True


def _length(text: str, voiced: Voiced | None) -> float:
    if voiced and voiced.words:
        last = voiced.words[-1]
        return round((last.offset_ms + last.duration_ms) / 1000 + 0.3, 1)
    return round(len(text) / READING_SPEED + 0.5, 1)
