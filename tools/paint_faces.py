"""Paints the workers' portraits into one sheet, styles/village/faces.webp.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_faces.py

Every cell is one layer: a head, a coat, hair, a beard, a hat or a bandage.
The game stacks them, so a few small pictures make thousands of faces. The
order of the cells must match FACE_SHEET in src/village-art.js.
"""
import tempfile
from pathlib import Path

import paint_kit as kit
from paint_kit import TAU, Matrix, Vector, bpy, math, np, paint, place, rand, reseed, rgb, shoot, studio, tone_material, toned
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'village' / 'faces.webp'
SKIN = ['#e0a884', '#c98d62', '#a96a42', '#7c4729', '#54301d', '#e8bfa0']
HAIR = ['#1f1714', '#43281a', '#6d4122', '#b0793a', '#b9b3a8', '#8c3219']
COATS = ['#24406b', '#6b2623', '#34502d', '#4b2d66', '#70501f', '#1f4c55', '#4c382d', '#3b414e']
COLUMNS, CELL = 8, 4.0
TURN = place(0, 0, 0, .3, scale=1.08)


# ── CARVING ───────────────────────────────────────────
def melt(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def carve(a, b, k):
    return -melt(-a, b, k)


def egg(p, middle, size):
    q = (p - np.array(middle)) / np.array(size)
    return (np.sqrt((q ** 2).sum(-1)) - 1) * min(size)


def rod(p, a, b, ra, rb=None):
    a, b = np.array(a), np.array(b)
    t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.sqrt(((p - a - t[..., None] * (b - a)) ** 2).sum(-1)) - (ra + ((rb if rb is not None else ra) - ra) * t)


def grid(low, high, step):
    axes = [np.arange(a, b, step) for a, b in zip(low, high)]
    return np.stack(np.meshgrid(*axes, indexing='ij'), -1)


def mesh_of(field, low, step):
    points, faces, _, _ = marching_cubes(field, 0)
    return points * step + np.array(low), faces[:, ::-1]


def head_mesh():
    low, step = (-1.2, -1.45, -1.9), .021
    p = grid(low, (1.2, 1.35, 1.5), step)
    mirror = p.copy()
    mirror[..., 0] = np.abs(mirror[..., 0])
    d = melt(egg(p, (0, .15, .38), (.83, .98, .95)), egg(p, (0, -.14, -.28), (.66, .7, .92)), .25)
    d = melt(d, egg(p, (0, -.3, -.82), (.52, .5, .4)), .22)
    d = melt(d, egg(p, (0, -.68, -1.06), (.24, .18, .17)), .2)
    d = melt(d, egg(mirror, (.42, -.5, -.2), (.24, .2, .2)), .26)
    d = melt(d, rod(mirror, (0, -.72, .2), (.5, -.62, .24), .12, .1), .13)
    d = carve(d, egg(mirror, (.31, -.96, .02), (.23, .25, .16)), .14)
    d = carve(d, egg(mirror, (.72, -.8, -.64), (.12, .2, .24)), .34)
    d = melt(d, rod(p, (0, -.76, .14), (0, -1.08, -.32), .075, .115), .1)
    d = melt(d, egg(mirror, (.115, -.95, -.37), (.085, .1, .07)), .06)
    d = melt(d, egg(p, (0, -.72, -.68), (.3, .2, .2)), .12)
    d = melt(d, rod(mirror, (0, -.93, -.64), (.2, -.85, -.68), .045, .02), .05)
    d = melt(d, rod(mirror, (0, -.9, -.78), (.17, -.84, -.75), .055, .025), .05)
    d = carve(d, rod(mirror, (0, -.98, -.71), (.25, -.87, -.71), .014, .01), .03)
    # Eyelids wrap the eyeballs, heavy above and light below.
    ball = np.sqrt(((mirror - (.31, -.64, .02)) ** 2).sum(-1))
    lid = np.maximum(ball - .205, -np.maximum(mirror[..., 2] - .085 + (mirror[..., 0] - .31) * .12, -.045 - mirror[..., 2]))
    d = melt(d, lid, .03)
    ear = egg(mirror, (.84, .1, -.06), (.1, .21, .3))
    d = melt(d, carve(ear, egg(mirror, (.95, .03, -.04), (.07, .12, .19)), .05), .06)
    d = melt(d, rod(p, (0, .3, -.8), (0, .38, -2.3), .43, .5), .2)
    d[:, :, 0] = 1
    return mesh_of(d, low, step)


def skin_tones(points, color):
    base = np.array(rgb(color)[:3])
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    near = lambda a, b, c, r: np.exp(-(((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / r ** 2))[:, None]
    tone = np.repeat(base[None], len(points), 0)
    red = base * (1.05, .62, .55)
    for spot in ((.45, -.68, -.3, .26), (0, -1.12, -.34, .17), (.86, 0, 0, .3)):
        tone += (red - tone) * near(*spot) * .6
    tone += (base * (.82, .4, .38) - tone) * np.clip(near(.0, -.95, -.71, .15) + near(.13, -.92, -.71, .12), 0, 1) * .75
    tone += (base * (.42, .32, .38) - tone) * near(.31, -.84, .05, .2) * .75
    tone += (base * (.5, .4, .55) - tone) * np.clip((-1.12 - z) / .3, 0, 1)[:, None] * .7
    # Brows.
    arch = .235 + .07 * np.sin(np.clip((x - .1) / .5, 0, 1) * 2.4)
    brow = np.exp(-((z - arch) / .05) ** 2) * (x > .11) * (x < .56) * (y < -.4)
    return tone + (np.array(rgb('#1c1310')[:3]) - tone) * brow[:, None] * .9


# ── HAIR AND CLOTH ────────────────────────────────────
def locks(paths, color, thick, sides=6):
    """Tapered strands, each a little lighter or darker than the next."""
    base = np.array(rgb(color)[:3])
    points, faces, tones = [], [], []
    for path in paths:
        path = [Vector(p) for p in path]
        shade = rand(.45, 1.7)
        for i, spot in enumerate(path):
            way = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            turn = way.to_track_quat('Y', 'Z').to_matrix()
            t = i / (len(path) - 1)
            r = thick * (math.sin(math.pi * (.18 + .8 * t)) + .06)
            start = len(points)
            for k in range(sides):
                points.append(spot + turn @ Vector((math.cos(TAU * k / sides) * r, 0, math.sin(TAU * k / sides) * r * .6)))
                tones.append(base * shade * (.7 + .6 * math.sin(math.pi * t)) + .012)
            if i:
                faces += [(start - sides + k, start - sides + (k + 1) % sides, start + (k + 1) % sides, start + k) for k in range(sides)]
    return points, faces, tones


def skull(turn, up, grow=1.0):
    """A point on the scalp. Turn 0 faces the camera, up runs from 0 at the brow to 1 at the crown."""
    lift = up * math.pi / 2
    return np.array([math.sin(turn) * math.cos(lift) * .87, .14 - math.cos(turn) * math.cos(lift) * 1.02, .36 + math.sin(lift) * .98]) * grow


def hair_paths(style):
    paths = []
    count = {'long': 230, 'short': 260, 'wild': 420, 'bun': 200}[style]
    for _ in range(count):
        turn = rand(-math.pi, math.pi)
        front = abs(turn) < 1.0
        if style == 'long':
            top = [skull(turn * k + .25 * (1 - k), 1 - .62 * k, 1.05 + rand(0, .06)) for k in (0, .3, .6, .85)]
            side = turn if not front else math.copysign(rand(1.0, 1.35), turn + .12)
            top += [skull(side, .22, 1.08), skull(side, -.05, 1.1) + (0, 0, -.1)]
            fall = skull(side, 0, 1.12)
            top += [(fall[0] * w + rand(-.06, .06), fall[1] * .9 + .05, z) for w, z in ((1.02, -.35), (1.04, -.8), (1.06, -1.25), (.98, -1.6 - rand(0, .25)))]
        elif style == 'short':
            start = rand(0, .9)
            sweep = .35 if front else .12
            stop = (.36 if front else -.06 if abs(turn) < 2 else -.45)
            top = [skull(turn + sweep * k, start + (min(start, stop) - start) * k, 1.03 + .07 * math.sin(k * 3) + rand(0, .03)) for k in (0, .33, .66, 1)]
        elif style == 'wild':
            start = rand(.0 if not front else .34, 1)
            root = skull(turn, start, 1.0)
            way = root / np.linalg.norm(root)
            top = [root + way * k * .42 + np.array([math.sin(k * 7 + turn * 5) * .11, 0, math.cos(k * 6 + turn * 3) * .11 - k * k * .12]) for k in (0, .3, .6, .85, 1.0)]
            if not front:
                low = skull(turn, 0, 1.12)
                paths.append([low + (0, 0, .2), low * (1.08, 1, 1) + (0, 0, -.2), low * (1.12, 1, 1) + (rand(-.1, .1), 0, -.6), low * (1.02, 1, 1) + (rand(-.1, .1), 0, -.95)])
        else:
            top = [skull(turn, up, 1.03 + rand(0, .03)) for up in ((rand(.3, .52) if front else 0 if abs(turn) < 2 else -.4), .6, .8, .97)]
        paths.append(top)
    if style == 'bun':
        for _ in range(90):
            tilt, spin = rand(0, TAU), rand(0, TAU)
            a = np.array([math.cos(spin) * math.cos(tilt), math.sin(spin) * math.cos(tilt), math.sin(tilt)])
            b = np.cross(a, (.3, .5, .8))
            b /= np.linalg.norm(b)
            paths.append([np.array((0, .3, 1.42)) + (a * math.cos(k) + b * math.sin(k)) * .36 for k in (0, .5, 1, 1.5, 2)])
    return paths


def beard_paths():
    paths = []
    for _ in range(520):
        side = rand(-1, 1)
        wide = abs(side)
        top = -.86 + .75 * wide ** 2.2 if wide > .3 or rand() < .7 else -.56
        x = side * (.42 + .38 * wide)
        y = -.9 + .8 * wide ** 2
        if top > -.6 and wide < .3:
            # The moustache.
            paths.append([(side * .2, -1.0, -.54), (side * .8, -.98, -.6), (math.copysign(.3, side) + side * .3, -.86, -.74), (math.copysign(.36, side), -.8, -.95)])
            continue
        length = rand(.35, .6) * (1.2 - .7 * wide)
        paths.append([(x, y, top), (x * 1.03, y - .09, top - length * .4), (x * .95, y - .1, top - length * .8), (x * .8, y - .02, top - length * 1.25)])
    return paths


def coat_mesh(color):
    low, step = (-1.94, -1.4, -2.02), .035
    p = grid(low, (1.95, 1.3, -.6), step)
    p = p - (0, 0, .55)
    mirror = p.copy()
    mirror[..., 0] = np.abs(mirror[..., 0])
    d = melt(rod(mirror, (0, .3, -2.2), (1.4, .3, -2.42), .72, .62), rod(p, (0, .3, -1.7), (0, .3, -2.6), .52, .9), .25)
    ripple = np.sin(np.arctan2(p[..., 0], -p[..., 1] - .2) * 9 + p[..., 2] * 3) * .035
    d = d + ripple
    collar = np.maximum(np.abs(np.sqrt((p[..., 0] / 1.02) ** 2 + (p[..., 1] - .3) ** 2) - .66 - (p[..., 2] + 1.6) * .28) - .06, np.maximum(p[..., 2] + 1.28 + np.clip(-p[..., 1], 0, 1) * .42, -1.95 - p[..., 2]))
    d = np.minimum(d, collar)
    for z in range(1, 3):
        d[:, :, -z] = 1
    d[0], d[-1], d[:, :, 0] = 1, 1, 1
    points, faces = mesh_of(d, low, step)
    points[:, 2] -= .55
    base = np.array(rgb(color)[:3])
    grain = np.sin(points[:, 0] * 31) * np.sin(points[:, 2] * 27 + points[:, 1] * 19)
    tones = base[None] * (1 + .22 * grain[:, None])
    trim = (points[:, 2] > -1.52 - np.clip(-points[:, 1], 0, 1) * .42) & (points[:, 2] > -1.9)
    tones[trim] = np.array(rgb('#8a6a38')[:3])
    points[:, 2] += .55
    return points, faces, tones


def cap_mesh(color):
    low, step = (-1.3, -1.4, 0), .026
    p = grid(low, (1.3, 1.6, 1.95), step)
    d = np.abs(egg(p, (0, .15, .55), (1.0, 1.15, 1.12))) - .05
    d = np.maximum(d, .36 - p[..., 2] + p[..., 1] * .22)
    rim = np.sqrt((np.sqrt((p[..., 0] / .87) ** 2 + (p[..., 1] - .15) ** 2) - 1.12) ** 2 + ((p[..., 2] - .42 - p[..., 1] * .22) / 1.3) ** 2) - .12
    d = melt(d, rim + .014 * np.sin(np.arctan2(p[..., 0], p[..., 1]) * 34), .04)
    points, faces = mesh_of(d, low, step)
    base = np.array(rgb(color)[:3])
    knit = np.sin(np.arctan2(points[:, 0], points[:, 1]) * 34)
    return points, faces, base[None] * (1 + .35 * knit[:, None])


def straw_mesh():
    low, step = (-1.9, -1.9, 0), .032
    p = grid(low, (1.9, 1.9, 1.9), step)
    far = np.sqrt(p[..., 0] ** 2 + (p[..., 1] - .1) ** 2)
    brim = np.abs(p[..., 2] - .72 + far ** 2 * .11) - .045
    brim = np.maximum(brim, far - 1.75 - .03 * np.sin(np.arctan2(p[..., 0], p[..., 1]) * 23))
    crown = np.maximum(egg(p, (0, .1, .72), (.98, 1.05, .95)), .5 - p[..., 2])
    points, faces = mesh_of(melt(brim, crown, .1), low, step)
    far = np.sqrt(points[:, 0] ** 2 + (points[:, 1] - .1) ** 2)
    weave = np.sin(np.where(far > 1.04, far * 34, points[:, 2] * 34)) * np.sin(np.arctan2(points[:, 0], points[:, 1]) * 40)
    tones = np.array(rgb('#94733a')[:3])[None] * (1 + .4 * weave[:, None])
    tones[(far < 1.12) & (points[:, 2] > .66) & (points[:, 2] < .92)] = np.array(rgb('#5d2320')[:3])
    return points, faces, tones


def bandage_mesh():
    low, step = (-1.2, -1.3, -.2), .026
    p = grid(low, (1.2, 1.4, 1.2), step)
    level = p[..., 2] - .46 - p[..., 0] * .16
    d = np.maximum(egg(p, (0, .15, .38), (.9, 1.05, 1.0)) + .012 * np.sin(level * 40), np.abs(level) - .19)
    points, faces = mesh_of(d, low, step)
    tones = np.repeat(np.array(rgb('#cfc2a4')[:3])[None], len(points), 0)
    spot = np.exp(-(((points[:, 0] + .35) ** 2 + (points[:, 2] - .42) ** 2) / .03)) * (points[:, 1] < 0)
    return points, faces, tones + (np.array(rgb('#8c1d1d')[:3]) - tones) * spot[:, None] * .85


# ── THE SHEET ─────────────────────────────────────────
def main():
    studio()
    reseed(11)
    skin = tone_material('skin', .5, .22, .12)
    hair, cloth, eye = tone_material('hair', .5, 0), tone_material('cloth', .9, .4), tone_material('eye', .12, 0)
    points, faces = head_mesh()
    heads = [toned('head', points, faces, skin_tones(points, color), skin) for color in SKIN]
    ring = grid((-.18, -.18, -.18), (.181, .181, .181), .012)
    ball, ball_faces = mesh_of(np.sqrt((ring ** 2).sum(-1)) - .168, (-.18, -.18, -.18), .012)
    off = np.sqrt(ball[:, 0] ** 2 + ball[:, 2] ** 2) + (ball[:, 1] > 0) * 9
    white = np.where((off < .038)[:, None], .005, np.where((off < .088)[:, None], rgb('#4a3018')[:3], rgb('#c9bfae')[:3]))
    eyes = toned('eye', ball, ball_faces, white, eye)
    coats = [toned('coat', *coat_mesh(color), cloth) for color in COATS]
    layers = [[('head', mesh)] for mesh in heads] + [[('coat', mesh)] for mesh in coats]
    for style in ('long', 'short', 'wild', 'bun'):
        for color in HAIR:
            reseed(5)
            layers.append([('hair', toned('hair', *locks(hair_paths(style), color, {'wild': .1, 'bun': .06}.get(style, .085)), hair))])
    for color in HAIR:
        reseed(6)
        layers.append([('beard', toned('beard', *locks(beard_paths(), color, .06), hair))])
    layers += [[('hat', toned('cap', *cap_mesh(color), cloth))] for color in COATS]
    layers += [[('hat', toned('straw', *straw_mesh(), cloth))], [('hat', toned('bandage', *bandage_mesh(), cloth))]]

    def put(mesh, where, hidden=False):
        item = bpy.data.objects.new(mesh.name, mesh)
        item.matrix_world = where
        item.is_holdout = hidden
        bpy.context.scene.collection.objects.link(item)

    for index, layer in enumerate(layers):
        where = Matrix.Translation((index % COLUMNS * CELL + CELL / 2, index % 2 * 30, -(index // COLUMNS) * CELL - CELL / 2 + .1)) @ TURN
        for kind, mesh in layer:
            put(mesh, where)
            if kind == 'head':
                for side in (-1, 1):
                    put(eyes, where @ place(side * .31, -.64, .02))
            else:
                # What lies behind the head or in the coat is cut away.
                put(heads[0], where, True)
    rows = math.ceil(len(layers) / COLUMNS)
    rough = Path(tempfile.gettempdir()) / 'faces.png'
    shoot(rough, (0, 0, COLUMNS * CELL * 10, rows * CELL * 10), 8, 32, front=True)
    paint(rough, OUT, brush=3, ink=.5, size=(COLUMNS * 160, rows * 160), quality=88)
    print(len(layers), 'layers in', COLUMNS, 'by', rows)


if __name__ == '__main__':
    main()
