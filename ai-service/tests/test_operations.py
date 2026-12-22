import json
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any, Never
from uuid import UUID, uuid4

import pytest
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncEngine

from bandup_ai.api import ApiError
from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase, actual, worst_case
from bandup_ai.providers import (
    FakeLlm,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
)

USER = uuid4()
TARGETS = ("fake:primary", "fake:fallback")


class Essay(BaseModel):
    text: str


class Mark(BaseModel):
    score_total: int


def parse(reply: str) -> Mark:
    return Mark(score_total=int(json.loads(reply)))


async def grade(steps: Steps, essay: Essay) -> Mark:
    return await steps.llm("grade", "", essay.text, parse)


def use_case(attempt_timeout: float = 5, deadline: float = 10) -> UseCase[Essay, Mark]:
    return UseCase("grading", deadline, {"grade": Route(TARGETS, attempt_timeout, 10)}, grade)


GOOD = LlmReply("7", 100, 20)
BAD = LlmReply("no idea", 100, 20)


async def build(ledger: Ledger, script: dict[str, list[Any]]) -> tuple[OperationRunner, FakeLlm]:
    fake = FakeLlm(script)
    return OperationRunner(ledger, {"fake": fake}, await ledger.prices(TARGETS)), fake


async def run(
    runner: OperationRunner,
    request: UUID,
    case: UseCase[Essay, Mark] | None = None,
    essay: str = "SECRET ESSAY",
) -> dict[str, Any]:
    return await runner.run(case or use_case(), request, USER, Essay(text=essay))


async def failure(
    runner: OperationRunner, request: UUID, case: UseCase[Essay, Mark] | None = None
) -> tuple[int, str, Any]:
    with pytest.raises(ApiError) as error:
        await run(runner, request, case)
    return error.value.status, error.value.code, error.value.details


async def rows(engine: AsyncEngine) -> list[tuple[str, Decimal | None]]:
    async with engine.connect() as db:
        found = await db.execute(
            text("SELECT status, cost FROM ai_cost.attempt ORDER BY started_at")
        )
        return [(row.status, row.cost) for row in found]


async def status(engine: AsyncEngine) -> str:
    async with engine.connect() as db:
        return str(await db.scalar(text("SELECT status FROM ai_cost.operation")))


async def test_worst_case_counts_bytes(ledger: Ledger) -> None:
    price = (await ledger.prices(["fake:primary"]))["fake:primary"]
    assert worst_case(price, LlmRequest("", "tiếng Việt", 10)) == Decimal("0.000034")


async def test_actual_cost_uses_both_prices(ledger: Ledger) -> None:
    price = (await ledger.prices(["fake:fallback"]))["fake:fallback"]
    assert actual(price, GOOD) == Decimal("0.00038")
    assert actual(price, LlmReply("7", 100, None)) is None


async def test_fallback_records_both_calls(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(
        ledger, {"primary": [ProviderUnavailable("RATE_LIMITED")], "fallback": [GOOD]}
    )
    assert await run(runner, uuid4()) == {
        "provider": "fake",
        "model": "fallback",
        "result": {"score_total": 7},
    }
    assert await rows(engine) == [("FAILED", 0), ("SUCCEEDED", Decimal("0.00038"))]


async def test_timeout_is_charged_at_the_maximum(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [30.0], "fallback": [GOOD]})
    answer = await run(runner, uuid4(), use_case(attempt_timeout=0.05))
    assert answer["model"] == "fallback"
    assert await rows(engine) == [("UNKNOWN", None), ("SUCCEEDED", Decimal("0.00038"))]
    now = datetime.now(UTC)
    totals = await ledger.totals(now - timedelta(days=1), now + timedelta(days=1))
    # 12 bytes in at 1, 10 tokens out at 2.
    assert {row.model: row.unconfirmed_cost for row in totals}["primary"] == Decimal("0.000032")


async def test_replay_does_not_call_again(ledger: Ledger) -> None:
    runner, fake = await build(ledger, {"primary": [GOOD]})
    request = uuid4()
    assert await run(runner, request) == await run(runner, request)
    assert fake.calls == ["primary"]


async def test_missing_usage_keeps_cost_open(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [LlmReply("7", None, None)]})
    await run(runner, uuid4())
    assert await rows(engine) == [("SUCCEEDED", None)]


async def test_invalid_output_is_never_a_result(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, fake = await build(ledger, {"primary": [BAD] * 9, "fallback": [BAD] * 9})
    request = uuid4()
    for _ in range(2):
        assert (await failure(runner, request))[:2] == (503, "AI_UNAVAILABLE")
    for _ in range(2):
        assert await failure(runner, request) == (
            422,
            "AI_FAILED",
            {"reason": "ATTEMPTS_EXHAUSTED"},
        )
    assert len(fake.calls) == 6
    assert {state for state, _ in await rows(engine)} == {"INVALID_OUTPUT"}


async def test_output_postgres_cannot_store_is_invalid(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [LlmReply("7\x00", 1, 1)], "fallback": [GOOD]})
    assert (await run(runner, uuid4()))["model"] == "fallback"
    assert (await rows(engine))[0][0] == "INVALID_OUTPUT"


async def test_rejection_stops(ledger: Ledger) -> None:
    runner, fake = await build(ledger, {"primary": [ProviderRejected("CONTENT_FILTER")]})
    request = uuid4()
    for _ in range(2):
        assert await failure(runner, request) == (422, "AI_FAILED", {"reason": "REJECTED"})
    assert fake.calls == ["primary"]


async def test_deadline_ends_the_run(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, fake = await build(ledger, {"primary": [30.0]})
    got = await failure(runner, uuid4(), use_case(deadline=0.2))
    assert got[:2] == (503, "AI_UNAVAILABLE")
    assert fake.calls == ["primary"]
    assert await rows(engine) == [("UNKNOWN", None)]
    assert await status(engine) == "RETRYABLE"


def down() -> Never:
    raise OperationalError("SELECT 1", {}, Exception("connection refused"))


class DownBeforeTheCall(Ledger):
    async def start_attempt(self, *_: Any, **__: Any) -> int:
        down()


class DownAfterTheCall(Ledger):
    tries = 0

    async def finish_attempt(self, *_: Any, **__: Any) -> None:
        self.tries += 1
        down()


class DownAlways(Ledger):
    async def claim(self, *_: Any, **__: Any) -> Never:
        down()


async def test_ledger_down_at_the_start(engine: AsyncEngine) -> None:
    runner, fake = await build(DownAlways(engine), {})
    assert (await failure(runner, uuid4()))[:2] == (503, "LEDGER_UNAVAILABLE")
    assert fake.calls == []


async def test_ledger_down_before_the_call(engine: AsyncEngine) -> None:
    runner, fake = await build(DownBeforeTheCall(engine), {"primary": [GOOD]})
    assert (await failure(runner, uuid4()))[:2] == (503, "LEDGER_UNAVAILABLE")
    assert fake.calls == []


async def test_ledger_down_after_the_call(engine: AsyncEngine) -> None:
    ledger = DownAfterTheCall(engine)
    runner, fake = await build(ledger, {"primary": [GOOD]})
    assert (await failure(runner, uuid4()))[:2] == (503, "LEDGER_UNAVAILABLE")
    assert (fake.calls, ledger.tries) == (["primary"], 3)
    assert await rows(engine) == [("STARTED", None)]
    now = datetime.now(UTC)
    [total] = await ledger.totals(now - timedelta(days=1), now + timedelta(days=1))
    assert total.cost == Decimal("0.000032")


async def test_expired_result(ledger: Ledger) -> None:
    runner, fake = await build(ledger, {"primary": [GOOD]})
    request = uuid4()
    await run(runner, request)
    await ledger.purge_results(datetime.now(UTC) + timedelta(days=1))
    assert (await failure(runner, request))[:2] == (410, "RESULT_EXPIRED")
    assert fake.calls == ["primary"]


async def test_changed_input_is_refused(ledger: Ledger) -> None:
    runner, fake = await build(ledger, {"primary": [GOOD]})
    request = uuid4()
    await run(runner, request)
    with pytest.raises(ApiError) as error:
        await run(runner, request, essay="another essay")
    assert (error.value.status, error.value.code) == (409, "REQUEST_ID_REUSED")
    assert fake.calls == ["primary"]


async def test_a_bug_in_the_use_case_can_be_retried(ledger: Ledger, engine: AsyncEngine) -> None:
    async def broken(steps: Steps, essay: Essay) -> Mark:
        raise KeyError("bug")

    runner, _ = await build(ledger, {})
    with pytest.raises(KeyError):
        await run(runner, uuid4(), UseCase("grading", 5, {}, broken))
    assert await status(engine) == "RETRYABLE"


async def test_logs_hold_no_content(ledger: Ledger, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("DEBUG", logger="bandup_ai")
    runner, _ = await build(
        ledger,
        {
            "primary": [ValueError("upstream said: SECRET ESSAY")],
            "fallback": [LlmReply("SECRET ESSAY", 1, 1)],
        },
    )
    await failure(runner, uuid4())
    assert "INVALID_OUTPUT" in caplog.text
    assert "SECRET ESSAY" not in caplog.text


async def test_unexpected_provider_errors_may_have_been_charged(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    runner, _ = await build(
        ledger, {"primary": [KeyError("choices")], "fallback": [ProviderUnclear("HTTP_500")]}
    )
    assert (await failure(runner, uuid4()))[:2] == (503, "AI_UNAVAILABLE")
    assert await rows(engine) == [("UNKNOWN", None), ("UNKNOWN", None)]
