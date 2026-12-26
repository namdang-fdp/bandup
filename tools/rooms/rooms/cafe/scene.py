"""A small café on a bright afternoon: whitewashed brick, a bar, plants and pendant lamps."""

import math

from furniture import Look, bunny, chair, somebody, table, things_on_the_desk
from kit import APART, RANDOM, box, lamp, material, model, rod, sheet, spin, sun, turned

LEFT, RIGHT, BACK, FRONT, TOP = -2.6, 2.7, -2.35, 3.2, 3.0
WIDTH, DEPTH = RIGHT - LEFT, FRONT - BACK
MIDDLE_X, MIDDLE_Z = (LEFT + RIGHT) / 2, (BACK + FRONT) / 2

brick = material("Brick", "efe4d4", rough=0.92, source="brick_wall_006", size=2.4, maps=["nor_gl"], bump=1.4)
paint = material("Paint", "f2ebe0", rough=0.9, source="beige_wall_001", maps=["nor_gl"], bump=0.5)
teal = material("Teal", "2f6f6b", rough=0.55)
tile = material("Tile", "eef0ea", rough=0.18)
grout = material("Grout", "c9cbc4", rough=0.9)
floor = material("Floor", "f3ece2", rough=0.4, source="terrazzo_tiles", size=2.0)
oak = material("Oak", "e9cfae", rough=0.5, source="oak_veneer_01", size=1.2, bump=0.5)
desk = material("Desk", "f0d6b4", rough=0.45, source="oak_veneer_01", size=1.2, bump=0.35)
stone = material("Stone", "f4f1ec", rough=0.25)
seat = material("Chair", "c98a5a", rough=0.55, source="brown_leather", size=0.5, maps=["nor_gl"], bump=0.6)
steel = material("Steel", "b9babd", rough=0.28, metal=1.0)
iron = material("Iron", "26272a", rough=0.5, metal=0.6)
brass = material("Brass", "d0a45e", rough=0.28, metal=1.0)
white = material("White", "f5f2ec", rough=0.35)
paper = material("Paper", "fbfaf6", rough=0.85)
ink = material("Ink", "39343c", rough=0.7)
plum = material("Plum", "6e3f8c", rough=0.5)
rose = material("Rose", "d6679a", rough=0.5)
black = material("Black", "1b1b1e", rough=0.35)
board = material("Board", "26302d", rough=0.95)
chalk = material("Chalk", "efeee6", rough=1.0)
coffee = material("Coffee", "3a2115", rough=0.25)
beans = material("Beans", "4a2c1b", rough=0.6)
glow = material("Glow", "ffe2b8", glow=9.0)
sky = material("Sky", "e2f0fa", glow=3.4)
glass = material("Glass", "ffffff", rough=0.04, alpha=0.16)
LOOK = Look(desk, oak, seat, iron, brass, white, paper, ink, plum, rose, black, glass)


def shell() -> None:
    sheet(floor, (LEFT, 0, FRONT), (WIDTH, 0, 0), (0, 0, -DEPTH), weight=0.5)
    sheet(paint, (LEFT, TOP, BACK), (WIDTH, 0, 0), (0, 0, DEPTH), weight=0.3)
    sheet(brick, (LEFT, 0, BACK), (WIDTH, 0, 0), (0, TOP, 0), weight=1.3)
    sheet(paint, (RIGHT, 0, BACK), (0, 0, DEPTH), (0, TOP, 0), weight=0.6)
    sheet(paint, (RIGHT, 0, FRONT), (-WIDTH, 0, 0), (0, TOP, 0), weight=0.2)


SILL, HEAD, NEAR, FAR = 0.45, 2.65, 2.1, -1.7


def window() -> None:
    length, middle = NEAR - FAR, (NEAR + FAR) / 2
    sheet(paint, (LEFT, 0, FRONT), (0, 0, -DEPTH), (0, SILL, 0), weight=0.4)
    sheet(paint, (LEFT, HEAD, FRONT), (0, 0, -DEPTH), (0, TOP - HEAD, 0), weight=0.4)
    sheet(paint, (LEFT, SILL, FRONT), (0, 0, NEAR - FRONT), (0, HEAD - SILL, 0), weight=0.3)
    sheet(paint, (LEFT, SILL, FAR), (0, 0, BACK - FAR), (0, HEAD - SILL, 0), weight=0.7)
    x = LEFT - 0.08
    box(oak, (LEFT + 0.05, SILL - 0.02, middle), (0.36, 0.04, length + 0.1), grain="z", weight=0.9)
    for i in range(5):
        box(iron, (x, (SILL + HEAD) / 2, FAR + length * i / 4), (0.045, HEAD - SILL, 0.035))
    for y in (SILL + 0.02, 1.95, HEAD - 0.02):
        box(iron, (x, y, middle), (0.045, 0.035, length))
    outside = sheet(sky, (LEFT - 1.4, -1, NEAR + 3), (0, 0, -length - 6), (0, 5.5, 0), weight=0.02)
    outside.visible_shadow = False
    outside[APART] = True


def bar() -> None:
    """The counter with its machine, behind the examiner."""
    z, top, left, right = BACK + 0.36, 1.0, -0.75, RIGHT
    middle, length = (left + right) / 2, right - left
    box(teal, (middle, (top - 0.05) / 2, z), (length, top - 0.05, 0.6), bevel=0.004, weight=0.7)
    for i in range(int(length / 0.1)):
        box(teal, (left + 0.05 + i * 0.1, (top - 0.05) / 2, z + 0.305), (0.07, top - 0.16, 0.014),
            bevel=0.004, segments=1, weight=0.7)
    box(stone, (middle, top - 0.022, z + 0.02), (length + 0.05, 0.045, 0.68), bevel=0.006, weight=1.2)
    # Tiles behind it, laid like bricks.
    wide, high = 0.2, 0.066
    box(grout, (middle, top + 0.2, BACK + 0.008), (length, 0.4, 0.012), bevel=0, weight=0.4)
    for row in range(6):
        x = left - (wide / 2 if row % 2 else 0)
        while x < right:
            a, b = max(x, left), min(x + wide, right)
            if b - a > 0.02:
                box(tile, ((a + b) / 2, top + 0.035 + row * high, BACK + 0.017),
                    (b - a - 0.005, high - 0.005, 0.012), bevel=0.002, segments=1, weight=0.35)
            x += wide
    machine((0.95, top, z - 0.02))
    grinder((0.42, top, z - 0.04))
    cups((1.52, top, z + 0.02))
    jar((-0.42, top, z), beans)
    jar((-0.24, top, z - 0.04), coffee)
    # Shelves of oak on brackets of iron.
    for y, start, end in ((1.72, 0.2, 2.2), (2.12, 0.2, 2.2)):
        box(oak, ((start + end) / 2, y, BACK + 0.13), (end - start, 0.035, 0.24), grain="x", weight=1.0)
        for x in (start + 0.2, end - 0.2):
            box(iron, (x, y - 0.06, BACK + 0.012), (0.02, 0.12, 0.012))
            box(iron, (x, y - 0.022, BACK + 0.12), (0.02, 0.01, 0.22))
    for i in range(7):
        cup((0.36 + i * 0.12, 1.738, BACK + 0.13), (white, rose, teal)[i % 3])
    bunny(LOOK, (1.42, 1.738, BACK + 0.13))
    for i, mat in enumerate((beans, coffee, beans)):
        jar((1.66 + i * 0.16, 1.738, BACK + 0.13), mat, 0.8)
    for i in range(4):
        jar((0.36 + i * 0.17, 2.138, BACK + 0.13), (coffee, beans, brass, beans)[i], 0.85)
    model("potted_plant_02", "potted_plant_02_leaves", (1.25, 2.2, BACK + 0.14), scale=0.55, turn=40, keep=0.8)
    turned(white, (1.25, 2.138, BACK + 0.14), [(0, 0), (0.06, 0), (0.08, 0.1), (0.072, 0.1), (0.07, 0.08), (0, 0.08)], weight=0.6)


def machine(p: tuple[float, float, float]) -> None:
    x, y, z = p
    box(steel, (x, y + 0.29, z - 0.03), (0.62, 0.2, 0.42), bevel=0.02, segments=3, weight=1.0)
    box(steel, (x, y + 0.05, z), (0.62, 0.08, 0.46), bevel=0.012, weight=0.8)
    box(iron, (x, y + 0.16, z - 0.14), (0.58, 0.2, 0.16), bevel=0.004, weight=0.5)
    for side in (-0.16, 0.16):
        turned(iron, (x + side, y + 0.135, z + 0.09), [(0, 0), (0.034, 0), (0.036, 0.05), (0, 0.055)], weight=0.4)
        rod(black, (x + side, y + 0.155, z + 0.12), (x + side, y + 0.145, z + 0.25), 0.011)
        cup((x + side, y + 0.092, z + 0.09), white)
    for side in (-0.27, 0.27):
        rod(steel, (x + side, y + 0.27, z + 0.17), (x + side * 1.04, y + 0.1, z + 0.22), 0.006)
    for i in range(3):
        turned(brass, (x - 0.08 + i * 0.08, y + 0.3, z + 0.18), [(0.017, 0), (0.017, 0.012), (0, 0.012)],
               turn=spin(x=90), sides=20, weight=0.2)
    for i in range(5):
        cup((x - 0.22 + i * 0.11, y + 0.392, z - 0.02), white)


def grinder(p: tuple[float, float, float]) -> None:
    x, y, z = p
    box(iron, (x, y + 0.17, z), (0.16, 0.34, 0.22), bevel=0.02, segments=3, weight=0.8)
    turned(glass, (x, y + 0.34, z), [(0.05, 0), (0.085, 0.09), (0.085, 0.19), (0, 0.195)], weight=0.3)
    turned(beans, (x, y + 0.342, z), [(0, 0), (0.048, 0), (0.078, 0.08), (0, 0.09)], weight=0.4)


def cup(p: tuple[float, float, float], mat) -> None:
    x, y, z = p
    turned(mat, p, [(0, 0), (0.024, 0), (0.036, 0.03), (0.039, 0.062), (0.036, 0.062), (0.033, 0.03), (0, 0.01)],
           sides=20, weight=0.7)


def cups(p: tuple[float, float, float]) -> None:
    x, y, z = p
    for i in range(3):
        for level in range(3 - i):
            cup((x + i * 0.1, y + level * 0.045, z), white)


def jar(p: tuple[float, float, float], inside, scale: float = 1.0) -> None:
    x, y, z = p
    r, h = 0.055 * scale, 0.17 * scale
    turned(inside, (x, y + 0.004, z), [(0, 0), (r * 0.93, 0), (r * 0.93, h * 0.7), (0, h * 0.72)], sides=20, weight=0.5)
    turned(glass, p, [(0, 0), (r, 0), (r, h), (0, h)], sides=20, weight=0.2)
    turned(oak, (x, y + h, z), [(0, 0), (r * 1.03, 0), (r * 1.03, 0.022 * scale), (0, 0.024 * scale)], sides=20, weight=0.4)


def menu() -> None:
    """A board with chalk. Lines, because nobody can read it from the chair."""
    x, y, z = -1.42, 1.72, BACK + 0.03
    box(oak, (x, y, z), (1.0, 1.26, 0.035), bevel=0.004, grain="y", weight=0.8)
    box(board, (x, y, z + 0.016), (0.92, 1.18, 0.008), bevel=0, weight=1.0)
    front = z + 0.0215
    box(chalk, (x, y + 0.46, front), (0.42, 0.045, 0.001), bevel=0, weight=0.1)
    box(rose, (x, y + 0.4, front), (0.24, 0.008, 0.001), bevel=0, weight=0.05)
    for i in range(8):
        level = y + 0.27 - i * 0.092
        wide = RANDOM.uniform(0.24, 0.4)
        box(chalk, (x - 0.38 + wide / 2, level, front), (wide, 0.018, 0.001), bevel=0, weight=0.05)
        box(chalk, (x + 0.33, level, front), (0.08, 0.018, 0.001), bevel=0, weight=0.05)


def pendants() -> None:
    for x in (-0.62, 2.05):
        z, y = BACK + 0.85, 1.72
        rod(black, (x, y + 0.16, z), (x, TOP, z), 0.004)
        turned(teal, (x, y, z), [(0.15, 0), (0.148, 0.03), (0.09, 0.12), (0.03, 0.165), (0, 0.17)], weight=0.9)
        turned(white, (x, y - 0.001, z), [(0.146, 0.002), (0.144, 0.03), (0.086, 0.116), (0, 0.15)], weight=0.6)
        turned(glow, (x, y + 0.02, z), [(0, 0), (0.028, 0.012), (0.034, 0.035), (0.02, 0.065), (0, 0.07)], sides=20, weight=0.05)
        lamp("Pendant", (x, y - 0.01, z), (x, 0, z), (0.2, 0.2), 11, "ffd9a6")


def plants() -> None:
    p = (LEFT + 0.55, 0, BACK + 0.6)
    turned(white, p, [(0, 0), (0.16, 0), (0.2, 0.05), (0.21, 0.36), (0.195, 0.37), (0.18, 0.34), (0, 0.33)], weight=0.7)
    model("pachira_aquatica_01", "pachira_aquatica_01_bark_a", (p[0], 0.32, p[2]), scale=1.25, keep=0.1)
    model("pachira_aquatica_01", "pachira_aquatica_01_leaves_a", (p[0], 0.32, p[2]), scale=1.25, keep=0.5)


def on_the_table() -> None:
    """A cup for the examiner, because this is a café."""
    x, y, z = -0.62, 0.735, 0.44
    turned(white, (x, y, z), [(0, 0), (0.05, 0), (0.085, 0.012), (0.083, 0.015), (0.045, 0.006), (0, 0.006)], sides=40, weight=1.2)
    turned(white, (x, y + 0.007, z), [(0, 0), (0.028, 0), (0.046, 0.03), (0.05, 0.062), (0.046, 0.062), (0.042, 0.03), (0, 0.008)], sides=40, weight=1.4)
    turned(coffee, (x, y + 0.058, z), [(0.0455, 0), (0, 0.0005)], sides=40, weight=0.5)
    turned(oak, (x, y + 0.0588, z), [(0.02, 0), (0, 0.0004)], sides=24, weight=0.3)


def light() -> None:
    middle = (NEAR + FAR) / 2
    lamp("Window", (LEFT - 0.2, 1.6, middle), (0.4, 0.9, middle), (NEAR - FAR, HEAD - SILL), 250, "eaf3ff")
    sun((1.0, -0.5, -0.5), 7.5, "ffe3bd", softness=1.5)
    lamp("Ceiling", (0.3, TOP - 0.05, 1.4), (0, 0.8, 0), (1.2, 1.2), 26, "ffe6c8")
    lamp("Shelf", (1.2, 1.7, BACK + 0.14), (1.2, 1.1, BACK + 0.05), (1.9, 0.05), 4, "ffdcae")


shell()
window()
bar()
menu()
pendants()
plants()
table(LOOK)
things_on_the_desk(LOOK)
on_the_table()
chair(LOOK)
light()
somebody()
