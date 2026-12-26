import copy
import io
import struct
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from PIL import Image

from bandup_avatar import checks, glb, surfaces
from bandup_avatar.glb import Glb, Refused


@pytest.fixture
def avatar(mannequin: Path) -> Glb:
    return glb.read(mannequin)


def test_a_face_that_can_speak_passes(avatar: Glb) -> None:
    checks.check(avatar)


def test_a_face_that_cannot_speak_is_refused(still: Path) -> None:
    with pytest.raises(Refused, match="NO_FACE_ANIMATION"):
        checks.check(glb.read(still))


def test_writing_and_reading_changes_nothing(avatar: Glb, tmp_path: Path) -> None:
    before = copy.deepcopy(avatar.document)
    glb.write(avatar, tmp_path / "again.glb")
    again = glb.read(tmp_path / "again.glb")
    assert again.document == before
    assert again.binary[: len(avatar.binary)] == avatar.binary


@pytest.mark.parametrize(
    "content",
    [
        b"",
        b"glTF",
        b"\x89PNG\r\n\x1a\n" + bytes(100),
        # Says that it is longer than it is.
        struct.pack("<4sIIII", b"glTF", 2, 5000, 4, 0x4E4F534A) + b"{}  ",
        # A JSON part that ends after the file.
        struct.pack("<4sIIII", b"glTF", 2, 24, 4000, 0x4E4F534A) + b"{}  ",
        struct.pack("<4sIIII", b"glTF", 2, 32, 4, 0x4E4F534A)
        + b"nope"
        + struct.pack("<II", 0, 0x004E4942),
        struct.pack("<4sIIII", b"glTF", 2, 32, 4, 0x4E4F534A)
        + b"[1] "
        + struct.pack("<II", 0, 0x004E4942),
    ],
)
def test_other_files_are_refused(content: bytes, tmp_path: Path) -> None:
    path = tmp_path / "file.glb"
    path.write_bytes(content)
    with pytest.raises(Refused, match="INVALID_FILE"):
        glb.read(path)


def _uri(document: dict[str, Any]) -> None:
    document["images"][0] = {"uri": "http://169.254.169.254/latest"}


def _buffer(document: dict[str, Any]) -> None:
    document["buffers"][0]["uri"] = "/etc/passwd"


def _view(document: dict[str, Any]) -> None:
    document["bufferViews"][0]["byteLength"] = 10**9


def _negative(document: dict[str, Any]) -> None:
    document["accessors"][0]["bufferView"] = -1


def _short(document: dict[str, Any]) -> None:
    document["accessors"][0]["count"] += 1000


def _circle(document: dict[str, Any]) -> None:
    nodes = document["nodes"]
    first = next(i for i, node in enumerate(nodes) if node.get("children"))
    nodes[nodes[first]["children"][0]].setdefault("children", []).append(first)


def _empty(document: dict[str, Any]) -> None:
    document.clear()


@pytest.mark.parametrize("damage", [_uri, _buffer, _view, _negative, _short, _circle, _empty])
def test_a_damaged_file_never_reaches_blender(
    avatar: Glb, damage: Callable[[dict[str, Any]], None]
) -> None:
    damage(avatar.document)
    with pytest.raises(Refused, match="INVALID_FILE"):
        checks.check(avatar)


def _nodes(document: dict[str, Any]) -> None:
    document["nodes"] += [{}] * 3000


def _elements(document: dict[str, Any]) -> None:
    document["accessors"][0]["count"] = 10**9


@pytest.mark.parametrize("growth", [_nodes, _elements])
def test_a_huge_scene_is_refused(avatar: Glb, growth: Callable[[dict[str, Any]], None]) -> None:
    growth(avatar.document)
    with pytest.raises(Refused, match="TOO_COMPLEX"):
        checks.check(avatar)


def test_a_huge_picture_is_refused(avatar: Glb) -> None:
    packed = io.BytesIO()
    # 25 million pixels in 25 kilobytes.
    Image.new("1", (5000, 5000)).save(packed, "PNG")
    avatar.replace({avatar.document["images"][0]["bufferView"]: packed.getvalue()})
    with pytest.raises(Refused, match="TOO_COMPLEX"):
        checks.check(avatar)


def test_another_skeleton_is_refused(avatar: Glb) -> None:
    for node in avatar.document["nodes"]:
        node["name"] = "mixamorig:" + node["name"]
    with pytest.raises(Refused, match="NOT_AVATURN"):
        checks.check(avatar)


def test_a_compressed_file_is_refused(avatar: Glb) -> None:
    avatar.document["extensionsRequired"] = ["KHR_draco_mesh_compression"]
    with pytest.raises(Refused, match="UNSUPPORTED_FILE"):
        checks.check(avatar)


def _picture(avatar: Glb, material: dict[str, Any]) -> Image.Image:
    texture = material["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    image = avatar.document["images"][avatar.document["textures"][texture]["source"]]
    picture = Image.open(io.BytesIO(avatar.view(image["bufferView"])))
    assert picture.format is not None
    assert image["mimeType"] == f"image/{picture.format.lower()}"
    return picture


def _with_picture(avatar: Glb, name: str, picture: Image.Image) -> dict[str, Any]:
    material: dict[str, Any] = next(
        m for m in avatar.document["materials"] if m["name"].startswith(name)
    )
    texture = material["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    image = avatar.document["images"][avatar.document["textures"][texture]["source"]]
    packed = io.BytesIO()
    picture.save(packed, "PNG")
    avatar.replace({image["bufferView"]: packed.getvalue()})
    return material


def test_only_pictures_with_holes_stay_png(avatar: Glb) -> None:
    noise = Image.effect_noise((256, 256), 80)
    face = _with_picture(avatar, "Head_Mesh", Image.merge("RGBA", (noise,) * 4))
    hair = _with_picture(avatar, "avaturn_hair_0", Image.merge("RGBA", (noise,) * 4))
    hair["alphaMode"] = "BLEND"
    before = len(avatar.binary)
    surfaces.finish(avatar)
    assert _picture(avatar, face).format == "JPEG"
    assert _picture(avatar, hair).mode == "RGBA"
    assert len(avatar.binary) < before
    checks.check(avatar)


def test_large_pictures_shrink(avatar: Glb) -> None:
    face = _with_picture(avatar, "Head_Mesh", Image.effect_noise((4096, 1024), 80).convert("RGB"))
    surfaces.finish(avatar)
    assert _picture(avatar, face).size == (2048, 512)


def test_surfaces_are_tuned_once(avatar: Glb) -> None:
    def skin() -> dict[str, Any]:
        found: dict[str, Any] = next(
            m for m in avatar.document["materials"] if m["name"].startswith("Head_Mesh")
        )
        return found

    skin()["pbrMetallicRoughness"]["roughnessFactor"] = 0.5
    surfaces.finish(avatar)
    assert skin()["extras"]["bandupSurface"] == "skin"
    assert skin()["pbrMetallicRoughness"]["roughnessFactor"] == pytest.approx(0.49)
    surfaces.finish(avatar)
    assert skin()["pbrMetallicRoughness"]["roughnessFactor"] == pytest.approx(0.49)
    # Clothes are nobody's skin.
    clothes = next(
        m for m in avatar.document["materials"] if m["name"].startswith("avaturn_look_0")
    )
    assert "bandupSurface" not in clothes.get("extras", {})
