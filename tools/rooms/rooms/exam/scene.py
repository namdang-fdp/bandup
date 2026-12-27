"""An exam room of a modern university in the late morning: oak, wool, linen and a window."""

import math

from furniture import Look, bunny, chair, clock, somebody, table, things_on_the_desk, vase
from kit import APART, RANDOM, box, lamp, material, model, rod, sheet, spin, sun, turned

# The room, inside. The examiner faces the candidate across the desk.
LEFT, RIGHT, BACK, FRONT, TOP = -2.5, 2.7, -1.75, 3.2, 2.85
WIDTH, DEPTH = RIGHT - LEFT, FRONT - BACK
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
LOOK = Look(desk, oak, seat, steel, brass, white, paper, ink, plum, rose, black, glass)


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
    vase(LOOK, (shelf_x + 0.36, 1.214, BACK + 0.13))
    bunny(LOOK, (shelf_x - 0.38, 1.634, BACK + 0.13))
    turned(clay, (shelf_x - 0.42, 2.054, BACK + 0.13),
           [(0, 0), (0.05, 0), (0.075, 0.05), (0.07, 0.11), (0.045, 0.15), (0.05, 0.17), (0.04, 0.165), (0, 0.13)])
    lying(2.054, shelf_x + 0.3)
    clock(LOOK, (-0.0 + 1.86, 2.44, BACK + 0.02))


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
table(LOOK)
things_on_the_desk(LOOK)
chair(LOOK)
plant()
light()

somebody()
