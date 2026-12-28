"""Stand-in pictures for the Card Binder: leather, page and the back of a card.

    python tools/paint_binder.py

The back shows the painted logo. Needs pillow and numpy.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'styles/binder'
rng = np.random.default_rng(7)


def noise(size, cells):
    """Soft random hills that repeat at the edges."""
    grid = Image.fromarray((rng.random((cells, cells)) * 255).astype(np.uint8))
    wide = Image.new('L', (cells * 3, cells * 3))
    for x in range(3):
        for y in range(3):
            wide.paste(grid, (x * cells, y * cells))
    wide = wide.resize((size * 3, size * 3), Image.BICUBIC)
    return np.asarray(wide.crop((size, size, size * 2, size * 2)), np.float32) / 255


def pebbles(size, cells):
    """Distance to the nearest of many points: the grain of leather."""
    step = size / cells
    points = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1) + rng.random((cells, cells, 2)) * .85) * step
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    near = np.full((size, size), 1e9, np.float32)
    second = near.copy()
    column, row = (x // step).astype(int), (y // step).astype(int)
    for dy in range(-1, 2):
        for dx in range(-1, 2):
            spot = points[(row + dy) % cells, (column + dx) % cells]
            gap_x = (x - spot[..., 0] + size / 2) % size - size / 2
            gap_y = (y - spot[..., 1] + size / 2) % size - size / 2
            far = np.hypot(gap_x, gap_y)
            second = np.minimum(second, np.maximum(near, far))
            near = np.minimum(near, far)
    return np.clip((second - near) / step * 2.4, 0, 1)


def lit(height, dark, light, strength):
    """Light from the upper left on a bumpy surface."""
    slope = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) + (np.roll(height, -1, 1) - np.roll(height, 1, 1))
    shade = np.clip(.45 + slope * strength, 0, 1)[..., None]
    paint = np.array(dark) * (1 - shade) + np.array(light) * shade
    return Image.fromarray(np.clip(paint, 0, 255).astype(np.uint8))


def leather():
    height = pebbles(512, 40) * .5 + noise(512, 6) * 2.2 + noise(512, 60) * .25
    return lit(height, (34, 10, 14), (142, 58, 44), .85)


def page():
    height = noise(512, 9) * 1.4 + noise(512, 130) * .5 + pebbles(512, 90) * .12
    return lit(height, (30, 25, 42), (82, 70, 96), .55)


def card_back():
    width, height = 300, 420
    y, x = np.mgrid[0:height, 0:width]
    glow = np.clip(1 - np.hypot((x - width / 2) / 190, (y - height / 2) / 250), 0, 1)[..., None]
    weave = ((x + y) % 24 < 2) | ((x - y) % 24 < 2)
    paint = np.array((22, 12, 44)) + glow * np.array((78, 38, 128)) + weave[..., None] * np.array((34, 24, 40))
    back = Image.fromarray(np.clip(paint, 0, 255).astype(np.uint8)).convert('RGBA')
    draw = ImageDraw.Draw(back)
    gold = [(94, 58, 18), (214, 160, 74), (255, 226, 150), (176, 118, 44), (74, 44, 14)]
    for i, tone in enumerate(gold):
        draw.rounded_rectangle((8 + i, 8 + i, width - 9 - i, height - 9 - i), 16, outline=tone)
        draw.rounded_rectangle((22 + i // 2, 22 + i // 2, width - 23 - i // 2, height - 23 - i // 2), 10, outline=tone)
    for corner_x in (24, width - 25):
        for corner_y in (24, height - 25):
            for r, tone in ((13, gold[0]), (11, gold[1]), (7, (70, 26, 120)), (4, (190, 120, 255))):
                draw.polygon([(corner_x, corner_y - r), (corner_x + r, corner_y), (corner_x, corner_y + r), (corner_x - r, corner_y)], fill=tone)
    logo = Image.open(ROOT / 'icons/logo.png').convert('RGBA').resize((226, 226), Image.LANCZOS)
    # The logo has a dark tile behind it, which fades into the card.
    fade = Image.new('L', logo.size)
    ImageDraw.Draw(fade).regular_polygon((113, 108, 102), 8, rotation=22.5, fill=255)
    logo.putalpha(fade.filter(ImageFilter.GaussianBlur(5)))
    back.alpha_composite(logo, (37, 97))
    return back.convert('RGB')


OUT.mkdir(exist_ok=True)
for name, picture in (('leather', leather()), ('page', page()), ('back', card_back())):
    picture.save(OUT / f'{name}.webp', quality=82)
