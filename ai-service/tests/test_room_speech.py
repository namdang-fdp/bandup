"""The voice and the ears of a room on a real ledger, with the free provider."""

import asyncio
import io
from collections.abc import AsyncIterator
from decimal import Decimal
from typing import Any

import av
import pytest
from room_doubles import loud, plan
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from bandup_ai.ledger import Ledger
from bandup_ai.operations import OperationRunner
from bandup_ai.providers import (
    PCM_BYTES_PER_SECOND,
    FakeLlm,
    FakeSpeech,
    LlmReply,
    ProviderUnavailable,
    ProviderUnclear,
)
from bandup_ai.room import speech as room_speech
from bandup_ai.room.follow_up import SAMPLE, Answered, read_reply
from bandup_ai.room.speech import LedgerSpeech, recording


def build(ledger: Ledger, speech: Any = None, llm: Any = None) -> LedgerSpeech:
    model = FakeLlm(llm or {})
    runner = OperationRunner(
        ledger,
        {"foundry": model, "cloudflare": model},
        {"azure-speech": FakeSpeech(speech or {})},
    )
    return LedgerSpeech(runner, plan())


async def pieces(pcm: bytes, size: int = 3200) -> AsyncIterator[bytes]:
    for start in range(0, len(pcm), size):
        yield pcm[start : start + size]


async def ledgered(engine: AsyncEngine) -> list[tuple[Any, ...]]:
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT o.feature, a.step, a.status, a.input_quantity, o.result::text"
                " FROM ai_cost.attempt a JOIN ai_cost.operation o USING (request_id)"
                " ORDER BY a.started_at"
            )
        )
        return [tuple(row) for row in found]


async def test_a_line_is_spoken_once_however_often_it_is_said(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    speech = build(ledger)
    speech.prepare(["Hello there.", "Why?", "Hello there."])
    first = await speech.say("Why?")
    second = await speech.say("Hello there.")
    assert first is not None
    assert second is not None
    assert [word.text for word in second.words] == ["Hello", "there"]
    assert await speech.say("Why?") == first
    await speech.close()
    assert sorted(row[:4] for row in await ledgered(engine)) == [
        ("speaking-voice", "voice", "SUCCEEDED", 4),
        ("speaking-voice", "voice", "SUCCEEDED", 12),
    ]


async def test_without_mouth_shapes_the_line_is_still_read(
    ledger: Ledger, engine: AsyncEngine
) -> None:
    speech = build(ledger, {"voice": [ProviderUnclear("X")]})
    voiced = await speech.say("Why?")
    assert voiced is not None
    assert voiced.audio
    assert (voiced.visemes, voiced.words) == ((), ())
    assert [row[1:3] for row in await ledgered(engine)] == [
        ("voice", "UNKNOWN"),
        ("read", "SUCCEEDED"),
    ]


async def test_a_line_that_failed_ahead_of_time_is_tried_again(ledger: Ledger) -> None:
    down = ProviderUnavailable("HTTP_429")
    speech = build(ledger, {"voice": [down], "tts": [down]})
    speech.prepare(["Why?"])
    await asyncio.sleep(0.2)
    assert await speech.say("Why?") is not None
    await speech.close()


async def test_nobody_can_speak(ledger: Ledger) -> None:
    down = ProviderUnavailable("HTTP_401")
    speech = build(ledger, {"voice": [down] * 2, "tts": [down] * 2})
    assert await speech.say("Why?") is None


async def test_a_session_cannot_speak_without_end(
    ledger: Ledger, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(room_speech, "MAX_CHARACTERS", 10)
    speech = build(ledger)
    assert await speech.say("Ten chars.") is not None
    assert await speech.say("More.") is None


async def test_what_was_said_never_reaches_the_ledger(ledger: Ledger, engine: AsyncEngine) -> None:
    speech = build(ledger)
    heard: list[str] = []
    said = await speech.hear(pieces(loud(3)), heard.append, 60)
    assert said is not None
    assert said[0].text.startswith("I think this is")
    assert heard[-1].startswith("I think")
    [(feature, step, status, seconds, result)] = await ledgered(engine)
    assert (feature, step, status, seconds) == ("speaking-listen", "listen", "SUCCEEDED", 3)
    assert "think" not in result


async def test_listening_that_fails_can_be_repeated(ledger: Ledger, engine: AsyncEngine) -> None:
    speech = build(ledger, {"listen": [ProviderUnclear("ServiceError")]})
    assert await speech.hear(pieces(loud(2)), lambda _: None, 60) is None
    again = await speech.again(loud(2))
    assert again is not None
    assert [row[1:4] for row in await ledgered(engine)] == [
        ("listen", "UNKNOWN", None),
        ("again", "SUCCEEDED", 2),
    ]


ANSWERED = Answered(question="Why?", answer="Because I like it.", asked=["Why?"])


async def test_a_follow_up_question(ledger: Ledger) -> None:
    speech = build(
        ledger, llm={"gpt-5.4-mini": [LlmReply('{"question": " Since\\nwhen? "}', 1, 1)]}
    )
    assert await speech.follow_up(ANSWERED) == "Since when?"
    assert await speech.follow_up(ANSWERED) == SAMPLE
    assert await speech.follow_up(ANSWERED.model_copy(update={"asked": ["Why?", SAMPLE]})) is None


async def test_a_session_asks_at_most_eight(ledger: Ledger) -> None:
    speech = build(ledger)
    asked = [await speech.follow_up(ANSWERED) for _ in range(9)]
    assert asked == [SAMPLE] * 8 + [None]


async def test_no_question_is_no_trouble(ledger: Ledger, engine: AsyncEngine) -> None:
    bad = LlmReply("no JSON", 1, 1)
    speech = build(ledger, llm={"gpt-5.4-mini": [bad], "@cf/openai/gpt-oss-120b": [bad]})
    assert await speech.follow_up(ANSWERED) is None


@pytest.mark.parametrize(
    "question",
    ["Tell me more.", "See **this**?", "<b>Why</b>?", "https://a.b?", "Why?" * 100, "[a](b)?"],
)
def test_only_a_plain_question_is_spoken(question: str) -> None:
    with pytest.raises(ValueError, match="question"):
        read_reply(f'{{"question": "{question}"}}')


def test_a_recording_is_an_mp3_as_long_as_the_answer() -> None:
    sound = recording(loud(2.5))
    # 48 kbit/s.
    assert abs(len(sound) - 2.5 * 6000) < 1500
    with av.open(io.BytesIO(sound), "r") as file:
        samples = sum(frame.samples for frame in file.decode(audio=0))
    assert abs(samples / 16_000 - 2.5) < 0.2


async def test_the_most_a_session_may_cost(ledger: Ledger) -> None:
    """With the list prices of S0. The BAND-76 spec promises less than half a dollar."""
    listening = Decimal(15 * 60) * Decimal("277.777778") / 1_000_000
    speaking = Decimal(room_speech.MAX_CHARACTERS) * 15 / 1_000_000
    assert listening + speaking < Decimal("0.35")
    assert PCM_BYTES_PER_SECOND * 60 * 15 < 30_000_000
