import asyncio
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Protocol

import httpx2


@dataclass(frozen=True)
class LlmRequest:
    system: str
    user: str
    max_output_tokens: int
    schema: Mapping[str, Any] | None = None


@dataclass(frozen=True)
class LlmReply:
    text: str
    input_tokens: int | None
    output_tokens: int | None
    cached_tokens: int = 0
    # A short code when the text must not be used, although it was paid for.
    problem: str | None = None


class LlmProvider(Protocol):
    """One call, no retries: OperationRunner records and repeats calls."""

    async def complete(self, model: str, request: LlmRequest) -> LlmReply: ...


class ProviderError(Exception):
    """Carries only a short code. Provider messages can quote the learner's text."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class ProviderUnavailable(ProviderError):
    """Not charged, another model may work: rate limit, refused connection, wrong key."""


class ProviderUnclear(ProviderError):
    """Maybe charged: timeout, 5xx, connection lost after sending."""


class ProviderRejected(ProviderError):
    """Maybe charged, and repeating the same request cannot work."""


def http_error(status: int) -> ProviderError:
    """Classify an HTTP answer other than 200."""
    code = f"HTTP_{status}"
    if status in (401, 403, 404, 429):
        return ProviderUnavailable(code)
    if 400 <= status < 500 and status != 408:
        return ProviderRejected(code)
    return ProviderUnclear(code)


async def post(client: httpx2.AsyncClient, url: str, **request: Any) -> httpx2.Response:
    try:
        return await client.post(url, **request)
    except httpx2.ConnectError, httpx2.ConnectTimeout:
        raise ProviderUnavailable("CONNECT") from None
    except httpx2.TransportError:
        raise ProviderUnclear("CONNECTION_LOST") from None


class FakeLlm:
    """Free provider. Plays a script per model: replies, errors, and seconds to wait first."""

    def __init__(
        self, script: Mapping[str, Sequence[LlmReply | Exception | float]] | None = None
    ) -> None:
        self._script = {model: list(items) for model, items in (script or {}).items()}
        self.calls: list[str] = []

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        self.calls.append(model)
        items = self._script.get(model, [])
        while items:
            item = items.pop(0)
            if isinstance(item, float):
                await asyncio.sleep(item)
            elif isinstance(item, Exception):
                raise item
            else:
                return item
        words = len(request.user.split())
        return LlmReply(request.user, words, words)
