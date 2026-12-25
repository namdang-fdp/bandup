"""The three routes of sentence practice, from the request to the ledger."""

import asyncio
import json
from base64 import b64encode
from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from typing import Any
from uuid import uuid4

import httpx2
import pytest
from fake_azure import http_server
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.requests import Request
from starlette.responses import Response
from test_endpoints import KEY, serving
from test_media import tone

from bandup_ai import clips
from bandup_ai.azure_speech import _wav
from bandup_ai.clips import lines
from bandup_ai.config import Settings
from bandup_ai.main import create_app
from bandup_ai.operations import OperationRunner
from bandup_ai.providers import (
    FakeLlm,
    FakeSpeech,
    LlmReply,
    ProviderRejected,
    ProviderUnavailable,
    Segment,
    Word,
)

SENTENCES = [
    {"text": "Bob can't go to the coast.", "words": ["Bob", "can't", "go", "to", "the", "coast."]},
    {"text": "Well-known, Ms Oanh!", "words": ["Well", "known,", "Ms", "Oanh!"]},
]
Script = Mapping[str, Sequence[Any]]

pytestmark = pytest.mark.usefixtures("engine")


class Service:
    def __init__(self, client: httpx2.AsyncClient, origin: str) -> None:
        self.client = client
        self.origin = origin
        self.downloads = 0

    async def post(self, path: str, body: dict[str, Any], request: Any = None) -> httpx2.Response:
        sent = {"requestId": str(request or uuid4()), "userId": str(uuid4()), "input": body}
        if request:
            sent["userId"] = str(request)
        return await self.client.post(f"/internal/v1/{path}", json=sent)

    async def prepare(self, request: Any = None, link: str = "/clip?sig=SECRET") -> httpx2.Response:
        body = {"mediaUrl": self.origin + link, "sentences": SENTENCES}
        return await self.post("clip-preparations", body, request)

    async def assess(self, sound: bytes, request: Any = None) -> httpx2.Response:
        audio = b64encode(_wav(sound)).decode()
        return await self.post(
            "speech-assessments", {"sentence": SENTENCES[0], "audio": audio}, request
        )


@asynccontextmanager
async def service(
    database_url: str, *, speech: Script | None = None, llm: Script | None = None
) -> AsyncIterator[Service]:
    sound = _wav(tone(10))

    async def storage(request: Request) -> Response:
        running.downloads += 1
        if request.url.path == "/broken":
            return Response(b"nonsense")
        if request.url.path == "/gone":
            return Response(status_code=403)
        return Response(sound)

    async with http_server(storage) as origin:
        app = create_app(
            Settings.from_env(
                {
                    "AI_SERVICE_KEY": KEY,
                    "AI_DATABASE_URL": database_url,
                    "AI_PROVIDER": "fake",
                    "AI_MEDIA_ORIGIN": origin,
                }
            )
        )
        async with serving(app) as client:
            running = Service(client, origin)
            names = ("cloudflare", "foundry")
            app.state.runner = OperationRunner(
                app.state.ledger,
                dict.fromkeys(names, FakeLlm(llm)),
                {"azure-speech": FakeSpeech(speech)},
                app.state.media,
            )
            yield running


async def attempts(engine: AsyncEngine) -> list[tuple[str, str, int | None]]:
    async with engine.connect() as db:
        rows = await db.execute(
            text("SELECT step, status, input_quantity FROM ai_cost.attempt ORDER BY started_at")
        )
        return [(row.step, row.status, row.input_quantity) for row in rows]


async def test_the_fake_prepares_a_clip(database_url: str) -> None:
    async with service(database_url) as running:
        response = await running.prepare()
    assert response.status_code == 200, response.text
    result = response.json()["data"]["result"]
    assert (result["durationMs"], result["timed"]) == (10_000, True)
    first, second = result["sentences"]
    assert (first["startMs"], first["endMs"]) == (0, 5800)
    assert (second["startMs"], second["endMs"]) == (6000, 9800)
    assert first["ipa"] == ["bɑːb", "kænt", "ɡoʊ", "tuː", "ðə", "koʊst"]
    assert len(second["ipa"]) == 4
    assert first["translation"] == second["translation"] == "Bản dịch mẫu của AI giả."


async def test_a_new_link_gives_the_stored_answer(
    database_url: str, engine: AsyncEngine, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO")
    request = uuid4()
    async with service(database_url) as running:
        first = await running.prepare(request)
        again = await running.prepare(request, "/clip?sig=ANOTHER")
        assert running.downloads == 1
    assert first.status_code == 200
    assert first.json() == again.json()
    assert len(await attempts(engine)) == 2
    ours = [r.getMessage() for r in caplog.records if r.name.startswith("bandup")]
    assert ours
    assert not any(secret in "".join(ours) for secret in ("SECRET", "ANOTHER", "coast"))


HEARD = tuple(
    Word(word, i * 100, 90, None, None)
    for i, word in enumerate(["bob", "can't", "go", "to", "the", "coast"])
)


async def test_too_few_words_means_no_times(database_url: str) -> None:
    speech = {"stt": [(Segment("", 0, 600, None, None, HEARD),)]}
    async with service(database_url, speech=speech) as running:
        result = (await running.prepare()).json()["data"]["result"]
    assert result["timed"] is False
    assert {s["startMs"] for s in result["sentences"]} == {None}
    assert {s["endMs"] for s in result["sentences"]} == {None}
    assert result["sentences"][0]["translation"]


@pytest.mark.parametrize(
    "replies",
    [
        [LlmReply("nonsense", 1, 1)] * 2,
        [LlmReply(json.dumps({"1": "Một"}), 1, 1)] * 2,
        [LlmReply(json.dumps({"1": "Một", "2": " "}), 1, 1)] * 2,
        [ProviderUnavailable("HTTP_429")] * 2,
        [ProviderRejected("CONTENT_FILTER")],
    ],
    ids=["nonsense", "one missing", "one empty", "busy", "refused"],
)
async def test_without_a_translation_the_times_stay(database_url: str, replies: Any) -> None:
    models = {"@cf/openai/gpt-oss-120b": replies[:1], "gpt-5.4-mini": replies[1:]}
    async with service(database_url, llm=models) as running:
        response = await running.prepare()
    result = response.json()["data"]["result"]
    assert result["timed"] is True
    assert {s["translation"] for s in result["sentences"]} == {None}


async def test_no_time_left_to_translate(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(clips, "DEADLINE", 60.0)
    async with service(database_url) as running:
        result = (await running.prepare()).json()["data"]["result"]
    assert result["timed"] is True
    assert result["sentences"][0]["translation"] is None
    assert [step for step, _, _ in await attempts(engine)] == ["transcribe"]


async def test_a_long_clip_is_translated_in_parts_within_the_limit_of_calls(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    # One sentence each. Every first model fails, so each part costs two calls.
    monkeypatch.setattr(clips, "BATCH_CHARACTERS", 10)
    monkeypatch.setitem(SENTENCES[0], "text", "x" * 20)
    many = SENTENCES * 3
    bad = {"@cf/openai/gpt-oss-120b": [LlmReply("nonsense", 1, 1)] * 6}
    async with service(database_url, llm=bad) as running:
        response = await running.post(
            "clip-preparations", {"mediaUrl": running.origin + "/clip", "sentences": many}
        )
    result = response.json()["data"]["result"]
    assert result["timed"] is True
    translated = [s["translation"] is not None for s in result["sentences"]]
    assert translated == [True, True, False, False, False, False]
    assert len(await attempts(engine)) == 6


@pytest.mark.parametrize("path", ["clip-preparations", "transcript-drafts"])
@pytest.mark.parametrize(
    ("link", "status", "downloads"),
    [("/broken", 422, 1), ("/gone", 503, 2)],
)
async def test_bad_media_never_reaches_azure(
    database_url: str, engine: AsyncEngine, path: str, link: str, status: int, downloads: int
) -> None:
    request = uuid4()
    async with service(database_url) as running:
        body: dict[str, Any] = {"mediaUrl": running.origin + link}
        if path == "clip-preparations":
            body["sentences"] = SENTENCES
        answers = [(await running.post(path, body, request)).status_code for _ in range(2)]
        assert running.downloads == downloads
    assert answers == [status, status]
    assert await attempts(engine) == []


async def test_another_origin_is_refused_and_not_remembered(database_url: str) -> None:
    request = uuid4()
    async with service(database_url) as running:
        good, running.origin = running.origin, "http://evil.example"
        refused = await running.prepare(request)
        assert refused.status_code == 400
        assert refused.json()["error"]["details"] == [
            {"field": "body.input.mediaUrl", "type": "origin"}
        ]
        running.origin = good
        assert (await running.prepare(request)).status_code == 200


async def test_without_an_origin_the_media_routes_are_off(database_url: str) -> None:
    app = create_app(
        Settings.from_env(
            {"AI_SERVICE_KEY": KEY, "AI_DATABASE_URL": database_url, "AI_PROVIDER": "fake"}
        )
    )
    async with serving(app) as client:
        response = await Service(client, "http://minio:9000").prepare()
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "MEDIA_OFF"


async def test_a_draft_has_one_sentence_per_line(database_url: str) -> None:
    heard = tuple(
        Segment(said, 0, 500, None, None, ())
        for said in ("Hi, Mr. Smith. It's 9.30 a.m. now! Ready?", "Go.")
    )
    async with service(database_url, speech={"stt": [heard, ()]}) as running:
        drafts = [
            await running.post("transcript-drafts", {"mediaUrl": running.origin + "/clip"})
            for _ in range(2)
        ]
    results = [draft.json()["data"]["result"] for draft in drafts]
    assert results == [
        {"durationMs": 10_000, "text": "Hi, Mr. Smith.\nIt's 9.30 a.m. now!\nReady?\nGo."},
        {"durationMs": 10_000, "text": ""},
    ]


def test_lines() -> None:
    assert lines('He said "Go." Then J. Smith left... "Why?" I asked.') == [
        'He said "Go."',
        "Then J. Smith left...",
        '"Why?"',
        "I asked.",
    ]
    assert lines("  ") == []


async def test_the_fake_scores_a_sentence(database_url: str, engine: AsyncEngine) -> None:
    request = uuid4()
    async with service(database_url) as running:
        response = await running.assess(tone(1.5), request)
        assert (await running.assess(tone(1.5), request)).json() == response.json()
        silence = await running.assess(bytes(32_000))
    data = response.json()["data"]
    assert (data["provider"], data["model"]) == ("azure-speech", "pronunciation")
    assert data["result"]["heard"] is True
    assert [word["index"] for word in data["result"]["words"]] == list(range(6))
    # Something for the screen to show.
    assert [word["status"] for word in data["result"]["words"]].count("MISPRONOUNCED") == 1
    assert silence.json()["data"]["result"]["heard"] is False
    assert await attempts(engine) == [("assess", "SUCCEEDED", 2), ("assess", "SUCCEEDED", 1)]


async def test_a_bad_recording_is_refused_at_once(database_url: str, engine: AsyncEngine) -> None:
    async with service(database_url) as running:
        response = await running.post(
            "speech-assessments",
            {"sentence": SENTENCES[0], "audio": "UklGRiQAAABXQVZFZm10IA=="},
        )
    assert response.status_code == 400
    assert response.json()["error"]["details"] == [{"field": "body.input.audio", "type": "wav"}]
    assert await attempts(engine) == []


async def test_one_speech_call_at_a_time(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("bandup_ai.assessment.PATIENCE", 0.3)
    async with service(database_url, speech={"pronunciation": [0.1, 1.0]}) as running:
        # The script waits 1.1 seconds in the first call.
        async with asyncio.timeout(5):
            first = asyncio.create_task(running.assess(tone(1)))
            while not await attempts(engine):
                await asyncio.sleep(0.01)
            busy = await running.assess(tone(1))
            assert not first.done()
            assert (await first).status_code == 200
        after = await running.assess(tone(1))
    assert (busy.status_code, busy.json()["error"]["code"]) == (503, "AI_UNAVAILABLE")
    assert after.status_code == 200
    # Giving up in the queue is not a call.
    assert len(await attempts(engine)) == 2


async def test_a_short_wait_is_worth_it(database_url: str) -> None:
    async with service(database_url, speech={"pronunciation": [0.3]}) as running:
        answers = await asyncio.gather(*(running.assess(tone(1)) for _ in range(3)))
    assert [answer.status_code for answer in answers] == [200] * 3


async def test_a_clip_being_prepared_keeps_the_turn(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("bandup_ai.assessment.PATIENCE", 0.1)
    async with service(database_url, speech={"stt": [1.0]}) as running:
        preparing = asyncio.create_task(running.prepare())
        while not await attempts(engine):
            await asyncio.sleep(0.01)
        assert (await running.assess(tone(1))).status_code == 503
        assert (await preparing).status_code == 200
