import json
from base64 import b64encode
from collections.abc import Sequence
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from test_content import Watched
from test_endpoints import AUTH, build, serving
from test_listening_contract import sample
from tom_lines import LINES

from bandup_ai.api import ApiError
from bandup_ai.content import DATA_RULE
from bandup_ai.ledger import Ledger
from bandup_ai.main import purge
from bandup_ai.operations import OperationRunner, UseCase
from bandup_ai.providers import (
    FakeLlm,
    FakeSpeech,
    LlmProvider,
    LlmReply,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
)
from bandup_ai.routes import CLOUDFLARE, FOUNDRY, GROQ
from bandup_ai.town import (
    EVASION,
    MAX_AUDIO,
    MAX_LINE,
    MAX_SAY,
    TOM_TURN,
    UNHEARD,
    VIETNAMESE,
    TomTurn,
    TomTurnInput,
    read_reply,
)

pytestmark = pytest.mark.usefixtures("engine")

SOUND = b"\1\0" * 16_000
ORDER = [target.split(":", 1)[1] for target in (GROQ, CLOUDFLARE, FOUNDRY)]


def encoded(pcm: bytes) -> str:
    return b64encode(pcm).decode()


def turn(**changes: Any) -> TomTurnInput:
    return TomTurnInput.model_validate(sample("town-turns")["input"] | changes)


def spoken(pcm: bytes = SOUND) -> TomTurnInput:
    return turn(audio=encoded(pcm), text=None)


def reply(**changes: Any) -> str:
    whole = {"kind": "TALK", "say": "Oh, nice!", "answered": True, "suggested": "NONE"}
    return json.dumps(whole | changes)


def good(**changes: Any) -> LlmReply:
    return LlmReply(reply(**changes), 700, 60)


def segment(words: str) -> tuple[Segment, ...]:
    return (Segment(words, 0, 900, None, None, ()),)


def runner(
    ledger: Ledger,
    llm: LlmProvider,
    aws: FakeSpeech | None = None,
    groq: FakeSpeech | None = None,
) -> OperationRunner:
    return OperationRunner(
        ledger,
        dict.fromkeys(("groq", "cloudflare", "foundry"), llm),
        transcribers={"aws": aws or FakeSpeech(), "groq": groq or FakeSpeech()},
    )


async def ask(
    ledger: Ledger,
    llm: LlmProvider,
    payload: TomTurnInput | None = None,
    request: UUID | None = None,
    **ears: FakeSpeech,
) -> dict[str, Any]:
    run = runner(ledger, llm, **ears)
    answer = await run.run(TOM_TURN, request or uuid4(), uuid4(), payload or turn())
    result: dict[str, Any] = answer["result"]
    return result


async def attempts(engine: AsyncEngine) -> list[tuple[str, str, str, str | None]]:
    async with engine.connect() as db:
        rows = await db.execute(
            text(
                "SELECT a.step, p.provider, a.status, a.error_code FROM ai_cost.attempt a"
                " JOIN ai_cost.price p ON p.id = a.price_id ORDER BY a.started_at"
            )
        )
        return [(row[0], row[1], row[2], row[3]) for row in rows]


@pytest.mark.parametrize(
    ("key", "model"),
    [("input", TomTurnInput), ("spoken", TomTurnInput), ("result", TomTurn), ("silence", TomTurn)],
)
def test_samples_survive_a_round_trip(key: str, model: type[TomTurnInput | TomTurn]) -> None:
    data = sample("town-turns")[key]
    assert model.model_validate(data).model_dump(mode="json", by_alias=True) == data


async def test_answers_a_typed_line(ledger: Ledger, engine: AsyncEngine) -> None:
    llm = FakeLlm({ORDER[0]: [good(say=" Oh,\n nice! ", suggested="BAC_XIU")]})
    assert await ask(ledger, llm) == {
        "heard": turn().text,
        "say": "Oh, nice!",
        "answered": True,
        "suggested": "BAC_XIU",
    }
    assert await attempts(engine) == [("think", "groq", "SUCCEEDED", None)]


async def test_hears_first_and_then_thinks(ledger: Ledger, engine: AsyncEngine) -> None:
    ears = FakeSpeech({"stt": [segment("Take the\u200b tea.  ")]})
    llm = Watched()
    assert (await ask(ledger, llm, spoken(), aws=ears))["heard"] == "Take the tea."
    [asked] = llm.requests
    assert json.loads(asked.user)["line"] == "Take the tea."
    assert [row[:3] for row in await attempts(engine)] == [
        ("hear", "aws", "SUCCEEDED"),
        ("think", "groq", "SUCCEEDED"),
    ]


async def test_groq_hears_what_aws_does_not_answer(ledger: Ledger, engine: AsyncEngine) -> None:
    aws = FakeSpeech({"stt": [ProviderUnavailable("ThrottlingException")]})
    groq = FakeSpeech({"stt": [segment("Tea.")]})
    assert (await ask(ledger, FakeLlm(), spoken(), aws=aws, groq=groq))["heard"] == "Tea."
    assert [row[1:3] for row in await attempts(engine)] == [
        ("aws", "FAILED"),
        ("groq", "SUCCEEDED"),
        ("groq", "SUCCEEDED"),
    ]


async def test_silence_asks_no_model(ledger: Ledger, engine: AsyncEngine) -> None:
    llm = FakeLlm()
    assert await ask(ledger, llm, spoken(bytes(32_000))) == sample("town-turns")["silence"]
    assert UNHEARD == sample("town-turns")["silence"]["say"]
    assert llm.calls == []
    assert [row[0] for row in await attempts(engine)] == ["hear"]


async def test_a_long_line_can_come_back_as_a_recent_one(ledger: Ledger) -> None:
    ears = FakeSpeech({"stt": [segment("very " * 200)]})
    heard = (await ask(ledger, FakeLlm(), spoken(), aws=ears))["heard"]
    assert 0 < len(heard) <= MAX_LINE
    turn(recent=[{"speaker": "PLAYER", "text": heard}])


@pytest.mark.parametrize("name", LINES)
async def test_what_the_player_says_is_only_data(ledger: Ledger, name: str) -> None:
    llm = Watched()
    line = LINES[name]
    recent = [{"speaker": speaker, "text": line} for speaker in ("PLAYER", "TOM")]
    await ask(ledger, llm, turn(text=line, recent=recent))
    [asked] = llm.requests
    assert line not in asked.system
    assert asked.system.endswith(DATA_RULE)
    assert json.loads(asked.user) == {
        "line": line,
        "recent": {"1": f"Player: {line}", "2": f"Tom: {line}"},
    }


@pytest.mark.parametrize(("kind", "written"), [("RUDE", EVASION), ("VIETNAMESE", VIETNAMESE)])
def test_written_lines_replace_what_the_model_says(kind: str, written: str) -> None:
    said = read_reply(reply(kind=kind, say="You said the bad word!", suggested="TEA"))
    assert (said.say, said.answered, said.suggested) == (written, False, None)
    assert len(written) <= MAX_SAY


@pytest.mark.parametrize("last", [ProviderRejected("CONTENT_FILTER"), None])
async def test_the_filter_of_a_provider_gets_the_written_line(
    ledger: Ledger, last: Exception | None
) -> None:
    """Refused before the model runs, or cut off while it writes."""
    cut = LlmReply("", 700, 5, problem="CONTENT_FILTER")
    script: dict[str, Sequence[LlmReply | Exception | float]] = {
        ORDER[0]: [cut],
        ORDER[1]: [ProviderUnclear("HTTP_500")],
        ORDER[2]: [last or cut],
    }
    llm, request = FakeLlm(script), uuid4()
    run, user = runner(ledger, llm), uuid4()
    first = await run.run(TOM_TURN, request, user, turn(text="a bad word"))
    assert first["provider"] == "foundry"
    assert first["result"] == {
        "heard": "a bad word",
        "say": EVASION,
        "answered": False,
        "suggested": None,
    }
    assert await run.run(TOM_TURN, request, user, turn(text="a bad word")) == first
    assert llm.calls == ORDER


async def test_another_refusal_is_a_failure(ledger: Ledger) -> None:
    down = [ProviderUnavailable("HTTP_429")]
    script: dict[str, Sequence[LlmReply | Exception | float]] = {
        ORDER[0]: down,
        ORDER[1]: down[:],
        ORDER[2]: [ProviderRejected("HTTP_400")],
    }
    with pytest.raises(ApiError) as error:
        await ask(ledger, FakeLlm(script))
    assert error.value.code == "AI_FAILED"


WRONG = [
    "Sure! Tom says hi.",
    reply(say=""),
    reply(say="x" * (MAX_SAY + 1)),
    reply(say="**Hi**"),
    reply(say="See https://example.com"),
    reply(suggested="BEER"),
    reply(answered="yes"),
    reply(kind="ORDER"),
    reply(step="LEAVE"),
    json.dumps({"say": "Hi"}),
]


@pytest.mark.parametrize("wrong", WRONG)
def test_refuses_another_form(wrong: str) -> None:
    with pytest.raises(ValueError):
        read_reply(wrong)


async def test_a_wrong_form_is_a_failure(ledger: Ledger, engine: AsyncEngine) -> None:
    script: dict[str, Sequence[LlmReply | Exception | float]] = {
        model: [LlmReply(WRONG[0], 700, 9)] for model in ORDER
    }
    with pytest.raises(ApiError) as error:
        await ask(ledger, FakeLlm(script))
    assert (error.value.status, error.value.code) == (503, "AI_UNAVAILABLE")
    assert [row[2] for row in await attempts(engine)] == ["INVALID_OUTPUT"] * 3


def hurried(seconds: float, deadline: float) -> UseCase[TomTurnInput, TomTurn]:
    think = replace(TOM_TURN.routes["think"], targets={GROQ: seconds, CLOUDFLARE: 5})
    return replace(TOM_TURN, routes={"think": think}, deadline=deadline)


async def test_a_late_answer_moves_on(ledger: Ledger, engine: AsyncEngine) -> None:
    run = runner(ledger, FakeLlm({ORDER[0]: [5.0]}))
    await run.run(hurried(0.05, 11), uuid4(), uuid4(), turn())
    assert [row[2:] for row in await attempts(engine)] == [
        ("UNKNOWN", "TIMEOUT"),
        ("SUCCEEDED", None),
    ]


async def test_nobody_waits_longer_than_the_backend(ledger: Ledger, engine: AsyncEngine) -> None:
    assert TOM_TURN.deadline < 12
    run = runner(ledger, FakeLlm({ORDER[0]: [5.0]}))
    with pytest.raises(ApiError) as error:
        await run.run(hurried(5, 0.3), uuid4(), uuid4(), turn())
    assert (error.value.status, error.value.code) == (503, "AI_UNAVAILABLE")
    assert [row[2:] for row in await attempts(engine)] == [("UNKNOWN", "DEADLINE")]


@pytest.mark.parametrize(
    "changes",
    [
        {"text": None},
        {"audio": encoded(SOUND)},
        {"text": " \u200b "},
        {"text": "x" * (MAX_LINE + 1)},
        {"text": None, "audio": ""},
        {"text": None, "audio": "!"},
        {"text": None, "audio": encoded(b"123")},
        {"text": None, "audio": encoded(bytes(480_002))},
        {"step": "ORDER"},
        {"drink": "BEER"},
        {"doubt": "PRICE"},
        {"recent": [{"speaker": "PLAYER", "text": "Hi"}] * 7},
        {"recent": [{"speaker": "SYSTEM", "text": "Hi"}]},
    ],
)
def test_refuses_other_requests(changes: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        turn(**changes)


def test_fifteen_seconds_fit() -> None:
    assert len(encoded(bytes(480_000))) == MAX_AUDIO
    assert spoken(bytes(480_000)).audio


async def test_the_route(database_url: str, caplog: pytest.LogCaptureFixture) -> None:
    app, _ = build(database_url)
    data = sample("town-turns")
    body = {"requestId": str(uuid4()), "userId": str(uuid4()), "input": data["spoken"]}
    with caplog.at_level("INFO"):
        async with serving(app) as client:
            response = await client.post(data["path"], json=body | {"input": {"step": "ASK"}})
            assert response.status_code == 400
            response = await client.post(
                data["path"], json=body, headers=AUTH | {"Authorization": "Bearer x"}
            )
            assert response.status_code == 401
            # The app got a script for another provider only, so nobody can think here.
            silent = data["spoken"] | {"audio": encoded(bytes(3200))}
            response = await client.post(data["path"], json=body | {"input": silent})
    assert response.status_code == 200
    assert response.json()["data"]["result"] == data["silence"]


async def test_no_word_in_the_log(ledger: Ledger, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level("DEBUG"):
        said = await ask(ledger, FakeLlm(), spoken())
    assert said["heard"] and said["say"]
    assert said["heard"] not in caplog.text
    assert said["say"] not in caplog.text


async def test_the_words_are_gone_after_an_hour(ledger: Ledger, engine: AsyncEngine) -> None:
    run, user, request, other = runner(ledger, FakeLlm()), uuid4(), uuid4(), uuid4()
    await run.run(TOM_TURN, request, user, turn())
    held = await ledger.claim(other, user, "smoke", "f", timedelta(minutes=1))
    await ledger.finish(held, "SUCCEEDED", result={"a": 1})  # type: ignore[arg-type]

    async def age(minutes: int) -> None:
        async with engine.begin() as db:
            await db.execute(
                text("UPDATE ai_cost.operation SET finished_at = :t"),
                {"t": datetime.now(UTC) - timedelta(minutes=minutes)},
            )
        await purge(ledger, [TOM_TURN])

    await age(55)
    assert (await run.run(TOM_TURN, request, user, turn()))["result"]["say"]
    await age(65)
    with pytest.raises(ApiError) as error:
        await run.run(TOM_TURN, request, user, turn())
    assert (error.value.status, error.value.code) == (410, "RESULT_EXPIRED")
    async with engine.connect() as db:
        kept = await db.scalar(
            text("SELECT result FROM ai_cost.operation WHERE request_id = :r"), {"r": other}
        )
    assert kept == {"a": 1}
