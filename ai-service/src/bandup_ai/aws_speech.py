"""Amazon Transcribe, for recordings that no learner waits for."""

import asyncio
from collections.abc import Callable, Mapping
from typing import Any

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
    ProviderUnavailable,
    ProviderUnclear,
    Segment,
    Word,
    flac,
    one_segment,
)

# Under the 120 seconds of the route, so that no thread outlives its call.
READ_SECONDS = 100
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


class AwsSpeech:
    def __init__(self, region: str, key_id: str, secret: str, *, url: str | None = None) -> None:
        self._client = boto3.client(
            "transcribe",
            region_name=region,
            # Given here, so that boto3 never looks for others on the machine.
            aws_access_key_id=key_id,
            aws_secret_access_key=secret,
            endpoint_url=url,
            config=Config(
                connect_timeout=5,
                read_timeout=READ_SECONDS,
                # The operation runner records and repeats calls.
                retries={"total_max_attempts": 1},
            ),
        )

    async def close(self) -> None:
        await asyncio.to_thread(self._client.close)

    async def transcribe(
        self, pcm: bytes, example: Callable[[], tuple[Segment, ...]] | None = None
    ) -> tuple[Segment, ...]:
        return await asyncio.to_thread(self._transcribe, pcm)

    def _transcribe(self, pcm: bytes) -> tuple[Segment, ...]:
        try:
            answer = self._client.transcribe_audio(Media={"MediaBytes": flac(pcm)}, Language="en")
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
        try:
            results = answer["TranscriptResponse"]["Results"]
            words = [_word(item) for item in results.get("Items", []) if "StartTime" in item]
            return one_segment(results.get("Transcript", ""), words)
        except Exception:
            raise ProviderUnclear("UNREADABLE") from None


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
