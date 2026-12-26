# tools/rooms

The rooms of the speaking examiner are Python: every table, board and lamp is a line that can be
reviewed. Blender turns that into files for the browser, with the light already calculated.

| File in `frontend/public/speaking/<room>/` | What it is |
|---|---|
| `room.glb` | Geometry and materials, with a second set of UVs for the light |
| `light.webp` | The light that falls on every surface, baked with Cycles |
| `reflections.hdr` | What the examiner's face sees. It lights the skin and shines in the eyes |
| `still.webp` | The empty room: shown while the rest loads, and on computers without 3D |
| `room.json` | The camera, how bright the light map is, and the lamps on the examiner |

Because the light is baked, a phone draws window light, bounces and soft shadows at the price of one
texture. Only the examiner is lit live.

## Build

Needs Python 3.13 and about 1.5 GB of memory. No screen, no graphics card.

```sh
python3.13 -m venv .venv && .venv/bin/pip install bpy==5.3.1 pillow
.venv/bin/python fetch.py            # materials from Poly Haven, checked by their hash
.venv/bin/python build.py exam --look    # 30 seconds: one picture in .cache/exam/look.png
.venv/bin/python build.py exam --draft   # 1 minute: everything, small and noisy, in .cache/exam/draft
.venv/bin/python build.py exam --still   # 4 minutes: only still.webp, after a change of the camera
.venv/bin/python build.py exam           # 13 minutes on 4 cores: the files in frontend/public
```

## Add a room

1. Copy `rooms/exam` to `rooms/<slug>`. `room.json` holds the title, the camera and the point from
   which reflections are taken.
2. Take the table, the chair and what lies on the table from `furniture.py`, with colours of your own.
   Write the rest of `scene.py` with the blocks of `kit.py`: `box`, `cushion`, `turned` (made on a lathe), `rod`,
   `sheet` (cloth, walls), `model` (Poly Haven), `lamp` and `sun`. Lengths are metres, x to the right,
   y up, z towards the candidate. The examiner sits at x = 0 and looks along +z.
3. Keep the anchors `Seat` (the hips), `DeskEdge`, `Candidate` and `Focus`: the browser places the
   examiner with them. `stand_in` puts a body there while the light is baked, so that chair and table
   are darker where somebody sits.
4. New materials: `python fetch.py --add <slug>`. Only CC0 sources, and never a real person.
5. `weight=` gives a thing more or less of the light map. Give much to what is close to the camera.
6. The examiner is lit live. When the room is warm or dark, `lamps` in `room.json` sets the colour of the
   key light, its strength, the light from behind, and `around`, the share of `reflections.hdr` that
   falls on the examiner.
7. `python build.py <slug>`, then add the room to `utils/rooms.ts` of the speaking feature, to
   `SpeakingRoom` in the backend with a migration, and its name to both message files.

Things that move are objects of their own: `hand["pivot"]` keeps the hands of the clock out of the
light map, and the browser turns them to the time of the learner.

## Budget of a room

At most 6 MB in all, 60,000 triangles and 50 materials. The exam room has 4.0 MB and 35,700
triangles, the library 6.0 and 58,900, the café 4.8 and 39,600. None has more than 35 draws.

Textures and the plant come from [Poly Haven](https://polyhaven.com) under CC0. They are listed in
`sources.json` with their hashes and stay out of Git.
