"""Turns the owner's PNG pictures into the WebP files of the detective map.

    python3 -I scripts/journey-art.py /path/to/bandup-b1-art

The originals are only read. Needs Pillow and NumPy.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "public" / "journey"
SCENES = {
    "room": "mo-dau-1",
    "doorstep": "mo-dau-2",
    "footprint": "mo-dau-3",
    "silhouettes": "mo-dau-4",
    "shop": "canh-tiem-giao-hang",
    "hall": "canh-nha-co-hoa",
    "booth": "canh-chot-bao-ve",
    "cork": "canh-bang-dieu-tra",
    "rain-call": "canh-cuoc-goi",
    "stage": "canh-san-khau",
    "end-nam": "ket-nam",
    "end-hoa": "ket-co-hoa",
    "end-tu": "ket-chu-tu",
    "party": "ket-tiec",
}
SHEETS = {
    "nam": ("giao-hang", ("calm", "nervous", "cross")),
    "hoa": ("hang-xom", ("chatty", "wary", "surprised")),
    "tu": ("bao-ve", ("sleepy", "proud", "shy")),
    "fox": ("cao-bay", ("smirk", "laugh", "lose")),
}
ITEMS = ("parcel", "parcel-open", "card", "print", "umbrella", "torch", "slippers", "ticket")


def save(image, name, quality=82):
    image.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)


def scene(image, name):
    image = image.convert("RGB")
    save(image.resize((1600, 900), Image.LANCZOS), name, 80)
    save(image.resize((960, 540), Image.LANCZOS), f"{name}-s", 76)


def key_green(image):
    """Green screen to alpha, with the green spill taken out of the edges."""
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    spill = g - np.maximum(r, b)
    # Teal jackets and green fans stay: only a strong, bright green is screen.
    alpha = 1 - np.clip((spill - 45) / 70, 0, 1) * np.clip((g - 120) / 60, 0, 1)
    edge = np.asarray(
        Image.fromarray(((alpha < 0.5) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    ) > 0
    g = np.where(edge & (spill > 0), np.maximum(r, b), g)
    out = np.dstack([r, g, b, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def trim(image):
    box = image.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox()
    return image.crop(box)


def thirds(sheet):
    """Splits at the emptiest column near each third, so loose cards stay with their fox."""
    filled = (np.asarray(sheet.getchannel("A")) > 40).sum(axis=0)
    width = sheet.width
    cuts = [0]
    for third in (1, 2):
        middle = width * third // 3
        lo, hi = middle - width // 12, middle + width // 12
        empty = np.flatnonzero(filled[lo:hi] == filled[lo:hi].min()) + lo
        cuts.append(int(empty[np.argmin(np.abs(empty - middle))]))
    cuts.append(width)
    return [trim(sheet.crop((a, 0, b, sheet.height))) for a, b in zip(cuts, cuts[1:])]


def fit(image, height):
    if image.height <= height:
        return image
    return image.resize((round(image.width * height / image.height), height), Image.LANCZOS)


def cut_island(image):
    """The sky is a smooth gradient: flood it from the border, stopping at the ink outlines."""
    rgb = image.convert("RGB")
    a = np.asarray(rgb, dtype=np.float32)
    # Each row of the sky has one colour: what stands at both edges of the picture.
    sky = np.median(np.concatenate([a[:, :24], a[:, -24:]], axis=1), axis=1, keepdims=True)
    near = np.sqrt(((a - sky) ** 2).sum(axis=2)) < 42
    mask = Image.fromarray((near * 255).astype(np.uint8)).convert("L")
    for x in range(0, rgb.width, 16):
        for y in (0, rgb.height - 1):
            if mask.getpixel((x, y)) == 255:
                ImageDraw.floodfill(mask, (x, y), 128)
    for y in range(0, rgb.height, 16):
        for x in (0, rgb.width - 1):
            if mask.getpixel((x, y)) == 255:
                ImageDraw.floodfill(mask, (x, y), 128)
    alpha = mask.point(lambda v: 0 if v == 128 else 255)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


def put(base, sprite, height, foot):
    """Pastes a cut-out so that the middle of its bottom edge stands at `foot`."""
    sprite = sprite.resize((round(sprite.width * height / sprite.height), height), Image.LANCZOS)
    base.alpha_composite(sprite, (foot[0] - sprite.width // 2, foot[1] - height))


def delivery_photo(art, items):
    """Level 1: the parcel on the wet step, and the lit theatre far behind."""
    photo = Image.open(art / "mo-dau-2.png").convert("RGBA")
    theatre = Image.open(art / "thanh-pho-tham-tu-03.png").convert("RGB").crop((1180, 10, 1540, 390))
    theatre = theatre.resize((300, 317), Image.LANCZOS).convert("RGBA")
    round_mask = Image.new("L", theatre.size, 0)
    ImageDraw.Draw(round_mask).ellipse((18, 18, theatre.width - 18, theatre.height - 18), fill=255)
    theatre.putalpha(round_mask.filter(ImageFilter.GaussianBlur(16)))
    photo.alpha_composite(theatre, (photo.width - 330, 0))
    shadow = Image.new("RGBA", photo.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse((700, 710, 980, 750), fill=(30, 10, 40, 120))
    photo.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(12)))
    put(photo, items["parcel"], 150, (836, 740))
    scene(photo, "photo")


def camera_shots(art, items, backpack):
    """Level 10: the doorstep camera at 8:12, one blurred clue for each culprit."""
    clues = {"nam": (backpack, 300), "hoa": (items["umbrella"], 380), "tu": (items["torch"], 160)}
    step = Image.open(art / "mo-dau-2.png").convert("RGBA")
    for who, (sprite, height) in clues.items():
        shot = ImageEnhance.Color(step.convert("RGB")).enhance(0.35)
        shot = ImageChops.multiply(shot, Image.new("RGB", shot.size, (175, 215, 190))).convert("RGBA")
        if who == "tu":
            beam = Image.new("RGBA", shot.size, (0, 0, 0, 0))
            ImageDraw.Draw(beam).polygon([(960, 640), (560, 520), (480, 860)], fill=(255, 240, 170, 165))
            shot.alpha_composite(beam.filter(ImageFilter.GaussianBlur(18)))
        put(shot, sprite, height, (990 if who == "tu" else 850, 770))
        # A night camera: cropped to the step, soft and grainy.
        grey = shot.convert("RGB").crop((420, 270, 1256, 850))
        grey = grey.resize((418, 290), Image.BILINEAR).resize((836, 580), Image.BILINEAR)
        grain = Image.effect_noise(grey.size, 24).convert("RGB")
        save(Image.blend(grey, grain, 0.12), f"cam-{who}", 74)


# The outline of the backpack on the floor of the shop picture.
BAG = [(389, 562), (437, 547), (432, 537), (482, 535), (512, 548), (560, 560), (567, 590), (580, 647),
       (582, 704), (572, 720), (467, 740), (437, 740), (372, 712), (354, 662), (360, 592)]


def yellow_bag_shop(art):
    """The shop picture has a teal backpack and Nam's is yellow: turn the hue of that one bag."""
    shop = Image.open(art / "canh-tiem-giao-hang.png").convert("RGB")
    mask = Image.new("L", shop.size, 0)
    ImageDraw.Draw(mask).polygon(BAG, fill=255)
    hsv = np.asarray(shop.convert("HSV")).astype(int)
    hue, sat, val = hsv[..., 0].copy(), hsv[..., 1].copy(), hsv[..., 2].copy()
    body = (hue > 90) & (hue < 160) & (sat > 30) & (val > 50)
    trim_ = ((hue > 215) | (hue < 6)) & (sat > 90) & (val > 70)
    hsv[..., 0] = np.where(body, 30, np.where(trim_, 20, hue))
    hsv[..., 1] = np.where(body, np.clip(sat + 55, 0, 235), sat)
    hsv[..., 2] = np.where(body, np.clip(val * 1.45, 0, 250), val)
    turned = Image.fromarray(hsv.astype(np.uint8), "HSV").convert("RGB")
    shop.paste(turned, mask=mask.filter(ImageFilter.GaussianBlur(0.7)))
    bag = shop.convert("RGBA")
    bag.putalpha(mask.filter(ImageFilter.GaussianBlur(0.7)))
    return shop, trim(bag)


def main(art):
    OUT.mkdir(parents=True, exist_ok=True)
    shop, backpack = yellow_bag_shop(art)
    for name, source in SCENES.items():
        scene(shop if name == "shop" else Image.open(art / f"{source}.png"), name)
    island = Image.open(art / "thanh-pho-tham-tu-03.png")
    cut = cut_island(island)
    save(cut, "island", 84)
    save(fit(cut, 540), "island-s", 80)
    # Level 13 sits at the noodle stall that is already on the island.
    stall = island.convert("RGB").crop((640, 300, 1056, 534))
    scene(stall.resize((1672, 940), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3, 80)), "noodles")

    for who, (source, names) in SHEETS.items():
        for pose, figure in zip(names, thirds(key_green(Image.open(art / f"{source}.png")))):
            save(fit(figure, 720), f"{who}-{pose}", 86)

    sheet = key_green(Image.open(art / "do-vat.png"))
    w, h = sheet.width // 4, sheet.height // 2
    items = {}
    for i, name in enumerate(ITEMS):
        cell = sheet.crop((i % 4 * w, i // 4 * h, (i % 4 + 1) * w, (i // 4 + 1) * h))
        items[name] = trim(cell)
        save(fit(items[name], 320), f"item-{name}", 86)
    save(backpack, "item-backpack", 88)

    delivery_photo(art, items)
    camera_shots(art, items, backpack)
    total = sum(f.stat().st_size for f in OUT.glob("*.webp"))
    print(f"{len(list(OUT.glob('*.webp')))} files, {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
