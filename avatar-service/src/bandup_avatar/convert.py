"""Runs Blender on one file, in a process of its own: it keeps memory, and a crash stays here.

Usage: python -m bandup_avatar.convert <source.glb> <target.vrm> <name>

Prints {"bytes": n} or {"refused": code}. Based on the converter of RoleCue.
"""

import json
import re
import sys
import tomllib
from pathlib import Path
from typing import Any

from bandup_avatar import checks, glb, surfaces

ADDON = "bl_ext.user_default.vrm"
ADDON_VERSION = "4.10.2"
# Avaturn's own licence applies to every export.
LICENSE_URL = (
    "https://docs.google.com/document/d/e/2PACX-1vT5_TR6-MNs29LqI-LLKHvIKHVE0iluuapOp"
    "HODGRVDaqyfuCsEgaiE3ZIliI1-FN_-9rxJZ3iVo_jJ/pub"
)


def main(source: Path, target: Path, name: str) -> dict[str, Any]:
    try:
        checks.check(glb.read(source))
        _blender(source, target, name)
        result = glb.read(target)
        surfaces.finish(result)
        checks.check(result)
        glb.write(result, target)
    except glb.Refused as refusal:
        return {"refused": str(refusal)}
    return {"bytes": target.stat().st_size}


def _addon() -> None:
    import addon_utils

    module = addon_utils.enable(ADDON, default_set=True)
    if module is None:
        raise RuntimeError("The VRM add-on is not installed")
    manifest = Path(module.__file__).with_name("blender_manifest.toml").read_text()
    if tomllib.loads(manifest)["version"] != ADDON_VERSION:
        raise RuntimeError("Another version of the VRM add-on")


def _blender(source: Path, target: Path, name: str) -> None:
    import bpy  # First: it makes addon_utils importable.

    _addon()
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item, do_unlink=True)
    if bpy.ops.import_scene.gltf(filepath=str(source)) != {"FINISHED"}:
        raise RuntimeError("Import failed")
    armatures = [item for item in bpy.data.objects if item.type == "ARMATURE"]
    if len(armatures) != 1:
        raise glb.Refused("NOT_AVATURN")
    armature = armatures[0]
    meshes = [item for item in bpy.data.objects if item.type == "MESH"]
    extension = armature.data.vrm_addon_extension
    extension.spec_version = "1.0"
    vrm = extension.vrm1
    _bones(vrm.humanoid.human_bones)
    _meta(vrm.meta, name)
    _expressions(vrm.expressions, meshes)
    # The room moves the eyes by itself; one full expression is 30 degrees.
    vrm.look_at.type = "expression"
    for side in ("horizontal_inner", "horizontal_outer", "vertical_down", "vertical_up"):
        axis = getattr(vrm.look_at, f"range_map_{side}")
        axis.input_max_value = 30.0
        axis.output_scale = 1.0
    result = bpy.ops.export_scene.vrm(
        filepath=str(target),
        armature_object_name=armature.name,
        use_addon_preferences=False,
        export_invisibles=False,
        export_only_selections=False,
        export_gltf_animations=False,
        export_all_influences=True,
        enable_advanced_preferences=True,
        export_try_sparse_sk=True,
        ignore_warning=False,
    )
    if result != {"FINISHED"} or not target.is_file():
        raise RuntimeError("Export failed")


def _bones(bones: Any) -> None:
    for name, source in checks.PROFILE["bones"].items():
        # VRM writes leftUpperArm, the add-on left_upper_arm.
        attribute = re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()
        getattr(bones, attribute).node.bone_name = source


def _meta(meta: Any, name: str) -> None:
    meta.vrm_name = name
    meta.version = "1.0"
    meta.authors.clear()
    meta.authors.add().value = "Avaturn"
    meta.references.clear()
    meta.references.add().value = "https://avaturn.me/"
    # The strictest values. They describe the file; they grant nobody anything.
    meta.avatar_permission = "onlySeparatelyLicensedPerson"
    meta.commercial_usage = "personalNonProfit"
    meta.credit_notation = "required"
    meta.allow_redistribution = False
    meta.modification = "prohibited"
    meta.other_license_url = LICENSE_URL


def _expressions(expressions: Any, meshes: list[Any]) -> None:
    # The add-on may have guessed some of them while it opened the file.
    for name, weights in checks.PROFILE["presets"].items():
        preset = getattr(expressions.preset, name)
        preset.morph_target_binds.clear()
        for shape, weight in weights.items():
            _bind(preset, meshes, shape, weight)
    for name, shape in checks.VOWELS.items():
        preset = getattr(expressions.preset, name)
        preset.morph_target_binds.clear()
        _bind(preset, meshes, shape, 1.0)
    # Every shape of the face by its own name, all visemes among them.
    expressions.custom.clear()
    shapes = {
        key.name
        for mesh in meshes
        if mesh.data.shape_keys
        for key in list(mesh.data.shape_keys.key_blocks)[1:]
    }
    for shape in sorted(shapes):
        custom = expressions.custom.add()
        custom.custom_name = shape
        _bind(custom, meshes, shape, 1.0)


def _bind(expression: Any, meshes: list[Any], shape: str, weight: float) -> None:
    for mesh in meshes:
        keys = mesh.data.shape_keys
        if keys and shape in keys.key_blocks:
            item = expression.morph_target_binds.add()
            item.node.mesh_object_name = mesh.name
            item.index = shape
            item.weight = weight


if __name__ == "__main__":
    answer = main(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3])
    # Blender writes to the same place, so this is the last line.
    print("\n" + json.dumps(answer), flush=True)
