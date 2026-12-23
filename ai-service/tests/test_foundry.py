import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import pytest
from fake_azure import closed_port, dropping_server, http_server
from starlette.requests import Request
from starlette.responses import Response

from bandup_ai.foundry import FoundryLlm
from bandup_ai.providers import (
    LlmReply,
    LlmRequest,
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
)

KEY = "SECRET-KEY"
ASK = LlmRequest("Be brief.", "SECRET ESSAY", 50)


def answer(finish: str = "stop", **changes: Any) -> dict[str, Any]:
    return {
        "choices": [{"finish_reason": finish, "message": {"content": "hi"}}],
        "usage": {
            "prompt_tokens": 100,
            "completion_tokens": 20,
            "prompt_tokens_details": {"cached_tokens": 64},
        },
    } | changes


class Foundry:
    def __init__(self, status: int, body: Any) -> None:
        self.status = status
        self.body = body
        self.requests: list[tuple[str, dict[str, str], dict[str, Any]]] = []

    async def handle(self, request: Request) -> Response:
        self.requests.append((request.url.path, dict(request.headers), await request.json()))
        content = self.body if isinstance(self.body, str) else json.dumps(self.body)
        return Response(content, self.status, {"Location": "/elsewhere"})


@asynccontextmanager
async def connected(url: str) -> AsyncIterator[FoundryLlm]:
    llm = FoundryLlm(url, KEY)
    try:
        yield llm
    finally:
        await llm.close()


async def ask(server: Foundry, request: LlmRequest = ASK) -> LlmReply:
    async with http_server(server.handle) as url, connected(url) as llm:
        return await llm.complete("gpt-5.4-mini", request)


async def failure(server: Foundry) -> ProviderError:
    with pytest.raises(ProviderError) as error:
        await ask(server)
    return error.value


async def test_request_shape() -> None:
    server = Foundry(200, answer())
    schema = {"type": "object", "properties": {}, "additionalProperties": False, "required": []}
    await ask(server, LlmRequest("Be brief.", "xin chào", 50, schema))
    [(path, headers, body)] = server.requests
    assert path == "/openai/v1/chat/completions"
    assert headers["api-key"] == KEY
    assert body == {
        "model": "gpt-5.4-mini",
        "messages": [
            {"role": "system", "content": "Be brief."},
            {"role": "user", "content": "xin chào"},
        ],
        "max_completion_tokens": 50,
        "response_format": {
            "type": "json_schema",
            "json_schema": {"name": "result", "strict": True, "schema": schema},
        },
    }


async def test_plain_text_asks_for_no_format() -> None:
    server = Foundry(200, answer())
    await ask(server)
    assert "response_format" not in server.requests[0][2]


async def test_usage() -> None:
    assert await ask(Foundry(200, answer())) == LlmReply("hi", 100, 20, 64)


async def test_missing_usage_is_unknown() -> None:
    assert await ask(Foundry(200, answer(usage=None))) == LlmReply("hi", None, None)


@pytest.mark.parametrize(
    ("prompt", "completion", "cached", "expected"),
    [
        (10, 2, 50, (10, 2, 10)),
        (10, 2, -1, (10, 2, 0)),
        (-1, 2, 0, (None, 2, 0)),
        ("10", 2.5, "3", (None, None, 0)),
    ],
)
async def test_odd_usage_does_not_lose_the_answer(
    prompt: Any, completion: Any, cached: Any, expected: tuple[int | None, int | None, int]
) -> None:
    usage = {
        "prompt_tokens": prompt,
        "completion_tokens": completion,
        "prompt_tokens_details": {"cached_tokens": cached},
    }
    assert await ask(Foundry(200, answer(usage=usage))) == LlmReply("hi", *expected)


async def test_a_refusal_is_marked() -> None:
    choices = [{"finish_reason": "stop", "message": {"content": None, "refusal": "no"}}]
    assert (await ask(Foundry(200, answer(choices=choices)))).problem == "REFUSED"


@pytest.mark.parametrize(
    ("finish", "problem"), [("length", "TRUNCATED"), ("content_filter", "CONTENT_FILTER")]
)
async def test_an_unfinished_answer_is_marked(finish: str, problem: str) -> None:
    assert await ask(Foundry(200, answer(finish))) == LlmReply("hi", 100, 20, 64, problem)


async def test_a_filtered_answer_can_have_no_text() -> None:
    choices = [{"finish_reason": "content_filter", "message": {}}]
    reply = await ask(Foundry(200, answer(choices=choices)))
    assert reply == LlmReply("", 100, 20, 64, "CONTENT_FILTER")


@pytest.mark.parametrize(
    ("status", "body", "kind", "code"),
    [
        (401, {}, ProviderUnavailable, "HTTP_401"),
        (403, {}, ProviderUnavailable, "HTTP_403"),
        (404, {}, ProviderUnavailable, "HTTP_404"),
        (429, {}, ProviderUnavailable, "HTTP_429"),
        (408, {}, ProviderUnclear, "HTTP_408"),
        (500, {}, ProviderUnclear, "HTTP_500"),
        (503, {}, ProviderUnclear, "HTTP_503"),
        (302, {}, ProviderUnclear, "HTTP_302"),
        (200, "not json", ProviderUnclear, "UNREADABLE"),
        (200, {"choices": []}, ProviderUnclear, "UNREADABLE"),
        (400, {"error": {"code": "content_filter"}}, ProviderRejected, "CONTENT_FILTER"),
        (400, {"error": {"code": "SECRET ESSAY"}}, ProviderRejected, "HTTP_400"),
        (400, "not json", ProviderRejected, "HTTP_400"),
        (400, {"error": "text"}, ProviderRejected, "HTTP_400"),
    ],
)
async def test_errors(status: int, body: Any, kind: type[ProviderError], code: str) -> None:
    server = Foundry(status, body)
    error = await failure(server)
    assert (type(error), error.code) == (kind, code)
    # The runner counts calls, so nothing below it may repeat one.
    assert len(server.requests) == 1


async def test_a_refused_connection_is_free() -> None:
    async with connected(closed_port()) as llm:
        with pytest.raises(ProviderUnavailable, match="CONNECT"):
            await llm.complete("gpt-5.4-mini", ASK)


async def test_a_dropped_connection_may_be_charged() -> None:
    async with dropping_server() as url, connected(url) as llm:
        with pytest.raises(ProviderUnclear, match="CONNECTION_LOST"):
            await llm.complete("gpt-5.4-mini", ASK)


async def test_nothing_leaks(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("DEBUG")
    error = await failure(Foundry(500, {"error": {"message": f"SECRET ESSAY {KEY}"}}))
    assert "SECRET" not in f"{error!r} {error.__cause__!r}"
    assert "SECRET" not in caplog.text
