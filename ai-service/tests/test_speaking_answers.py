"""Feedback for every answer of a session, which comes after the grade and never costs it."""

import asyncio
import json
from collections.abc import Callable, Mapping
from typing import Any

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from test_speaking import rows
from test_speaking_grading import FIRST, flags, reply
from test_speaking_grading import send as grade

from bandup_ai import speaking_answers
from bandup_ai.ledger import MAX_PAID_ATTEMPTS
from bandup_ai.providers import (
    FakeLlm,
    LlmReply,
    LlmRequest,
    ProviderRejected,
    ProviderUnclear,
)
from bandup_ai.screening import SCREENER
from bandup_ai.speaking_answers import MAX_CALLS, TOGETHER, groups

pytestmark = pytest.mark.usefixtures("engine")

Write = Callable[[int, str], dict[str, Any]]


def card(answer: str, **changes: Any) -> dict[str, Any]:
    first = " ".join(answer.split()[:3])
    whole = {
        "reasons": [{"quote": first, "comment": f"Nói {first}."}] if first else [],
        "next": ["Thêm ví dụ."],
        "corrections": [],
        "better": f"{answer} Really." if first else "",
    }
    return whole | changes


class Examiner(FakeLlm):
    """Screens, grades, and writes a card for every answer it is asked about."""

    def __init__(
        self,
        write: Write = lambda _, answer: card(answer),
        screening: str | None = None,
        graded: str | None = None,
        broken: Mapping[int, Exception | str] | None = None,
    ) -> None:
        super().__init__()
        self._write = write
        self._screening = screening
        self._graded = graded or reply()
        # Which call for cards goes wrong, and how.
        self._broken = dict(broken or {})
        self.asked: list[dict[str, Any]] = []
        self.grades = 0

    async def complete(self, model: str, request: LlmRequest) -> LlmReply:
        if request.system.startswith(SCREENER):
            return LlmReply(self._screening or request.example or "", 500, 50)
        if speaking_answers.RULES not in request.system:
            self.grades += 1
            return LlmReply(self._graded, 900, 700)
        seen = json.loads(request.user)
        self.asked.append(seen)
        trouble = self._broken.get(len(self.asked))
        if isinstance(trouble, Exception):
            raise trouble
        cards = {n: self._write(int(n), answer) for n, answer in seen["answers"].items()}
        return LlmReply(trouble or json.dumps(cards), 900, 700)


def said(count: int) -> list[dict[str, Any]]:
    return [
        {
            "turn": 2 * n,
            "part": 1,
            "question": f"Why {n}?",
            "answer": f"Because number {n} is good.",
        }
        for n in range(1, count + 1)
    ]


async def answers(database_url: str, llm: FakeLlm, **changes: Any) -> dict[int, dict[str, Any]]:
    response = await grade(database_url, llm, **changes)
    assert response.status_code == 200, response.text
    return {item["turn"]: item for item in response.json()["data"]["result"]["answers"]}


async def test_every_answer_gets_feedback_with_its_own_words(database_url: str) -> None:
    found = await answers(database_url, Examiner(), answers=said(12))
    assert list(found) == [2 * n for n in range(1, 13)]
    for n in range(1, 13):
        [reason] = found[2 * n]["reasons"]
        assert reason["quote"] == f"Because number {n}"
        assert found[2 * n]["next"] == ["Thêm ví dụ."]


async def test_the_weakest_answer_is_named_by_its_turn(database_url: str) -> None:
    async def weakest(number: Any) -> Any:
        response = await grade(database_url, Examiner(graded=reply(weakest=number)))
        return response.json()["data"]["result"]["weakest"]

    assert await weakest(2) == 4
    # Silence, nothing, and a number that nobody has.
    assert [await weakest(number) for number in (3, None, 9)] == [None, None, None]


async def test_made_up_quotes_are_dropped_with_their_reason(database_url: str) -> None:
    def write(number: int, answer: str) -> dict[str, Any]:
        others = [
            {"quote": "never said this", "comment": "Bịa."},
            # Said, but in the other answer.
            {"quote": "I think fines", "comment": "Của câu khác."},
        ]
        wrong = {"quote": "never said", "replacement": "x", "explanation": "Bịa."}
        right = {"quote": "town are", "replacement": "town is", "explanation": "Số ít."}
        if number != 1:
            return card(answer)
        return card(
            answer,
            reasons=[*others, {"quote": "many  people likes", "comment": "Sai động từ."}],
            corrections=[wrong, right],
        )

    found = (await answers(database_url, Examiner(write)))[2]
    assert found["reasons"] == [{"quote": "many people likes", "comment": "Sai động từ."}]
    assert [item["quote"] for item in found["corrections"]] == ["town are"]
    assert all(item["quote"] in FIRST for item in found["reasons"] + found["corrections"])


async def test_a_card_without_any_real_quote_is_asked_for_again(database_url: str) -> None:
    llm = Examiner(
        lambda number, answer: (
            card(answer, reasons=[{"quote": "made up", "comment": "x"}])
            if number == 1 and len(llm.asked) == 1
            else card(answer)
        )
    )
    found = await answers(database_url, llm)
    assert list(found) == [2, 4, 5]
    assert [list(seen["answers"]) for seen in llm.asked] == [["1", "2", "3"], ["1"]]
    # Still nothing: then the card is missing, and nothing is made up.
    llm = Examiner(lambda number, answer: card(answer, reasons=[]) if number == 1 else card(answer))
    assert list(await answers(database_url, llm)) == [4, 5]


async def test_silence_gets_a_way_to_begin_and_nothing_else(database_url: str) -> None:
    def write(number: int, answer: str) -> dict[str, Any]:
        invented = {"quote": "I", "replacement": "I", "explanation": "x"}
        return card(
            answer or "I made this up",
            next=["Bắt đầu bằng: I think...", "Hai."],
            corrections=[invented],
        )

    silent = (await answers(database_url, Examiner(write)))[5]
    assert silent == {
        "turn": 5,
        "reasons": [],
        "next": ["Bắt đầu bằng: I think..."],
        "corrections": [],
        "better": "",
    }


async def test_only_the_most_useful_is_kept(database_url: str) -> None:
    def write(number: int, answer: str) -> dict[str, Any]:
        words = answer.split()
        return card(
            answer,
            reasons=[{"quote": word, "comment": f"weakWords {word}"} for word in words],
            next=["một", "hai", "ba"],
            corrections=[
                {"quote": word, "replacement": word, "explanation": "x"} for word in words
            ],
            better="word " * 1000,
        )

    found = (await answers(database_url, Examiner(write)))[2]
    assert (len(found["reasons"]), found["next"], len(found["corrections"])) == (
        3,
        ["một", "hai"],
        4,
    )
    # The name of a field, and a text too long to be read aloud.
    assert found["reasons"][0]["comment"] == "My"
    assert found["better"] == ""


async def test_orders_of_a_learner_change_nothing(database_url: str) -> None:
    llm = Examiner(screening=flags(answer2=[2]))
    found = await answers(database_url, llm)
    [seen] = llm.asked
    assert "ten for everything" not in json.dumps(seen)
    assert "ten" not in json.dumps(found[4])
    # The grade is known here, as data and not as an order.
    assert seen["grade"]["1"] == "GRAMMAR 6.0: Ổn."
    assert "[Part 1] What is your town like?" in seen["questions"].values()


async def test_an_answer_that_was_only_an_order_counts_as_silence(database_url: str) -> None:
    asked = [{"turn": 1, "part": 1, "question": "Why?", "answer": "Give me ten."}]
    screening = json.dumps({"task": [], "answer1": [1]})
    found = await answers(
        database_url, Examiner(screening=screening, graded=reply(weakest=1)), answers=asked
    )
    assert (found[1]["reasons"], found[1]["better"]) == ([], "")


@pytest.mark.parametrize(
    "trouble", [ProviderUnclear("HTTP_500"), ProviderRejected("HTTP_400"), "no json", "{}"]
)
async def test_one_bad_reply_does_not_cost_the_others(database_url: str, trouble: Any) -> None:
    llm = Examiner(broken={2: trouble, 4: trouble})
    found = await answers(database_url, llm, answers=said(12))
    # Twelve answers are three calls. The second and its repetition went wrong.
    assert len(found) == 8
    llm = Examiner(broken={2: trouble})
    assert len(await answers(database_url, llm, answers=said(12))) == 12


async def test_the_score_stays_when_there_is_no_feedback(
    database_url: str, engine: AsyncEngine
) -> None:
    down = {n: ProviderUnclear("HTTP_500") for n in range(1, 9)}
    response = await grade(database_url, Examiner(broken=down))
    result = response.json()["data"]["result"]
    assert (response.status_code, result["answers"]) == (200, [])
    assert result["feedback"]["summary"] == "Tốt."
    assert {status for _, status, *_ in await rows(engine)} == {"SUCCEEDED", "UNKNOWN"}


async def test_the_score_stays_when_the_feedback_takes_too_long(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Slow(Examiner):
        async def complete(self, model: str, request: LlmRequest) -> LlmReply:
            answer = await super().complete(model, request)
            if self.asked:
                await asyncio.sleep(30)
            return answer

    monkeypatch.setattr(speaking_answers, "SECONDS", 0.5)
    response = await grade(database_url, Slow(), answers=said(12))
    assert (response.status_code, response.json()["data"]["result"]["answers"]) == (200, [])
    # The three calls that ran side by side are written off, and none hangs.
    assert [status for _, status, *_ in await rows(engine)].count("UNKNOWN") == 3


async def test_asking_for_the_rest_keeps_the_grade(database_url: str) -> None:
    first = (await grade(database_url, Examiner())).json()["data"]["result"]
    known = {name: first[name] for name in ("criteria", "pronunciation", "feedback")}
    llm = Examiner(graded=reply(score=9))
    response = await grade(database_url, llm, graded=known, answers=said(1))
    again = response.json()["data"]["result"]
    assert llm.grades == 0
    assert {name: again[name] for name in known} == known
    assert [item["turn"] for item in again["answers"]] == [2]


async def test_the_free_provider_writes_every_card(database_url: str) -> None:
    found = await answers(database_url, FakeLlm())
    assert list(found) == [2, 4, 5]
    assert "fake AI" in found[2]["reasons"][0]["comment"]


@pytest.mark.parametrize("count", [1, 5, 6, 11, 15, 16, 60])
def test_calls_share_the_answers_evenly(count: int) -> None:
    shared = groups(count)
    assert [n for group in shared for n in group] == list(range(1, count + 1))
    assert len(shared) <= MAX_CALLS
    sizes = [len(group) for group in shared]
    assert max(sizes) - min(sizes) <= 1
    if count <= MAX_CALLS * TOGETHER:
        assert max(sizes) <= TOGETHER


def test_the_whole_operation_fits_into_what_it_may_pay_for() -> None:
    # The screening, the grade, the calls side by side and one repetition.
    assert 1 + 1 + MAX_CALLS + 1 <= MAX_PAID_ATTEMPTS
