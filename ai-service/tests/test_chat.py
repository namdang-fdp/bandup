import json
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from typing import Any

import pytest
from fake_azure import closed_port, dropping_server, http_server
from starlette.requests import Request
from starlette.responses import Response

from bandup_ai.chat import ChatLlm, cloudflare, foundry, groq
from bandup_ai.content import Picture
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
ACCOUNT = "a" * 32
Vendor = Callable[[str], ChatLlm]
VENDORS: dict[str, Vendor] = {
    "foundry": lambda url: foundry(url, KEY),
    "groq": lambda url: groq(KEY, url),
    "cloudflare": lambda url: cloudflare(ACCOUNT, KEY, url),
}
every_vendor = pytest.mark.parametrize("vendor", VENDORS)


def answer(finish: str = "stop", **changes: Any) -> dict[str, Any]:
    return {
        "choices": [{"finish_reason": finish, "message": {"content": "hi"}}],
        "usage": {
            "prompt_tokens": 100,
            "completion_tokens": 20,
            "prompt_tokens_details": {"cached_tokens": 64},
        },
    } | changes


class Server:
    def __init__(self, status: int, body: Any) -> None:
        self.status = status
        self.body = body
        self.requests: list[tuple[str, dict[str, str], dict[str, Any]]] = []

    async def handle(self, request: Request) -> Response:
        self.requests.append((request.url.path, dict(request.headers), await request.json()))
        content = self.body if isinstance(self.body, str) else json.dumps(self.body)
        return Response(content, self.status, {"Location": "/elsewhere"})


@asynccontextmanager
async def connected(url: str, vendor: str = "foundry") -> AsyncIterator[ChatLlm]:
    llm = VENDORS[vendor](url)
    try:
        yield llm
    finally:
        await llm.close()


async def ask(server: Server, request: LlmRequest = ASK, vendor: str = "foundry") -> LlmReply:
    async with http_server(server.handle) as url, connected(url, vendor) as llm:
        return await llm.complete("gpt-5.4-mini", request)


async def failure(server: Server, vendor: str = "foundry") -> ProviderError:
    with pytest.raises(ProviderError) as error:
        await ask(server, vendor=vendor)
    return error.value


@pytest.mark.parametrize(
    ("vendor", "expected_path", "header", "value"),
    [
        ("foundry", "/openai/v1/chat/completions", "api-key", KEY),
        ("groq", "/openai/v1/chat/completions", "authorization", f"Bearer {KEY}"),
        (
            "cloudflare",
            f"/client/v4/accounts/{ACCOUNT}/ai/v1/chat/completions",
            "authorization",
            f"Bearer {KEY}",
        ),
    ],
)
async def test_request_shape(vendor: str, expected_path: str, header: str, value: str) -> None:
    server = Server(200, answer())
    schema = {"type": "object", "properties": {}, "additionalProperties": False, "required": []}
    await ask(server, LlmRequest("Be brief.", "xin chào", 50, schema), vendor)
    [(path, headers, body)] = server.requests
    assert path == expected_path
    assert headers[header] == value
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
    server = Server(200, answer())
    await ask(server)
    assert "response_format" not in server.requests[0][2]


async def test_pictures_go_with_the_text() -> None:
    server = Server(200, answer())
    await ask(server, LlmRequest("", "x", 50, pictures=(Picture(b"\xff\xd8", 40, 30),)))
    assert server.requests[0][2]["messages"][1]["content"] == [
        {"type": "text", "text": "x"},
        {
            "type": "image_url",
            "image_url": {"url": "data:image/jpeg;base64,/9g=", "detail": "high"},
        },
    ]


@every_vendor
async def test_effort(vendor: str) -> None:
    server = Server(200, answer())
    await ask(server, LlmRequest("", "x", 50, effort="low"), vendor)
    await ask(server, LlmRequest("", "x", 50), vendor)
    [(_, _, low), (_, _, unset)] = server.requests
    assert low["reasoning_effort"] == "low"
    assert "reasoning_effort" not in unset


async def test_usage_without_cached_tokens() -> None:
    usage = {"prompt_tokens": 184, "completion_tokens": 76}
    assert await ask(Server(200, answer(usage=usage)), vendor="groq") == LlmReply("hi", 184, 76)


async def test_a_cut_answer_without_text() -> None:
    choices = [{"finish_reason": "length", "message": {"content": None}}]
    reply = await ask(Server(200, answer(choices=choices)), vendor="cloudflare")
    assert reply == LlmReply("", 100, 20, 64, "TRUNCATED")


async def test_usage() -> None:
    assert await ask(Server(200, answer())) == LlmReply("hi", 100, 20, 64)


async def test_missing_usage_is_unknown() -> None:
    assert await ask(Server(200, answer(usage=None))) == LlmReply("hi", None, None)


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
    assert await ask(Server(200, answer(usage=usage))) == LlmReply("hi", *expected)


async def test_a_refusal_is_marked() -> None:
    choices = [{"finish_reason": "stop", "message": {"content": None, "refusal": "no"}}]
    assert (await ask(Server(200, answer(choices=choices)))).problem == "REFUSED"


@pytest.mark.parametrize(
    ("finish", "problem"), [("length", "TRUNCATED"), ("content_filter", "CONTENT_FILTER")]
)
async def test_an_unfinished_answer_is_marked(finish: str, problem: str) -> None:
    assert await ask(Server(200, answer(finish))) == LlmReply("hi", 100, 20, 64, problem)


async def test_a_filtered_answer_can_have_no_text() -> None:
    choices = [{"finish_reason": "content_filter", "message": {}}]
    reply = await ask(Server(200, answer(choices=choices)))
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
        (413, {}, ProviderRejected, "HTTP_413"),
    ],
)
async def test_errors(status: int, body: Any, kind: type[ProviderError], code: str) -> None:
    server = Server(status, body)
    error = await failure(server)
    assert (type(error), error.code) == (kind, code)
    # The runner counts calls, so nothing below it may repeat one.
    assert len(server.requests) == 1


@pytest.mark.parametrize("vendor", ["groq", "cloudflare"])
@pytest.mark.parametrize(
    ("status", "kind"),
    [
        *((status, ProviderUnavailable) for status in (401, 403, 404, 413, 429)),
        *((status, ProviderUnclear) for status in (400, 405, 408, 410, 422, 500, 503)),
    ],
)
async def test_groq_and_cloudflare_never_stop_the_chain(
    vendor: str, status: int, kind: type[ProviderError]
) -> None:
    # Groq answers like this when the output limit cuts the JSON.
    body = {"error": {"code": "json_validate_failed", "failed_generation": "SECRET ESSAY"}}
    server = Server(status, body)
    error = await failure(server, vendor)
    assert (type(error), error.code) == (kind, f"HTTP_{status}")
    assert len(server.requests) == 1


async def test_another_vendors_filter_code_does_not_stop_the_chain() -> None:
    error = await failure(Server(400, {"error": {"code": "content_filter"}}), "groq")
    assert type(error) is ProviderUnclear


async def test_a_refused_connection_is_free() -> None:
    async with connected(closed_port()) as llm:
        with pytest.raises(ProviderUnavailable, match="CONNECT"):
            await llm.complete("gpt-5.4-mini", ASK)


async def test_a_dropped_connection_may_be_charged() -> None:
    async with dropping_server() as url, connected(url) as llm:
        with pytest.raises(ProviderUnclear, match="CONNECTION_LOST"):
            await llm.complete("gpt-5.4-mini", ASK)


@every_vendor
async def test_nothing_leaks(vendor: str, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("DEBUG")
    error = await failure(Server(500, {"error": {"message": f"SECRET ESSAY {KEY}"}}), vendor)
    assert "SECRET" not in f"{error!r} {error.__cause__!r}"
    assert "SECRET" not in caplog.text
