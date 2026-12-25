"""The shared FAST order with the real adapters and ledger, against local servers."""

import asyncio
import json
from collections.abc import Mapping
from typing import Any
from uuid import uuid4

import pytest
from fake_azure import http_server
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from bandup_ai.api import ApiError
from bandup_ai.chat import cloudflare, foundry, groq
from bandup_ai.content import Untrusted
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.routes import FAST, GROQ

SCHEMA = {
    "type": "object",
    "properties": {"reply": {"type": "string"}},
    "required": ["reply"],
    "additionalProperties": False,
}
CUT = {"error": {"code": "json_validate_failed", "failed_generation": ""}}


class Turn(BaseModel):
    reply: str


class Vendor:
    def __init__(self, status: int = 200, body: Any = None, wait: float = 0) -> None:
        self.status = status
        self.body = body or {
            "choices": [{"finish_reason": "stop", "message": {"content": '{"reply": "hi"}'}}],
            "usage": {"prompt_tokens": 100, "completion_tokens": 20},
        }
        self.wait = wait

    async def handle(self, _: Request) -> Response:
        await asyncio.sleep(self.wait)
        return JSONResponse(self.body, self.status)


async def talk(steps: Steps, payload: Turn) -> Turn:
    return await steps.llm(
        "talk", "", {"reply": Untrusted(payload.reply)}, Turn.model_validate_json, SCHEMA
    )


async def converse(
    ledger: Ledger, one: Vendor, two: Vendor, three: Vendor, targets: Mapping[str, float] = FAST
) -> dict[str, Any]:
    case = UseCase("talk", 30, {"talk": Route(targets, 300, "low")}, talk)
    async with (
        http_server(one.handle) as groq_url,
        http_server(two.handle) as cloudflare_url,
        http_server(three.handle) as foundry_url,
    ):
        llms = {
            "groq": groq("key", groq_url),
            "cloudflare": cloudflare("a" * 32, "key", cloudflare_url),
            "foundry": foundry(foundry_url, "key"),
        }
        try:
            runner = OperationRunner(ledger, llms)
            return await runner.run(case, uuid4(), uuid4(), Turn(reply="hello"))
        finally:
            for llm in llms.values():
                await llm.close()


async def rows(engine: AsyncEngine) -> list[tuple[Any, ...]]:
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT p.provider, a.status, a.error_code, a.input_quantity, a.cost::float"
                " FROM ai_cost.attempt a JOIN ai_cost.price p ON p.id = a.price_id"
                " ORDER BY a.started_at"
            )
        )
        return [tuple(row) for row in found]


@pytest.mark.parametrize(
    ("first", "status", "code", "cost"),
    [
        (Vendor(429, {}), "FAILED", "HTTP_429", 0),
        (Vendor(413, {}), "FAILED", "HTTP_413", 0),
        (Vendor(400, CUT), "UNKNOWN", "HTTP_400", None),
        (Vendor(503, {}), "UNKNOWN", "HTTP_503", None),
        (Vendor(wait=0.5), "UNKNOWN", "TIMEOUT", None),
    ],
    ids=["429", "413", "400", "503", "hangs"],
)
async def test_falls_back_in_order(
    ledger: Ledger, engine: AsyncEngine, first: Vendor, status: str, code: str, cost: int | None
) -> None:
    targets = {**FAST, GROQ: 0.1} if first.wait else FAST
    answer = await converse(ledger, first, Vendor(), Vendor(), targets)
    assert (answer["provider"], answer["result"]) == ("cloudflare", {"reply": "hi"})
    assert await rows(engine) == [
        ("groq", status, code, None, cost),
        ("cloudflare", "SUCCEEDED", None, 100, 0),
    ]


async def test_reaches_foundry(ledger: Ledger, engine: AsyncEngine) -> None:
    answer = await converse(ledger, Vendor(429, {}), Vendor(429, {}), Vendor())
    assert answer["provider"] == "foundry"
    assert await rows(engine) == [
        ("groq", "FAILED", "HTTP_429", None, 0),
        ("cloudflare", "FAILED", "HTTP_429", None, 0),
        ("foundry", "SUCCEEDED", None, 100, 0.000165),
    ]


async def test_wrong_schema_moves_on(ledger: Ledger, engine: AsyncEngine) -> None:
    choices = [{"finish_reason": "stop", "message": {"content": json.dumps({"other": 1})}}]
    usage = {"prompt_tokens": 100, "completion_tokens": 20}
    wrong = Vendor(body={"choices": choices, "usage": usage})
    assert (await converse(ledger, wrong, Vendor(), Vendor()))["provider"] == "cloudflare"
    assert (await rows(engine))[0] == ("groq", "INVALID_OUTPUT", None, 100, 0)


async def test_only_foundry_ends_the_operation(ledger: Ledger, engine: AsyncEngine) -> None:
    refusal = Vendor(400, {"error": "no"})
    with pytest.raises(ApiError) as error:
        await converse(ledger, refusal, refusal, refusal)
    assert (error.value.code, error.value.details) == ("AI_FAILED", {"reason": "REJECTED"})
    assert [row[0] for row in await rows(engine)] == ["groq", "cloudflare", "foundry"]
