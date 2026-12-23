import asyncio
import logging
import os
from collections.abc import AsyncIterator, Mapping
from contextlib import AsyncExitStack, asynccontextmanager
from datetime import UTC, datetime, timedelta

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.api import error_response, install
from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.budget import AlertFailed, check, send_alert
from bandup_ai.config import AzureSettings, Settings
from bandup_ai.foundry import FoundryLlm
from bandup_ai.ledger import Ledger
from bandup_ai.operations import LEDGER_DOWN, OperationRunner, ledger_unavailable
from bandup_ai.providers import FakeLlm, FakeSpeech, LlmProvider
from bandup_ai.routes import SMOKE, costs_router, smoke_router

log = logging.getLogger(__name__)

RESULT_LIFETIME = timedelta(days=7)
HOUSEKEEPING_INTERVAL = timedelta(hours=1)


async def purge(ledger: Ledger) -> None:
    try:
        await ledger.purge_results(datetime.now(UTC) - RESULT_LIFETIME)
    except Exception as error:
        log.error("Purging old results failed: %s", type(error).__name__)


async def alert(ledger: Ledger, azure: AzureSettings) -> None:
    async def send(message: str) -> None:
        await send_alert(azure.alert_webhook_url.get_secret_value(), message)

    try:
        await check(ledger, azure.monthly_alert_usd, send, datetime.now(UTC))
    except Exception as error:
        reason = str(error) if isinstance(error, AlertFailed) else type(error).__name__
        log.error("Cost alert failed: %s", reason)


async def _every_hour(ledger: Ledger, azure: AzureSettings | None) -> None:
    while True:
        await purge(ledger)
        if azure is not None:
            await alert(ledger, azure)
        await asyncio.sleep(HOUSEKEEPING_INTERVAL.total_seconds())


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
        async with AsyncExitStack() as closing:
            closing.push_async_callback(engine.dispose)
            housekeeping = asyncio.create_task(_every_hour(ledger, settings.azure))
            closing.callback(housekeeping.cancel)
            if settings.azure is None:
                app.state.runner = OperationRunner(
                    ledger, providers or {"fake": FakeLlm()}, {"fake": FakeSpeech()}
                )
            else:
                azure = settings.azure
                llm = FoundryLlm(azure.foundry_endpoint, azure.foundry_key.get_secret_value())
                closing.push_async_callback(llm.close)
                speech = AzureSpeech(azure.speech_region, azure.speech_key.get_secret_value())
                closing.push_async_callback(speech.close)
                app.state.runner = OperationRunner(
                    ledger, {"foundry": llm}, {"azure-speech": speech}
                )
            yield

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
