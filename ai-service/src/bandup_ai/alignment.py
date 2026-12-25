"""Finds the words of a text among the words that speech recognition heard."""

import re
import unicodedata
from collections.abc import Sequence
from difflib import SequenceMatcher

from bandup_ai.providers import Word

MIN_MATCHED = 0.8
# Speech without a pause this long goes on with the same sentence.
PAUSE_MS = 300
# A pause inside a sentence, as at a comma, is shorter than this.
LONG_PAUSE_MS = 1000

Times = tuple[int, int]


def normalize(word: str) -> str:
    """Case, accents and punctuation do not matter, as in TextPolicy of the backend."""
    plain = unicodedata.normalize("NFD", word).lower()
    return "".join(char for char in plain if char.isalnum())


def matches(ours: Sequence[str], heard: Sequence[str]) -> dict[int, int]:
    """Position in ours to position in heard, both rising."""
    a, b = [normalize(word) for word in ours], [normalize(word) for word in heard]
    # Its shortcut for long texts ignores common words.
    blocks = SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks()
    return {
        block.a + i: block.b + i for block in blocks for i in range(block.size) if a[block.a + i]
    }


def sentence_times(
    sentences: Sequence[Sequence[str]], heard: Sequence[Word], duration_ms: int
) -> list[Times | None] | None:
    """Start and end of each sentence in milliseconds. None when too few words were heard."""
    pieces = [
        Word(text, word.offset_ms, word.duration_ms, None, None)
        for word in heard
        for text in re.split(r"[\s\-‐-―]+", word.text)
        if normalize(text)
    ]
    found = matches([word for words in sentences for word in words], [p.text for p in pieces])
    if len(found) < MIN_MATCHED * sum(map(len, sentences)):
        return None

    spans = _spans(sentences, found, pieces)
    times: list[Times | None] = []
    free = 0
    for span in spans:
        if span is None:
            times.append(None)
            continue
        start = max(free, pieces[span[0]].offset_ms)
        end = min(duration_ms, _end(pieces[span[1]]))
        times.append((start, end) if end > start else None)
        free = max(free, end)
    return times


def _spans(
    sentences: Sequence[Sequence[str]], found: dict[int, int], pieces: Sequence[Word]
) -> list[tuple[int, int] | None]:
    """First and last heard word of each sentence."""
    spans: list[tuple[int, int] | None] = []
    places = list(found.values())
    position = seen = 0
    for words in sentences:
        mine = [i for i in range(len(words)) if position + i in found]
        if 2 * len(mine) < len(words):
            # Mostly not heard, so its place would be a guess.
            spans.append(None)
        else:
            before = places[seen - 1] if seen else -1
            after = places[seen + len(mine)] if seen + len(mine) < len(places) else len(pieces)
            first, last = found[position + mine[0]], found[position + mine[-1]]
            spans.append(
                (
                    _reach(pieces, first, before, mine[0]),
                    _reach(pieces, last, after, len(words) - 1 - mine[-1]),
                )
            )
        position += len(words)
        seen += len(mine)

    for i, (one, two) in enumerate(zip(spans, spans[1:], strict=False)):
        if one and two and one[1] >= two[0]:
            # Both want the same words: the longest silence between them is the border.
            cuts = range(max(one[0], two[0] - 1), min(two[1], one[1] + 1))
            cut = max(cuts, key=lambda c: _silence(pieces, c, c + 1))
            spans[i], spans[i + 1] = (one[0], cut), (cut + 1, two[1])
    return spans


def _reach(pieces: Sequence[Word], place: int, limit: int, missing: int) -> int:
    """From a matched word over words heard as others, towards the limit but not onto it.

    One missing word may be several heard ones, as "9:30" is.
    """
    if not missing:
        return place
    step = 1 if limit > place else -1
    while (following := place + step) != limit:
        silence = _silence(pieces, *sorted((place, following)))
        if silence >= (LONG_PAUSE_MS if missing > 0 else PAUSE_MS):
            break
        place = following
        missing -= 1
    return place


def _silence(pieces: Sequence[Word], one: int, two: int) -> int:
    return pieces[two].offset_ms - _end(pieces[one])


def _end(word: Word) -> int:
    return word.offset_ms + word.duration_ms
