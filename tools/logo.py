"""The logo: the dragon breaking out of a purple gem. Makes every icon size and the cover from the painted art.

    python tools/logo.py treasure.png CinzelDecorative-Black.ttf

treasure.png is the painted sheet with the gems, the dragon comes from styles/enemies.webp.
The font is Cinzel Decorative from Google Fonts, the one the title uses.
Needs pillow, numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from village_sheets import without_background

ROOT = Path(__file__).resolve().parent.parent
ICONS = ROOT / 'icons'
N = 1024
GEM = (1040, 280, 1264, 490)      # the big purple gem on its sheet
DRAGON = (944, 934, 1254, 1254)   # the dragon on styles/enemies.webp


def cut_out(sheet, box, grow):
    """One thing without its background, without loose specks, and larger."""
    paint = without_background(sheet.crop(box))
    count, spots, stats, _ = cv2.connectedComponentsWithStats((paint[..., 3] > 90).astype(np.uint8))
    whole = (spots == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
    paint[..., 3] = paint[..., 3] * cv2.dilate(whole, np.ones((3, 3), np.uint8))
    # Pillow weighs colors by their alpha here, so no dark rim appears.
    thing = Image.fromarray(paint)
    thing = thing.resize((thing.width * grow, thing.height * grow), Image.LANCZOS)
    return thing.crop(thing.getchannel('A').point(lambda a: a > 8 and 255).getbbox())


def fade_shoulder(dragon):
    """The painting ends in a straight line at the right shoulder. It fades out instead."""
    paint = np.asarray(dragon).copy()
    high, wide = paint.shape[:2]
    across = np.clip((wide - np.arange(wide)) / (wide * .14), 0, 1)
    down = np.clip((np.arange(high) / high - .6) / .12, 0, 1)[:, None]
    paint[..., 3] = paint[..., 3] * (1 - down * (1 - across))
    return Image.fromarray(paint)


def put(picture, thing, width, middle, top, glow):
    """Places a thing, with a soft light or shadow behind it."""
    color, blur, strength = glow
    thing = thing.resize((round(width), round(width * thing.height / thing.width)), Image.LANCZOS)
    layer = Image.new('RGBA', picture.size)
    layer.paste(thing, (round(middle - width / 2), round(top)))
    small = layer.getchannel('A').resize((picture.width // 4, picture.height // 4))
    soft = small.filter(ImageFilter.GaussianBlur(blur)).resize(picture.size, Image.BICUBIC)
    halo = Image.new('RGBA', picture.size, color)
    halo.putalpha(soft.point(lambda a: min(255, int(a * strength))))
    picture.alpha_composite(halo)
    picture.alpha_composite(layer)


def emblem(picture, gem, dragon, middle, top, size):
    put(picture, gem, size * .96, middle, top + size * .03, ('#b45cff', 10, .8))
    put(picture, dragon, size * .84, middle, top + size * .19, ('#08030f', 7, 1.2))


def square(gem, dragon, size=N):
    """The icon as a full square. Phones that cut their own shape get a smaller emblem."""
    shade = Image.radial_gradient('L').resize((N, N))
    picture = Image.composite(Image.new('RGB', (N, N), '#0a0618'), Image.new('RGB', (N, N), '#3a1670'), shade).convert('RGBA')
    emblem(picture, gem, dragon, N / 2, (N - size) / 2, size)
    return picture


def rounded(picture):
    corners = Image.new('L', picture.size)
    ImageDraw.Draw(corners).rounded_rectangle((0, 0, N - 1, N - 1), 200, fill=255)
    picture.putalpha(corners)
    return picture


def cover(gem, dragon, font):
    """16:9 for a game launcher. The face sits in the middle, so a wide strip cut from it still works."""
    wide, high = 1600, 900
    cave = Image.open(ROOT / 'styles/caves/arcanist.webp').convert('RGB')
    scale = max(wide / cave.width, high / cave.height)
    cave = cave.resize((round(cave.width * scale), round(cave.height * scale)), Image.LANCZOS).crop((0, 0, wide, high))
    # The painting keeps its crystals on the left. Mirrored, they frame both sides.
    half = cave.crop((0, 0, wide // 2, high))
    cave.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (wide // 2, 0))
    picture = cave.convert('RGBA')
    emblem(picture, gem, dragon, wide / 2, 20, 690)
    letters = ImageFont.truetype(font, 128)
    words = Image.new('L', (wide, high))
    ImageDraw.Draw(words).text((wide / 2, 788), 'Gem Crawler', 255, letters, anchor='mm')
    top, _, bottom = 715, 0, 860
    shine = np.linspace(0, 1, bottom - top)[:, None, None]
    gold = np.zeros((high, wide, 3), np.float32)
    gold[top:bottom] = np.array([255, 243, 205]) * (1 - shine) + np.array([214, 138, 44]) * shine
    text = Image.fromarray(gold.astype(np.uint8)).convert('RGBA')
    text.putalpha(words)
    dark = Image.new('RGBA', (wide, high), '#0a0414')
    dark.putalpha(words.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5)).point(lambda a: min(255, a * 2)))
    picture.alpha_composite(dark)
    picture.alpha_composite(text)
    return picture.convert('RGB')


def main(sheet, font):
    gem = cut_out(Image.open(sheet).convert('RGB'), GEM, 5)
    dragon = fade_shoulder(cut_out(Image.open(ROOT / 'styles/enemies.webp').convert('RGB'), DRAGON, 4))
    ICONS.mkdir(exist_ok=True)
    full = rounded(square(gem, dragon))

    def sized(picture, size):
        return picture.resize((size, size), Image.LANCZOS)

    full.save(ICONS / 'logo.png')
    for size in (512, 192):
        sized(full, size).save(ICONS / f'icon-{size}.png')
    sized(square(gem, dragon, N * .74), 512).convert('RGB').save(ICONS / 'icon-maskable-512.png')
    sized(square(gem, dragon), 180).convert('RGB').save(ICONS / 'apple-touch-icon.png')
    sizes = (16, 24, 32, 48, 64, 128, 256)
    faces = [sized(full, size) for size in sizes]
    faces[-1].save(ROOT / 'favicon.ico', sizes=[(size, size) for size in sizes], append_images=faces[:-1])
    cover(gem, dragon, font).save(ICONS / 'cover.jpg', quality=90)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
