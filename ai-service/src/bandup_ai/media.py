"""Media files from our own storage, turned into the PCM that speech calls need."""

import asyncio
import logging
from tempfile import TemporaryFile
from typing import IO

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
MAX_PCM_BYTES = MAX_AUDIO_SECONDS * PCM_BYTES_PER_SECOND
# Playlist formats are missing on purpose: FFmpeg would open the addresses inside them.
FORMATS = "mov,mp3,aac,flac,ogg,wav,matroska"

# It logs the address of every request, and ours are signed links.
logging.getLogger("httpx2").setLevel(logging.WARNING)


class MediaStore:
    def __init__(self, origin: str | None) -> None:
        self.origin = origin
        self._client = httpx2.AsyncClient(
            follow_redirects=False, trust_env=False, timeout=httpx2.Timeout(None, connect=5)
        )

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
