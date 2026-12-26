"""Paints the foes of the snow world, one picture each: styles/foes/<id>.webp.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_ice.py            # all of them
    python tools/paint_ice.py yeti       # only this one

Each foe is carved out of soft shapes, gets a coat of real fur or feathers,
and is then painted over like the other pictures (see paint_kit.py).
"""
import sys
import tempfile
from pathlib import Path

import cv2
from paint_faces import egg, grid, mesh_of, rod
from paint_kit import Matrix, Vector, bpy, math, np, paint, place, reseed, rgb, shoot, studio, tone_material, toned
import paint_kit as kit

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
SIZE = 320
DRAFT = '--draft' in sys.argv      # small and quick, to judge a shape
LOW, HIGH = (-2.3, -2.3, -2.5), (2.31, 1.7, 2.5)


def tint(code):
    return np.array(rgb(code)[:3])


class Clay:
    """Shapes melted together. Every spot also knows its color and fur length."""

    def __init__(self, p):
        self.p = p
        self.m = p.copy()                       # the same spot on the left side
        self.m[..., 0] = np.abs(p[..., 0])
        self.d = np.full(p.shape[:-1], 9.0)
        self.tone = np.zeros(p.shape)
        self.fur = np.zeros(p.shape[:-1])

    def add(self, d, color, soft=.2, fur=0.0):
        h = np.clip(.5 + .5 * (self.d - d) / soft, 0, 1)
        self.d = self.d + (d - self.d) * h - soft * h * (1 - h)
        self.tone += (tint(color) - self.tone) * h[..., None]
        self.fur += (fur - self.fur) * h
        return self

    def cut(self, d, color=None, soft=.1, fur=None):
        h = np.clip(.5 - .5 * (self.d + d) / soft, 0, 1)
        self.d = self.d + (-d - self.d) * h + soft * h * (1 - h)
        if color:
            self.tone += (tint(color) - self.tone) * h[..., None]
        if fur is not None:
            self.fur += (fur - self.fur) * h
        return self

    def eye(self, middle, r, lid, slant=.55, dark='#0a0a12', open_=.1):
        """A socket with an angry lid. Put a `ball` of the same size in it."""
        x, y, z = middle
        self.cut(egg(self.m, (x, y - r * .3, z), (r * 1.7, r * 1.6, r * 1.15)), dark, .08, 0)
        shell = np.sqrt(((self.m - np.array(middle)) ** 2).sum(-1)) - r * 1.22
        level = self.m[..., 2] - z - slant * (self.m[..., 0] - x)
        self.add(np.maximum(shell, r * open_ * 2 - level), lid, .025)
        return self.add(np.maximum(shell, level + r * .62), lid, .025)

    def stain(self, middle, size, color, power=1.0, both=True, fur=None):
        """Color a spot without changing its shape."""
        if self.p.ndim > 2 and fur is None:
            return self                         # still carving, colors come later
        q = ((self.m if both else self.p) - np.array(middle)) / np.array(size)
        h = np.clip(np.exp(-(q ** 2).sum(-1)) * 1.6 * power, 0, 1)
        self.tone += (tint(color) - self.tone) * h[..., None]
        if fur is not None:
            self.fur += (fur - self.fur) * h
        return self


def carve_mesh(shape, step=.032, low=LOW, high=HIGH):
    field = shape(grid(low, high, step)).d
    for side in (0, -1):
        field[side], field[:, side], field[:, :, side] = 1, 1, 1
    points, faces = mesh_of(field, low, step)
    return points, faces, shape(points)


def put(mesh, turn, mat=None):
    item = bpy.data.objects.new(mesh.name, mesh)
    item.matrix_world = turn
    bpy.context.scene.collection.objects.link(item)
    return item


def fur(points, faces, clay, turn, flow, count=130000, thick=.0085, clump=.55, lift=.35, wild=.18, tip=1.55, root=.45, fleck=None, name='fur'):
    """Grow strands out of the clay. `flow` says which way they lie."""
    rng = kit.rng
    a, b, c = (points[faces[:, i]] for i in range(3))
    normal = np.cross(b - a, c - a)
    area = np.linalg.norm(normal, axis=1)
    normal /= area[:, None] + 1e-9
    if (np.einsum('ij,ij->i', normal, a - points.mean(0)) > 0).mean() < .5:
        normal = -normal
    long = clay.fur[faces].mean(1)
    # Nothing grows where the camera never looks.
    facing = np.array(turn)[:3, :3] @ normal.T
    weight = area * (long > .02) * (facing[1] < .45)
    pick = rng.choice(len(faces), count, p=weight / weight.sum())
    u, v = rng.uniform(size=(2, count))
    over = u + v > 1
    u[over], v[over] = 1 - u[over], 1 - v[over]
    start = a[pick] + (b - a)[pick] * u[:, None] + (c - a)[pick] * v[:, None]
    normal, long = normal[pick], long[pick] * rng.uniform(.6, 1.15, count)
    lie = flow(start)
    lie = lie / (np.linalg.norm(lie, axis=1)[:, None] + 1e-9)
    lie = lie - normal * np.einsum('ij,ij->i', lie, normal)[:, None] * .9
    way = lie / (np.linalg.norm(lie, axis=1)[:, None] + 1e-9) + normal * lift + rng.normal(0, wild, (count, 3))
    way /= np.linalg.norm(way, axis=1)[:, None]
    # Strands lean towards the leader of their lock.
    from scipy.spatial import cKDTree
    leaders = rng.choice(count, max(8, count // 38), replace=False)
    lead = leaders[cKDTree(start[leaders]).query(start)[1]]
    tips = start + way * long[:, None]
    goal = start[lead] + way[lead] * long[lead][:, None] * 1.08
    tips += (goal - tips) * clump
    t = np.linspace(0, 1, 5)[None, :, None]
    bend = normal * (long * .22)[:, None]
    path = start[:, None] * (1 - t) + tips[:, None] * t + bend[:, None] * np.sin(t * math.pi)
    path[..., 2] -= (t[..., 0] ** 2) * long[:, None] * .14
    tone = np.clip(clay.tone[faces[pick]].mean(1), 0, 1)
    shade = (rng.uniform(.75, 1.2, count) * rng.uniform(.72, 1.22, count)[lead])[:, None, None]
    color = tone[:, None] * shade * (root + (tip - root) * t)
    if fleck:
        # Some locks end in a dark band.
        dark, share = fleck
        banded = (rng.uniform(size=count)[lead] < share(start))[:, None, None] * np.array([0, 0, 1, 1, .5])[None, :, None]
        color += (tint(dark) - color) * banded
    hair = bpy.data.hair_curves.new(name)
    hair.add_curves([5] * count)
    hair.attributes['position'].data.foreach_set('vector', path.astype(np.float32).ravel())
    width = hair.attributes.get('radius') or hair.attributes.new('radius', 'FLOAT', 'POINT')
    size = thick * np.clip(long / .35, .4, 1.15)[:, None]
    width.data.foreach_set('value', (size * np.array([1, .95, .8, .5, .08])).astype(np.float32).ravel())
    full = np.ones((count, 5, 4), np.float32)
    full[..., :3] = np.clip(color, 0, 1)
    hair.attributes.new('tone', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', full.ravel())
    hair.materials.append(tone_material('strand', .62, 0))
    put(hair, turn)


def ball(middle, r, turn, iris, pupil='round', look=(0, -1, 0), glow=5.0, wide=.7):
    """A glowing eye."""
    low = (-r * 1.1,) * 3
    ring = grid(low, (r * 1.1 + .001,) * 3, r / 11)
    points, faces = mesh_of(np.sqrt((ring ** 2).sum(-1)) - r, low, r / 11)
    way = np.array(look, float)
    way /= np.linalg.norm(way)
    side = np.cross(way, (0, 0, 1))
    side /= np.linalg.norm(side)
    up = np.cross(side, way)
    x, z, front = points @ side / r, points @ up / r, points @ way > 0
    off = np.hypot(x, z)
    hole = (pupil != 'none') & (np.hypot(x / (.13 if pupil == 'slit' else .27), z / (.6 if pupil == 'slit' else .27)) < 1)
    tones = np.where((off < wide)[:, None], tint(iris) * (1.25 - .7 * off[:, None] / wide), tint(iris) * .1 + .004)
    tones[(hole & front) | ~front] = .001
    name = f'eye{glow}'
    if name not in kit.made:
        mat = tone_material(name, .08, 0)
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        color = next(n for n in nodes if n.type == 'ATTRIBUTE')
        links.new(color.outputs['Color'], nodes['Principled BSDF'].inputs['Emission Color'])
        nodes['Principled BSDF'].inputs['Emission Strength'].default_value = glow
    put(toned('eye', points + np.array(middle), faces, tones, kit.made[name]), turn)


def fang(a, b, r, bend=(0, 0, 0), steps=9):
    """A horn, tusk, tooth or claw as a list of rods for `solid`."""
    a, b, bend = map(np.array, (a, b, bend))
    spots = [a + (b - a) * t + bend * math.sin(math.pi * t) for t in np.linspace(0, 1, steps)]
    return [(spots[i], spots[i + 1], r * (1 - i / (steps - 1)) ** .8 + .006, r * (1 - (i + 1) / (steps - 1)) ** .8 + .006) for i in range(steps - 1)]


def both_sides(rods):
    flip = np.array((-1, 1, 1))
    return rods + [(a * flip, b * flip, ra, rb) for a, b, ra, rb in rods]


def solid(rods, turn, color, dark, rough=.35, step=.018, name='bone', rings=0, bump=.2):
    """Hard parts, dark at the root and pale at the point."""
    ends = np.array([p for a, b, *_ in rods for p in (a, b)])
    r = max(ra for *_, ra, _ in rods) + .06
    low, high = ends.min(0) - r, ends.max(0) + r
    size = np.prod(high - low) / step ** 3
    if size > 6e6:
        step *= (size / 6e6) ** (1 / 3)

    def field(p):
        d = np.full(p.shape[:-1], 9.0)
        for a, b, ra, rb in rods:
            d = np.minimum(d, rod(p, a, b, ra, rb))
        return d
    points, faces = mesh_of(field(grid(low, high, step)), low, step)
    near = np.min([np.where(rod(points, a, b, ra, rb) < step * 2, ra, 9) for a, b, ra, rb in rods], 0)
    pale = np.clip(1 - near / (r - .06), 0, 1)[:, None] ** .6
    tones = tint(dark) * (1 - pale) + tint(color) * pale
    if rings:
        tones = tones * (1 - .4 * np.clip(np.sin(near * rings)[:, None], 0, 1))
    put(toned(name, points, faces, tones, tone_material(name, rough, bump)), turn)


def ice_material():
    if 'ice' in kit.made:
        return kit.made['ice']
    mat = tone_material('ice', .12, .5)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    color = next(n for n in nodes if n.type == 'ATTRIBUTE')
    links.new(color.outputs['Color'], skin.inputs['Emission Color'])
    skin.inputs['Emission Strength'].default_value = .5
    skin.inputs['Coat Weight'].default_value = .6
    return mat


def shards(spots, turn, colors=('#0b3f78', '#2f8fd0', '#c9f4ff')):
    """Ice crystals: (foot, point, radius)."""
    points, faces, tones = [], [], []
    for foot, top, r in spots:
        foot, top = np.array(foot, float), np.array(top, float)
        way = (top - foot) / np.linalg.norm(top - foot)
        side = np.cross(way, (.3, 1, .2))
        side /= np.linalg.norm(side)
        other = np.cross(way, side)
        base, spin = len(points), kit.rand(0, 1)
        for share, wide in ((0, .8), (kit.rand(.6, .75), 1)):
            for k in range(6):
                turned = math.tau * (k + spin) / 6
                points.append(foot + (top - foot) * share + (side * math.cos(turned) + other * math.sin(turned)) * r * wide * kit.rand(.85, 1.1))
        points.append(top)
        for k in range(6):
            n = (k + 1) % 6
            for face, t in (((k, n, 6 + n), .3), ((k, 6 + n, 6 + k), .45), ((6 + k, 6 + n, 12), .95)):
                # Every face keeps its own flat color.
                here = len(points)
                points += [points[base + i] for i in face]
                t = np.clip(t + kit.rand(-.3, .25), 0, 1)
                tone = tint(colors[0]) * (1 - t) ** 2 + tint(colors[1]) * 2 * t * (1 - t) + tint(colors[2]) * t * t
                faces.append((here, here + 1, here + 2))
                tones += [(here, tone)]
    full = np.zeros((len(points), 3))
    for here, tone in tones:
        full[here:here + 3] = tone
    put(toned('ice', points, faces, full, ice_material(), smooth=False), turn)


def lights(key='#fff0dc', rim='#58c8ff', low='#3a4cff', power=1.0):
    """Bright from the upper left, icy from behind, deep shadows in between."""
    scene = bpy.context.scene
    for item in [o for o in scene.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(item)
    sky = scene.world.node_tree.nodes['Background'].inputs
    sky[0].default_value, sky[1].default_value = rgb('#3d4f8f'), .42
    for name, color, energy, wide, aim in (
            ('key', key, 5.0 * power, .25, (.55, .85, -.75)),
            ('rim', rim, 5.2 * power, .2, (-.95, -.7, -.35)),
            ('rim2', rim, 3.4 * power, .2, (.95, -.75, -.2)),
            ('low', low, .7 * power, .5, (-.3, .8, .8))):
        light = bpy.data.lights.new(name, 'SUN')
        light.color, light.energy, light.angle = rgb(color)[:3], energy, wide
        item = bpy.data.objects.new(name, light)
        item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(item)


def soften():
    """Bare wet skin throws the light from behind right back."""
    for item in bpy.context.scene.objects:
        if item.type == 'LIGHT' and item.name.startswith('rim'):
            item.data.energy *= .4


def finish(rough, name, glow=.55):
    """Paint the render, let the lights bloom and fade the bust out at its foot."""
    image = cv2.imread(str(rough), cv2.IMREAD_UNCHANGED).astype(np.float32)
    tall, wide = image.shape[:2]
    y = np.linspace(0, 1, tall)[:, None]
    ragged = cv2.resize(kit.rng.uniform(-1, 1, (2, 34)).astype(np.float32), (wide, tall), interpolation=cv2.INTER_CUBIC) * .035
    image[..., 3] *= np.clip((.965 + ragged - y) / .05, 0, 1)
    cv2.imwrite(str(rough), image.round().clip(0, 255).astype(np.uint8))
    flat = Path(str(rough) + '.paint.png')
    paint(rough, flat, brush=2.4, ink=.5)
    done = cv2.imread(str(flat), cv2.IMREAD_UNCHANGED).astype(np.float32)
    alpha = done[..., 3:] / 255
    picture = done[..., :3] * alpha + np.array([32, 8, 2], np.float32) * (1 - alpha)
    peak = np.clip(picture.max(2, keepdims=True) - 185, 0, 70) / 70
    vivid = np.clip(picture.max(2, keepdims=True) - picture.min(2, keepdims=True) - 90, 0, 120) / 120
    halo = picture * peak * vivid
    picture += (cv2.GaussianBlur(halo, (0, 0), 7) + cv2.GaussianBlur(halo, (0, 0), 20)) * glow
    OUT.mkdir(parents=True, exist_ok=True)
    small = cv2.resize(picture.clip(0, 255).astype(np.uint8), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(OUT / f'{name}.webp'), small, [cv2.IMWRITE_WEBP_QUALITY, 88])


# ── THE FOES ──────────────────────────────────────────
def away_from(nose, fall=.5):
    nose = np.array(nose)

    def flow(p):
        way = p - nose
        way = way / (np.linalg.norm(way, axis=1)[:, None] + 1e-9)
        way[:, 2] -= fall * np.clip(1.3 - p[:, 2], .3, 1.6)
        return way
    return flow


def polar_bear(turn):
    white, shade, dark = '#ece6da', '#a99f98', '#0b0c12'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .55, -1.7), (1.95, 1.0, 1.35)), shade, .1, .42)
        c.add(rod(p, (0, .4, -.1), (0, .4, -1.4), .95, 1.25), white, .4, .36)
        c.add(egg(p, (0, .1, .42), (.98, 1.0, .82)), white, .3, .2)
        c.add(egg(m, (.62, -.12, .05), (.42, .5, .5)), white, .3, .26)
        ear = egg(m, (.74, .22, 1.1), (.27, .16, .28))
        c.add(ear, white, .12, .16).cut(egg(m, (.76, .06, 1.1), (.16, .12, .17)), '#4a3c48', .06, .04)
        c.add(rod(p, (0, -.7, .28), (0, -1.42, .1), .44, .33), white, .25, .07)
        c.add(egg(m, (.17, -1.38, -.04), (.21, .25, .2)), white, .12, .04)
        c.add(rod(p, (0, -.35, -.5), (0, -1.12, -.72), .42, .24), white, .2, .1)
        c.add(rod(m, (.16, -.98, .66), (.62, -.72, .82), .13, .1), white, .14, .1)
        c.eye((.37, -.84, .5), .115, shade)
        c.stain((.3, -1.0, .46), (.2, .4, .1), '#2a2c3a', .8)
        mouth = egg(p, (0, -1.12, -.36), (.27, .62, .2))
        c.cut(mouth, '#2a0508', .06, 0)
        c.add(egg(p, (0, -1.0, -.56), (.17, .5, .09)), '#a03a44', .05)
        c.add(egg(p, (0, -1.66, .2), (.2, .13, .14)), dark, .05)
        c.cut(egg(m, (.09, -1.78, .19), (.045, .07, .04)), '#000000', .02)
        c.stain((.5, -.8, .02), (.16, .3, .08), shade, .5)
        # An old scar over one eye.
        c.stain((-.42, -.95, .72), (.035, .4, .3), '#8a4a52', 1, False, 0)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone * .8, tone_material('skin', .4, .3)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.6, .35)), 170000)
    for side in (-1, 1):
        ball((side * .37, -.84, .5), .115, turn, '#ffa010', look=(side * .1, -1, 0))
    solid(both_sides(fang((.17, -1.46, -.12), (.18, -1.5, -.5), .065, (0, -.04, 0)) + fang((.14, -1.3, -.66), (.15, -1.4, -.36), .055)
                     + fang((.06, -1.56, -.14), (.06, -1.57, -.25), .032) + fang((.23, -1.2, -.15), (.23, -1.22, -.33), .045)
                     + fang((.05, -1.34, -.66), (.05, -1.38, -.52), .03)), turn, '#f3ead0', '#a88a58')


def yeti(turn):
    white, shade, skin = '#dbe8f5', '#7596c6', '#3d5f8a'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .6, -1.75), (2.1, 1.0, 1.4)), shade, .1, .62)
        c.add(egg(m, (1.45, .4, -1.15), (.8, .8, .75)), white, .3, .6)
        c.add(egg(p, (0, .15, .35), (.95, .95, 1.15)), white, .3, .4)
        c.add(egg(m, (.7, .0, -.3), (.4, .55, .6)), white, .3, .5)
        c.add(egg(p, (0, -.5, .12), (.68, .55, .72)), skin, .12, 0)
        c.add(egg(p, (0, -.75, -.38), (.6, .5, .42)), skin, .2, 0)
        c.add(rod(p, (0, -.45, -.72), (0, -.9, -.86), .46, .3), skin, .15, 0)
        c.add(rod(m, (0, -1.0, .5), (.55, -.78, .66), .16, .13), '#2f4b74', .12, 0)
        c.add(egg(m, (.42, -.86, .02), (.2, .16, .17)), '#527aa6', .14, 0)
        c.eye((.29, -.95, .3), .125, '#24406a', .5, '#050a18')
        c.add(egg(p, (0, -1.12, .05), (.2, .16, .16)), '#25395c', .1)
        c.cut(egg(m, (.09, -1.27, .02), (.055, .08, .05)), '#03060e', .03)
        c.cut(egg(p, (0, -1.18, -.52), (.43, .5, .23)), '#20060c', .06)
        c.add(egg(p, (0, -.98, -.7), (.25, .3, .08)), '#8a3448', .05)
        c.stain((.33, -1.1, -.2), (.05, .3, .14), '#1b2e50', .7)
        c.stain((0, -1.0, .72), (.5, .4, .05), white, 1, fur=.3)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone, tone_material('skin', .42, .6)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.3, .25), .75), 170000, thick=.011, clump=.7)
    for side in (-1, 1):
        ball((side * .29, -.95, .3), .125, turn, '#30d8ff', look=(side * .05, -1, 0), glow=7)
    solid(both_sides(fang((.62, -.1, 1.05), (1.0, -.25, 2.1), .24, (.42, 0, -.12), 14)), turn, '#d9e6ee', '#26354e', rings=90, name='horn')
    teeth = fang((.3, -1.18, -.72), (.36, -1.36, -.2), .095, (.03, -.03, 0)) + fang((.17, -1.36, -.3), (.18, -1.42, -.62), .07)
    for x in (.055, .28):
        teeth += fang((x, -1.4 + x * .4, -.3), (x, -1.42 + x * .4, -.45), .05)
    teeth += fang((.06, -1.28, -.74), (.06, -1.34, -.58), .05) + fang((.17, -1.26, -.74), (.17, -1.32, -.58), .05)
    solid(both_sides(teeth), turn, '#f1ead2', '#9c8558')
    spots = []
    for side in (-1, 1):
        for k in range(6):
            x = side * (1.15 + k * .16)
            spots.append(((x, .1, -.75 - k * .07), (x + side * kit.rand(.1, .4), -.05, .15 - k * .1 + kit.rand(-.2, .3)), kit.rand(.09, .17)))
    shards(spots, turn)


def penguin(turn):
    black, white, gold = '#11131f', '#c9ccd2', '#e08a1c'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .35, -1.75), (1.55, 1.0, 1.6)), white, .1, .15)
        c.add(egg(m, (1.5, .5, -1.5), (.36, .6, 1.15)), black, .12, .15)
        c.add(rod(p, (0, .15, .2), (0, .3, -.9), .72, .95), white, .3, .13)
        c.add(egg(p, (0, .05, .62), (.78, .86, .74)), black, .25, .1)
        c.add(rod(p, (0, -.5, .52), (0, -.98, .45), .4, .22), black, .2, .05)
        # Black hood and back, a burning gold cheek and a pale chest.
        c.stain((0, -.1, .9), (.9, 1.4, .85), black, 2, fur=.09)
        c.stain((0, -.75, -.05), (.32, .5, .3), black, 1.4)
        c.stain((.72, -.3, .0), (.24, .7, .5), gold, 1.5)
        c.stain((.0, -.8, -.75), (.8, .7, .28), '#e6b04a', .8)
        c.stain((1.25, .6, -.75), (.4, .8, .6), black, 1.6)
        c.add(rod(m, (.12, -.72, .92), (.55, -.52, 1.0), .1, .08), '#262a3e', .1, .06)
        c.eye((.36, -.56, .76), .12, '#23263a')
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone * .7, tone_material('skin', .4, .3)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.4, .6), .9), 200000, thick=.013, clump=.35, lift=.18, wild=.1)
    for side in (-1, 1):
        ball((side * .36, -.56, .76), .12, turn, '#ff4a10', look=(side * .2, -1, 0))

    def beak(p):
        c = Clay(p)
        top = np.minimum.reduce([rod(p, a, b, ra, rb) for a, b, ra, rb in fang((0, -.75, .56), (0, -2.0, .22), .27, (0, 0, .2), 12)])
        c.add(top, '#171923', .02)
        c.cut(egg(c.m, (.12, -1.22, .68), (.03, .12, .03)), '#000000', .02)
        c.add(np.minimum.reduce([rod(p, a, b, ra, rb) for a, b, ra, rb in fang((0, -.7, .28), (0, -1.75, -.16), .2, (0, 0, -.02), 12)]), '#7d3512', .02)
        c.stain((.2, -1.0, .52), (.12, .5, .05), '#a8501c', 1.1)
        c.stain((0, -1.0, .33), (.2, .8, .06), '#5a0f18', 1.2)
        return c
    points, faces, clay = carve_mesh(beak, .02, (-.5, -2.2, -.5), (.5, -.3, 1.1))
    put(toned('beak', points, faces, clay.tone, tone_material('beak', .28, .35)), turn)


def seal(turn):
    soften()
    grey, pale, dark = '#4b566b', '#a9b2bd', '#10131d'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(rod(p, (0, .5, -.2), (0, .6, -2.4), .95, 1.45), grey, .1)
        c.add(egg(p, (0, .05, .42), (.86, 1.05, .72)), grey, .3)
        c.add(rod(p, (0, -.5, .42), (0, -1.45, .32), .56, .38), grey, .3)
        c.add(egg(m, (.2, -1.48, .22), (.25, .3, .24)), pale, .14)
        c.add(rod(p, (0, -.2, -.35), (0, -1.15, -.82), .52, .28), pale, .25)
        c.cut(egg(p, (0, -1.2, -.28), (.4, .85, .27)), '#3a0a14', .07)
        c.add(egg(p, (0, -.95, -.52), (.23, .55, .09)), '#b04a58', .05)
        c.add(rod(m, (.2, -.82, .98), (.62, -.55, .98), .12, .1), grey, .14)
        c.eye((.42, -.72, .76), .14, '#2c3444', .4)
        c.cut(egg(m, (.1, -1.8, .42), (.035, .1, .08)), '#000000', .03)
        c.stain((0, -.4, -1.6), (.9, 1.5, .9), pale, 1)
        for x, y, z, r in np.random.default_rng(4).uniform((-1.5, -1.3, -2.3, .04), (1.5, .6, 1.2, .11), (420, 4)):
            c.stain((x, y, z), (r, r * 1.6, r), dark, .7, False)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone, tone_material('wet', .36, .22)), turn)
    for side in (-1, 1):
        ball((side * .42, -.72, .76), .14, turn, '#ffc21a', 'slit', look=(side * .25, -1, 0), glow=4)
    teeth = fang((.23, -1.62, .06), (.25, -1.7, -.36), .075) + fang((.18, -1.32, -.7), (.2, -1.45, -.3), .065)
    teeth += fang((.08, -1.74, .06), (.08, -1.78, -.12), .035) + fang((.07, -1.38, -.7), (.07, -1.46, -.52), .035)
    for k in range(4):
        teeth += fang((.3 + k * .02, -1.42 + k * .17, -.06), (.31 + k * .02, -1.44 + k * .17, -.27), .05)
        teeth += fang((.24 + k * .025, -1.14 + k * .15, -.62 + k * .03), (.26 + k * .025, -1.17 + k * .15, -.43 + k * .03), .045)
    solid(both_sides(teeth), turn, '#f3ecd6', '#a68f5e')
    hairs = []
    for k in range(9):
        a = np.array((.3, -1.6 + (k % 3) * .1, .24 - (k // 3) * .08))
        hairs += [(a, a + (.45, .02, .06 - (k // 3) * .1), .008, .006), (a + (.45, .02, .06 - (k // 3) * .1), a + (.85, .1, -.12 - (k // 3) * .14), .006, .003)]
    solid(both_sides(hairs), turn, '#e8eef4', '#c8d0da', name='whisker', step=.012)


def snow_fox(turn):
    white, shade, dark = '#eef1f5', '#93a8cc', '#0c0d14'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .55, -1.75), (1.5, .85, 1.35)), shade, .1, .6)
        c.add(rod(p, (0, .3, -.2), (0, .3, -1.4), .72, .95), white, .3, .5)
        c.add(egg(p, (0, .05, .3), (.82, .8, .68)), white, .3, .2)
        c.add(egg(m, (.62, -.02, -.02), (.42, .42, .42)), white, .25, .42)
        c.add(rod(p, (0, -.55, .16), (0, -1.5, -.12), .36, .15), white, .28, .06)
        c.add(rod(p, (0, -.5, -.2), (0, -1.3, -.3), .26, .1), white, .1, .06)
        c.cut(rod(m, (0, -1.6, -.2), (.3, -.7, -.12), .03, .03), '#1c0a10', .04, 0)
        for k in range(8):
            t = k / 7
            c.add(egg(m, (.52 + .2 * t, .12 + .05 * t, .72 + .95 * t), (.32 * (1 - t) + .05, .13, .22)), white, .1, .1)
        for k in range(7):
            t = k / 6
            c.cut(egg(m, (.53 + .19 * t, -.03 + .06 * t, .78 + .68 * t), (.19 * (1 - t) + .02, .1, .14)), '#56405a', .05, .12)
        c.stain((.72, .15, 1.75), (.14, .4, .22), '#39435c', 1.4)
        c.add(rod(m, (.1, -.72, .5), (.5, -.5, .72), .09, .07), white, .1, .1)
        c.eye((.32, -.62, .4), .115, '#39435c', .75)
        c.stain((.2, -.85, .32), (.07, .3, .16), '#39435c', .9)
        c.add(egg(p, (0, -1.64, -.06), (.12, .1, .09)), dark, .04)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone * .8, tone_material('skin', .4, .3)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.6, .1), .5), 170000)
    for side in (-1, 1):
        ball((side * .32, -.62, .4), .115, turn, '#38d8ff', 'slit', look=(side * .25, -1, .05), glow=6)
    solid(both_sides(fang((.13, -1.32, -.18), (.14, -1.36, -.44), .042)), turn, '#f3ecd6', '#a68f5e')


def snowy_owl(turn):
    white = '#f0f0ee'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .45, -1.7), (1.5, .95, 1.6)), white, .1, .22)
        c.add(egg(m, (1.45, .35, -1.4), (.55, .8, 1.25)), white, .2, .34)
        c.add(egg(p, (0, .1, .42), (1.05, .9, .92)), white, .35, .2)
        c.add(egg(m, (.42, -.62, .42), (.46, .24, .5)), white, .15, .14)
        c.cut(egg(m, (.4, -.95, .42), (.32, .22, .3)), '#8d94a8', .16, .09)
        c.add(rod(m, (.06, -.92, .5), (.72, -.62, .98), .13, .1), white, .12, .16)
        c.eye((.38, -.7, .42), .2, '#20222e', .5, '#0c0d14', .12)
        return c
    points, faces, clay = carve_mesh(shape, .028)
    put(toned('skin', points, faces, clay.tone * .75, tone_material('skin', .5, .3)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.1, .4), .6), 120000, thick=.02, clump=.8, lift=.3, wild=.08, tip=1.3,
        fleck=('#23283a', lambda q: np.where(q[:, 2] > .95, .5, np.where(q[:, 2] < -.5, .42, .0))))
    for side in (-1, 1):
        ball((side * .38, -.7, .42), .2, turn, '#ffb400', look=(side * .08, -1, 0), glow=4.5, wide=.86)
    solid(fang((0, -.92, .3), (0, -1.2, -.2), .17, (0, -.2, .02), 14), turn, '#50566a', '#0b0c13', rough=.22, name='beak')


def snowman(turn):
    snow, shade = '#c8d6e6', '#6886b4'

    def shape(p):
        c = Clay(p)
        m = c.m
        lumps = (np.sin(p[..., 0] * 5.1 + 1) * np.sin(p[..., 1] * 4.7) * np.sin(p[..., 2] * 5.3) * .05
                 + np.sin(p[..., 0] * 13) * np.sin(p[..., 1] * 12 + 2) * np.sin(p[..., 2] * 14) * .018)
        c.add(egg(p, (0, .4, -1.8), (1.75, 1.2, 1.25)), shade, .1)
        c.add(egg(m, (1.35, .2, -1.05), (.62, .6, .55)), snow, .2)
        c.add(egg(p, (0, 0, .15), (1.1, 1.05, 1.02)), snow, .15)
        c.add(rod(m, (.05, -1.0, .42), (.8, -.68, .72), .17, .16), snow, .16)
        c.add(egg(p, (0, -.68, -.6), (.75, .55, .35)), snow, .2)
        c.cut(egg(m, (.42, -1.02, .22), (.25, .32, .17)), '#050a18', .08)
        # A jagged grin that runs up to the cheeks.
        x = m[..., 0]
        grin = np.maximum(np.abs(p[..., 2] + .46 - .42 * x ** 2) - .17 + .06 * np.abs(np.sin(x * 14)), np.maximum(p[..., 1] + .45, x - .82))
        c.cut(grin, '#071026', .05)
        c.stain((0, -.6, -.95), (1.0, .8, .16), '#3d5c94', 1)
        for x, y, z in ((-.3, -1.0, .85), (.72, -.7, -.12), (-.78, -.6, -.1)):
            c.stain((x, y, z), (.06, .3, .35), '#4f78b8', .8, False)
        c.d = c.d + lumps
        return c
    points, faces, clay = carve_mesh(shape, .028)
    mat = tone_material('snow', .75, .9, .25)
    put(toned('snow', points, faces, clay.tone, mat), turn)
    for side in (-1, 1):
        ball((side * .42, -.84, .22), .1, turn, '#1fa0ff', 'none', look=(side * .1, -1, 0), glow=3.2, wide=3)
    spikes = []
    for k in range(-4, 5):
        x = k * .165
        level = -.46 + .42 * x * x
        y = -1.02 + .55 * x * x
        spikes.append(((x, y + .1, level + .2), (x, y - .04, level - .12 - kit.rand(0, .08)), .07))
        spikes.append(((x + .08, y + .12, level - .22), (x + .08, y - .02, level + .02), .055))
    shards(spikes, turn)
    solid(fang((0, -.95, .12), (.12, -1.85, .0), .16, (.06, 0, .1), 12), turn, '#ff9a3c', '#a83c0c', rings=70, name='carrot', rough=.6)
    twigs = []
    for side in (-1, 1):
        foot = np.array((side * .55, .1, .95))
        branch = fang(foot, foot + (side * .75, 0, .95), .1, (side * .15, 0, -.05), 8)
        twigs += branch + fang(branch[3][0], np.array(branch[3][0]) + (side * -.15, -.05, .6), .06) + fang(branch[4][0], np.array(branch[4][0]) + (side * .5, 0, .12), .055)
        twigs += fang(branch[5][0], np.array(branch[5][0]) + (side * -.02, -.05, .4), .04)
    solid(twigs, turn, '#6b4a30', '#2a1810', rough=.9, name='twig', bump=1.0)
    spots = []
    for side in (-1, 1):
        for k in range(5):
            x = side * (1.05 + k * .17)
            spots.append(((x, .15, -.7 - k * .08), (x + side * kit.rand(.05, .3), 0, -.05 - k * .1 + kit.rand(-.1, .25)), kit.rand(.08, .15)))
    shards(spots, turn)


def walrus(turn):
    soften()
    hide, pale, dark = '#7a4a3c', '#b58670', '#1a0f12'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(rod(p, (0, .5, -.3), (0, .6, -2.4), 1.25, 1.8), hide, .1)
        c.add(egg(p, (0, .1, .5), (.92, 1.0, .85)), hide, .4)
        c.add(egg(m, (.36, -.92, -.02), (.5, .5, .42)), pale, .2)
        c.add(egg(p, (0, -.95, .3), (.42, .42, .3)), hide, .2)
        c.add(egg(p, (0, -.6, -.5), (.5, .5, .32)), hide, .15)
        c.cut(rod(m, (0, -1.32, -.02), (0, -1.3, -.4), .03, .03), dark, .05)
        c.cut(egg(m, (.13, -1.32, .34), (.055, .1, .08)), '#000000', .04)
        c.add(rod(m, (.16, -.86, .82), (.66, -.6, .86), .15, .13), hide, .14)
        c.eye((.44, -.74, .62), .125, '#4a2a26', .45)
        x, y, z = p[..., 0], p[..., 1], p[..., 2]
        folds = np.sin(z * 13 + np.sin(x * 3) * 1.3) * .035 * np.clip((-.35 - z) / .4, 0, 1) + np.sin(z * 20 + np.abs(x) * 5) * .014 * np.clip((z - .85) / .2, 0, 1)
        c.d = c.d + folds
        c.tone *= (1 - 7 * np.clip(folds, 0, .06))[..., None]
        for a, b, e, r in kit.np.random.default_rng(9).uniform((-1.7, -1.0, -2.3, .06), (1.7, .4, 1.3, .2), (40, 4)):
            c.stain((a, b, e), (r, r * 2, r), '#c59a86', .3, False)
        c.stain((.35, -.75, 1.0), (.02, .5, .3), '#d8a894', .9)
        for k in range(16):
            c.stain((.2 + (k % 4) * .13, -1.35 + (k % 4) * .06, .14 - (k // 4) * .11), (.022, .2, .022), dark, .9)
        return c
    points, faces, clay = carve_mesh(shape, .028)
    put(toned('skin', points, faces, clay.tone, tone_material('leather', .38, .9)), turn)
    for side in (-1, 1):
        ball((side * .44, -.74, .62), .125, turn, '#ff8a1a', look=(side * .15, -1, 0))
    solid(both_sides(fang((.3, -1.1, -.25), (.5, -1.35, -1.95), .16, (.12, -.12, 0), 16)), turn, '#efe4c4', '#7d6238', name='tusk', rings=60)
    hairs = []
    for k in range(20):
        a = np.array((.2 + (k % 5) * .12, -1.36 + (k % 5) * .07, .16 - (k // 5) * .11))
        b = a + (.18 + (k % 5) * .06, -.14, -.12 - (k // 5) * .05)
        hairs += [(a, b, .015, .012), (b, b + (.14, -.02, -.13), .012, .004)]
    solid(both_sides(hairs), turn, '#f0e6cc', '#cdbd98', name='whisker', step=.013)


def winter_wolf(turn):
    coat, pale, deep = '#5d6c88', '#d3dbe4', '#1e2740'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .6, -1.75), (1.85, .95, 1.45)), coat, .1, .62)
        c.add(rod(p, (0, .35, .0), (0, .35, -1.4), .92, 1.2), coat, .35, .6)
        c.add(egg(p, (0, .05, .42), (.84, .85, .7)), coat, .3, .2)
        c.add(egg(m, (.66, .0, .05), (.44, .42, .5)), pale, .25, .46)
        c.add(rod(p, (0, -.55, .34), (0, -1.5, .16), .4, .24), pale, .26, .06)
        c.add(egg(m, (.13, -1.44, .04), (.16, .24, .17)), pale, .1, .04)
        c.add(rod(p, (0, -.35, -.3), (0, -1.2, -.58), .34, .17), pale, .16, .1)
        c.cut(egg(p, (0, -1.15, -.18), (.24, .72, .17)), '#2a0508', .06, 0)
        c.add(egg(p, (0, -1.0, -.36), (.14, .5, .07)), '#a83a48', .05)
        for k in range(8):
            t = k / 7
            c.add(egg(m, (.5 + .16 * t, .2 + .08 * t, .9 + .8 * t), (.29 * (1 - t) + .05, .13, .2)), coat, .1, .12)
        for k in range(7):
            t = k / 6
            c.cut(egg(m, (.51 + .15 * t, .05 + .08 * t, .95 + .56 * t), (.17 * (1 - t) + .02, .1, .13)), '#2b2236', .05, .1)
        c.add(rod(m, (.1, -.78, .7), (.56, -.52, .92), .12, .09), deep, .1, .13)
        c.eye((.34, -.66, .58), .12, deep, .7)
        c.stain((0, -.9, .8), (.16, .8, .42), deep, 1.2)
        c.stain((.22, -1.15, .32), (.05, .3, .06), deep, .7)
        c.add(egg(p, (0, -1.74, .24), (.16, .12, .12)), '#07080c', .05)
        c.stain((0, -.4, -1.3), (.7, .9, .7), pale, .9)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone * .8, tone_material('skin', .4, .3)), turn)
    fur(points, faces, clay, turn, away_from((0, -1.6, .3), .5), 170000, thick=.009, clump=.7)
    for side in (-1, 1):
        ball((side * .34, -.66, .58), .12, turn, '#28d4ff', look=(side * .2, -1, 0), glow=8)
    teeth = fang((.15, -1.52, .0), (.17, -1.58, -.36), .06, (0, -.03, 0)) + fang((.12, -1.3, -.5), (.13, -1.4, -.18), .05)
    teeth += fang((.05, -1.64, .0), (.05, -1.66, -.12), .03) + fang((.05, -1.36, -.5), (.05, -1.4, -.38), .028)
    for k in range(4):
        teeth += fang((.2 + k * .012, -1.32 + k * .15, -.03), (.21 + k * .012, -1.34 + k * .15, -.19), .042)
        teeth += fang((.15 + k * .02, -1.12 + k * .14, -.42), (.16 + k * .02, -1.15 + k * .14, -.27), .038)
    solid(both_sides(teeth), turn, '#f5efdc', '#a68f5e')
    spots = []
    for k in range(9):
        side = -1 if k % 2 else 1
        x = side * (.75 + k * .1)
        spots.append(((x, .3, .1 - k * .13), (x * 1.25 + side * .1, .3, .75 - k * .13 + kit.rand(-.15, .2)), kit.rand(.07, .13)))
    shards(spots, turn)


def chunks(blocks, turn, colors=('#04122e', '#134a86', '#58a8dc'), name='block'):
    """Rough blocks of ice: (middle, size, tilt)."""
    from scipy.spatial import ConvexHull
    points, tones = [], []
    for middle, size, tilt in blocks:
        way = kit.rng.normal(size=(17, 3))
        way /= np.abs(way).max(1)[:, None] ** .75 * np.linalg.norm(way, axis=1)[:, None] ** .25
        spots = way * np.array(size) * kit.rng.uniform(.86, 1.06, (17, 1))
        a, b = math.cos(tilt), math.sin(tilt)
        spots = spots @ np.array([[a, 0, b], [0, 1, 0], [-b, 0, a]]) + np.array(middle)
        hull = ConvexHull(spots)
        for face, plane in zip(hull.simplices, hull.equations):
            corners = spots[face]
            if np.dot(np.cross(corners[1] - corners[0], corners[2] - corners[0]), plane[:3]) < 0:
                corners = corners[::-1]
            points.append(corners)
            t = np.clip(.42 + plane[2] * .3 - plane[0] * .1 + kit.rand(-.16, .16), 0, 1)
            tones.append(tint(colors[0]) * (1 - t) ** 2 + tint(colors[1]) * 2 * t * (1 - t) + tint(colors[2]) * t * t)
    count = len(points)
    put(toned(name, np.concatenate(points), np.arange(count * 3).reshape(-1, 3), np.repeat(tones, 3, 0), tone_material(name, .18, .5), smooth=False), turn)


def ice_golem(turn):
    def pair(x, y, z, size, tilt=0):
        return [((x, y, z), size, tilt), ((-x, y, z), size, -tilt)]
    chunks([((0, .5, -1.75), (1.0, .7, .8), 0), ((0, .55, -.75), (.85, .5, .8), 0), ((0, .1, .35), (.72, .7, .8), 0), ((0, -.35, -.62), (.6, .5, .3), .05), ((0, -.62, .72), (.62, .3, .24), .04)]
           + pair(1.25, .3, -1.05, (.72, .65, .62), .4) + pair(.75, .1, -1.75, (.6, .6, .6)) + pair(1.7, .2, -1.75, (.5, .5, .6), .2)
           + pair(.46, -.5, .02, (.27, .3, .24), .2) + pair(.62, -.1, .55, (.3, .4, .5), .1), turn)
    # A heavy brow, a blunt nose and a cracked jaw over a blue glow.
    chunks(pair(.36, -.95, .47, (.38, .24, .13), -.4) + [((0, -.98, .1), (.14, .16, .26), 0), ((0, -.92, -.62), (.46, .22, .2), 0)] + pair(.44, -.82, -.32, (.2, .22, .3), .3), turn, ('#08234e', '#1f66ac', '#86cdf0'))
    for side in (-1, 1):
        ball((side * .32, -.82, .24), .1, turn, '#1fa8ff', look=(side * .1, -1, 0), glow=3.2, wide=3, pupil='none')
    solid([(np.array((-.34, -.9, -.29)), np.array((.34, -.9, -.29)), .07, .07)], turn, '#050a18', '#050a18', name='gap')
    shards([((x, -1.02, -.18), (x, -1.06, -.36 - .07 * (k % 2)), .06) for k, x in enumerate(np.linspace(-.3, .3, 6))]
           + [((x, -1.02, -.45), (x, -1.06, -.27), .055) for x in np.linspace(-.24, .24, 5)], turn)
    spikes = []
    for k in range(-4, 5):
        spikes.append(((k * .16, .15, .85 - abs(k) * .06), (k * .3, .2, 1.95 - abs(k) * .2 - .2 * (k % 2)), .17 - abs(k) * .012))
    for side in (-1, 1):
        for k in range(7):
            x = side * (.85 + k * .17)
            spikes.append(((x, .25, -.75 - k * .07), (x + side * (.12 + k * .06), .15, .45 - abs(k - 2) * .17 - .12 * (k % 2)), .15))
    shards(spikes, turn)


def mammoth(turn):
    coat, pale, skin = '#5a3420', '#a06a3c', '#5b4a48'

    def shape(p):
        c = Clay(p)
        m = c.m
        c.add(egg(p, (0, .7, -1.6), (1.95, 1.0, 1.6)), coat, .1, .8)
        c.add(egg(p, (0, .3, .35), (.95, .9, .95)), coat, .35, .5)
        c.add(egg(p, (0, .25, 1.15), (.6, .62, .5)), coat, .3, .5)
        c.add(egg(m, (1.02, .4, .15), (.32, .16, .5)), coat, .12, .35)
        c.add(egg(m, (.55, -.25, -.3), (.42, .5, .5)), coat, .25, .45)
        spine = [(0, -.45, .25), (0, -.95, -.05), (0, -1.12, -.55), (0, -1.1, -1.1), (.06, -1.15, -1.6), (.22, -1.3, -2.0)]
        for i in range(5):
            c.add(rod(p, spine[i], spine[i + 1], .46 - i * .065, .4 - i * .06), skin, .12, .07 if i < 2 else 0)
        rings = np.sin(p[..., 2] * 30 + p[..., 1] * 8) * .016 * (p[..., 1] < -.7)
        c.d = c.d + rings
        c.tone *= (1 - 14 * np.clip(rings, 0, .02))[..., None]
        c.add(rod(m, (.2, -.6, .62), (.68, -.35, .66), .15, .12), coat, .12, .2)
        c.eye((.47, -.5, .4), .12, '#33201a', .5)
        c.stain((0, -.6, .95), (.5, .8, .3), pale, .9)
        return c
    points, faces, clay = carve_mesh(shape)
    put(toned('skin', points, faces, clay.tone, tone_material('leather', .5, .9)), turn)
    fur(points, faces, clay, turn, away_from((0, -.9, .9), 1.3), 170000, thick=.0095, clump=.75, lift=.2, tip=1.7)
    for side in (-1, 1):
        ball((side * .47, -.5, .4), .12, turn, '#ff9a1c', look=(side * .25, -1, 0), glow=6)
    path = [np.array(q, float) for q in ((.42, -.75, -.35), (.72, -1.1, -.85), (1.12, -1.35, -1.2), (1.55, -1.45, -1.15), (1.82, -1.45, -.7), (1.8, -1.4, -.15), (1.62, -1.35, .25))]
    # A smooth line through the points of the tusk.
    fine = [np.array([np.interp(t, range(7), [q[i] for q in path]) for i in range(3)]) for t in np.linspace(0, 6, 28)]
    for _ in range(4):
        fine = [fine[0]] + [(fine[i - 1] + fine[i] * 2 + fine[i + 1]) / 4 for i in range(1, 27)] + [fine[-1]]
    tusk = [(fine[i], fine[i + 1], .19 * (1 - i / 27) ** .55 + .01, .19 * (1 - (i + 1) / 27) ** .55 + .01) for i in range(27)]
    solid(both_sides(tusk), turn, '#f0e6c8', '#80683e', name='tusk', rings=50)


FOES = {
    'penguin': (penguin, .5, 0, (-17, -16, 17, 18)),
    'seal': (seal, .5, 0, (-14, -14, 18, 18)),
    'snow_fox': (snow_fox, .42, 0, (-19, -21, 19, 17)),
    'snowy_owl': (snowy_owl, .22, 0, (-18, -16, 18, 20)),
    'snowman': (snowman, .2, 0, (-20, -21, 20, 19)),
    'polar_bear': (polar_bear, .42, 0, (-18, -16, 17, 19)),
    'walrus': (walrus, .25, 0, (-17, -15, 17, 19)),
    'winter_wolf': (winter_wolf, .42, 0, (-19, -21, 19, 17)),
    'ice_golem': (ice_golem, .28, 0, (-20, -20, 20, 20)),
    'mammoth': (mammoth, .25, 0, (-20, -19, 23, 24)),
    'yeti': (yeti, .16, 0, (-20, -22, 20, 18)),
}


def main(names):
    for name in names or FOES:
        build, yaw, nod = FOES[name][:3]
        studio()
        reseed(21)
        lights()
        # Turn the head to one side and tip it a little.
        build(place(0, 0, 0, yaw, nod))
        rough = Path(tempfile.gettempdir()) / f'{name}.png'
        box = FOES[name][3] if len(FOES[name]) > 3 else (-20, -21, 20, 19)
        pixels, samples = (360, 12) if DRAFT else (800, 40)
        shoot(rough, box, pixels / (box[2] - box[0]), samples, front=True)
        finish(rough, name)
        print(name, 'painted', flush=True)


if __name__ == '__main__':
    main([name for name in sys.argv[1:] if name in FOES])
