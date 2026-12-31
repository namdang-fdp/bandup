"""Amazon Transcribe and Amazon Polly.

Transcribe hears listening clips and what a learner says to Tom. Polly reads text aloud and never
gets a recording.
"""

import asyncio
from collections.abc import Callable, Mapping
from typing import Any
from xml.sax.saxutils import escape, quoteattr

import boto3
from botocore.config import Config
from botocore.exceptions import (
    ClientError,
    ConnectTimeoutError,
    EndpointConnectionError,
    ProxyConnectionError,
    ReadTimeoutError,
    SSLError,
)

from bandup_ai.providers import (
    ProviderError,
    ProviderRejected,
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    SpeechText,
    Word,
    audio_seconds,
    flac,
    one_segment,
)

# Under the 120 seconds of the route, so that no thread outlives its call.
READ_SECONDS = 100
# Under that of the routes that read aloud.
POLLY_SECONDS = 15
# For sound as short as a line to Tom. His route gives up after 4 seconds, and threads are few.
SHORT_SOUND = 15
SHORT_READ_SECONDS = 10
# AWS refuses a wrong key with status 400, like a wrong request, so the names decide.
REFUSED = {
    "AccessDeniedException",
    "ExpiredTokenException",
    "IncompleteSignatureException",
    "InvalidClientTokenId",
    "InvalidSignatureException",
    "LimitExceededException",
    "MissingAuthenticationTokenException",
    "OptInRequired",
    "ServiceQuotaExceededException",
    "SignatureDoesNotMatch",
    "SubscriptionRequiredException",
    "ThrottlingException",
    "TooManyRequestsException",
    "UnrecognizedClientException",
}


def _client(
    service: str, region: str, key_id: str, secret: str, url: str | None, seconds: int
) -> Any:
    return boto3.client(
        service,
        region_name=region,
        # Given here, so that boto3 never looks for others on the machine.
        aws_access_key_id=key_id,
        aws_secret_access_key=secret,
        endpoint_url=url,
        config=Config(
            connect_timeout=5,
            read_timeout=seconds,
            # The operation runner records and repeats calls.
            retries={"total_max_attempts": 1},
        ),
    )


def _call[T](ask: Callable[[], T]) -> T:
    try:
        return ask()
    except ClientError as error:
        raise _refusal(error.response) from None
    except (
        ConnectTimeoutError,
        EndpointConnectionError,
        ProxyConnectionError,
        SSLError,
    ):
        raise ProviderUnavailable("CONNECT") from None
    except ReadTimeoutError:
        raise ProviderUnclear("TIMEOUT") from None
    except Exception as error:  # The message could quote the request.
        raise ProviderUnclear(type(error).__name__) from None


class AwsSpeech:
    def __init__(self, region: str, key_id: str, secret: str, *, url: str | None = None) -> None:
        self._client = _client("transcribe", region, key_id, secret, url, READ_SECONDS)
        self._short = _client("transcribe", region, key_id, secret, url, SHORT_READ_SECONDS)

    async def close(self) -> None:
        await asyncio.to_thread(self._client.close)
        await asyncio.to_thread(self._short.close)

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        return await asyncio.to_thread(self._transcribe, pcm)

    def _transcribe(self, pcm: bytes) -> tuple[Segment, ...]:
        client = self._short if audio_seconds(pcm) <= SHORT_SOUND else self._client
        answer = _call(
            lambda: client.transcribe_audio(Media={"MediaBytes": flac(pcm)}, Language="en")
        )
        try:
            results = answer["TranscriptResponse"]["Results"]
            words = [_word(item) for item in results.get("Items", []) if "StartTime" in item]
            return one_segment(results.get("Transcript", ""), words)
        except Exception:
            raise ProviderUnclear("UNREADABLE") from None


class PollyReader:
    """The voice comes with every text. It has to be a neural one: others have another price."""

    def __init__(self, region: str, key_id: str, secret: str, *, url: str | None = None) -> None:
        self._client = _client("polly", region, key_id, secret, url, POLLY_SECONDS)

    async def close(self) -> None:
        await asyncio.to_thread(self._client.close)

    async def synthesize(self, speech: SpeechText) -> bytes:
        return await asyncio.to_thread(self._synthesize, speech)

    def _synthesize(self, speech: SpeechText) -> bytes:
        if speech.format != "mp3":
            raise ProviderRejected("FORMAT")

        # Plain text, or markup that is built here around escaped values, so nothing in either can
        # be a command to the voice.
        kind, text = "text", speech.text
        if speech.ipa:
            told = quoteattr(speech.ipa)
            kind = "ssml"
            text = f'<speak><phoneme alphabet="ipa" ph={told}>{escape(text)}</phoneme></speak>'

        def ask() -> bytes:
            answer = self._client.synthesize_speech(
                Engine="neural",
                VoiceId=speech.voice,
                TextType=kind,
                Text=text,
                OutputFormat="mp3",
            )
            with answer["AudioStream"] as stream:
                audio: bytes = stream.read()
            return audio

        audio = _call(ask)
        if not audio:
            raise ProviderUnclear("EMPTY")
        return audio


def _word(item: Mapping[str, Any]) -> Word:
    """Punctuation has no times, so it never gets here."""
    start, end = round(item["StartTime"] * 1000), round(item["EndTime"] * 1000)
    return Word(item["Content"], start, end - start, None, None)


def _refusal(response: Mapping[str, Any]) -> ProviderError:
    code = response.get("Error", {}).get("Code", "")
    status = response.get("ResponseMetadata", {}).get("HTTPStatusCode", 0)
    if code in REFUSED:
        return ProviderUnavailable(code)
    if status in (401, 403, 404, 429):
        return ProviderUnavailable(f"HTTP_{status}")
    return ProviderUnclear(f"HTTP_{status}")
