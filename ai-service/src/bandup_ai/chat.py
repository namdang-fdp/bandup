"""Language models of vendors that speak OpenAI's stateless Chat Completions API."""

from collections.abc import Mapping
from typing import Any

import httpx2

from bandup_ai.providers import (
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnclear,
    http_error,
    post,
)

PROBLEMS = {"stop": None, "length": "TRUNCATED", "content_filter": "CONTENT_FILTER"}


class ChatLlm:
    def __init__(self, base_url: str, headers: Mapping[str, str]) -> None:
        self._client = httpx2.AsyncClient(
            base_url=base_url,
            headers=headers,
            # The operation runner limits the whole call.
            timeout=httpx2.Timeout(None, connect=5),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        body: dict[str, Any] = {
            "model": model,
            "messages": [
                {"role": "system", "content": request.system},
                {"role": "user", "content": request.user},
            ],
            # Includes reasoning tokens, which are charged as output.
            "max_completion_tokens": request.max_output_tokens,
        }
        if request.schema is not None:
            body["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "result", "strict": True, "schema": request.schema},
            }
        response = await post(self._client, "/chat/completions", json=body)
        if response.status_code == 400 and _filtered(response):
            raise ProviderRejected("CONTENT_FILTER")
        if response.status_code != 200:
            raise http_error(response.status_code)
        try:
            return _reply(response.json())
        except Exception:  # The message would quote the answer.
            raise ProviderUnclear("UNREADABLE") from None


def foundry(endpoint: str, key: str) -> ChatLlm:
    """The deployment must have the same name as the model in ai_cost.price."""
    return ChatLlm(f"{endpoint.rstrip('/')}/openai/v1", {"api-key": key})


def _filtered(response: httpx2.Response) -> bool:
    try:
        return bool(response.json()["error"]["code"] == "content_filter")
    except ValueError, KeyError, TypeError:
        return False


def _reply(body: Any) -> LlmReply:
    choice = body["choices"][0]
    text = choice["message"].get("content")
    problem = PROBLEMS.get(choice["finish_reason"], "UNFINISHED")
    if problem is None and not text:
        problem = "REFUSED"
    usage = body.get("usage") or {}
    prompt = _count(usage.get("prompt_tokens"))
    cached = _count((usage.get("prompt_tokens_details") or {}).get("cached_tokens"))
    return LlmReply(
        text or "",
        prompt,
        _count(usage.get("completion_tokens")),
        min(cached or 0, prompt or 0),
        problem,
    )


def _count(value: Any) -> int | None:
    """An odd count is unknown. The ledger would refuse it and lose an answer already paid for."""
    return value if type(value) is int and value >= 0 else None
