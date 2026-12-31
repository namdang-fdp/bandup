"""The public door of the service, over real sockets."""

import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager
from dataclasses import replace
from typing import Any, cast
from uuid import uuid4

import httpx2
import pytest
import uvicorn
from fake_azure import http_server
from fastapi import FastAPI
from room_doubles import FAST, Media, Speech, Spring, loud, plan
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from websockets.asyncio.client import ClientConnection, connect
from websockets.exceptions import ConnectionClosed, InvalidStatus
from websockets.typing import Origin, Subprotocol

from bandup_ai.config import Settings
from bandup_ai.main import create_app
from bandup_ai.media import MediaStore
from bandup_ai.room import socket as room_socket
from bandup_ai.room.backend import SpringBackend, Unreachable
from bandup_ai.room.lobby import Lobby
from bandup_ai.room.protocol import SUBPROTOCOL
from bandup_ai.room.script import Plan
from bandup_ai.room.socket import speaking_socket
from bandup_ai.routes import Account

SITE = "https://bandup.example"
KEY = "k" * 32


@asynccontextmanager
async def listening(app: FastAPI) -> AsyncIterator[str]:
    server = uvicorn.Server(uvicorn.Config(app, port=0, log_level="error", ws_max_size=65_536))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.01)
    try:
        yield f"ws://127.0.0.1:{server.servers[0].sockets[0].getsockname()[1]}/ws/speaking"
    finally:
        server.should_exit = True
        await task


class House:
    def __init__(self, rooms: int = 5, side: str | None = None) -> None:
        self.accounts: list[Account] = []

        def speech(_: Plan, account: Account) -> Speech:
            self.accounts.append(account)
            return Speech()

        self.spring = Spring()
        self.lobby = Lobby(
            self.spring,
            speech,
            cast(MediaStore, Media()),
            rooms,
            replace(FAST, away=1),
        )
        self.app = FastAPI()
        self.app.include_router(speaking_socket(self.lobby, SITE, side))

    def ticket(self, **changes: Any) -> str:
        ticket = uuid4().hex + "a" * 11
        self.spring.tickets[ticket] = plan(**changes)
        return ticket


def browser(url: str, origin: str = SITE, protocol: str = SUBPROTOCOL) -> connect:
    return connect(url, origin=Origin(origin), subprotocols=[Subprotocol(protocol)])


async def send(socket: ClientConnection, kind: str, **data: Any) -> None:
    await socket.send(json.dumps({"type": kind, **data}))


async def closes(socket: ClientConnection) -> tuple[int, list[dict[str, Any]]]:
    """The code, and everything that came before it."""
    told = []
    async with asyncio.timeout(10):
        try:
            while True:
                told.append(json.loads(await socket.recv()))
        except ConnectionClosed as closed:
            assert closed.rcvd is not None
            return closed.rcvd.code, told


async def talk(socket: ClientConnection) -> tuple[int, list[dict[str, Any]]]:
    """A learner who answers everything."""
    told = []
    async with asyncio.timeout(20):
        try:
            while True:
                told.append(message := json.loads(await socket.recv()))
                if message["type"] == "sync":
                    await send(socket, "ready")
                if message["type"] == "say":
                    await send(socket, "played", turn=message["turn"])
                if message["type"] == "listen":
                    await socket.send(message["turn"].to_bytes(4, "big") + loud(1))
                    await send(socket, "done", turn=message["turn"])
        except ConnectionClosed as closed:
            assert closed.rcvd is not None
            return closed.rcvd.code, told


async def test_a_session_over_a_real_socket() -> None:
    house = House()
    async with listening(house.app) as url, browser(url) as socket:
        assert socket.subprotocol == SUBPROTOCOL
        await send(socket, "join", ticket=house.ticket())
        code, told = await talk(socket)
    assert code == 1000
    assert [m["type"] for m in told][-2:] == ["say", "end"]
    await house.lobby.close()
    assert [end.reason for end in house.spring.ends] == ["COMPLETED"]


@pytest.mark.parametrize(
    ("origin", "protocol"),
    [("https://evil.example", SUBPROTOCOL), ("null", SUBPROTOCOL), (SITE, "other")],
)
async def test_other_sites_do_not_get_in(origin: str, protocol: str) -> None:
    async with listening(House().app) as url:
        with pytest.raises(InvalidStatus) as refused:
            async with browser(url, origin, protocol):
                pass
    assert refused.value.response.status_code == 403


async def test_a_ticket_works_once() -> None:
    house = House()
    ticket = house.ticket()
    async with listening(house.app) as url:
        async with browser(url) as first, browser(url) as second:
            await send(first, "join", ticket=ticket)
            await first.recv()
            await send(second, "join", ticket=ticket)
            assert await closes(second) == (4003, [])


@pytest.mark.parametrize(
    "first",
    ['{"type": "ready"}', "junk", b"\0\0\0\1ab", '{"type": "ping"}'],
)
async def test_nothing_is_heard_before_the_ticket(first: str | bytes) -> None:
    async with listening(House().app) as url, browser(url) as socket:
        await socket.send(first)
        assert await closes(socket) == (4000, [])


async def test_who_shows_no_ticket_does_not_stay(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(room_socket, "JOIN_SECONDS", 0.05)
    async with listening(House().app) as url, browser(url) as socket:
        assert await closes(socket) == (4000, [])


async def test_a_mistake_in_the_protocol_ends_the_connection_not_the_session() -> None:
    house = House()
    script = plan()
    house.spring.tickets |= {"a" * 43: script, "b" * 43: script}
    async with listening(house.app) as url:
        async with browser(url) as socket:
            await send(socket, "join", ticket="a" * 43)
            await socket.recv()
            await socket.send("junk")
            assert await closes(socket) == (4000, [])
        async with browser(url) as socket:
            await send(socket, "join", ticket="b" * 43)
            code, _ = await talk(socket)
    assert code == 1000


async def test_a_second_tab_takes_the_room() -> None:
    house = House()
    script = plan()
    house.spring.tickets |= {"a" * 43: script, "b" * 43: script}
    async with listening(house.app) as url:
        async with browser(url) as first, browser(url) as second:
            await send(first, "join", ticket="a" * 43)
            await first.recv()
            await send(second, "join", ticket="b" * 43)
            assert (await closes(first))[0] == 4001
            assert (await talk(second))[0] == 1000


BOTH = ["FREE", "PAID"]


async def visit(socket: ClientConnection, ticket: str) -> str:
    """Whether the door opened, or why it did not."""
    await send(socket, "join", ticket=ticket)
    message = json.loads(await socket.recv())
    return str(message.get("reason", message["type"]))


async def test_a_full_house_gives_the_use_back() -> None:
    house = House(rooms=2)
    async with listening(house.app) as url, AsyncExitStack() as doors:
        sockets = [await doors.enter_async_context(browser(url)) for _ in range(3)]
        for socket in sockets[:-1]:
            assert await visit(socket, house.ticket(accounts=BOTH)) == "sync"
        # Only one of them has the free key.
        assert house.accounts == ["FREE", "PAID"]
        await send(sockets[-1], "join", ticket=house.ticket(accounts=BOTH))
        code, told = await closes(sockets[-1])
        assert (code, told) == (4009, [{"seq": 1, "type": "end", "reason": "BUSY"}])
        assert [end.reason for end in house.spring.ends] == ["BUSY"]


async def test_without_the_paid_key_there_is_one_room() -> None:
    house = House()
    async with listening(house.app) as url:
        async with browser(url) as first, browser(url) as second, browser(url) as third:
            assert await visit(first, house.ticket(accounts=["FREE"])) == "sync"
            assert await visit(second, house.ticket(accounts=["FREE"])) == "BUSY"
            assert await visit(third, house.ticket(accounts=["PAID"])) == "sync"
    assert house.accounts == ["FREE", "PAID"]


async def test_nobody_opens_a_room_when_speech_is_off() -> None:
    house = House()
    script = plan()
    house.spring.tickets |= {"a" * 43: script, "b" * 43: script.model_copy(update={"accounts": []})}
    async with listening(house.app) as url:
        async with browser(url) as first, browser(url) as again, browser(url) as other:
            assert await visit(first, "a" * 43) == "sync"
            assert await visit(other, house.ticket(accounts=[])) == "BUSY"
            # Who has a room already keeps it.
            assert await visit(again, "b" * 43) == "sync"
    assert house.accounts == ["FREE"]


async def test_the_next_room_gets_the_free_key_back() -> None:
    house = House()
    async with listening(house.app) as url:
        async with browser(url) as first, browser(url) as second, browser(url) as third:
            assert await visit(first, house.ticket(accounts=BOTH)) == "sync"
            assert await visit(second, house.ticket(accounts=BOTH)) == "sync"
            await send(first, "leave")
            await closes(first)
            assert await visit(third, house.ticket(accounts=BOTH)) == "sync"
    assert house.accounts == ["FREE", "PAID", "FREE"]


async def test_a_session_of_a_process_that_is_gone_cannot_go_on() -> None:
    house = House()
    async with listening(house.app) as url, browser(url) as socket:
        await send(socket, "join", ticket=house.ticket(resumed=True))
        code, told = await closes(socket)
    assert (code, told[0]["reason"]) == (4011, "FAILED")
    assert [end.reason for end in house.spring.ends] == ["FAILED"]


async def test_who_comes_back_while_the_answers_are_stored_spoils_nothing() -> None:
    house = House()
    stored = asyncio.Event()
    house.spring.wait = stored
    async with listening(house.app) as url:
        async with browser(url) as socket:
            await send(socket, "join", ticket=house.ticket())
            await socket.recv()
            await send(socket, "leave")
            await closes(socket)
        session = house.spring.plans[0]
        # The page was loaded again, and for Spring the session is still open.
        async with browser(url) as socket:
            await send(socket, "join", ticket=house.ticket(session_id=session, resumed=True))
            assert await closes(socket) == (1000, [{"seq": 1, "type": "end", "reason": "LEFT"}])
        # The next learner does not wait for it.
        async with browser(url) as socket:
            await send(socket, "join", ticket=house.ticket())
            assert json.loads(await socket.recv())["type"] == "sync"
            assert house.spring.ends == []
            stored.set()
            while not house.spring.ends:
                await asyncio.sleep(0.01)
    assert house.spring.ends[0].reason == "LEFT"


async def test_stopping_the_service_tells_spring() -> None:
    house = House()
    async with listening(house.app) as url, browser(url) as socket:
        await send(socket, "join", ticket=house.ticket())
        await socket.recv()
        await house.lobby.close()
        assert (await closes(socket))[0] == 4011
    assert [end.reason for end in house.spring.ends] == ["FAILED"]


async def test_a_side_answers_to_its_own_name_and_counts_its_rooms() -> None:
    house = House(side="a")
    house.spring.wait = asyncio.Event()
    async with listening(house.app) as url:
        for path in (url, f"{url}/a"):
            async with browser(path) as socket:
                await send(socket, "join", ticket=house.ticket())
                assert json.loads(await socket.recv())["type"] == "sync"
                assert house.lobby.busy == 1
                await send(socket, "leave")
                await closes(socket)
                # Spring does not know the end yet, so a stop would lose it.
                assert house.lobby.busy == 1
                house.spring.wait.set()
                while house.lobby.busy:
                    await asyncio.sleep(0.01)
                house.spring.wait.clear()
        with pytest.raises(InvalidStatus):
            async with browser(f"{url}/b"):
                pass


async def test_calls_go_to_the_backend_that_serves_at_that_moment() -> None:
    calls: list[Any] = []

    async def spring(request: Request) -> Response:
        calls.append(await request.json())
        return JSONResponse({"data": plan().model_dump(mode="json", by_alias=True)})

    who: list[str] = ["", "1"]

    async def serving() -> str:
        if not (side := who.pop(0)):
            raise OSError("no database")
        return side

    async with http_server(spring) as origin:
        backend = SpringBackend(origin.replace("0.0.1", "0.0.{side}"), KEY, "b", serving)
        with pytest.raises(Unreachable):
            await backend.exchange("t")
        await backend.exchange("t")
        await backend.close()
    assert calls == [{"ticket": "t", "side": "b"}]


@pytest.mark.usefixtures("engine")
async def test_the_whole_service_with_a_spring_that_speaks_http(
    database_url: str, caplog: pytest.LogCaptureFixture
) -> None:
    script = plan()
    ticket = "t" * 43
    calls: list[tuple[str, Any]] = []
    files: list[bytes] = []

    async def spring(request: Request) -> Response:
        path = request.url.path
        if request.method == "PUT":
            files.append(await request.body())
            return Response()
        if request.headers.get("authorization") != f"Bearer {KEY}":
            return JSONResponse({"error": {"code": "UNAUTHORIZED"}}, 401)
        body = await request.json()
        calls.append(
            (path.removeprefix(f"/internal/v1/speaking/sessions/{script.session_id}"), body)
        )
        if path.endswith("/exchange"):
            return JSONResponse({"data": script.model_dump(mode="json", by_alias=True)})
        if path.endswith("/recordings"):
            return JSONResponse(
                {
                    "data": {
                        "url": f"{request.url.scheme}://{request.url.netloc}/bucket/a?X-Amz-Signature=SECRET"
                    }
                }
            )
        return JSONResponse({"data": None})

    caplog.set_level("INFO")
    async with http_server(spring) as origin:
        settings = Settings.from_env(
            {
                "AI_SERVICE_KEY": KEY,
                "AI_DATABASE_URL": database_url,
                "AI_PROVIDER": "fake",
                "AI_BACKEND_URL": origin,
                "AI_MEDIA_ORIGIN": origin,
                "AI_APP_ORIGIN": SITE,
            }
        )
        async with listening(create_app(settings)) as url, browser(url) as socket:
            await send(socket, "join", ticket=ticket)
            code, told = await talk(socket)
            assert code == 1000
            async with httpx2.AsyncClient() as client:
                rooms = url.replace("ws:", "http:").replace("/ws/speaking", "/internal/v1/rooms")
                assert (await client.get(rooms)).status_code == 401
                known = await client.get(rooms, headers={"Authorization": f"Bearer {KEY}"})
                assert known.json()["data"]["rooms"] in (0, 1)
        paths = [path for path, _ in calls]
    assert paths == ["/internal/v1/speaking/tickets/exchange", "/recordings", "/answers", "/end"]
    answer = calls[2][1]
    assert (answer["turn"], answer["recorded"], answer["followUp"]) == (1, True, False)
    assert answer["phrases"][0]["words"][0] == {
        "text": "I",
        "offsetMs": 0,
        "durationMs": 350,
        "accuracy": 92,
        "error": None,
    }
    assert len(files) == 1
    say = next(message for message in told if message["type"] == "say")
    assert say["audio"]
    assert say["visemes"]
    for secret in (ticket, "SECRET", "I think", "What do you do"):
        assert secret not in caplog.text


async def test_there_is_no_room_without_its_settings(database_url: str) -> None:
    settings = Settings.from_env(
        {"AI_SERVICE_KEY": KEY, "AI_DATABASE_URL": database_url, "AI_PROVIDER": "fake"}
    )
    async with listening(create_app(settings)) as url:
        with pytest.raises(InvalidStatus):
            async with browser(url):
                pass
