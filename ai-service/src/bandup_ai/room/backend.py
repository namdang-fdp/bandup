"""Spring, as the room sees it: who may enter, and where the answers go."""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Annotated, Any, Protocol
from uuid import UUID

import httpx2
from pydantic import Field, ValidationError

from bandup_ai.providers import Segment
from bandup_ai.room.script import Plan, RoomModel

log = logging.getLogger(__name__)

SECONDS = 10.0
# About three minutes: longer than Spring needs to start again.
PAUSES = (0.5, 1, 2, 4, 8, *(10,) * 16)
FINAL = {400, 401, 403, 404, 409, 410, 422}


class Refused(Exception):
    """Spring said no, and asking again does not change that. Carries only a short code."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class Unreachable(Exception):
    pass


class Word(RoomModel):
    text: str
    offset_ms: int
    duration_ms: int
    accuracy: float | None
    error: str | None


class Phrase(RoomModel):
    text: str
    offset_ms: int
    duration_ms: int
    accuracy: float | None
    fluency: float | None
    words: list[Word]


def phrase(segment: Segment) -> Phrase:
    return Phrase(
        text=segment.text,
        offset_ms=segment.offset_ms,
        duration_ms=segment.duration_ms,
        accuracy=segment.accuracy,
        fluency=segment.fluency,
        words=[Word(**vars(word)) for word in segment.words],
    )


class Answer(RoomModel):
    turn: int
    part: str
    question_id: UUID | None
    # The examiner made the question up after an answer.
    follow_up: bool
    question: str
    seconds: Annotated[float, Field(ge=0)]
    # Null when nothing could be recognized although somebody may have spoken.
    phrases: list[Phrase] | None = None
    recorded: bool = False


class End(RoomModel):
    reason: str
    seconds: int


class _Upload(RoomModel):
    url: str


class _Check(RoomModel):
    allowed: bool


class Backend(Protocol):
    async def exchange(self, ticket: str) -> Plan: ...

    async def allowed(self, session: UUID) -> bool: ...

    async def recording(self, session: UUID, turn: int) -> str: ...

    async def answer(self, session: UUID, answer: Answer) -> None: ...

    async def end(self, session: UUID, end: End) -> None: ...


class SpringBackend:
    """With {side} in the url, every call goes to the backend that serves at that moment. A room can
    outlive the one that let its learner in."""

    def __init__(
        self,
        url: str,
        key: str,
        side: str | None = None,
        serving: Callable[[], Awaitable[str]] | None = None,
    ) -> None:
        self._url = f"{url}/internal/v1/speaking"
        self._side = side
        self._serving = serving
        self._client = httpx2.AsyncClient(
            headers={"Authorization": f"Bearer {key}"},
            trust_env=False,
            timeout=httpx2.Timeout(SECONDS, connect=3),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def exchange(self, ticket: str) -> Plan:
        side = {"side": self._side} if self._side else {}
        return await self._post("/tickets/exchange", {"ticket": ticket, **side}, Plan)

    async def allowed(self, session: UUID) -> bool:
        return (await self._post(f"/sessions/{session}/check", {}, _Check)).allowed

    async def recording(self, session: UUID, turn: int) -> str:
        return (await self._post(f"/sessions/{session}/recordings", {"turn": turn}, _Upload)).url

    async def answer(self, session: UUID, answer: Answer) -> None:
        await self._post(f"/sessions/{session}/answers", _json(answer), None)

    async def end(self, session: UUID, end: End) -> None:
        await self._post(f"/sessions/{session}/end", _json(end), None)

    async def _base(self) -> str:
        if self._serving is None:
            return self._url
        try:
            return self._url.replace("{side}", await self._serving())
        except Exception as error:  # The database is away, and may be back for the next try.
            log.warning("Nobody could say who serves: %s", type(error).__name__)
            raise Unreachable from None

    async def _post[T: RoomModel](self, path: str, body: Any, shape: type[T] | None) -> T:
        try:
            response = await self._client.post(await self._base() + path, json=body)
        except httpx2.HTTPError:  # The message could quote the address, never the body.
            raise Unreachable from None
        if response.status_code in FINAL:
            raise Refused(_code(response))
        if response.status_code != 200:
            raise Unreachable
        if shape is None:
            return None  # type: ignore[return-value]
        try:
            return shape.model_validate(response.json()["data"])
        except KeyError, TypeError, ValueError, ValidationError:
            # Both sides are ours: another shape is a mistake that stays.
            raise Refused("MALFORMED_ANSWER") from None


def _json(model: RoomModel) -> Any:
    return model.model_dump(mode="json", by_alias=True)


def _code(response: httpx2.Response) -> str:
    try:
        code = str(response.json()["error"]["code"])
    except KeyError, TypeError, ValueError:
        code = ""
    return code if code.replace("_", "").isalnum() and len(code) < 60 else "REFUSED"


async def insist[T](call: Callable[[], Awaitable[T]], pauses: tuple[float, ...] = PAUSES) -> T:
    """For what must not be lost: Spring may be starting again."""
    for pause in pauses:
        try:
            return await call()
        except Unreachable:
            await asyncio.sleep(pause)
    return await call()
