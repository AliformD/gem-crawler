"""Makes the map pictures of World 6 and World 7 out of the original caves.

    pip install opencv-python-headless numpy
    python tools/paint_cave_maps.py

Every map picture shares one look: a dark cave framed by big crystals. World 6 is
the Arcanist's cave turned to amber and jungle green, with evening light and a longneck behind the arch.
World 7 is the Templar's cathedral turned to violet, with candlelight inside.
"""
from pathlib import Path

import cv2
import numpy as np

CAVES = Path(__file__).resolve().parent.parent / 'styles' / 'caves'


def load(name):
    """The cave, mirrored so that it doesn't read as the same place."""
    image = cv2.imread(str(CAVES / f'{name}.webp')).astype(np.float32) / 255
    return cv2.flip(image, 1)


def save(name, image):
    pixels = (np.clip(image, 0, 1) * 255).round().astype(np.uint8)
    cv2.imwrite(str(CAVES / f'{name}.webp'), pixels, [cv2.IMWRITE_WEBP_QUALITY, 86])


def grid(image):
    tall, wide = image.shape[:2]
    y, x = np.mgrid[0:tall, 0:wide].astype(np.float32)
    return x, y


def tinted(image, stops):
    """Swaps the colors but keeps the light. Stops are (brightness, (red, green, blue))."""
    light = image.max(2) * .45 + image.mean(2) * .55
    at = [stop[0] for stop in stops]
    return np.stack([np.interp(light, at, [stop[1][k] for stop in stops]) for k in (2, 1, 0)], 2)


def mix(under, over, share):
    return under * (1 - share[..., None]) + over * share[..., None]


def longneck(shape, at, size):
    """A long-necked dinosaur in the mist, as a soft dark shadow."""
    outline = np.array([
        (-100, -4), (-72, -20), (-48, -38), (-18, -46), (8, -42), (24, -54), (38, -84), (50, -112), (60, -122), (74, -122),
        (86, -114), (84, -109), (68, -108), (58, -98), (50, -70), (42, -40), (34, -22), (32, 30), (20, 30), (18, -6), (10, -4),
        (8, 28), (-2, 28), (-6, -4), (-24, -4), (-26, 30), (-38, 30), (-38, 0), (-46, -4), (-50, 26), (-60, 26), (-58, -14), (-78, -6)], float)
    # Rounds off the corners.
    for _ in range(3):
        after = np.roll(outline, -1, 0)
        outline = np.stack([outline * .75 + after * .25, outline * .25 + after * .75], 1).reshape(-1, 2)
    mask = np.zeros(shape, np.float32)
    cv2.fillPoly(mask, [((outline * size + at) * 16).round().astype(np.int32)], 1, cv2.LINE_AA, 4)
    return cv2.GaussianBlur(mask, (0, 0), 1.3)


def thunder_valley():
    image = load('arcanist')
    x, y = grid(image)
    wide = image.shape[1]
    amber = tinted(image, [(0, (0, 0, 0)), (.12, (.13, .06, .03)), (.4, (.66, .27, .05)), (.62, (.95, .55, .13)), (1, (1, .95, .7))])
    jungle = tinted(image, [(0, (0, 0, 0)), (.12, (.05, .11, .1)), (.3, (.12, .3, .23)), (.6, (.45, .78, .45)), (1, (.95, 1, .8))])
    # Amber in the crystals at the sides, green in the valley between them.
    side = np.clip((np.abs(x / wide - .5) - .26) / .1, 0, 1)
    valley = mix(jungle, amber, side)
    # A stormy evening sky behind the arch, brightest near the ground.
    arch = np.clip(1.06 - np.hypot((x - 540) / 112, np.minimum(y - 378, 0) / 112), 0, .1) * 10 * np.clip((500 - y) / 70, 0, 1)
    arch = cv2.GaussianBlur(arch, (0, 0), 2)
    low = np.clip((y - 265) / 190, 0, 1)
    sky = tinted(image * (.75 + .75 * low)[..., None], [(0, (.05, .03, .04)), (.18, (.3, .12, .07)), (.32, (.72, .33, .11)), (.5, (1, .66, .28)), (1, (1, .95, .7))])
    valley = mix(valley, sky, arch)
    beast = longneck(image.shape[:2], (520, 462), .92) * arch
    valley = mix(valley, valley * .12 + np.array([.03, .03, .05]), beast * .93)
    return valley


def moonlit_manor():
    image = load('templar')
    x, y = grid(image)
    night = tinted(image, [(0, (0, 0, 0)), (.12, (.07, .06, .15)), (.4, (.32, .2, .62)), (.68, (.68, .52, .95)), (1, (.98, .94, 1))])
    candle = tinted(image, [(0, (0, 0, 0)), (.12, (.13, .06, .04)), (.35, (.75, .33, .08)), (.6, (1, .72, .26)), (1, (1, .97, .75))])
    # Candlelight inside the manor.
    windows = np.exp(-((x - 1235) / 60) ** 4 - ((y - 318) / 66) ** 4) + np.exp(-((x - 1210) / 95) ** 4 - ((y - 580) / 115) ** 4)
    return mix(night, candle, np.clip(windows, 0, 1))


if __name__ == '__main__':
    save('world-6', thunder_valley())
    save('world-7', moonlit_manor())
