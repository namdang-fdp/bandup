import asyncio
from dataclasses import replace
from typing import Any, cast

import pytest
from room_doubles import (
    FAST,
    UNREACHABLE,
    Browser,
    Media,
    Speech,
    Spring,
    loud,
    part,
    plan,
    question,
)

from bandup_ai.media import MediaStore
from bandup_ai.providers import PCM_BYTES_PER_SECOND
from bandup_ai.room import backend
from bandup_ai.room.machine import Pace, Reason, Room
from bandup_ai.room.protocol import About, Close, ProtocolError
from bandup_ai.room.script import Card, Part, Plan, Turn


class Visit:
    def __init__(self, script: Plan, pace: Pace = FAST, **browser: Any) -> None:
        self.spring, self.speech, self.media = Spring(), Speech(), Media()
        self.room = Room(script, self.spring, self.speech, cast(MediaStore, self.media), pace)
        self.browser = Browser(self.room, **browser)
        self.run = asyncio.create_task(self.room.run())

    async def ends(self) -> Reason:
        async with asyncio.timeout(10):
            reason = await self.run
            await self.room.settle(reason)
        return reason


@pytest.fixture(autouse=True)
def impatient(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(backend, "PAUSES", (0.001,) * 5)
    monkeypatch.setattr(backend.insist, "__defaults__", ((0.001,) * 5,))


async def test_an_exam_from_the_first_question_to_the_last_word() -> None:
    card = Card(title="Situation", text="Too much rubbish.", options=["Bins", "Fines"])
    second = question("Which is best?", prepare=10)
    script = plan(
        part(1, Turn(say="Hello."), question("Where do you live?"), question("Why?")),
        Part(number=2, code="SPEAKING_PART_2", seconds=240, card=card, turns=[second]),
    )
    visit = Visit(script)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.COMPLETED

    kinds = [message["type"] for message in visit.browser.told]
    asked = ["say", "listen", "over"]
    assert kinds == [
        *("sync", "part", "say", *asked, *asked),
        *("part", "say", "prepare", "listen", "over", "say", "end"),
    ]
    assert [message["seq"] for message in visit.browser.told] == list(range(1, len(kinds) + 1))
    assert visit.browser.of("part")[1]["part"]["card"]["options"] == ["Bins", "Fines"]
    assert visit.browser.closed is Close.DONE

    # Each is stored on its own, so a short one may arrive first.
    first, why, best = sorted(visit.spring.answers, key=lambda answer: answer.turn)
    assert (first.turn, first.part, first.question) == (2, "SPEAKING_PART_1", "Where do you live?")
    assert (best.part, best.question_id) == ("SPEAKING_PART_2", second.question_id)
    assert why.phrases is not None
    assert [phrase.text for phrase in why.phrases] == ["I think so"]
    assert all(answer.recorded for answer in visit.spring.answers)
    assert sorted(visit.media.files) == ["http://media/2", "http://media/3", "http://media/4"]
    assert visit.media.files["http://media/2"][:2] in (b"ID", b"\xff\xf3")
    assert [end.reason for end in visit.spring.ends] == ["COMPLETED"]


async def test_nothing_starts_before_the_learner_is_ready() -> None:
    visit = Visit(plan())
    visit.room.attach(visit.browser)
    await asyncio.sleep(0.05)
    assert [message["type"] for message in visit.browser.told] == ["sync"]
    visit.browser.says("ready")
    await visit.ends()


async def test_an_exam_shows_nobody_what_was_understood() -> None:
    exam, practice = Visit(plan()), Visit(plan(mode="PRACTICE"))
    for visit in (exam, practice):
        visit.room.attach(visit.browser)
        visit.browser.says("ready")
        await visit.ends()
    assert exam.browser.of("heard") == []
    assert practice.browser.of("heard")[0]["text"] == "I think"


async def test_time_ends_an_answer() -> None:
    visit = Visit(plan(part(1, question("Why?", answer=20))), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    listen = await visit.browser.sees("listen")
    assert listen["left"] == 20
    for _ in range(100):  # Without a pause, so only the clock can stop this.
        if visit.browser.of("over"):
            break
        visit.browser.talk(0.2)
        await asyncio.sleep(0.01)
    assert visit.browser.of("over")
    visit.browser.says("leave")
    await visit.ends()


async def test_the_part_ends_in_the_middle_of_its_questions() -> None:
    long = [question(f"Question {n}?", answer=60) for n in range(5)]
    visit = Visit(plan(part(1, *long, seconds=20), part(2, question("Next?"))), talks=0)
    visit.browser.by_hand = True
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    await visit.browser.sees("part", 2)
    # 20 seconds are over: the other four are left out.
    assert not any("Question 1" in message["text"] for message in visit.browser.of("say"))
    visit.browser.says("leave")
    await visit.ends()


async def test_silence_ends_an_answer_after_a_warning() -> None:
    visit = Visit(plan(), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    await visit.browser.sees("listen")
    warning = await visit.browser.sees("silence")
    assert warning["left"] is not None
    visit.browser.talk(0.5)
    assert (await visit.browser.sees("silence", 2))["left"] is None
    await visit.browser.sees("over")
    await visit.browser.sees("say", 2)
    visit.browser.says("played")
    assert await visit.ends() is Reason.COMPLETED
    assert visit.spring.answers[0].phrases


async def test_a_silent_answer_is_kept_without_a_recording() -> None:
    visit = Visit(plan(), talks=0)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.ends()
    [answer] = visit.spring.answers
    assert (answer.phrases, answer.recorded) == ([], False)
    # No microphone, no call.
    assert visit.speech.heard == []


async def test_preparing_can_be_cut_short() -> None:
    visit = Visit(plan(part(1, question("Why?", prepare=100))), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    assert (await visit.browser.sees("prepare"))["left"] == 100
    visit.browser.says("begin")
    await visit.browser.sees("listen")
    visit.browser.says("leave")
    await visit.ends()


async def test_the_session_ends_when_its_time_is_over() -> None:
    questions = [question(f"Question {n}?", answer=5) for n in range(50)]
    visit = Visit(plan(part(1, *questions, seconds=None), seconds=20, mode="PRACTICE"))
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() in (Reason.TIME_UP, Reason.COMPLETED)
    assert len(visit.spring.answers) < 50
    assert visit.browser.of("say")[-1]["text"] == "That is the end."


async def test_who_leaves_in_the_middle_keeps_what_was_said() -> None:
    visit = Visit(plan(), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    await visit.browser.sees("listen")
    visit.browser.talk(1)
    visit.browser.says("leave")
    assert await visit.ends() is Reason.LEFT
    assert visit.browser.of("end")[0]["reason"] == "LEFT"
    [answer] = visit.spring.answers
    assert answer.recorded


# Connections


async def test_an_answer_goes_on_after_a_lost_connection() -> None:
    visit = Visit(plan(), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    await visit.browser.sees("listen")
    visit.browser.talk(4)
    visit.room.detach(visit.browser)
    # Longer than the silence that ends an answer, shorter than the time to come back.
    await asyncio.sleep(0.35)
    again = Browser(visit.room, by_hand=True)
    visit.room.attach(again)
    sync = again.told[0]
    assert (sync["type"], sync["phase"], sync["turn"]) == ("sync", "LISTENING", 1)
    assert 0 < sync["phaseLeft"] < 60
    visit.room.hear(1, bytes(3 * PCM_BYTES_PER_SECOND))
    visit.room.receive(About(type="done", turn=1))
    await again.sees("say")
    again.says("played")
    assert await visit.ends() is Reason.COMPLETED
    assert len(visit.speech.heard[0]) == 7 * PCM_BYTES_PER_SECOND


async def test_the_examiner_repeats_what_nobody_heard() -> None:
    visit = Visit(plan(), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    first = await visit.browser.sees("say")
    visit.room.detach(visit.browser)
    await asyncio.sleep(0.2)
    again = Browser(visit.room)
    visit.room.attach(again)
    assert again.told[1] | {"seq": 0} == first | {"seq": 0}
    assert await visit.ends() is Reason.COMPLETED


async def test_who_stays_away_ends_the_session() -> None:
    visit = Visit(plan(), by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.room.detach(visit.browser)
    assert await visit.ends() is Reason.DISCONNECTED


async def test_a_second_tab_takes_over() -> None:
    visit = Visit(plan(), by_hand=True)
    second = Browser(visit.room)
    visit.room.attach(visit.browser)
    visit.room.attach(second)
    assert visit.browser.closed is Close.REPLACED
    # The first one leaving late changes nothing.
    visit.room.detach(visit.browser)
    second.says("ready")
    assert await visit.ends() is Reason.COMPLETED


async def test_late_messages_change_nothing_and_future_sound_is_refused() -> None:
    visit = Visit(plan(part(1, question("One?"), question("Two?"))))
    visit.room.attach(visit.browser)
    visit.room.hear(0, b"ab")
    with pytest.raises(ProtocolError):
        visit.room.hear(9, b"ab")
    visit.browser.says("ready")
    await visit.ends()


# Trouble


async def test_access_that_is_taken_away_closes_the_room() -> None:
    visit = Visit(plan(), replace(FAST, check=0.05), by_hand=True)
    visit.spring.access = [True, False]
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.REVOKED
    assert visit.browser.closed is Close.REVOKED


async def test_access_that_cannot_be_checked_twice_closes_the_room() -> None:
    visit = Visit(plan(), replace(FAST, check=0.05), by_hand=True)
    visit.spring.access = [UNREACHABLE, True, UNREACHABLE, UNREACHABLE]
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.FAILED
    assert visit.browser.closed is Close.FAILED
    assert visit.spring.access == []


async def test_answers_survive_a_restart_of_spring() -> None:
    visit = Visit(plan(part(1, question("One?"), question("Two?"))))
    visit.spring.trouble = [UNREACHABLE, UNREACHABLE, UNREACHABLE]
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.ends()
    assert sorted(answer.question for answer in visit.spring.answers) == ["One?", "Two?"]
    assert len(visit.spring.ends) == 1


async def test_an_answer_that_was_not_understood_live_is_heard_again() -> None:
    visit = Visit(plan())
    visit.speech.deaf = True
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.ends()
    [answer] = visit.spring.answers
    assert answer.phrases is not None
    assert answer.phrases[0].text == "I think so too"
    assert len(visit.speech.batches[0]) == PCM_BYTES_PER_SECOND


async def test_without_a_voice_the_question_is_still_there_to_read() -> None:
    visit = Visit(plan())
    visit.speech.mute = True
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.COMPLETED
    say = visit.browser.of("say")[0]
    assert (say["text"], say["audio"], say["visemes"]) == ("What do you do?", None, [])


async def test_a_mistake_in_the_room_is_not_the_learners_fault(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    async def broken(_: str) -> None:
        raise RuntimeError("quotes the learner")

    visit = Visit(plan())
    monkeypatch.setattr(visit.speech, "say", broken)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.FAILED
    assert "quotes" not in caplog.text


# Practice


async def test_practice_asks_more_about_an_answer() -> None:
    visit = Visit(plan(part(1, question("Why?"), question("Where?")), mode="PRACTICE"))
    visit.speech.follow_ups = ["Really?", "Since when?", "And here?", None]
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.ends()
    # At most two for each question.
    assert visit.speech.spoken == [
        "Why?",
        "Really?",
        "Since when?",
        "Where?",
        "And here?",
        "That is the end.",
    ]
    assert [answer.follow_up for answer in visit.spring.answers] == [False, True, True, False, True]
    assert visit.speech.answered[1].asked == ["Why?", "Really?"]
    assert visit.speech.answered[0].answer == "I think so"


async def test_practice_goes_on_when_nobody_can_think_of_a_question() -> None:
    visit = Visit(plan(part(1, question("Why?"), question("Where?")), mode="PRACTICE"))
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    assert await visit.ends() is Reason.COMPLETED
    assert visit.speech.spoken == ["Why?", "Where?", "That is the end."]


async def listening(mode: str = "PRACTICE", pace: Pace = FAST, answer: int = 60) -> Visit:
    """At the first question, with the learner about to speak."""
    script = plan(part(1, question("Why?", answer=answer)), mode=mode)
    visit = Visit(script, pace, by_hand=True)
    visit.room.attach(visit.browser)
    visit.browser.says("ready")
    await visit.browser.sees("say")
    visit.browser.says("played")
    await visit.browser.sees("listen")
    return visit


@pytest.mark.parametrize("mode", ["PRACTICE", "EXAM"])
async def test_the_examiner_repeats_a_question(mode: str) -> None:
    visit = await listening(mode)
    visit.browser.talk(0.4)
    visit.browser.says("repeat")
    again = await visit.browser.sees("say", 2)
    first = visit.browser.of("say")[0]
    assert (again["turn"], again["take"], again["text"]) == (first["turn"], 2, "Why?")
    # Sound from the loudspeaker is not an answer.
    visit.room.hear(again["turn"], loud(0.3))
    visit.browser.says("played")
    listen = await visit.browser.sees("listen", 2)
    assert listen["turn"] == first["turn"]
    # In an exam the time to answer went on.
    assert (listen["left"] < visit.browser.of("listen")[0]["left"]) is True
    visit.browser.talk(0.2)
    visit.browser.says("done")
    await visit.browser.sees("over")
    visit.browser.says("leave")
    await visit.ends()
    [answer] = visit.spring.answers
    assert answer.question == "Why?"
    # The examiner and the learner never use Azure at the same time.
    assert [len(piece) for piece in visit.speech.heard] == [len(loud(0.4)), len(loud(0.2))]
    assert answer.phrases is not None
    assert [phrase.offset_ms for phrase in answer.phrases] == [0, 400]
    assert [phrase.words[0].offset_ms for phrase in answer.phrases] == [0, 400]


async def test_a_question_in_easier_words() -> None:
    visit = await listening()
    visit.browser.says("explain")
    assert (await visit.browser.sees("think"))["turn"] == 1
    assert (await visit.browser.sees("say", 2))["text"] == "In other words, why?"
    visit.browser.says("played")
    await visit.browser.sees("listen", 2)
    # Nobody could think of other words.
    visit.speech.easier = None
    visit.browser.says("explain")
    assert (await visit.browser.sees("say", 3))["text"] == "Why?"
    visit.browser.says("leave")
    await visit.ends()
    assert visit.spring.answers[0].question == "Why?"


async def test_an_exam_explains_nothing_and_does_not_wait() -> None:
    visit = await listening("EXAM")
    visit.browser.says("hold")
    visit.browser.says("explain")
    assert (await visit.browser.sees("say", 2))["text"] == "Why?"
    assert visit.browser.of("think") == visit.browser.of("held") == []
    visit.browser.says("leave")
    await visit.ends()


async def test_the_clock_of_an_answer_can_wait() -> None:
    visit = await listening(answer=20)
    visit.browser.says("hold")
    held = await visit.browser.sees("held")
    assert held["on"] is True
    visit.browser.talk(0.5)
    # Longer than the answer and the longest silence.
    await asyncio.sleep(30 * FAST.second)
    assert visit.browser.of("over") == visit.browser.of("silence") == []
    # A page that comes back knows that it waits.
    visit.room.attach(visit.browser)
    assert visit.browser.of("sync")[-1]["held"] is True
    visit.browser.says("go on")
    assert (await visit.browser.sees("held", 2))["left"] > 10
    visit.browser.talk(0.2)
    visit.browser.says("done")
    await visit.browser.sees("over")
    visit.browser.says("leave")
    await visit.ends()
    # Nothing was heard while it waited.
    assert len(visit.speech.heard[0]) == len(loud(0.2))
    assert visit.spring.answers[0].seconds == 0.2


async def test_nobody_keeps_the_room_by_waiting() -> None:
    visit = await listening(pace=replace(FAST, hold=5 * FAST.second))
    visit.browser.says("hold")
    assert (await visit.browser.sees("held", 2))["on"] is False
    visit.browser.says("hold")
    await asyncio.sleep(0.02)
    assert len(visit.browser.of("held")) == 2
    visit.browser.says("leave")
    await visit.ends()
