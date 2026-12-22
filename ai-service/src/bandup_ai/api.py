import hmac
import logging
import traceback
from http import HTTPStatus
from typing import Annotated, Any

from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

log = logging.getLogger(__name__)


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


async def _require_service_key(
    request: Request,
    given: Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))],
) -> None:
    expected: str = request.app.state.settings.service_key.get_secret_value()
    if given is None or not hmac.compare_digest(given.credentials.encode(), expected.encode()):
        raise ApiError(401, "UNAUTHENTICATED", "Service key required")


def internal_router() -> APIRouter:
    return APIRouter(prefix="/internal/v1", dependencies=[Depends(_require_service_key)])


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


def install_errors(app: FastAPI) -> None:
    app.add_middleware(HideUnexpectedErrors)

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
            {"field": ".".join(map(str, e["loc"])), "type": e["type"]} for e in error.errors()
        ]
        return error_response(ApiError(400, "INVALID_REQUEST", "Invalid request", details))
