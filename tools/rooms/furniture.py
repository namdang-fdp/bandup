"""What every room of the examiner has: the desk, the chair, and small things to put around.

The desk and the chair stand in the same place everywhere, because the hands of the examiner rest on
them. Rooms choose what they are made of.
"""

import math
from dataclasses import dataclass

import bpy
from kit import anchor, box, cushion, material, rod, spin, stand_in, turned

# The hips of the examiner, a hand's breadth from the table.
SEAT_Z = 0.03
DESK_TOP = 0.735
Material = bpy.types.Material


@dataclass(frozen=True)
class Look:
    """The materials of one room."""

    desk: Material
    front: Material
    seat: Material
    steel: Material
    brass: Material
    white: Material
    paper: Material
    ink: Material
    plum: Material
    rose: Material
    black: Material
    glass: Material


def bunny(look: Look, p: tuple[float, float, float]) -> None:
    """Bu, the rabbit of BandUp, as a small figure of porcelain with her headphones."""
    x, y, z = p
    def ball(mat, dx, dy, dz, w, h, d, turn=None):
        steps = 12
        profile = [
            (abs(math.sin(math.pi * i / steps)) * w / 2 if 0 < i < steps else 0, -math.cos(math.pi * i / steps) * h / 2)
            for i in range(steps + 1)
        ]
        turned(mat, (x + dx, y + dy, z + dz), profile, sides=24, turn=turn, weight=1.2)
    ball(look.white, 0, 0.05, 0, 0.1, 0.1, 0.1)
    ball(look.white, 0, 0.125, 0.004, 0.092, 0.08, 0.09)
    for side in (-1, 1):
        ball(look.white, 0.022 * side, 0.2, 0, 0.026, 0.1, 0.02, spin(z=-6 * side))
        ball(look.rose, 0.0225 * side, 0.2, 0.0075, 0.014, 0.074, 0.02, spin(z=-6 * side))
        ball(look.rose, 0.05 * side, 0.125, 0, 0.026, 0.044, 0.044)
        ball(look.black, 0.016 * side, 0.131, 0.043, 0.009, 0.011, 0.006)
    ball(look.rose, 0, 0.12, 0.049, 0.01, 0.007, 0.006)


def vase(look: Look, p: tuple[float, float, float]) -> None:
    profile = [(0, 0), (0.04, 0), (0.062, 0.04), (0.066, 0.09), (0.045, 0.16), (0.022, 0.2), (0.024, 0.225),
               (0.019, 0.22), (0.018, 0.2), (0, 0.19)]
    turned(look.white, p, profile, weight=1.0)


def clock(look: Look, p: tuple[float, float, float]) -> None:
    """The browser turns the hands to the time of the learner."""
    x, y, z = p
    face = spin(x=90)
    turned(look.white, (x, y, z), [(0, 0.012), (0.15, 0.012)], turn=face, weight=1.2)
    turned(look.steel, (x, y, z), [(0.15, 0), (0.162, 0.002), (0.162, 0.03), (0.152, 0.034), (0.15, 0.012)],
           turn=face, sides=48)
    for i in range(12):
        angle = math.tau * i / 12
        long = 0.022 if i % 3 == 0 else 0.012
        reach = 0.137 - long / 2
        box(look.ink, (x + math.sin(angle) * reach, y + math.cos(angle) * reach, z + 0.0135),
            (0.004, long, 0.002), bevel=0, turn=spin(z=-math.degrees(angle)), weight=0.2)
    for name, long, wide in (("HourHand", 0.075, 0.008), ("MinuteHand", 0.115, 0.005)):
        hand = box(look.ink, (0, long / 2 - 0.015, 0), (wide, long, 0.003), bevel=0)
        hand.name = name
        hand["pivot"] = (x, y, z + (0.02 if name == "HourHand" else 0.024))


def table(look: Look) -> None:
    top, width, depth, z = 0.735, 1.7, 0.74, 0.65
    box(look.desk, (0, top - 0.016, z), (width, 0.032, depth), bevel=0.004, grain="x", weight=2.6, segments=3)
    # The panel towards the candidate hides the legs of the examiner.
    box(look.front, (0, 0.4, z + 0.2), (width - 0.24, 0.6, 0.02), grain="x", weight=0.8)
    for x in (-width / 2 + 0.1, width / 2 - 0.1):
        for dz in (-0.27, 0.27):
            rod(look.steel, (x, 0, z + dz * 1.06), (x, top - 0.032, z + dz), 0.017)
        box(look.steel, (x, top - 0.045, z), (0.03, 0.025, 0.56))


def things_on_the_desk(look: Look) -> None:
    top = 0.735
    # The examiner's booklet, the marking sheet and a pen.
    sheet_of_paper(look, -0.33, top, 0.53, 9, 0.004)
    sheet_of_paper(look, -0.31, top + 0.004, 0.535, 4, 0.0015, heading=True)
    rod(look.black, (-0.17, top + 0.006, 0.46), (-0.13, top + 0.006, 0.59), 0.0045, weight=1)
    rod(look.brass, (-0.1302, top + 0.006, 0.5895), (-0.127, top + 0.006, 0.6), 0.0032, weight=1)
    # A small recorder, as every speaking test has one. Its light is on.
    box(look.black, (0.36, top + 0.011, 0.62), (0.045, 0.02, 0.12), bevel=0.006, turn=spin(y=-14), segments=4, weight=1.5)
    box(look.steel, (0.3605, top + 0.0215, 0.595), (0.034, 0.001, 0.04), bevel=0, turn=spin(y=-14))
    turned(material("Lamp", "ff3b30", glow=5.0), (0.366, top + 0.021, 0.645), [(0.003, 0), (0.003, 0.0015), (0, 0.002)], sides=12)
    # Water.
    turned(look.glass, (0.52, top, 0.44), [(0, 0.004), (0.03, 0.004), (0.034, 0.115), (0.0355, 0.115), (0.0315, 0), (0, 0)], weight=0.4)
    turned(material("Water", "e4f0f5", rough=0.02, alpha=0.25), (0.52, top + 0.005, 0.44), [(0.03, 0), (0.0325, 0.07), (0, 0.07)], weight=0.3)


def sheet_of_paper(look: Look, x: float, y: float, z: float, angle: float, thick: float, heading: bool = False) -> None:
    turn = spin(y=angle)
    box(look.paper, (x, y + thick / 2, z), (0.21, thick, 0.297), bevel=0.0004, segments=1, turn=turn, weight=2)
    if not heading:
        return
    radians = math.radians(angle)
    def printed(mat, dx, dz, w, d):
        px = x + dx * math.cos(radians) + dz * math.sin(radians)
        pz = z - dx * math.sin(radians) + dz * math.cos(radians)
        box(mat, (px, y + thick + 0.0002, pz), (w, 0.0003, d), bevel=0, turn=turn, weight=0.1)
    # Seen from the examiner's side, like the text itself.
    printed(look.plum, 0.05, 0.12, 0.08, 0.008)
    for i in range(11):
        printed(look.ink, 0.0 if i % 4 else 0.02, 0.095 - 0.019 * i, 0.16 if i % 4 else 0.12, 0.0022)


def chair(look: Look) -> None:
    """Behind the examiner: only the back and the arms are ever seen."""
    z = SEAT_Z + 0.04
    cushion(look.seat, (0, 0.46, z), (0.52, 0.1, 0.5), weight=0.6)
    cushion(look.seat, (0, 0.86, z - 0.28), (0.5, 0.66, 0.085), curve=-0.045, turn=spin(x=8), weight=1.2)
    box(look.steel, (0, 0.62, z - 0.28), (0.06, 0.36, 0.02), turn=spin(x=4))
    for side in (-1, 1):
        rod(look.steel, (0.285 * side, 0.42, z - 0.04), (0.285 * side, 0.665, z - 0.04), 0.013)
        cushion(look.black, (0.285 * side, 0.68, z - 0.02), (0.06, 0.03, 0.27), weight=0.6)
        box(look.steel, (0.2 * side, 0.415, z - 0.04), (0.2, 0.02, 0.05))
    rod(look.steel, (0, 0.08, z), (0, 0.42, z), 0.028)
    for i in range(5):
        a = math.tau * i / 5
        rod(look.steel, (0, 0.09, z), (0.3 * math.sin(a), 0.06, z + 0.3 * math.cos(a)), 0.015)


def somebody() -> None:
    """The examiner, for the light and for the browser."""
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
