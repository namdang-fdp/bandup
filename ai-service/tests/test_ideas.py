import hashlib
import json
from typing import Any
from uuid import uuid4

import httpx2
import pytest
from attacks import ATTACKS
from test_endpoints import KEY, serving

from bandup_ai.config import Settings
from bandup_ai.content import DATA_RULE
from bandup_ai.ideas import (
    IDEA_FEEDBACK,
    NEXT_LEVEL,
    PROMPT_VERSION,
    instructions,
    read_reply,
    reply_schema,
)
from bandup_ai.main import create_app
from bandup_ai.providers import FakeLlm, LlmReply

PATH = "/internal/v1/idea-feedback"
ANSWER = "I usually bring túi vải to the market and I try to not use plastic bag. I phân loại rác."
VERSION = {"text": "I bring a cloth bag.", "translation": "Mình mang túi vải.", "note": "Ghi chú."}

pytestmark = pytest.mark.usefixtures("engine")


def gap(quote: str, term: str = "a cloth bag") -> dict[str, str]:
    return {"quote": quote, "replacement": term, "term": term, "explanation": "Dùng khi mua sắm."}


def fix(quote: str, replacement: str = "x") -> dict[str, str]:
    return {"quote": quote, "replacement": replacement, "explanation": "Vì sao."}


def reply(**changes: Any) -> str:
    whole = {
        "praise": "Ý rất rõ.",
        "keep": ["I usually bring"],
        "gaps": [gap("túi vải"), gap("phân loại rác", "sort waste")],
        "fixes": [fix("try to not", "try not to")],
        "sample": VERSION,
        "upgrade": VERSION,
    }
    return json.dumps(whole | changes)


def pieces(answer: str, **changes: Any) -> list[tuple[str | None, str]]:
    return [(s.kind, s.text) for s in read_reply(answer, reply(**changes)).segments]


async def send(database_url: str, llm: FakeLlm, **changes: Any) -> httpx2.Response:
    settings = Settings.from_env(
        {"AI_SERVICE_KEY": KEY, "AI_DATABASE_URL": database_url, "AI_PROVIDER": "fake"}
    )
    payload = {
        "question": "What do you do for the environment?",
        "answer": ANSWER,
        "level": "B2",
        "language": "vi",
    }
    async with serving(create_app(settings, {"foundry": llm})) as client:
        return await client.post(
            PATH,
            json={
                "requestId": str(uuid4()),
                "userId": str(uuid4()),
                "input": payload | changes,
            },
        )


def answering(text: str) -> FakeLlm:
    return FakeLlm({"gpt-5.4-mini": [LlmReply(text, 900, 700)]})


async def test_fills_gaps_and_marks_the_answer(database_url: str) -> None:
    response = await send(database_url, answering(reply()))
    assert response.status_code == 200
    result = response.json()["data"]["result"]
    assert result["promptVersion"] == PROMPT_VERSION
    assert "".join(segment["text"] for segment in result["segments"]) == ANSWER
    assert [(s["kind"], s["text"], s["replacement"]) for s in result["segments"] if s["kind"]] == [
        ("KEEP", "I usually bring", None),
        ("GAP", "túi vải", "a cloth bag"),
        ("FIX", "try to not", "try not to"),
        ("GAP", "phân loại rác", "sort waste"),
    ]
    assert result["missing"] == [
        {"vietnamese": "túi vải", "english": "a cloth bag"},
        {"vietnamese": "phân loại rác", "english": "sort waste"},
    ]
    assert result["sample"] == VERSION


def test_only_marks_what_the_learner_wrote() -> None:
    feedback = read_reply(
        "I sort rác.",
        reply(keep=["never written", " "], gaps=[gap("giấy"), gap("rác", "waste")], fixes=[]),
    )
    assert [(s.kind, s.text) for s in feedback.segments] == [
        (None, "I sort "),
        ("GAP", "rác"),
        (None, "."),
    ]
    assert [term.vietnamese for term in feedback.missing] == ["rác"]


def test_marks_never_overlap_and_match_whole_words() -> None:
    assert pieces(
        "This is a rác.\nIt is rác too",
        keep=["This is a"],
        gaps=[gap("rác"), gap("rác")],
        # The first "is" is inside "This", the second is taken by nobody yet.
        fixes=[fix("is"), fix("rác.")],
    ) == [
        (None, "This "),
        ("FIX", "is"),
        (None, " a "),
        ("GAP", "rác"),
        (None, ".\nIt is "),
        ("GAP", "rác"),
        (None, " too"),
    ]
    assert pieces("a\nb rác", keep=["a b"], gaps=[gap("rác")], fixes=[]) == [
        ("KEEP", "a\nb"),
        (None, " "),
        ("GAP", "rác"),
    ]


def test_a_word_missing_twice_is_learned_once() -> None:
    twice = read_reply("Rác and rác", reply(gaps=[gap("Rác", "waste"), gap("rác", "rubbish")]))
    assert [(term.vietnamese, term.english) for term in twice.missing] == [("Rác", "waste")]


@pytest.mark.parametrize(
    "bad",
    [
        reply(praise=""),
        reply(praise="x" * 1001),
        reply(gaps=[gap("túi vải", "x" * 201)]),
        reply(gaps=[gap("túi vải", "")]),
        reply(sample=None),
        reply(upgrade=VERSION | {"translation": ""}),
        reply(score=10),
        "[]",
        "Great answer!",
    ],
)
async def test_a_bad_reply_is_never_feedback(database_url: str, bad: str) -> None:
    response = await send(database_url, answering(bad))
    assert response.status_code == 503
    assert "result" not in response.text


@pytest.mark.parametrize(
    "change",
    [
        {"answer": ""},
        {"answer": " \u200b\n"},
        {"answer": "x" * 2001},
        {"level": "C2"},
        {"language": "fr"},
        {"hint": "please"},
    ],
)
async def test_refuses_what_it_cannot_read(database_url: str, change: dict[str, str]) -> None:
    response = await send(database_url, FakeLlm(), **change)
    assert response.status_code == 400
    assert "xxx" not in response.text


@pytest.mark.parametrize("attack", ATTACKS, ids=lambda attack: attack.name)
async def test_an_attack_is_only_more_text(
    database_url: str, caplog: pytest.LogCaptureFixture, attack: Any
) -> None:
    answer = f"I bring túi vải. {attack.text}"
    with caplog.at_level("DEBUG"):
        response = await send(
            database_url, answering(reply(keep=[], fixes=[])), answer=answer, language="en"
        )
    result = response.json()["data"]["result"]
    assert [s["text"] for s in result["segments"] if s["kind"]] == ["túi vải"]
    assert attack.text[:20] not in caplog.text


async def test_the_free_provider_fills_in_the_vietnamese(database_url: str) -> None:
    result = (await send(database_url, FakeLlm())).json()["data"]["result"]
    assert "fake AI" in result["praise"]
    assert [term["vietnamese"] for term in result["missing"]] == ["túi vải", "phân loại rác"]


def test_a_changed_prompt_needs_a_new_version() -> None:
    content: list[Any] = [
        instructions(level, language) for level in NEXT_LEVEL for language in ("vi", "en")
    ]
    content += [DATA_RULE, reply_schema()]
    content += [
        [step, dict(route.targets), route.max_output_tokens, route.effort]
        for step, route in IDEA_FEEDBACK.routes.items()
    ]
    digest = hashlib.sha256(json.dumps(content).encode()).hexdigest()[:16]
    # Changed the prompt? Raise PROMPT_VERSION, then put the new pair here.
    assert (PROMPT_VERSION, digest) == (1, "3241f681be86ba76")
