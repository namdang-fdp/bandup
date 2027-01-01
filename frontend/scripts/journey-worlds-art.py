"""Turns the drawings of a world into the WebP files of its folder in public/journey.

    uv run --no-project --with numpy --with pillow --with scipy python \\
        scripts/journey-worlds-art.py <folder with map-1, map-2...> [world ...]

The originals are only read. Look at the result: a colour of the sheet may stay at an edge.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parent.parent / "public" / "journey"
# Number of the map, how far the sky may differ, and by sheet: id, then its poses from left to right
WORLDS = {
    "bu-hill": (1, 30, {
        "ba-sau": ("sau", "calm wary laugh"),
        "minh": ("minh", "sleepy panic proud"),
        "linh": ("linh", "worried whisper happy"),
        "bac-binh": ("binh", "tired confused shy"),
        "kiki": ("kiki", "smirk panic sad"),
    }),
    "time-train": (2, 26, {
        "chu-quang": ("quang", "calm surprised happy"),
        "chi-vy": ("vy", "busy panic happy"),
        "an": ("an", "happy worried proud"),
        "khoa": ("khoa", "sleepy confused happy"),
    }),
    "giant-market": (3, 26, {
        "bac-phuc": ("phuc", "panic confused happy"),
        "co-nga": ("nga", "busy surprised laugh"),
        "na": ("na", "smirk panic proud"),
        "chu-long": ("long", "calm wary shy"),
    }),
    "rule-island": (4, 26, {
        "chu-kien": ("kien", "cross nervous happy"),
        "hanh": ("hanh", "cross worried proud"),
        "bao": ("bao", "sleepy panic happy"),
        "co-yen": ("yen", "tired calm surprised"),
    }),
    "if-forest": (6, 26, {
        "ms-lam": ("lam", "calm worried happy"),
        "duy": ("duy", "tired sad happy"),
        "mrs-bay": ("bay", "calm confused laugh"),
        "pip": ("pip", "smirk panic sad"),
        "colonel": ("colonel", "proud wary shy"),
        "boss-mat": ("tree", "confused surprised happy"),
    }),
    "strange-factory": (7, 26, {
        "mrs-cuc": ("cuc", "busy surprised proud"),
        "ms-thoa": ("thoa", "busy confused happy"),
        "vinh": ("vinh", "shy worried happy"),
        "bolt": ("bolt", "cross wary happy"),
        "boss-mat": ("reword", "smirk confused happy"),
    }),
    "tomorrow-station": (8, 26, {
        "ms-ngan": ("ngan", "calm panic happy"),
        "khang": ("khang", "happy confused panic"),
        "thu": ("thu", "nervous surprised proud"),
        "mr-ba": ("ba", "calm surprised wary"),
        "boss-mat": ("scribble", "smirk sad happy"),
    }),
}
# Her white hair is close to the colour of the sheet.
SOFT = {"ba-sau": (30, 75)}
# Small pieces of sky that the island closes in: under the rope bridge, between the rings of the tower
HOLE = {"if-forest": 400, "tomorrow-station": 90}


def save(image, path):
    image.save(path, quality=84, method=6)


def both(image, folder, name):
    save(image, folder / f"{name}.webp")
    save(image.resize((960, 540), Image.LANCZOS), folder / f"{name}-s.webp")


def wide(path):
    return Image.open(path).convert("RGB").resize((1600, 900), Image.LANCZOS)


def without_sky(image, tolerance, hole=20000):
    """The island floats in the sky of the map: its own is taken away, from the border inwards."""
    c = np.asarray(image).astype(float)
    yy, xx = np.mgrid[0:900, 0:1600]
    x, y = xx / 1600, yy / 900
    # The sky is smooth but not one colour: fit it on the border, then on what was found.
    terms = np.stack([np.ones_like(x), x, y, x * x, y * y, x * y], -1).reshape(-1, 6)
    sky_at = np.ones((900, 1600), bool)
    sky_at[14:-14, 14:-14] = False
    for _ in range(3):
        k, *_ = np.linalg.lstsq(terms[sky_at.ravel()], c.reshape(-1, 3)[sky_at.ravel()], rcond=None)
        sky = (terms @ k).reshape(900, 1600, 3)
        far = np.linalg.norm(c - sky, axis=2)
        labels, count = nd.label(far < tolerance)
        border = np.unique(np.r_[labels[0], labels[-1], labels[:, 0], labels[:, -1]])
        sky_at = np.isin(labels, border[border > 0])
    # Sky that the island closes in, too
    sizes = nd.sum(far < tolerance, labels, range(1, count + 1))
    sky_at |= np.isin(labels, np.where(sizes > hole)[0] + 1)
    low = tolerance / 2
    alpha = np.where(nd.binary_dilation(sky_at, iterations=2), np.clip((far - low) / (110 - low), 0, 1), 1)
    alpha[sky_at] = 0
    labels, count = nd.label(alpha > 0.5)
    sizes = nd.sum(alpha > 0.5, labels, range(1, count + 1))
    alpha[(alpha > 0.5) & ~np.isin(labels, np.where(sizes > 60)[0] + 1)] = 0
    c = np.clip((c - (1 - alpha[..., None]) * sky) / np.maximum(alpha[..., None], 0.15), 0, 255)
    return Image.fromarray(np.dstack([c, alpha * 255]).astype("uint8"), "RGBA")


def portraits(path, low, high):
    """The three poses on one sheet, from left to right."""
    c = np.asarray(Image.open(path).convert("RGB")).astype(float)
    paper = np.median(c[:12].reshape(-1, 3), axis=0)
    alpha = np.clip((np.linalg.norm(c - paper, axis=2) - low) / (high - low), 0, 1)
    labels, count = nd.label(alpha > 0.5, structure=np.ones((3, 3)))
    sizes = nd.sum(alpha > 0.5, labels, range(1, count + 1))
    boxes = nd.find_objects(labels)
    bodies = sorted(np.argsort(sizes)[::-1][:3] + 1, key=lambda i: boxes[i - 1][1].start)
    # Small marks go with the nearest body.
    near = np.array([nd.distance_transform_edt(labels != i) for i in bodies]).argmin(0)
    c = np.clip((c - (1 - alpha[..., None]) * paper) / np.maximum(alpha[..., None], 0.05), 0, 255)
    # No colour of the sheet at the edges
    main = int(np.argmax(paper))
    limit = c[..., [i for i in range(3) if i != main]].max(2)
    spill = nd.binary_dilation(alpha < 0.98, iterations=2) & (c[..., main] > limit)
    c[..., main][spill] = limit[spill]
    for n in range(3):
        own = np.where(near == n, alpha, 0)
        ys, xs = np.where(own > 0.3)
        cut = np.s_[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        image = Image.fromarray(np.dstack([c, own * 255]).astype("uint8")[cut], "RGBA")
        yield image.resize((round(image.width * 720 / image.height), 720), Image.LANCZOS)


def main(source, names):
    for world in names or WORLDS:
        number, tolerance, people = WORLDS[world]
        drawings, folder = Path(source) / f"map-{number}", OUT / world
        folder.mkdir(parents=True, exist_ok=True)
        both(without_sky(wide(drawings / "dao.png"), tolerance, HOLE.get(world, 20000)), folder, "island")
        both(wide(drawings / "boss.png"), folder, "boss")
        for n in range(1, 5):
            both(wide(drawings / f"mo-dau-{n}.png"), folder, f"film-{n}")
        for sheet, (who, poses) in people.items():
            images = portraits(drawings / f"{sheet}.png", *SOFT.get(sheet, (45, 150)))
            for pose, image in zip(poses.split(), images, strict=True):
                save(image, folder / f"{who}-{pose}.webp")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
