"""An exam room of a modern university in the late morning: oak, wool, linen and a window."""

import math

from kit import (
    APART,
    RANDOM,
    anchor,
    box,
    cushion,
    lamp,
    material,
    model,
    rod,
    sheet,
    spin,
    stand_in,
    sun,
    turned,
)

# The room, inside. The examiner faces the candidate across the desk.
LEFT, RIGHT, BACK, FRONT, TOP = -2.5, 2.7, -1.75, 3.2, 2.85
WIDTH, DEPTH = RIGHT - LEFT, FRONT - BACK
# The hips of the examiner, a hand's breadth from the table.
SEAT_Z = 0.03
MIDDLE_X, MIDDLE_Z = (LEFT + RIGHT) / 2, (BACK + FRONT) / 2

paint = material("Paint", "f3eee6", rough=0.9, source="beige_wall_001", maps=["nor_gl"], bump=0.5)
ceiling = material("Ceiling", "f7f4ef", rough=0.95)
floor = material("Floor", "e6d9c8", source="laminate_floor_02", size=2.0, maps=["diff", "nor_gl", "arm"])
oak = material("Oak", "f2e3cf", rough=0.5, source="oak_veneer_01", size=1.2, bump=0.5)
desk = material("Desk", "f5e6d2", source="oak_veneer_01", size=1.2, bump=0.35, maps=["diff", "nor_gl", "arm"])
gap = material("Gap", "2b2522", rough=0.95)
wool = material("Wool", "9d8dab", rough=0.95, source="poly_wool_herringbone", size=0.3, maps=["nor_gl"])
seat = material("Chair", "4b4a55", rough=0.92, source="poly_wool_herringbone", size=0.3, maps=["nor_gl"])
linen = material("Linen", "fbf6ec", rough=0.95, source="rough_linen", size=0.3, maps=["nor_gl"])
steel = material("Steel", "3a3a3e", rough=0.42, metal=0.9)
brass = material("Brass", "c9a468", rough=0.3, metal=1.0)
white = material("White", "f1efeb", rough=0.45)
paper = material("Paper", "fbfaf6", rough=0.85)
ink = material("Ink", "39343c", rough=0.7)
plum = material("Plum", "6e3f8c", rough=0.5)
rose = material("Rose", "d6679a", rough=0.5)
black = material("Black", "1b1b1e", rough=0.35)
clay = material("Clay", "e4dcd2", rough=0.75)
soil = material("Soil", "3b2c23", rough=1.0)
glow = material("Glow", "ffe9cc", glow=6.0)
sky = material("Sky", "dcebf7", glow=3.2)
glass = material("Glass", "ffffff", rough=0.04, alpha=0.16)


def shell() -> None:
    sheet(floor, (LEFT, 0, FRONT), (WIDTH, 0, 0), (0, 0, -DEPTH), weight=0.55)
    sheet(ceiling, (LEFT, TOP, BACK), (WIDTH, 0, 0), (0, 0, DEPTH), weight=0.35)
    # Only what is seen between the wood, the wool and the corner.
    for start, end, weight in ((LEFT, -0.7, 0.1), (-0.7, -0.44, 2.2), (-0.44, 0.94, 0.1), (0.94, RIGHT, 1.5)):
        sheet(paint, (start, 0, BACK), (end - start, 0, 0), (0, TOP, 0), weight=weight)
    sheet(paint, (RIGHT, 0, BACK), (0, 0, DEPTH), (0, TOP, 0), weight=0.6)
    sheet(paint, (RIGHT, 0, FRONT), (-WIDTH, 0, 0), (0, TOP, 0), weight=0.25)
    for z, length in ((BACK + 0.008, WIDTH),):
        box(white, (MIDDLE_X, 0.045, z), (length, 0.09, 0.016), weight=0.6)
    box(white, (RIGHT - 0.008, 0.045, MIDDLE_Z), (0.016, 0.09, DEPTH), weight=0.4)


# The window takes most of the wall on the left of the candidate.
SILL, HEAD, NEAR, FAR = 0.78, 2.45, 1.75, -1.15


def window() -> None:
    length = NEAR - FAR
    middle = (NEAR + FAR) / 2
    # The wall around it.
    sheet(paint, (LEFT, 0, FRONT), (0, 0, -DEPTH), (0, SILL, 0), weight=0.4)
    sheet(paint, (LEFT, HEAD, FRONT), (0, 0, -DEPTH), (0, TOP - HEAD, 0), weight=0.4)
    sheet(paint, (LEFT, SILL, FRONT), (0, 0, NEAR - FRONT), (0, HEAD - SILL, 0), weight=0.3)
    sheet(paint, (LEFT, SILL, FAR), (0, 0, BACK - FAR), (0, HEAD - SILL, 0), weight=0.7)
    # Deep reveals, frames and a sill of oak.
    reach = 0.18
    for z in (NEAR + 0.01, FAR - 0.01):
        box(white, (LEFT - reach / 2, (SILL + HEAD) / 2, z), (reach, HEAD - SILL, 0.02), weight=0.6)
    box(white, (LEFT - reach / 2, HEAD + 0.01, middle), (reach, 0.02, length), weight=0.6)
    box(oak, (LEFT - reach / 2 + 0.03, SILL - 0.015, middle), (reach + 0.09, 0.03, length + 0.06),
        grain="z", weight=1.0)
    x = LEFT - 0.13
    panes = 3
    for i in range(panes + 1):
        box(steel, (x, (SILL + HEAD) / 2, FAR + length * i / panes), (0.045, HEAD - SILL, 0.04))
    for y in (SILL + 0.02, HEAD - 0.02, SILL + 0.42):
        box(steel, (x, y, middle), (0.045, 0.04, length))
    # What is outside: bright, and out of focus for everybody.
    outside = sheet(sky, (LEFT - 1.2, -1, NEAR + 3), (0, 0, -length - 6), (0, 5, 0), weight=0.02)
    outside.visible_shadow = False  # The sun is behind it.
    outside[APART] = True
    # Linen in soft folds, pushed to both ends.
    for start, width in ((FAR - 0.28, 0.62), (NEAR - 0.34, 0.62)):
        def folds(u: float, v: float, width: float = width) -> float:
            loose = 0.028 + 0.016 * (1 - v)
            return loose * math.sin(u * width * 58 + 0.6 * math.sin(v * 2.2)) + 0.008 * math.sin(
                u * 23 + v * 5
            )

        sheet(linen, (LEFT + 0.1, 0.03, start + width), (0, 0, -width), (0, HEAD + 0.12, 0),
              columns=110, rows=8, bend=folds, weight=0.8)
    rod(steel, (LEFT + 0.1, HEAD + 0.17, FAR - 0.4), (LEFT + 0.1, HEAD + 0.17, NEAR + 0.4), 0.011)


def back_wall() -> None:
    """Oak slats on one side, panels of wool that swallow the echo on the other."""
    pitch = 0.052
    start = LEFT + 0.02
    end = start + 36 * pitch
    z = BACK + 0.012
    box(gap, ((start + end) / 2, TOP / 2, z), (end - start, TOP - 0.02, 0.012), bevel=0, weight=0.5)
    for i in range(36):
        box(oak, (start + pitch * (i + 0.5), TOP / 2, z + 0.022), (0.034, TOP - 0.02, 0.03),
            bevel=0.002, segments=1, weight=0.75)
    # A thin line of brass ends the wood.
    box(brass, (end + 0.008, TOP / 2, z + 0.018), (0.006, TOP - 0.02, 0.05), bevel=0.001)

    # Wool: three large panels with quiet gaps.
    left = -0.5
    for i, width in enumerate((0.74, 0.74)):
        x = left + 0.75 * i + width / 2
        box(wool, (x, 1.42, BACK + 0.03), (width, 2.3, 0.055), bevel=0.018, segments=4, weight=1.4)
    # The shelf, with a warm line of light below it.
    shelf_x, shelf_w = 1.86, 1.36
    for y in (1.2, 1.62, 2.04):
        box(oak, (shelf_x, y, BACK + 0.13), (shelf_w, 0.028, 0.25), grain="x", weight=1.0)
        box(glow, (shelf_x, y - 0.018, BACK + 0.02), (shelf_w - 0.1, 0.008, 0.012), bevel=0, weight=0.05)
    books(1.2, 1.24, (shelf_x - 0.6, shelf_x - 0.05), BACK + 0.13)
    books(1.62, 1.66, (shelf_x + 0.02, shelf_x + 0.58), BACK + 0.13)
    vase((shelf_x + 0.36, 1.214, BACK + 0.13))
    bunny((shelf_x - 0.38, 1.634, BACK + 0.13))
    turned(clay, (shelf_x - 0.42, 2.054, BACK + 0.13),
           [(0, 0), (0.05, 0), (0.075, 0.05), (0.07, 0.11), (0.045, 0.15), (0.05, 0.17), (0.04, 0.165), (0, 0.13)])
    lying(2.054, shelf_x + 0.3)
    clock((-0.0 + 1.86, 2.44, BACK + 0.02))


BOOKS = [
    material(f"Book {i}", tint, rough=0.7)
    for i, tint in enumerate(("6e3f8c", "c9b8a0", "3f5870", "d98fb0", "ece6da", "7d8f7a", "a85a4a"))
]


def books(shelf: float, _: float, span: tuple[float, float], z: float) -> None:
    x = span[0]
    while x < span[1]:
        thick = RANDOM.uniform(0.016, 0.042)
        tall, deep = RANDOM.uniform(0.19, 0.27), RANDOM.uniform(0.14, 0.18)
        lean = RANDOM.choice((0, 0, 0, 0, 5))
        cover = RANDOM.choice(BOOKS)
        front = z + 0.09 - deep / 2
        y = shelf + 0.014 + tall / 2
        turn = spin(z=lean)
        box(cover, (x + thick / 2, y, front), (thick, tall, deep), bevel=0.003, turn=turn, weight=0.6)
        # The pages show at the top.
        box(paper, (x + thick / 2, y + 0.0012, front - 0.004), (thick - 0.005, tall - 0.002, deep - 0.004),
            bevel=0, turn=turn, weight=0.2)
        x += thick + (0.025 if lean else 0.0015)


def lying(shelf: float, x: float) -> None:
    y = shelf
    for i in range(3):
        thick = 0.026 + 0.006 * i
        box(BOOKS[(i * 2 + 1) % len(BOOKS)], (x, y + thick / 2, BACK + 0.13), (0.23 - 0.02 * i, thick, 0.16),
            turn=spin(y=-6 + 7 * i), weight=0.6)
        y += thick


def vase(p: tuple[float, float, float]) -> None:
    profile = [(0, 0), (0.04, 0), (0.062, 0.04), (0.066, 0.09), (0.045, 0.16), (0.022, 0.2), (0.024, 0.225),
               (0.019, 0.22), (0.018, 0.2), (0, 0.19)]
    turned(white, p, profile, weight=1.0)


def bunny(p: tuple[float, float, float]) -> None:
    """Bu, the rabbit of BandUp, as a small figure of porcelain with her headphones."""
    x, y, z = p
    def ball(mat, dx, dy, dz, w, h, d, turn=None):
        steps = 12
        profile = [
            (abs(math.sin(math.pi * i / steps)) * w / 2 if 0 < i < steps else 0, -math.cos(math.pi * i / steps) * h / 2)
            for i in range(steps + 1)
        ]
        turned(mat, (x + dx, y + dy, z + dz), profile, sides=24, turn=turn, weight=1.2)
    ball(white, 0, 0.05, 0, 0.1, 0.1, 0.1)
    ball(white, 0, 0.125, 0.004, 0.092, 0.08, 0.09)
    for side in (-1, 1):
        ball(white, 0.022 * side, 0.2, 0, 0.026, 0.1, 0.02, spin(z=-6 * side))
        ball(rose, 0.0225 * side, 0.2, 0.0075, 0.014, 0.074, 0.02, spin(z=-6 * side))
        ball(rose, 0.05 * side, 0.125, 0, 0.026, 0.044, 0.044)
        ball(black, 0.016 * side, 0.131, 0.043, 0.009, 0.011, 0.006)
    ball(rose, 0, 0.12, 0.049, 0.01, 0.007, 0.006)


def clock(p: tuple[float, float, float]) -> None:
    """The browser turns the hands to the time of the learner."""
    x, y, z = p
    face = spin(x=90)
    turned(white, (x, y, z), [(0, 0.012), (0.15, 0.012)], turn=face, weight=1.2)
    turned(steel, (x, y, z), [(0.15, 0), (0.162, 0.002), (0.162, 0.03), (0.152, 0.034), (0.15, 0.012)],
           turn=face, sides=48)
    for i in range(12):
        angle = math.tau * i / 12
        long = 0.022 if i % 3 == 0 else 0.012
        reach = 0.137 - long / 2
        box(ink, (x + math.sin(angle) * reach, y + math.cos(angle) * reach, z + 0.0135),
            (0.004, long, 0.002), bevel=0, turn=spin(z=-math.degrees(angle)), weight=0.2)
    for name, long, wide in (("HourHand", 0.075, 0.008), ("MinuteHand", 0.115, 0.005)):
        hand = box(ink, (0, long / 2 - 0.015, 0), (wide, long, 0.003), bevel=0)
        hand.name = name
        hand["pivot"] = (x, y, z + (0.02 if name == "HourHand" else 0.024))


def table() -> None:
    top, width, depth, z = 0.735, 1.7, 0.74, 0.65
    box(desk, (0, top - 0.016, z), (width, 0.032, depth), bevel=0.004, grain="x", weight=2.6, segments=3)
    # The panel towards the candidate hides the legs of the examiner.
    box(oak, (0, 0.4, z + 0.2), (width - 0.24, 0.6, 0.02), grain="x", weight=0.8)
    for x in (-width / 2 + 0.1, width / 2 - 0.1):
        for dz in (-0.27, 0.27):
            rod(steel, (x, 0, z + dz * 1.06), (x, top - 0.032, z + dz), 0.017)
        box(steel, (x, top - 0.045, z), (0.03, 0.025, 0.56))


def things_on_the_desk() -> None:
    top = 0.735
    # The examiner's booklet, the marking sheet and a pen.
    sheet_of_paper(-0.33, top, 0.53, 9, 0.004)
    sheet_of_paper(-0.31, top + 0.004, 0.535, 4, 0.0015, heading=True)
    rod(black, (-0.17, top + 0.006, 0.46), (-0.13, top + 0.006, 0.59), 0.0045, weight=1)
    rod(brass, (-0.1302, top + 0.006, 0.5895), (-0.127, top + 0.006, 0.6), 0.0032, weight=1)
    # A small recorder, as every speaking test has one. Its light is on.
    box(black, (0.36, top + 0.011, 0.62), (0.045, 0.02, 0.12), bevel=0.006, turn=spin(y=-14), segments=4, weight=1.5)
    box(steel, (0.3605, top + 0.0215, 0.595), (0.034, 0.001, 0.04), bevel=0, turn=spin(y=-14))
    turned(material("Lamp", "ff3b30", glow=5.0), (0.366, top + 0.021, 0.645), [(0.003, 0), (0.003, 0.0015), (0, 0.002)], sides=12)
    # Water.
    turned(glass, (0.52, top, 0.44), [(0, 0.004), (0.03, 0.004), (0.034, 0.115), (0.0355, 0.115), (0.0315, 0), (0, 0)], weight=0.4)
    turned(material("Water", "e4f0f5", rough=0.02, alpha=0.25), (0.52, top + 0.005, 0.44), [(0.03, 0), (0.0325, 0.07), (0, 0.07)], weight=0.3)


def sheet_of_paper(x: float, y: float, z: float, angle: float, thick: float, heading: bool = False) -> None:
    turn = spin(y=angle)
    box(paper, (x, y + thick / 2, z), (0.21, thick, 0.297), bevel=0.0004, segments=1, turn=turn, weight=2)
    if not heading:
        return
    radians = math.radians(angle)
    def printed(mat, dx, dz, w, d):
        px = x + dx * math.cos(radians) + dz * math.sin(radians)
        pz = z - dx * math.sin(radians) + dz * math.cos(radians)
        box(mat, (px, y + thick + 0.0002, pz), (w, 0.0003, d), bevel=0, turn=turn, weight=0.1)
    # Seen from the examiner's side, like the text itself.
    printed(plum, 0.05, 0.12, 0.08, 0.008)
    for i in range(11):
        printed(ink, 0.0 if i % 4 else 0.02, 0.095 - 0.019 * i, 0.16 if i % 4 else 0.12, 0.0022)


def chair() -> None:
    """Behind the examiner: only the back and the arms are ever seen."""
    z = SEAT_Z + 0.04
    cushion(seat, (0, 0.46, z), (0.52, 0.1, 0.5), weight=0.6)
    cushion(seat, (0, 0.86, z - 0.28), (0.5, 0.66, 0.085), curve=-0.045, turn=spin(x=8), weight=1.2)
    box(steel, (0, 0.62, z - 0.28), (0.06, 0.36, 0.02), turn=spin(x=4))
    for side in (-1, 1):
        rod(steel, (0.285 * side, 0.42, z - 0.04), (0.285 * side, 0.665, z - 0.04), 0.013)
        cushion(black, (0.285 * side, 0.68, z - 0.02), (0.06, 0.03, 0.27), weight=0.6)
        box(steel, (0.2 * side, 0.415, z - 0.04), (0.2, 0.02, 0.05))
    rod(steel, (0, 0.08, z), (0, 0.42, z), 0.028)
    for i in range(5):
        a = math.tau * i / 5
        rod(steel, (0, 0.09, z), (0.3 * math.sin(a), 0.06, z + 0.3 * math.cos(a)), 0.015)


def plant() -> None:
    p = (LEFT + 0.52, 0, BACK + 0.55)
    turned(clay, p, [(0, 0), (0.15, 0), (0.19, 0.06), (0.2, 0.34), (0.185, 0.36), (0.175, 0.34), (0.17, 0.3)], weight=0.8)
    turned(soil, (p[0], 0.31, p[2]), [(0.172, 0), (0, 0.012)], weight=0.4)
    where = (p[0], 0.3, p[2])
    model("pachira_aquatica_01", "pachira_aquatica_01_bark_a", where, scale=1.45, keep=0.1)
    model("pachira_aquatica_01", "pachira_aquatica_01_leaves_a", where, scale=1.45, keep=0.55)


def light() -> None:
    """Everything here goes into the light map and into the reflections. None of it is sent."""
    middle = (NEAR + FAR) / 2
    lamp("Window", (LEFT - 0.2, 1.62, middle), (0.4, 0.9, middle), (NEAR - FAR, HEAD - SILL), 210, "e9f2ff")
    # Late morning, and low enough to reach the wall behind the examiner.
    sun((1.0, -0.42, -0.62), 9.0, "ffe6c4", softness=1.2)
    for x in (-0.9, 1.1):
        for z in (-0.4, 1.8):
            turned(glow, (x, TOP - 0.006, z), [(0.06, 0), (0, 0)], sides=24, weight=0.05)
            turned(white, (x, TOP - 0.012, z), [(0.06, 0.004), (0.062, 0), (0.078, 0.004), (0.08, 0.012)], sides=32)
            lamp("Spot", (x, TOP - 0.02, z), (x, 0, z), (0.12, 0.12), 13, "ffe2bf")
    lamp("Shelf", (1.86, 1.98, BACK + 0.12), (1.86, 1.4, BACK + 0.05), (1.2, 0.05), 3, "ffdcae")
    lamp("Shelf", (1.86, 1.58, BACK + 0.12), (1.86, 1.0, BACK + 0.05), (1.2, 0.05), 3, "ffdcae")


shell()
window()
back_wall()
table()
things_on_the_desk()
chair()
plant()
light()

# Head, chest, arms on the desk and legs of somebody who sits here.
stand_in(
    [
        ((0, 1.3, SEAT_Z + 0.08), (0.18, 0.26, 0.22)),
        ((0, 0.86, SEAT_Z), (0.4, 0.7, 0.24)),
        ((-0.26, 0.9, SEAT_Z + 0.12), (0.11, 0.34, 0.24)),
        ((0.26, 0.9, SEAT_Z + 0.12), (0.11, 0.34, 0.24)),
        ((-0.13, 0.775, 0.33), (0.28, 0.07, 0.12)),
        ((0.13, 0.775, 0.33), (0.28, 0.07, 0.12)),
        ((-0.1, 0.56, SEAT_Z + 0.26), (0.17, 0.15, 0.55)),
        ((0.1, 0.56, SEAT_Z + 0.26), (0.17, 0.15, 0.55)),
    ]
)

anchor("Seat", (0, 0.51, SEAT_Z))
anchor("DeskEdge", (0, 0.735, 0.28))
anchor("Candidate", (0, 1.24, 1.72))
anchor("Focus", (0, 1.13, 0))
