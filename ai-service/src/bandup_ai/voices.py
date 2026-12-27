"""The voices that an examiner can have, and a sample of each.

Azure adds and retires voices, so the list comes from Azure and not from this code. A sample is made
once and kept by the backend.
"""

import asyncio
import logging
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Request
from pydantic import ConfigDict, Field

from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.clips import check_link
from bandup_ai.listening import MediaUrl
from bandup_ai.operations import RETRY_AFTER, OperationRunner, Route, Steps, UseCase
from bandup_ai.providers import ProviderError, SpeechText, Voice
from bandup_ai.routes import TTS, ApiModel, UserRequest

log = logging.getLogger(__name__)

# Standard neural voices only: HD voices have ":" in their name and another price.
VOICE = r"^en-[A-Z]{2}-[A-Za-z]{1,40}Neural$"
LIST_SECONDS = 24 * 60 * 60
# After a failure, before Azure is asked again.
RETRY_SECONDS = 60
WAIT_SECONDS = 8
SAMPLE = "Good morning. Thank you for coming today. Could you tell me a little about your hometown?"
MP3 = "audio/mpeg"


@dataclass
class VoiceList:
    """Asks at most once a day. An old list is better than none."""

    ask: Callable[[], Awaitable[tuple[Voice, ...]]]
    now: Callable[[], float] = time.monotonic

    def __post_init__(self) -> None:
        self._voices: tuple[Voice, ...] = ()
        self._until = float("-inf")
        self._turn = asyncio.Lock()

    async def get(self) -> tuple[Voice, ...]:
        async with self._turn:
            if self.now() >= self._until:
                try:
                    async with asyncio.timeout(WAIT_SECONDS):
                        found = await self.ask()
                    self._voices = found or self._voices
                    self._until = self.now() + LIST_SECONDS
                except (ProviderError, TimeoutError) as error:
                    log.warning("The list of voices: %s", str(error) or type(error).__name__)
                    self._until = self.now() + RETRY_SECONDS
            return self._voices


class ListedVoice(ApiModel):
    model_config = ConfigDict(validate_by_name=True)

    code: str
    name: str
    locale: str
    gender: Literal["FEMALE", "MALE"]


class VoiceToTry(ApiModel):
    voice: Annotated[str, Field(pattern=VOICE)]
    # Writable, for a key that the backend already knows.
    upload_url: MediaUrl


class TriedVoice(ApiModel):
    model_config = ConfigDict(validate_by_name=True)

    size_bytes: int


async def _try(steps: Steps, payload: VoiceToTry) -> TriedVoice:
    audio = await steps.synthesize("speak", SpeechText(SAMPLE, payload.voice))
    await steps.store(payload.upload_url, audio, MP3)
    return TriedVoice(size_bytes=len(audio))


VOICE_SAMPLE = UseCase(
    feature="speaking-voice-sample",
    deadline=45,
    routes={"speak": Route({TTS: 8})},
    run=_try,
)


class SampleRequest(UserRequest):
    input: VoiceToTry


def voices_router() -> APIRouter:
    router = internal_router()

    @router.get("/voices")
    async def voices(request: Request) -> dict[str, Any]:
        """Free, so it is not in the ledger."""
        found: tuple[Voice, ...] = await request.app.state.voices.get()
        if not found:
            raise ApiError(
                503, "VOICES_UNAVAILABLE", "The list did not arrive", retry_after=RETRY_AFTER
            )
        return ok(
            [
                ListedVoice(
                    code=voice.code, name=voice.name, locale=voice.locale, gender=voice.gender
                ).model_dump(by_alias=True)
                for voice in found
            ]
        )

    @router.post("/voice-samples")
    async def sample(request: Request, body: SampleRequest) -> dict[str, Any]:
        check_link(request, body.input.upload_url)
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(VOICE_SAMPLE, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
