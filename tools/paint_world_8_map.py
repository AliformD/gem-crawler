"""Makes the map picture of World 8, styles/caves/world-8.webp.

    pip install opencv-python-headless numpy
    python tools/paint_world_8_map.py

It is the Wildcard's cave, mirrored and cooled from fire to starlight. The spiral
in the sky becomes a black hole, and stars shine where the cave is dark.
"""
from pathlib import Path

import cv2
import numpy as np

CAVES = Path(__file__).resolve().parent.parent / 'styles' / 'caves'
HOLE = (385, 150)   # the middle of the spiral, after mirroring


def cooled(image):
    """Red turns violet, orange turns blue and yellow turns cyan. Cold colors stay."""
    hue, light, full = cv2.split(cv2.cvtColor(image, cv2.COLOR_BGR2HLS))
    warm = np.where(hue > 300, hue - 360, hue)
    share = np.clip((75 - warm) / 20, 0, 1) * np.clip((warm + 60) / 20, 0, 1)
    turned = np.clip(284 - 2.3 * warm, 172, 305)
    cold = cv2.cvtColor(cv2.merge([turned, light, np.clip(full * .92, 0, 1)]), cv2.COLOR_HLS2BGR)
    return image * (1 - share[..., None]) + cold * share[..., None]


def stars(image, luck):
    tall, wide = image.shape[:2]
    y = np.mgrid[0:tall, 0:wide][0]
    # Only on calm, dark parts of the upper half.
    grey = cv2.GaussianBlur(image.mean(2), (0, 0), 5)
    rough = cv2.GaussianBlur(np.abs(image.mean(2) - grey), (0, 0), 6)
    sky = np.clip((.17 - grey) / .06, 0, 1) * np.clip((.022 - rough) / .01, 0, 1) * np.clip((tall * .62 - y) / (tall * .2), 0, 1)
    layer = np.zeros_like(image)
    for _ in range(1500):
        x, down = luck.uniform(0, wide), luck.uniform(0, tall * .62)
        bright = luck.uniform(.12, 1) ** 2.2 * sky[int(down), int(x)]
        if bright < .02:
            continue
        color = np.array([1, .9, .8]) if luck.uniform() < .7 else np.array([1, .7, .95])
        spot = (int(x * 16), int(down * 16))
        cv2.circle(layer, spot, int(16 * (.5 + bright * 1.1)), (color * min(1, bright * 1.6)).tolist(), -1, cv2.LINE_AA, 4)
        if bright > .86:
            for a, b in ((1, 0), (0, 1)):
                cv2.line(layer, (int(x - a * 7), int(down - b * 7)), (int(x + a * 7), int(down + b * 7)), (color * .45).tolist(), 1, cv2.LINE_AA)
    return image + layer + cv2.GaussianBlur(layer, (0, 0), 4) * 1.1


def black_hole(image):
    tall, wide = image.shape[:2]
    y, x = np.mgrid[0:tall, 0:wide].astype(np.float32)
    lean = -.22
    a, b = x - HOLE[0], y - HOLE[1]
    along, over = a * np.cos(lean) + b * np.sin(lean), -a * np.sin(lean) + b * np.cos(lean)
    far = np.hypot(along, over)
    size = 40
    violet, cyan, white = np.array([1, .3, .62]), np.array([1, .82, .35]), np.array([1, .97, .9])
    # Light bends into a ring around the hole, and a flat disc of dust crosses in front.
    glow = np.exp(-(np.maximum(far - size, 0) / 60)) * .5
    ring = np.exp(-((far - size * 1.12) / 4.5) ** 2) + .35 * np.exp(-((far - size * 1.35) / 9) ** 2)
    image = image + glow[..., None] * violet * .8
    image = image * (1 / (1 + np.exp(-(far - size) / 1.6)))[..., None]
    image = image + ring[..., None] * (cyan * .7 + white * .35)
    flat = np.hypot(along, over * 6.5)
    grain = .72 + .28 * np.sin(flat * .42 + 3 * np.sin(np.arctan2(over * 6.5, along) * 2))
    disc = np.exp(-((flat - size * 2.0) / (size * .62)) ** 2) * grain * np.clip((over + 9) / 9, 0, 1)
    side = np.clip(.75 - along / (size * 5), .35, 1.2)
    heat = np.clip(1.6 - flat / (size * 2.1), 0, 1)[..., None]
    return image + (disc * side)[..., None] * (white * heat + cyan * (1 - heat) * .8 + violet * .25)


def main():
    image = cv2.imread(str(CAVES / 'wildcard.webp')).astype(np.float32) / 255
    image = cooled(cv2.flip(image, 1))
    image = black_hole(stars(image, np.random.default_rng(8)))
    cv2.imwrite(str(CAVES / 'world-8.webp'), (np.clip(image, 0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])


if __name__ == '__main__':
    main()
