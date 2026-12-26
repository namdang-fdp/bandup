"""GLB files: one JSON document and one block of bytes."""

import json
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Any

MAX_JSON = 4 * 1024 * 1024


class Refused(Exception):
    """The file can never become an examiner. The message is a short code for its owner."""


@dataclass
class Glb:
    document: dict[str, Any]
    binary: bytes

    def view(self, index: int) -> bytes:
        view = self.document["bufferViews"][index]
        start = view.get("byteOffset", 0)
        return self.binary[start : start + view["byteLength"]]

    def replace(self, contents: dict[int, bytes]) -> None:
        """Gives buffer views other bytes and packs all of them again."""
        packed = bytearray()
        for index, view in enumerate(self.document["bufferViews"]):
            content = contents.get(index)
            if content is None:
                content = self.view(index)
            packed += bytes(-len(packed) % 4)
            view["byteOffset"] = len(packed)
            view["byteLength"] = len(content)
            packed += content
        self.binary = bytes(packed)
        self.document["buffers"] = [{"byteLength": len(packed)}]


def read(path: Path) -> Glb:
    data = path.read_bytes()
    try:
        magic, version, length, json_length, json_type = struct.unpack_from("<4sIIII", data)
        if (magic, version, json_type) != (b"glTF", 2, 0x4E4F534A) or length != len(data):
            raise ValueError
        if json_length > MAX_JSON:
            raise ValueError
        end = 20 + json_length
        size, kind = struct.unpack_from("<II", data, end)
        if kind != 0x004E4942 or end + 8 + size > len(data):
            raise ValueError
        document = json.loads(data[20:end])
        if not isinstance(document, dict):
            raise ValueError
    except (struct.error, ValueError, RecursionError):
        raise Refused("INVALID_FILE") from None
    return Glb(document, data[end + 8 : end + 8 + size])


def write(glb: Glb, path: Path) -> None:
    text = json.dumps(glb.document, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    binary = glb.binary + bytes(-len(glb.binary) % 4)
    with path.open("wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(binary)))
        file.write(struct.pack("<II", len(text), 0x4E4F534A) + text)
        file.write(struct.pack("<II", len(binary), 0x004E4942) + binary)
