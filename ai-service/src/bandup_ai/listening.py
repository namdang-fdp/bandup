"""What backend and this service say to each other about sentence practice (BAND-85).

The samples in tests/contract are read by the tests of both sides.
"""

from typing import Annotated, Literal

from pydantic import AfterValidator, ConfigDict, Field

from bandup_ai.routes import Accounts, ApiModel

Word = Annotated[str, Field(min_length=1, max_length=100)]
Score = Annotated[int, Field(ge=0, le=100)]
Milliseconds = Annotated[int, Field(ge=0)]

# A signed link is new on every retry, so it must not be part of the fingerprint of a request.
MediaUrl = Annotated[str, Field(min_length=1, max_length=4000, exclude=True)]


class _Reply(ApiModel):
    model_config = ConfigDict(validate_by_name=True)


class Sentence(ApiModel):
    text: Annotated[str, Field(min_length=1, max_length=2000)]
    # The backend decides what a word is. Every list about words follows this one.
    words: Annotated[list[Word], Field(min_length=1, max_length=300)]


class ClipPreparationInput(ApiModel):
    media_url: MediaUrl
    sentences: Annotated[list[Sentence], Field(min_length=1, max_length=400)]


class PreparedSentence(_Reply):
    # Both or neither.
    start_ms: Milliseconds | None
    end_ms: Milliseconds | None
    # One per word, None for a word that is not in the dictionary.
    ipa: list[str | None]


class ClipPreparation(_Reply):
    duration_ms: Annotated[int, Field(gt=0)]
    # False when under 80% of the words were heard. Then no sentence has times.
    timed: bool
    # One per sentence, in the same order.
    sentences: list[PreparedSentence]


# Enough for about 3 minutes of fast speech.
TRANSLATED_CHARACTERS = 3000


def _short_enough(sentences: list[str]) -> list[str]:
    if sum(map(len, sentences)) > TRANSLATED_CHARACTERS:
        raise ValueError("too much text")
    return sentences


class ClipTranslationInput(ApiModel):
    # In the order they are spoken.
    sentences: Annotated[
        list[Annotated[str, Field(min_length=1)]],
        Field(min_length=1, max_length=100),
        AfterValidator(_short_enough),
    ]


class ClipTranslation(_Reply):
    # Vietnamese. One per sentence, in the same order.
    translations: list[Annotated[str, Field(max_length=4000)]]


class TranscriptDraftInput(ApiModel):
    media_url: MediaUrl


class TranscriptDraft(_Reply):
    duration_ms: Annotated[int, Field(gt=0)]
    # One line per sentence heard. Empty when nobody speaks.
    text: Annotated[str, Field(max_length=20_000)]


class SpeechAssessmentInput(ApiModel):
    sentence: Sentence
    # Base64 of a 16 kHz, 16-bit, mono WAV of at most 20 seconds.
    audio: Annotated[str, Field(min_length=1, max_length=860_000)]
    # Not part of the request: it can change before the learner sends the same one again.
    accounts: Annotated[Accounts, Field(exclude=True)] = ["FREE"]


class Phoneme(_Reply):
    ipa: str
    score: Score
    # The sound heard instead. None when this one was fine.
    heard: str | None


def _in_order(words: list[SpokenWord]) -> list[SpokenWord]:
    places = [word.index for word in words if word.index is not None]
    if places != sorted(set(places)):
        raise ValueError("words of the sentence are repeated or out of order")
    return words


class SpokenWord(_Reply):
    # Position in the sentence. None for an INSERTED word.
    index: Annotated[int, Field(ge=0)] | None
    text: str
    status: Literal["CORRECT", "MISPRONOUNCED", "OMITTED", "INSERTED"]
    # None for an OMITTED word, like the times.
    score: Score | None
    start_ms: Milliseconds | None
    end_ms: Milliseconds | None
    phonemes: list[Phoneme]


class SpeechAssessment(_Reply):
    # False when there is no speech. Then every score is None and words is empty.
    heard: bool
    score: Score | None
    accuracy: Score | None
    fluency: Score | None
    completeness: Score | None
    prosody: Score | None
    words: Annotated[list[SpokenWord], AfterValidator(_in_order)]
