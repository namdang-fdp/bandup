"""Internal REST endpoints. Each use case declares its own typed request and result."""

from collections.abc import Mapping
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any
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


def _check_window(start: datetime, end: datetime) -> None:
    if start >= end:
        raise ApiError(
            400, "INVALID_REQUEST", "Invalid request", [{"field": "query.to", "type": "after_from"}]
        )


def _decimal(value: Decimal) -> str:
    return format(value, "f")
