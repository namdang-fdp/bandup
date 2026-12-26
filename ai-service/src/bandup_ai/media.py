"""Files from our own storage, turned into the PCM, the text or the pictures that calls need."""

import asyncio
import json
import logging
import sys
from tempfile import TemporaryFile
from typing import IO, Any

import av
import httpx2

from bandup_ai.providers import (
    MAX_AUDIO_SECONDS,
    PCM_BYTES_PER_SECOND,
    ProviderRejected,
    ProviderUnavailable,
)

MAX_FILE_BYTES = 100 * 1024 * 1024
DOWNLOAD_SECONDS = 60.0
UPLOAD_SECONDS = 20.0
UPLOAD_PAUSES = (0.5, 2.0)
MAX_DOCUMENT_BYTES = 20 * 1024 * 1024
READ_SECONDS = 45.0
MAX_PCM_BYTES = MAX_AUDIO_SECONDS * PCM_BYTES_PER_SECOND
# Playlist formats are missing on purpose: FFmpeg would open the addresses inside them.
FORMATS = "mov,mp3,aac,flac,ogg,wav,matroska"

log = logging.getLogger(__name__)
# It logs the address of every request, and ours are signed links.
logging.getLogger("httpx2").setLevel(logging.WARNING)


class MediaStore:
    def __init__(self, origin: str | None) -> None:
        self.origin = origin
        self._client = httpx2.AsyncClient(
            follow_redirects=False, trust_env=False, timeout=httpx2.Timeout(None, connect=5)
        )
        self._turn = asyncio.Lock()

    async def close(self) -> None:
        await self._client.aclose()

    def owns(self, url: str) -> bool:
        return self.origin is not None and url.startswith(f"{self.origin}/")

    async def audio(self, url: str) -> bytes:
        """Raises ProviderRejected for a file that can never work."""
        # On disk: a video may be larger than the memory of the container.
        with TemporaryFile() as file:
            await self.fetch(url, file, MAX_FILE_BYTES)
            return await asyncio.to_thread(decode, file)

    async def document(self, url: str, *arguments: str) -> dict[str, Any]:
        """What documents.py says about one file. One at a time, each in a process of its own.

        Raises ProviderRejected with a code for the user when the file can never be read.
        """
        async with self._turn:
            with TemporaryFile() as file:
                await self.fetch(url, file, MAX_DOCUMENT_BYTES)
                process = await asyncio.create_subprocess_exec(
                    *(sys.executable, "-I", "-m", "bandup_ai.documents", *arguments),
                    stdin=file,
                    stdout=asyncio.subprocess.PIPE,
                    # A parser may quote the file.
                    stderr=asyncio.subprocess.DEVNULL,
                    env={},
                )
                try:
                    async with asyncio.timeout(READ_SECONDS):
                        answer, _ = await process.communicate()
                except TimeoutError:
                    raise ProviderRejected("FILE_TOO_SLOW") from None
                finally:
                    if process.returncode is None:
                        process.kill()
                        await process.wait()
        try:
            if process.returncode:
                raise ValueError
            result: dict[str, Any] = json.loads(answer)
        except ValueError:
            log.warning("reading a file ended with %s", process.returncode)
            raise ProviderRejected("FILE_BROKEN") from None
        if "refused" in result:
            raise ProviderRejected(result["refused"])
        return result

    async def store(self, url: str, content: bytes, content_type: str) -> None:
        """Puts a file where a signed link of the backend says. Tries harder: it was paid for."""
        if not self.owns(url):
            raise ProviderRejected("MEDIA_ORIGIN")
        for pause in (*UPLOAD_PAUSES, None):
            try:
                async with asyncio.timeout(UPLOAD_SECONDS):
                    response = await self._client.put(
                        url, content=content, headers={"Content-Type": content_type}
                    )
                if response.status_code == 200:
                    return
                code = f"MEDIA_HTTP_{response.status_code}"
            except TimeoutError:
                code = "MEDIA_TIMEOUT"
            except httpx2.HTTPError, httpx2.InvalidURL:  # The message would quote the link.
                code = "MEDIA_CONNECTION"
            if pause is None:
                raise ProviderUnavailable(code)
            await asyncio.sleep(pause)

    async def fetch(self, url: str, file: IO[bytes], limit: int) -> None:
        """Leaves the file at its start. Raises ProviderRejected when it can never work."""
        if not self.owns(url):
            raise ProviderRejected("MEDIA_ORIGIN")
        try:
            async with asyncio.timeout(DOWNLOAD_SECONDS):
                await self._download(url, file, limit)
        except TimeoutError:
            raise ProviderUnavailable("MEDIA_TIMEOUT") from None
        except httpx2.HTTPError, httpx2.InvalidURL:  # The message would quote the link.
            raise ProviderUnavailable("MEDIA_CONNECTION") from None
        file.seek(0)

    async def _download(self, url: str, file: IO[bytes], limit: int) -> None:
        async with self._client.stream("GET", url) as response:
            if response.status_code != 200:
                # Even 403 and 404: the next try comes with a new link.
                raise ProviderUnavailable(f"MEDIA_HTTP_{response.status_code}")
            size = 0
            async for chunk in response.aiter_raw():
                size += len(chunk)
                if size > limit:
                    raise ProviderRejected("MEDIA_TOO_LARGE")
                file.write(chunk)


def decode(file: IO[bytes]) -> bytes:
    """Byte 32 of the result is millisecond 1 of the player, also in a video."""
    pcm = bytearray()
    try:
        with av.open(file, "r", options={"format_whitelist": FORMATS}) as media:
            stream = media.streams.audio[0]
            resampler = av.AudioResampler("s16", "mono", 16_000)
            for packet in media.demux(stream):
                try:
                    frames = packet.decode()
                except av.InvalidDataError:
                    continue  # Players skip a damaged piece too.
                for frame in frames:
                    if not pcm and frame.time is not None:
                        # The sound of a video may start after the picture.
                        late = frame.time - (media.start_time or 0) / av.time_base
                        pcm += bytes(2 * min(max(0, round(late * 16_000)), MAX_PCM_BYTES))
                    for piece in resampler.resample(frame):
                        pcm += bytes(piece.planes[0])[: piece.samples * 2]
                    if len(pcm) > MAX_PCM_BYTES:
                        raise ProviderRejected("MEDIA_TOO_LONG")
            for piece in resampler.resample(None):
                pcm += bytes(piece.planes[0])[: piece.samples * 2]
    except av.FFmpegError, IndexError, ValueError:
        raise ProviderRejected("MEDIA_UNREADABLE") from None
    if not pcm:
        raise ProviderRejected("MEDIA_UNREADABLE")
    # A slice of its own would be a third copy of up to 19 MB.
    return bytes(memoryview(pcm)[:MAX_PCM_BYTES])
