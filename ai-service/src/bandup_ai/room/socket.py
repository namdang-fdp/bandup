"""The only public route of this service."""

import asyncio
import contextlib
import json
import logging
from typing import Any

from fastapi import APIRouter, WebSocket
from starlette.websockets import WebSocketDisconnect, WebSocketState

from bandup_ai.room.lobby import Lobby, Turned
from bandup_ai.room.machine import Room
from bandup_ai.room.protocol import SUBPROTOCOL, Close, Join, Ping, ProtocolError, parse, sound

log = logging.getLogger(__name__)

PATH = "/ws/speaking"
JOIN_SECONDS = 5.0
# People at the door who have not shown a ticket yet.
MAX_WAITING = 50
# A browser that does not read.
MAX_UNSENT = 200


class SocketLine:
    def __init__(self, socket: WebSocket) -> None:
        self._socket = socket
        self._queue: asyncio.Queue[dict[str, Any] | Close] = asyncio.Queue()
        self._over = False

    def send(self, message: dict[str, Any]) -> None:
        if self._queue.qsize() > MAX_UNSENT:
            self.close(Close.PROTOCOL)
        if not self._over:
            self._queue.put_nowait(message)

    def close(self, code: Close) -> None:
        if not self._over:
            self._over = True
            self._queue.put_nowait(code)

    async def pump(self) -> None:
        with contextlib.suppress(WebSocketDisconnect, RuntimeError, OSError):
            while isinstance(item := await self._queue.get(), dict):
                await self._socket.send_text(json.dumps(item, ensure_ascii=False))
            await self._socket.close(item)


def speaking_socket(lobby: Lobby, origin: str, side: str | None = None) -> APIRouter:
    router = APIRouter()
    waiting = 0

    @router.websocket(PATH)
    @router.websocket(f"{PATH}/{side}" if side else PATH)
    async def speak(socket: WebSocket) -> None:
        nonlocal waiting
        if (
            socket.headers.get("origin") != origin
            or SUBPROTOCOL not in socket.scope["subprotocols"]
            or waiting >= MAX_WAITING
        ):
            return await socket.close(Close.REFUSED)
        await socket.accept(SUBPROTOCOL)
        line = SocketLine(socket)
        pump = asyncio.create_task(line.pump())
        room: Room | None = None
        try:
            waiting += 1
            try:
                async with asyncio.timeout(JOIN_SECONDS):
                    ticket = await _ticket(socket)
                room = await lobby.enter(ticket, line)
            finally:
                waiting -= 1
            while True:
                await _receive(socket, room)
        except TimeoutError, ProtocolError:
            line.close(Close.PROTOCOL)
        except Turned as turned:
            if turned.reason is not None:
                line.send({"seq": 1, "type": "end", "reason": turned.reason})
            line.close(turned.code)
        except WebSocketDisconnect:
            pass
        finally:
            if room is not None:
                room.detach(line)
            if socket.client_state is WebSocketState.CONNECTED:
                await pump
            pump.cancel()

    return router


async def _ticket(socket: WebSocket) -> str:
    message = await socket.receive()
    if message["type"] == "websocket.disconnect":
        raise WebSocketDisconnect(message.get("code", 1006))
    text = message.get("text")
    first = parse(text) if text is not None else None
    if not isinstance(first, Join):
        raise ProtocolError
    return first.ticket


async def _receive(socket: WebSocket, room: Room) -> None:
    message = await socket.receive()
    if message["type"] == "websocket.disconnect":
        raise WebSocketDisconnect(message.get("code", 1006))
    if (frame := message.get("bytes")) is not None:
        return room.hear(*sound(frame))
    told = parse(message["text"])
    if isinstance(told, Join):
        raise ProtocolError
    if not isinstance(told, Ping):
        room.receive(told)
