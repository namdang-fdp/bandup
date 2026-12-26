"""The whole service with the real Blender, and a small stand-in for the object storage."""

import asyncio
import json
import logging
import sys
from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from typing import Any

import httpx2
import pytest
import pytest_asyncio

from bandup_avatar import checks, glb, main, portrait

KEY = "k" * 32
ID = "01890000-0000-7000-8000-000000000000"


class Storage:
    """Keeps what is put and serves what it has."""

    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}
        self.refuse: int | None = None
        self.origin = ""

    async def handle(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        head = (await reader.readuntil(b"\r\n\r\n")).decode()
        method, path, _ = head.split(" ", 2)
        length = next(
            (int(x.split(":")[1]) for x in head.split("\r\n") if x.lower().startswith("content-l")),
            0,
        )
        body = await reader.readexactly(length)
        path = path.split("?")[0]
        status, answer = 200, b""
        if self.refuse:
            status = self.refuse
        elif method == "PUT":
            self.files[path] = body
        elif path in self.files:
            answer = self.files[path]
        else:
            status = 404
        writer.write(
            f"HTTP/1.1 {status} X\r\nContent-Length: {len(answer)}\r\n"
            "Connection: close\r\n\r\n".encode()
        )
        writer.write(answer)
        try:
            await writer.drain()
        except ConnectionError:
            pass  # The service had seen enough.
        writer.close()


@pytest_asyncio.fixture
async def storage() -> AsyncIterator[Storage]:
    storage = Storage()
    server = await asyncio.start_server(storage.handle, "127.0.0.1", 0, limit=2**26)
    storage.origin = f"http://127.0.0.1:{server.sockets[0].getsockname()[1]}"
    async with server:
        yield storage


@pytest_asyncio.fixture
async def client(storage: Storage) -> AsyncIterator[httpx2.AsyncClient]:
    app = main.create_app({"AI_SERVICE_KEY": KEY, "AI_MEDIA_ORIGIN": storage.origin})
    async with (
        app.router.lifespan_context(app),
        httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app=app),
            base_url="http://avatar",
            headers={"Authorization": f"Bearer {KEY}"},
            timeout=120,
        ) as client,
    ):
        yield client


def order(storage: Storage, **changes: Any) -> dict[str, Any]:
    return {
        "id": ID,
        "name": "Cô Lan",
        "source": f"{storage.origin}/bucket/source?signature=secret-link",
        "target": f"{storage.origin}/bucket/target?signature=secret-link",
        **changes,
    }


async def test_an_export_becomes_an_examiner(
    client: httpx2.AsyncClient, storage: Storage, mannequin: Path, tmp_path: Path
) -> None:
    storage.files["/bucket/source"] = mannequin.read_bytes()
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert answer.status_code == 200, answer.text
    result = storage.files["/bucket/target"]
    assert answer.json() == {"success": True, "data": {"bytes": len(result)}}

    path = tmp_path / "result.vrm"
    path.write_bytes(result)
    vrm = glb.read(path)
    checks.check(vrm)
    extension = vrm.document["extensions"]["VRMC_vrm"]
    assert extension["specVersion"] == "1.0"
    assert extension["meta"]["name"] == "Cô Lan"
    assert extension["meta"]["commercialUsage"] == "personalNonProfit"
    assert set(checks.VOWELS) <= set(extension["expressions"]["preset"])
    assert {"viseme_aa", "jawOpen", "mouthSmile"} <= set(extension["expressions"]["custom"])
    assert set(extension["humanoid"]["humanBones"]) >= {"head", "leftHand", "rightLittleDistal"}
    # Each shape moves each mesh once, however often a file goes through here.
    storage.files["/bucket/source"] = result
    assert (await client.post("/internal/v1/conversions", json=order(storage))).status_code == 200
    path.write_bytes(storage.files["/bucket/target"])
    again = glb.read(path).document["extensions"]["VRMC_vrm"]["expressions"]
    for kind in ("preset", "custom"):
        assert {name: len(x.get("morphTargetBinds", ())) for name, x in again[kind].items()} == {
            name: len(x.get("morphTargetBinds", ()))
            for name, x in extension["expressions"][kind].items()
        }


async def test_a_face_gets_its_picture(
    client: httpx2.AsyncClient, storage: Storage, mannequin: Path
) -> None:
    storage.files["/bucket/source"] = mannequin.read_bytes()
    await client.post("/internal/v1/conversions", json=order(storage))
    links = order(storage, source=f"{storage.origin}/bucket/target")
    links["target"] = f"{storage.origin}/bucket/picture?signature=secret-link"
    del links["name"]
    answer = await client.post("/internal/v1/portraits", json=links)
    assert answer.status_code == 200, answer.text
    picture = storage.files["/bucket/picture"]
    assert answer.json()["data"]["bytes"] == len(picture)
    assert (picture[:4], picture[8:16]) == (b"RIFF", b"WEBPVP8X")
    width, height = (int.from_bytes(picture[i : i + 3], "little") + 1 for i in (24, 27))
    assert (width, height) == portrait.SIZE
    # The page behind it chooses the colour.
    assert picture[20] & 0x10


async def test_what_can_never_work_is_not_tried_again(
    client: httpx2.AsyncClient, storage: Storage, still: Path
) -> None:
    storage.files["/bucket/source"] = still.read_bytes()
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "NO_FACE_ANIMATION")
    storage.files["/bucket/source"] = b"no avatar"
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "INVALID_FILE")
    assert "/bucket/target" not in storage.files


async def test_a_large_upload_is_refused(
    client: httpx2.AsyncClient, storage: Storage, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(main, "MAX_SOURCE_BYTES", 1000)
    storage.files["/bucket/source"] = bytes(2000)
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "TOO_LARGE")


async def test_storage_that_fails_can_be_tried_again(
    client: httpx2.AsyncClient, storage: Storage
) -> None:
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (503, "MEDIA_HTTP_404")
    storage.refuse = 403
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (503, "MEDIA_HTTP_403")


@pytest.mark.parametrize(
    "url", ["http://169.254.169.254/latest", "http://127.0.0.1.evil.test/x", "file:///etc/passwd"]
)
@pytest.mark.parametrize("field", ["source", "target"])
async def test_only_our_storage_is_asked(
    client: httpx2.AsyncClient, storage: Storage, field: str, url: str
) -> None:
    answer = await client.post("/internal/v1/conversions", json=order(storage, **{field: url}))
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "MEDIA_ORIGIN")


async def test_only_the_backend_gets_in(client: httpx2.AsyncClient, storage: Storage) -> None:
    for header in ("", "Bearer wrong", f"Basic {KEY}"):
        answer = await client.post(
            "/internal/v1/conversions",
            json=order(storage),
            headers={"Authorization": header},
        )
        assert answer.status_code == 401
    assert (await client.get("/readyz", headers={"Authorization": ""})).status_code == 200


async def test_links_and_the_key_stay_out_of_answers_and_logs(
    client: httpx2.AsyncClient, storage: Storage, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    answers = [
        await client.post("/internal/v1/conversions", json=order(storage, name="")),
        await client.post("/internal/v1/conversions", json=order(storage)),
    ]
    assert [a.status_code for a in answers] == [400, 503]
    for text in (*(a.text for a in answers), *(r.getMessage() for r in caplog.records)):
        assert "secret-link" not in text
        assert KEY not in text


@pytest.fixture
def blender(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Iterator[Path]:
    """Another program in the place of Blender."""
    script = tmp_path / "blender"
    monkeypatch.setattr(sys, "executable", str(script))
    yield script


def _program(path: Path, text: str) -> None:
    path.write_text("#!/bin/sh\n" + text)
    path.chmod(0o755)


@pytest.mark.parametrize(
    ("program", "status", "code"),
    [
        ("echo oops; exit 1", 422, "CONVERSION_FAILED"),
        ("echo not json", 422, "CONVERSION_FAILED"),
        ("kill -9 $$", 503, "BLENDER_KILLED"),
        ("""echo '{"refused": "TOO_COMPLEX"}'""", 422, "TOO_COMPLEX"),
        ("""echo '{"bytes": 999999999}'""", 422, "TOO_COMPLEX"),
    ],
)
async def test_a_blender_that_fails(
    client: httpx2.AsyncClient,
    storage: Storage,
    blender: Path,
    program: str,
    status: int,
    code: str,
) -> None:
    _program(blender, program)
    storage.files["/bucket/source"] = b"x"
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (status, code)


async def test_a_blender_that_hangs_is_stopped_with_its_children(
    client: httpx2.AsyncClient,
    storage: Storage,
    blender: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(main, "BLENDER_SECONDS", 0.5)
    child = tmp_path / "child"
    _program(blender, f"sleep 60 & echo $! > {child}\nwait")
    storage.files["/bucket/source"] = b"x"
    answer = await client.post("/internal/v1/conversions", json=order(storage))
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "TOO_SLOW")
    await asyncio.sleep(0.2)
    # Gone, or dead and not yet collected by the first process of this machine.
    status = Path("/proc", child.read_text().strip(), "stat")
    assert not status.exists() or status.read_text().rsplit(")", 1)[1].split()[0] == "Z"


async def test_blender_does_not_learn_the_key(
    client: httpx2.AsyncClient,
    storage: Storage,
    blender: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AI_SERVICE_KEY", KEY)
    seen = tmp_path / "seen"
    _program(blender, f"env > {seen}; exit 1")
    storage.files["/bucket/source"] = b"x"
    await client.post("/internal/v1/conversions", json=order(storage))
    assert KEY not in seen.read_text()


async def test_one_file_at_a_time(
    client: httpx2.AsyncClient, storage: Storage, blender: Path, tmp_path: Path
) -> None:
    diary = tmp_path / "diary"
    _program(blender, f"echo in >> {diary}; sleep 0.2; echo out >> {diary}; exit 1")
    storage.files["/bucket/source"] = b"x"
    await asyncio.gather(
        *(client.post("/internal/v1/conversions", json=order(storage)) for _ in range(3))
    )
    assert diary.read_text().split() == ["in", "out"] * 3


def test_settings_are_complete_or_nothing_starts() -> None:
    for env in (
        {},
        {"AI_SERVICE_KEY": "short", "AI_MEDIA_ORIGIN": "http://minio:9000"},
        {"AI_SERVICE_KEY": KEY, "AI_MEDIA_ORIGIN": "minio"},
    ):
        with pytest.raises(ValueError) as error:
            main.create_app(env)
        assert "short" not in json.dumps(str(error.value)).replace("too_short", "")
