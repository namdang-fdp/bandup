"""Which rooms are open, and who may enter them."""

import asyncio
import contextlib
import logging
from collections.abc import Callable, Coroutine
from typing import Any
from uuid import UUID

from bandup_ai.media import MediaStore
from bandup_ai.room.backend import Backend, End, Refused, Unreachable, insist
from bandup_ai.room.machine import CLOSES, Line, Pace, Reason, Room
from bandup_ai.room.protocol import Close
from bandup_ai.room.script import Plan
from bandup_ai.room.speech import RoomSpeech
from bandup_ai.routes import Account

log = logging.getLogger(__name__)

CLOSING_SECONDS = 20


class Turned(Exception):
    """Sent away at the door. With a reason, the session is over."""

    def __init__(self, code: Close, reason: Reason | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.reason = reason


class Lobby:
    def __init__(
        self,
        backend: Backend,
        speech: Callable[[Plan, Account], RoomSpeech],
        media: MediaStore,
        rooms: int,
        pace: Pace | None = None,
    ) -> None:
        self._backend = backend
        self._speech = speech
        self._media = media
        # The free tier of Azure Speech listens to one person at a time, so at most one of them
        # uses it.
        self._capacity = rooms
        self._pace = pace
        self._rooms: dict[UUID, Room] = {}
        # The session that has the free key until it ends.
        self._free: UUID | None = None
        # Over for the learner, but Spring does not know it yet.
        self._settling: dict[UUID, Reason] = {}
        self._hosts: set[asyncio.Task[None]] = set()

    @property
    def busy(self) -> int:
        """Sessions that a stop of this service would cut or lose."""
        return len(self._rooms) + len(self._settling)

    async def enter(self, ticket: str, line: Line) -> Room:
        try:
            plan = await self._backend.exchange(ticket)
        except Refused as error:
            log.info("A ticket was refused: %s", error.code)
            raise Turned(Close.REFUSED) from None
        except Unreachable:
            raise Turned(Close.FAILED) from None
        if (reason := self._settling.get(plan.session_id)) is not None:
            raise Turned(CLOSES.get(reason, Close.DONE), reason)
        room = self._rooms.get(plan.session_id)
        if room is None:
            if plan.resumed:
                # It was in the memory of a process that is gone.
                raise self._turn_away(plan, Reason.FAILED)
            account = self._account(plan)
            if account is None or len(self._rooms) >= self._capacity:
                raise self._turn_away(plan, Reason.BUSY)
            room = self._open(plan, account)
        room.attach(line)
        return room

    def _account(self, plan: Plan) -> Account | None:
        if "FREE" in plan.accounts and self._free is None:
            return "FREE"
        return "PAID" if "PAID" in plan.accounts else None

    def _open(self, plan: Plan, account: Account) -> Room:
        room = Room(plan, self._backend, self._speech(plan, account), self._media, self._pace)
        self._rooms[plan.session_id] = room
        if account == "FREE":
            self._free = plan.session_id
        self._host(self._keep(room))
        log.info("%s opened, %s, %s", plan.session_id, plan.mode, account)
        return room

    async def _keep(self, room: Room) -> None:
        session = room.plan.session_id
        reason = await room.run()
        del self._rooms[session]
        if self._free == session:
            self._free = None
        self._settling[session] = reason
        log.info("%s over: %s", session, reason)
        try:
            await room.settle(reason)
        finally:
            del self._settling[session]

    def _turn_away(self, plan: Plan, reason: Reason) -> Turned:
        async def end() -> None:
            with contextlib.suppress(Refused, Unreachable):
                await insist(
                    lambda: self._backend.end(plan.session_id, End(reason=reason, seconds=0))
                )

        self._host(end())
        return Turned(Close.BUSY if reason is Reason.BUSY else Close.FAILED, reason)

    def _host(self, work: Coroutine[Any, Any, None]) -> None:
        task = asyncio.create_task(work)
        self._hosts.add(task)
        task.add_done_callback(self._hosts.discard)

    async def close(self) -> None:
        """The service stops: every session ends now, and Spring hears about it if it can."""
        hosts = list(self._hosts)
        for host in hosts:
            host.cancel()
        if hosts:
            await asyncio.wait(hosts, timeout=CLOSING_SECONDS)
