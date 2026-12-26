"""Building blocks for rooms. A room is Python: every measure is in metres and can be reviewed.

Positions use the axes of the browser: x to the right, y up, z towards the candidate. The examiner
sits at x = 0, z = 0 and looks along +z.
"""

import math
import random
from collections.abc import Iterable, Sequence
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

SOURCES = Path(__file__).parent / ".cache" / "sources"
Point = Sequence[float]
RANDOM = random.Random(76)

# How much of the light map a thing gets, compared with its size.
WEIGHT = "lightmap_weight"
# Stays an object of its own, without a light map.
APART = "apart"


def at(p: Point) -> Vector:
    """From the axes of the browser to those of Blender."""
    return Vector((p[0], -p[2], p[1]))


def colour(value: str) -> tuple[float, float, float, float]:
    """An sRGB colour like "ece7df", in linear light."""
    parts = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    r, g, b = (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)
    return r, g, b, 1.0


# Materials


def _picture(nodes: bpy.types.Nodes, path: Path, data: bool) -> bpy.types.Node:
    node = nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path), check_existing=True)
    if data:
        node.image.colorspace_settings.name = "Non-Color"
    return node


def material(
    name: str,
    tint: str = "ffffff",
    *,
    rough: float = 0.6,
    metal: float = 0.0,
    source: str | None = None,
    size: float = 1.0,
    bump: float = 1.0,
    maps: Iterable[str] = ("diff", "nor_gl"),
    glow: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    """A surface. source is a Poly Haven texture, size the metres that one tile of it covers."""
    made = bpy.data.materials.new(name)
    made.use_nodes = True
    made["tile"] = size
    nodes, link = made.node_tree.nodes, made.node_tree.links.new
    surface = next(node for node in nodes if node.type == "BSDF_PRINCIPLED").inputs
    surface["Base Color"].default_value = colour(tint)
    surface["Roughness"].default_value = rough
    surface["Metallic"].default_value = metal
    if glow:
        surface["Emission Color"].default_value = colour(tint)
        surface["Emission Strength"].default_value = glow
    if alpha < 1:
        surface["Alpha"].default_value = alpha
        made.surface_render_method = "BLENDED"
    if source:
        folder = SOURCES / source
        if "diff" in maps:
            # The glTF exporter turns exactly this into a texture and a factor.
            mix = nodes.new("ShaderNodeMix")
            mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
            mix.inputs["Factor"].default_value = 1
            colours = [socket for socket in mix.inputs if socket.type == "RGBA"]
            link(_picture(nodes, folder / "diff.jpg", False).outputs[0], colours[0])
            colours[1].default_value = colour(tint)
            link(next(o for o in mix.outputs if o.type == "RGBA"), surface["Base Color"])
        if "nor_gl" in maps:
            normal = nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = bump
            link(_picture(nodes, folder / "nor_gl.jpg", True).outputs[0], normal.inputs["Color"])
            link(normal.outputs[0], surface["Normal"])
        if "arm" in maps:
            split = nodes.new("ShaderNodeSeparateColor")
            link(_picture(nodes, folder / "arm.jpg", True).outputs[0], split.inputs[0])
            link(split.outputs["Green"], surface["Roughness"])
    return made


# Shapes


def _finish(
    mesh: bpy.types.Mesh,
    mat: bpy.types.Material,
    *,
    grain: str = "y",
    turn: Matrix | None = None,
    centre: Point = (0, 0, 0),
    weight: float = 1.0,
    smooth: bool = True,
) -> bpy.types.Object:
    """Projects the texture in metres along the grain, then puts the thing in its place."""
    mesh.materials.append(mat)
    uv = mesh.uv_layers.new(name="UVMap")
    along = at({"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[grain])
    tile = mat.get("tile", 1.0)
    # Two boards of the same tree would look copied.
    shift = Vector((RANDOM.random(), RANDOM.random()))
    for face in mesh.polygons:
        n = face.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        flat = [Vector((i == 0, i == 1, i == 2)) for i in range(3) if i != axis]
        # V follows the grain where the face shows it.
        if abs(flat[0].dot(along)) > 0.5:
            flat.reverse()
        for corner in face.loop_indices:
            p = mesh.vertices[mesh.loops[corner].vertex_index].co
            uv.data[corner].uv = Vector((p.dot(flat[0]), p.dot(flat[1]))) / tile + shift
        face.use_smooth = smooth
    made = bpy.data.objects.new(mat.name, mesh)
    made[WEIGHT] = weight
    bpy.context.scene.collection.objects.link(made)
    made.matrix_world = Matrix.Translation(at(centre)) @ (turn or Matrix())
    if smooth:
        made.modifiers.new("Normals", "WEIGHTED_NORMAL").keep_sharp = True
    return made


def spin(y: float = 0.0, x: float = 0.0, z: float = 0.0) -> Matrix:
    """Degrees around the axes of the browser: x, then z, then y."""
    return (
        Matrix.Rotation(math.radians(y), 4, "Z")
        @ Matrix.Rotation(math.radians(-z), 4, "Y")
        @ Matrix.Rotation(math.radians(x), 4, "X")
    )


def box(
    mat: bpy.types.Material,
    centre: Point,
    size: Point,
    *,
    bevel: float = 0.003,
    grain: str = "y",
    turn: Matrix | None = None,
    weight: float = 1.0,
    segments: int = 2,
) -> bpy.types.Object:
    """Real edges are never sharp: the small bevel is what catches the light."""
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    bmesh.ops.scale(shape, vec=(size[0], size[2], size[1]), verts=shape.verts)
    if bevel:
        bmesh.ops.bevel(
            shape,
            geom=list(shape.edges),
            offset=min(bevel, min(size) * 0.45),
            segments=segments,
            profile=0.5,
            affect="EDGES",
        )
    mesh = bpy.data.meshes.new(mat.name)
    shape.to_mesh(mesh)
    shape.free()
    return _finish(
        mesh, mat, grain=grain, turn=turn, centre=centre, weight=weight, smooth=bool(bevel)
    )


def cushion(
    mat: bpy.types.Material,
    centre: Point,
    size: Point,
    *,
    turn: Matrix | None = None,
    curve: float = 0.0,
    weight: float = 1.0,
) -> bpy.types.Object:
    """Upholstery: a full, soft box. curve bends its sides towards the candidate."""
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    bmesh.ops.subdivide_edges(shape, edges=list(shape.edges), cuts=9, use_grid_fill=True)
    w, h, d = size
    for vertex in shape.verts:
        p = vertex.co * 2
        # A superellipse: flat in the middle, round at the edge.
        reach = max(abs(p.x), abs(p.y), abs(p.z))
        length = (abs(p.x) ** 5 + abs(p.y) ** 5 + abs(p.z) ** 5) ** 0.2
        p *= reach / length
        puff = 1 + 0.12 * (1 - p.x**2) * (1 - p.z**2)
        vertex.co = Vector((p.x * w / 2, p.y * d / 2 * puff - curve * p.x**2, p.z * h / 2))
    mesh = bpy.data.meshes.new(mat.name)
    shape.to_mesh(mesh)
    shape.free()
    return _finish(mesh, mat, turn=turn, centre=centre, weight=weight)


def turned(
    mat: bpy.types.Material,
    centre: Point,
    profile: Sequence[tuple[float, float]],
    *,
    sides: int = 32,
    turn: Matrix | None = None,
    weight: float = 1.0,
) -> bpy.types.Object:
    """Made on a lathe from (radius, height) pairs. Close a shape with a radius of 0."""
    vertices, faces, rings = [], [], []
    for radius, height in profile:
        count = 1 if radius == 0 else sides
        rings.append(range(len(vertices), len(vertices) + count))
        for i in range(count):
            angle = math.tau * i / sides
            vertices.append((radius * math.cos(angle), radius * math.sin(angle), height))
    for low, high in zip(rings, rings[1:], strict=False):
        for i in range(sides):
            j = (i + 1) % sides
            a, b = low[i % len(low)], low[j % len(low)]
            c, d = high[j % len(high)], high[i % len(high)]
            face = list(dict.fromkeys((a, b, c, d)))
            if len(face) > 2:
                faces.append(face)
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    made = _finish(mesh, mat, turn=turn, centre=centre, weight=weight)
    # Corners of the profile stay corners.
    mesh.set_sharp_from_angle(angle=math.radians(35))
    return made


def rod(
    mat: bpy.types.Material, start: Point, end: Point, radius: float, **options: float
) -> bpy.types.Object:
    a, b = Vector(start), Vector(end)
    length = (b - a).length
    edge = min(radius * 0.2, 0.002)
    turn = (at(b) - at(a)).to_track_quat("Z", "Y").to_matrix().to_4x4()
    profile = [(0, 0), (radius - edge, 0), (radius, edge), (radius, length - edge)]
    profile += [(radius - edge, length), (0, length)]
    return turned(mat, start, profile, turn=turn, sides=16, **options)


def sheet(
    mat: bpy.types.Material,
    corner: Point,
    width: Point,
    height: Point,
    *,
    columns: int = 1,
    rows: int = 1,
    bend: object = None,
    weight: float = 1.0,
) -> bpy.types.Object:
    """A thin surface from a corner along two vectors. bend(u, v) moves it along its normal."""
    a, w, h = at(corner), at(width), at(height)
    normal = w.cross(h).normalized()
    vertices, faces = [], []
    for row in range(rows + 1):
        for column in range(columns + 1):
            u, v = column / columns, row / rows
            p = w * u + h * v
            vertices.append(p + normal * bend(u, v) if bend else p)
            if row and column:
                i = len(vertices) - 1
                faces.append((i - columns - 2, i - columns - 1, i, i - 1))
    mesh = bpy.data.meshes.new(mat.name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = [(w.length * (i % (columns + 1)) / columns) for i in range(len(vertices))]
    made = _finish(mesh, mat, centre=corner, weight=weight)
    # Along the cloth, not projected through its folds.
    tile = mat.get("tile", 1.0)
    for loop in mesh.loops:
        i = loop.vertex_index
        made.data.uv_layers[0].data[loop.index].uv = (
            uv[i] / tile,
            h.length * (i // (columns + 1)) / rows / tile,
        )
    return made


def model(
    slug: str, part: str, centre: Point, *, scale: float = 1.0, turn: float = 0, keep: float = 1.0
) -> list[bpy.types.Object]:
    """One object of a Poly Haven model. keep is the share of its triangles that stay."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SOURCES / slug / f"{slug}.gltf"))
    found = [item for item in bpy.data.objects if item not in before]
    kept = []
    for item in found:
        if item.type != "MESH" or not item.name.startswith(part):
            bpy.data.objects.remove(item)
            continue
        item.parent = None
        item.matrix_world = (
            Matrix.Translation(at(centre)) @ spin(y=turn) @ Matrix.Scale(scale, 4)
        )
        if keep < 1:
            item.modifiers.new("Fewer", "DECIMATE").ratio = keep
        item[WEIGHT] = 0.35
        kept.append(item)
    if not kept:
        raise ValueError(f"{slug} has no {part}")
    return kept


# Places


def anchor(name: str, p: Point) -> None:
    """A named point for the browser: where somebody sits, looks or stands."""
    made = bpy.data.objects.new(name, None)
    if made.name != name:
        # Blender would call it Seat.001, and the browser would not find it.
        raise ValueError(f"{name} is taken, for example by a material")
    bpy.context.scene.collection.objects.link(made)
    made.location = at(p)


def lamp(name: str, p: Point, target: Point, size: tuple[float, float], watts: float, tint: str):
    light = bpy.data.lights.new(name, "AREA")
    light.shape, light.size, light.size_y = "RECTANGLE", *size
    light.energy, light.color = watts, colour(tint)[:3]
    made = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(made)
    made.location = at(p)
    made.rotation_euler = (at(target) - at(p)).to_track_quat("-Z", "Y").to_euler()
    # The lamp itself is not a white rectangle in reflections.
    made.visible_camera = False
    return made


def sun(direction: Point, strength: float, tint: str, softness: float = 2.0):
    light = bpy.data.lights.new("Sun", "SUN")
    light.energy, light.angle, light.color = strength, math.radians(softness), colour(tint)[:3]
    made = bpy.data.objects.new("Sun", light)
    bpy.context.scene.collection.objects.link(made)
    made.rotation_euler = at(direction).to_track_quat("-Z", "Y").to_euler()
    return made


def stand_in(parts: Sequence[tuple[Point, Point]]) -> None:
    """Ellipsoids where the examiner will be. They only take light away: from the chair and desk."""
    for centre, size in parts:
        shape = bmesh.new()
        bmesh.ops.create_uvsphere(shape, u_segments=16, v_segments=10, radius=0.5)
        bmesh.ops.scale(shape, vec=(size[0], size[2], size[1]), verts=shape.verts)
        mesh = bpy.data.meshes.new("Stand-in")
        shape.to_mesh(mesh)
        shape.free()
        made = bpy.data.objects.new("Stand-in", mesh)
        bpy.context.scene.collection.objects.link(made)
        made.location = at(centre)
