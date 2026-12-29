"""Scores one sentence that a learner repeats, down to the single sound."""

import base64
import io
import wave
from collections.abc import Sequence
from difflib import SequenceMatcher
from typing import Any

from fastapi import APIRouter, Request

from bandup_ai.alignment import normalize
from bandup_ai.api import ApiError, internal_router, ok
from bandup_ai.listening import Phoneme, SpeechAssessment, SpeechAssessmentInput, SpokenWord
from bandup_ai.operations import OperationRunner, Route, Steps, UseCase
from bandup_ai.pronunciation import ipa_symbol, sounds
from bandup_ai.providers import PCM_BYTES_PER_SECOND, AssessedWord, Assessment, Sound
from bandup_ai.routes import ACCOUNTS, PRONUNCIATION, PRONUNCIATION_S0, UserRequest

MAX_SECONDS = 20
# Seconds to wait while the service listens to something else. The backend gives up after 12.
PATIENCE = 4.0
# A sound counts as another one when it scores under the first and the other one over the second.
# First guesses, to be tuned with real learners. The score of the word misses cases: "coaster"
# said as "poster" still got 79.
WRONG_SOUND_BELOW = 20
OTHER_SOUND_ABOVE = 80


def read_wav(audio: str) -> bytes:
    """The PCM of the recording. Azure can hang for 40 seconds on a wrong header."""
    try:
        with wave.open(io.BytesIO(base64.b64decode(audio, validate=True)), "rb") as file:
            form = (file.getnchannels(), file.getsampwidth(), file.getframerate())
            frames = file.getnframes()
            if form != (1, 2, 16_000) or not 0 < frames <= MAX_SECONDS * 16_000:
                raise ValueError("form or length")
            pcm = file.readframes(frames)
    except wave.Error, EOFError:
        raise ValueError("not a WAV") from None
    if len(pcm) != 2 * frames:
        raise ValueError("shorter than its header says")
    return pcm


def _score(value: float) -> int:
    return round(min(100, max(0, value)))


def _heard(sound: Sound, word_is_wrong: bool) -> str | None:
    """The sound that was said instead, None when this one was fine."""
    others = [other for other in sound.candidates if other[0] and other[0] != sound.ipa]
    if not others:
        return None
    name, score = max(others, key=lambda other: other[1])
    clear = sound.score < WRONG_SOUND_BELOW and score > OTHER_SOUND_ABOVE
    return name if clear or (word_is_wrong and score > sound.score) else None


def _spoken(index: int, text: str, parts: Sequence[AssessedWord]) -> SpokenWord:
    said = [part for part in parts if part.error != "Omission"]
    if not said:
        return SpokenWord(
            index=index,
            text=text,
            status="OMITTED",
            score=None,
            start_ms=None,
            end_ms=None,
            phonemes=[],
        )
    phonemes = [
        Phoneme(
            ipa=sound.ipa,
            score=_score(sound.score),
            heard=_heard(sound, part.error == "Mispronunciation"),
        )
        for part in said
        for sound in part.sounds
        # Azure has no sounds for some numbers and sends an empty one.
        if sound.ipa
    ]
    wrong = any(part.error == "Mispronunciation" for part in said) or any(
        phoneme.heard for phoneme in phonemes
    )
    return SpokenWord(
        index=index,
        text=text,
        status="MISPRONOUNCED" if wrong else "CORRECT",
        score=_score(sum(part.accuracy for part in said) / len(said)),
        start_ms=said[0].offset_ms,
        end_ms=said[-1].offset_ms + said[-1].duration_ms,
        phonemes=phonemes,
    )


def _shares(ours: Sequence[str], theirs: Sequence[str]) -> list[range]:
    """Which of their words make up each of ours. Usually one each, but Azure may join numbers."""
    if len(ours) == len(theirs):
        return [range(i, i + 1) for i in range(len(ours))]
    a, b = [normalize(word) for word in ours], [normalize(word) for word in theirs]
    shares: list[range] = []
    for _, i1, i2, j1, j2 in SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        n, m = i2 - i1, j2 - j1
        for k in range(n):
            start = j1 + k * m // n
            shares.append(range(start, max(start + min(m, 1), j1 + (k + 1) * m // n)))
    return shares


def read_assessment(words: Sequence[str], result: Assessment | None) -> SpeechAssessment:
    said = result.words if result else ()
    expected = [(place, word) for place, word in enumerate(said) if word.error != "Insertion"]
    if result is None or all(word.error == "Omission" for _, word in expected):
        return SpeechAssessment(
            heard=False,
            score=None,
            accuracy=None,
            fluency=None,
            completeness=None,
            prosody=None,
            words=[],
        )
    spoken: list[tuple[int, SpokenWord]] = []
    place = 0
    for index, share in enumerate(_shares(words, [word.text for _, word in expected])):
        place = expected[share[0]][0] if share else place
        spoken.append((place, _spoken(index, words[index], [expected[i][1] for i in share])))
    for place, word in enumerate(said):
        if word.error == "Insertion":
            inserted = SpokenWord(
                index=None,
                text=word.text,
                status="INSERTED",
                score=_score(word.accuracy),
                start_ms=word.offset_ms,
                end_ms=word.offset_ms + word.duration_ms,
                phonemes=[],
            )
            spoken.append((place, inserted))
    return SpeechAssessment(
        heard=True,
        score=_score(result.score),
        accuracy=_score(result.accuracy),
        fluency=_score(result.fluency),
        completeness=_score(result.completeness),
        prosody=None if result.prosody is None else _score(result.prosody),
        words=[word for _, word in sorted(spoken, key=lambda item: item[0])],
    )


def _example(words: Sequence[str], duration_ms: int) -> Assessment:
    """The fake provider's answer: all fine, but the longest word begins with a wrong sound."""
    step = duration_ms / len(words)
    longest = max(words, key=len)
    said = []
    for i, (word, symbols) in enumerate(zip(words, sounds(words), strict=True)):
        names = [ipa_symbol(symbol) for symbol in symbols or []]
        parts = [Sound(name, 90, ((name, 100),)) for name in names]
        if word == longest and parts:
            other = "d" if names[0] == "t" else "t"
            parts[0] = Sound(names[0], 8, ((other, 95), (names[0], 8)))
        said.append(AssessedWord(word, int(i * step), int(step), 90, None, tuple(parts)))
    return Assessment(85, 88, 90, 100, 75, tuple(said))


async def _assess(steps: Steps, payload: SpeechAssessmentInput) -> SpeechAssessment:
    pcm = read_wav(payload.audio)
    words = payload.sentence.words
    return await steps.assess(
        "assess",
        pcm,
        # The words, not the text: then Azure splits "well-known" as the backend does.
        " ".join(words),
        lambda result: read_assessment(words, result),
        lambda: _example(words, len(pcm) * 1000 // PCM_BYTES_PER_SECOND),
        # Whoever may use the paid key does not wait for the free one.
        0 if "PAID" in payload.accounts else PATIENCE,
        {ACCOUNTS[account] for account in payload.accounts},
    )


SPEECH_ASSESSMENT = UseCase(
    feature="speech-assessment",
    deadline=10,
    routes={"assess": Route({PRONUNCIATION: 10, PRONUNCIATION_S0: 10})},
    run=_assess,
)


class SpeechAssessmentRequest(UserRequest):
    input: SpeechAssessmentInput


def assessment_router() -> APIRouter:
    router = internal_router()

    @router.post("/speech-assessments")
    async def assess(request: Request, body: SpeechAssessmentRequest) -> dict[str, Any]:
        try:
            read_wav(body.input.audio)
        except ValueError:
            details = [{"field": "body.input.audio", "type": "wav"}]
            raise ApiError(400, "INVALID_REQUEST", "Invalid request", details) from None
        runner: OperationRunner = request.app.state.runner
        answer = await runner.run(SPEECH_ASSESSMENT, body.request_id, body.user_id, body.input)
        return ok({"requestId": str(body.request_id), **answer})

    return router
