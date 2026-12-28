import asyncio
import io
from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from decimal import Decimal
from typing import Any
from uuid import uuid4

import av
import httpx2
import pytest
from fake_azure import http_server
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.requests import Request
from starlette.responses import Response
from test_endpoints import KEY, serving
from test_listening_contract import sample

from bandup_ai import speaking
from bandup_ai.config import Settings
from bandup_ai.main import create_app
from bandup_ai.media import MediaStore, decode
from bandup_ai.operations import NoAnswer, OperationRunner, SpeechTurn
from bandup_ai.providers import PCM_BYTES_PER_SECOND, FakeSpeech, SpeechText
from bandup_ai.routes import ApiModel
from bandup_ai.speaking import (
    PACE,
    PIECE_SECONDS,
    VOICES,
    JoinedSpeech,
    PiecesToJoin,
    PieceToSpeak,
    SpokenPiece,
)


@pytest.mark.parametrize(
    ("name", "given", "result"),
    [
        ("speech-pieces", PieceToSpeak, SpokenPiece),
        ("joined-speech", PiecesToJoin, JoinedSpeech),
    ],
)
def test_the_contract(name: str, given: type[ApiModel], result: type[ApiModel]) -> None:
    contract = sample(name)
    given.model_validate(contract["input"])
    dumped = result.model_validate(contract["result"]).model_dump(mode="json", by_alias=True)
    assert dumped == contract["result"]


class Service:
    def __init__(self, client: httpx2.AsyncClient, origin: str) -> None:
        self.client, self.origin = client, origin
        self.files: dict[str, tuple[bytes, str]] = {}
        # What storage answers to the next writes.
        self.failures: list[int] = []

    async def post(self, path: str, given: Any, request: Any = None) -> httpx2.Response:
        ids = {
            "requestId": str(request or uuid4()),
            "userId": str(uuid4()) if not request else USER,
        }
        return await self.client.post(f"/internal/v1/{path}", json=ids | {"input": given})

    async def speak(
        self, words: str = "Hello there, everybody.", request: Any = None, link: str = "/a?s=1"
    ) -> httpx2.Response:
        given = {"text": words, "speaker": "MAN_1", "uploadUrl": self.origin + link}
        return await self.post("speech-pieces", given, request)

    async def join(self, *pieces: tuple[str, int]) -> httpx2.Response:
        listed = [{"url": self.origin + path, "pauseMs": pause} for path, pause in pieces]
        given = {"pieces": listed, "uploadUrl": f"{self.origin}/joined"}
        return await self.post("joined-speech", given)


USER = str(uuid4())


@asynccontextmanager
async def service(
    database_url: str, script: Mapping[str, Sequence[Any]] | None = None
) -> AsyncIterator[Service]:
    async def storage(request: Request) -> Response:
        if request.method == "PUT":
            if running.failures:
                return Response(status_code=running.failures.pop(0))
            kind = request.headers["content-type"]
            running.files[request.url.path] = (await request.body(), kind)
            return Response()
        found = running.files.get(request.url.path)
        return Response(found[0]) if found else Response(status_code=404)

    async with http_server(storage) as origin:
        env = {
            "AI_SERVICE_KEY": KEY,
            "AI_DATABASE_URL": database_url,
            "AI_PROVIDER": "fake",
            "AI_MEDIA_ORIGIN": origin,
        }
        app = create_app(Settings.from_env(env))
        async with serving(app) as client:
            running = Service(client, origin)
            app.state.runner = OperationRunner(
                app.state.ledger, {}, {"azure-speech": FakeSpeech(script)}, app.state.media
            )
            yield running


async def rows(engine: AsyncEngine) -> list[Any]:
    async with engine.connect() as db:
        found = await db.execute(
            text(
                "SELECT o.feature, a.status, a.input_quantity, a.cost, a.max_cost, o.result::text"
                " FROM ai_cost.attempt a JOIN ai_cost.operation o USING (request_id)"
                " ORDER BY a.started_at"
            )
        )
        return [tuple(row) for row in found]


@pytest.fixture
async def priced(engine: AsyncEngine) -> AsyncIterator[AsyncEngine]:
    """The paid tier, which costs 15 USD for a million characters."""
    price = (
        "UPDATE ai_cost.price SET input_per_million = {}"
        " WHERE provider = 'azure-speech' AND model = 'tts-neural'"
    )
    async with engine.begin() as db:
        await db.execute(text(price.format(15)))
    yield engine
    async with engine.begin() as db:
        await db.execute(text(price.format(0)))


async def test_a_piece_goes_to_storage_and_is_paid_once(
    database_url: str, priced: AsyncEngine
) -> None:
    async with service(database_url) as running:
        request = uuid4()
        first = await running.speak(request=request)
        # Every try brings another link.
        again = await running.speak(request=request, link="/a?s=2")
        assert first.status_code == again.status_code == 200
        assert first.json() == again.json()
        audio, kind = running.files["/a"]
        assert kind == "audio/mpeg"
        assert first.json()["data"]["result"] == {"sizeBytes": len(audio)}
    [(feature, status, characters, cost, ceiling, stored)] = await rows(priced)
    assert (feature, status, characters) == ("test-generation-speech", "SUCCEEDED", 23)
    assert cost == ceiling == Decimal("0.000345")
    assert len(stored) < 200


async def test_the_most_it_can_cost_is_known_before_the_call(
    database_url: str, priced: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    async with service(database_url, {"tts": [30.0]}) as running:
        waiting = asyncio.create_task(running.speak())
        while not (found := await rows(priced)):
            await asyncio.sleep(0.01)
        assert found[0][1:5] == ("STARTED", None, None, Decimal("0.000345"))
        waiting.cancel()


async def test_storage_gets_three_chances_before_a_piece_is_lost(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("bandup_ai.media.UPLOAD_PAUSES", (0, 0))
    async with service(database_url) as running:
        running.failures = [503, 503]
        assert (await running.speak()).status_code == 200
        assert len(await rows(engine)) == 1
        request = uuid4()
        running.failures = [503] * 3
        assert (await running.speak(request=request)).status_code == 503
        # Honest: this piece is read and paid for again.
        assert (await running.speak(request=request)).status_code == 200
        assert len(await rows(engine)) == 3


@pytest.mark.parametrize(
    "change",
    [
        {"text": "a" * 201},
        {"text": "..."},
        {"speaker": "CHILD"},
        {"uploadUrl": "http://elsewhere.test/a"},
    ],
)
async def test_a_bad_piece_costs_nothing(
    database_url: str, engine: AsyncEngine, change: dict[str, str]
) -> None:
    async with service(database_url) as running:
        given = {"text": "Hi.", "speaker": "MAN_1", "uploadUrl": f"{running.origin}/a"} | change
        assert (await running.post("speech-pieces", given)).status_code == 400
        assert running.files == {}
    assert await rows(engine) == []


async def test_pieces_become_one_file(database_url: str, engine: AsyncEngine) -> None:
    async with service(database_url) as running:
        await running.speak("a" * 30, link="/a")
        await running.speak("b" * 45, link="/b")
        spent = await rows(engine)
        answer = await running.join(("/a", 500), ("/b", 0), ("/a", 1000))
        assert answer.status_code == 200, answer.text
        result = answer.json()["data"]["result"]
        audio, kind = running.files["/joined"]
        assert kind == "audio/mpeg"
        assert result["sizeBytes"] == len(audio)
        # 2 + 0.5 + 3 + 2 + 1 seconds. An MP3 has a few hundredths of silence around it.
        assert result["durationMs"] == pytest.approx(8500, abs=300)
        with av.open(io.BytesIO(audio)) as file:
            assert file.streams.audio[0].codec_context.rate == 24_000
        sound = decode(io.BytesIO(audio))
        assert len(sound) / PCM_BYTES_PER_SECOND == pytest.approx(8.5, abs=0.3)

        def loud(second: float) -> bool:
            start = int(second * PCM_BYTES_PER_SECOND) // 2 * 2
            piece = memoryview(sound)[start : start + 3200].cast("h")
            return max(map(abs, piece)) > 1000

        assert [loud(at) for at in (1, 2.3, 4, 6.5, 8.1)] == [True, False, True, True, False]
    # Joining is free.
    assert await rows(engine) == spent


async def test_a_missing_piece_can_be_tried_again_a_broken_one_cannot(database_url: str) -> None:
    async with service(database_url) as running:
        await running.speak(link="/a")
        assert (await running.join(("/a", 0), ("/gone", 0))).status_code == 503
        running.files["/broken"] = (b"nonsense", "audio/mpeg")
        answer = await running.join(("/a", 0), ("/broken", 0))
        assert answer.status_code == 422
        assert "MEDIA_UNREADABLE" in answer.text
        assert "/joined" not in running.files


# Whose turn it is


async def test_a_learner_goes_before_every_waiting_piece() -> None:
    turn = SpeechTurn()
    done: list[str] = []

    async def piece(name: str) -> None:
        async with turn.background():
            await asyncio.sleep(0.05)
            done.append(name)

    async def learner() -> None:
        async with turn.learner(1):
            done.append("learner")

    pieces = [asyncio.create_task(piece(f"piece {n}")) for n in range(5)]
    await asyncio.sleep(0.01)
    # Comes last, while the first piece is being read.
    await asyncio.gather(learner(), *pieces)
    assert done[:2] == ["piece 0", "learner"]
    assert sorted(done[2:]) == [f"piece {n}" for n in range(1, 5)]


async def test_a_learner_who_gives_up_holds_up_nobody() -> None:
    turn = SpeechTurn()
    async with turn.background():
        with pytest.raises(NoAnswer):
            async with turn.learner(0.02):
                pass
    async with asyncio.timeout(1), turn.background():
        pass


async def test_the_pause_between_pieces_is_free_for_learners() -> None:
    turn = SpeechTurn(pace=0.3)
    now = asyncio.get_running_loop().time
    starts = []

    async def piece() -> None:
        async with turn.reading():
            starts.append(now())

    reading = asyncio.gather(piece(), piece(), piece())
    await asyncio.sleep(0.05)
    begun = now()
    async with turn.learner(0.05):
        assert now() - begun < 0.05
    await reading
    assert starts[1] - starts[0] >= 0.29
    assert starts[2] - starts[1] >= 0.29


async def test_a_piece_ends_before_a_learner_gives_up(
    database_url: str, engine: AsyncEngine, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The same order of the numbers, a tenth of the time: 0.35 seconds against 0.4."""
    from bandup_ai.assessment import PATIENCE  # noqa: PLC0415

    assert PIECE_SECONDS < PATIENCE
    # 20 texts a minute is what the free tier takes.
    assert 60 / PACE < 20
    turn = SpeechTurn()

    async def hanging() -> None:
        async with turn.background():
            with pytest.raises(TimeoutError):
                async with asyncio.timeout(PIECE_SECONDS / 10):
                    await asyncio.sleep(30)

    pieces = [asyncio.create_task(hanging()) for _ in range(3)]
    await asyncio.sleep(0.01)
    async with turn.learner(PATIENCE / 10):
        pass
    await asyncio.gather(*pieces)


async def test_every_voice_sounds_different_on_the_fake() -> None:
    fake = FakeSpeech()
    sounds = [await fake.synthesize(SpeechText("Hello there", v)) for v in VOICES.values()]
    assert len(set(sounds)) == len(VOICES)


async def test_only_one_file_is_joined_at_a_time(monkeypatch: pytest.MonkeyPatch) -> None:
    active = most = 0

    class Slow(MediaStore):
        async def fetch(self, url: str, file: Any, limit: int) -> None:
            nonlocal active, most
            active += 1
            most = max(most, active)
            await asyncio.sleep(0.02)
            file.write(SOUND)
            file.seek(0)
            active -= 1

        async def store(self, url: str, content: bytes, content_type: str) -> None:
            pass

    SOUND = await FakeSpeech().synthesize(SpeechText("Hello", "x"))  # noqa: N806
    wanted = PiecesToJoin.model_validate(
        {"pieces": [{"url": "x", "pauseMs": 0}] * 2, "uploadUrl": "x"}
    )
    await asyncio.gather(*(speaking.join(Slow(None), wanted) for _ in range(3)))
    assert most == 1
