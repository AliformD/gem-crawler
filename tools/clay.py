"""Sculpts creatures from soft round shapes and gives them scales, cracks, fur and fire.

Used by the paint_foes scripts. A creature is about 3.4 units wide and faces the
camera, which looks along y. x goes right, z goes up.
"""
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

import paint_kit as kit
from paint_kit import bpy, rgb

SPAN = 1.9


def tone(code):
    return np.array(rgb(code)[:3])


# ── SHAPES: each returns a function of points, below zero inside ──
def egg(middle, size):
    middle, size = np.array(middle), np.array(size, float)
    return lambda p: (np.sqrt((((p - middle) / size) ** 2).sum(-1)) - 1) * size.min()


def rod(a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float)
    rb = ra if rb is None else rb

    def field(p):
        t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        return np.sqrt(((p - a - t[..., None] * (b - a)) ** 2).sum(-1)) - (ra + (rb - ra) * t)
    return field


def chain(points, radii):
    """A bent limb, horn or tail."""
    rods = [rod(a, b, ra, rb) for a, b, ra, rb in zip(points, points[1:], radii, radii[1:])]

    def field(p):
        d = rods[0](p)
        for part in rods[1:]:
            d = np.minimum(d, part(p))
        return d
    return field


def block(middle, size, turn=(0, 0, 0), soft=.08):
    """A box with rounded edges."""
    spin = np.array(kit.Euler(turn, 'XYZ').to_matrix())
    middle, size = np.array(middle), np.array(size, float) - soft

    def field(p):
        q = np.abs((p - middle) @ spin) - size
        return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - soft
    return field


# ── CLAY ──────────────────────────────────────────────
class Clay:
    def __init__(self):
        self.parts = []

    def add(self, color, field, blend=.12, both=False, cut=False, glow=0.0):
        """both: also on the other side. cut: carves away and paints the hole."""
        if both:
            one_side = field
            field = lambda p: one_side(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))
        self.parts.append((tone(color), field, blend, cut, glow))
        return self

    def field(self, p):
        d = None
        for _, shape, k, cut, _ in self.parts:
            f = shape(p)
            if d is None:
                d = f
                continue
            a, b = (-f, -d) if cut else (f, d)
            if cut:
                h = np.clip(.5 + .5 * (d + f) / k, 0, 1)
                d = d * h - f * (1 - h) + k * h * (1 - h)
            else:
                h = np.clip(.5 + .5 * (d - f) / k, 0, 1)
                d = d + (f - d) * h - k * h * (1 - h)
        return d

    def front(self, x, z):
        """How near the surface comes to the camera at this spot."""
        y = np.arange(-SPAN, SPAN, .01)
        inside = self.field(np.stack([np.full_like(y, x), y, np.full_like(y, z)], -1)) < 0
        return y[np.argmax(inside)] if inside.any() else 0.0

    def mouth(self, wide, top, low, bend=0.0, deep=.34, upper=8, lower=7, long=.2, fang=2, color='#3a0606', glow=0.0, lift=0.0):
        """Opens a mouth and returns its teeth. bend lifts the corners, fang makes one tooth on each side longer."""
        middle, half = (top + low) / 2, (top - low) / 2
        curve = lambda x: bend * (x / wide) ** 2
        rows = []
        for count, edge, way in ((upper, half, -1), (lower, -half, 1)):
            for k, x in enumerate(np.linspace(-wide * .84, wide * .84, count)):
                z = middle + curve(x) + edge * np.sqrt(max(0, 1 - (x / wide) ** 2)) * .96
                size = 1.75 if fang and k in (fang - 1, count - fang) else .85
                rows.append((way, (x, self.front(x, z) + .07, z + .03 * -way, size)))
        faces = [self.front(x, middle + curve(x)) for x in np.linspace(-wide, wide, 9)]
        spots = [(x, y + .02, middle + curve(x)) for x, y in zip(np.linspace(-wide, wide, 9), faces)]

        def hole(p):
            x = np.clip(p[..., 0], -wide, wide)
            y = np.interp(x, [q[0] for q in spots], [q[1] for q in spots])
            z = middle + curve(x)
            tall = half * np.sqrt(np.clip(1 - (x / wide) ** 2, .02, 1))
            return (np.sqrt(((p[..., 0] - x) / .1) ** 2 + ((p[..., 1] - y) / deep) ** 2 + ((p[..., 2] - z) / tall) ** 2) - 1) * np.minimum(tall, .12)
        self.add(color, hole, .05, cut=True, glow=glow)
        return [teeth([spot for way, spot in rows if way == side], long, long * .3, (0, -.12, side)) for side in (-1, 1) if any(way == side for way, _ in rows)]

    def paint(self, p):
        """The color and glow of points on the surface."""
        color, glow, d = np.repeat(self.parts[0][0][None], len(p), 0), np.zeros(len(p)), self.parts[0][1](p)
        for shade, shape, k, cut, shine in self.parts[1:]:
            f = shape(p)
            if cut:
                h = np.clip(.5 + .5 * (d + f) / k, 0, 1)
                d = d * h - f * (1 - h) + k * h * (1 - h)
                h = 1 - h
            else:
                h = np.clip(.5 + .5 * (d - f) / k, 0, 1)
                d = d + (f - d) * h - k * h * (1 - h)
            h = np.clip((h - .3) / .4, 0, 1)
            color += (shade - color) * h[:, None]
            glow += (shine - glow) * h
        return color, glow

    def surface(self, step=.026):
        """Points, faces, normals, colors and glow."""
        axis = np.arange(-SPAN, SPAN, step, dtype=np.float32)
        p = np.stack(np.meshgrid(axis, axis, axis, indexing='ij'), -1)
        field = self.field(p).astype(np.float32)
        for side in range(3):
            edge = [slice(None)] * 3
            for end in (0, -1):
                edge[side] = end
                field[tuple(edge)] = 1
        points, faces, normals, _ = marching_cubes(field, 0)
        points = points * step - SPAN
        color, glow = self.paint(points)
        return Skin(points, faces[:, ::-1], normals, color, glow)


class Skin:
    def __init__(self, points, faces, normals, color, glow):
        self.points, self.faces, self.normals = points, faces, normals
        self.color, self.light = color, glow[:, None] * color * 1.6

    # ── TEXTURE ──
    def noise(self, size, seed=0, detail=3):
        total, share = 0, 0
        for k in range(detail):
            box = np.random.default_rng(seed + k).uniform(0, 1, (24, 24, 24))
            total = total + map_coordinates(box, ((self.points + 9) / size * 2 ** k).T, order=1, mode='grid-wrap') / 2 ** k
            share += 2 ** -k
        return total / share

    def cells(self, size, seed=0, squash=(1, 1, 1)):
        """For each point: how far to the nearest cell, to the edge between cells, and a number per cell."""
        draw = np.random.default_rng(seed)
        squash = np.array(squash)
        spots = draw.uniform(-2.2, 2.2, (int((4.4 / size) ** 3 * 1.1), 3))
        far, which = cKDTree(spots).query(self.points * squash, k=2)
        return far[:, 0] / size, (far[:, 1] - far[:, 0]) / size, draw.uniform(0, 1, len(spots))[which[:, 0]]

    def push(self, amount):
        self.points = self.points + self.normals * np.asarray(amount)[:, None]
        return self

    def tint(self, color, share):
        self.color = self.color + (tone(color) - self.color) * np.clip(share, 0, 1)[:, None]
        return self

    def scales(self, size=.12, deep=.03, seed=1, where=1.0, vary=.5):
        near, edge, pick = self.cells(size, seed)
        dip = np.clip(1 - edge * 3, 0, 1) * where
        self.color = self.color * ((1 - .55 * dip) * (1 + (pick - .5) * vary * where))[:, None]
        return self.push(-dip * deep)

    def cracks(self, size=.5, wide=.12, deep=.05, seed=2, where=1.0, color='#ff5a10', hot='#ffc84a', power=5.0):
        """Glowing seams between plates."""
        _, edge, pick = self.cells(size, seed)
        seam = np.clip(1 - edge / wide, 0, 1) * where
        self.color = self.color * (1 + (pick - .5) * .35)[:, None] * (1 - np.clip(seam * 1.5, 0, .9))[:, None]
        heat = seam[:, None] ** 1.4
        self.light = self.light + (tone(color) * heat + tone(hot) * heat ** 4 * .5) * power * .3
        return self.push(-seam * deep)

    def rough(self, size=.3, deep=.05, seed=3, vary=.6):
        n = self.noise(size, seed) - .5
        self.color = self.color * (1 + n * vary * 2)[:, None]
        return self.push(n * deep * 2)

    def mesh(self, rough=.5):
        return build('skin', self.points, self.faces, self.color, self.light, rough)

    # ── FUR, FEATHERS AND FIRE ──
    def roots(self, count, where, seed=5):
        """Random points on the part of the skin where the test holds."""
        spots = np.flatnonzero(where(self.points, self.normals) if callable(where) else where)
        pick = np.random.default_rng(seed).choice(spots, min(count, len(spots)), replace=False)
        return self.points[pick], self.normals[pick], self.color[pick]


def strands(roots, ways, length, wide, colors, tips, glow=0.0, droop=(0, 0, 0), flat=.5, seed=6, wave=0.0, rings=6, rough=.55, vary=.5):
    """Tapered tufts. colors run from root to tip. Works for fur, feathers and flames."""
    draw = np.random.default_rng(seed)
    n = len(roots)
    ways = ways / np.linalg.norm(ways, axis=1)[:, None]
    length = np.broadcast_to(length, n) * draw.uniform(.7, 1.25, n)
    wide = np.broadcast_to(wide, n)
    t = np.linspace(0, 1, rings)
    side = np.cross(ways, np.array([0, 1, 0]) + draw.normal(size=(n, 3)) * .15)
    side /= np.maximum(np.linalg.norm(side, axis=1), 1e-6)[:, None]
    up = np.cross(side, ways)
    phase = draw.uniform(0, 6.28, n)
    spine = roots[:, None] + ways[:, None] * (length[:, None] * t)[..., None] + np.array(droop) * (length[:, None] * t ** 2)[..., None]
    spine = spine + side[:, None] * (np.sin(phase[:, None] + t * 5) * wave * t * length[:, None])[..., None]
    thick = wide[:, None] * (np.sin(np.pi * (.22 + .78 * t)) + .02)
    sides = 5
    turn = 2 * np.pi * np.arange(sides) / sides
    ring = side[:, None, None] * np.cos(turn)[:, None] + up[:, None, None] * np.sin(turn)[:, None] * flat
    points = (spine[:, :, None] + ring * thick[:, :, None, None]).reshape(-1, 3)
    base = (np.arange(n)[:, None, None] * rings + np.arange(rings - 1)[:, None]) * sides
    k = np.arange(sides)
    faces = np.stack([base + k, base + (k + 1) % sides, base + sides + (k + 1) % sides, base + sides + k], -1).reshape(-1, 4)
    colors = np.broadcast_to(colors, (n, 3))
    shade = draw.uniform(1 - vary, 1 + vary, n)[:, None, None]
    tones = (colors[:, None] * (1 - t[:, None]) + np.broadcast_to(tips, (n, 3))[:, None] * t[:, None]) * shade
    tones = np.repeat(tones[:, :, None], sides, 2).reshape(-1, 3)
    return build('strands', points, faces, tones, tones * glow, rough)


def flames(roots, ways, length=.8, wide=.13, seed=7, power=.8, wave=.3, rise=.6, hot='#ffb020', cool='#c01804'):
    """Tongues of fire that bend upward, some much longer than others."""
    draw = np.random.default_rng(seed)
    length = length * draw.uniform(.3, 1.15, len(roots)) ** 1.3
    ways = ways / np.linalg.norm(ways, axis=1)[:, None] + draw.normal(size=(len(roots), 3)) * .16
    return strands(roots, ways, length, wide, tone(hot), tone(cool), glow=power, droop=(0, 0, rise), flat=.6, seed=seed, wave=wave, rings=9, vary=.55)


def ball(middle, size, color, glow=0.0, rough=.15):
    """A plain round thing, such as an eye or a bead."""
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 33)[:-1], np.linspace(0, np.pi, 17), indexing='ij')
    points = np.stack([np.cos(u) * np.sin(v), np.sin(u) * np.sin(v), np.cos(v)], -1).reshape(-1, 3) * np.array(size) + np.array(middle)
    i, j = np.meshgrid(np.arange(32), np.arange(16), indexing='ij')
    faces = np.stack([i * 17 + j, i * 17 + j + 1, (i + 1) % 32 * 17 + j + 1, (i + 1) % 32 * 17 + j], -1).reshape(-1, 4)
    tones = np.repeat(tone(color)[None], len(points), 0)
    return build('ball', points, faces, tones, tones * glow, rough)


def eye(middle, size, iris='#ffb020', glow=2.5, slit=True, look=(0, 0)):
    """A glowing eye with a dark pupil on its front."""
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 65)[:-1], np.linspace(0, np.pi, 33), indexing='ij')
    p = np.stack([np.cos(u) * np.sin(v), -np.cos(v), np.sin(u) * np.sin(v)], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(64), np.arange(32), indexing='ij')
    faces = np.stack([i * 33 + j, i * 33 + j + 1, (i + 1) % 64 * 33 + j + 1, (i + 1) % 64 * 33 + j], -1).reshape(-1, 4)
    x, z = p[:, 0] - look[0], p[:, 2] - look[1]
    pupil = np.hypot(x * (6 if slit else 5), z * (1.4 if slit else 3)) < 1
    pupil &= p[:, 1] < 0
    ring = np.clip(1.25 - np.hypot(x, z), .25, 1)
    tones = tone(iris) * ring[:, None]
    tones[pupil] = .003
    return build('eye', p * np.array(size) + np.array(middle), faces, tones, tones * glow * ~pupil[:, None], .08)


def teeth(spots, length=.2, wide=.05, way=(0, 0, -1), color='#e8d9b0'):
    """Cones at the given spots. Each spot may carry its own length."""
    spots = [(*s, 1) if len(s) == 3 else s for s in spots]
    roots = np.array([s[:3] for s in spots], float)
    sizes = np.array([s[3] for s in spots], float)
    return strands(roots, np.repeat(np.array(way, float)[None], len(roots), 0), sizes * length / 1.0, sizes * wide, tone('#a08a5c'), tone(color), flat=1, rough=.25, vary=.08, seed=1)


def mirror(spots):
    return [*spots, *[(-s[0], *s[1:]) for s in spots]]


# ── BLENDER ───────────────────────────────────────────
def clay_material(rough):
    name = f'clay {rough}'
    if name in kit.made:
        return kit.made[name]
    mat = kit.tone_material(name, rough, .3)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    light = nodes.new('ShaderNodeAttribute')
    light.attribute_name = 'light'
    links.new(light.outputs['Color'], skin.inputs['Emission Color'])
    skin.inputs['Emission Strength'].default_value = 1
    return mat


def build(name, points, faces, tones, light, rough):
    mesh = kit.toned(name, points, faces, tones, clay_material(rough))
    full = np.ones((len(points), 4), np.float32)
    full[:, :3] = np.maximum(light, 0)
    mesh.attributes.new('light', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', full.ravel())
    return mesh


def stand(meshes, where):
    for mesh in meshes:
        item = bpy.data.objects.new(mesh.name, mesh)
        item.matrix_world = where
        bpy.context.scene.collection.objects.link(item)
