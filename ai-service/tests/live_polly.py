"""Reads one better answer with several voices of Amazon Polly, to choose one by ear.

Each voice costs about 0.005 USD, so CI never runs it. The key needs polly:SynthesizeSpeech. Run
from ai-service/ with AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_POLLY_REGION:
    uv run python tests/live_polly.py folder [Voice ...]
It writes one MP3 for each voice into the folder. Put the name you like into AWS_POLLY_VOICE.
"""

import asyncio
import os
import sys
import time
from pathlib import Path

from bandup_ai.aws_speech import PollyReader
from bandup_ai.providers import ProviderError, SpeechText

# Neural voices of adults, two for each accent and gender where there are as many.
VOICES = ("Joanna", "Ruth", "Matthew", "Stephen", "Amy", "Emma", "Brian", "Arthur")
ANSWER = (
    "In my free time I usually listen to music, and I play football with my friends twice a week. I"
    " like it because it keeps me healthy, and it's a good way to forget about work. If it rains, I"
    " just stay at home and cook something new."
)


async def main() -> int:
    if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
        print(__doc__)
        return 1
    names = ("AWS_POLLY_REGION", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY")
    if missing := [name for name in names if not os.environ.get(name)]:
        print("Refused, missing:", *missing)
        return 1
    folder = Path(sys.argv[1])
    await asyncio.to_thread(folder.mkdir, parents=True, exist_ok=True)
    polly = PollyReader(*(os.environ[name] for name in names))
    good = 0
    for voice in sys.argv[2:] or VOICES:
        started = time.monotonic()
        try:
            audio = await polly.synthesize(SpeechText(ANSWER, voice))
        except ProviderError as error:
            print(f"{voice}: {error.code}")
            continue
        file = folder / f"{voice}.mp3"
        await asyncio.to_thread(file.write_bytes, audio)
        print(f"{voice}: {time.monotonic() - started:.1f}s {file}")
        good += 1
    await polly.close()
    print(f"{len(ANSWER)} characters each, 16 USD for a million")
    return 0 if good >= 4 or good == len(sys.argv) - 2 > 0 else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
