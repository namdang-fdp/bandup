"""What a file must look like before Blender opens it, and before a browser does."""

import io
import json
from importlib.resources import files
from typing import Any

from PIL import Image

from bandup_avatar.glb import Glb, Refused

PROFILE: dict[str, Any] = json.loads(files("bandup_avatar").joinpath("avaturn.json").read_text())
VOWELS = {
    "aa": "viseme_aa",
    "ih": "viseme_I",
    "ou": "viseme_U",
    "ee": "viseme_E",
    "oh": "viseme_O",
}
# Without these a mouth would open and show nothing that moves.
MOUTH = ("Head_Mesh", "Teeth_Mesh", "Tongue_Mesh")

MAX_NODES = 2000
MAX_DEPTH = 128
MAX_MESHES = 200
MAX_ACCESSORS = 10_000
MAX_ELEMENTS = 12_000_000
MAX_IMAGES = 128
MAX_SIDE = 4096
EXTENSIONS = {"KHR_materials_ior", "VRMC_vrm"}

COMPONENTS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
TYPES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


def check(glb: Glb) -> None:
    """Raises Refused for anything but a face that can speak."""
    try:
        _structure(glb)
        _face(glb.document)
    except (KeyError, IndexError, TypeError, AttributeError, ValueError, OSError):
        raise Refused("INVALID_FILE") from None


def _structure(glb: Glb) -> None:
    document = glb.document
    if document["asset"]["version"] != "2.0":
        raise ValueError
    if set(document.get("extensionsRequired", ())) - EXTENSIONS:
        raise Refused("UNSUPPORTED_FILE")
    accessors = document["accessors"]
    images = document.get("images", [])
    if (
        len(document["nodes"]) > MAX_NODES
        or len(document["meshes"]) > MAX_MESHES
        or len(accessors) > MAX_ACCESSORS
        or len(images) > MAX_IMAGES
        or sum(max(0, accessor["count"]) for accessor in accessors) > MAX_ELEMENTS
    ):
        raise Refused("TOO_COMPLEX")
    # Nothing may point outside the file.
    if len(document["buffers"]) != 1 or any("uri" in x for x in (*document["buffers"], *images)):
        raise ValueError
    for view in document["bufferViews"]:
        start, length = view.get("byteOffset", 0), view["byteLength"]
        if start < 0 or length < 1 or start + length > len(glb.binary):
            raise ValueError
    for accessor in accessors:
        _accessor(document, accessor)
    for image in images:
        _image(glb.view(_index(image["bufferView"], document["bufferViews"])))
    _tree(document["nodes"])


def _index(index: int, items: list[Any]) -> int:
    # A negative one would count from the end.
    if not 0 <= index < len(items):
        raise ValueError
    return index


def _accessor(document: dict[str, Any], accessor: dict[str, Any]) -> None:
    size = COMPONENTS[accessor["componentType"]] * TYPES[accessor["type"]]
    if accessor["count"] < 1:
        raise ValueError
    if "bufferView" in accessor:
        _fits(document, accessor, accessor["count"], size)
    if sparse := accessor.get("sparse"):
        indices = sparse["indices"]
        _fits(document, indices, sparse["count"], COMPONENTS[indices["componentType"]])
        _fits(document, sparse["values"], sparse["count"], size)


def _fits(document: dict[str, Any], part: dict[str, Any], count: int, size: int) -> None:
    view = document["bufferViews"][_index(part["bufferView"], document["bufferViews"])]
    start = part.get("byteOffset", 0)
    if start < 0 or start + (count - 1) * view.get("byteStride", size) + size > view["byteLength"]:
        raise ValueError


def _image(content: bytes) -> None:
    # Reads only the header, so a small file cannot unfold into gigabytes.
    with Image.open(io.BytesIO(content), formats=("PNG", "JPEG")) as image:
        if max(image.size) > MAX_SIDE:
            raise Refused("TOO_COMPLEX")


def _tree(nodes: list[dict[str, Any]]) -> None:
    children = [child for node in nodes for child in node.get("children", ())]
    if len(children) != len(set(children)):
        raise ValueError  # Two parents.
    level = [index for index in range(len(nodes)) if index not in set(children)]
    seen = 0
    for _ in range(MAX_DEPTH):
        seen += len(level)
        level = [
            _index(child, nodes) for index in level for child in nodes[index].get("children", ())
        ]
        if not level:
            break
    if seen != len(nodes):
        raise ValueError  # A circle, or too deep.


def _face(document: dict[str, Any]) -> None:
    skins = document.get("skins", [])
    joints = {document["nodes"][joint].get("name") for skin in skins for joint in skin["joints"]}
    if not joints.issuperset(PROFILE["bones"].values()):
        raise Refused("NOT_AVATURN")
    meshes = {mesh.get("name"): mesh for mesh in document["meshes"]}
    for name in MOUTH:
        mesh = meshes.get(name)
        if mesh is None or not all(_moves(document, mesh, vowel) for vowel in VOWELS.values()):
            raise Refused("NO_FACE_ANIMATION")


def _moves(document: dict[str, Any], mesh: dict[str, Any], target: str) -> bool:
    """Exports of type T1 have no face animation."""
    names = mesh.get("extras", {}).get("targetNames", [])
    if target not in names:
        return False
    index = names.index(target)
    for primitive in mesh["primitives"]:
        accessor = document["accessors"][primitive["targets"][index]["POSITION"]]
        if any(abs(x) > 1e-6 for x in (*accessor.get("min", [1]), *accessor.get("max", [1]))):
            return True
    return False
