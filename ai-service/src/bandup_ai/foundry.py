"""GPT models on Microsoft Foundry, through the stateless Chat Completions API."""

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


class FoundryLlm:
    """The deployment must have the same name as the model in ai_cost.price."""

    def __init__(self, endpoint: str, key: str) -> None:
        self._client = httpx2.AsyncClient(
            base_url=endpoint,
            headers={"api-key": key},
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
        response = await post(self._client, "/openai/v1/chat/completions", json=body)
        if response.status_code == 400 and _filtered(response):
            raise ProviderRejected("CONTENT_FILTER")
        if response.status_code != 200:
            raise http_error(response.status_code)
        try:
            return _reply(response.json())
        except Exception:  # The message would quote the answer.
            raise ProviderUnclear("UNREADABLE") from None


def _filtered(response: httpx2.Response) -> bool:
    try:
        return bool(response.json()["error"]["code"] == "content_filter")
    except ValueError, KeyError, TypeError:
        return False


def _reply(body: Any) -> LlmReply:
    choice = body["choices"][0]
    usage = body.get("usage") or {}
    prompt = usage.get("prompt_tokens")
    cached = (usage.get("prompt_tokens_details") or {}).get("cached_tokens") or 0
    return LlmReply(
        choice["message"].get("content") or "",
        prompt,
        usage.get("completion_tokens"),
        cached if prompt is not None else 0,
        PROBLEMS.get(choice["finish_reason"], "UNFINISHED"),
    )
