"""The voice and the ears of one room. Every call goes through the cost ledger."""

import asyncio
import io
import logging
from collections.abc import AsyncIterator, Awaitable, Callable, Iterable, Mapping
from contextlib import suppress
from dataclasses import dataclass, replace
from typing import Any, Protocol
from uuid import UUID, uuid5

import av
from pydantic import BaseModel

from bandup_ai.api import ApiError
from bandup_ai.operations import NoAnswer, OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import Segment, SpeechText, Voiced, audio_seconds
from bandup_ai.room.explain import EXPLAIN, Unclear
from bandup_ai.room.follow_up import FOLLOW_UP, Answered
from bandup_ai.room.script import Plan
from bandup_ai.routes import STT, STT_S0, TTS, TTS_S0, Account

log = logging.getLogger(__name__)

# One session may not cost more than this, whatever its script says.
MAX_CHARACTERS = 6000
MAX_FOLLOW_UPS = 8
MAX_EXPLAINED = 6
VOICE_SECONDS = 8
# Behind an answer of somebody else, such as a sentence to repeat.
PATIENCE = 10
# Preparing waits for a gap, which may only come after a long answer.
CALM = 320
HEAR_SECONDS = 310
FINISH_SECONDS = 6
AGAIN_SECONDS = 150
RECORDING_BITS = 48_000
MP3 = "audio/mpeg"


class Told(BaseModel):
    """Stored with the operation. Never what was said: that belongs to Spring alone."""

    amount: int


async def _unset(_: Steps, __: BaseModel) -> Told:
    raise NotImplementedError


@dataclass(frozen=True)
class Cases:
    say: UseCase[BaseModel, Told]
    hear: UseCase[BaseModel, Told]
    again: UseCase[BaseModel, Told]


def _cases(tts: str, stt: str) -> Cases:
    return Cases(
        say=UseCase(
            feature="speaking-voice",
            # Two providers after one wait each.
            deadline=2 * (VOICE_SECONDS + CALM),
            routes={"voice": Route({tts: VOICE_SECONDS}), "read": Route({tts: VOICE_SECONDS})},
            run=_unset,
        ),
        hear=UseCase(
            feature="speaking-listen",
            deadline=HEAR_SECONDS + PATIENCE + FINISH_SECONDS,
            routes={"listen": Route({stt: HEAR_SECONDS + FINISH_SECONDS})},
            run=_unset,
        ),
        again=UseCase(
            feature="speaking-listen",
            deadline=2 * AGAIN_SECONDS,
            routes={"again": Route({stt: AGAIN_SECONDS})},
            run=_unset,
        ),
    )


BY_ACCOUNT: Mapping[Account, Cases] = {
    "FREE": _cases(TTS, STT),
    "PAID": _cases(TTS_S0, STT_S0),
}
CASES: tuple[UseCase[Any, Any], ...] = (
    *(case for cases in BY_ACCOUNT.values() for case in (cases.say, cases.hear, cases.again)),
    FOLLOW_UP,
    EXPLAIN,
)


class RoomSpeech(Protocol):
    """None always means that it did not work, and the session goes on without it."""

    def prepare(self, lines: Iterable[str]) -> None: ...

    async def say(self, text: str) -> Voiced | None: ...

    async def hear(
        self, audio: AsyncIterator[bytes], heard: Callable[[str], None], seconds: int
    ) -> tuple[Segment, ...] | None: ...

    async def again(self, pcm: bytes) -> tuple[Segment, ...] | None: ...

    async def follow_up(self, answered: Answered) -> str | None: ...

    async def explain(self, question: str) -> str | None: ...

    async def close(self) -> None: ...


class LedgerSpeech:
    def __init__(self, runner: OperationRunner, plan: Plan, account: Account = "FREE") -> None:
        self._runner = runner
        self._plan = plan
        self._account = account
        self._calls = 0
        self._characters = 0
        self._follow_ups = 0
        self._explained = 0
        self._ready: dict[str, asyncio.Task[Voiced | None]] = {}
        self._preparing: asyncio.Task[None] | None = None

    async def close(self) -> None:
        tasks = [self._preparing, *self._ready.values()]
        for task in tasks:
            if task is not None:
                task.cancel()
        await asyncio.gather(*(task for task in tasks if task), return_exceptions=True)

    def prepare(self, lines: Iterable[str]) -> None:
        """Speaks the script ahead of time, one line after the other."""

        async def one_by_one(texts: list[str]) -> None:
            for text in texts:
                await asyncio.wait({self._speaking(text, CALM)})

        self._preparing = asyncio.create_task(one_by_one(list(dict.fromkeys(lines))))

    async def say(self, text: str) -> Voiced | None:
        voiced = await asyncio.shield(self._speaking(text, PATIENCE))
        # What failed ahead of time may work now.
        return voiced or await self._voice(text, PATIENCE)

    def _speaking(self, text: str, patience: float) -> asyncio.Task[Voiced | None]:
        if text not in self._ready:
            self._ready[text] = asyncio.create_task(self._voice(text, patience))
        return self._ready[text]

    async def _voice(self, text: str, patience: float) -> Voiced | None:
        self._characters += len(text)
        if self._characters > MAX_CHARACTERS:
            log.warning("%s has no more characters to speak", self._plan.session_id)
            return None
        speech = SpeechText(text, self._plan.voice)
        said: list[Voiced] = []

        async def run(steps: Steps, _: BaseModel) -> Told:
            try:
                said.append(await steps.voice("voice", speech, patience=patience))
            except NoAnswer:
                if steps.refused and self._may_pay():
                    raise  # Then the paid key says it, with mouth shapes.
                # The other way has no mouth shapes, so the face follows the sound.
                said.append(Voiced(await steps.synthesize("read", speech), (), ()))
            return Told(amount=len(text))

        await self._run(BY_ACCOUNT[self._account].say, run, len(text))
        return said[-1] if said else None

    async def hear(
        self, audio: AsyncIterator[bytes], heard: Callable[[str], None], seconds: int
    ) -> tuple[Segment, ...] | None:
        understood: list[tuple[Segment, ...]] = []

        async def run(steps: Steps, _: BaseModel) -> Told:
            understood.append(
                await steps.listen(
                    "listen",
                    audio,
                    heard,
                    seconds=seconds,
                    patience=PATIENCE,
                    finish=FINISH_SECONDS,
                )
            )
            return Told(amount=seconds)

        await self._run(BY_ACCOUNT[self._account].hear, run, seconds)
        return understood[0] if understood else None

    async def again(self, pcm: bytes) -> tuple[Segment, ...] | None:
        understood: list[tuple[Segment, ...]] = []

        async def run(steps: Steps, _: BaseModel) -> Told:
            understood.append(await steps.transcribe("again", pcm))
            return Told(amount=audio_seconds(pcm))

        await self._run(BY_ACCOUNT[self._account].again, run, audio_seconds(pcm))
        return understood[0] if understood else None

    async def follow_up(self, answered: Answered) -> str | None:
        if self._follow_ups == MAX_FOLLOW_UPS:
            return None
        self._follow_ups += 1
        with suppress(ApiError):
            answer = await self._runner.run(
                FOLLOW_UP, self._request(), self._plan.user_id, answered
            )
            question: str | None = answer["result"]["question"]
            return question
        return None

    async def explain(self, question: str) -> str | None:
        if self._explained == MAX_EXPLAINED:
            return None
        self._explained += 1
        with suppress(ApiError):
            answer = await self._runner.run(
                EXPLAIN, self._request(), self._plan.user_id, Unclear(question=question)
            )
            text: str = answer["result"]["text"]
            return text
        return None

    def _may_pay(self) -> bool:
        """The free key is taken or used up, which does not get better soon."""
        return self._account == "FREE" and "PAID" in self._plan.accounts

    async def _run(
        self,
        case: UseCase[BaseModel, Told],
        run: Callable[[Steps, BaseModel], Awaitable[Told]],
        amount: int,
    ) -> None:
        async def watched(steps: Steps, told: BaseModel) -> Told:
            try:
                return await run(steps, told)
            finally:
                if steps.refused and self._may_pay():
                    log.info("%s goes on with the paid key", self._plan.session_id)
                    self._account = "PAID"

        with suppress(ApiError):
            await self._runner.run(
                replace(case, run=watched),
                self._request(),
                self._plan.user_id,
                Told(amount=amount),
            )

    def _request(self) -> UUID:
        self._calls += 1
        return uuid5(self._plan.session_id, str(self._calls))


def recording(pcm: bytes) -> bytes:
    """An answer as an MP3 to keep."""
    file = io.BytesIO()
    with av.open(file, "w", format="mp3") as out:
        stream = out.add_stream("libmp3lame", rate=16_000, layout="mono")
        stream.codec_context.bit_rate = RECORDING_BITS
        frame = av.AudioFrame("s16p", "mono", len(pcm) // 2)
        frame.sample_rate = 16_000
        frame.planes[0].update(pcm.ljust(frame.planes[0].buffer_size, b"\0"))
        fifo = av.AudioFifo()
        fifo.write(frame)
        while piece := fifo.read(stream.codec_context.frame_size, partial=True):
            out.mux(stream.encode(piece))
        out.mux(stream.encode(None))
    return file.getvalue()
