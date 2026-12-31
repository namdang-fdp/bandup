"""What saved words mean, from the request to the ledger."""

import json
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import AsyncEngine
from test_listening import attempts, service

from bandup_ai import words
from bandup_ai.providers import LlmReply, ProviderUnavailable
from bandup_ai.words import WordMeanings, WordMeaningsInput, pronounced

pytestmark = pytest.mark.usefixtures("engine")

CLOUDFLARE, FOUNDRY = "@cf/openai/gpt-oss-120b", "gpt-5.4-mini"
WORDS = [
    {"word": "tide", "sentence": "The tide turns twice a day."},
    {"word": "zzgull", "sentence": "A zzgull sleeps."},
]
TIDE = {"meaning": "thuỷ triều", "partOfSpeech": "noun"}
GULL = {"meaning": "chim biển", "partOfSpeech": "noun"}


def reply(entries: dict[str, Any]) -> LlmReply:
    return LlmReply(json.dumps(entries), 1, 1)


def test_the_sample_survives_a_round_trip() -> None:
    sample = json.loads((Path(__file__).parent / "contract" / "word-meanings.json").read_text())
    for key, model in (("input", WordMeaningsInput), ("result", WordMeanings)):
        read = model.model_validate(sample[key])
        assert read.model_dump(mode="json", by_alias=True) == sample[key]


def test_a_phrase_is_spoken_only_when_every_word_is_known() -> None:
    assert pronounced(["Tide,", "the coast", "well-known", "zzgull", "the zzgull", "–"]) == [
        "taɪd",
        "ðə koʊst",
        "wel noʊn",
        None,
        None,
        None,
    ]


async def test_meanings_keep_the_order_of_the_words(
    database_url: str, engine: AsyncEngine, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO")
    request = uuid4()
    models = {CLOUDFLARE: [reply({"2": GULL, "1": TIDE})]}
    async with service(database_url, llm=models) as running:
        first = await running.post("word-meanings", {"words": WORDS}, request)
        again = await running.post("word-meanings", {"words": WORDS}, request)
    assert first.status_code == 200, first.text
    assert first.json()["data"]["result"] == {
        "meanings": [TIDE | {"ipa": "taɪd"}, GULL | {"ipa": None}]
    }
    # The same request is paid once.
    assert again.json() == first.json()
    assert await attempts(engine) == [("explain", "SUCCEEDED", 1)]
    ours = "".join(r.getMessage() for r in caplog.records if r.name.startswith("bandup"))
    assert ours
    assert not any(secret in ours for secret in ("tide", "zzgull", "triều"))


@pytest.mark.parametrize(
    "bad",
    [
        LlmReply("nonsense", 1, 1),
        reply({"1": TIDE}),
        reply({"1": TIDE, "2": GULL | {"meaning": " "}}),
        reply({"1": TIDE, "2": GULL | {"partOfSpeech": "thing"}}),
        reply({"1": TIDE, "2": GULL, "3": GULL}),
        ProviderUnavailable("HTTP_429"),
    ],
    ids=["nonsense", "one missing", "one empty", "unknown kind", "one too many", "busy"],
)
async def test_the_next_model_answers_when_the_first_cannot(database_url: str, bad: Any) -> None:
    models = {CLOUDFLARE: [bad], FOUNDRY: [reply({"1": TIDE, "2": GULL})]}
    async with service(database_url, llm=models) as running:
        data = (await running.post("word-meanings", {"words": WORDS})).json()["data"]
    assert data["provider"] == "foundry"
    assert [one["meaning"] for one in data["result"]["meanings"]] == ["thuỷ triều", "chim biển"]


@pytest.mark.parametrize(
    ("entries", "status"),
    [
        ([], 400),
        (WORDS[:1] * 30, 200),
        (WORDS[:1] * 31, 400),
        ([{"word": "a" * 81, "sentence": ""}], 400),
        ([{"word": "a", "sentence": "a" * 501}], 400),
        ([{"word": "a", "sentence": "", "name": "Lan"}], 400),
    ],
    ids=["none", "most", "too many", "long word", "long sentence", "more than asked"],
)
async def test_the_size_of_a_request(database_url: str, entries: Any, status: int) -> None:
    async with service(database_url) as running:
        response = await running.post("word-meanings", {"words": entries})
    assert response.status_code == status


def test_the_backend_waits_long_enough() -> None:
    assert sum(words.EXPLAIN.targets.values()) < words.WORD_MEANINGS.deadline == 70
