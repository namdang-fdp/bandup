"""Makes the result smaller, and its skin, eyes and hair recognizable for the room."""

import io
from typing import Any

from PIL import Image

from bandup_avatar.checks import PROFILE
from bandup_avatar.glb import Glb

MAX_SIDE = 2048
# Colour, and the numbers in normal and roughness maps, where artefacts show as dents.
QUALITY = 92


def finish(glb: Glb) -> None:
    _tune(glb.document)
    _shrink(glb)


def _role(mesh: str) -> str | None:
    if mesh.startswith("avaturn_hair_"):
        return "hair"
    return {
        "Head_Mesh": "skin",
        "Body_Mesh": "skin",
        "Eye_Mesh": "eyes",
        "Teeth_Mesh": "teeth",
        "Tongue_Mesh": "tongue",
    }.get(mesh)


def _tune(document: dict[str, Any]) -> None:
    # By mesh, because the names of materials vary (the tongue can use Teeth.001). A material that
    # two kinds of mesh share stays as it is.
    roles: dict[int, set[str | None]] = {}
    for mesh in document["meshes"]:
        for primitive in mesh["primitives"]:
            if "material" in primitive:
                roles.setdefault(primitive["material"], set()).add(_role(mesh.get("name", "")))
    for index, uses in roles.items():
        role = next(iter(uses))
        material = document["materials"][index]
        extras = material.setdefault("extras", {})
        # Of an earlier conversion: its factors are in the file already.
        done = extras.pop("roleCueSurface", None) or extras.get("bandupSurface")
        if len(uses) != 1 or role is None:
            continue
        # Lashes and shadows of the eye are cards with holes. Hair is, too, but it needs its role.
        if role != "hair" and material.get("alphaMode") == "BLEND":
            continue
        if "KHR_materials_unlit" in material.get("extensions", {}):
            continue
        extras["bandupSurface"] = role
        if done:
            continue
        settings = PROFILE["surfaces"][role]
        surface = material.setdefault("pbrMetallicRoughness", {})
        surface["metallicFactor"] = 0
        surface["roughnessFactor"] = surface.get("roughnessFactor", 1) * settings["roughness"]
        if normal := material.get("normalTexture"):
            normal["scale"] = normal.get("scale", 1) * settings["normal"]


def _shrink(glb: Glb) -> None:
    """Pictures without holes become JPEG. Most of an export is PNG that needs none."""
    document = glb.document
    images = document.get("images", [])
    cut = _with_holes(document)
    contents: dict[int, bytes] = {}
    for index, image in enumerate(images):
        content = glb.view(image["bufferView"])
        with Image.open(io.BytesIO(content), formats=("PNG", "JPEG")) as picture:
            large = max(picture.size) > MAX_SIDE
            if picture.format == "JPEG" and not large:
                continue
            transparent = index in cut and "A" in picture.getbands()
            result = picture.convert("RGBA" if transparent else "RGB")
        if large:
            result.thumbnail((MAX_SIDE, MAX_SIDE), Image.Resampling.LANCZOS)
        packed = io.BytesIO()
        if transparent:
            result.save(packed, "PNG", optimize=True)
        else:
            result.save(packed, "JPEG", quality=QUALITY, subsampling=0)
        if large or packed.tell() < len(content):
            contents[image["bufferView"]] = packed.getvalue()
            image["mimeType"] = "image/png" if transparent else "image/jpeg"
    if contents:
        glb.replace(contents)


def _with_holes(document: dict[str, Any]) -> set[int]:
    """The images whose alpha is used."""
    textures = document.get("textures", [])
    cut = set()
    for material in document.get("materials", []):
        base = material.get("pbrMetallicRoughness", {}).get("baseColorTexture")
        if base and material.get("alphaMode", "OPAQUE") != "OPAQUE":
            cut.add(textures[base["index"]].get("source"))
    return cut
