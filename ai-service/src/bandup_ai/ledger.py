"""Everything that reads or writes the ai_cost schema."""

import asyncio
import math
from collections.abc import Callable, Coroutine, Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import wraps
from typing import Any, cast
from uuid import UUID

from sqlalchemy import CursorResult, Date, DateTime, ForeignKey, case, func, select, text, update
from sqlalchemy import cast as cast_column
from sqlalchemy.dialects.postgresql import JSONB, distinct_on, insert
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

# Calls that may cost money, per operation. Free failures do not count.
MAX_PAID_ATTEMPTS = 6
# Above the connect and statement timeouts, which a frozen server does not enforce.
LEDGER_TIMEOUT = 10.0
# Whose account is deleted. The backend writes the same id in its own schemas.
NOBODY = UUID(int=0)


class Base(DeclarativeBase):
    type_annotation_map = {
        datetime: DateTime(timezone=True),
        dict[str, Any]: JSONB(none_as_null=True),
    }


class Price(Base):
    __tablename__ = "price"
    __table_args__ = {"schema": "ai_cost"}

    id: Mapped[UUID] = mapped_column(primary_key=True)
    provider: Mapped[str]
    model: Mapped[str]
    unit: Mapped[str]
    input_per_million: Mapped[Decimal]
    output_per_million: Mapped[Decimal]
    currency: Mapped[str]
    effective_from: Mapped[datetime]
    cached_input_per_million: Mapped[Decimal | None]


class Operation(Base):
    __tablename__ = "operation"
    __table_args__ = {"schema": "ai_cost"}

    request_id: Mapped[UUID] = mapped_column(primary_key=True)
    user_id: Mapped[UUID]
    feature: Mapped[str]
    fingerprint: Mapped[str]
    status: Mapped[str]
    failure_reason: Mapped[str | None]
    result: Mapped[dict[str, Any] | None]
    lease_until: Mapped[datetime | None]
    created_at: Mapped[datetime]
    finished_at: Mapped[datetime | None]


class Attempt(Base):
    __tablename__ = "attempt"
    __table_args__ = {"schema": "ai_cost"}

    request_id: Mapped[UUID] = mapped_column(ForeignKey(Operation.request_id), primary_key=True)
    step: Mapped[str] = mapped_column(primary_key=True)
    attempt: Mapped[int] = mapped_column(primary_key=True)
    price_id: Mapped[UUID] = mapped_column(ForeignKey(Price.id))
    status: Mapped[str]
    max_cost: Mapped[Decimal]
    cost: Mapped[Decimal | None]
    input_quantity: Mapped[int | None]
    output_quantity: Mapped[int | None]
    error_code: Mapped[str | None]
    started_at: Mapped[datetime]
    finished_at: Mapped[datetime | None]
    cached_input_quantity: Mapped[int | None]


@dataclass(frozen=True)
class Claim:
    """The right to run an operation. lease_until also proves that no later run took over."""

    request_id: UUID
    lease_until: datetime


@dataclass(frozen=True)
class Replay:
    status: str
    failure_reason: str | None
    result: dict[str, Any] | None


@dataclass(frozen=True)
class CostRow:
    feature: str
    provider: str
    model: str
    currency: str
    calls: int
    cost: Decimal
    unconfirmed_cost: Decimal


@dataclass(frozen=True)
class UsageRow:
    day: date
    feature: str
    provider: str
    model: str
    unit: str
    calls: int
    failed: int
    cost: Decimal
    input_quantity: int
    output_quantity: int


@dataclass(frozen=True)
class UserRow:
    user_id: UUID
    calls: int
    cost: Decimal


class FingerprintMismatch(Exception):
    pass


class InProgress(Exception):
    def __init__(self, retry_after: int) -> None:
        super().__init__(retry_after)
        self.retry_after = retry_after


class LeaseLost(Exception):
    pass


class AttemptsExhausted(Exception):
    pass


class LedgerTimeout(Exception):
    pass


def _bounded[**P, R](
    method: Callable[P, Coroutine[Any, Any, R]],
) -> Callable[P, Coroutine[Any, Any, R]]:
    """Give up on a stuck call without waiting for its rollback, which would be stuck too."""

    @wraps(method)
    async def call(*args: P.args, **kwargs: P.kwargs) -> R:
        task = asyncio.create_task(method(*args, **kwargs))
        # Collect late errors, or asyncio logs them together with the statement's values.
        task.add_done_callback(lambda done: done.cancelled() or done.exception())
        try:
            finished, _ = await asyncio.wait({task}, timeout=LEDGER_TIMEOUT)
        except asyncio.CancelledError:
            task.cancel()
            raise
        if not finished:
            task.cancel()
            raise LedgerTimeout
        return task.result()

    return call


class Ledger:
    def __init__(self, engine: AsyncEngine) -> None:
        self._session = async_sessionmaker(engine, expire_on_commit=False)

    @_bounded
    async def serving(self) -> str:
        """The backend that serves now. Spring owns the row and lets this service read it."""
        async with self._session() as db:
            side = await db.scalar(text("SELECT serving FROM platform.deployment"))
        return str(side or "")

    @_bounded
    async def ping(self) -> None:
        async with self._session() as db:
            await db.execute(select(1))

    @_bounded
    async def prices(self, targets: Iterable[str]) -> dict[str, Price]:
        async with self._session() as db:
            rows = await db.scalars(
                select(Price)
                .where(Price.effective_from <= func.now())
                .ext(distinct_on(Price.provider, Price.model))
                .order_by(Price.provider, Price.model, Price.effective_from.desc())
            )
            known = {f"{price.provider}:{price.model}": price for price in rows}
        wanted = set(targets)
        if missing := sorted(wanted - known.keys()):
            raise LookupError(f"No price in ai_cost.price for {', '.join(missing)}")
        return {target: known[target] for target in wanted}

    @_bounded
    async def claim(
        self, request_id: UUID, user_id: UUID, feature: str, fingerprint: str, lease: timedelta
    ) -> Claim | Replay:
        async with self._session.begin() as db:
            created = await db.scalar(
                insert(Operation)
                .values(
                    request_id=request_id,
                    user_id=user_id,
                    feature=feature,
                    fingerprint=fingerprint,
                    status="RUNNING",
                    lease_until=func.clock_timestamp() + lease,
                    created_at=func.clock_timestamp(),
                )
                .on_conflict_do_nothing()
                .returning(Operation.lease_until)
            )
            if created is not None:
                return Claim(request_id, created)

            operation = await db.get_one(Operation, request_id, with_for_update=True)
            if operation.fingerprint != fingerprint:
                raise FingerprintMismatch
            if operation.status in ("SUCCEEDED", "FAILED"):
                return Replay(operation.status, operation.failure_reason, operation.result)
            now = (await db.scalars(select(func.clock_timestamp()))).one()
            if operation.lease_until is not None and operation.lease_until > now:
                raise InProgress(math.ceil((operation.lease_until - now).total_seconds()))
            # The previous run stopped without recording these calls. They may have been charged.
            await db.execute(
                update(Attempt)
                .where(Attempt.request_id == request_id, Attempt.status == "STARTED")
                .values(status="UNKNOWN", finished_at=now)
            )
            operation.status = "RUNNING"
            operation.lease_until = now + lease
            return Claim(request_id, operation.lease_until)

    @_bounded
    async def start_attempt(self, claim: Claim, step: str, price: Price, max_cost: Decimal) -> int:
        async with self._session.begin() as db:
            held = await db.scalar(
                select(Operation.request_id)
                .where(
                    Operation.request_id == claim.request_id,
                    Operation.lease_until == claim.lease_until,
                )
                .with_for_update()
            )
            if held is None:
                raise LeaseLost
            if await self._paid_attempts(db, claim) >= MAX_PAID_ATTEMPTS:
                raise AttemptsExhausted
            last = await db.scalar(
                select(func.max(Attempt.attempt)).where(
                    Attempt.request_id == claim.request_id, Attempt.step == step
                )
            )
            number = (last or 0) + 1
            db.add(
                Attempt(
                    request_id=claim.request_id,
                    step=step,
                    attempt=number,
                    price_id=price.id,
                    status="STARTED",
                    max_cost=max_cost,
                    started_at=func.clock_timestamp(),
                )
            )
            return number

    @_bounded
    async def exhausted(self, claim: Claim) -> bool:
        async with self._session() as db:
            return await self._paid_attempts(db, claim) >= MAX_PAID_ATTEMPTS

    @_bounded
    async def finish_attempt(
        self,
        claim: Claim,
        step: str,
        attempt: int,
        status: str,
        *,
        cost: Decimal | None,
        input_quantity: int | None = None,
        cached_input_quantity: int | None = None,
        output_quantity: int | None = None,
        error_code: str | None = None,
    ) -> None:
        async with self._session.begin() as db:
            await db.execute(
                update(Attempt)
                .where(
                    Attempt.request_id == claim.request_id,
                    Attempt.step == step,
                    Attempt.attempt == attempt,
                    # A later run may already have written this call off as UNKNOWN.
                    Attempt.status == "STARTED",
                )
                .values(
                    status=status,
                    cost=cost,
                    input_quantity=input_quantity,
                    cached_input_quantity=cached_input_quantity,
                    output_quantity=output_quantity,
                    error_code=error_code,
                    finished_at=func.clock_timestamp(),
                )
            )

    @_bounded
    async def finish(
        self,
        claim: Claim,
        status: str,
        *,
        result: dict[str, Any] | None = None,
        failure_reason: str | None = None,
    ) -> None:
        final = status in ("SUCCEEDED", "FAILED")
        async with self._session.begin() as db:
            done = cast(
                CursorResult[Any],
                await db.execute(
                    update(Operation)
                    .where(
                        Operation.request_id == claim.request_id,
                        Operation.lease_until == claim.lease_until,
                    )
                    .values(
                        status=status,
                        result=result,
                        failure_reason=failure_reason,
                        lease_until=None,
                        finished_at=func.clock_timestamp() if final else None,
                    )
                ),
            )
            if done.rowcount == 0:
                raise LeaseLost

    @_bounded
    async def totals(self, start: datetime, end: datetime) -> list[CostRow]:
        counted = func.coalesce(Attempt.cost, Attempt.max_cost)
        unconfirmed = case((Attempt.cost.is_(None), Attempt.max_cost), else_=0)
        keys = (Operation.feature, Price.provider, Price.model, Price.currency)
        async with self._session() as db:
            rows = await db.execute(
                select(*keys, func.count(), func.sum(counted), func.sum(unconfirmed))
                .select_from(Attempt)
                .join(Operation, Attempt.request_id == Operation.request_id)
                .join(Price, Attempt.price_id == Price.id)
                .where(Attempt.started_at >= start, Attempt.started_at < end)
                .group_by(*keys)
                .order_by(*keys)
            )
            return [CostRow(*row) for row in rows]

    @_bounded
    async def usage(self, start: datetime, end: datetime, user_id: UUID | None) -> list[UsageRow]:
        """Days are those of Vietnam. Of one person, or of everybody."""
        day = cast_column(func.timezone("Asia/Ho_Chi_Minh", Attempt.started_at), Date)
        failed = Attempt.status.in_(("FAILED", "UNKNOWN"))
        keys = (day, Operation.feature, Price.provider, Price.model, Price.unit)
        query = (
            select(
                *keys,
                func.count(),
                func.count().filter(failed),
                func.sum(func.coalesce(Attempt.cost, Attempt.max_cost)),
                func.coalesce(func.sum(Attempt.input_quantity), 0),
                func.coalesce(func.sum(Attempt.output_quantity), 0),
            )
            .select_from(Attempt)
            .join(Operation, Attempt.request_id == Operation.request_id)
            .join(Price, Attempt.price_id == Price.id)
            .where(Attempt.started_at >= start, Attempt.started_at < end)
            .group_by(*keys)
            .order_by(*keys)
        )
        if user_id is not None:
            query = query.where(Operation.user_id == user_id)
        async with self._session() as db:
            rows: Iterable[Any] = await db.execute(query)
            return [UsageRow(*row) for row in rows]

    @_bounded
    async def top_users(self, start: datetime, end: datetime, limit: int) -> list[UserRow]:
        """Who cost the most, for whatever feature. Without those whose account is deleted."""
        cost = func.sum(func.coalesce(Attempt.cost, Attempt.max_cost))
        async with self._session() as db:
            rows = await db.execute(
                select(Operation.user_id, func.count(), cost)
                .select_from(Attempt)
                .join(Operation, Attempt.request_id == Operation.request_id)
                .where(
                    Attempt.started_at >= start,
                    Attempt.started_at < end,
                    Operation.user_id != NOBODY,
                )
                .group_by(Operation.user_id)
                .order_by(cost.desc(), Operation.user_id)
                .limit(limit)
            )
            return [UserRow(*row) for row in rows]

    @_bounded
    async def forget(self, user_id: UUID) -> None:
        """Takes one person out of every row and drops the answers. The costs stay."""
        async with self._session.begin() as db:
            await db.execute(
                update(Operation)
                .where(Operation.user_id == user_id)
                .values(user_id=NOBODY, fingerprint="", result=None)
            )

    @_bounded
    async def purge_results(self, before: datetime, feature: str | None = None) -> int:
        """Drops results that are older, of one feature or of all."""
        old = [Operation.result.is_not(None), Operation.finished_at < before]
        if feature is not None:
            old.append(Operation.feature == feature)
        async with self._session.begin() as db:
            done = cast(
                CursorResult[Any],
                await db.execute(update(Operation).where(*old).values(result=None)),
            )
            return done.rowcount

    @staticmethod
    async def _paid_attempts(db: AsyncSession, claim: Claim) -> int:
        count = select(func.count()).where(
            Attempt.request_id == claim.request_id, Attempt.status != "FAILED"
        )
        return (await db.scalars(count)).one()
