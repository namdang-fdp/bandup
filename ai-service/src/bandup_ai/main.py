import asyncio
import logging
import os
from collections.abc import AsyncIterator, Iterable, Mapping
from contextlib import AsyncExitStack, asynccontextmanager
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import create_async_engine

from bandup_ai.api import error_response, install, ok
from bandup_ai.assessment import SPEECH_ASSESSMENT, assessment_router
from bandup_ai.aws_speech import AwsSpeech, PollyReader
from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.chat import cloudflare, foundry, groq
from bandup_ai.clips import CLIP_PREPARATION, CLIP_TRANSLATION, TRANSCRIPT_DRAFT, clips_router
from bandup_ai.config import Settings
from bandup_ai.generating import GENERATED_PART, PART_CHECK, PART_SOLUTION, generating_router
from bandup_ai.groq_speech import GroqSpeech
from bandup_ai.ideas import IDEA_FEEDBACK, ideas_router
from bandup_ai.importing import TEST_OUTLINE, TEST_PAGE, TEST_PART, importing_router
from bandup_ai.ledger import Ledger
from bandup_ai.media import MediaStore
from bandup_ai.operations import (
    LEDGER_DOWN,
    RESULT_LIFETIME,
    OperationRunner,
    UseCase,
    ledger_unavailable,
)
from bandup_ai.providers import FakeLlm, FakeSpeech, LlmProvider, Reader
from bandup_ai.reading import READING, WORD, reading_router
from bandup_ai.room.backend import SpringBackend
from bandup_ai.room.lobby import Lobby
from bandup_ai.room.socket import speaking_socket
from bandup_ai.room.speech import CASES as ROOM_CASES
from bandup_ai.room.speech import LedgerSpeech
from bandup_ai.routes import SMOKE, costs_router, smoke_router, usage_router, users_router
from bandup_ai.speaking import PACE, SPEECH_PIECE, speaking_router
from bandup_ai.speaking_grading import SPEAKING_GRADING, speaking_grading_router
from bandup_ai.speaking_tries import SPEAKING_TRY, speaking_tries_router
from bandup_ai.town import TOM_TURN, town_router
from bandup_ai.voices import VOICE_SAMPLE, VoiceList, voices_router
from bandup_ai.words import WORD_MEANINGS, words_router
from bandup_ai.writing import WRITING_GRADING, writing_router

log = logging.getLogger(__name__)

# A result can outlive its time by this much.
HOUSEKEEPING_INTERVAL = timedelta(minutes=5)


async def purge(ledger: Ledger, cases: Iterable[UseCase[Any, Any]] = ()) -> None:
    now = datetime.now(UTC)
    try:
        await ledger.purge_results(now - RESULT_LIFETIME)
        for case in cases:
            if case.lifetime < RESULT_LIFETIME:
                await ledger.purge_results(now - case.lifetime, case.feature)
    except Exception as error:
        log.error("Purging old results failed: %s", type(error).__name__)


async def _housekeeping(ledger: Ledger, cases: Iterable[UseCase[Any, Any]]) -> None:
    while True:
        await purge(ledger, cases)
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
    media = MediaStore(settings.media_origin)
    cases: tuple[UseCase[Any, Any], ...] = (
        SMOKE,
        WRITING_GRADING,
        IDEA_FEEDBACK,
        CLIP_PREPARATION,
        CLIP_TRANSLATION,
        TRANSCRIPT_DRAFT,
        WORD_MEANINGS,
        SPEECH_ASSESSMENT,
        TEST_PAGE,
        TEST_OUTLINE,
        TEST_PART,
        GENERATED_PART,
        PART_SOLUTION,
        PART_CHECK,
        SPEECH_PIECE,
        SPEAKING_GRADING,
        SPEAKING_TRY,
        READING,
        WORD,
        VOICE_SAMPLE,
        TOM_TURN,
        *ROOM_CASES,
    )
    targets = {target for case in cases for target in case.targets()}

    app = FastAPI(title="BandUp AI service", lifespan=lambda app: lifespan(app))
    lobby: Lobby | None = None
    if settings.backend_url and settings.app_origin:
        spring = SpringBackend(
            settings.backend_url,
            settings.service_key.get_secret_value(),
            settings.side,
            ledger.serving if "{side}" in settings.backend_url else None,
        )
        lobby = Lobby(
            spring,
            lambda plan, account: LedgerSpeech(app.state.runner, plan, account),
            media,
            settings.speaking_rooms,
        )
        app.include_router(speaking_socket(lobby, settings.app_origin, settings.side))

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        try:
            await ledger.prices(targets)
        except LEDGER_DOWN as error:
            # The driver's message can contain parts of the connection string.
            raise RuntimeError(f"Database unavailable: {type(error).__name__}") from None
        async with AsyncExitStack() as closing:
            closing.push_async_callback(engine.dispose)
            closing.push_async_callback(media.close)
            if lobby is not None:
                closing.push_async_callback(spring.close)
            housekeeping = asyncio.create_task(_housekeeping(ledger, cases))
            closing.callback(housekeeping.cancel)
            if settings.real is None:
                # Under every real name too, so that features run their real order for free.
                llm, speech = FakeLlm(), FakeSpeech()
                app.state.voices = VoiceList(speech.voices)
                app.state.runner = OperationRunner(
                    ledger,
                    providers or dict.fromkeys(("fake", "groq", "cloudflare", "foundry"), llm),
                    dict.fromkeys(("fake", "azure-speech", "azure-speech-s0"), speech),
                    media,
                    transcribers=dict.fromkeys(("aws", "groq"), speech),
                    readers={"aws": speech},
                )
            else:
                real = settings.real
                llms = {
                    "groq": groq(real.groq_key.get_secret_value()),
                    "cloudflare": cloudflare(
                        real.cloudflare_account_id, real.cloudflare_token.get_secret_value()
                    ),
                    "foundry": foundry(real.foundry_endpoint, real.foundry_key.get_secret_value()),
                }
                for adapter in llms.values():
                    closing.push_async_callback(adapter.close)
                azure = AzureSpeech(real.speech_region, real.speech_key.get_secret_value())
                closing.push_async_callback(azure.close)
                paid = AzureSpeech(real.speech_region_s0, real.speech_key_s0.get_secret_value())
                closing.push_async_callback(paid.close)
                aws = AwsSpeech(
                    real.transcribe_region,
                    real.aws_key_id.get_secret_value(),
                    real.aws_secret.get_secret_value(),
                )
                closing.push_async_callback(aws.close)
                whisper = GroqSpeech(real.groq_key.get_secret_value())
                closing.push_async_callback(whisper.close)
                readers: dict[str, Reader] = {}
                if settings.polly_region:
                    polly = PollyReader(
                        settings.polly_region,
                        real.aws_key_id.get_secret_value(),
                        real.aws_secret.get_secret_value(),
                    )
                    closing.push_async_callback(polly.close)
                    readers["aws"] = polly
                app.state.voices = VoiceList(azure.voices)
                app.state.runner = OperationRunner(
                    ledger,
                    llms,
                    {"azure-speech": azure, "azure-speech-s0": paid},
                    media,
                    PACE,
                    {"aws": aws, "groq": whisper},
                    readers,
                )
            if lobby is not None:
                # Before anything it speaks with is closed.
                closing.push_async_callback(lobby.close)
            yield

    app.state.ledger = ledger
    app.state.media = media
    app.state.reading_voice = settings.polly_voice
    app.state.word_voice = settings.word_voice
    install(app, settings.service_key.get_secret_value())
    for failure in LEDGER_DOWN:
        app.add_exception_handler(failure, _ledger_down)
    app.include_router(costs_router())
    app.include_router(usage_router())
    app.include_router(users_router())
    app.include_router(users_router())
    app.include_router(writing_router())
    app.include_router(ideas_router())
    app.include_router(clips_router())
    app.include_router(words_router())
    app.include_router(assessment_router())
    app.include_router(importing_router())
    app.include_router(generating_router())
    app.include_router(speaking_router())
    app.include_router(speaking_grading_router())
    app.include_router(speaking_tries_router())
    app.include_router(reading_router())
    app.include_router(voices_router())
    app.include_router(town_router())
    if settings.provider == "fake":
        app.include_router(smoke_router())

    # A release asks before it removes this service.
    @app.get("/internal/v1/rooms")
    async def rooms() -> dict[str, Any]:
        return ok({"rooms": lobby.busy if lobby is not None else 0})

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
