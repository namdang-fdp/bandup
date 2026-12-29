"""Prepares real clips and scores real sentences with Azure. CI never runs it.

AWS, or Groq when that fails, hears each clip up to twice, for about 0.42 USD per hour of sound. The
scored sentences use the free key of Azure Speech. Run from ai-service/ with the real-mode
variables of .env.example and a migrated database:
    uv run python tests/live_listening.py clip.mp3 clip.json [video.mp4 video.json ...]

The JSON is a list of sentences as in tests/contract/clip-preparations.json. Without a file of that
name the clip is only drafted. The answers are written next to it, as clip.out.json.
"""

import asyncio
import json
import os
import sys
import time
from base64 import b64encode
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx2
from fake_azure import http_server
from starlette.requests import Request
from starlette.responses import FileResponse, Response

from bandup_ai.azure_speech import _wav
from bandup_ai.config import Settings
from bandup_ai.main import create_app
from bandup_ai.media import decode

# Sentences of each clip that are cut out and scored, as if a learner had repeated them.
SCORED = 3


class Client:
    def __init__(self, http: httpx2.AsyncClient) -> None:
        self.http = http

    async def ask(self, path: str, body: dict[str, Any]) -> dict[str, Any] | None:
        started = time.monotonic()
        sent = {"requestId": str(uuid4()), "userId": str(uuid4()), "input": body}
        response = await self.http.post(f"/internal/v1/{path}", json=sent)
        print(f"{path}: {response.status_code} in {time.monotonic() - started:.1f}s")
        if response.status_code != 200:
            print("  ", response.text)
            return None
        result: dict[str, Any] = response.json()["data"]["result"]
        return result


async def practise(client: Client, sound: bytes, sentence: dict[str, Any], label: str) -> Any:
    audio = b64encode(_wav(sound)).decode()
    result = await client.ask("speech-assessments", {"sentence": sentence, "audio": audio})
    if result:
        wrong = [
            (w["text"], w["status"], [(p["ipa"], p["heard"]) for p in w["phonemes"] if p["heard"]])
            for w in result["words"]
            if w["status"] != "CORRECT"
        ]
        print(f"   {label}, {len(sound) / 32_000:.1f}s of sound: {result['score']} {wrong}")
    return result


async def try_clip(client: Client, origin: str, clip: Path, script: Path) -> None:
    print(f"== {clip.name}")
    link = f"{origin}/{clip.name}"
    if not script.exists():
        draft = await client.ask("transcript-drafts", {"mediaUrl": link})
        print(draft and draft["text"])
        return
    sentences = json.loads(script.read_text())
    out = await client.ask("clip-preparations", {"mediaUrl": link, "sentences": sentences})
    if out is None:
        return
    scores = []
    timed = [
        (s, t) for s, t in zip(sentences, out["sentences"], strict=True) if t["startMs"] is not None
    ]
    missing = len(sentences) - len(timed)
    print(f"   timed {out['timed']}, {missing} of {len(sentences)} without times")
    # The first ones only: the backend cuts a clip into requests, this script does not.
    texts = [sentence["text"] for sentence in sentences[:10]]
    translated = await client.ask("clip-translations", {"sentences": texts})
    pcm = decode(clip.open("rb"))
    for sentence, at in timed[:: max(1, len(timed) // SCORED)][:SCORED]:
        sound = pcm[at["startMs"] * 32 : at["endMs"] * 32]
        scores.append(await practise(client, sound, sentence, sentence["text"]))
    script.with_suffix(".out.json").write_text(
        json.dumps(
            {"clip": out, "translated": translated, "scores": scores}, ensure_ascii=False, indent=1
        )
    )


async def main() -> int:
    paths = [Path(name) for name in sys.argv[1:]]
    if not paths or len(paths) % 2 or sys.argv[1].startswith("-"):
        print(__doc__)
        return 1
    pairs = list(zip(paths[::2], paths[1::2], strict=True))
    files = {f"/{clip.name}": clip for clip, _ in pairs}

    async def storage(request: Request) -> Response:
        return FileResponse(files[request.url.path])

    async with http_server(storage) as origin:
        settings = Settings.from_env({**os.environ, "AI_MEDIA_ORIGIN": origin})
        if settings.real is None:
            print("Refused: AI_PROVIDER is not real")
            return 1
        app = create_app(settings)
        headers = {"Authorization": f"Bearer {settings.service_key.get_secret_value()}"}
        async with (
            app.router.lifespan_context(app),
            httpx2.AsyncClient(
                transport=httpx2.ASGITransport(app=app),
                base_url="http://ai",
                headers=headers,
                timeout=None,
            ) as http,
        ):
            client = Client(http)
            for clip, script in pairs:
                await try_clip(client, origin, clip, script)
            await practise(client, bytes(64_000), {"text": "Hi.", "words": ["Hi"]}, "silence")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
