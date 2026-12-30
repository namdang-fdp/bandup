import asyncio
import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Any, Never
from unittest.mock import Mock
from uuid import UUID, uuid4

import pytest
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import DataError, OperationalError
from sqlalchemy.ext.asyncio import AsyncEngine

from bandup_ai.api import ApiError
from bandup_ai.content import DATA_RULE, Picture, Untrusted
from bandup_ai.ledger import Claim, Ledger
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase, actual, worst_case
from bandup_ai.providers import (
    Effort,
    FakeLlm,
    FakeSpeech,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    SpeechText,
)
from bandup_ai.routes import STT, STT_S0, ApiModel

USER = uuid4()
TARGETS = ("fake:primary", "fake:fallback")


class Essay(BaseModel):
    text: str


class Mark(BaseModel):
    score_total: int


def parse(reply: str) -> Mark:
    return Mark(score_total=int(json.loads(reply)))


async def grade(steps: Steps, essay: Essay) -> Mark:
    return await steps.llm("grade", "", {"essay": Untrusted(essay.text)}, parse)


def use_case(attempt_timeout: float = 5, deadline: float = 10) -> UseCase[Essay, Mark]:
    return UseCase(
        "grading", deadline, {"grade": Route(dict.fromkeys(TARGETS, attempt_timeout), 10)}, grade
    )


GOOD = LlmReply("7", 100, 20)
# 500 tokens of framing, the shared rule and the essay's bytes in at 1, 10 tokens out at 2.
MOST = Decimal(500 + len(DATA_RULE) + len('{"essay": "SECRET ESSAY"}') + 20) / 1_000_000
BAD = LlmReply("no idea", 100, 20)


async def build(ledger: Ledger, script: dict[str, list[Any]]) -> tuple[OperationRunner, FakeLlm]:
    fake = FakeLlm(script)
    return OperationRunner(ledger, {"fake": fake}), fake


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
    assert worst_case(price, LlmRequest("", "tiếng Việt", 10)) == Decimal("0.000534")


async def test_worst_case_counts_the_schema(ledger: Ledger) -> None:
    price = (await ledger.prices(["fake:primary"]))["fake:primary"]
    # {"type":"object"} is 17 bytes.
    request = LlmRequest("", "x", 10, {"type": "object"})
    assert worst_case(price, request) == Decimal("0.000538")


async def test_worst_case_counts_pictures(ledger: Ledger) -> None:
    price = (await ledger.prices(["fake:primary"]))["fake:primary"]
    # 2 x 1 tiles of 1.2 tokens are 3. Larger pictures are shrunk to 2,500 tiles: 3,000.
    small, huge = Picture(b"x", 33, 32), Picture(b"x", 9000, 9000)
    assert worst_case(price, LlmRequest("", "x", 10, pictures=(small,))) == Decimal("0.000524")
    # Rounded for each picture: 3 + 3, not 5.
    assert worst_case(price, LlmRequest("", "x", 10, pictures=(small, small))) == Decimal(
        "0.000527"
    )
    assert worst_case(price, LlmRequest("", "x", 10, pictures=(huge, huge))) == Decimal("0.006521")


async def test_cached_tokens_cost_less(ledger: Ledger) -> None:
    reply = LlmReply("7", 1000, 100, cached_tokens=800)
    prices = await ledger.prices(["foundry:gpt-5.4-mini", "fake:primary"])
    assert actual(prices["foundry:gpt-5.4-mini"], reply) == Decimal("0.00066")
    # No cached price: cached input costs the same.
    assert actual(prices["fake:primary"], reply) == Decimal("0.0012")


async def test_cached_tokens_are_recorded(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [LlmReply("7", 1000, 100, cached_tokens=800)]})
    await run(runner, uuid4())
    async with engine.connect() as db:
        assert await db.scalar(text("SELECT cached_input_quantity FROM ai_cost.attempt")) == 800


async def test_a_problem_is_never_a_result(ledger: Ledger, engine: AsyncEngine) -> None:
    cut = LlmReply("7", 100, 20, problem="TRUNCATED")
    runner, _ = await build(ledger, {"primary": [cut], "fallback": [GOOD]})
    assert (await run(runner, uuid4()))["model"] == "fallback"
    assert (await rows(engine))[0] == ("INVALID_OUTPUT", Decimal("0.00014"))
    async with engine.connect() as db:
        code = await db.scalar(text("SELECT error_code FROM ai_cost.attempt ORDER BY started_at"))
    assert code == "TRUNCATED"


async def test_rejection_is_charged_at_the_ceiling(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [ProviderRejected("CONTENT_FILTER")]})
    await failure(runner, uuid4())
    assert await rows(engine) == [("UNKNOWN", None)]
    assert await status(engine) == "FAILED"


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
    assert {row.model: row.unconfirmed_cost for row in totals}["primary"] == MOST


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
    # The ledger is read and written first, inside the same deadline.
    got = await failure(runner, uuid4(), use_case(deadline=2))
    assert got[:2] == (503, "AI_UNAVAILABLE")
    assert fake.calls == ["primary"]
    assert await rows(engine) == [("UNKNOWN", None)]
    assert await status(engine) == "RETRYABLE"


async def test_the_deadline_closes_every_call_that_runs_side_by_side(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    async def twice(steps: Steps, essay: Essay) -> Mark:
        asked = (steps.llm("grade", "", {"essay": Untrusted(essay.text)}, parse) for _ in range(2))
        return (await asyncio.gather(*asked))[0]

    runner, fake = await build(ledger, {"primary": [30.0, 30.0]})
    case = UseCase("grading", 2, {"grade": Route({"fake:primary": 5}, 10)}, twice)
    assert (await failure(runner, uuid4(), case))[0] == 503
    assert fake.calls == ["primary"] * 2
    assert await rows(engine) == [("UNKNOWN", None)] * 2


async def test_only_the_keys_that_are_allowed_hear_a_learner(ledger: Ledger) -> None:
    async def hear(steps: Steps, essay: Essay) -> Mark:
        heard = await steps.transcribe("hear", b"\0\0", tuple, providers={essay.text})
        return Mark(score_total=len(heard))

    free, paid = FakeSpeech({"stt": [()]}), FakeSpeech({"stt": [()]})
    runner = OperationRunner(ledger, {}, {"azure-speech": free, "azure-speech-s0": paid})
    case = UseCase("hearing", 10, {"hear": Route({STT: 5, STT_S0: 5})}, hear)
    answer = await runner.run(case, uuid4(), USER, Essay(text="azure-speech-s0"))
    assert answer["provider"] == "azure-speech-s0"
    with pytest.raises(ApiError):
        await runner.run(case, uuid4(), USER, Essay(text="nobody"))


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
    assert total.cost == MOST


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
    with pytest.raises(ApiError) as error:
        await run(runner, uuid4())
    assert "SECRET ESSAY" not in f"{error.value.message} {error.value.details}"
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


async def test_a_scheduled_price_applies_without_a_restart(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    runner, _ = await build(ledger, {"primary": [GOOD, GOOD]})
    await run(runner, uuid4())
    async with engine.begin() as db:
        await db.execute(
            text(
                "INSERT INTO ai_cost.price VALUES"
                " (:id, 'fake', 'primary', 'TOKEN', 100, 200, 'USD', now())"
            ),
            {"id": uuid4()},
        )
    try:
        await run(runner, uuid4())
        assert [cost for _, cost in await rows(engine)] == [Decimal("0.00014"), Decimal("0.014")]
    finally:
        async with engine.begin() as db:
            await db.execute(text("TRUNCATE ai_cost.operation, ai_cost.attempt"))
            await db.execute(text("DELETE FROM ai_cost.price WHERE output_per_million = 200"))


async def test_each_target_has_its_own_timeout(ledger: Ledger, engine: AsyncEngine) -> None:
    runner, _ = await build(ledger, {"primary": [1.0, GOOD], "fallback": [0.2, GOOD]})
    route = Route({"fake:primary": 0.05, "fake:fallback": 5}, 10)
    answer = await run(runner, uuid4(), UseCase("grading", 10, {"grade": route}, grade))
    assert answer["model"] == "fallback"
    async with engine.connect() as db:
        found = await db.execute(
            text("SELECT status, error_code FROM ai_cost.attempt ORDER BY started_at")
        )
        assert [tuple(row) for row in found] == [("UNKNOWN", "TIMEOUT"), ("SUCCEEDED", None)]


@pytest.mark.parametrize("effort", ["low", None])
async def test_effort_reaches_the_provider(ledger: Ledger, effort: Effort | None) -> None:
    seen = []

    class Recorder:
        async def complete(self, model: str, request: LlmRequest) -> LlmReply:
            seen.append(request.effort)
            return GOOD

    route = Route({"fake:primary": 5}, 10, effort)
    runner = OperationRunner(ledger, {"fake": Recorder()})
    await run(runner, uuid4(), UseCase("grading", 10, {"grade": route}, grade))
    assert seen == [effort]


class Ratio(ApiModel):
    value: float


async def test_a_number_postgres_cannot_store_is_invalid(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    async def measure(steps: Steps, essay: Essay) -> Ratio:
        return await steps.llm("grade", "", {}, lambda reply: Ratio(value=float(reply)))

    runner, _ = await build(ledger, {"primary": [LlmReply("nan", 1, 1)], "fallback": [GOOD]})
    case = UseCase("ratio", 5, {"grade": Route(dict.fromkeys(TARGETS, 5), 10)}, measure)
    answer = await runner.run(case, uuid4(), USER, Essay(text="x"))
    assert answer["result"] == {"value": 7.0}
    assert (await rows(engine))[0][0] == "INVALID_OUTPUT"


async def test_output_of_the_wrong_shape_falls_back(ledger: Ledger, engine: AsyncEngine) -> None:
    async def pick(steps: Steps, essay: Essay) -> Mark:
        return await steps.llm(
            "grade", "", {}, lambda reply: Mark(score_total=json.loads(reply)["score"])
        )

    runner, _ = await build(
        ledger, {"primary": [LlmReply("{}", 1, 1)], "fallback": [LlmReply('{"score": 7}', 1, 1)]}
    )
    case = UseCase("pick", 5, {"grade": Route(dict.fromkeys(TARGETS, 5), 10)}, pick)
    assert (await runner.run(case, uuid4(), USER, Essay(text="x")))["model"] == "fallback"
    assert (await rows(engine))[0][0] == "INVALID_OUTPUT"


class CannotStore(Ledger):
    """Like a result jsonb rejects: finishing as SUCCEEDED always fails, for a permanent reason."""

    async def finish(self, claim: Claim, status: str, **values: Any) -> None:
        if status == "SUCCEEDED":
            raise DataError("UPDATE", {}, Exception("invalid input syntax for type json"))
        await super().finish(claim, status, **values)


async def test_an_unstorable_result_releases_the_operation(engine: AsyncEngine) -> None:
    runner, _ = await build(CannotStore(engine), {"primary": [GOOD]})
    with pytest.raises(DataError):
        await run(runner, uuid4())
    assert await status(engine) == "RETRYABLE"


class FlakyFinish(Ledger):
    failures = 2

    async def finish(self, claim: Claim, status: str, **values: Any) -> None:
        if self.failures:
            self.failures -= 1
            down()
        await super().finish(claim, status, **values)


async def test_a_paid_result_survives_a_short_ledger_failure(engine: AsyncEngine) -> None:
    runner, _ = await build(FlakyFinish(engine), {"primary": [GOOD]})
    assert (await run(runner, uuid4()))["result"] == {"score_total": 7}


async def test_the_lease_outlives_the_deadline(ledger: Ledger, engine: AsyncEngine) -> None:
    async def look(steps: Steps, essay: Essay) -> Mark:
        async with engine.connect() as db:
            left = await db.scalar(
                text("SELECT extract(epoch FROM lease_until - now()) FROM ai_cost.operation")
            )
        assert left is not None
        assert left > 7 + 25
        return await steps.llm("grade", "", {}, parse)

    runner, _ = await build(ledger, {"primary": [GOOD]})
    await run(
        runner, uuid4(), UseCase("look", 7, {"grade": Route(dict.fromkeys(TARGETS, 5), 10)}, look)
    )


async def transcribe(
    ledger: Ledger, pcm: bytes, script: list[Any], timeout: float = 5
) -> tuple[dict[str, Any], FakeSpeech]:
    async def listen(steps: Steps, essay: Essay) -> Essay:
        segments = await steps.transcribe("listen", pcm)
        return Essay(text=" ".join(segment.text for segment in segments))

    speech = FakeSpeech({"stt": script})
    runner = OperationRunner(ledger, {}, {"fake": speech})
    case = UseCase("listen", 5, {"listen": Route({"fake:stt": timeout})}, listen)
    return await runner.run(case, uuid4(), USER, Essay(text="audio-hash")), speech


async def synthesize(ledger: Ledger, speech: SpeechText) -> dict[str, Any]:
    async def speak(steps: Steps, essay: Essay) -> Mark:
        return Mark(score_total=len(await steps.synthesize("speak", speech)))

    runner = OperationRunner(ledger, {}, {"fake": FakeSpeech()})
    case = UseCase("speak", 5, {"speak": Route({"fake:tts": 5})}, speak)
    return await runner.run(case, uuid4(), USER, Essay(text="x"))


async def charges(engine: AsyncEngine) -> list[Any]:
    async with engine.connect() as db:
        found = await db.execute(
            text("SELECT status, input_quantity, cost, max_cost FROM ai_cost.attempt")
        )
        return [tuple(row) for row in found]


async def test_transcription_is_priced_by_started_second(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    answer, _ = await transcribe(ledger, bytes(32_002), [])
    assert answer == {"provider": "fake", "model": "stt", "result": {"text": "hello"}}
    price = Decimal("0.0002")
    assert await charges(engine) == [("SUCCEEDED", 2, price, price)]


async def test_silence_is_a_charged_result(ledger: Ledger, engine: AsyncEngine) -> None:
    answer, _ = await transcribe(ledger, bytes(32_000), [()])
    assert answer["result"] == {"text": ""}
    assert await charges(engine) == [("SUCCEEDED", 1, Decimal("0.0001"), Decimal("0.0001"))]


async def test_text_postgres_cannot_store_is_invalid(ledger: Ledger, engine: AsyncEngine) -> None:
    with pytest.raises(ApiError):
        await transcribe(ledger, bytes(32_000), [(Segment("a\x00", 0, 1, None, None, ()),)])
    assert (await charges(engine))[0][0] == "INVALID_OUTPUT"


async def test_speech_timeout_keeps_the_ceiling(ledger: Ledger, engine: AsyncEngine) -> None:
    with pytest.raises(ApiError) as error:
        await transcribe(ledger, bytes(64_000), [30.0], timeout=0.05)
    assert error.value.status == 503
    assert await charges(engine) == [("UNKNOWN", None, None, Decimal("0.0002"))]


async def test_speech_is_priced_by_character(ledger: Ledger, engine: AsyncEngine) -> None:
    # Sent as "a &amp; b".
    answer = await synthesize(ledger, SpeechText("a & b", "en-US-JennyNeural", "pcm"))
    assert answer["result"] == {"score_total": 32_000}
    price = Decimal("0.00009")
    assert await charges(engine) == [("SUCCEEDED", 9, price, price)]


@pytest.mark.parametrize("size", [0, 32_001, 600 * 32_000 + 2])
async def test_bad_audio_costs_nothing(ledger: Ledger, engine: AsyncEngine, size: int) -> None:
    with pytest.raises(ValueError, match="audio"):
        await transcribe(ledger, bytes(size), [])
    assert await charges(engine) == []


@pytest.mark.parametrize(
    "speech",
    [
        SpeechText(" ", "en-US-JennyNeural"),
        SpeechText("a" * 5001, "en-US-JennyNeural"),
        SpeechText("a\x00", "en-US-JennyNeural"),
        SpeechText("a", "en-US-Ava:DragonHDLatestNeural"),
    ],
)
async def test_bad_text_costs_nothing(
    ledger: Ledger, engine: AsyncEngine, speech: SpeechText
) -> None:
    with pytest.raises(ValueError, match=r"text|voice"):
        await synthesize(ledger, speech)
    assert await charges(engine) == []


async def pieces(*sizes: int) -> AsyncIterator[bytes]:
    for size in sizes:
        yield bytes(size)


async def live(
    ledger: Ledger, script: list[Any], audio: AsyncIterator[bytes], finish: float = 5
) -> dict[str, Any]:
    async def listen(steps: Steps, _: Essay) -> Essay:
        segments = await steps.listen(
            "listen", audio, lambda _: None, seconds=10, patience=1, finish=finish
        )
        return Essay(text=" ".join(segment.text for segment in segments))

    runner = OperationRunner(ledger, {}, {"fake": FakeSpeech({"listen": script})})
    case = UseCase("live", 10, {"listen": Route({"fake:stt": 9})}, listen)
    return await runner.run(case, uuid4(), USER, Essay(text="turn"))


async def test_live_listening_is_priced_by_what_was_sent(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    said = (Segment("hello", 0, 1, None, None, ()),)
    answer = await live(ledger, [said], pieces(32_000, 32_000, 2))
    assert answer["result"] == {"text": "hello"}
    # Three started seconds. Before the answer nobody knows more than its longest length.
    assert await charges(engine) == [("SUCCEEDED", 3, Decimal("0.0003"), Decimal("0.001"))]


async def test_live_listening_that_hangs_keeps_the_ceiling(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    with pytest.raises(ApiError):
        await live(ledger, [30.0], pieces(32_000), finish=0.05)
    assert await charges(engine) == [("UNKNOWN", None, None, Decimal("0.001"))]


async def test_a_face_speaks_for_the_price_of_the_text(ledger: Ledger, engine: AsyncEngine) -> None:
    async def speak(steps: Steps, _: Essay) -> Mark:
        voiced = await steps.voice("speak", SpeechText("a & b", "en-US-JennyNeural"), patience=1)
        assert [word.text for word in voiced.words] == ["a", "b"]
        return Mark(score_total=len(voiced.visemes))

    runner = OperationRunner(ledger, {}, {"fake": FakeSpeech()})
    case = UseCase("speak", 5, {"speak": Route({"fake:tts": 5})}, speak)
    answer = await runner.run(case, uuid4(), USER, Essay(text="x"))
    assert answer["result"] == {"score_total": 2}
    price = Decimal("0.00009")
    assert await charges(engine) == [("SUCCEEDED", 9, price, price)]


@pytest.mark.parametrize(
    ("target", "waits"), [("azure-speech:stt", True), ("aws:transcribe", False)]
)
async def test_only_the_free_key_takes_one_call_at_a_time(
    ledger: Ledger, engine: AsyncEngine, target: str, waits: bool
) -> None:
    async def listen(steps: Steps, essay: Essay) -> Essay:
        await steps.transcribe("listen", bytes(32_000))
        return essay

    async def assess(steps: Steps, essay: Essay) -> Essay:
        await steps.assess(
            "assess",
            bytes(32_000),
            "Hi",
            lambda _: None,
            Mock(),
            patience=0.1,
            providers=["azure-speech"],
        )
        return essay

    speech = FakeSpeech({"stt": [1.0]})
    runner = OperationRunner(
        ledger, {}, {"azure-speech": speech}, transcribers={"aws": speech, "groq": speech}
    )
    slow = UseCase("listen", 5, {"listen": Route({target: 5})}, listen)
    quick = UseCase("assess", 5, {"assess": Route({"azure-speech:pronunciation": 5})}, assess)
    listening = asyncio.create_task(runner.run(slow, uuid4(), USER, Essay(text="a")))
    while not await charges(engine):
        await asyncio.sleep(0.01)
    if waits:
        with pytest.raises(ApiError):
            await runner.run(quick, uuid4(), USER, Essay(text="b"))
    else:
        await runner.run(quick, uuid4(), USER, Essay(text="b"))
    assert not listening.done()
    await listening
    # Giving up in the queue is not a call.
    assert len(await charges(engine)) == (1 if waits else 2)
