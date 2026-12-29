"""Whisper on Groq, for listening clips when AWS fails. Its times are worse."""

import asyncio
from collections.abc import Callable, Mapping
from typing import Any

import httpx2

from bandup_ai.providers import (
    ProviderRejected,
    ProviderUnclear,
    Segment,
    Word,
    flac,
    http_error,
    one_segment,
    post,
)

MODEL = "whisper-large-v3"


class GroqSpeech:
    def __init__(self, key: str, *, url: str = "https://api.groq.com") -> None:
        self._client = httpx2.AsyncClient(
            base_url=url,
            headers={"Authorization": f"Bearer {key}"},
            # The operation runner limits the whole call.
            timeout=httpx2.Timeout(None, connect=5),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        sound = await asyncio.to_thread(flac, pcm)
        response = await post(
            self._client,
            "/openai/v1/audio/transcriptions",
            data={
                "model": MODEL,
                "language": "en",
                "response_format": "verbose_json",
                "timestamp_granularities[]": "word",
            },
            files={"file": ("clip.flac", sound, "audio/flac")},
        )
        if response.status_code != 200:
            error = http_error(response.status_code)
            # Another service may take what this one refuses, so nothing here ends an operation.
            raise ProviderUnclear(error.code) if isinstance(error, ProviderRejected) else error
        try:
            body = response.json()
            return one_segment(body["text"], [_word(word) for word in body.get("words") or []])
        except Exception:  # The message could quote the answer.
            raise ProviderUnclear("UNREADABLE") from None


def _word(word: Mapping[str, Any]) -> Word:
    start, end = round(word["start"] * 1000), round(word["end"] * 1000)
    return Word(word["word"].strip(), start, end - start, None, None)
