import json
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from fake_azure import closed_port, http_server
from starlette.requests import Request
from starlette.responses import Response
from test_azure_tts import connected
from test_endpoints import build, serving
from test_speaking import service

from bandup_ai.providers import (
    FAKE_VOICES,
    ProviderError,
    ProviderUnavailable,
    ProviderUnclear,
    Voice,
)
from bandup_ai.voices import LIST_SECONDS, RETRY_SECONDS, VoiceList

CONTRACT = json.loads((Path(__file__).parent / "contract" / "speaking-voices.json").read_text())


def listed(code: str, **changes: Any) -> dict[str, Any]:
    return {
        "ShortName": code,
        "DisplayName": code.split("-")[2].removesuffix("Neural"),
        "Gender": "Female",
        "Locale": code[:5],
        "VoiceType": "Neural",
        "Status": "GA",
    } | changes


async def ask(answer: Response) -> tuple[Voice, ...]:
    async def handle(request: Request) -> Response:
        assert request.url.path == "/cognitiveservices/voices/list"
        return answer

    async with http_server(handle) as url, connected(url) as azure:
        return await azure.voices()


async def test_only_standard_english_voices_of_adults() -> None:
    found = await ask(
        Response(
            json.dumps(
                [
                    listed("en-GB-SoniaNeural"),
                    listed("en-US-GuyNeural", Gender="Male"),
                    listed("vi-VN-HoaiMyNeural"),
                    listed("en-US-Ava:DragonHDLatestNeural"),
                    listed("en-US-AvaMultilingualNeural"),
                    listed("en-US-AlloyTurboMultilingualNeural"),
                    listed("en-US-AnaNeural"),
                    listed("en-US-NewNeural", Status="Preview"),
                    listed("en-US-BlueNeural", Gender="Neutral"),
                ]
            )
        )
    )
    assert found == (
        Voice("en-GB-SoniaNeural", "Sonia", "en-GB", "FEMALE"),
        Voice("en-US-GuyNeural", "Guy", "en-US", "MALE"),
    )


@pytest.mark.parametrize("body", ["no json", "[{}]", '["text"]'])
async def test_a_list_of_another_shape(body: str) -> None:
    with pytest.raises(ProviderUnclear):
        await ask(Response(body))


async def test_azure_is_away() -> None:
    with pytest.raises(ProviderError):
        await ask(Response(status_code=503))
    async with connected(closed_port()) as azure:
        with pytest.raises(ProviderUnavailable):
            await azure.voices()


async def test_the_list_is_asked_for_once_a_day_and_an_old_one_stays() -> None:
    clock, calls = [0.0], []
    answers: list[Any] = [
        ProviderUnavailable("DOWN"),
        FAKE_VOICES[:1],
        ProviderUnavailable("DOWN"),
        FAKE_VOICES,
    ]

    async def azure() -> tuple[Voice, ...]:
        calls.append(clock[0])
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return tuple(answer)

    voices = VoiceList(azure, lambda: clock[0])
    assert await voices.get() == ()
    assert await voices.get() == ()
    clock[0] += RETRY_SECONDS
    assert await voices.get() == FAKE_VOICES[:1]
    clock[0] += LIST_SECONDS - 1
    await voices.get()
    clock[0] += 1
    assert await voices.get() == FAKE_VOICES[:1]
    clock[0] += RETRY_SECONDS
    assert await voices.get() == FAKE_VOICES
    assert len(calls) == 4


async def test_the_contract(database_url: str) -> None:
    app, _ = build(database_url)
    async with serving(app) as client:
        answer = await client.get("/internal/v1/voices")
        assert answer.json()["data"][:2] == CONTRACT["voices"]


@pytest.mark.parametrize("voice", ["en-US-Ava:DragonHDLatestNeural", "vi-VN-HoaiMyNeural", '"/>'])
async def test_nobody_orders_another_kind_of_voice(database_url: str, voice: str) -> None:
    app, _ = build(database_url)
    body = {
        "requestId": str(uuid4()),
        "userId": str(uuid4()),
        "input": CONTRACT["sample"] | {"voice": voice},
    }
    async with serving(app) as client:
        assert (await client.post("/internal/v1/voice-samples", json=body)).status_code == 400


async def test_a_sample_goes_to_storage_and_is_paid_once(database_url: str) -> None:
    async with service(database_url) as running:
        given = {"voice": "en-GB-SoniaNeural", "uploadUrl": f"{running.origin}/sample?s=1"}
        request = uuid4()
        first = await running.post("voice-samples", given, request)
        assert first.status_code == 200, first.text
        content, kind = running.files["/sample"]
        assert (first.json()["data"]["result"], kind) == ({"sizeBytes": len(content)}, "audio/mpeg")
        running.files.clear()
        assert (await running.post("voice-samples", given, request)).status_code == 200
        assert running.files == {}
