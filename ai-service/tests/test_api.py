import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import BaseModel

from bandup_ai.api import internal_router
from bandup_ai.config import Settings
from bandup_ai.main import create_app

KEY = "k" * 32
AUTH = {"Authorization": f"Bearer {KEY}"}


class Probe(BaseModel, extra="forbid"):
    text: str
    n: int


def client() -> TestClient:
    settings = Settings.from_env(
        {
            "AI_SERVICE_KEY": KEY,
            "AI_DATABASE_URL": "postgresql+psycopg://nobody@127.0.0.1:1/none",
            "AI_PROVIDER": "fake",
        }
    )
    app = create_app(settings)
    probe: APIRouter = internal_router()

    @probe.post("/probe")
    async def run(body: Probe) -> dict[str, int]:
        if body.n < 0:
            raise RuntimeError(body.text)
        return {"n": body.n}

    app.include_router(probe)
    # No lifespan: these tests need no database.
    return TestClient(app)


@pytest.mark.parametrize(
    "headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": f"Basic {KEY}"}]
)
def test_refuses_calls_without_the_service_key(headers: dict[str, str]) -> None:
    response = client().post("/internal/v1/probe", json={"text": "a", "n": 1}, headers=headers)
    assert response.status_code == 401
    assert response.json()["success"] is False
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"


def test_accepts_the_service_key() -> None:
    response = client().post("/internal/v1/probe", json={"text": "a", "n": 1}, headers=AUTH)
    assert response.status_code == 200


def test_validation_errors_do_not_repeat_the_input(caplog: pytest.LogCaptureFixture) -> None:
    response = client().post(
        "/internal/v1/probe", json={"text": ["SECRET ESSAY"], "n": 1}, headers=AUTH
    )
    assert response.status_code == 400
    assert response.json()["error"] == {
        "code": "INVALID_REQUEST",
        "message": "Invalid request",
        "details": [{"field": "body.text", "type": "string_type"}],
    }
    assert "SECRET ESSAY" not in response.text + caplog.text


def test_unexpected_errors_do_not_repeat_the_input(caplog: pytest.LogCaptureFixture) -> None:
    response = client().post(
        "/internal/v1/probe", json={"text": "SECRET ESSAY", "n": -1}, headers=AUTH
    )
    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
    assert "RuntimeError" in caplog.text
    assert "SECRET ESSAY" not in response.text + caplog.text


def test_unknown_paths_use_the_error_envelope() -> None:
    response = client().get("/nope")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_health_needs_no_key() -> None:
    assert client().get("/healthz").status_code == 200


def test_the_key_is_checked_before_the_body_is_read() -> None:
    response = client().post(
        "/internal/v1/probe", content=b"{bad", headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 401


def test_unknown_field_names_are_not_repeated() -> None:
    response = client().post(
        "/internal/v1/probe", json={"text": "a", "n": 1, "SECRET ESSAY": 1}, headers=AUTH
    )
    assert response.json()["error"]["details"] == [{"field": "body", "type": "extra_forbidden"}]
