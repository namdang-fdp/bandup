import base64
import io
import json
import wave
from typing import Any

import pytest
from fake_azure import closed_port, http_server
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from bandup_ai.azure_speech import AzureSpeech
from bandup_ai.providers import (
    AssessedWord,
    Assessment,
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Sound,
)

SECOND = bytes(32_000)
# Cut from a real answer of 2026-12-25.
GOOD: dict[str, Any] = {
    "RecognitionStatus": "Success",
    "NBest": [
        {
            "AccuracyScore": 86.0,
            "FluencyScore": 82.0,
            "ProsodyScore": 85.2,
            "CompletenessScore": 89.0,
            "PronScore": 84.8,
            "Words": [
                {
                    "Word": "at",
                    "Offset": 11_400_000,
                    "Duration": 1_200_000,
                    "AccuracyScore": 97.0,
                    "ErrorType": "None",
                    "Phonemes": [
                        {
                            "Phoneme": "æ",
                            "AccuracyScore": 100.0,
                            "NBestPhonemes": [
                                {"Phoneme": "æ", "Score": 100.0},
                                {"Phoneme": "ɛ", "Score": 85.0},
                            ],
                        }
                    ],
                },
                {
                    "Word": "June",
                    "Offset": 0,
                    "Duration": 0,
                    "AccuracyScore": 0.0,
                    "ErrorType": "Omission",
                },
            ],
        }
    ],
}


def never() -> Assessment:
    raise AssertionError("the example is for the fake provider")


async def ask(url: str, text: str = "at June") -> Assessment | None:
    azure = AzureSpeech("southeastasia", "SECRET-KEY", assess_url=url)
    try:
        return await azure.assess(SECOND, text, never)
    finally:
        await azure.close()


async def answer(response: Response) -> Assessment | None:
    async def handler(_: Request) -> Response:
        return response

    async with http_server(handler) as url:
        return await ask(url)


async def test_reads_the_scores() -> None:
    sound = Sound("æ", 100, (("æ", 100), ("ɛ", 85)))
    assert await answer(JSONResponse(GOOD)) == Assessment(
        84.8,
        86,
        82,
        89,
        85.2,
        (
            AssessedWord("at", 1140, 120, 97, None, (sound,)),
            AssessedWord("June", 0, 0, 0, "Omission", ()),
        ),
    )


async def test_what_is_asked() -> None:
    seen: list[tuple[Request, bytes]] = []

    async def handler(request: Request) -> Response:
        seen.append((request, await request.body()))
        return JSONResponse(GOOD)

    async with http_server(handler) as url:
        await ask(url, "Oanh’s café")
    [(request, body)] = seen
    assert request.query_params["language"] == "en-US"
    assert request.query_params["format"] == "detailed"
    assert request.headers["ocp-apim-subscription-key"] == "SECRET-KEY"
    assert json.loads(base64.b64decode(request.headers["pronunciation-assessment"])) == {
        "ReferenceText": "Oanh’s café",
        "GradingSystem": "HundredMark",
        "Granularity": "Phoneme",
        "Dimension": "Comprehensive",
        "EnableMiscue": "True",
        "EnableProsodyAssessment": "True",
        "PhonemeAlphabet": "IPA",
        "NBestPhonemeCount": 3,
    }
    with wave.open(io.BytesIO(body)) as file:
        assert file.getparams()[:4] == (1, 2, 16_000, 16_000)


@pytest.mark.parametrize("status", ["NoMatch", "InitialSilenceTimeout", "BabbleTimeout"])
async def test_no_speech(status: str) -> None:
    assert await answer(JSONResponse({"RecognitionStatus": status})) is None


@pytest.mark.parametrize(
    ("response", "kind"),
    [
        (Response("SECRET", 429), ProviderUnavailable),
        (Response("SECRET", 401), ProviderUnavailable),
        (Response("SECRET", 400), ProviderRejected),
        (Response("SECRET", 500), ProviderUnclear),
        (Response("SECRET"), ProviderUnclear),
        (JSONResponse({"RecognitionStatus": "Error"}), ProviderUnclear),
    ],
)
async def test_errors(response: Response, kind: type[ProviderError]) -> None:
    with pytest.raises(kind) as error:
        await answer(response)
    assert "SECRET" not in repr(error.value)


async def test_a_closed_port_is_free() -> None:
    with pytest.raises(ProviderUnavailable):
        await ask(closed_port())
