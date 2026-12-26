"""Paints the valley of World 6 into styles/caves/world-6.webp.

    python tools/paint_valley.py
"""
import tempfile
from pathlib import Path

import cv2

import paint_kit as kit
from paint_kit import TAU, Model, bpy, lamp, look, math, mist, night_sky, np, paint, place, rand, reseed, studio

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'caves' / 'world-6.webp'
WIDE, TALL = 1672, 941


def frond(points, faces, tints, root, turn, long, lift, droop, shade):
    """One fern leaf: a bent stem with narrow leaflets on both sides."""
    out = np.array([math.cos(turn), math.sin(turn), 0])
    side = np.array([-out[1], out[0], 0])
    steps = 20
    spine = [np.array(root) + out * long * t * (1 - .12 * t) + (0, 0, long * (lift * t - droop * t * t)) for t in np.linspace(0, 1, steps)]
    for i in range(1, steps - 1):
        t = i / steps
        way = (spine[i + 1] - spine[i - 1]) / np.linalg.norm(spine[i + 1] - spine[i - 1])
        wide = long * .24 * math.sin(math.pi * (.12 + .86 * t)) ** .8
        for s in (-1, 1):
            tip = spine[i] + side * s * wide + way * wide * .45 - np.array([0, 0, wide * .28])
            base = len(points)
            points += [spine[i] - way * long * .012, spine[i] + way * long * .028, tip]
            faces.append((base, base + 1, base + 2))
            tints.append(np.clip(shade + rand(-.12, .2) + .25 * t, 0, 1))


def fern(m, x, y, z, long, count=11, trunk=0.0, mat='leaf'):
    points, faces, tints = [], [], []
    if trunk:
        lean = rand(-.12, .12) * trunk
        m.tube('bark', [(x, y, z - 1), (x + lean * .4, y, z + trunk * .5), (x + lean, y, z + trunk)], [trunk * .07, trunk * .05, trunk * .055], 9, jitter=.18)
        x, z = x + lean, z + trunk
    for k in range(count):
        frond(points, faces, tints, (x, y, z), TAU * k / count + rand(-.2, .2), long * rand(.8, 1.15), rand(.5, .95), rand(.7, 1.0), rand(.1, .5))
    m.add(mat, points, faces, tint=tints)


def land(x, y):
    """A river valley between two rising sides."""
    bend = 5 * np.sin(y * .035) - y * .02
    off = np.abs(x - bend)
    bank = np.clip((off - 5 - y * .03) / 34, 0, 1)
    return bank ** 1.25 * 30 + .9 * np.sin(x * .32 + y * .11) * bank + .8 * np.sin(y * .23 - x * .17) * bank - .5


def main():
    studio()
    reseed(66)
    scene = bpy.context.scene
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = .42
    for item in scene.objects:
        if item.name == 'sun':
            item.data.energy, item.data.color = 1.5, kit.rgb('#9fb4ff')[:3]

    # Ground and river
    across, deep = 220, 190
    x, y = np.meshgrid(np.linspace(-95, 95, across), np.linspace(-26, 210, deep))
    z = land(x, y)
    road = np.clip(1 - np.abs(z + .2) / 1.6, 0, 1) * .8
    kit.bare_ground(np.stack([x, y, z], -1).reshape(-1, 3), across, road.ravel().astype(np.float32), False)
    m = Model()
    m.add('water', [(-60, -26, 0), (60, -26, 0), (60, 210, 0), (-60, 210, 0)], [(0, 1, 2, 3)], tint=.4)

    # The fire mountain, with lava running down
    peak = np.array((16, 200, 0))
    rings, sides, points = 15, 56, []
    for i in range(rings):
        t = i / (rings - 1)
        for k in range(sides):
            r = (9 + 62 * (1 - t) ** 1.7) * (1 + .1 * math.sin(k * 1.7 + i * .6) * (1 - t) + rand(-.035, .035))
            points.append(peak + (math.cos(TAU * k / sides) * r, math.sin(TAU * k / sides) * r, 66 * t + rand(-.8, .8)))
    m.add('darkstone', points, [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(rings - 1) for k in range(sides)])
    m.tube('fire', [peak + (0, 0, 63), peak + (0, 0, 65.6)], [8.2, 8.2], 30)
    for start, wander in ((-1.75, .18), (-1.25, -.2), (-2.3, .1)):
        path = []
        for i in range(11):
            t = 1 - i / 10 * (.75 if start != -1.75 else .9)
            r = 9.3 + 62 * (1 - t) ** 1.7
            a = start + wander * math.sin(i * .9)
            path.append(peak + (math.cos(a) * r, math.sin(a) * r, 66 * t + .3))
        m.tube('fire', path, [.85 - .05 * i for i in range(11)], 6, jitter=.3)

    # A giant's bones, half buried on the right bank
    for k in range(7):
        y0, tall = 15 + k * 3.6, 12.5 - abs(k - 2.5) * 1.3
        for s in (-1, 1):
            x0 = 22 + k * .7
            low = float(land(np.array(x0 + s * 5.4), np.array(y0)))
            high = float(land(np.array(x0), np.array(y0))) + tall
            arch = np.linspace(-.12, 1, 12)
            m.tube('bone', [(x0 + s * 5.6 * math.cos(max(0, t) * 1.45) ** .7, y0 + t, low + (high - low) * math.sin(t * 1.5)) for t in arch], [.6 - .42 * max(0, t) ** 2 for t in arch], 10, jitter=.04)

    # Tree ferns, thick on the banks and huge near the eye
    for _ in range(150):
        px, py = rand(-80, 80), rand(22, 165)
        h = float(land(np.array(px), np.array(py)))
        if h < 1.2 or 12 < px < 36 and py < 44:
            continue
        size = rand(4, 7.5)
        fern(m, px, py, h, size, 9, rand(4, 13), 'pine' if rand() < .45 else 'leaf')
    for px, py, size, trunk in ((-27, 5, 12, 17), (-19, 15, 9, 9), (-33, 18, 12, 21), (36, 4, 12, 16), (30, -2, 8, 3), (43, 16, 12, 20)):
        fern(m, px, py, float(land(np.array(px), np.array(py))), size, 13, trunk)
    for _ in range(330):   # undergrowth
        s = 1 if rand() < .5 else -1
        px, py = s * rand(7, 52), rand(-14, 62)
        fern(m, px, py, float(land(np.array(px), np.array(py))), rand(2.2, 5.2), 9, 0, 'leaf' if rand() < .6 else 'grass')
    for _ in range(40):
        px, py = rand(-34, 34), rand(-14, 40)
        h = float(land(np.array(px), np.array(py)))
        if h > .1:
            m.rock('rock', (rand(.8, 2.4), rand(.8, 2), rand(.6, 1.6)), place(px, py, h, rand(0, 6)))
    m.build(.04, ('water', 'bone'))
    # Small lights in the ferns, as in the other caves
    lamp(16, 175, 84, '#ff5a1c', 260000, 8)
    lamp(-15, 2, 7, '#ff9a3c', 450, 1)
    lamp(26, 12, 7, '#ffb04a', 2600, 1)
    lamp(-24, 30, 16, '#58ff9a', 9000, 1)
    lamp(6, 60, 9, '#ff7a30', 5200, 2)
    for y0, thick in ((60, .55), (105, .8), (150, .95)):
        mist(y0, -2, 24 + y0 * .12, 120, '#40507e', .55, thick)
    rough = Path(tempfile.gettempdir()) / 'valley.png'
    look(rough, (0, -24, 11), (3, 60, 13), 27, (WIDE, TALL), 24)
    night_sky(rough)
    image = cv2.imread(str(rough), cv2.IMREAD_UNCHANGED).astype(np.float32)
    image[..., :3] *= .86
    # Red light on the clouds above the mountain
    down, right = np.mgrid[0:TALL, 0:WIDE].astype(np.float32)
    glow = np.exp(-(((right - WIDE * .555) / 210) ** 2 + ((down - TALL * .13) / 130) ** 2))
    image[..., :3] += glow[..., None] * np.array([12, 50, 125], np.float32)
    cv2.imwrite(str(rough), image.clip(0, 255).astype(np.uint8))
    paint(rough, OUT, brush=3, ink=.5, quality=82)


if __name__ == '__main__':
    main()
