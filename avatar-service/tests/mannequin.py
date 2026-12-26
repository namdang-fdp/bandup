"""A person made of boxes, with the bones and the face shapes of an Avaturn export.

Usage: python tests/mannequin.py <target.glb> [still]

Nobody's likeness, so it may be in Git. "still" has the names of the shapes but no movement.
"""

import sys
from pathlib import Path

import bpy

from bandup_avatar import checks, glb

# Metres, in Blender's axes: x to the left of the person, -y to the front, z up.
SPINE = {
    "Hips": (0, 0, 0.95),
    "Spine": (0, 0, 1.05),
    "Spine1": (0, 0, 1.17),
    "Spine2": (0, 0, 1.3),
    "Neck": (0, 0, 1.48),
    "Head": (0, 0, 1.56),
}
ARM = {"Shoulder": 0.04, "Arm": 0.17, "ForeArm": 0.44, "Hand": 0.68}
LEG = {"UpLeg": (0, 0.9), "Leg": (0, 0.5), "Foot": (0, 0.09), "ToeBase": (-0.12, 0.02)}
FINGERS = {"Thumb": -0.04, "Index": -0.025, "Middle": 0.0, "Ring": 0.02, "Pinky": 0.04}
SHAPES = [
    *checks.VOWELS.values(),
    *sorted({shape for weights in checks.PROFILE["presets"].values() for shape in weights}),
]


def bones(armature: bpy.types.Object) -> None:
    edit = armature.data.edit_bones

    def add(name: str, at: tuple[float, float, float], parent: str | None) -> None:
        bone = edit.new(name)
        bone.head = at
        bone.tail = (at[0], at[1], at[2] + 0.03)
        if parent:
            bone.parent = edit[parent]

    previous = None
    for name, at in SPINE.items():
        add(name, at, previous)
        previous = name
    for side, x in (("Left", 1), ("Right", -1)):
        add(f"{side}Eye", (0.03 * x, -0.08, 1.66), "Head")
        previous = "Spine2"
        for name, away in ARM.items():
            add(side + name, (away * x, 0, 1.42), previous)
            previous = side + name
        for finger, y in FINGERS.items():
            previous = f"{side}Hand"
            for joint in (1, 2, 3):
                name = f"{side}Hand{finger}{joint}"
                add(name, ((0.72 + 0.03 * joint) * x, y, 1.42), previous)
                previous = name
        previous = "Hips"
        for name, (y, z) in LEG.items():
            add(side + name, (0.09 * x, y, z), previous)
            previous = side + name


def box(
    name: str, bone: str, at: tuple[float, float, float], size: tuple[float, float, float]
) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1, location=at, scale=size)
    item = bpy.context.object
    item.name = item.data.name = name
    bpy.ops.object.transform_apply(location=True, scale=True, rotation=False)
    group = item.vertex_groups.new(name=bone)
    group.add(range(len(item.data.vertices)), 1.0, "REPLACE")
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    # An opaque picture that comes as PNG, as Avaturn does it with faces.
    image = bpy.data.images.new(name, 64, 64)
    image.pixels = [((i * 37) % 101) / 101 if i % 4 < 3 else 1.0 for i in range(64 * 64 * 4)]
    image.pack()
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    surface = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    material.node_tree.links.new(node.outputs["Color"], surface.inputs["Base Color"])
    item.data.materials.append(material)
    return item


def main(target: Path, still: bool) -> None:
    for item in list(bpy.data.objects):
        bpy.data.objects.remove(item, do_unlink=True)
    bpy.ops.object.armature_add(enter_editmode=True)
    armature = bpy.context.object
    armature.data.edit_bones.remove(armature.data.edit_bones[0])
    bones(armature)
    bpy.ops.object.mode_set(mode="OBJECT")
    parts = [
        box("Head_Mesh", "Head", (0, 0, 1.68), (0.18, 0.2, 0.26)),
        box("Teeth_Mesh", "Head", (0, -0.07, 1.6), (0.05, 0.03, 0.02)),
        box("Tongue_Mesh", "Head", (0, -0.06, 1.59), (0.04, 0.04, 0.01)),
        box("Eye_Mesh", "Head", (0, -0.09, 1.7), (0.09, 0.02, 0.02)),
        box("Body_Mesh", "Spine1", (0, 0, 1.2), (0.36, 0.2, 0.5)),
        box("avaturn_look_0", "Hips", (0, 0, 0.6), (0.3, 0.2, 0.6)),
        box("avaturn_hair_0", "Head", (0, 0.03, 1.82), (0.2, 0.2, 0.06)),
    ]
    for item in parts:
        item.parent = armature
        item.modifiers.new("Armature", "ARMATURE").object = armature
    for item in parts[:4]:
        item.shape_key_add(name="Basis")
        for number, shape in enumerate(SHAPES):
            key = item.shape_key_add(name=shape)
            if not still:
                key.data[number % len(key.data)].co.z -= 0.01
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", export_morph=True)
    made = glb.read(target)
    made.document["asset"]["generator"] = "Avaturn.me (mannequin)"
    glb.write(made, target)


if __name__ == "__main__":
    main(Path(sys.argv[1]), "still" in sys.argv[2:])
