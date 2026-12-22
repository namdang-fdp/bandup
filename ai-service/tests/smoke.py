"""Checks a running service from outside. Standard library only; called by smoke.sh."""

import json
import os
import urllib.error
import urllib.request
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


def main() -> None:
    body = {"requestId": str(uuid4()), "userId": str(uuid4()), "input": {"text": "xin chào"}}
    assert call("/internal/v1/smoke", body, key=None)[0] == 401
    first = call("/internal/v1/smoke", body)
    assert first[0] == 200, first
    assert first[1]["data"]["result"] == {"text": "xin chào"}
    assert call("/internal/v1/smoke", body) == first
    window = "from=2026-01-01T00:00:00Z&to=2100-01-01T00:00:00Z"
    status, costs = call(f"/internal/v1/costs?{window}")
    assert status == 200, costs
    assert [row["calls"] for row in costs["data"]] == [1], costs
    print("AI service smoke test passed")


if __name__ == "__main__":
    main()
