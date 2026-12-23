"""Tell the owner once when a month's AI cost reaches the threshold. Never blocks a call."""

import logging
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta
from decimal import Decimal

import httpx2

from bandup_ai.ledger import Ledger

# It logs every URL at INFO, and the webhook's URL is a secret.
logging.getLogger("httpx2").setLevel(logging.WARNING)


class AlertFailed(Exception):
    """Carries only a short code: the URL of a webhook is a secret."""


async def check(
    ledger: Ledger, threshold: Decimal, send: Callable[[str], Awaitable[None]], now: datetime
) -> None:
    """Months are UTC. Calls of unknown cost count at their maximum."""
    # The month of a day ago too, or the last hour of a month would never be checked.
    for month in sorted({_month(now - timedelta(days=1)), _month(now)}):
        await _check_month(ledger, threshold, send, month)


def _month(moment: datetime) -> datetime:
    return moment.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


async def _check_month(
    ledger: Ledger, threshold: Decimal, send: Callable[[str], Awaitable[None]], start: datetime
) -> None:
    end = _month(start + timedelta(days=32))
    total = sum((row.cost for row in await ledger.totals(start, end)), Decimal(0))
    if total < threshold or await ledger.alert_sent(start.date(), threshold):
        return
    await send(
        f"BandUp AI cost for {start:%Y-%m} (UTC) is {total:.2f} USD,"
        f" at or above the alert threshold of {threshold:.2f} USD."
    )
    # Recorded after sending: a repeated alert is better than a lost one.
    await ledger.record_alert(start.date(), threshold)


async def send_alert(url: str, message: str) -> None:
    """Post to a Discord webhook."""
    body = {"content": message, "allowed_mentions": {"parse": []}}
    try:
        async with httpx2.AsyncClient(timeout=10) as client:
            response = await client.post(url, json=body)
    except httpx2.HTTPError as error:
        raise AlertFailed(type(error).__name__) from None
    if not response.is_success:
        raise AlertFailed(f"HTTP_{response.status_code}")
