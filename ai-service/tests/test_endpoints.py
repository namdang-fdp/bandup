import asyncio
import re
import traceback
from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import httpx2
import pytest
import uvicorn
from fastapi import FastAPI
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from test_config import REAL

from bandup_ai.config import Settings
from bandup_ai.main import create_app, purge
from bandup_ai.operations import Route, Steps, UseCase
from bandup_ai.providers import FakeLlm, LlmReply
from bandup_ai.routes import FAST, SMALL, SmokeText

KEY = "k" * 32
AUTH = {"Authorization": f"Bearer {KEY}"}
SMOKE = "/internal/v1/smoke"
Script = dict[str, Sequence[LlmReply | Exception | float]]


def build(database_url: str, script: Script | None = None) -> tuple[FastAPI, FakeLlm]:
    fake = FakeLlm(script)
    settings = Settings.from_env(
        {"AI_SERVICE_KEY": KEY, "AI_DATABASE_URL": database_url, "AI_PROVIDER": "fake"}
    )
    return create_app(settings, {"fake": fake}), fake


@asynccontextmanager
async def serving(app: FastAPI) -> AsyncIterator[httpx2.AsyncClient]:
    async with (
        app.router.lifespan_context(app),
        httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app=app), base_url="http://ai", headers=AUTH
        ) as client,
    ):
        yield client


def body(request: UUID | str, content: str = "hello world") -> dict[str, Any]:
    return {
        "requestId": str(request),
        "userId": "019b4000-0000-7000-8000-0000000000aa",
        "input": {"text": content},
    }


# The engine fixture empties the tables first.
pytestmark = pytest.mark.usefixtures("engine")


async def test_smoke_round_trip(database_url: str) -> None:
    request = uuid4()
    app, _ = build(database_url)
    async with serving(app) as client:
        response = await client.post(SMOKE, json=body(request))
    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "data": {
            "requestId": str(request),
            "provider": "fake",
            "model": "primary",
            "result": {"text": "hello world"},
        },
    }


async def test_same_request_in_another_form(database_url: str) -> None:
    request = uuid4()
    first = body(request)
    second = {
        "input": first["input"],
        "userId": first["userId"].upper(),
        "requestId": str(request).upper(),
    }
    app, fake = build(database_url)
    async with serving(app) as client:
        answers = [await client.post(SMOKE, json=sent) for sent in (first, second)]
    assert [a.status_code for a in answers] == [200, 200]
    assert answers[0].json() == answers[1].json()
    assert fake.calls == ["primary"]


async def test_changed_input_is_refused(database_url: str) -> None:
    request = uuid4()
    app, _ = build(database_url)
    async with serving(app) as client:
        await client.post(SMOKE, json=body(request))
        response = await client.post(SMOKE, json=body(request, "something else"))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "REQUEST_ID_REUSED"


async def test_concurrent_duplicate(database_url: str) -> None:
    request = uuid4()
    app, fake = build(database_url, {"primary": [0.5]})
    async with serving(app) as client:
        answers = await asyncio.gather(*(client.post(SMOKE, json=body(request)) for _ in range(2)))
    refused, served = sorted(answers, key=lambda a: -a.status_code)
    assert (served.status_code, refused.status_code) == (200, 503)
    assert refused.json()["error"]["code"] == "OPERATION_IN_PROGRESS"
    assert int(refused.headers["Retry-After"]) >= 1
    assert fake.calls == ["primary"]


async def test_disconnect_still_finishes(database_url: str, engine: AsyncEngine) -> None:
    app, fake = build(database_url, {"primary": [0.5]})
    server = uvicorn.Server(uvicorn.Config(app, port=0, log_level="warning"))
    running = asyncio.create_task(server.serve())
    while not server.started:
        await asyncio.sleep(0.02)
    port = server.servers[0].sockets[0].getsockname()[1]
    async with httpx2.AsyncClient(base_url=f"http://127.0.0.1:{port}", headers=AUTH) as client:
        request = uuid4()
        call = asyncio.create_task(client.post(SMOKE, json=body(request)))
        while not fake.calls:
            await asyncio.sleep(0.02)
        call.cancel()
        async with asyncio.timeout(5), engine.connect() as db:
            query = text("SELECT status FROM ai_cost.operation")
            while await db.scalar(query) != "SUCCEEDED":
                await asyncio.sleep(0.05)
                await db.rollback()
        assert (await client.post(SMOKE, json=body(request))).status_code == 200
    assert fake.calls == ["primary"]
    server.should_exit = True
    await running


async def test_every_internal_route_needs_the_key(database_url: str) -> None:
    app, _ = build(database_url)
    checked = []
    async with serving(app) as client:
        del client.headers["Authorization"]
        for path, methods in app.openapi()["paths"].items():
            for method in methods:
                if path.startswith("/internal/"):
                    response = await client.request(method, path)
                    assert response.status_code == 401, path
                    checked.append(path)
    assert sorted(checked) == [
        "/internal/v1/clip-preparations",
        "/internal/v1/clip-translations",
        "/internal/v1/costs",
        "/internal/v1/document-readings",
        "/internal/v1/generated-parts",
        "/internal/v1/generation-estimates",
        "/internal/v1/idea-feedback",
        "/internal/v1/joined-speech",
        "/internal/v1/page-transcriptions",
        "/internal/v1/part-check-estimates",
        "/internal/v1/part-checks",
        "/internal/v1/part-solutions",
        "/internal/v1/readings",
        "/internal/v1/rooms",
        SMOKE,
        "/internal/v1/speaking-gradings",
        "/internal/v1/speaking-tries",
        "/internal/v1/speech-assessments",
        "/internal/v1/speech-pieces",
        "/internal/v1/test-outlines",
        "/internal/v1/test-parts",
        "/internal/v1/town-turns",
        "/internal/v1/transcript-drafts",
        "/internal/v1/usage",
        "/internal/v1/usage/users",
        "/internal/v1/users/{user_id}",
        "/internal/v1/voice-samples",
        "/internal/v1/voices",
        "/internal/v1/word-meanings",
        "/internal/v1/word-sounds",
        "/internal/v1/word-voices",
        "/internal/v1/writing-gradings",
    ]


async def test_forgets_a_user(database_url: str) -> None:
    app, _ = build(database_url)
    request = body(uuid4())
    async with serving(app) as client:
        await client.post(SMOKE, json=request)
        path = f"/internal/v1/users/{request['userId']}"
        for _ in range(2):
            gone = await client.delete(path)
            assert (gone.status_code, gone.content) == (204, b"")
        assert (await client.delete("/internal/v1/users/someone")).status_code == 400
        refused = await client.delete(path, headers={"Authorization": "Bearer wrong"})
        assert refused.status_code == 401


async def test_costs(database_url: str) -> None:
    now = datetime.now(UTC)
    window = {
        "from": (now - timedelta(days=1)).isoformat(),
        "to": (now + timedelta(days=1)).isoformat(),
    }
    app, _ = build(database_url)
    async with serving(app) as client:
        await client.post(SMOKE, json=body(uuid4()))
        found = await client.get("/internal/v1/costs", params=window)
        backwards = await client.get(
            "/internal/v1/costs", params={"from": window["to"], "to": window["from"]}
        )
        no_zone = await client.get(
            "/internal/v1/costs", params={"from": "2026-12-01T00:00:00", "to": window["to"]}
        )
    # Three words in, as the text is in JSON, at 1 and out at 2 per million.
    assert found.json()["data"] == [
        {
            "feature": "smoke",
            "provider": "fake",
            "model": "primary",
            "currency": "USD",
            "calls": 1,
            "cost": "0.00000900",
            "unconfirmedCost": "0",
        }
    ]
    for refused in (backwards, no_zone):
        assert refused.status_code == 400
        assert refused.json()["error"]["code"] == "INVALID_REQUEST"


@pytest.mark.parametrize("content", ["", "a" * 1001])
async def test_smoke_input_is_bounded(database_url: str, content: str) -> None:
    app, fake = build(database_url)
    async with serving(app) as client:
        response = await client.post(SMOKE, json=body(uuid4(), content))
    assert response.status_code == 400
    assert fake.calls == []


async def test_readiness(database_url: str) -> None:
    app, _ = build(database_url)
    async with serving(app) as client:
        assert (await client.get("/readyz")).status_code == 200
    closed, _ = build(re.sub(r"@[^/]+", "@127.0.0.1:1", database_url))
    # No lifespan: startup itself refuses to run without a database.
    async with httpx2.AsyncClient(
        transport=httpx2.ASGITransport(app=closed), base_url="http://ai"
    ) as client:
        assert (await client.get("/readyz")).status_code == 503
        assert (await client.get("/healthz")).status_code == 200
        costs = await client.get(
            "/internal/v1/costs",
            params={"from": "2026-12-01T00:00:00Z", "to": "2027-01-01T00:00:00Z"},
            headers=AUTH,
        )
    assert costs.status_code == 503
    assert costs.json()["error"]["code"] == "LEDGER_UNAVAILABLE"


async def test_startup_needs_a_price_for_every_model(
    database_url: str, engine: AsyncEngine
) -> None:
    rename = text("UPDATE ai_cost.price SET model = :new WHERE model = :old")
    async with engine.begin() as db:
        await db.execute(rename, {"old": "fallback", "new": "hidden"})
    try:
        app, _ = build(database_url)
        with pytest.raises(LookupError, match="fake:fallback"):
            async with serving(app):
                pass
    finally:
        async with engine.begin() as db:
            await db.execute(rename, {"old": "hidden", "new": "fallback"})


async def test_old_results_are_purged(database_url: str, engine: AsyncEngine) -> None:
    request = uuid4()
    app, fake = build(database_url)
    async with serving(app) as client:
        await client.post(SMOKE, json=body(request))
        async with engine.begin() as db:
            await db.execute(
                text("UPDATE ai_cost.operation SET finished_at = now() - interval '8 days'")
            )
        await purge(app.state.ledger)
        response = await client.post(SMOKE, json=body(request))
    assert response.status_code == 410
    assert fake.calls == ["primary"]


async def test_purge_survives_a_database_error(
    database_url: str, caplog: pytest.LogCaptureFixture
) -> None:
    closed, _ = build(re.sub(r"@[^/]+", "@127.0.0.1:1", database_url))
    await purge(closed.state.ledger)
    assert "OperationalError" in caplog.text


async def test_a_startup_failure_hides_the_connection() -> None:
    app, _ = build("postgresql+psycopg://user:hun@terB@127.0.0.1:1/none")
    with pytest.raises(RuntimeError) as error:
        async with serving(app):
            pass
    shown = "".join(traceback.format_exception(error.value))
    assert "OperationalError" in shown
    assert "terB" not in shown


@pytest.mark.parametrize(("order", "provider"), [(FAST, "groq"), (SMALL, "cloudflare")])
async def test_shared_orders_run_on_the_fake(
    database_url: str, order: Mapping[str, float], provider: str
) -> None:
    async def echo(steps: Steps, payload: SmokeText) -> SmokeText:
        return await steps.llm("echo", "", {}, lambda _: SmokeText(text="hello"))

    settings = Settings.from_env(
        {"AI_SERVICE_KEY": KEY, "AI_DATABASE_URL": database_url, "AI_PROVIDER": "fake"}
    )
    app = create_app(settings)
    async with serving(app):
        case = UseCase("talk", 5, {"echo": Route(order, 50)}, echo)
        answer = await app.state.runner.run(case, uuid4(), uuid4(), SmokeText(text="hello"))
    assert (answer["provider"], answer["result"]) == (provider, {"text": "hello"})


async def test_real_mode(database_url: str) -> None:
    settings = Settings.from_env(REAL | {"AI_DATABASE_URL": database_url})
    async with serving(create_app(settings)) as client:
        assert (await client.get("/readyz")).status_code == 200
        assert (await client.post(SMOKE, json=body(uuid4()))).status_code == 404


async def test_one_line_per_call_without_the_query(
    database_url: str, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO", "bandup_ai.api")
    app, _ = build(database_url)
    async with serving(app) as client:
        await client.get("/readyz")
        await client.get("/internal/v1/costs?from=secret", headers={"X-Request-Id": "0199-abc"})
        await client.get("/internal/v1/voices", headers={"X-Request-Id": "two words"})
    lines = [r.getMessage() for r in caplog.records if r.name == "bandup_ai.api"]
    assert len(lines) == 2
    assert re.fullmatch(r"GET /internal/v1/costs 400 \d+ms req=0199-abc", lines[0])
    assert lines[1].endswith("req=-")
