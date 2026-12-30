"""Run a use case once per request ID, with every provider call in the ledger."""

import asyncio
import hashlib
import json
import logging
import math
import time
from base64 import b64decode
from collections.abc import AsyncIterator, Awaitable, Callable, Collection, Mapping
from contextlib import AbstractAsyncContextManager, asynccontextmanager, nullcontext
from dataclasses import dataclass
from datetime import timedelta
from decimal import ROUND_UP, Decimal
from typing import Any, Never
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy.exc import InterfaceError, OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeout

from bandup_ai.api import ApiError
from bandup_ai.content import Content, Picture, instructions, message, pictures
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
from bandup_ai.media import MediaStore
from bandup_ai.providers import (
    CONTENT_FILTER,
    PCM_BYTES_PER_SECOND,
    Assessment,
    Effort,
    LlmProvider,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Reader,
    Segment,
    SpeechProvider,
    SpeechText,
    Transcriber,
    Voiced,
    audio_seconds,
    billable_characters,
    check_audio,
    check_speech,
)

log = logging.getLogger(__name__)

# Worth another try. A LedgerTimeout is not: it already waited its full time.
LEDGER_LOST = (OperationalError, InterfaceError, PoolTimeout)
LEDGER_DOWN = (*LEDGER_LOST, LedgerTimeout)
LEASE_MARGIN = 30.0
RESULT_LIFETIME = timedelta(days=7)
WRITE_PAUSES = (0.2, 0.6)
RETRY_AFTER = 30
# Tokens the provider adds around the messages and the schema.
FRAMING_TOKENS = 500
# OpenAI cuts a picture into tiles, shrinks it to at most so many, and charges gpt-5.4-mini 1.2
# tokens for each: https://developers.openai.com/api/docs/guides/images-vision
TILE = 32
MAX_TILES = 2500
TOKENS_PER_TILE = Decimal("1.2")
# The free tier of Azure Speech, which takes one request at a time.
FREE_SPEECH = "azure-speech"


@dataclass(frozen=True)
class Route:
    # Target to seconds, tried in this order.
    targets: Mapping[str, float]
    # Only for language models.
    max_output_tokens: int = 0
    effort: Effort | None = None


@dataclass(frozen=True)
class UseCase[I: BaseModel, O: BaseModel]:
    feature: str
    deadline: float
    routes: Mapping[str, Route]
    run: Callable[[Steps, I], Awaitable[O]]
    # How long a request that comes again gets the stored result. Never longer than the default.
    lifetime: timedelta = RESULT_LIFETIME

    def targets(self) -> set[str]:
        return {target for route in self.routes.values() for target in route.targets}


class NoAnswer(Exception):
    pass


class SpeechTurn:
    """One call to FREE_SPEECH at a time, and a learner who waits goes before background work.

    Nobody else takes a turn. shortcut: this counts in memory, as there is one process.
    """

    def __init__(self, pace: float = 0) -> None:
        # Seconds between the starts of two spoken pieces.
        self._pace = pace
        self._next = 0.0
        self._lock = asyncio.Lock()
        self._reading = asyncio.Lock()
        self._learners = 0

    @asynccontextmanager
    async def learner(self, patience: float) -> AsyncIterator[None]:
        """Giving up here leaves nothing in the ledger."""
        self._learners += 1
        try:
            async with asyncio.timeout(patience):
                await self._lock.acquire()
        except TimeoutError:
            raise NoAnswer from None
        finally:
            self._learners -= 1
        try:
            yield
        finally:
            self._lock.release()

    @asynccontextmanager
    async def background(self) -> AsyncIterator[None]:
        while True:
            await self._lock.acquire()
            if not self._learners:
                break
            # Back to the end of the line. Releasing wakes the next one there.
            self._lock.release()
            await asyncio.sleep(0)
        try:
            yield
        finally:
            self._lock.release()

    @asynccontextmanager
    async def reading(self) -> AsyncIterator[None]:
        """Background work that Azure also limits per minute. The pause holds up nobody else."""
        async with self._reading:
            await asyncio.sleep(max(0, self._next - time.monotonic()))
            async with self.background():
                self._next = time.monotonic() + self._pace
                yield


class Unusable(Exception):
    """A paid reply that must not become a result. Carries only a short code."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class Bill:
    cost: Decimal | None = None
    input_quantity: int | None = None
    output_quantity: int | None = None
    cached_input_quantity: int | None = None


FREE = Bill(Decimal(0))
UNKNOWN = Bill()


def _cost(
    price: Price, input_quantity: int, output_quantity: int, discount: Decimal = Decimal(0)
) -> Decimal:
    total = price.input_per_million * input_quantity + price.output_per_million * output_quantity
    total -= discount
    return (total / 1_000_000).quantize(Decimal("1e-8"), ROUND_UP)


def tiles(width: int, height: int) -> int:
    return -(-width // TILE) * -(-height // TILE)


def worst_case(price: Price, request: LlmRequest) -> Decimal:
    # A text token covers at least one byte, so bytes are never fewer than tokens.
    schema = json.dumps(request.schema, separators=(",", ":")) if request.schema else ""
    size = len((request.system + request.user + schema).encode()) + FRAMING_TOKENS
    for picture in request.pictures:
        seen = min(tiles(picture.width, picture.height), MAX_TILES)
        size += math.ceil(seen * TOKENS_PER_TILE)
    return _cost(price, size, request.max_output_tokens)


def actual(price: Price, reply: LlmReply) -> Decimal | None:
    if reply.input_tokens is None or reply.output_tokens is None:
        return None
    cached_price = price.cached_input_per_million
    if cached_price is None:
        cached_price = price.input_per_million
    # Written as a discount, so the total is rounded once.
    discount = (price.input_per_million - cached_price) * reply.cached_tokens
    return _cost(price, reply.input_tokens, reply.output_tokens, discount)


async def _write(action: Callable[[], Awaitable[None]]) -> None:
    """The provider was already paid, so try harder to keep what it returned."""
    for pause in WRITE_PAUSES:
        try:
            return await action()
        except LEDGER_LOST:
            await asyncio.sleep(pause)
    await action()


class Steps:
    """The provider calls of one run."""

    def __init__(
        self,
        ledger: Ledger,
        providers: Mapping[str, LlmProvider],
        speech: Mapping[str, SpeechProvider],
        transcribers: Mapping[str, Transcriber],
        readers: Mapping[str, Reader],
        claim: Claim,
        routes: Mapping[str, Route],
        turn: SpeechTurn,
        media: MediaStore,
    ) -> None:
        self._ledger = ledger
        self._providers = providers
        self._speech = speech
        self._transcribers: Mapping[str, Transcriber] = {**speech, **transcribers}
        self._readers: Mapping[str, Reader] = {**speech, **readers}
        self.prices: Mapping[str, Price] = {}
        self._claim = claim
        self.request_id = claim.request_id
        self._routes = routes
        self._turn = turn
        self._media = media
        # Step and number of the calls that run now, with their start. Some steps run side by side.
        self._open: dict[tuple[str, int], float] = {}
        self.last_target = ""
        # The last target whose filter refused the content, if any did.
        self.filtered_by = ""
        # A provider was taken, used up or gone. Another account may do better.
        self.refused = False

    async def llm[T](
        self,
        step: str,
        system: str,
        content: Content,
        parse: Callable[[str], T],
        schema: Mapping[str, Any] | None = None,
        example: str | None = None,
    ) -> T:
        """The instructions are ours alone. Everything from a user goes in the content.

        Give an example with a schema: the fake provider cannot make up a valid reply.
        """
        route = self._routes[step]
        request = LlmRequest(
            instructions(system, content),
            message(content),
            route.max_output_tokens,
            schema,
            route.effort,
            example,
            pictures(content),
        )

        def accept(reply: LlmReply) -> T:
            if reply.problem is not None:
                raise Unusable(reply.problem)
            # jsonb cannot hold NUL, and a result that cannot be stored cannot be replayed.
            if "\x00" in reply.text or "\\u0000" in reply.text:
                raise Unusable("NUL")
            return parse(reply.text)

        return await self._attempt(
            step,
            lambda price: worst_case(price, request),
            lambda price: self._providers[price.provider].complete(price.model, request),
            lambda price, reply: Bill(
                actual(price, reply), reply.input_tokens, reply.output_tokens, reply.cached_tokens
            ),
            accept,
        )

    async def audio(self, url: str) -> bytes:
        """The sound of a media file as PCM. A file that can never work ends the operation."""
        return await self._fetched(self._media.audio(url))

    async def picture(self, url: str, page: int) -> Picture:
        """A page of a document, or a photo, small enough for a model."""
        found = await self._fetched(self._media.document(url, "render", str(page)))
        return Picture(b64decode(found["jpeg"]), found["width"], found["height"])

    async def _fetched[T](self, media: Awaitable[T]) -> T:
        try:
            return await media
        except ProviderUnavailable as error:
            log.warning("%s media: %s", self.request_id, error.code)
            raise NoAnswer from None

    async def store(self, url: str, content: bytes, content_type: str) -> None:
        """Keeps what was paid for in our own storage, as the ledger holds no files."""
        await self._fetched(self._media.store(url, content, content_type))

    async def transcribe(
        self,
        step: str,
        pcm: bytes,
        example: Callable[[], tuple[Segment, ...]] | None = None,
        *,
        patience: float | None = None,
        providers: Collection[str] | None = None,
    ) -> tuple[Segment, ...]:
        """With patience a learner waits for it. Without it is background work."""
        check_audio(pcm)
        seconds = audio_seconds(pcm)

        def accept(segments: tuple[Segment, ...]) -> tuple[Segment, ...]:
            if any("\x00" in segment.text for segment in segments):
                raise Unusable("NUL")
            return segments

        return await self._attempt(
            step,
            lambda price: _cost(price, seconds, 0),
            lambda price: self._transcribers[price.provider].transcribe(pcm, example),
            lambda price, _: Bill(_cost(price, seconds, 0), seconds),
            accept,
            turn=(
                self._turn.background if patience is None else lambda: self._turn.learner(patience)
            ),
            only=providers,
        )

    async def assess[T](
        self,
        step: str,
        pcm: bytes,
        text: str,
        parse: Callable[[Assessment | None], T],
        example: Callable[[], Assessment],
        patience: float,
        providers: Collection[str],
    ) -> T:
        """Asks only these providers, and waits at most patience seconds for the turn of one."""
        check_audio(pcm)
        seconds = audio_seconds(pcm)
        return await self._attempt(
            step,
            lambda price: _cost(price, seconds, 0),
            lambda price: self._speech[price.provider].assess(pcm, text, example),
            lambda price, _: Bill(_cost(price, seconds, 0), seconds),
            parse,
            turn=lambda: self._turn.learner(patience),
            only=providers,
        )

    async def listen(
        self,
        step: str,
        audio: AsyncIterator[bytes],
        heard: Callable[[str], None],
        *,
        seconds: int,
        patience: float,
        finish: float,
    ) -> tuple[Segment, ...]:
        """Recognizes an answer while it is spoken. At most so many seconds of it may come, and
        what is still missing at the end may take the seconds of finish.

        The step needs exactly one target: the audio comes only once.
        """
        sent = 0

        async def follow(price: Price) -> tuple[Segment, ...]:
            nonlocal sent
            async with self._speech[price.provider].listen(heard) as listening:
                async for piece in audio:
                    sent += len(piece)
                    listening.write(piece)
                async with asyncio.timeout(finish):
                    return await listening.finish()

        def bill(price: Price, _: object) -> Bill:
            started = -(-sent // PCM_BYTES_PER_SECOND)
            return Bill(_cost(price, started, 0), started)

        return await self._attempt(
            step,
            lambda price: _cost(price, seconds, 0),
            follow,
            bill,
            lambda said: said,
            turn=lambda: self._turn.learner(patience),
        )

    async def voice(self, step: str, speech: SpeechText, *, patience: float) -> Voiced:
        """Like synthesize, for a learner who waits to hear it."""
        check_speech(speech)
        characters = billable_characters(speech.text)
        return await self._attempt(
            step,
            lambda price: _cost(price, characters, 0),
            lambda price: self._speech[price.provider].voice(speech),
            lambda price, _: Bill(_cost(price, characters, 0), characters),
            lambda voiced: voiced,
            turn=lambda: self._turn.learner(patience),
        )

    async def synthesize(self, step: str, speech: SpeechText) -> bytes:
        """The audio cannot be part of a stored result: keep it elsewhere to replay it."""
        check_speech(speech)
        characters = billable_characters(speech.text)
        return await self._attempt(
            step,
            lambda price: _cost(price, characters, 0),
            lambda price: self._readers[price.provider].synthesize(speech),
            lambda price, _: Bill(_cost(price, characters, 0), characters),
            lambda audio: audio,
            turn=self._turn.reading,
        )

    async def _attempt[R, T](
        self,
        step: str,
        ceiling: Callable[[Price], Decimal],
        call: Callable[[Price], Awaitable[R]],
        bill: Callable[[Price, R], Bill],
        accept: Callable[[R], T],
        *,
        turn: Callable[[], AbstractAsyncContextManager[None]] = nullcontext,
        only: Collection[str] | None = None,
    ) -> T:
        """Record, call and price each target in turn until one gives an acceptable reply.

        turn is waited for before the call is recorded, and only by who has to share.
        """
        for target, seconds in self._routes[step].targets.items():
            price = self.prices[target]
            if only is not None and price.provider not in only:
                continue
            shared = price.provider == FREE_SPEECH
            try:
                async with turn() if shared else nullcontext():
                    done = await self._try(
                        step, target, price, seconds, ceiling, call, bill, accept
                    )
            except NoAnswer:  # The turn did not come.
                self.refused = True
                continue
            if done is not None:
                return done[0]
        raise NoAnswer

    async def _try[R, T](
        self,
        step: str,
        target: str,
        price: Price,
        seconds: float,
        ceiling: Callable[[Price], Decimal],
        call: Callable[[Price], Awaitable[R]],
        bill: Callable[[Price, R], Bill],
        accept: Callable[[R], T],
    ) -> tuple[T] | None:
        """One target. None means that the next one should try."""
        number = await self._ledger.start_attempt(self._claim, step, price, ceiling(price))
        call_id = (step, number)
        self._open[call_id] = time.monotonic()
        try:
            async with asyncio.timeout(seconds):
                reply = await call(price)
        except ProviderRejected as error:
            # Azure charges for a prompt its content filter refuses, without saying how much.
            await self._close(call_id, "UNKNOWN", target, error_code=error.code)
            if error.code == CONTENT_FILTER:
                self.filtered_by = target
            raise
        except ProviderUnavailable as error:
            await self._close(call_id, "FAILED", target, FREE, error_code=error.code)
            self.refused = True
            return None
        except TimeoutError:
            await self._close(call_id, "UNKNOWN", target, error_code="TIMEOUT")
            return None
        except ProviderUnclear as error:
            await self._close(call_id, "UNKNOWN", target, error_code=error.code)
            return None
        except Exception as error:
            await self._close(call_id, "UNKNOWN", target, error_code=type(error).__name__)
            return None

        charged = bill(price, reply)
        try:
            output = accept(reply)
        except Exception as error:  # Whatever accept trips over, this output is unusable.
            code = error.code if isinstance(error, Unusable) else None
            await self._close(call_id, "INVALID_OUTPUT", target, charged, error_code=code)
            if code == CONTENT_FILTER:
                self.filtered_by = target
            return None
        await self._close(call_id, "SUCCEEDED", target, charged)
        self.last_target = target
        return (output,)

    async def abandon(self) -> None:
        """Write off the calls that a deadline interrupted."""
        for call_id in list(self._open):
            await self._close(call_id, "UNKNOWN", "", error_code="DEADLINE")

    async def _close(
        self,
        call_id: tuple[str, int],
        status: str,
        target: str,
        bill: Bill = UNKNOWN,
        *,
        error_code: str | None = None,
    ) -> None:
        step, number = call_id
        log.info(
            "%s %s #%d %s: %s %s %.1fs",
            self._claim.request_id,
            step,
            number,
            target,
            status,
            error_code or "",
            time.monotonic() - self._open[call_id],
        )
        await _write(
            lambda: self._ledger.finish_attempt(
                self._claim,
                step,
                number,
                status,
                cost=bill.cost,
                input_quantity=bill.input_quantity,
                output_quantity=bill.output_quantity,
                cached_input_quantity=bill.cached_input_quantity,
                error_code=error_code,
            )
        )
        del self._open[call_id]


class OperationRunner:
    def __init__(
        self,
        ledger: Ledger,
        providers: Mapping[str, LlmProvider],
        speech: Mapping[str, SpeechProvider] | None = None,
        media: MediaStore | None = None,
        speech_pace: float = 0,
        transcribers: Mapping[str, Transcriber] | None = None,
        readers: Mapping[str, Reader] | None = None,
    ) -> None:
        self._ledger = ledger
        self._providers = providers
        self._speech = speech or {}
        self._transcribers = transcribers or {}
        self._readers = readers or {}
        self._media = media or MediaStore(None)
        self._turn = SpeechTurn(speech_pace)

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

        steps = Steps(
            self._ledger,
            self._providers,
            self._speech,
            self._transcribers,
            self._readers,
            claim,
            use_case.routes,
            self._turn,
            self._media,
        )
        try:
            async with asyncio.timeout(use_case.deadline):
                # Read every time: a price can take effect while the service runs.
                steps.prices = await self._ledger.prices(use_case.targets())
                output = await use_case.run(steps, payload)
            provider, model = steps.last_target.split(":", 1)
            answer = {
                "provider": provider,
                "model": model,
                "result": output.model_dump(mode="json", by_alias=True),
            }
            await _write(lambda: self._ledger.finish(claim, "SUCCEEDED", result=answer))
            return answer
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
