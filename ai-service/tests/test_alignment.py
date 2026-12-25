from bandup_ai.alignment import Times, sentence_times
from bandup_ai.providers import Word


def heard(*words: tuple[str, int, int]) -> list[Word]:
    """Text, start and end in milliseconds."""
    return [Word(text, start, end - start, None, None) for text, start, end in words]


def times(sentences: list[str], words: list[Word], duration: int = 60_000) -> list[Times | None]:
    found = sentence_times([s.split() for s in sentences], words, duration)
    assert found is not None
    return found


HELLO = [("hello", 500, 800), ("my", 810, 900), ("friend", 910, 1300)]


def test_case_accents_and_punctuation_do_not_matter() -> None:
    words = heard(("cafe", 0, 300), ("can't", 300, 600), ("well-known", 600, 900))
    assert times(["Café, can’t well", "known!"], words) == [(0, 900), None]
    assert times(["Café, can’t well known!"], words) == [(0, 900)]


def test_a_misheard_last_word_still_ends_the_sentence() -> None:
    words = heard(*HELLO, ("a", 1900, 2000), ("clean", 2010, 2300), ("suites", 2310, 2800),
                  ("we", 3300, 3400), ("start", 3410, 3700))  # fmt: skip
    found = times(["Hello, my friend.", "A clean slate.", "We start."], words)
    assert found == [(500, 1300), (1900, 2800), (3300, 3700)]


def test_a_misheard_first_word_still_starts_the_sentence() -> None:
    words = heard(*HELLO, ("own", 1900, 2100), ("comes", 2110, 2300), ("here", 2310, 2500))
    assert times(["Hello, my friend.", "Oanh comes here."], words) == [(500, 1300), (1900, 2500)]


def test_one_written_word_can_be_several_spoken_ones() -> None:
    words = heard(("please", 0, 200), ("come", 210, 400), ("back", 400, 500), ("at", 500, 600),
                  ("nine", 610, 800), ("thirty", 810, 1100), ("two", 2000, 2300),
                  ("now", 3000, 3300))  # fmt: skip
    assert times(["Please come back at 9:30.", "Now!"], words) == [(0, 1100), (3000, 3300)]


def test_words_that_are_not_in_the_text_belong_to_nobody() -> None:
    words = heard(*HELLO, ("question", 1900, 2200), ("two", 2210, 2400),
                  ("go", 3000, 3200), ("home", 3210, 3500))  # fmt: skip
    assert times(["Hello, my friend.", "Go home."], words) == [(500, 1300), (3000, 3500)]


def test_two_unclear_edges_meet_in_the_longest_silence() -> None:
    words = heard(("today", 0, 90), ("we", 100, 200), ("see", 210, 300), ("the", 310, 400),
                  ("cost", 410, 600), ("up", 800, 900), ("is", 910, 1000), ("here", 1010, 1200),
                  ("with", 1210, 1300), ("us", 1310, 1500))  # fmt: skip
    found = times(["Today we see the coast.", "Bob is here with us."], words)
    assert found == [(0, 600), (800, 1500)]


def test_a_sentence_nobody_heard_has_no_times() -> None:
    words = heard(*HELLO, *((w, 5000 + i * 100, 5090 + i * 100) for i, w in enumerate("abcdef")))
    found = times(["Hello, my friend.", "Ừ, ờ.", "a b c d e f"], words)
    assert found == [(500, 1300), None, (5000, 5590)]


def test_times_never_overlap_and_stay_in_the_file() -> None:
    words = heard(
        ("one", 0, 1050), ("two", 1000, 2100), ("three", 2000, 2000), ("four", 2100, 3500)
    )
    found = times(["One.", "Two.", "Three.", "Four."], words, 3000)
    assert found == [(0, 1050), (1050, 2100), None, (2100, 3000)]


def test_under_80_percent_there_are_no_times() -> None:
    words = heard(*((w, i * 100, i * 100 + 90) for i, w in enumerate("abcdefgh")))
    assert sentence_times([list("abcdefghxy")], words, 9000) == [(0, 790)]
    assert sentence_times([list("abcdefgxyz")], words, 9000) is None
    assert sentence_times([["hello"]], [], 9000) is None


def test_common_words_count_in_a_long_text() -> None:
    text = ["the", "cat"] * 300
    words = heard(*((w, i * 100, i * 100 + 90) for i, w in enumerate(text)))
    assert sentence_times([text], words, 60_000) == [(0, 59_990)]
