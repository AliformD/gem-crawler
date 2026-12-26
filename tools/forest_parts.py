"""Shared parts for painting enemy portraits: carving, bark, fur, leaves and glow.

A portrait is carved as a solid, coloured point by point, rendered with Blender
and then finished with the same brush as the village (see paint_kit.py).
The camera looks along +y, x runs right and z runs up. A picture shows 4 by 4 units.
"""
import tempfile
from pathlib import Path

import cv2
import paint_kit as kit
from paint_faces import carve, egg, locks, melt, rod
from paint_kit import TAU, Vector, bpy, math, np, paint, rand, reseed, rgb, tone_material, toned
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage.measure import marching_cubes

LATTICE = np.random.default_rng(3).uniform(-1, 1, (32, 32, 32)).astype(np.float32)
SIZE = 320


def color(code):
    return np.array(rgb(code)[:3])


def noise(p, scale, octaves=4, shift=0.0):
    """Smooth 3D noise from about -1 to 1."""
    total, share = 0, 1
    for _ in range(octaves):
        spot = np.moveaxis(np.asarray(p) * scale + shift, -1, 0)
        whole = np.floor(spot)
        part = spot - whole
        total = total + share * map_coordinates(LATTICE, whole + part * part * (3 - 2 * part), order=1, mode='grid-wrap')
        scale, share, shift = scale * 2.03, share * .5, shift + 7.7
    return total


def space(low=(-2.1, -1.5, -2.6), high=(2.1, 1.5, 2.1), step=.036):
    axes = [np.arange(a, b, step, dtype=np.float32) for a, b in zip(low, high)]
    return np.stack(np.meshgrid(*axes, indexing='ij'), -1)


def both(p):
    """The same space folded in the middle, so one shape makes a left and a right."""
    fold = p.copy()
    fold[..., 0] = np.abs(fold[..., 0])
    return fold


class Shape:
    """A carved solid with its points, normals and how sharp or hollow each spot is."""

    def __init__(self, field, p):
        field = field.astype(np.float32)
        for axis in range(3):   # close the cut faces
            edge = [slice(None)] * 3
            for end in (0, -1):
                edge[axis] = end
                field[tuple(edge)] = np.maximum(field[tuple(edge)], .5)
        low, step = p[0, 0, 0], float(p[1, 0, 0, 0] - p[0, 0, 0, 0])
        points, faces, _, _ = marching_cubes(field, 0)
        self.faces = faces[:, ::-1]
        at = points.T
        self.points = points * step + low
        read = lambda layer: map_coordinates(layer, at, order=1)
        normals = np.stack([read(layer) for layer in np.gradient(field)], -1)
        self.normals = normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-6)
        self.edge = read(gaussian_filter(field, 2.2)) / step + read(gaussian_filter(field, 5)) / step * .5
        self.tones = np.full((len(points), 3), .3)

    def dye(self, tone, mask=1.0):
        mask = np.clip(np.broadcast_to(mask, len(self.points)), 0, 1)[:, None]
        tone = color(tone) if isinstance(tone, str) else tone
        self.tones = self.tones * (1 - mask) + tone * mask
        return self

    def mottle(self, dark, middle, light, scale=1.6, wear=.5):
        """Base colours: patches, dark hollows and pale worn edges."""
        n = noise(self.points, scale) * .5 + .5
        self.dye(dark).dye(middle, n * 1.7).dye(light, (n - .55) * 1.6)
        self.dye(color(dark) * .35, -self.edge * .55)
        self.dye(light, self.edge * wear)
        return self

    def near(self, spot, r, mirror=True):
        q = self.points.copy()
        if mirror:
            q[:, 0] = np.abs(q[:, 0])
        return np.exp(-((q - spot) ** 2).sum(1) / r ** 2)

    def pick(self, count, mask):
        """Random points on the surface, more where the mask is high."""
        share = np.clip(mask, 0, None).astype(float)
        picked = kit.rng.choice(len(self.points), count, p=share / share.sum())
        return self.points[picked], self.normals[picked]

    def put(self, material):
        put(toned('part', self.points, self.faces, self.tones, material))


def visage(p, wide=.7, jaw=.3, eye=(.27, -.66, .04), stern=.06, nose=.075, lips=.045):
    """A slim face with room for eyeballs. Returns the head without ears."""
    q = both(p)
    d = melt(egg(p, (0, .15, .4), (wide, .92, .86)), egg(p, (0, -.14, -.26), (wide * .8, .64, .72)), .24)
    d = melt(d, egg(p, (0, -.4, -.76), (jaw, .32, .24)), .3)
    d = melt(d, egg(q, (wide * .6, -.48, -.2), (.17, .18, .1)), .24)
    x, y, z = eye
    d = melt(d, rod(q, (.05, -.72, z + .17), (x + .22, -.54, z + .2 + stern), .07, .05), .12)
    d = carve(d, egg(q, (x, y - .26, z), (.23, .21, .13)), .12)
    d = melt(d, rod(p, (0, -.7, .16), (0, -.94, -.28), .045, nose), .1)
    d = melt(d, egg(q, (nose * .85, -.86, -.31), (nose * .55, .07, .045)), .05)
    d = melt(d, rod(q, (0, -.79, -.535), (.2, -.66, -.565), lips, .012), .05)
    d = melt(d, rod(q, (0, -.78, -.625), (.17, -.66, -.6), lips * 1.2, .012), .05)
    d = carve(d, rod(q, (0, -.86, -.58), (.23, -.69, -.572), .008, .004), .025)
    ball = np.sqrt(((q - (x, y, z)) ** 2).sum(-1))
    slope = (q[..., 0] - x) * (.2 + stern)
    lid = np.maximum(ball - .168, -np.maximum(q[..., 2] - z - .05 - slope, z - .045 + slope * .5 - q[..., 2]))
    d = melt(d, lid, .03)
    return melt(d, rod(p, (0, .25, -.6), (0, .3, -2.6), .3, .38), .18)


def hair_cap(p, tones, wide=.7, brow=.62, streaks=26):
    """Combed hair close to the skull, open around the face."""
    q = both(p)
    d = egg(p, (0, .2, .38), (wide + .13, 1.02, 1.0))
    d = carve(d, egg(p, (0, -1.0, brow - 1.0), (wide * .98, .95, 1.0)), .05)
    d = np.maximum(d, -.75 - p[..., 2])
    comb = np.sin(np.arctan2(q[..., 0], p[..., 2] + .6) * streaks + noise(p, 1.5, 2) * 2 + p[..., 1] * 5)
    return Shape(d + comb * .025, p).mottle(*tones, 2, .5)


def pointed_ears(p, d, wide=.74, long=.85, up=.5):
    q = both(p)
    ear = rod(q, (wide * .92, .05, .0), (wide + long * .75, .25, up), .17, .015)
    ear = np.maximum(ear, np.abs(q[..., 1] - .05 - (q[..., 0] - wide) * .25) - .075)
    ear = carve(ear, rod(q, (wide + .06, -.1, .04), (wide + long * .5, .06, up * .64), .1, .01), .04)
    return melt(d, ear, .05)


def face_paint(shape, eye=(.27, -.66, .04), lips='#8c3b3f', blush='#a8503e', lid='#2a1626', brow='#1c1310'):
    base = shape.tones.copy()
    shape.dye(color(blush), shape.near((.4, -.55, -.28), .2) * .3 + shape.near((0, -.95, -.3), .1) * .3)
    shape.dye(color(lips), (np.exp(-(shape.points[:, 0] / .19) ** 4 - ((shape.points[:, 2] + .585) / .06) ** 4) * (shape.points[:, 1] < -.4)) * .9)
    shape.dye(color(lid), shape.near((eye[0], eye[1] - .14, eye[2]), .19) * .5)
    x, z = np.abs(shape.points[:, 0]), shape.points[:, 2]
    arch = eye[2] + .17 + (x - .1) * .3
    shape.dye(color(brow), np.exp(-((z - arch) / .035) ** 2) * (x > .09) * (x < .52) * (shape.points[:, 1] < -.35))
    return shape


def put(mesh):
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))


def smooth(path, more=3):
    """The same path with rounded bends."""
    path = np.asarray(path, float)
    t = np.linspace(0, len(path) - 1, len(path) * more)
    k = np.clip(t.astype(int), 0, len(path) - 2)
    f = (t - k)[:, None]
    a, b, c, d = (path[np.clip(k + i, 0, len(path) - 1)] for i in (-1, 0, 1, 2))
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def strands(paths, tone, thick, material, more=3):
    if more > 1:
        paths = [smooth(path, more) for path in paths]
    put(toned('strands', *locks(paths, tone, thick), material))


def fur(shape, count, mask, tone, long=.4, thick=.05, flow=(0, 0, -1), lift=.5, material=None):
    points, normals = shape.pick(count, mask)
    paths = []
    for a, n in zip(points, normals):
        way = n * lift + np.array(flow) + kit.rng.normal(0, .18, 3)
        way /= np.linalg.norm(way)
        size = long * rand(.6, 1.25)
        paths.append([a - n * .04, a + n * .05 + way * size * .35, a + n * .04 + way * size * .7 + (0, 0, -.06 * size), a + way * size + (0, 0, -.2 * size)])
    strands(paths, tone, thick, material, 1)


def leaves(points, ways, tones, size, material, curl=.25):
    """Pointed, folded leaves. Every leaf grows from its point along its way."""
    verts, faces, colors = [], [], []
    for a, way in zip(points, ways):
        way = np.asarray(way, float) + kit.rng.normal(0, .3, 3)
        way /= np.linalg.norm(way)
        side = np.cross(way, (0, -1, .35) + kit.rng.normal(0, .35, 3))
        side /= np.linalg.norm(side)
        up = np.cross(side, way)
        s, base = size * rand(.6, 1.3), len(verts)
        tone = color(tones[kit.rng.integers(len(tones))]) * rand(.6, 1.5)
        rows = ((.0, .03), (.25, .3), (.55, .34), (.8, .18), (1, .01))
        for far, wide in rows:
            spine = a + way * s * far - up * curl * s * far ** 2
            verts += [spine - side * s * wide + up * s * wide * .35, spine, spine + side * s * wide + up * s * wide * .35]
            colors += [tone * 1.15, tone * .55, tone]
        for k in range(len(rows) - 1):
            i = base + k * 3
            faces += [(i, i + 1, i + 4, i + 3), (i + 1, i + 2, i + 5, i + 4)]
    put(toned('leaves', verts, faces, colors, material, smooth=False))


def rope(path, thick, tones, material, thorns=0, sides=9, wobble=.12):
    """A vine, root or horn along a path, thinner towards its end unless `thick` is a list."""
    path = np.asarray(path, float)
    line = smooth(path, 7)
    t = np.linspace(0, len(path) - 1, len(line))
    radii = np.interp(t, np.linspace(0, len(path) - 1, len(thick)), thick) if hasattr(thick, '__len__') else np.linspace(thick, thick * .25, len(t))
    dark, light = color(tones[0]), color(tones[1])
    verts, faces, colors = [], [], []
    for i, spot in enumerate(line):
        way = Vector(line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        turn = np.array(way.to_track_quat('Z', 'Y').to_matrix())
        for s in range(sides):
            angle = TAU * s / sides + i * .12
            out = turn @ np.array([math.cos(angle), math.sin(angle), 0])
            grain = math.sin(angle * 3 + i * .5)
            verts.append(spot + out * radii[i] * (1 + wobble * grain + rand(-.05, .05)))
            colors.append(dark + (light - dark) * np.clip(.4 + grain * .35 + out[2] * .3 - out[0] * .1, 0, 1))
        if i:
            faces += [((i - 1) * sides + s, (i - 1) * sides + (s + 1) % sides, i * sides + (s + 1) % sides, i * sides + s) for s in range(sides)]
    for _ in range(thorns):
        i = kit.rng.integers(2, len(line) - 2)
        way = line[i + 1] - line[i - 1]
        out = np.cross(way, kit.rng.normal(size=3))
        out /= np.linalg.norm(out)
        spike(verts, faces, colors, line[i] + out * radii[i] * .6, out + way / np.linalg.norm(way) * .5, radii[i] * 2.6 + .03, radii[i] * .7, dark, color('#c9a878'))
    if thorns:   # thorns are triangles, so the vine must be too
        faces = [tri for f in faces if len(f) == 4 for tri in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))] + [f for f in faces if len(f) == 3]
    put(toned('rope', verts, faces, colors, material))
    return line


def spike(verts, faces, colors, root, way, tall, wide, dark, light):
    way = np.asarray(way, float) / np.linalg.norm(way)
    side = np.cross(way, (.3, .5, .81))
    side /= np.linalg.norm(side)
    up = np.cross(way, side)
    base = len(verts)
    for s in range(6):
        verts.append(root + (side * math.cos(TAU * s / 6) + up * math.sin(TAU * s / 6)) * wide)
        colors.append(dark)
    verts.append(root + way * tall)
    colors.append(light)
    faces += [(base + s, base + (s + 1) % 6, base + 6) for s in range(6)]


def eyeball(spot, r, iris, material, slit=False, white='#d8cfae', aim=(0, -1, 0)):
    p = space((-1.2,) * 3, (1.21,) * 3, .06)
    ball = Shape(np.sqrt((p ** 2).sum(-1)) - 1, p)
    aim = np.array(aim) / np.linalg.norm(aim)
    side = np.cross(aim, (0, 0, 1))
    side /= np.linalg.norm(side)
    x, z = ball.points @ side, ball.points @ np.cross(side, aim)
    off = np.hypot(x, z) + (ball.points @ aim < 0) * 9
    ball.dye(white).dye(color(iris) * .4, (.66 - off) * 9).dye(iris, (.56 - off) * 9).dye('#050406', (.24 - (np.hypot(x * 2.6, z * .55) if slit else off)) * 12)
    ball.dye('#ffffff', (.13 - np.hypot(x + .2, z - .25)) * 14)
    ball.points = ball.points * r + np.array(spot)
    ball.put(material)


def glow_ball(spot, r, tone, power=5):
    mat = bpy.data.materials.new('glow')
    mat.use_nodes = True
    skin = mat.node_tree.nodes['Principled BSDF']
    skin.inputs['Base Color'].default_value = rgb(tone)
    skin.inputs['Emission Color'].default_value = rgb(tone)
    skin.inputs['Emission Strength'].default_value = power
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=spot, segments=20, ring_count=12)
    item = bpy.context.object
    item.scale = r if hasattr(r, '__len__') else (r, r, r)
    item.data.materials.append(mat)
    item.data.shade_smooth()


def stage(key='#ffe2b8', rim='#6fd8c0', power=3.0):
    """Warm light from the upper left, colour from behind on the right."""
    scene = kit.studio()
    for item in list(scene.collection.objects):
        bpy.data.objects.remove(item)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = .42
    for tone, strength, size, aim in ((key, power, .4, (.55, .8, -.75)), (rim, 4.2, .2, (-.9, -.35, -.35)), (rim, 1.4, .2, (.95, -.4, .15))):
        light = bpy.data.lights.new('sun', 'SUN')
        light.color, light.energy, light.angle = rgb(tone)[:3], strength, size
        item = bpy.data.objects.new('sun', light)
        item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(item)
    return {
        'skin': tone_material('skin', .42, .25, .12), 'bark': tone_material('bark', .75, 1), 'hair': tone_material('hair', .5, 0),
        'cloth': tone_material('cloth', .85, .35), 'leaf': tone_material('leaf', .5, .1), 'wet': tone_material('wet', .12, 0), 'metal': tone_material('metal', .3, .1),
    }


def shoot(glows=(), samples=40, brush=2, middle=(0, -.1), turn=.0, zoom=1.0):
    """Render the portrait and return it as a painted picture with a clear background."""
    rough = Path(tempfile.gettempdir()) / f'foe-{id(glows)}.png'
    done = rough.with_suffix('.webp')
    x, z = middle
    around = kit.place(turn=turn, scale=zoom)
    bpy.context.view_layer.update()   # so that scaled eyes keep their size
    for item in bpy.context.scene.collection.objects:
        if item.type == 'MESH':
            item.matrix_world = around @ item.matrix_world
    kit.shoot(rough, ((x - 2) * 10, (-z - 2) * 10, (x + 2) * 10, (2 - z) * 10), SIZE * 2 / 40, samples, front=True)
    paint(rough, done, brush=brush, ink=.6, quality=100)
    picture = cv2.imread(str(done), cv2.IMREAD_UNCHANGED).astype(np.float32)
    if picture.shape[2] == 3:
        picture = np.dstack([picture, np.full(picture.shape[:2], 255, np.float32)])
    rows, cols = np.mgrid[0:SIZE * 2, 0:SIZE * 2]
    for spot, r, tone, power in glows:
        gx, _, gz = around @ Vector(spot)
        r *= zoom
        off = np.hypot(cols - (gx - x + 2) * SIZE / 2, rows - (2 - gz + z) * SIZE / 2) / (r * SIZE / 2)
        light = (np.exp(-off * off) * .7 + np.exp(-off * 1.6) * .5)[..., None] * power
        tone = np.array([int(tone[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
        share = picture[..., 3:] / 255
        reach = np.clip(light, 0, 1)
        full = share + reach * (1 - share)
        body = (picture[..., :3] * share + tone * reach * (1 - share)) / np.maximum(full, 1e-3)
        picture = np.dstack([255 - (255 - body) * (1 - tone / 255 * np.clip(light, 0, 1) * share), full * 255])
    # The bust fades out at the bottom and the sides instead of being cut off.
    fade = np.clip((SIZE * 2 - 4 - rows) / 46 + noise(np.dstack([cols, rows, cols * 0]) / 22, 1, 3) * .35, 0, 1)
    fade = fade * np.clip(np.minimum(cols, SIZE * 2 - 1 - cols) / 14, 0, 1) * np.clip(rows / 12, 0, 1)
    picture[..., 3] *= fade
    solid = picture[..., 3:] / 255
    small = cv2.resize(np.dstack([picture[..., :3] * solid, picture[..., 3]]), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    small[..., :3] /= np.maximum(small[..., 3:] / 255, 1e-3)
    for extra in (rough, done):
        extra.unlink()
    return small.clip(0, 255).astype(np.uint8)
