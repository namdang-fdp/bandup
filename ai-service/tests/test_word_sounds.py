"""The words of public decks, each read into a file of its own."""

from decimal import Decimal
from uuid import UUID, uuid4

import httpx2
import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from test_speaking import Service, rows
from test_speaking_tries import Coach, ears, running

from bandup_ai.providers import ProviderUnavailable

__all__ = ["running"]

pytestmark = pytest.mark.usefixtures("engine")


async def make(
    running: Service, request: UUID | None = None, link: str = "/word?s=1", **word: str
) -> httpx2.Response:
    given = {"text": "commute", "uploadUrl": f"{running.origin}{link}"} | word
    return await running.post("word-sounds", given, request)


async def voices(running: Service) -> list[str]:
    reply = await running.client.get("/internal/v1/word-voices")
    data: list[str] = reply.json()["data"]
    return data


async def test_a_word_is_read_into_storage_and_paid_once(
    running: Service, engine: AsyncEngine
) -> None:
    ears(running, Coach())
    app = running.client._transport.app  # type: ignore[attr-defined]
    assert await voices(running) == []
    assert (await make(running)).json()["error"]["code"] == "READING_OFF"
    app.state.word_voice = "Amy"
    assert await voices(running) == ["Amy"]
    request = uuid4()
    first = await make(running, request)
    content, kind = running.files.pop("/word")
    assert (first.json()["data"]["result"], kind) == ({"sizeBytes": len(content)}, "audio/mpeg")
    # A new signed link is the same order.
    assert (await make(running, request, "/word?s=2")).json() == first.json()
    assert "/word" not in running.files
    [(feature, status, characters, cost, _, _)] = await rows(engine)
    assert (feature, status, characters) == ("word-sound", "SUCCEEDED", 7)
    assert cost == Decimal("0.000112")


async def test_a_way_of_saying_is_billed_by_the_word_alone(
    running: Service, engine: AsyncEngine
) -> None:
    ears(running, Coach())
    running.client._transport.app.state.word_voice = "Amy"  # type: ignore[attr-defined]
    assert (await make(running, text="record", ipa="ˈɹɛkɔːd")).status_code == 200
    [(_, _, characters, _, _, _)] = await rows(engine)
    assert characters == 6


async def test_polly_refuses_and_what_is_no_word_or_sound(running: Service) -> None:
    ears(running, Coach(), free=[ProviderUnavailable("AccessDeniedException")])
    running.client._transport.app.state.word_voice = "Amy"  # type: ignore[attr-defined]
    assert (await make(running)).json()["error"]["code"] == "AI_UNAVAILABLE"
    for text in ("", "  ", "a" * 101):
        assert (await make(running, text=text)).status_code == 400
    for ipa in ("", '"/><break/>', "<speak>", "a" * 101):
        assert (await make(running, ipa=ipa)).status_code == 400
