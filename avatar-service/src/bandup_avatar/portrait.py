"""Takes a picture of one face, in a process of its own.

Usage: python -m bandup_avatar.portrait <source.vrm> <target.webp>

Prints {"bytes": n}. The background is transparent, so that every page can choose its own.
"""

import json
import sys
from pathlib import Path
from typing import Any

SIZE = (480, 600)
SAMPLES = 32
# Metres from the middle of the head.
DISTANCE = 1.6
# Arms that hang, instead of the pose that models are made in.
ARMS = {"LeftArm": 1.2, "RightArm": -1.2}


def main(source: Path, target: Path) -> dict[str, Any]:
    import bpy  # First: it makes mathutils importable.
    from mathutils import Matrix, Vector  # type: ignore[import-not-found]

    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item, do_unlink=True)
    # A VRM file is a glTF file. The add-on would only read the parts that a picture does not need.
    glb = source.with_suffix(".glb")
    source.rename(glb)
    if bpy.ops.import_scene.gltf(filepath=str(glb)) != {"FINISHED"}:
        raise RuntimeError("Import failed")
    armature = next(item for item in bpy.data.objects if item.type == "ARMATURE")
    for name, angle in ARMS.items():
        bone = armature.pose.bones[name]
        place = bone.matrix.copy()
        turn = Matrix.Rotation(angle, 4, "Y")
        middle = Matrix.Translation(place.translation)
        bone.matrix = middle @ turn @ middle.inverted() @ place
    bpy.context.view_layer.update()
    head = armature.matrix_world @ armature.pose.bones["Head"].head
    focus = head + Vector((0, 0, 0.03))

    scene = bpy.context.scene
    camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    camera.data.lens = 85
    # A little from the side: a face from the front looks like a passport.
    camera.location = focus + Vector((-0.22, -DISTANCE, 0.06))
    camera.rotation_euler = (focus - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    for place, watts, size, tint in (
        ((-0.9, -1.3, 0.7), 40, 1.0, (1, 0.93, 0.86)),
        ((1.2, -1.0, 0.2), 11, 1.2, (0.88, 0.92, 1)),
        ((0.9, 0.9, 0.5), 12, 0.7, (1, 0.96, 0.92)),
    ):
        light = bpy.data.lights.new("Light", "AREA")
        light.energy, light.size, light.color = watts, size, tint
        lamp = bpy.data.objects.new("Light", light)
        lamp.location = focus + Vector(place)
        lamp.rotation_euler = (focus - lamp.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lamp)
    scene.world = bpy.data.worlds.new("World")
    scene.world.color = (0.5, 0.5, 0.52)

    render = scene.render
    render.engine = "CYCLES"
    render.resolution_x, render.resolution_y = SIZE
    render.film_transparent = True
    render.image_settings.file_format = "WEBP"
    render.image_settings.color_mode = "RGBA"
    render.image_settings.quality = 86
    render.filepath = str(target)
    render.use_file_extension = False
    scene.cycles.device = "CPU"
    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.35
    bpy.ops.render.render(write_still=True)
    return {"bytes": target.stat().st_size}


if __name__ == "__main__":
    answer = main(Path(sys.argv[1]), Path(sys.argv[2]))
    # Blender writes to the same place, so this is the last line.
    print("\n" + json.dumps(answer), flush=True)
