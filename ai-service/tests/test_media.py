import asyncio
import io
import math
from array import array
from collections.abc import AsyncIterator
from typing import Any

import av
import pytest
from fake_azure import closed_port, http_server
from starlette.requests import Request
from starlette.responses import RedirectResponse, Response, StreamingResponse

from bandup_ai import media
from bandup_ai.azure_speech import _wav
from bandup_ai.media import MediaStore, decode
from bandup_ai.providers import ProviderError, ProviderRejected, ProviderUnavailable

SECOND = 16_000


def tone(seconds: float) -> bytes:
    wave = (int(9000 * math.sin(i / 6)) for i in range(int(seconds * SECOND)))
    return array("h", wave).tobytes()


def clip(form: str, codec: str, *, late: float = 0, picture: bool = False) -> bytes:
    """One second of sound, in a video perhaps, that begins after some seconds."""
    file = io.BytesIO()
    with av.open(file, "w", format=form) as out:
        video: Any = out.add_stream("mpeg4", rate=10) if picture else None
        audio: Any = out.add_stream(codec, rate=44_100)
        if video:
            video.cctx.width = video.cctx.height = 32
            video.cctx.pix_fmt = "yuv420p"
            for i in range(20):
                image = av.VideoFrame(32, 32, "yuv420p")
                image.pts = i
                out.mux(video.encode(image))
            out.mux(video.encode(None))
        frame = av.AudioFrame("s16", "mono", SECOND)
        frame.sample_rate = SECOND
        frame.planes[0].update(tone(1).ljust(frame.planes[0].buffer_size, b"\0"))
        resampler = av.AudioResampler(audio.cctx.format, audio.cctx.layout, 44_100)
        fifo = av.AudioFifo()
        for piece in [*resampler.resample(frame), *resampler.resample(None)]:
            piece.pts = None
            fifo.write(piece)
        at = int(late * 44_100)
        while part := fifo.read(audio.cctx.frame_size or 1024, partial=True):
            part.pts = at
            at += part.samples
            out.mux(audio.encode(part))
        out.mux(audio.encode(None))
    return file.getvalue()


def first_sound(pcm: bytes) -> float:
    return next(i for i, v in enumerate(array("h", pcm)) if abs(v) > 2000) / SECOND


@pytest.mark.parametrize(("form", "codec"), [("mp3", "libmp3lame"), ("mp4", "aac")])
def test_reads_what_the_backend_accepts(form: str, codec: str) -> None:
    pcm = decode(io.BytesIO(clip(form, codec)))
    assert len(pcm) / 32_000 == pytest.approx(1, abs=0.1)
    assert first_sound(pcm) < 0.06


def test_a_late_sound_keeps_its_place_in_the_video() -> None:
    pcm = decode(io.BytesIO(clip("mp4", "aac", late=0.5, picture=True)))
    assert first_sound(pcm) == pytest.approx(0.5, abs=0.06)


def silent_video() -> bytes:
    file = io.BytesIO()
    with av.open(file, "w", format="mp4") as out:
        video: Any = out.add_stream("mpeg4", rate=10)
        video.cctx.width = video.cctx.height = 32
        video.cctx.pix_fmt = "yuv420p"
        out.mux(video.encode(av.VideoFrame(32, 32, "yuv420p")))
        out.mux(video.encode(None))
    return file.getvalue()


@pytest.mark.parametrize(
    "data",
    [b"", b"not a media file" * 100, clip("mp4", "aac")[:300], silent_video(), _wav(b"")],
    ids=["empty", "text", "cut", "no sound", "no samples"],
)
def test_a_broken_file_is_refused_for_good(data: bytes) -> None:
    with pytest.raises(ProviderRejected, match="MEDIA_UNREADABLE"):
        decode(io.BytesIO(data))


def test_ten_minutes_and_no_more() -> None:
    assert len(decode(io.BytesIO(_wav(bytes(600 * 32_000))))) == 600 * 32_000
    with pytest.raises(ProviderRejected, match="MEDIA_TOO_LONG"):
        decode(io.BytesIO(_wav(bytes(601 * 32_000))))


async def test_a_playlist_cannot_open_other_addresses() -> None:
    seen: list[str] = []

    async def handler(request: Request) -> Response:
        seen.append(request.url.path)
        return Response(_wav(tone(1)))

    async with http_server(handler) as url:
        playlist = f"#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\n{url}/inner.ts\n#EXT-X-ENDLIST\n"
        with pytest.raises(ProviderRejected):
            await asyncio.to_thread(decode, io.BytesIO(playlist.encode()))
    assert seen == []


async def fetch(answer: Response, path: str = "/clip") -> bytes:
    async def handler(_: Request) -> Response:
        return answer

    async with http_server(handler) as url:
        store = MediaStore(url)
        try:
            return await store.audio(url + path)
        finally:
            await store.close()


async def test_downloads_without_showing_the_link(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level("INFO")
    sound = _wav(tone(1))
    assert await fetch(Response(sound), "/clip?X-Amz-Signature=SECRET") == tone(1)
    assert "SECRET" not in caplog.text


@pytest.mark.parametrize(
    ("answer", "kind", "code"),
    [
        (RedirectResponse("http://127.0.0.1:1/other"), ProviderUnavailable, "MEDIA_HTTP_307"),
        (Response(status_code=403), ProviderUnavailable, "MEDIA_HTTP_403"),
        (Response(status_code=503), ProviderUnavailable, "MEDIA_HTTP_503"),
        (Response(b"<html>"), ProviderRejected, "MEDIA_UNREADABLE"),
    ],
)
async def test_bad_answers(answer: Response, kind: type[ProviderError], code: str) -> None:
    with pytest.raises(kind, match=code):
        await fetch(answer)


async def test_a_large_file_is_dropped_on_the_way(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(media, "MAX_FILE_BYTES", 100_000)
    sent = 0

    async def endless() -> AsyncIterator[bytes]:
        nonlocal sent
        while True:
            sent += 10_000
            yield bytes(10_000)
            await asyncio.sleep(0)

    async with asyncio.timeout(10):
        # No length in the header: only counting helps.
        with pytest.raises(ProviderRejected, match="MEDIA_TOO_LARGE"):
            await fetch(StreamingResponse(endless()))
    assert sent < 50_000_000


async def test_a_slow_download_ends(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(media, "DOWNLOAD_SECONDS", 0.2)

    async def slow() -> AsyncIterator[bytes]:
        yield b"RIFF"
        await asyncio.sleep(1)

    with pytest.raises(ProviderUnavailable, match="MEDIA_TIMEOUT"):
        await fetch(StreamingResponse(slow()))


async def test_a_storage_that_is_down() -> None:
    store = MediaStore(closed_port())
    with pytest.raises(ProviderUnavailable, match="MEDIA_CONNECTION"):
        await store.audio(closed_port() + "/clip")
    await store.close()


@pytest.mark.parametrize(
    "url",
    [
        "http://minio:9000.evil.com/x",
        "http://minio:9000@evil.com/x",
        "http://minio:90001/x",
        "https://minio:9000/x",
        "http://minio/x",
        "file:///etc/passwd",
        "http://minio:9000",
    ],
)
async def test_other_origins(url: str) -> None:
    store = MediaStore("http://minio:9000")
    assert store.owns("http://minio:9000/bucket/x?a=b")
    assert not store.owns(url)
    with pytest.raises(ProviderRejected, match="MEDIA_ORIGIN"):
        await store.audio(url)
    await store.close()


def test_without_an_origin_nothing_is_ours() -> None:
    nothing: Any = MediaStore(None)
    assert not nothing.owns("None/x")
