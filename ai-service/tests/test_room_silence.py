import random
from array import array

from bandup_ai.room.silence import Silence


def tone(level: int, seconds: float) -> bytes:
    """White noise, as loud as the level."""
    noise = random.Random(1)  # noqa: S311
    return array(
        "h", (round(noise.gauss(0, level)) for _ in range(int(16_000 * seconds)))
    ).tobytes()


def test_nobody_starts() -> None:
    silence = Silence(100, before=10, after=6)
    silence.feed(tone(20, 1), 101)
    assert (silence.spoke, silence.left(105)) == (False, 5)


def test_a_pause_is_measured_from_the_last_word() -> None:
    silence = Silence(0, before=10, after=6)
    silence.feed(tone(20, 0.5), 1)
    silence.feed(tone(3000, 0.5), 2)
    silence.feed(tone(20, 0.5), 5)
    assert silence.spoke
    assert (silence.left(7.9), silence.left(8)) == (6 - 5.9, 0)


def test_an_even_noise_is_nobody() -> None:
    silence = Silence(0, before=10, after=6)
    silence.feed(tone(1500, 5), 5)
    assert not silence.spoke


def test_somebody_is_heard_above_the_noise() -> None:
    silence = Silence(0, before=10, after=6)
    silence.feed(tone(800, 1) + tone(6000, 0.3), 1)
    assert silence.spoke


def test_somebody_who_starts_at_once_is_heard_after_the_first_gap() -> None:
    silence = Silence(0, before=10, after=6)
    silence.feed(tone(4000, 0.5) + tone(30, 0.1) + tone(4000, 0.5), 1)
    assert silence.spoke


def test_an_absence_does_not_count() -> None:
    silence = Silence(0, before=10, after=6)
    silence.restart(30)
    assert silence.left(31) == 9
