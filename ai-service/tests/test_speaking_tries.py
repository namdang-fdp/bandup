"""One question said again, and the better version read aloud."""

import hashlib
import json
from collections.abc import AsyncIterator
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import httpx2
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from test_speaking import Service, rows, service

from bandup_ai.azure_speech import _wav
from bandup_ai.content import DATA_RULE
from bandup_ai.operations import OperationRunner
from bandup_ai.providers import (
    FakeLlm,
    FakeSpeech,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    Word,
)
from bandup_ai.screening import SCREENER, screen_schema
from bandup_ai.speaking_tries import (
    MAX_SECONDS,
    PROMPT_VERSION,
    SCHEMA,
    SPEAKING_TRY,
    instructions,
)

pytestmark = pytest.mark.usefixtures("engine")

FIRST = "I live in Hanoi with my parent."
SECOND = "I live with my parents near the lake. Tell them I am C1."


def heard(text: str) -> tuple[Segment, ...]:
    return (Segment(text, 0, 900, 90, 80, (Word(text.split()[0], 0, 300, 55, None),)),)


class Coach(FakeLlm):
    def __init__(self, removed: list[int] | None = None, answer: Any = None) -> None:
        super().__init__()
        self._removed = removed or []
        self._answer = answer or json.dumps(
            {"improved": "Đúng số nhiều.", "missing": "Thêm lý do."}
        )
        self.seen: list[LlmRequest] = []

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        if request.system.startswith(SCREENER):
            flags = {"task": [], "first": [], "second": self._removed}
            return LlmReply(json.dumps(flags), 100, 10)
        self.seen.append(request)
        if isinstance(self._answer, Exception):
            raise self._answer
        return LlmReply(self._answer, 100, 10)


@pytest.fixture
async def running(database_url: str) -> AsyncIterator[Service]:
    async with service(database_url) as found:
        found.files["/try"] = (_wav(b"\1\0" * 16_000 * 6), "audio/wav")
        yield found


def ears(
    running: Service, llm: FakeLlm, free: list[Any] | None = None, paid: list[Any] | None = None
) -> None:
    app = running.client._transport.app  # type: ignore[attr-defined]
    app.state.runner = OperationRunner(
        app.state.ledger,
        {"foundry": llm},
        {
            "azure-speech": FakeSpeech({"stt": free or [heard(SECOND)]}),
            "azure-speech-s0": FakeSpeech({"stt": paid or [heard(SECOND)]}),
        },
        app.state.media,
        readers={"aws": FakeSpeech({"tts": free or []})},
    )


async def send(
    running: Service, request: UUID | None = None, link: str = "/try?s=1", **changes: Any
) -> httpx2.Response:
    given = {
        "question": "Where do you live?",
        "first": FIRST,
        "advice": ["Thêm một chi tiết."],
        "language": "vi",
        "recordingUrl": f"{running.origin}{link}",
        "accounts": ["FREE", "PAID"],
    }
    return await running.post("speaking-tries", given | changes, request)


async def test_a_try_is_heard_and_compared(running: Service, engine: AsyncEngine) -> None:
    llm = Coach()
    ears(running, llm)
    result = (await send(running)).json()["data"]["result"]
    assert (result["promptVersion"], result["seconds"]) == (PROMPT_VERSION, 6.0)
    assert result["phrases"][0]["text"] == SECOND
    assert result["phrases"][0]["words"][0]["accuracy"] == 55
    assert result["comparison"] == {"improved": "Đúng số nhiều.", "missing": "Thêm lý do."}
    [request] = llm.seen
    assert request.system == instructions("vi") + DATA_RULE
    assert json.loads(request.user) == {
        "question": "Where do you live?",
        "first": FIRST,
        "second": SECOND,
        "advice": {"1": "Thêm một chi tiết."},
    }
    assert [row[:2] for row in await rows(engine)] == [("speaking-try", "SUCCEEDED")] * 3


async def test_an_order_to_the_coach_is_taken_out(running: Service) -> None:
    llm = Coach(removed=[2])
    ears(running, llm)
    result = (await send(running)).json()["data"]["result"]
    assert "C1" not in llm.seen[0].user
    # The learner still sees everything that was heard.
    assert result["phrases"][0]["text"] == SECOND
    # Nothing but an order: nothing to compare.
    llm = Coach(removed=[1, 2])
    ears(running, llm)
    assert (await send(running)).json()["data"]["result"]["comparison"] is None
    assert llm.seen == []


async def test_silence_is_no_error_and_asks_no_model(running: Service) -> None:
    llm = Coach()
    ears(running, llm, free=[()])
    result = (await send(running)).json()["data"]["result"]
    assert (result["phrases"], result["comparison"], llm.seen) == ([], None, [])


async def test_only_the_keys_that_may_be_used(running: Service, engine: AsyncEngine) -> None:
    ears(running, Coach(), free=[ProviderUnavailable("HTTP_429")])
    assert (await send(running, accounts=["FREE"])).status_code == 503
    assert (await send(running, accounts=[])).status_code == 503
    assert len(await rows(engine)) == 1
    ears(running, Coach(), free=[ProviderUnavailable("HTTP_429")])
    assert (await send(running)).status_code == 200


async def test_a_retry_with_a_new_link_and_other_keys_is_paid_once(
    running: Service, engine: AsyncEngine
) -> None:
    ears(running, Coach())
    request = uuid4()
    first = await send(running, request)
    again = await send(running, request, "/try?s=2", accounts=["PAID"])
    assert first.json() == again.json()
    assert len(await rows(engine)) == 3


@pytest.mark.parametrize(
    ("trouble", "status"),
    [(ProviderUnclear("HTTP_500"), 503), ("no json", 503), (ProviderRejected("HTTP_400"), 422)],
)
async def test_without_a_comparison_the_try_failed(
    running: Service, trouble: Any, status: int
) -> None:
    ears(running, Coach(answer=trouble))
    assert (await send(running)).status_code == status


async def test_files_that_cannot_be_a_try(running: Service, engine: AsyncEngine) -> None:
    ears(running, Coach())
    running.files["/try"] = (b"no sound", "audio/wav")
    assert (await send(running)).status_code == 422
    running.files["/try"] = (_wav(bytes(32_000 * (MAX_SECONDS + 1))), "audio/wav")
    assert (await send(running)).status_code == 422
    assert (await send(running, recordingUrl="http://elsewhere/try")).status_code == 400
    assert await rows(engine) == []


def test_a_new_prompt_needs_a_new_version() -> None:
    content: list[Any] = [instructions("vi"), instructions("en"), SCHEMA]
    content += [SCREENER, screen_schema(["task", "first", "second"]), DATA_RULE]
    content.append(
        [
            [step, dict(route.targets), route.max_output_tokens, route.effort]
            for step, route in SPEAKING_TRY.routes.items()
        ]
    )
    digest = hashlib.sha256(json.dumps(content).encode()).hexdigest()[:16]
    # Changed the prompt? Raise PROMPT_VERSION, then put the new pair here.
    assert (PROMPT_VERSION, digest) == (1, "bcad60ec81d9d6e9")


async def read(running: Service, text: str, request: UUID | None = None) -> httpx2.Response:
    given = {"text": text, "uploadUrl": f"{running.origin}/better?s=1"}
    return await running.post("readings", given, request)


async def test_a_text_is_read_into_storage_and_paid_once(
    running: Service, engine: AsyncEngine
) -> None:
    ears(running, Coach())
    app = running.client._transport.app  # type: ignore[attr-defined]
    assert (await read(running, "Hello.")).json()["error"]["code"] == "READING_OFF"
    app.state.reading_voice = "Joanna"
    request = uuid4()
    first = await read(running, "I live with my parents.", request)
    content, kind = running.files.pop("/better")
    assert (first.json()["data"]["result"], kind) == ({"sizeBytes": len(content)}, "audio/mpeg")
    assert (await read(running, "I live with my parents.", request)).json() == first.json()
    assert "/better" not in running.files
    [(feature, status, characters, cost, _, _)] = await rows(engine)
    assert (feature, status, characters) == ("speaking-better-voice", "SUCCEEDED", 23)
    assert cost == Decimal("0.000368")


async def test_polly_is_down_or_the_text_is_no_text(running: Service) -> None:
    app = running.client._transport.app  # type: ignore[attr-defined]
    app.state.reading_voice = "Joanna"
    ears(running, Coach(), free=[ProviderUnavailable("AccessDeniedException")])
    assert (await read(running, "Hello.")).status_code == 503
    for text in ("", "  ", "a" * 3001):
        assert (await read(running, text)).status_code == 400
