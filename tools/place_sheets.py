"""Fight backgrounds, the Merchant and the shard gem come as single painted pictures.

    python tools/place_sheets.py fight 1 picture.png     # the place behind the fights of World 1
    python tools/place_sheets.py merchant picture.png    # his portrait in the shop
    python tools/place_sheets.py shard picture.png out.png   # takes the green away, then: node tools/gem_sheet.cjs out.png

Needs pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

STYLES = Path(__file__).resolve().parent.parent / 'styles'


def without_green(file):
    """Green is the only color of the ground, so what has more green than red and blue fades out."""
    rgb = np.asarray(Image.open(file).convert('RGB')).astype(np.float32)
    other = np.maximum(rgb[..., 0], rgb[..., 2])
    more = np.clip((rgb[..., 1] - other) / np.maximum(255 - other, 1), 0, 1)
    more[more < .25] = 0   # the rainbow rim has a little mint green of its own
    alpha = 1 - more
    edge = (more > 0) & (alpha > .02)
    rgb[edge] = (rgb[edge] - np.array([0, 255, 0]) * more[edge][:, None]) / alpha[edge][:, None]
    cut = Image.fromarray(np.dstack([rgb.clip(0, 255), alpha * 255]).astype(np.uint8))
    cut = cut.crop(cut.getchannel('A').point(lambda a: 255 * (a > 100)).getbbox())
    side = round(max(cut.size) * 1.03)
    square = Image.new('RGBA', (side, side))
    square.paste(cut, ((side - cut.width) // 2, (side - cut.height) // 2))
    return square


def main():
    match sys.argv[1:]:
        case ['fight', world, file]:
            Image.open(file).convert('RGB').save(STYLES / 'caves' / f'fight-{int(world)}.webp', quality=88, method=6)
        case ['merchant', file]:
            Image.open(file).convert('RGB').resize((512, 512), Image.LANCZOS).save(STYLES / 'merchant.webp', quality=90, method=6)
        case ['shard', file, out]:
            without_green(file).save(out)
        case _:
            sys.exit(__doc__)


if __name__ == '__main__':
    main()
