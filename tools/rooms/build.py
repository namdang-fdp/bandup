"""Builds one room: geometry, a light map, reflections and a still picture.

Usage: python build.py exam [--look | --draft | --still]

  --look   only a quick picture from the chair of the candidate
  --draft  everything, small and noisy
  --still  only the still picture and the camera, after a change of room.json

Needs Blender 5.3 as a module: pip install bpy==5.3.1 pillow
"""

import json
import sys
import tempfile
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = Path(__file__).parent
PUBLIC = HERE.parents[1] / "frontend" / "public" / "speaking"
sys.path.insert(0, str(HERE))

import kit  # noqa: E402

START = time.time()


def say(message: str) -> None:
    print(f"[{time.time() - START:5.1f}s] {message}", flush=True)


def load(slug: str) -> dict:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    background = next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND")
    background.inputs[0].default_value = (0.55, 0.68, 0.85, 1)
    background.inputs[1].default_value = 0.6
    folder = HERE / "rooms" / slug
    code = compile((folder / "scene.py").read_text(), str(folder / "scene.py"), "exec")
    exec(code, {"__name__": "scene"})  # noqa: S102
    return json.loads((folder / "room.json").read_text())


def cycles(samples: int) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 6
    scene.cycles.caustics_reflective = scene.cycles.caustics_refractive = False
    scene.cycles.sample_clamp_indirect = 4
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.0


def picture(meta: dict, path: Path, size: tuple[int, int], samples: int) -> None:
    """From the chair of the candidate, without anybody in the other one."""
    scene = bpy.context.scene
    data = bpy.data.cameras.new("Candidate")
    data.sensor_fit = "VERTICAL"
    data.angle_y = np.radians(meta["camera"]["fov"])
    camera = bpy.data.objects.new("Candidate camera", data)
    scene.collection.objects.link(camera)
    where, target = kit.at(meta["camera"]["position"]), kit.at(meta["camera"]["target"])
    camera.location = where
    camera.rotation_euler = (target - where).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    cycles(samples)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def hide_stand_in() -> None:
    for item in bpy.data.objects:
        if item.name.startswith("Stand-in"):
            item.hide_render = True


def bake_ready() -> bpy.types.Object:
    """One mesh of everything that never moves, with a second set of UVs for the light."""
    scene = bpy.context.scene
    graph = bpy.context.evaluated_depsgraph_get()
    parts = []
    for item in list(scene.objects):
        apart = "pivot" in item or kit.APART in item or item.name.startswith("Stand-in")
        if item.type != "MESH" or apart:
            continue
        mesh = bpy.data.meshes.new_from_object(item.evaluated_get(graph), depsgraph=graph)
        mesh.transform(item.matrix_world)
        flat = bpy.data.objects.new(item.name, mesh)
        flat[kit.WEIGHT] = item.get(kit.WEIGHT, 1.0)
        scene.collection.objects.link(flat)
        bpy.data.objects.remove(item)
        parts.append(flat)
    say(f"{len(parts)} parts")
    _light_uv(parts)
    with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts):
        bpy.ops.object.join()
    room = parts[0]
    room.name = room.data.name = "Room"
    _pack(room)
    return room


def _light_uv(parts: list[bpy.types.Object]) -> None:
    for part in parts:
        part.data.uv_layers[0].name = "UVMap"
        part.data.uv_layers.new(name="Light")
        part.data.uv_layers.active = part.data.uv_layers["Light"]
    for item in bpy.context.selected_objects:
        item.select_set(False)
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(60), island_margin=0, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    for part in parts:
        # As many texels for each square metre as its weight asks for.
        mesh = part.data
        layer = mesh.uv_layers["Light"].data
        corners = np.empty(len(layer) * 2, dtype=np.float32)
        layer.foreach_get("uv", corners)
        uv = corners.reshape(-1, 2)
        used = world = 0.0
        for face in mesh.polygons:
            p = uv[list(face.loop_indices)]
            used += abs(np.dot(p[:, 0], np.roll(p[:, 1], 1)) - np.dot(p[:, 1], np.roll(p[:, 0], 1))) / 2
            world += face.area
        uv *= np.sqrt(world / max(used, 1e-12)) * part[kit.WEIGHT]
        layer.foreach_set("uv", uv.ravel())


def _pack(room: bpy.types.Object) -> None:
    room.data.uv_layers.active = room.data.uv_layers["Light"]
    bpy.context.view_layer.objects.active = room
    room.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=0.0012, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    say("light map packed")


def bake(room: bpy.types.Object, size: int, samples: int, folder: Path) -> float:
    """The light that arrives, without the colour of the things it falls on."""
    image = bpy.data.images.new("Light", size, size, float_buffer=True, alpha=False)
    image.colorspace_settings.name = "Linear Rec.709"
    for slot in room.material_slots:
        nodes = slot.material.node_tree.nodes
        node = nodes.new("ShaderNodeTexImage")
        node.name, node.image = "Light target", image
        nodes.active = node
    cycles(samples)
    settings = bpy.context.scene.render.bake
    settings.use_pass_direct = settings.use_pass_indirect = True
    settings.use_pass_color = False
    settings.margin = max(4, size // 256)
    with bpy.context.temp_override(active_object=room, object=room, selected_editable_objects=[room]):
        bpy.ops.object.bake(type="DIFFUSE", use_clear=True)
    say(f"light map of {size} baked")
    for slot in room.material_slots:
        nodes = slot.material.node_tree.nodes
        nodes.remove(nodes["Light target"])
    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    light = np.maximum(pixels.reshape(size, size, 4)[::-1, :, :3], 0)
    light = _denoise(_fill(light), folder)
    say("noise removed")
    # Eight bits have to be enough: next to the window a few texels lose their excess.
    lit = light.max(axis=2)
    peak = float(np.quantile(lit[lit > 0], 0.985))
    level = np.clip(light / peak, 0, 1)
    # The curve of sRGB, which the browser undoes for free.
    coded = np.where(level <= 0.0031308, level * 12.92, 1.055 * level ** (1 / 2.4) - 0.055)
    noise = np.random.default_rng(76).uniform(-0.5, 0.5, coded.shape)
    picture = Image.fromarray(np.clip(coded * 255 + noise, 0, 255).round().astype(np.uint8))
    picture.save(folder / "light.webp", quality=92, method=6)
    return peak


def _fill(light: np.ndarray) -> np.ndarray:
    """Spreads the light of each island into the empty space around it, so no edge turns dark."""
    known = (light.max(axis=2) > 0).astype(np.float32)
    levels = [(light * known[..., None], known)]
    while levels[-1][1].shape[0] > 1:
        c, k = levels[-1]
        n = k.shape[0] // 2
        levels.append(
            (
                c.reshape(n, 2, n, 2, 3).sum(axis=(1, 3)),
                k.reshape(n, 2, n, 2).sum(axis=(1, 3)),
            )
        )
    c, k = levels.pop()
    filled = c / np.maximum(k, 1e-6)[..., None]
    for c, k in reversed(levels):
        coarse = filled.repeat(2, axis=0).repeat(2, axis=1)
        own = np.minimum(k, 1)[..., None]
        filled = coarse * (1 - own) + c / np.maximum(k, 1e-6)[..., None] * own
    return filled


def _denoise(light: np.ndarray, folder: Path) -> np.ndarray:
    """Intel's denoiser, which comes with Blender as a node of the compositor."""
    size = light.shape[0]
    noisy = bpy.data.images.new("Noisy", size, size, float_buffer=True, alpha=False)
    noisy.colorspace_settings.name = "Linear Rec.709"
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[..., :3] = light
    noisy.pixels.foreach_set(rgba[::-1].ravel())
    noisy.update()
    scene = bpy.data.scenes.new("Denoise")
    scene.render.resolution_x = scene.render.resolution_y = size
    tree = bpy.data.node_groups.new("Denoise", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    source, denoise = tree.nodes.new("CompositorNodeImage"), tree.nodes.new("CompositorNodeDenoise")
    result = tree.nodes.new("NodeGroupOutput")
    source.image = noisy
    tree.links.new(source.outputs[0], denoise.inputs[0])
    tree.links.new(denoise.outputs[0], result.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True
    scene.render.compositor_device = "CPU"  # Works without a screen.
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    path = folder / "clean.exr"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True, scene=scene.name)
    clean = bpy.data.images.load(str(path))
    clean.colorspace_settings.name = "Linear Rec.709"
    pixels = np.empty(size * size * 4, dtype=np.float32)
    clean.pixels.foreach_get(pixels)
    path.unlink()
    bpy.data.scenes.remove(scene)
    return np.maximum(pixels.reshape(size, size, 4)[::-1, :, :3], 0)


def slim() -> None:
    """Fine weaves repeat every few centimetres, so half the pixels are enough for their bumps."""
    for image in bpy.data.images:
        if not image.filepath or not image.size[0]:
            continue
        path = Path(image.filepath)
        side = 1024
        if "nor" in path.stem or "arm" in path.stem:
            side = 512
        if "bark" in path.stem:
            side = 256
        if max(image.size) > side:
            image.scale(side, side)


def reflections(meta: dict, folder: Path, samples: int) -> None:
    """What the examiner's face sees: it lights the skin and shines in the eyes."""
    scene = bpy.context.scene
    data = bpy.data.cameras.new("Probe")
    data.type = "PANO"
    data.panorama_type = "EQUIRECTANGULAR"
    probe = bpy.data.objects.new("Probe", data)
    scene.collection.objects.link(probe)
    probe.location = kit.at(meta["probe"])
    # The middle of the picture is where three.js expects it: towards -x of the browser.
    probe.matrix_world = Matrix.Translation(probe.location) @ Matrix.Rotation(np.pi / 2, 4, "Z") @ Matrix.Rotation(np.pi / 2, 4, "X")
    scene.camera = probe
    cycles(samples)
    scene.render.resolution_x, scene.render.resolution_y = 256, 128
    scene.render.image_settings.file_format = "HDR"
    scene.render.filepath = str(folder / "reflections.hdr")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(probe)


def export(folder: Path) -> None:
    slim()
    for item in list(bpy.data.objects):
        if item.type in {"LIGHT", "CAMERA"} or item.name.startswith("Stand-in"):
            bpy.data.objects.remove(item)
        elif "pivot" in item:
            item.location = kit.at(item["pivot"])
            del item["pivot"]
    bpy.ops.export_scene.gltf(
        filepath=str(folder / "room.glb"),
        export_apply=True,
        export_animations=False,
        export_image_format="JPEG",
        export_jpeg_quality=82,
        export_extras=False,
        export_attributes=False,
        export_tangents=False,
    )


def still(meta: dict, folder: Path, size: tuple[int, int], samples: int) -> None:
    with tempfile.TemporaryDirectory() as staging:
        path = Path(staging) / "still.png"
        picture(meta, path, size, samples)
        Image.open(path).convert("RGB").save(folder / "still.webp", quality=84, method=6)


def note(meta: dict, light: float, folder: Path) -> None:
    """What the browser has to know about the files next to it."""
    text = json.dumps({**meta, "light": light}, ensure_ascii=False, indent=2)
    (folder / "room.json").write_text(text + "\n")


def main(slug: str, options: set[str]) -> None:
    meta = load(slug)
    cache = HERE / ".cache" / slug
    cache.mkdir(parents=True, exist_ok=True)
    say(f"{slug} is set up")
    if "--look" in options:
        picture(meta, cache / "look.png", (960, 540), 24)
        return say("look.png")
    if "--still" in options:
        facts = json.loads((PUBLIC / slug / "room.json").read_text())
        hide_stand_in()
        still(meta, PUBLIC / slug, (1600, 900), 96)
        return note(meta, facts["light"], PUBLIC / slug)
    draft = "--draft" in options
    with tempfile.TemporaryDirectory(dir=cache) as staging:
        folder = Path(staging)
        room = bake_ready()
        peak = bake(room, 1024 if draft else 2048, 16 if draft else 96, folder)
        hide_stand_in()
        reflections(meta, folder, 32 if draft else 256)
        say("reflections")
        still(meta, folder, (960, 540) if draft else (1600, 900), 24 if draft else 96)
        say("still picture")
        export(folder)
        note(meta, round(peak, 4), folder)
        target = cache / "draft" if draft else PUBLIC / slug
        target.mkdir(parents=True, exist_ok=True)
        for file in folder.iterdir():
            file.replace(target / file.name)
            say(f"{file.name}: {(target / file.name).stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main(sys.argv[1], set(sys.argv[2:]))
