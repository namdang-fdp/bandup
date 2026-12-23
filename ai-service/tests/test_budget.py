from datetime import UTC, datetime
from decimal import Decimal
from uuid import uuid4

import pytest
from fake_azure import closed_port, http_server
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.requests import Request
from starlette.responses import Response

from bandup_ai.budget import AlertFailed, check, send_alert
from bandup_ai.ledger import Ledger

NOW = datetime(2026, 12, 23, 10, tzinfo=UTC)
FIVE = Decimal(5)


async def spend(
    engine: AsyncEngine, cost: str | None, when: datetime = NOW, most: str = "9"
) -> None:
    async with engine.begin() as db:
        ids = {"r": uuid4(), "t": when, "cost": cost, "most": most}
        await db.execute(
            text(
                "INSERT INTO ai_cost.operation"
                " (request_id, user_id, feature, fingerprint, status, created_at)"
                " VALUES (:r, :r, 'test', 'f', 'RETRYABLE', :t)"
            ),
            ids,
        )
        await db.execute(
            text(
                "INSERT INTO ai_cost.attempt"
                " (request_id, step, attempt, price_id, status, max_cost, cost,"
                " started_at, finished_at)"
                " VALUES (:r, 's', 1, '019b4000-0000-7000-8000-000000000001',"
                " CASE WHEN CAST(:cost AS numeric) IS NULL THEN 'UNKNOWN' ELSE 'SUCCEEDED' END,"
                " CAST(:most AS numeric), CAST(:cost AS numeric), :t, :t)"
            ),
            ids,
        )


class Inbox:
    def __init__(self, failures: int = 0) -> None:
        self.failures = failures
        self.messages: list[str] = []

    async def send(self, message: str) -> None:
        if self.failures:
            self.failures -= 1
            raise AlertFailed("HTTP_500")
        self.messages.append(message)


async def test_silent_below_the_threshold(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox()
    await spend(engine, "4.99")
    await check(ledger, FIVE, inbox.send, NOW)
    assert inbox.messages == []


async def test_alerts_once_at_the_threshold(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox()
    await spend(engine, "2")
    await spend(engine, "3")
    await check(ledger, FIVE, inbox.send, NOW)
    # A new Ledger, as after a restart.
    await check(Ledger(engine), FIVE, inbox.send, NOW)
    [message] = inbox.messages
    assert "2026-12" in message
    assert "5.00 USD" in message


async def test_a_higher_threshold_alerts_again(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox()
    await spend(engine, "12")
    await check(ledger, FIVE, inbox.send, NOW)
    await check(ledger, Decimal(10), inbox.send, NOW)
    assert len(inbox.messages) == 2


async def test_a_failed_alert_is_sent_later(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox(failures=1)
    await spend(engine, "6")
    with pytest.raises(AlertFailed):
        await check(ledger, FIVE, inbox.send, NOW)
    await check(ledger, FIVE, inbox.send, NOW)
    assert len(inbox.messages) == 1


async def test_unknown_costs_count_at_their_maximum(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox()
    await spend(engine, None, most="5")
    await check(ledger, FIVE, inbox.send, NOW)
    assert len(inbox.messages) == 1


async def test_only_this_month_counts(ledger: Ledger, engine: AsyncEngine) -> None:
    inbox = Inbox()
    await spend(engine, "6", datetime(2026, 11, 30, 23, 59, 59, tzinfo=UTC))
    await check(ledger, FIVE, inbox.send, NOW)
    assert inbox.messages == []
    await spend(engine, "6", datetime(2026, 12, 1, tzinfo=UTC))
    await check(ledger, FIVE, inbox.send, NOW)
    assert len(inbox.messages) == 1


async def test_the_webhook_message() -> None:
    bodies = []

    async def discord(request: Request) -> Response:
        bodies.append(await request.json())
        return Response(status_code=204)

    async with http_server(discord) as url:
        await send_alert(f"{url}/SECRET", "hello")
    assert bodies == [{"content": "hello", "allowed_mentions": {"parse": []}}]


async def test_a_failing_webhook_does_not_show_its_url(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("DEBUG")

    async def discord(_: Request) -> Response:
        return Response("SECRET", 500)

    async with http_server(discord) as url:
        for target in (url, closed_port()):
            with pytest.raises(AlertFailed) as error:
                await send_alert(f"{target}/SECRET", "hello")
            assert "SECRET" not in f"{error.value!r} {error.value.__cause__!r}"
    assert "SECRET" not in caplog.text
