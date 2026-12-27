"""What the browser and the room say to each other. Shapes only, no behaviour."""

from enum import IntEnum
from typing import Annotated, Literal

from pydantic import Field, TypeAdapter, ValidationError

from bandup_ai.providers import PCM_BYTES_PER_SECOND
from bandup_ai.routes import ApiModel

SUBPROTOCOL = "bandup.speaking.v1"
# The number of the turn, before the sound.
HEADER_BYTES = 4
MAX_FRAME_BYTES = HEADER_BYTES + PCM_BYTES_PER_SECOND
MAX_TEXT = 1000


class Close(IntEnum):
    DONE = 1000
    PROTOCOL = 4000
    # The same session was opened somewhere else.
    REPLACED = 4001
    REFUSED = 4003
    REVOKED = 4004
    BUSY = 4009
    FAILED = 4011


class ProtocolError(Exception):
    pass


class Join(ApiModel):
    type: Literal["join"]
    ticket: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{43}$")]


class Ready(ApiModel):
    type: Literal["ready"]


class Leave(ApiModel):
    type: Literal["leave"]


class Ping(ApiModel):
    type: Literal["ping"]


class About(ApiModel):
    """The browser heard the examiner, wants to begin early, finished speaking, or did not
    understand the question."""

    type: Literal["played", "begin", "done", "repeat", "explain"]
    turn: Annotated[int, Field(ge=1)]


class Hold(ApiModel):
    """Stops the clock of an answer, or lets it go on."""

    type: Literal["hold"]
    on: bool


ClientMessage = Join | Ready | Leave | Ping | About | Hold
_message: TypeAdapter[ClientMessage] = TypeAdapter(
    Annotated[ClientMessage, Field(discriminator="type")]
)


def parse(text: str) -> ClientMessage:
    if len(text) > MAX_TEXT:
        raise ProtocolError
    try:
        return _message.validate_json(text)
    except ValidationError:  # It would quote the ticket.
        raise ProtocolError from None


def sound(frame: bytes) -> tuple[int, bytes]:
    """The turn that a piece of an answer belongs to, and its PCM."""
    pcm = frame[HEADER_BYTES:]
    if not pcm or len(pcm) % 2 or len(frame) > MAX_FRAME_BYTES:
        raise ProtocolError
    return int.from_bytes(frame[:HEADER_BYTES], "big"), pcm
