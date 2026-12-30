"""Internal REST endpoints. Each use case declares its own typed request and result."""

from collections.abc import Mapping
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.content import Untrusted
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase

GROQ = "groq:openai/gpt-oss-120b"
CLOUDFLARE = "cloudflare:@cf/openai/gpt-oss-120b"
FOUNDRY = "foundry:gpt-5.4-mini"
TTS = "azure-speech:tts-neural"
STT = "azure-speech:stt"
PRONUNCIATION = "azure-speech:pronunciation"
# The same on the paid key.
TTS_S0 = "azure-speech-s0:tts-neural"
STT_S0 = "azure-speech-s0:stt"
PRONUNCIATION_S0 = "azure-speech-s0:pronunciation"
# For recordings that nobody waits for, and for what a learner says to Tom.
AWS_STT = "aws:transcribe"
# Reads aloud for learners. Off until the owner has chosen a region and a voice.
POLLY = "aws:polly-neural"
GROQ_STT = "groq:whisper-large-v3"

# The two keys of Azure Speech, as the backend calls them. It alone knows what may still be spent,
# so it sends those that a learner may use now. An empty list means that speech is off.
Account = Literal["FREE", "PAID"]
Accounts = Annotated[list[Account], Field(max_length=2)]
ACCOUNTS: Mapping[Account, str] = {"FREE": "azure-speech", "PAID": "azure-speech-s0"}

# Shared orders for Route, with seconds for short answers of about 300 tokens.
# Careful work, such as grading, uses FOUNDRY alone.
FAST: Mapping[str, float] = {GROQ: 3, CLOUDFLARE: 6, FOUNDRY: 10}
SMALL: Mapping[str, float] = {CLOUDFLARE: 12, FOUNDRY: 15}


class ApiModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, extra="forbid", allow_inf_nan=False)


class SmokeText(ApiModel):
    text: Annotated[str, Field(min_length=1, max_length=1000)]


class UserRequest(ApiModel):
    """Every use case adds its own input."""

    request_id: UUID
    user_id: UUID


class SmokeRequest(UserRequest):
    input: SmokeText


async def _echo(steps: Steps, payload: SmokeText) -> SmokeText:
    return await steps.llm(
        "echo",
        "",
        {"text": Untrusted(payload.text)},
        lambda reply: SmokeText(text=reply),
        example=payload.text,
    )


SMOKE = UseCase(
    feature="smoke",
    deadline=30,
    routes={"echo": Route({"fake:primary": 10, "fake:fallback": 10}, 256)},
    run=_echo,
)


def smoke_router() -> APIRouter:
    router = internal_router()

    @router.post("/smoke")
    async def smoke(request: Request, body: SmokeRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(SMOKE, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router


def costs_router() -> APIRouter:
    router = internal_router()

    @router.get("/costs")
    async def costs(
        request: Request,
        start: Annotated[AwareDatetime, Query(alias="from")],
        end: Annotated[AwareDatetime, Query(alias="to")],
    ) -> dict[str, Any]:
        _check_window(start, end)
        ledger: Ledger = request.app.state.ledger
        return ok(
            [
                {
                    "feature": row.feature,
                    "provider": row.provider,
                    "model": row.model,
                    "currency": row.currency,
                    "calls": row.calls,
                    "cost": _decimal(row.cost),
                    "unconfirmedCost": _decimal(row.unconfirmed_cost),
                }
                for row in await ledger.totals(start, end)
            ]
        )

    return router


def usage_router() -> APIRouter:
    router = internal_router()

    @router.get("/usage")
    async def usage(
        request: Request,
        start: Annotated[AwareDatetime, Query(alias="from")],
        end: Annotated[AwareDatetime, Query(alias="to")],
        user_id: Annotated[UUID | None, Query(alias="userId")] = None,
    ) -> dict[str, Any]:
        """What administrators see. Numbers only, never what somebody wrote or said."""
        _check_window(start, end)
        ledger: Ledger = request.app.state.ledger
        return ok(
            [
                {
                    "day": row.day.isoformat(),
                    "feature": row.feature,
                    "provider": row.provider,
                    "model": row.model,
                    "unit": row.unit,
                    "calls": row.calls,
                    "failed": row.failed,
                    "cost": _decimal(row.cost),
                    "inputQuantity": row.input_quantity,
                    "outputQuantity": row.output_quantity,
                }
                for row in await ledger.usage(start, end, user_id)
            ]
        )

    @router.get("/usage/users")
    async def users(
        request: Request,
        start: Annotated[AwareDatetime, Query(alias="from")],
        end: Annotated[AwareDatetime, Query(alias="to")],
        limit: Annotated[int, Query(ge=1, le=100)] = 10,
    ) -> dict[str, Any]:
        _check_window(start, end)
        ledger: Ledger = request.app.state.ledger
        return ok(
            [
                {"userId": str(row.user_id), "calls": row.calls, "cost": _decimal(row.cost)}
                for row in await ledger.top_users(start, end, limit)
            ]
        )

    return router


def users_router() -> APIRouter:
    router = internal_router()

    @router.delete("/users/{user_id}", status_code=204)
    async def forget(request: Request, user_id: UUID) -> None:
        """The account is being deleted. Safe to repeat, also for somebody unknown."""
        ledger: Ledger = request.app.state.ledger
        await ledger.forget(user_id)

    return router


def _check_window(start: datetime, end: datetime) -> None:
    if start >= end:
        raise ApiError(
            400, "INVALID_REQUEST", "Invalid request", [{"field": "query.to", "type": "after_from"}]
        )


def _decimal(value: Decimal) -> str:
    return format(value, "f")
