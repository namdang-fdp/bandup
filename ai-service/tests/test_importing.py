"""From the file of a stranger to the parts of a test, over HTTP."""

import asyncio
import json
import sys
from argparse import Namespace
from collections.abc import AsyncIterator, Mapping, Sequence
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any
from uuid import uuid4

import httpx2
import live_import
import pytest
from fake_azure import http_server
from files import lines, paragraph, pdf, photo, word
from sqlalchemy.ext.asyncio import AsyncEngine
from starlette.requests import Request
from starlette.responses import Response
from test_endpoints import KEY, serving
from test_listening import attempts
from test_listening_contract import sample

from bandup_ai import media
from bandup_ai.config import Settings
from bandup_ai.importing import (
    DocumentInput,
    DocumentReading,
    ImportedPart,
    Outline,
    OutlineInput,
    PageInput,
    PageText,
    PartInput,
    read_outline,
    read_part,
)
from bandup_ai.ledger import Ledger
from bandup_ai.main import create_app
from bandup_ai.media import MediaStore
from bandup_ai.operations import OperationRunner
from bandup_ai.providers import FakeLlm, LlmReply, ProviderRejected
from bandup_ai.routes import ApiModel

pytestmark = pytest.mark.usefixtures("engine")

PAPER = [
    "READING PASSAGE 1",
    "Rivers move sand. Every river does.",
    "1. What do rivers move?",
    "A. sand",
    "B. trees",
    "2. Which rivers?",
    "A. all",
    "B. none",
]


@pytest.mark.parametrize(
    ("name", "given", "result"),
    [
        ("document-readings", DocumentInput, DocumentReading),
        ("page-transcriptions", PageInput, PageText),
        ("test-outlines", OutlineInput, Outline),
        ("test-parts", PartInput, ImportedPart),
    ],
)
def test_the_contract(name: str, given: type[ApiModel], result: type[ApiModel]) -> None:
    contract = sample(name)
    given.model_validate(contract["input"])
    dumped = result.model_validate(contract["result"]).model_dump(mode="json", by_alias=True)
    assert dumped == contract["result"]


@asynccontextmanager
async def service(
    database_url: str,
    files: Mapping[str, bytes],
    script: Mapping[str, Sequence[LlmReply | Exception | float]] | None = None,
    llm: FakeLlm | None = None,
) -> AsyncIterator[Any]:
    async def storage(request: Request) -> Response:
        file = files.get(request.url.path)
        return Response(status_code=404) if file is None else Response(file)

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
            app.state.runner = OperationRunner(
                app.state.ledger, {"foundry": llm or FakeLlm(script)}, media=app.state.media
            )

            async def post(path: str, given: Any, request: Any = None) -> httpx2.Response:
                if "mediaUrl" in given:
                    given = given | {"mediaUrl": origin + given["mediaUrl"]}
                if "pictureUrls" in given:
                    given = given | {"pictureUrls": [origin + url for url in given["pictureUrls"]]}
                ids = {"requestId": str(request or uuid4()), "userId": str(request or uuid4())}
                return await client.post(f"/internal/v1/{path}", json=ids | {"input": given})

            yield post


async def test_from_a_file_to_a_part(database_url: str, engine: AsyncEngine) -> None:
    files = {"/a": pdf([lines(*PAPER)]), "/b": word(paragraph("ANSWER KEY") + paragraph("1 A 2 B"))}
    async with service(database_url, files) as post:
        test = (await post("document-readings", {"mediaUrl": "/a"})).json()["data"]
        answers = (await post("document-readings", {"mediaUrl": "/b"})).json()["data"]
        assert test["provider"] and test["model"]
        assert await attempts(engine) == []
        text = test["result"]["pages"][0]["text"].split("\n")
        assert text == PAPER
        every = [*text, *answers["result"]["pages"][0]["text"].split("\n")]
        given = {
            "examCode": "VSTEP",
            "parts": ["LISTENING_PART_1", "READING_PASSAGE_1"],
            "lines": every,
            "answersFrom": 9,
        }
        outline = (await post("test-outlines", given)).json()["data"]["result"]
        assert outline == {
            "parts": [
                {
                    "part": "READING_PASSAGE_1",
                    "text": [{"from": 1, "to": 8}],
                    "answers": [{"from": 9, "to": 10}],
                }
            ]
        }
        request = uuid4()
        given = {
            "examCode": "VSTEP",
            "part": "READING_PASSAGE_1",
            "questionTypes": ["MCQ_SINGLE"],
            "text": "\n".join(every[:8]),
            "answers": "\n".join(every[8:]),
        }
        first = await post("test-parts", given, request)
        again = await post("test-parts", given, request)
        assert again.json() == first.json()
    part = first.json()["data"]["result"]
    assert part["content"]["passage"] == "\n\n".join(PAPER[:2])
    questions = part["groups"][0]["questions"]
    assert [(q["number"], q["answers"]) for q in questions] == [(1, ["A"]), (2, ["B"])]
    assert [step for step, _, _ in await attempts(engine)] == ["outline", "copy"]


@pytest.mark.parametrize(
    ("file", "given", "status", "code"),
    [
        (b"MZ", {}, 422, "FILE_TYPE"),
        (b"%PDF-1.7 broken", {}, 422, "FILE_BROKEN"),
        (pdf([lines("x")]), {"fromPage": 9}, 422, "FILE_PAGES"),
        (pdf([lines("x")] * 31), {}, 422, "FILE_TOO_LONG"),
        (None, {}, 503, "MEDIA_UNAVAILABLE"),
    ],
)
async def test_a_file_that_cannot_be_read(
    database_url: str, file: bytes | None, given: dict[str, Any], status: int, code: str
) -> None:
    async with service(database_url, {"/a": file} if file else {}) as post:
        answer = await post("document-readings", {"mediaUrl": "/a", **given})
    assert (answer.status_code, answer.json()["error"]["code"]) == (status, code)


async def test_a_page_is_read_from_its_picture(database_url: str, engine: AsyncEngine) -> None:
    scan = pdf([photo(), photo()])
    script = {
        "gpt-5.4-mini": [LlmReply(" 1. What?\nA. sand \n", 3000, 20), LlmReply("[blank]", 1, 1)]
    }
    async with service(database_url, {"/a": scan, "/b": photo()}, script) as post:
        request = uuid4()
        first = await post("page-transcriptions", {"mediaUrl": "/a", "page": 2}, request)
        assert first.json()["data"]["result"] == {"text": "1. What?\nA. sand"}
        # The link is another one on every try. The page is paid for once.
        again = await post("page-transcriptions", {"mediaUrl": "/a?new", "page": 2}, request)
        assert again.json() == first.json()
        blank = await post("page-transcriptions", {"mediaUrl": "/b"})
        assert blank.json()["data"]["result"] == {"text": ""}
        gone = await post("page-transcriptions", {"mediaUrl": "/c"})
        assert (gone.status_code, gone.json()["error"]["code"]) == (503, "AI_UNAVAILABLE")
        missing = await post("page-transcriptions", {"mediaUrl": "/a", "page": 3})
        assert (missing.status_code, missing.json()["error"]["code"]) == (422, "AI_FAILED")
    assert [step for step, _, _ in await attempts(engine)] == ["transcribe"] * 2


async def test_only_our_storage_is_read(database_url: str) -> None:
    async with service(database_url, {}) as post:
        for path in ("document-readings", "page-transcriptions"):
            answer = await post(path, {"mediaUrl": ".evil.example/a"})
            assert answer.status_code == 400


class Files(MediaStore):
    async def fetch(self, url: str, file: Any, limit: int) -> None:
        file.write(b"nothing")
        file.seek(0)


def program(monkeypatch: pytest.MonkeyPatch, tmp_path: Path, code: str) -> MediaStore:
    """A reader that starts this script instead of documents.py."""
    script = tmp_path / "python"
    script.write_text(f"#!/bin/sh\n{code}\n")
    script.chmod(0o755)
    monkeypatch.setattr(sys, "executable", str(script))
    return Files("http://x")


@pytest.mark.parametrize(
    ("code", "refusal"),
    [
        ("kill -SEGV $$", "FILE_BROKEN"),
        ("echo nonsense", "FILE_BROKEN"),
        ("exec sleep 30", "FILE_TOO_SLOW"),
        # Nothing of the service's settings is there to be stolen.
        ('[ -z "$AI_SERVICE_KEY" ] && echo \'{"refused": "NO_KEY"}\'', "NO_KEY"),
    ],
)
async def test_a_parser_that_goes_wrong(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, code: str, refusal: str
) -> None:
    # A crash can take longer than that on a busy machine that keeps core dumps.
    monkeypatch.setattr(media, "READ_SECONDS", 0.5 if refusal == "FILE_TOO_SLOW" else 10)
    monkeypatch.setenv("AI_SERVICE_KEY", "secret")
    reader = program(monkeypatch, tmp_path, code)
    with pytest.raises(ProviderRejected, match=refusal):
        await reader.document("http://x/a", "read", "1", "0")


async def test_one_file_at_a_time(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    busy = tmp_path / "busy"
    reader = program(
        monkeypatch,
        tmp_path,
        f'mkdir {busy} || exit 1; sleep 0.1; rmdir {busy}; echo \'{{"refused": "FINE"}}\'',
    )
    calls = [reader.document("http://x/a", "read", "1", "0") for _ in range(4)]
    ended = await asyncio.gather(*calls, return_exceptions=True)
    assert [str(error) for error in ended] == ["FINE"] * 4


def place(first: int, last: int) -> dict[str, int]:
    return {"from": first, "to": last}


def test_an_outline_only_points() -> None:
    wanted = OutlineInput.model_validate(
        {
            "examCode": "VSTEP",
            "parts": ["READING_PASSAGE_1", "WRITING_TASK_1"],
            "lines": ["a", "b", "c"],
        }
    )

    def read(*parts: dict[str, Any]) -> list[dict[str, Any]]:
        outline = read_outline(wanted, json.dumps({"parts": parts}))
        return list(outline.model_dump(mode="json", by_alias=True)["parts"])

    writing = {"part": "WRITING_TASK_1", "text": [place(3, 99)], "answers": []}
    reading = {"part": "READING_PASSAGE_1", "text": [place(1, 2)], "answers": [place(8, 9)]}
    # In the order of the paper, inside the file, and the first test only.
    assert read(writing, reading, writing | {"text": [place(1, 1)]}) == [
        reading | {"answers": []},
        writing | {"text": [place(3, 3)]},
    ]
    assert read() == []
    for wrong in (
        reading | {"part": "SPEAKING_PART_1"},
        reading | {"text": [place(2, 1)]},
        reading | {"text": []},
        reading | {"note": "Rivers move sand."},
    ):
        with pytest.raises(ValueError):
            read(wrong)


def test_answers_need_a_place_to_come_from() -> None:
    question = {"number": 1, "text": "What?", "options": [], "answers": ["A"]}
    group = {"kind": "MCQ_SINGLE", "instructions": "", "text": "", "transcript": "", "options": []}
    reply = {"title": "T" * 300, "instructions": "", "passage": "Words.", "transcript": ""}

    def read(answers: str, kind: str = "MCQ_SINGLE") -> ImportedPart:
        wanted = PartInput.model_validate(
            {
                "examCode": "VSTEP",
                "part": "READING_PASSAGE_1",
                "questionTypes": ["MCQ_SINGLE"],
                "text": "Words. 1. What?",
                "answers": answers,
            }
        )
        return read_part(
            wanted,
            json.dumps(reply | {"groups": [group | {"kind": kind, "questions": [question]}]}),
        )

    assert read("1 A").groups[0].questions[0].answers == ["A"]
    assert read(" \n").groups[0].questions[0].answers == []
    assert read("1 A").title == "T" * 200
    with pytest.raises(ValueError):
        read("1 A", "SHORT_ANSWER")


async def test_the_live_script_goes_all_the_way(
    engine: AsyncEngine, capsys: pytest.CaptureFixture[str]
) -> None:
    """Only its owner runs it for money, so nobody else would notice that it broke."""
    media = live_import.OneFile(live_import.sample())
    runner = OperationRunner(Ledger(engine), {"foundry": FakeLlm()}, media=media)
    await live_import.import_test(runner, media, Namespace(exam="VSTEP", pages=(1, 0)))
    assert "MCQ_SINGLE" in capsys.readouterr().out
    assert [step for step, _, _ in await attempts(engine)] == ["transcribe", "outline", "copy"]
