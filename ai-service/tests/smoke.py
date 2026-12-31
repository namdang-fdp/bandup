"""Checks a running service from outside. Standard library only; called by smoke.sh."""

import base64
import io
import json
import os
import urllib.error
import urllib.request
import wave
from typing import Any
from uuid import uuid4

BASE = f"http://127.0.0.1:{os.environ['AI_PORT']}"
KEY = os.environ["AI_SERVICE_KEY"]


def call(path: str, body: Any = None, key: str | None = KEY) -> tuple[int, Any]:
    request = urllib.request.Request(  # noqa: S310
        BASE + path,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Content-Type": "application/json"}
        | ({"Authorization": f"Bearer {key}"} if key else {}),
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:  # noqa: S310
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        return error.code, json.load(error)


def recording() -> str:
    file = io.BytesIO()
    with wave.open(file, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16_000)
        audio.writeframes(b"\1\0" * 16_000)
    return base64.b64encode(file.getvalue()).decode()


def ask(path: str, given: Any) -> tuple[int, Any]:
    ids = {"requestId": str(uuid4()), "userId": str(uuid4())}
    return call(f"/internal/v1/{path}", ids | {"input": given})


def main() -> None:
    body = {"requestId": str(uuid4()), "userId": str(uuid4()), "input": {"text": "xin chào"}}
    assert call("/internal/v1/smoke", body, key=None)[0] == 401
    first = call("/internal/v1/smoke", body)
    assert first[0] == 200, first
    assert first[1]["data"]["result"] == {"text": "xin chào"}
    assert call("/internal/v1/smoke", body) == first
    sentence = {"text": "Hello, Bob.", "words": ["Hello,", "Bob."]}
    status, scored = ask("speech-assessments", {"sentence": sentence, "audio": recording()})
    assert status == 200, scored
    # The sounds come from the dictionary, which must be in the image.
    assert [s["ipa"] for s in scored["data"]["result"]["words"][1]["phonemes"]] == ["b", "ɑː", "b"]
    # 503 would mean that Compose did not set AI_MEDIA_ORIGIN.
    clip = {"mediaUrl": "http://elsewhere.example/clip", "sentences": [sentence]}
    assert ask("clip-preparations", clip)[0] == 400
    status, translated = ask("clip-translations", {"sentences": ["Hello, Bob."]})
    assert status == 200, translated
    assert len(translated["data"]["result"]["translations"]) == 1
    entry = {"word": "coast", "sentence": "Bob walks to the coast."}
    status, explained = ask("word-meanings", {"words": [entry]})
    assert status == 200, explained
    assert explained["data"]["result"]["meanings"][0]["ipa"] == "koʊst"
    window = "from=2026-01-01T00:00:00Z&to=2100-01-01T00:00:00Z"
    status, costs = call(f"/internal/v1/costs?{window}")
    assert status == 200, costs
    assert [row["calls"] for row in costs["data"]] == [1, 1, 1, 1], costs
    print("AI service smoke test passed")


if __name__ == "__main__":
    main()
