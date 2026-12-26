import json
from typing import Any

import pytest

from bandup_ai.room.protocol import (
    About,
    Hold,
    Join,
    Leave,
    Ping,
    ProtocolError,
    Ready,
    parse,
    sound,
)

TICKET = "a" * 43


@pytest.mark.parametrize(
    ("message", "expected"),
    [
        ({"type": "join", "ticket": TICKET}, Join(type="join", ticket=TICKET)),
        ({"type": "ready"}, Ready(type="ready")),
        ({"type": "leave"}, Leave(type="leave")),
        ({"type": "ping"}, Ping(type="ping")),
        ({"type": "played", "turn": 1}, About(type="played", turn=1)),
        ({"type": "begin", "turn": 2}, About(type="begin", turn=2)),
        ({"type": "done", "turn": 3}, About(type="done", turn=3)),
        ({"type": "repeat", "turn": 3}, About(type="repeat", turn=3)),
        ({"type": "explain", "turn": 3}, About(type="explain", turn=3)),
        ({"type": "hold", "on": True}, Hold(type="hold", on=True)),
    ],
)
def test_messages(message: dict[str, Any], expected: object) -> None:
    assert parse(json.dumps(message)) == expected


@pytest.mark.parametrize(
    "text",
    [
        "",
        "null",
        "[]",
        "not json",
        '{"type": "other"}',
        '{"type": "ready", "more": 1}',
        '{"type": "done"}',
        '{"type": "done", "turn": 0}',
        '{"type": "join", "ticket": "short"}',
        json.dumps({"type": "join", "ticket": "a" * 42 + " "}),
        json.dumps({"type": "ready", "padding": "x" * 1000}),
    ],
)
def test_anything_else_is_refused_without_quoting_it(text: str) -> None:
    with pytest.raises(ProtocolError) as error:
        parse(text)
    assert error.value.args == ()
    assert error.value.__cause__ is None


def test_sound_names_its_turn() -> None:
    assert sound(b"\0\0\1\2" + b"ab") == (258, b"ab")


@pytest.mark.parametrize("size", [0, 3, 4, 5, 4 + 32_002])
def test_bad_sound(size: int) -> None:
    with pytest.raises(ProtocolError):
        sound(bytes(size))
