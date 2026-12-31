"""What the words a learner saved while reading mean, each in its own sentence (BAND-131)."""

import asyncio
import json
from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Request
from pydantic import ConfigDict, Field, TypeAdapter

from bandup_ai.api import internal_router, ok
from bandup_ai.content import Untrusted
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.pronunciation import ipa, sounds
from bandup_ai.routes import SMALL, ApiModel, UserRequest

# The learner looks at the page for a minute.
EXPLAIN = Route(dict(zip(SMALL, (25, 30), strict=True)), 4000, "low")

EXPLAINER = """\
You explain English words to Vietnamese learners who met them while reading.
"words" is an object of numbered words or phrases, and "sentences" has under the same number the
sentence that each stands in. Answer with an object that has the same numbers. Give for each word:
- "meaning": what it means in that sentence, in Vietnamese, as a short dictionary entry of at most
  twelve words. Not a translation of the sentence, no English and no notes.
- "partOfSpeech": what it is in that sentence. Several words that are none of the others are a
  "phrase".
"""

PartOfSpeech = Literal[
    "noun",
    "verb",
    "adjective",
    "adverb",
    "pronoun",
    "preposition",
    "conjunction",
    "determiner",
    "phrase",
]


class SavedWord(ApiModel):
    word: Annotated[str, Field(min_length=1, max_length=80)]
    sentence: Annotated[str, Field(max_length=500)]


class WordMeaningsInput(ApiModel):
    words: Annotated[list[SavedWord], Field(min_length=1, max_length=30)]


class _Explained(ApiModel):
    meaning: Annotated[str, Field(min_length=1, max_length=300, pattern=r"\S")]
    part_of_speech: PartOfSpeech


class WordMeaning(_Explained):
    model_config = ConfigDict(validate_by_name=True)

    # None when a word of it is not in the dictionary.
    ipa: str | None


class WordMeanings(ApiModel):
    model_config = ConfigDict(validate_by_name=True)

    # One per word, in the same order.
    meanings: list[WordMeaning]


_Answer = TypeAdapter(dict[str, _Explained])


def pronounced(phrases: list[str]) -> list[str | None]:
    """The dictionary knows single words, so a phrase needs all of its own."""
    parts = [phrase.replace("-", " ").split() for phrase in phrases]
    found = iter(sounds([word for words in parts for word in words]))
    spoken = [[next(found) for _ in words] for words in parts]
    return [
        " ".join(ipa(word) for word in words if word) if words and all(words) else None
        for words in spoken
    ]


async def _explain(steps: Steps, payload: WordMeaningsInput) -> WordMeanings:
    saved = dict(enumerate(payload.words, 1))
    names = [str(number) for number in saved]

    def read(reply: str) -> dict[str, _Explained]:
        explained = _Answer.validate_json(reply)
        if explained.keys() != set(names):
            raise ValueError("other words than asked")
        return explained

    entry: dict[str, Any] = {
        "type": "object",
        "properties": {
            "meaning": {"type": "string"},
            "partOfSpeech": {"type": "string", "enum": list(get_args(PartOfSpeech))},
        },
        "required": ["meaning", "partOfSpeech"],
        "additionalProperties": False,
    }
    schema: dict[str, Any] = {
        "type": "object",
        "properties": dict.fromkeys(names, entry),
        "required": names,
        "additionalProperties": False,
    }
    example = json.dumps(
        dict.fromkeys(names, {"meaning": "nghĩa mẫu của AI giả", "partOfSpeech": "noun"})
    )
    content = {
        "words": Untrusted({number: one.word for number, one in saved.items()}),
        "sentences": Untrusted({number: one.sentence for number, one in saved.items()}),
    }
    explained = await steps.llm("explain", EXPLAINER, content, read, schema, example)
    spoken = await asyncio.to_thread(pronounced, [one.word for one in payload.words])
    return WordMeanings(
        meanings=[
            WordMeaning(
                meaning=explained[number].meaning,
                part_of_speech=explained[number].part_of_speech,
                ipa=sound,
            )
            for number, sound in zip(names, spoken, strict=True)
        ]
    )


# The backend waits 85 seconds.
WORD_MEANINGS = UseCase(
    feature="word-meanings", deadline=70.0, routes={"explain": EXPLAIN}, run=_explain
)


class WordMeaningsRequest(UserRequest):
    input: WordMeaningsInput


def words_router() -> APIRouter:
    router = internal_router()

    @router.post("/word-meanings")
    async def explain(request: Request, body: WordMeaningsRequest) -> dict[str, Any]:
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(WORD_MEANINGS, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
