"""Run a use case once per request ID, with every provider call in the ledger."""

import asyncio
import hashlib
import json
import logging
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass
from datetime import timedelta
from decimal import ROUND_UP, Decimal
from typing import Any, Never
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy.exc import InterfaceError, OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeout

from bandup_ai.api import ApiError
from bandup_ai.ledger import (
    AttemptsExhausted,
    Claim,
    FingerprintMismatch,
    InProgress,
    LeaseLost,
    Ledger,
    Price,
    Replay,
)
from bandup_ai.providers import (
    LlmProvider,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
)

log = logging.getLogger(__name__)

LEDGER_DOWN = (OperationalError, InterfaceError, PoolTimeout)
LEASE_MARGIN = 30.0
WRITE_PAUSES = (0.2, 0.6)
RETRY_AFTER = 30


@dataclass(frozen=True)
class Route:
    targets: tuple[str, ...]
    attempt_timeout: float
    max_output_tokens: int


@dataclass(frozen=True)
class UseCase[I: BaseModel, O: BaseModel]:
    feature: str
    deadline: float
    routes: Mapping[str, Route]
    run: Callable[[Steps, I], Awaitable[O]]


class NoAnswer(Exception):
    pass


def _cost(price: Price, input_quantity: int, output_quantity: int) -> Decimal:
    total = price.input_per_million * input_quantity + price.output_per_million * output_quantity
    return (total / 1_000_000).quantize(Decimal("1e-8"), ROUND_UP)


def worst_case(price: Price, request: LlmRequest) -> Decimal:
    # A text token covers at least one byte, so bytes are never fewer than tokens.
    size = len((request.system + request.user).encode())
    return _cost(price, size, request.max_output_tokens)


def actual(price: Price, reply: LlmReply) -> Decimal | None:
    if reply.input_tokens is None or reply.output_tokens is None:
        return None
    return _cost(price, reply.input_tokens, reply.output_tokens)


async def _write(action: Callable[[], Awaitable[None]]) -> None:
    """The provider was already paid, so try harder to keep what it returned."""
    for pause in WRITE_PAUSES:
        try:
            return await action()
        except LEDGER_DOWN:
            await asyncio.sleep(pause)
    await action()


class Steps:
    """The provider calls of one run."""

    def __init__(
        self,
        ledger: Ledger,
        providers: Mapping[str, LlmProvider],
        prices: Mapping[str, Price],
        claim: Claim,
        routes: Mapping[str, Route],
    ) -> None:
        self._ledger = ledger
        self._providers = providers
        self._prices = prices
        self._claim = claim
        self._routes = routes
        self._open: tuple[str, int] | None = None
        self.last_target = ""

    async def llm[T](self, step: str, system: str, user: str, parse: Callable[[str], T]) -> T:
        route = self._routes[step]
        request = LlmRequest(system, user, route.max_output_tokens)
        for target in route.targets:
            price = self._prices[target]
            number = await self._ledger.start_attempt(
                self._claim, step, price, worst_case(price, request)
            )
            self._open = (step, number)
            try:
                async with asyncio.timeout(route.attempt_timeout):
                    reply = await self._providers[price.provider].complete(price.model, request)
            except ProviderRejected as error:
                await self._close("FAILED", target, cost=Decimal(0), error_code=error.code)
                raise
            except ProviderUnavailable as error:
                await self._close("FAILED", target, cost=Decimal(0), error_code=error.code)
                continue
            except TimeoutError:
                await self._close("UNKNOWN", target, error_code="TIMEOUT")
                continue
            except ProviderUnclear as error:
                await self._close("UNKNOWN", target, error_code=error.code)
                continue
            except Exception as error:
                await self._close("UNKNOWN", target, error_code=type(error).__name__)
                continue

            try:
                # jsonb cannot hold NUL, and a result that cannot be stored cannot be replayed.
                if "\x00" in reply.text or "\\u0000" in reply.text:
                    raise ValueError
                output = parse(reply.text)
            except ValueError:
                await self._close("INVALID_OUTPUT", target, reply=reply, cost=actual(price, reply))
                continue
            await self._close("SUCCEEDED", target, reply=reply, cost=actual(price, reply))
            self.last_target = target
            return output
        raise NoAnswer

    async def abandon(self) -> None:
        """Write off a call that the deadline interrupted."""
        if self._open is not None:
            await self._close("UNKNOWN", "", error_code="DEADLINE")

    async def _close(
        self,
        status: str,
        target: str,
        *,
        cost: Decimal | None = None,
        reply: LlmReply | None = None,
        error_code: str | None = None,
    ) -> None:
        assert self._open is not None  # noqa: S101
        step, number = self._open
        log.info(
            "%s %s #%d %s: %s %s",
            self._claim.request_id,
            step,
            number,
            target,
            status,
            error_code or "",
        )
        await _write(
            lambda: self._ledger.finish_attempt(
                self._claim,
                step,
                number,
                status,
                cost=cost,
                input_quantity=reply.input_tokens if reply else None,
                output_quantity=reply.output_tokens if reply else None,
                error_code=error_code,
            )
        )
        self._open = None


class OperationRunner:
    def __init__(
        self, ledger: Ledger, providers: Mapping[str, LlmProvider], prices: Mapping[str, Price]
    ) -> None:
        self._ledger = ledger
        self._providers = providers
        self._prices = prices

    async def run[I: BaseModel, O: BaseModel](
        self, use_case: UseCase[I, O], request_id: UUID, user_id: UUID, payload: I
    ) -> dict[str, Any]:
        try:
            return await self._run(use_case, request_id, user_id, payload)
        except LEDGER_DOWN as error:
            log.error("%s ledger unavailable: %s", request_id, type(error).__name__)
            raise ledger_unavailable() from None
        except InProgress as error:
            raise _in_progress(error.retry_after) from None
        except LeaseLost:
            raise _in_progress(5) from None
        except FingerprintMismatch:
            raise ApiError(
                409, "REQUEST_ID_REUSED", "Request ID already used for different input"
            ) from None

    async def _run[I: BaseModel, O: BaseModel](
        self, use_case: UseCase[I, O], request_id: UUID, user_id: UUID, payload: I
    ) -> dict[str, Any]:
        claim = await self._ledger.claim(
            request_id,
            user_id,
            use_case.feature,
            _fingerprint(use_case.feature, user_id, payload),
            timedelta(seconds=use_case.deadline + LEASE_MARGIN),
        )
        if isinstance(claim, Replay):
            return _replay(claim)

        steps = Steps(self._ledger, self._providers, self._prices, claim, use_case.routes)
        try:
            async with asyncio.timeout(use_case.deadline):
                output = await use_case.run(steps, payload)
        except ProviderRejected:
            await self._fail(claim, "REJECTED")
        except AttemptsExhausted:
            await self._fail(claim, "ATTEMPTS_EXHAUSTED")
        except NoAnswer, TimeoutError:
            await steps.abandon()
            if await self._ledger.exhausted(claim):
                await self._fail(claim, "ATTEMPTS_EXHAUSTED")
            await _write(lambda: self._ledger.finish(claim, "RETRYABLE"))
            raise ApiError(
                503, "AI_UNAVAILABLE", "No provider answered", retry_after=RETRY_AFTER
            ) from None
        except LeaseLost:
            raise
        except Exception:
            # Release the operation now, so a retry does not wait for the lease to expire.
            await _write(lambda: self._ledger.finish(claim, "RETRYABLE"))
            raise

        provider, model = steps.last_target.split(":", 1)
        answer = {
            "provider": provider,
            "model": model,
            "result": output.model_dump(mode="json", by_alias=True),
        }
        await _write(lambda: self._ledger.finish(claim, "SUCCEEDED", result=answer))
        return answer

    async def _fail(self, claim: Claim, reason: str) -> Never:
        await _write(lambda: self._ledger.finish(claim, "FAILED", failure_reason=reason))
        raise _failed(reason) from None


def _fingerprint(feature: str, user_id: UUID, payload: BaseModel) -> str:
    content = [feature, str(user_id), payload.model_dump(mode="json")]
    canonical = json.dumps(content, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode()).hexdigest()


def _replay(replay: Replay) -> dict[str, Any]:
    if replay.failure_reason is not None:
        raise _failed(replay.failure_reason)
    if replay.result is None:
        raise ApiError(410, "RESULT_EXPIRED", "Stored result has expired")
    return replay.result


def _failed(reason: str) -> ApiError:
    return ApiError(422, "AI_FAILED", "AI could not complete this request", {"reason": reason})


def ledger_unavailable() -> ApiError:
    return ApiError(503, "LEDGER_UNAVAILABLE", "Cost ledger unavailable", retry_after=RETRY_AFTER)


def _in_progress(retry_after: int) -> ApiError:
    return ApiError(
        503, "OPERATION_IN_PROGRESS", "Operation is already running", retry_after=retry_after
    )
