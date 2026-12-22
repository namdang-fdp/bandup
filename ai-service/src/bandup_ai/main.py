import asyncio
import logging
import os
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.api import error_response, install
from bandup_ai.config import Settings
from bandup_ai.ledger import Ledger
from bandup_ai.operations import LEDGER_DOWN, OperationRunner, ledger_unavailable
from bandup_ai.providers import FakeLlm, LlmProvider
from bandup_ai.routes import SMOKE, costs_router, smoke_router

log = logging.getLogger(__name__)

RESULT_LIFETIME = timedelta(days=7)
PURGE_INTERVAL = timedelta(hours=1)


async def purge(ledger: Ledger) -> None:
    try:
        await ledger.purge_results(datetime.now(UTC) - RESULT_LIFETIME)
    except Exception as error:
        log.error("Purging old results failed: %s", type(error).__name__)


async def _purge_forever(ledger: Ledger) -> None:
    while True:
        await purge(ledger)
        await asyncio.sleep(PURGE_INTERVAL.total_seconds())


async def _ledger_down(_: Request, error: Exception) -> JSONResponse:
    log.error("Ledger unavailable: %s", type(error).__name__)
    return error_response(ledger_unavailable())


def create_app(settings: Settings, providers: Mapping[str, LlmProvider] | None = None) -> FastAPI:
    engine = create_async_engine(
        settings.database_url.get_secret_value(),
        pool_pre_ping=True,
        hide_parameters=True,
        connect_args={"connect_timeout": 5, "options": "-c statement_timeout=5000"},
    )
    ledger = Ledger(engine)
    use_cases = [SMOKE]

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            await ledger.prices({target for case in use_cases for target in case.targets()})
        except LEDGER_DOWN as error:
            # The driver's message can contain parts of the connection string.
            raise RuntimeError(f"Database unavailable: {type(error).__name__}") from None
        app.state.runner = OperationRunner(ledger, providers or {"fake": FakeLlm()})
        purging = asyncio.create_task(_purge_forever(ledger))
        yield
        purging.cancel()
        await engine.dispose()

    app = FastAPI(title="BandUp AI service", lifespan=lifespan)
    app.state.ledger = ledger
    install(app, settings.service_key.get_secret_value())
    for failure in LEDGER_DOWN:
        app.add_exception_handler(failure, _ledger_down)
    app.include_router(costs_router())
    if settings.provider == "fake":
        app.include_router(smoke_router())

    @app.get("/healthz")
    async def healthz() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/readyz")
    async def readyz() -> dict[str, str]:
        await ledger.ping()
        return {"status": "ok"}

    return app


def app() -> FastAPI:
    logging.basicConfig(level=logging.INFO)
    return create_app(Settings.from_env(os.environ))
