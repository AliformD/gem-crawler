"""Paints the vines, roots, mushrooms and flowers that World 4 puts on the board.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_forest.py                   # all four
    python tools/paint_forest.py forest-mushroom   # only this one
"""
import sys
from pathlib import Path

from forest_parts import *

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
GREENS = ['#2f5a1c', '#4f7a22', '#7d9a2c', '#1f4426']


def flower(m, spot, way, r, tones, center='#ffd45a', petals=6):
    way = np.asarray(way, float) / np.linalg.norm(way)
    side = np.cross(way, (.1, .2, 1))
    side /= np.linalg.norm(side)
    up = np.cross(way, side)
    verts, faces, colors = [], [], []
    for ring, (far, lift) in enumerate(((1, .35), (.66, .6))):
        for k in range(petals):
            angle = TAU * (k + ring * .5) / petals
            out = side * math.cos(angle) + up * math.sin(angle)
            across = np.cross(way, out)
            base = len(verts)
            tone = color(tones[ring % len(tones)]) * rand(.8, 1.2)
            for t, w in ((.05, .06), (.35, .3), (.7, .36), (.95, .2), (1.02, .02)):
                mid = np.asarray(spot) + out * r * far * t + way * r * lift * t * t
                verts += [mid - across * r * far * w + way * r * .06, mid, mid + across * r * far * w + way * r * .06]
                colors += [tone * (.55 + .6 * t)] * 3
            for i in range(4):
                faces += [(base + i * 3, base + i * 3 + 1, base + i * 3 + 4, base + i * 3 + 3), (base + i * 3 + 1, base + i * 3 + 2, base + i * 3 + 5, base + i * 3 + 4)]
    put(toned('flower', verts, faces, colors, m['leaf']))
    glow_ball(np.asarray(spot) + way * r * .18, r * .17, center, .5)


def wrap(tones, thorns, leafy):
    """A plant wound around the edge of one square, open in the middle."""
    m = stage(rim='#a6ff5a')
    for turn, wide in ((0, .24), (1.7, .2), (3.4, .16)):
        path = [(math.cos(turn + k * .52) * (1.62 + .22 * math.sin(k * 2.1 + turn)), -.3 * math.sin(k * 1.3 + turn), math.sin(turn + k * .52) * (1.62 + .22 * math.cos(k * 1.9))) for k in range(10)]
        path = [(np.clip(x * 1.12, -1.72, 1.72), y, np.clip(z * 1.12, -1.72, 1.72)) for x, y, z in path]
        line = rope(path, wide, tones, m['bark'], thorns)
        if leafy:
            spots = line[kit.rng.integers(5, len(line) - 2, 5)]
            leaves(spots, [(-x, -1.5, -z) for x, _, z in spots], GREENS, .62, m['leaf'])
    return shoot(middle=(0, 0))


def mushroom():
    m = stage(rim='#c58aff')
    p = space(step=.05)
    stem = Shape(rod(p, (.1, 0, -1.7), (0, 0, .2), .5, .36), p).mottle('#6d5638', '#c9b080', '#f6e8c0', 1.5, .3)
    stem.put(m['skin'])
    cap = Shape(np.maximum(egg(p, (0, 0, -.1), (1.75, 1.5, 1.7)), -.12 - p[..., 2]), p).mottle('#5a0d1c', '#b8242c', '#ee6040', 1, .4)
    cap.put(m['wet'])
    for x, z, r in ((-.75, .55, .3), (.2, .95, .36), (.95, .4, .26), (-.1, .2, .2), (-.4, 1.25, .18)):
        glow_ball((x, -1.42 * math.sqrt(max(.05, 1 - (x / 1.75) ** 2 - ((z + .1) / 1.7) ** 2)), z), (r, .1, r), '#ffe9bd', .25)
    return shoot(middle=(0, 0))


def blossom():
    m = stage(rim='#ff9ad0')
    leaves([(math.cos(k) * .5, .2, math.sin(k) * .5) for k in range(6)], [(math.cos(k), 0, math.sin(k)) for k in range(6)], GREENS, 1.6, m['leaf'])
    flower(m, (0, -.2, 0), (0, -1, .15), 1.55, ('#d8458a', '#ff9cc8'))
    return shoot(middle=(0, 0))


PIECES = {'forest-vine': lambda: wrap(('#16260c', '#6d9030'), 9, True), 'forest-root': lambda: wrap(('#1c110a', '#8a6238'), 0, False),
          'forest-mushroom': mushroom, 'forest-flower': blossom}


def main(names):
    OUT.mkdir(exist_ok=True)
    for name in names or PIECES:
        reseed(4)
        picture = cv2.resize(PIECES[name](), (120, 120), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f'{name}.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, 90])


if __name__ == '__main__':
    main(sys.argv[1:])
