import asyncio
import gc
from typing import Any

import pytest
from azure.cognitiveservices.speech import SpeechRecognizer
from fake_azure import speech_server
from test_azure_stt import SECOND, connected, phrase

from bandup_ai.providers import ProviderUnclear


async def until(done: Any) -> None:
    async with asyncio.timeout(10):
        while not done():
            await asyncio.sleep(0.01)


async def test_words_are_heard_while_somebody_speaks() -> None:
    heard: list[str] = []
    said = [phrase("hello", 0), phrase("there", 1000)]
    async with (
        speech_server(said, ["hel", "hello th"]) as server,
        connected(server.url) as azure,
        azure.listen(heard.append) as listening,
    ):
        listening.write(SECOND)
        listening.write(SECOND)
        await until(lambda: "hel" in heard)
        listening.write(SECOND)
        await until(lambda: "hello th" in heard)
        segments = await listening.finish()
    assert [segment.text for segment in segments] == ["hello.", "there."]
    # The SDK adds a WAV header.
    assert 0 <= server.audio_bytes - 3 * len(SECOND) < 100


async def test_finished_phrases_stay_in_front_of_the_guess() -> None:
    heard: list[str] = []
    async with (
        speech_server([phrase("hello", 0), phrase("there", 1000)]) as server,
        connected(server.url) as azure,
        azure.listen(heard.append) as listening,
    ):
        listening.write(SECOND)
        await listening.finish()
    assert heard == ["hello.", "hello. there."]


async def test_nobody_spoke() -> None:
    async with speech_server([]) as server, connected(server.url) as azure:
        async with azure.listen(lambda _: None) as listening:
            listening.write(SECOND)
            assert await listening.finish() == ()


async def test_a_lost_connection_shows_at_the_end() -> None:
    async with speech_server("drop") as server, connected(server.url) as azure:
        async with azure.listen(lambda _: None) as listening:
            for _ in range(5):
                listening.write(SECOND)
                await asyncio.sleep(0.05)
            with pytest.raises(ProviderUnclear):
                await listening.finish()


async def test_leaving_early_hangs_up() -> None:
    async with speech_server("hang") as server, connected(server.url) as azure:
        async with azure.listen(lambda _: None) as listening:
            listening.write(SECOND)
    assert [o for o in gc.get_objects() if type(o) is SpeechRecognizer] == []
