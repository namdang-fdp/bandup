import hmac
import logging
import re
import time
import traceback
from http import HTTPStatus
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBearer
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

log = logging.getLogger(__name__)

REQUEST_ID = re.compile(r"[A-Za-z0-9-]{1,36}")


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        details: Any = None,
        retry_after: int | None = None,
    ) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.message = message
        self.details = details
        self.retry_after = retry_after


def error_response(error: ApiError) -> JSONResponse:
    body: dict[str, Any] = {"code": error.code, "message": error.message}
    if error.details is not None:
        body["details"] = error.details
    headers = {"Retry-After": str(error.retry_after)} if error.retry_after is not None else None
    return JSONResponse({"success": False, "error": body}, error.status, headers)


def ok(data: Any) -> dict[str, Any]:
    return {"success": True, "data": data}


def internal_router() -> APIRouter:
    # RequireServiceKey does the checking. This only shows the scheme in the API description.
    return APIRouter(prefix="/internal/v1", dependencies=[Depends(HTTPBearer(auto_error=False))])


class RequireServiceKey:
    """Runs before routing, so a caller without the key cannot make the service read a body."""

    def __init__(self, app: ASGIApp, key: str) -> None:
        self.app = app
        self.expected = f"Bearer {key}".encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].startswith("/internal/"):
            given = dict(scope["headers"]).get(b"authorization", b"")
            if not hmac.compare_digest(given, self.expected):
                refusal = ApiError(401, "UNAUTHENTICATED", "Service key required")
                return await error_response(refusal)(scope, receive, send)
        await self.app(scope, receive, send)


class LogRequests:
    """One line per call, without the query. Spring's line with the same req names the person."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] in ("/healthz", "/readyz"):
            return await self.app(scope, receive, send)
        started = time.perf_counter()
        status = 0

        async def track(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, track)
        finally:
            given = dict(scope["headers"]).get(b"x-request-id", b"").decode("latin-1")
            took = round((time.perf_counter() - started) * 1000)
            # A caller without the key may send any path, line breaks included.
            path = scope["path"] if scope["path"].isprintable() else "?"
            req = given if REQUEST_ID.fullmatch(given) else "-"
            log.info("%s %s %d %dms req=%s", scope["method"], path, status, took, req)


class HideUnexpectedErrors:
    """Uvicorn would log the exception text, which can quote a learner's answer."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        started = False

        async def track(message: Message) -> None:
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send(message)

        try:
            await self.app(scope, receive, track)
        except Exception as error:
            frames = traceback.extract_tb(error.__traceback__)
            where = " < ".join(f"{f.filename}:{f.lineno}" for f in reversed(frames[-5:]))
            log.error("Unexpected %s at %s", type(error).__name__, where)
            if scope["type"] == "http" and not started:
                failure = ApiError(500, "INTERNAL_ERROR", "Unexpected error")
                await error_response(failure)(scope, receive, send)


def install(app: FastAPI, service_key: str) -> None:
    app.add_middleware(HideUnexpectedErrors)
    app.add_middleware(RequireServiceKey, key=service_key)
    # Added last, so it is the outermost and sees refusals too.
    app.add_middleware(LogRequests)

    @app.exception_handler(ApiError)
    async def api_error(_: Request, error: ApiError) -> JSONResponse:
        return error_response(error)

    @app.exception_handler(HTTPException)
    async def http_error(_: Request, error: HTTPException) -> JSONResponse:
        status = HTTPStatus(error.status_code)
        return error_response(ApiError(status, status.name, status.phrase))

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
        # FastAPI's own handler returns the rejected input.
        details = [
            {
                # The last part of an unknown field's location is the name the caller sent.
                "field": ".".join(
                    map(str, e["loc"][:-1] if e["type"] == "extra_forbidden" else e["loc"])
                ),
                "type": e["type"],
            }
            for e in error.errors()
        ]
        return error_response(ApiError(400, "INVALID_REQUEST", "Invalid request", details))
