"""Local stand-ins for Azure. The real adapters talk to them over real sockets."""

import asyncio
import json
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager, suppress
from typing import Any

import uvicorn
from starlette import requests, responses
from starlette.applications import Starlette
from starlette.routing import Route
from websockets.asyncio.server import ServerConnection, serve
from websockets.datastructures import Headers
from websockets.exceptions import ConnectionClosed
from websockets.http11 import Request, Response

Handler = Callable[[requests.Request], Awaitable[responses.Response]]


@asynccontextmanager
async def http_server(handler: Handler) -> AsyncIterator[str]:
    app = Starlette(routes=[Route("/{path:path}", handler, methods=["GET", "POST", "PUT"])])
    server = uvicorn.Server(uvicorn.Config(app, port=0, log_level="error", lifespan="off"))
    task = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.01)
    port = server.servers[0].sockets[0].getsockname()[1]
    try:
        yield f"http://127.0.0.1:{port}"
    finally:
        server.should_exit = True
        await task


@asynccontextmanager
async def dropping_server() -> AsyncIterator[str]:
    """Accepts a request, then closes the connection without an answer."""

    async def drop(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        await reader.read(1)
        writer.close()

    server = await asyncio.start_server(drop, "127.0.0.1", 0)
    async with server:
        yield f"http://127.0.0.1:{server.sockets[0].getsockname()[1]}"


def closed_port() -> str:
    # Port 1 needs root to listen on, so nothing answers there.
    return "http://127.0.0.1:1"


class SpeechServer:
    """Speaks the private protocol of the pinned Speech SDK, as far as the adapter needs it."""

    def __init__(self, mode: int | str | list[dict[str, Any]], guesses: list[str]) -> None:
        self.mode = mode
        # Sent one by one, each after another second of audio.
        self.guesses = guesses
        self.url = ""
        self.upgrades = 0
        self.audio_bytes = 0
        self.sockets: list[ServerConnection] = []
        self.contexts: list[dict[str, Any]] = []
        self.keys: set[str | None] = set()

    def admit(self, _: ServerConnection, request: Request) -> Response | None:
        self.upgrades += 1
        self.keys.add(request.headers.get("Ocp-Apim-Subscription-Key"))
        # "drop-429" loses the first connection, then refuses the SDK's own reconnection.
        dropped = isinstance(self.mode, str) and self.mode.startswith("drop-") and self.upgrades > 1
        if isinstance(self.mode, int) or dropped:
            return Response(
                int(str(self.mode).removeprefix("drop-")),
                "SECRET",
                Headers({"Content-Length": "0"}),
                b"",
            )
        return None

    def release(self) -> None:
        for socket in self.sockets:
            socket.transport.abort()

    async def serve(self, socket: ServerConnection) -> None:
        self.sockets.append(socket)
        turn = ""
        phrases = self.mode if isinstance(self.mode, list) else []
        guesses = list(self.guesses)

        async def send(path: str, event: dict[str, Any]) -> None:
            await socket.send(
                f"X-RequestId:{turn}\r\nPath:{path}\r\n"
                f"Content-Type:application/json; charset=utf-8\r\n\r\n{json.dumps(event)}"
            )

        with suppress(ConnectionClosed):
            async for message in socket:
                if isinstance(message, str):
                    head, _, body = message.partition("\r\n\r\n")
                    if "Path:speech.context" in head.replace(" ", ""):
                        self.contexts.append(json.loads(body))
                    continue
                size = int.from_bytes(message[:2], "big") + 2
                audio = message[size:]
                self.audio_bytes += len(audio)
                if str(self.mode).startswith("drop"):
                    socket.transport.abort()
                    return
                fields = dict(
                    line.split(":", 1) for line in message[2:size].decode().split("\r\n") if line
                )
                turn = fields["X-RequestId"].strip()
                heard = len(self.guesses) - len(guesses)
                while guesses and self.audio_bytes > (heard + 1) * 32_000:
                    if not heard:
                        await send("turn.start", {"context": {"serviceTag": "fake"}})
                    text = guesses.pop(0)
                    await send(
                        "speech.hypothesis",
                        {"Id": "1", "Text": text, "Offset": 0, "Duration": 10_000_000},
                    )
                    heard += 1
                if audio or self.mode == "hang":
                    continue
                events: list[tuple[str, dict[str, Any]]] = [
                    *([] if heard else [("turn.start", {"context": {"serviceTag": "fake"}})]),
                    *(("speech.phrase", phrase) for phrase in phrases),
                    # Without this last phrase the SDK sends the remaining audio again.
                    (
                        "speech.phrase",
                        {
                            "Id": "0",
                            "RecognitionStatus": "EndOfDictation",
                            "Offset": self.audio_bytes * 10_000_000 // 32_000,
                            "Duration": 0,
                        },
                    ),
                    ("turn.end", {}),
                ]
                phrases = []
                for path, event in events:
                    await send(path, event)


@asynccontextmanager
async def speech_server(
    mode: int | str | list[dict[str, Any]], guesses: list[str] | None = None
) -> AsyncIterator[SpeechServer]:
    fake = SpeechServer(mode, guesses or [])
    async with serve(fake.serve, "127.0.0.1", 0, process_request=fake.admit) as server:
        port = next(iter(server.sockets)).getsockname()[1]
        fake.url = f"ws://127.0.0.1:{port}/speech"
        yield fake
        fake.release()


class VoiceServer:
    """The other private protocol of the SDK: text in, sound and mouth shapes out."""

    def __init__(self, audio: list[bytes], metadata: list[dict[str, Any]], refuse: int = 0) -> None:
        self.audio = audio
        self.metadata = metadata
        self.refuse = refuse
        self.url = ""
        self.ssml: list[str] = []
        self.formats: list[str] = []

    def admit(self, _: ServerConnection, __: Request) -> Response | None:
        if not self.refuse:
            return None
        return Response(self.refuse, "SECRET", Headers({"Content-Length": "0"}), b"")

    async def serve(self, socket: ServerConnection) -> None:
        with suppress(ConnectionClosed):
            async for message in socket:
                head, _, body = str(message).partition("\r\n\r\n")
                fields = dict(line.split(":", 1) for line in head.split("\r\n"))
                if fields["Path"] == "synthesis.context":
                    self.formats.append(json.loads(body)["synthesis"]["audio"]["outputFormat"])
                if fields["Path"] == "ssml":
                    self.ssml.append(body)
                    await self._answer(socket, fields["X-RequestId"])

    async def _answer(self, socket: ServerConnection, turn: str) -> None:
        async def send(path: str, event: dict[str, Any]) -> None:
            await socket.send(
                f"X-RequestId:{turn}\r\nPath:{path}\r\n"
                f"Content-Type:application/json; charset=utf-8\r\n\r\n{json.dumps(event)}"
            )

        tag = {"context": {"serviceTag": "fake"}}
        await send("turn.start", tag)
        await send("response", {**tag, "audio": {"type": "inline", "streamId": "1"}})
        for item in self.metadata:
            await send("audio.metadata", {"Metadata": [item]})
        head = f"X-RequestId:{turn}\r\nX-StreamId:1\r\nPath:audio\r\n".encode()
        for piece in (*self.audio, b""):
            await socket.send(len(head).to_bytes(2, "big") + head + piece)
        await send("turn.end", {})


@asynccontextmanager
async def voice_server(
    audio: list[bytes], metadata: list[dict[str, Any]], refuse: int = 0
) -> AsyncIterator[VoiceServer]:
    fake = VoiceServer(audio, metadata, refuse)
    async with serve(fake.serve, "127.0.0.1", 0, process_request=fake.admit) as server:
        port = next(iter(server.sockets)).getsockname()[1]
        fake.url = f"ws://127.0.0.1:{port}/voice"
        yield fake
