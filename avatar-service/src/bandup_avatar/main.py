"""Turns an uploaded Avaturn export into an examiner for the speaking room."""

import asyncio
import hmac
import json
import logging
import os
import signal
import sys
import tempfile
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any
from uuid import UUID

import httpx2
from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints
from starlette.types import ASGIApp, Receive, Scope, Send

MAX_SOURCE_BYTES = 50 * 1024 * 1024
MAX_RESULT_BYTES = 40 * 1024 * 1024
STORAGE_SECONDS = 60.0
MODEL, PICTURE = "model/gltf-binary", "image/webp"
BLENDER_SECONDS = 180.0
# Blender needs no more. The key of this service is not among them.
ENVIRONMENT = ("PATH", "HOME", "TMPDIR", "LANG", "BLENDER_USER_EXTENSIONS")

log = logging.getLogger(__name__)
# It logs the address of every request, and ours are signed links.
logging.getLogger("httpx2").setLevel(logging.WARNING)

Link = Annotated[str, StringConstraints(max_length=4000)]


class Settings(BaseModel):
    # Errors must not print a rejected secret.
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    service_key: Annotated[SecretStr, Field(alias="AI_SERVICE_KEY", min_length=32)]
    # The only place that files are read from and written to.
    media_origin: Annotated[
        str, Field(alias="AI_MEDIA_ORIGIN", pattern=r"^https?://[A-Za-z0-9.-]+(:[0-9]+)?$")
    ]


class Conversion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    name: Annotated[str, StringConstraints(min_length=1, max_length=60)]
    source: Link
    target: Link


class Portrait(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    source: Link
    target: Link


class Failure(Exception):
    def __init__(self, status: int, code: str) -> None:
        super().__init__(code)
        self.status = status
        self.code = code

    def response(self) -> JSONResponse:
        error = {"code": self.code, "message": "The conversion failed"}
        return JSONResponse({"success": False, "error": error}, self.status)


class RequireServiceKey:
    """Runs before routing, so a caller without the key cannot make the service read a body."""

    def __init__(self, app: ASGIApp, key: str) -> None:
        self.app = app
        self.expected = f"Bearer {key}".encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"] != "/readyz":
            given = dict(scope["headers"]).get(b"authorization", b"")
            if not hmac.compare_digest(given, self.expected):
                return await Failure(401, "UNAUTHENTICATED").response()(scope, receive, send)
        await self.app(scope, receive, send)


class Studio:
    """One file at a time: Blender needs about half a gigabyte."""

    def __init__(self, media_origin: str) -> None:
        self._origin = media_origin
        self._turn = asyncio.Lock()
        self._client = httpx2.AsyncClient(
            follow_redirects=False,
            trust_env=False,
            timeout=httpx2.Timeout(STORAGE_SECONDS, connect=5),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def convert(self, order: Conversion) -> int:
        """An export of Avaturn becomes a face for the room."""
        return await self._make(order, "convert", ("source.glb", "target.vrm"), MODEL, order.name)

    async def portrait(self, order: Portrait) -> int:
        """A picture of a face that was converted before."""
        return await self._make(order, "portrait", ("source.vrm", "target.webp"), PICTURE)

    async def _make(
        self,
        order: Conversion | Portrait,
        module: str,
        names: tuple[str, str],
        kind: str,
        *arguments: str,
    ) -> int:
        if not all(url.startswith(f"{self._origin}/") for url in (order.source, order.target)):
            raise Failure(422, "MEDIA_ORIGIN")
        async with self._turn:
            with tempfile.TemporaryDirectory(prefix="avatar-") as directory:
                source, target = (Path(directory, name) for name in names)
                await self._fetch(order.source, source)
                size = await self._blender(module, source, target, *arguments)
                if size > MAX_RESULT_BYTES:
                    raise Failure(422, "TOO_COMPLEX")
                await self._store(order.target, target, kind)
        log.info("%s %s: %d bytes", module, order.id, size)
        return size

    async def _fetch(self, url: str, path: Path) -> None:
        size = 0
        try:
            async with asyncio.timeout(STORAGE_SECONDS), self._client.stream("GET", url) as answer:
                if answer.status_code != 200:
                    # Even 403 and 404: the next try comes with a new link.
                    raise Failure(503, f"MEDIA_HTTP_{answer.status_code}")
                with path.open("wb") as file:
                    async for chunk in answer.aiter_raw():
                        size += len(chunk)
                        if size > MAX_SOURCE_BYTES:
                            raise Failure(422, "TOO_LARGE")
                        file.write(chunk)
        except (httpx2.HTTPError, httpx2.InvalidURL, TimeoutError):  # The message has the link.
            raise Failure(503, "MEDIA_CONNECTION") from None

    async def _store(self, url: str, path: Path, kind: str) -> None:
        try:
            async with asyncio.timeout(STORAGE_SECONDS):
                answer = await self._client.put(
                    url,
                    content=path.read_bytes(),
                    headers={"Content-Type": kind},
                )
        except (httpx2.HTTPError, httpx2.InvalidURL, TimeoutError):
            raise Failure(503, "MEDIA_CONNECTION") from None
        if answer.status_code != 200:
            raise Failure(503, f"MEDIA_HTTP_{answer.status_code}")

    async def _blender(self, module: str, source: Path, target: Path, *arguments: str) -> int:
        process = await asyncio.create_subprocess_exec(
            *(
                sys.executable,
                "-m",
                f"bandup_avatar.{module}",
                str(source),
                str(target),
                *arguments,
            ),
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.PIPE,
            # It may quote the file.
            stderr=asyncio.subprocess.DEVNULL,
            env={key: os.environ[key] for key in ENVIRONMENT if key in os.environ},
            start_new_session=True,
        )
        try:
            async with asyncio.timeout(BLENDER_SECONDS):
                output, _ = await process.communicate()
        except TimeoutError:
            raise Failure(422, "TOO_SLOW") from None
        finally:
            if process.returncode is None:
                os.killpg(process.pid, signal.SIGKILL)
                await process.wait()
        try:
            if process.returncode:
                raise ValueError
            answer: dict[str, Any] = json.loads(output.rstrip().rsplit(b"\n", 1)[-1])
        except ValueError:
            log.warning("Blender ended with %s", process.returncode)
            # Killed from outside, most likely for memory. Otherwise it would end the same again.
            if process.returncode is not None and process.returncode < 0:
                raise Failure(503, "BLENDER_KILLED") from None
            raise Failure(422, "CONVERSION_FAILED") from None
        if "refused" in answer:
            raise Failure(422, answer["refused"])
        return int(answer["bytes"])


def create_app(env: Mapping[str, str] | None = None) -> FastAPI:
    settings = Settings.model_validate(dict(os.environ if env is None else env))

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.studio = Studio(settings.media_origin)
        yield
        await app.state.studio.close()

    app = FastAPI(title="BandUp avatar service", lifespan=lifespan, openapi_url=None)
    app.add_middleware(RequireServiceKey, key=settings.service_key.get_secret_value())

    @app.exception_handler(Failure)
    async def failed(_: Request, failure: Failure) -> JSONResponse:
        return failure.response()

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, __: RequestValidationError) -> JSONResponse:
        # FastAPI's own handler returns the rejected input, links included.
        return Failure(400, "INVALID_REQUEST").response()

    @app.get("/readyz")
    async def ready() -> dict[str, bool]:
        return {"ready": True}

    def studio(request: Request) -> Studio:
        found: Studio = request.app.state.studio
        return found

    @app.post("/internal/v1/conversions")
    async def convert(
        order: Conversion, studio: Annotated[Studio, Depends(studio)]
    ) -> dict[str, Any]:
        return {"success": True, "data": {"bytes": await studio.convert(order)}}

    @app.post("/internal/v1/portraits")
    async def portrait(
        order: Portrait, studio: Annotated[Studio, Depends(studio)]
    ) -> dict[str, Any]:
        return {"success": True, "data": {"bytes": await studio.portrait(order)}}

    return app
