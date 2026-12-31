"""The four routes of sentence practice, from the request to the ledger."""

import asyncio
import json
from base64 import b64encode
from collections.abc import AsyncIterator, Callable, Mapping, Sequence
from contextlib import asynccontextmanager
from typing import Any, cast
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
    ProviderUnclear,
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
        self.app: Any = None

    def hears(self, aws: FakeSpeech) -> None:
        """Another provider in the place of AWS."""
        state = self.app.state
        llms = dict.fromkeys(("cloudflare", "foundry"), FakeLlm())
        state.runner = OperationRunner(
            state.ledger, llms, {}, state.media, transcribers={"aws": aws}
        )

    async def post(self, path: str, body: dict[str, Any], request: Any = None) -> httpx2.Response:
        sent = {"requestId": str(request or uuid4()), "userId": str(uuid4()), "input": body}
        if request:
            sent["userId"] = str(request)
        return await self.client.post(f"/internal/v1/{path}", json=sent)

    async def prepare(self, request: Any = None, link: str = "/clip?sig=SECRET") -> httpx2.Response:
        body = {"mediaUrl": self.origin + link, "sentences": SENTENCES}
        return await self.post("clip-preparations", body, request)

    async def assess(
        self, sound: bytes, request: Any = None, accounts: list[str] | None = None
    ) -> httpx2.Response:
        body = {"sentence": SENTENCES[0], "audio": b64encode(_wav(sound)).decode()}
        if accounts is not None:
            body["accounts"] = accounts
        return await self.post("speech-assessments", body, request)


@asynccontextmanager
async def service(
    database_url: str,
    *,
    speech: Script | None = None,
    paid: Script | None = None,
    llm: Script | None = None,
    aws: Script | None = None,
    groq: Script | None = None,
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
                {"azure-speech": FakeSpeech(speech), "azure-speech-s0": FakeSpeech(paid)},
                app.state.media,
                transcribers={"aws": FakeSpeech(aws), "groq": FakeSpeech(groq)},
            )
            running.app = app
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
    assert [step for step, _, _ in await attempts(engine)] == ["transcribe"]
    ours = [r.getMessage() for r in caplog.records if r.name.startswith("bandup")]
    assert ours
    assert not any(secret in "".join(ours) for secret in ("SECRET", "ANOTHER", "coast"))


HEARD = tuple(
    Word(word, i * 100, 90, None, None)
    for i, word in enumerate(["bob", "can't", "go", "to", "the", "coast"])
)


async def test_too_few_words_means_no_times(database_url: str) -> None:
    heard = {"stt": [(Segment("", 0, 600, None, None, HEARD),)]}
    async with service(database_url, aws=heard) as running:
        result = (await running.prepare()).json()["data"]["result"]
    assert result["timed"] is False
    assert {s["startMs"] for s in result["sentences"]} == {None}
    assert {s["endMs"] for s in result["sentences"]} == {None}


TEXTS = [str(sentence["text"]) for sentence in SENTENCES]
CLOUDFLARE, FOUNDRY = "@cf/openai/gpt-oss-120b", "gpt-5.4-mini"


def reply(translations: dict[str, str]) -> LlmReply:
    return LlmReply(json.dumps(translations), 1, 1)


async def test_translations_keep_the_order_of_the_sentences(
    database_url: str, engine: AsyncEngine, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO")
    request = uuid4()
    models = {CLOUDFLARE: [reply({"2": "Hai", "1": "Một"})]}
    async with service(database_url, llm=models) as running:
        first = await running.post("clip-translations", {"sentences": TEXTS}, request)
        again = await running.post("clip-translations", {"sentences": TEXTS}, request)
        assert running.downloads == 0
    assert first.status_code == 200, first.text
    assert first.json()["data"]["result"] == {"translations": ["Một", "Hai"]}
    # The same request is paid once.
    assert again.json() == first.json()
    assert await attempts(engine) == [("translate", "SUCCEEDED", 1)]
    ours = "".join(r.getMessage() for r in caplog.records if r.name.startswith("bandup"))
    assert ours
    assert not any(secret in ours for secret in ("coast", "Oanh", "Một", "Hai"))


@pytest.mark.parametrize(
    "bad",
    [
        LlmReply("nonsense", 1, 1),
        reply({"1": "Một"}),
        reply({"1": "Một", "2": " "}),
        reply({"1": "Một", "2": "Hai", "3": "Ba"}),
        ProviderUnavailable("HTTP_429"),
    ],
    ids=["nonsense", "one missing", "one empty", "one too many", "busy"],
)
async def test_foundry_translates_when_cloudflare_cannot(database_url: str, bad: Any) -> None:
    models = {CLOUDFLARE: [bad], FOUNDRY: [reply({"1": "Một", "2": "Hai"})]}
    async with service(database_url, llm=models) as running:
        response = await running.post("clip-translations", {"sentences": TEXTS})
    data = response.json()["data"]
    assert (data["provider"], data["result"]) == ("foundry", {"translations": ["Một", "Hai"]})


async def test_busy_models_are_asked_again_later(database_url: str) -> None:
    request = uuid4()
    busy = [ProviderUnavailable("HTTP_429")]
    async with service(database_url, llm={CLOUDFLARE: busy, FOUNDRY: busy}) as running:
        failed = await running.post("clip-translations", {"sentences": TEXTS}, request)
        again = await running.post("clip-translations", {"sentences": TEXTS}, request)
    assert (failed.status_code, failed.json()["error"]["code"]) == (503, "AI_UNAVAILABLE")
    assert again.json()["data"]["result"] == {"translations": ["Bản dịch mẫu của AI giả."] * 2}


async def test_sentences_nobody_can_translate_are_refused_for_good(
    database_url: str, engine: AsyncEngine
) -> None:
    request = uuid4()
    nonsense = [LlmReply("nonsense", 1, 1)] * 10
    async with service(database_url, llm={CLOUDFLARE: nonsense, FOUNDRY: nonsense}) as running:
        answers = [
            await running.post("clip-translations", {"sentences": TEXTS}, request) for _ in range(5)
        ]
    assert [answer.status_code for answer in answers] == [503, 503, 422, 422, 422]
    assert len(await attempts(engine)) == 6


async def test_a_refused_text_is_not_sent_twice(database_url: str, engine: AsyncEngine) -> None:
    request = uuid4()
    async with service(
        database_url, llm={CLOUDFLARE: [ProviderRejected("CONTENT_FILTER")]}
    ) as running:
        for _ in range(2):
            answer = await running.post("clip-translations", {"sentences": TEXTS}, request)
            assert answer.status_code == 422
    assert len(await attempts(engine)) == 1


@pytest.mark.parametrize(
    ("sentences", "status"),
    [
        ([], 400),
        ([""], 400),
        (["a"] * 100, 200),
        (["a"] * 101, 400),
        (["a" * 1500] * 2, 200),
        (["a" * 1500, "a" * 1501], 400),
    ],
    ids=["none", "empty", "most", "too many", "longest", "too long"],
)
async def test_the_size_of_a_translation(
    database_url: str, sentences: list[str], status: int
) -> None:
    async with service(database_url) as running:
        response = await running.post("clip-translations", {"sentences": sentences})
    assert response.status_code == status
    # Long enough that a random request id cannot hold it.
    assert "a" * 20 not in response.text


def test_the_backend_waits_long_enough_for_a_translation() -> None:
    assert sum(clips.TRANSLATE.targets.values()) < clips.CLIP_TRANSLATION.deadline == 100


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
    async with service(database_url, aws={"stt": [heard, ()]}) as running:
        drafts = [
            await running.post("transcript-drafts", {"mediaUrl": running.origin + "/clip"})
            for _ in range(2)
        ]
    results = [draft.json()["data"]["result"] for draft in drafts]
    assert results == [
        {"durationMs": 10_000, "text": "Hi, Mr. Smith.\nIt's 9.30 a.m. now!\nReady?\nGo."},
        {"durationMs": 10_000, "text": ""},
    ]


async def heard_by(engine: AsyncEngine) -> list[tuple[Any, ...]]:
    async with engine.connect() as db:
        rows = await db.execute(
            text(
                "SELECT p.provider, a.status, a.error_code, a.cost IS NULL OR a.cost > 0 AS paid"
                " FROM ai_cost.attempt a JOIN ai_cost.price p ON p.id = a.price_id"
                " WHERE a.step = 'transcribe' ORDER BY a.started_at"
            )
        )
        return [tuple(row) for row in rows]


async def test_aws_prepares_a_clip(database_url: str, engine: AsyncEngine) -> None:
    async with service(database_url) as running:
        assert (await running.prepare()).status_code == 200
    assert await heard_by(engine) == [("aws", "SUCCEEDED", None, True)]


@pytest.mark.parametrize("path", ["clip-preparations", "transcript-drafts"])
@pytest.mark.parametrize(
    ("trouble", "row"),
    [
        (ProviderUnavailable("CONNECT"), ("aws", "FAILED", "CONNECT", False)),
        (ProviderUnclear("HTTP_500"), ("aws", "UNKNOWN", "HTTP_500", True)),
        (30.0, ("aws", "UNKNOWN", "TIMEOUT", True)),
        ((Segment("\0", 0, 1, None, None, ()),), ("aws", "INVALID_OUTPUT", "NUL", True)),
    ],
    ids=["refused", "broken", "too slow", "unusable"],
)
async def test_groq_goes_on_when_aws_fails(
    database_url: str,
    engine: AsyncEngine,
    monkeypatch: pytest.MonkeyPatch,
    path: str,
    trouble: Any,
    row: tuple[Any, ...],
) -> None:
    assert dict(clips.LISTEN.targets) == {"aws:transcribe": 120, "groq:whisper-large-v3": 90}
    monkeypatch.setitem(cast(dict[str, float], clips.LISTEN.targets), "aws:transcribe", 0.3)
    async with service(database_url, aws={"stt": [trouble]}) as running:
        body: dict[str, Any] = {"mediaUrl": running.origin + "/clip"}
        if path == "clip-preparations":
            body["sentences"] = SENTENCES
        response = await running.post(path, body)
    assert response.status_code == 200, response.text
    assert await heard_by(engine) == [row, ("groq", "SUCCEEDED", None, False)]


async def test_a_clip_nobody_hears_is_tried_again_later(
    database_url: str, engine: AsyncEngine
) -> None:
    request = uuid4()
    down = {"stt": [ProviderUnavailable("HTTP_429")]}
    async with service(database_url, aws=down, groq=down) as running:
        failed = await running.prepare(request)
        async with engine.connect() as db:
            status = await db.scalar(text("SELECT status FROM ai_cost.operation"))
        again = await running.prepare(request)
    assert (failed.status_code, failed.json()["error"]["code"]) == (503, "AI_UNAVAILABLE")
    assert status == "RETRYABLE"
    assert again.json()["data"]["result"]["timed"] is True
    assert [row[:2] for row in await heard_by(engine)] == [
        ("aws", "FAILED"),
        ("groq", "FAILED"),
        ("aws", "SUCCEEDED"),
    ]


async def test_a_whole_book_does_not_fill_the_memory(database_url: str) -> None:
    held = most = 0

    class Slow(FakeSpeech):
        async def transcribe(
            self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
        ) -> tuple[Segment, ...]:
            nonlocal held, most
            held += 1
            most = max(most, held)
            await asyncio.sleep(0.05)
            held -= 1
            return await super().transcribe(pcm, example)

    async with service(database_url) as running:
        running.hears(Slow())
        answers = await asyncio.gather(*(running.prepare() for _ in range(8)))
    assert [answer.status_code for answer in answers] == [200] * 8
    assert most == 3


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


async def scored_by(engine: AsyncEngine) -> list[tuple[str, str]]:
    async with engine.connect() as db:
        rows = await db.execute(
            text(
                "SELECT p.provider, a.status FROM ai_cost.attempt a"
                " JOIN ai_cost.price p ON p.id = a.price_id ORDER BY a.started_at"
            )
        )
        return [(provider, status) for provider, status in rows]


BOTH = ["FREE", "PAID"]


async def test_the_free_key_comes_first(database_url: str, engine: AsyncEngine) -> None:
    async with service(database_url) as running:
        assert (await running.assess(tone(1), accounts=BOTH)).status_code == 200
    assert await scored_by(engine) == [("azure-speech", "SUCCEEDED")]


async def test_nobody_waits_for_the_free_key_who_may_use_the_paid_one(
    database_url: str, engine: AsyncEngine
) -> None:
    async with service(database_url, speech={"pronunciation": [1.0]}) as running:
        first = asyncio.create_task(running.assess(tone(1), accounts=BOTH))
        while not await attempts(engine):
            await asyncio.sleep(0.01)
        others = await asyncio.gather(*(running.assess(tone(1), accounts=BOTH) for _ in range(3)))
        assert not first.done()
        assert (await first).status_code == 200
    assert [answer.status_code for answer in others] == [200] * 3
    assert (await scored_by(engine))[1:] == [("azure-speech-s0", "SUCCEEDED")] * 3


async def test_a_used_up_free_key_costs_one_try(database_url: str, engine: AsyncEngine) -> None:
    spent = {"pronunciation": [ProviderUnavailable("HTTP_429")]}
    async with service(database_url, speech=spent) as running:
        response = await running.assess(tone(1), accounts=BOTH)
    assert response.json()["data"]["provider"] == "azure-speech-s0"
    assert await scored_by(engine) == [
        ("azure-speech", "FAILED"),
        ("azure-speech-s0", "SUCCEEDED"),
    ]


async def test_only_the_accounts_of_the_request_are_used(
    database_url: str, engine: AsyncEngine
) -> None:
    down = {"pronunciation": [ProviderUnavailable("HTTP_429")]}
    async with service(database_url, speech=down, paid=down) as running:
        for accounts in (["FREE"], None, ["PAID"], []):
            if accounts is None:
                assert (await running.assess(tone(1))).status_code == 200
                continue
            response = await running.assess(tone(1), accounts=accounts)
            assert response.status_code == 503
    assert await scored_by(engine) == [
        ("azure-speech", "FAILED"),
        ("azure-speech", "SUCCEEDED"),
        ("azure-speech-s0", "FAILED"),
    ]


async def test_the_accounts_do_not_make_another_request(
    database_url: str, engine: AsyncEngine
) -> None:
    request = uuid4()
    async with service(database_url) as running:
        first = await running.assess(tone(1), request, ["FREE"])
        again = await running.assess(tone(1), request, ["PAID"])
    assert again.json() == first.json()
    assert len(await scored_by(engine)) == 1


async def test_a_clip_being_prepared_keeps_nobody_waiting(
    database_url: str, engine: AsyncEngine
) -> None:
    async with service(database_url, aws={"stt": [1.0]}) as running:
        preparing = asyncio.create_task(running.prepare())
        while not await attempts(engine):
            await asyncio.sleep(0.01)
        assert (await running.assess(tone(1))).status_code == 200
        assert not preparing.done()
        assert (await preparing).status_code == 200
