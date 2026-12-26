"""When an answer is over because nobody speaks any more.

Not left to the provider: it ends a phrase after a pause of 1.5 seconds, and learners pause longer
to find a word.
"""

from array import array
from math import sqrt

WINDOW_BYTES = 640  # 20 milliseconds
# Of 32,768. Below this a microphone only hears the room.
QUIET = 250.0
ABOVE_NOISE = 2.5
# The room may get louder, such as a fan that starts. Per window, so about 60 % in 10 seconds.
NOISE_GROWS = 1.001


def loudness(pcm: bytes) -> float:
    samples = array("h", pcm)
    return sqrt(sum(sample * sample for sample in samples) / len(samples))


class Silence:
    """Times are seconds on one clock, whichever the caller uses."""

    def __init__(self, now: float, before: float, after: float) -> None:
        self._before = before
        self._after = after
        self._since = now
        self._noise: float | None = None
        self.spoke = False

    def feed(self, pcm: bytes, now: float) -> None:
        for start in range(0, len(pcm), WINDOW_BYTES):
            loud = loudness(pcm[start : start + WINDOW_BYTES])
            noise = loud if self._noise is None else min(self._noise * NOISE_GROWS, loud)
            self._noise = noise
            if loud > max(QUIET, ABOVE_NOISE * noise):
                self.spoke = True
                self._since = now

    def restart(self, now: float) -> None:
        """Somebody was away and could not have been heard."""
        self._since = now

    def left(self, now: float) -> float:
        """Seconds until the answer is over, if it stays quiet."""
        return self._since + (self._after if self.spoke else self._before) - now
