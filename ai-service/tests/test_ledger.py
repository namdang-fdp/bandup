import asyncio
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import pytest
from conftest import spend
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from bandup_ai.ledger import (
    AttemptsExhausted,
    Claim,
    FingerprintMismatch,
    InProgress,
    LeaseLost,
    Ledger,
    LedgerTimeout,
    Price,
    Replay,
)
from bandup_ai.routes import CLOUDFLARE, FAST, FOUNDRY, GROQ, SMALL

USER = uuid4()
MINUTE = timedelta(minutes=1)
EXPIRED = timedelta(seconds=-1)


async def claim(
    ledger: Ledger, request: UUID, lease: timedelta = MINUTE, fingerprint: str = "f"
) -> Claim:
    got = await ledger.claim(request, USER, "smoke", fingerprint, lease)
    assert isinstance(got, Claim)
    return got


async def primary(ledger: Ledger) -> Price:
    return (await ledger.prices(["fake:primary"]))["fake:primary"]


async def attempts(engine: AsyncEngine, request: UUID) -> list[Any]:
    async with engine.connect() as db:
        rows = await db.execute(
            text("SELECT * FROM ai_cost.attempt WHERE request_id = :r ORDER BY step, attempt"),
            {"r": request},
        )
        return list(rows)


async def test_two_claims_race(ledger: Ledger) -> None:
    request = uuid4()
    results = await asyncio.gather(
        *(ledger.claim(request, USER, "smoke", "f", MINUTE) for _ in range(2)),
        return_exceptions=True,
    )
    assert {type(r) for r in results} == {Claim, InProgress}
    waiting = next(r for r in results if isinstance(r, InProgress))
    assert 1 <= waiting.retry_after <= 60


async def test_changed_fingerprint_is_refused(ledger: Ledger) -> None:
    request = uuid4()
    held = await claim(ledger, request)
    with pytest.raises(FingerprintMismatch):
        await ledger.claim(request, USER, "smoke", "other", MINUTE)
    await ledger.finish(held, "SUCCEEDED", result={"a": 1})
    with pytest.raises(FingerprintMismatch):
        await ledger.claim(request, USER, "smoke", "other", MINUTE)


async def test_finished_operations_are_replayed(ledger: Ledger) -> None:
    done, failed = uuid4(), uuid4()
    await ledger.finish(await claim(ledger, done), "SUCCEEDED", result={"a": 1})
    await ledger.finish(await claim(ledger, failed), "FAILED", failure_reason="REJECTED")
    assert await ledger.claim(done, USER, "smoke", "f", MINUTE) == Replay(
        "SUCCEEDED", None, {"a": 1}
    )
    assert await ledger.claim(failed, USER, "smoke", "f", MINUTE) == Replay(
        "FAILED", "REJECTED", None
    )


async def test_expired_lease_is_taken_over(ledger: Ledger, engine: AsyncEngine) -> None:
    request = uuid4()
    old = await claim(ledger, request, EXPIRED)
    await ledger.start_attempt(old, "answer", await primary(ledger), Decimal(1))
    await claim(ledger, request)
    [row] = await attempts(engine, request)
    assert (row.status, row.cost) == ("UNKNOWN", None)


async def test_resume_closes_stuck_attempts(ledger: Ledger, engine: AsyncEngine) -> None:
    request = uuid4()
    held = await claim(ledger, request)
    await ledger.start_attempt(held, "answer", await primary(ledger), Decimal(1))
    await ledger.finish(held, "RETRYABLE")
    await claim(ledger, request)
    [row] = await attempts(engine, request)
    assert row.status == "UNKNOWN"


async def test_late_run_cannot_overwrite(ledger: Ledger, engine: AsyncEngine) -> None:
    request, price = uuid4(), await primary(ledger)
    old = await claim(ledger, request, EXPIRED)
    number = await ledger.start_attempt(old, "answer", price, Decimal(1))
    await claim(ledger, request)
    with pytest.raises(LeaseLost):
        await ledger.start_attempt(old, "answer", price, Decimal(1))
    with pytest.raises(LeaseLost):
        await ledger.finish(old, "SUCCEEDED", result={"late": True})
    await ledger.finish_attempt(old, "answer", number, "SUCCEEDED", cost=Decimal("0.5"))
    [row] = await attempts(engine, request)
    assert (row.status, row.cost) == ("UNKNOWN", None)


async def test_free_failures_do_not_use_up_attempts(ledger: Ledger) -> None:
    held, price = await claim(ledger, uuid4()), await primary(ledger)
    for _ in range(10):
        number = await ledger.start_attempt(held, "answer", price, Decimal(1))
        await ledger.finish_attempt(held, "answer", number, "FAILED", cost=Decimal(0))
    for expected in range(11, 17):
        assert not await ledger.exhausted(held)
        assert await ledger.start_attempt(held, "answer", price, Decimal(1)) == expected
        await ledger.finish_attempt(held, "answer", expected, "UNKNOWN", cost=None)
    assert await ledger.exhausted(held)
    with pytest.raises(AttemptsExhausted):
        await ledger.start_attempt(held, "answer", price, Decimal(1))


async def test_totals_count_unknown_cost_at_the_maximum(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    held, price = await claim(ledger, uuid4()), await primary(ledger)
    for status, maximum, cost in [
        ("SUCCEEDED", 9, Decimal("0.5")),
        ("UNKNOWN", 2, None),
        ("FAILED", 9, Decimal(0)),
        ("UNKNOWN", 7, None),
    ]:
        number = await ledger.start_attempt(held, "answer", price, Decimal(maximum))
        await ledger.finish_attempt(held, "answer", number, status, cost=cost)
    end = datetime(2030, 1, 1, tzinfo=UTC)
    async with engine.begin() as db:
        await db.execute(
            text("UPDATE ai_cost.attempt SET started_at = :end WHERE attempt = 4"), {"end": end}
        )
    [row] = await ledger.totals(end - timedelta(days=3650), end)
    assert (row.feature, row.provider, row.model, row.currency) == (
        "smoke",
        "fake",
        "primary",
        "USD",
    )
    assert (row.calls, row.cost, row.unconfirmed_cost) == (3, Decimal("2.5"), Decimal(2))


async def test_purge_keeps_costs(ledger: Ledger, engine: AsyncEngine) -> None:
    old, recent = uuid4(), uuid4()
    for request, days in [(old, 8), (recent, 6)]:
        held = await claim(ledger, request)
        number = await ledger.start_attempt(held, "answer", await primary(ledger), Decimal(1))
        await ledger.finish_attempt(held, "answer", number, "SUCCEEDED", cost=Decimal(1))
        await ledger.finish(held, "SUCCEEDED", result={"a": 1})
        async with engine.begin() as db:
            await db.execute(
                text("UPDATE ai_cost.operation SET finished_at = :t WHERE request_id = :r"),
                {"t": datetime.now(UTC) - timedelta(days=days), "r": request},
            )
    assert await ledger.purge_results(datetime.now(UTC) - timedelta(days=7)) == 1
    replay = await ledger.claim(old, USER, "smoke", "f", MINUTE)
    assert replay == Replay("SUCCEEDED", None, None)
    assert await ledger.claim(recent, USER, "smoke", "f", MINUTE) == Replay(
        "SUCCEEDED", None, {"a": 1}
    )
    [row] = await ledger.totals(
        datetime.now(UTC) - timedelta(days=1), datetime.now(UTC) + timedelta(days=1)
    )
    assert row.cost == 2


async def test_missing_price(ledger: Ledger) -> None:
    with pytest.raises(LookupError, match="fake:none"):
        await ledger.prices(["fake:primary", "fake:none"])


async def test_newest_price_in_force_wins(ledger: Ledger, engine: AsyncEngine) -> None:
    insert = text(
        "INSERT INTO ai_cost.price VALUES"
        " (:id, 'fake', 'dated', 'TOKEN', :price, 0, 'USD', now() + make_interval(days => :day))"
    )
    async with engine.begin() as db:
        for price, day in [(1, -10), (2, -1), (3, 1)]:
            await db.execute(insert, {"id": uuid4(), "price": price, "day": day})
    try:
        assert (await ledger.prices(["fake:dated"]))["fake:dated"].input_per_million == 2
    finally:
        async with engine.begin() as db:
            await db.execute(text("DELETE FROM ai_cost.price WHERE model = 'dated'"))


async def test_a_frozen_database_does_not_hang_the_caller(
    ledger: Ledger, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("bandup_ai.ledger.LEDGER_TIMEOUT", 0.3)
    async with engine.begin() as db:
        await db.execute(text("LOCK TABLE ai_cost.operation IN ACCESS EXCLUSIVE MODE"))
        async with asyncio.timeout(5):
            with pytest.raises(LedgerTimeout):
                await claim(ledger, uuid4())


async def test_real_prices(ledger: Ledger) -> None:
    found = await ledger.prices(
        [
            FOUNDRY,
            GROQ,
            CLOUDFLARE,
            "azure-speech:stt",
            "azure-speech:tts-neural",
            "aws:transcribe",
            "groq:whisper-large-v3",
            "azure-speech-s0:stt",
            "azure-speech-s0:pronunciation",
            "azure-speech-s0:tts-neural",
        ]
    )
    assert {
        target: (
            price.unit,
            price.input_per_million,
            price.cached_input_per_million,
            price.output_per_million,
        )
        for target, price in found.items()
    } == {
        FOUNDRY: ("TOKEN", Decimal("0.75"), Decimal("0.075"), Decimal("4.5")),
        # Free tiers. Quantities are still recorded.
        GROQ: ("TOKEN", 0, None, 0),
        CLOUDFLARE: ("TOKEN", 0, None, 0),
        "azure-speech:stt": ("SECOND", 0, None, 0),
        "azure-speech:tts-neural": ("CHARACTER", 0, None, 0),
        "aws:transcribe": ("SECOND", Decimal("116.666667"), None, 0),
        "groq:whisper-large-v3": ("SECOND", 0, None, 0),
        # The paid key: 1 USD per hour, 1.30 with intonation, 15 USD per million characters.
        "azure-speech-s0:stt": ("SECOND", Decimal("277.777778"), None, 0),
        "azure-speech-s0:pronunciation": ("SECOND", Decimal("361.111111"), None, 0),
        "azure-speech-s0:tts-neural": ("CHARACTER", 15, None, 0),
    }


async def test_shared_orders(ledger: Ledger) -> None:
    assert list(FAST) == [GROQ, CLOUDFLARE, FOUNDRY]
    assert list(SMALL) == [CLOUDFLARE, FOUNDRY]
    assert await ledger.prices({*FAST, *SMALL})


async def test_usage_by_vietnamese_day(ledger: Ledger, engine: AsyncEngine) -> None:
    # The last second of December and the first of January there.
    await spend(engine, "1", datetime(2026, 12, 31, 16, 59, 59, tzinfo=UTC))
    await spend(engine, None, datetime(2026, 12, 31, 17, 0, tzinfo=UTC))
    window = (datetime(2026, 12, 1, tzinfo=UTC), datetime(2027, 1, 2, tzinfo=UTC))
    first, second = await ledger.usage(*window, None)
    assert (first.day, first.calls, first.failed, first.cost) == (
        date(2026, 12, 31),
        1,
        0,
        Decimal(1),
    )
    assert (second.day, second.calls, second.failed, second.cost) == (
        date(2027, 1, 1),
        1,
        1,
        Decimal(5),
    )
    dearest, other = await ledger.top_users(*window, 5)
    assert (dearest.cost, other.cost) == (Decimal(5), Decimal(1))
    assert await ledger.top_users(*window, 1) == [dearest]
    [only] = await ledger.usage(*window, other.user_id)
    assert only == first
    assert await ledger.usage(*window, uuid4()) == []


async def test_forgets_a_person_and_keeps_the_costs(ledger: Ledger, engine: AsyncEngine) -> None:
    async def rows() -> dict[UUID, Any]:
        async with engine.connect() as db:
            found = await db.execute(
                text("SELECT request_id, to_jsonb(o)::text FROM ai_cost.operation o")
            )
            return {row[0]: row[1] for row in found}

    other, mine, theirs = uuid4(), uuid4(), uuid4()
    for request, user in ((mine, USER), (theirs, other)):
        got = await ledger.claim(request, user, "smoke", "hash", MINUTE)
        assert isinstance(got, Claim)
        number = await ledger.start_attempt(got, "answer", await primary(ledger), Decimal(1))
        await ledger.finish_attempt(got, "answer", number, "SUCCEEDED", cost=Decimal(1))
        await ledger.finish(got, "SUCCEEDED", result={"said": "words"})
    now = datetime.now(UTC)
    window = (now - timedelta(days=1), now + timedelta(days=1))
    before, costs = await rows(), await ledger.totals(*window)

    await ledger.forget(USER)

    after = await rows()
    assert after[theirs] == before[theirs]
    assert not any(word in after[mine] for word in (str(USER), "words", "hash"))
    assert await ledger.totals(*window) == costs
    # Nobody is no person, so they are not among those who used the most.
    assert [row.user_id for row in await ledger.top_users(*window, 10)] == [other]
    await ledger.forget(USER)
    assert await rows() == after
