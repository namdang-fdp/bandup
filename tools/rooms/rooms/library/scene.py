"""An old library in the evening: walnut, green walls, books up to the ceiling and warm lamps."""

import math

from furniture import Look, bunny, chair, somebody, table, things_on_the_desk, vase
from kit import APART, RANDOM, box, lamp, material, rod, sheet, spin, turned

LEFT, RIGHT, BACK, FRONT, TOP = -2.5, 2.7, -1.75, 3.2, 2.85
WIDTH, DEPTH = RIGHT - LEFT, FRONT - BACK
MIDDLE_X, MIDDLE_Z = (LEFT + RIGHT) / 2, (BACK + FRONT) / 2

paint = material("Paint", "3f5a4d", rough=0.85, source="beige_wall_001", maps=["nor_gl"], bump=0.5)
ceiling = material("Ceiling", "e9e0d0", rough=0.95)
floor = material("Floor", "8a6a4c", source="laminate_floor_02", size=2.0, maps=["diff", "nor_gl", "arm"])
walnut = material("Walnut", "b8a08a", rough=0.45, source="walnut_veneer", size=1.2, bump=0.4)
desk = material("Desk", "c8ad92", rough=0.38, source="walnut_veneer", size=1.2, bump=0.3)
deep = material("Deep", "433428", rough=0.8)
seat = material("Chair", "a5714a", rough=0.5, source="brown_leather", size=0.5, bump=0.6)
rug = material("Rug", "7c3f3a", rough=1.0, source="poly_wool_herringbone", size=0.4, maps=["nor_gl"])
velvet = material("Velvet", "2f4a63", rough=0.95, source="rough_linen", size=0.4, maps=["nor_gl"])
steel = material("Steel", "3a3633", rough=0.4, metal=0.9)
brass = material("Brass", "d3a862", rough=0.25, metal=1.0)
white = material("White", "f1ece2", rough=0.45)
paper = material("Paper", "fbf6ea", rough=0.85)
ink = material("Ink", "39343c", rough=0.7)
plum = material("Plum", "6e3f8c", rough=0.5)
rose = material("Rose", "d6679a", rough=0.5)
black = material("Black", "1b1b1e", rough=0.35)
shade = material("Shade", "1f7a55", rough=0.18, glow=0.12)
glow = material("Glow", "ffd9a0", glow=9.0)
dusk = material("Dusk", "3f5f94", glow=1.1)
glass = material("Glass", "ffffff", rough=0.04, alpha=0.16)
LOOK = Look(desk, walnut, seat, steel, brass, white, paper, ink, plum, rose, black, glass)
COVERS = [
    material(f"Book {i}", tint, rough=0.65)
    for i, tint in enumerate(
        ("7a2f2f", "2f4a3e", "b08a4e", "33445e", "8c5a3c", "d9cbb0", "5a3a55", "4f5b52")
    )
]


def shell() -> None:
    sheet(floor, (LEFT, 0, FRONT), (WIDTH, 0, 0), (0, 0, -DEPTH), weight=0.4)
    sheet(ceiling, (LEFT, TOP, BACK), (WIDTH, 0, 0), (0, 0, DEPTH), weight=0.3)
    sheet(deep, (LEFT, 0, BACK), (WIDTH, 0, 0), (0, TOP, 0), weight=0.3)
    sheet(paint, (RIGHT, 0, BACK), (0, 0, DEPTH), (0, TOP, 0), weight=0.7)
    sheet(paint, (RIGHT, 0, FRONT), (-WIDTH, 0, 0), (0, TOP, 0), weight=0.2)
    # Panels of walnut up to the height of a chair.
    box(walnut, (RIGHT - 0.012, 0.5, MIDDLE_Z), (0.024, 1.0, DEPTH), grain="y", weight=0.6)
    box(walnut, (RIGHT - 0.025, 1.01, MIDDLE_Z), (0.05, 0.04, DEPTH), grain="z", weight=0.6)
    box(rug, (0, 0.006, 0.5), (3.0, 0.012, 2.6), bevel=0.004, weight=0.5)


SILL, HEAD, NEAR, FAR = 0.55, 2.5, 1.6, -0.9


def window() -> None:
    """Blue evening light from the left, so that the lamps look warm."""
    length, middle = NEAR - FAR, (NEAR + FAR) / 2
    sheet(paint, (LEFT, 0, FRONT), (0, 0, -DEPTH), (0, SILL, 0), weight=0.4)
    sheet(paint, (LEFT, HEAD, FRONT), (0, 0, -DEPTH), (0, TOP - HEAD, 0), weight=0.4)
    sheet(paint, (LEFT, SILL, FRONT), (0, 0, NEAR - FRONT), (0, HEAD - SILL, 0), weight=0.3)
    sheet(paint, (LEFT, SILL, FAR), (0, 0, BACK - FAR), (0, HEAD - SILL, 0), weight=0.7)
    x = LEFT - 0.1
    box(walnut, (LEFT - 0.05, SILL - 0.015, middle), (0.24, 0.03, length + 0.06), grain="z", weight=0.8)
    for i in range(6):
        box(walnut, (x, (SILL + HEAD) / 2, FAR + length * i / 5), (0.05, HEAD - SILL, 0.045), weight=0.5)
    for y in (SILL + 0.02, 1.2, 1.85, HEAD - 0.02):
        box(walnut, (x, y, middle), (0.05, 0.035, length), grain="z", weight=0.5)
    outside = sheet(dusk, (LEFT - 1.2, -1, NEAR + 3), (0, 0, -length - 6), (0, 5, 0), weight=0.02)
    outside[APART] = True
    for start, width in ((FAR - 0.4, 0.55), (NEAR - 0.15, 0.55)):
        def folds(u: float, v: float, width: float = width) -> float:
            return (0.034 + 0.014 * (1 - v)) * math.sin(u * width * 52 + 0.5 * math.sin(v * 2))

        sheet(velvet, (LEFT + 0.12, 0.02, start + width), (0, 0, -width), (0, HEAD + 0.18, 0),
              columns=90, rows=6, bend=folds, weight=0.8)
    rod(brass, (LEFT + 0.12, HEAD + 0.21, FAR - 0.5), (LEFT + 0.12, HEAD + 0.21, NEAR + 0.5), 0.014)


def books(y: float, left: float, right: float, tall: float, z: float) -> None:
    """A row of old volumes, with a gap or a leaning one here and there."""
    x = left
    while x < right - 0.05:
        if RANDOM.random() < 0.04:
            x += RANDOM.uniform(0.04, 0.12)
            continue
        thick, high = RANDOM.uniform(0.022, 0.055), tall * RANDOM.uniform(0.68, 0.94)
        if x + thick > right:
            break
        cover = COVERS[int(abs(RANDOM.gauss(0, 1)) * 2.6 + y * 3) % len(COVERS)]
        deep_ = RANDOM.uniform(0.15, 0.19)
        front = z + 0.1 - deep_ / 2 - RANDOM.uniform(0, 0.012)
        box(cover, (x + thick / 2, y + high / 2, front), (thick - 0.0015, high, deep_),
            bevel=0.004, segments=1, weight=0.4)
        if thick > 0.035 and high > 0.2:
            # Bands of gold on the thick ones.
            for part in (0.18, 0.82):
                box(brass, (x + thick / 2, y + high * part, front + deep_ / 2), (thick - 0.004, 0.004, 0.0015),
                    bevel=0, weight=0.05)
        x += thick


def bookcase() -> None:
    depth, z = 0.28, BACK + 0.15
    columns = [LEFT + 0.03 + i * (WIDTH - 0.06) / 5 for i in range(6)]
    for x in columns:
        box(walnut, (x, TOP / 2 - 0.04, z), (0.045, TOP - 0.1, depth), weight=0.7)
        # A flat pillar in front, as carpenters made them.
        box(walnut, (x, TOP / 2 - 0.04, z + depth / 2 + 0.006), (0.075, TOP - 0.1, 0.014), weight=0.9)
    box(walnut, (MIDDLE_X, TOP - 0.1, z + 0.03), (WIDTH - 0.02, 0.2, depth + 0.08), grain="x", weight=0.7)
    box(brass, (MIDDLE_X, TOP - 0.205, z + depth / 2 + 0.03), (WIDTH - 0.04, 0.008, 0.012), bevel=0, weight=0.1)
    box(walnut, (MIDDLE_X, 0.22, z + 0.02), (WIDTH - 0.02, 0.44, depth + 0.05), grain="x", weight=0.6)
    rows = [0.46, 0.82, 1.17, 1.51, 1.84, 2.16]
    for i, y in enumerate(rows):
        box(walnut, (MIDDLE_X, y, z), (WIDTH - 0.06, 0.028, depth), grain="x", weight=0.9)
        above = (rows[i + 1] if i + 1 < len(rows) else TOP - 0.22) - y - 0.03
        for column, (left, right) in enumerate(zip(columns, columns[1:], strict=False)):
            inside = (left + 0.03, right - 0.03)
            middle = (inside[0] + inside[1]) / 2
            # A few places without books, so that the eye can rest.
            if (i, column) == (3, 3):
                bunny(LOOK, (middle + 0.18, y + 0.014, z + 0.03))
                books(y + 0.014, inside[0], middle - 0.02, above, z)
            elif (i, column) == (2, 1):
                vase(LOOK, (middle - 0.2, y + 0.014, z + 0.02))
                books(y + 0.014, middle - 0.02, inside[1], above, z)
            elif (i, column) == (4, 1):
                globe((middle, y + 0.014, z + 0.02))
            else:
                books(y + 0.014, *inside, above, z)
        if i:
            box(glow, (MIDDLE_X, y - 0.018, z + depth / 2 - 0.02), (WIDTH - 0.3, 0.006, 0.01), bevel=0, weight=0.05)


def globe(p: tuple[float, float, float]) -> None:
    x, y, z = p
    turned(walnut, p, [(0, 0), (0.07, 0), (0.07, 0.015), (0.02, 0.03), (0.014, 0.07), (0, 0.07)], weight=0.6)
    steps = 14
    ball = [(abs(math.sin(math.pi * i / steps)) * 0.085 if 0 < i < steps else 0,
             0.085 - math.cos(math.pi * i / steps) * 0.085) for i in range(steps + 1)]
    turned(COVERS[3], (x, y + 0.065, z), ball, sides=28, turn=spin(z=20), weight=0.8)
    turned(brass, (x, y + 0.148, z), [(0.09, -0.004), (0.096, 0), (0.09, 0.004)], sides=36, turn=spin(z=20), weight=0.2)


def bankers_lamp() -> None:
    x, y, z = 0.6, 0.735, 0.5
    turned(brass, (x, y, z), [(0, 0), (0.075, 0), (0.078, 0.008), (0.06, 0.018), (0.012, 0.028), (0.009, 0.3), (0, 0.3)], weight=0.8)
    rod(brass, (x - 0.07, y + 0.3, z), (x + 0.07, y + 0.3, z), 0.006)
    # The green shade: half a tube with rounded ends.
    def round_(u: float, _: float) -> float:
        return math.sin(math.pi * u) * 0.07

    for side, mat in ((0, shade), (0.0025, white)):
        sheet(mat, (x - 0.13, y + 0.285 - side, z + 0.065), (0, 0, -0.13), (0.26, 0, 0),
              columns=18, rows=1, bend=lambda u, v: -round_(u, v), weight=0.8)
    rod(glow, (x - 0.08, y + 0.305, z), (x + 0.08, y + 0.305, z), 0.011)
    lamp("Desk", (x, y + 0.29, z), (x - 0.12, y, z), (0.18, 0.06), 5.5, "ffd08a")


def pile() -> None:
    y = 0.735
    for i, (w, d, h) in enumerate(((0.24, 0.17, 0.035), (0.22, 0.155, 0.028), (0.19, 0.14, 0.04))):
        turn = spin(y=8 - 9 * i)
        box(COVERS[(i * 3 + 1) % len(COVERS)], (-0.62, y + h / 2, 0.45), (w, h, d), bevel=0.004, turn=turn, weight=1.0)
        box(paper, (-0.62, y + h / 2, 0.4535), (w - 0.012, h - 0.008, d - 0.002), bevel=0, turn=turn, weight=0.4)
        y += h


def right_wall() -> None:

    # A framed picture above the panels, seen at the edge.
    x, y, z = RIGHT - 0.02, 1.75, 0.1
    box(brass, (x, y, z), (0.03, 0.62, 0.84), bevel=0.006, weight=0.6)
    box(paper, (x - 0.017, y, z), (0.004, 0.54, 0.76), bevel=0, weight=0.8)
    box(COVERS[1], (x - 0.02, y - 0.06, z), (0.003, 0.3, 0.6), bevel=0, weight=0.6)


def light() -> None:
    middle = (NEAR + FAR) / 2
    lamp("Window", (LEFT - 0.2, 1.6, middle), (0.4, 0.9, middle), (NEAR - FAR, HEAD - SILL), 42, "7fa4e6")
    # A chandelier nobody sees, above the desk and towards the candidate.
    lamp("Ceiling", (0.2, TOP - 0.05, 1.0), (0, 0.9, 0), (0.9, 0.9), 62, "ffcf97")
    lamp("Ceiling", (-1.1, TOP - 0.05, -0.5), (-1.1, 0.4, -1.6), (0.5, 0.3), 20, "ffc98c")
    lamp("Ceiling", (1.3, TOP - 0.05, -0.5), (1.3, 0.4, -1.6), (0.5, 0.3), 20, "ffc98c")
    for y in (0.8, 1.15, 1.49, 1.82, 2.14):
        lamp("Shelf", (MIDDLE_X, y - 0.02, BACK + 0.27), (MIDDLE_X, y - 0.3, BACK + 0.12), (WIDTH - 0.4, 0.03), 4.2, "ffc27a")


shell()
window()
bookcase()
right_wall()
table(LOOK)
things_on_the_desk(LOOK)
bankers_lamp()
pile()
chair(LOOK)
light()
somebody()
