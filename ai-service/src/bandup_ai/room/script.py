"""What a session consists of. Spring writes it from a published test, so nothing here knows how
an exam is built."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import ConfigDict, Field

from bandup_ai.routes import Accounts, ApiModel

Line = Annotated[str, Field(min_length=1, max_length=2000)]


class RoomModel(ApiModel):
    """Read from Spring with its names, and built here with ours."""

    model_config = ConfigDict(validate_by_name=True)


class Turn(RoomModel):
    """The examiner speaks, and the learner answers when there is time for it."""

    say: Line
    question_id: UUID | None = None
    prepare_seconds: Annotated[int, Field(ge=0, le=120)] = 0
    # None: a line that needs no answer.
    answer_seconds: Annotated[int, Field(ge=5, le=300)] | None = None


class Card(RoomModel):
    """What lies on the desk during a part. The room only passes it on."""

    title: Annotated[str, Field(max_length=200)]
    text: Annotated[str, Field(max_length=4000)]
    options: Annotated[list[Annotated[str, Field(max_length=500)]], Field(max_length=10)] = []
    ideas: Annotated[list[Annotated[str, Field(max_length=500)]], Field(max_length=10)] = []


class Part(RoomModel):
    number: Annotated[int, Field(ge=1, le=9)]
    code: Annotated[str, Field(pattern=r"^[A-Z0-9_]{1,40}$")]
    # None: only the session has a limit.
    seconds: Annotated[int, Field(ge=10, le=900)] | None = None
    card: Card | None = None
    turns: Annotated[list[Turn], Field(min_length=1, max_length=60)]


class Plan(RoomModel):
    session_id: UUID
    user_id: UUID
    # EXAM follows the script. PRACTICE may ask more after an answer.
    mode: Literal["EXAM", "PRACTICE"]
    voice: Annotated[str, Field(pattern=r"^[a-z]{2}-[A-Z]{2}-[A-Za-z]{1,40}Neural$")]
    seconds: Annotated[int, Field(ge=10, le=900)]
    parts: Annotated[list[Part], Field(min_length=1, max_length=5)]
    closing: Line
    # Somebody was in this room before. Without a running room it cannot go on.
    resumed: bool = False
    # Those that a new room may use. Somebody who comes back does not need any.
    accounts: Accounts = ["FREE"]
