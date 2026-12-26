"""Paints the portraits of World 3 into styles/foes/.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_sea.py            # all of them
    python tools/paint_sea.py eel shark  # only these

Every creature is carved like clay, coloured point by point, lit from the
front with a cold light behind it, and then painted over.
"""
import sys
import tempfile
from pathlib import Path

import cv2
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

import paint_faces as people
import paint_kit as kit
from paint_kit import TAU, Vector, bpy, math, np, paint, place, rand, reseed, rgb, tone_material, toned

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
TRY = Path(tempfile.gettempdir()) / 'sea'
SIZE = 320
NIGHT = (26, 5, 2)   # The dark behind the other monsters, as blue, green, red.
STEP = .023


def ink(code):
    return np.array(rgb(code)[:3])


def blend(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


# ── CLAY ──────────────────────────────────────────────
class Clay:
    """A lump that grows by adding eggs and rods. `both` works on both sides."""

    def __init__(self, low=(-1.75, -1.5, -1.75), high=(1.75, 1.3, 1.75), step=STEP):
        self.low, self.step = low, step
        axes = [np.arange(a, b, step, dtype=np.float32) for a, b in zip(low, high)]
        self.p = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
        self.m = self.p.copy()
        self.m[..., 0] = np.abs(self.m[..., 0])
        self.d = np.full(self.p.shape[:3], 9, np.float32)

    def egg(self, middle, size, both=False):
        q = ((self.m if both else self.p) - np.float32(middle)) / np.float32(size)
        return (np.sqrt((q * q).sum(-1)) - 1) * min(size)

    def rod(self, a, b, ra, rb=None, both=False):
        a, b = np.float32(a), np.float32(b)
        p = self.m if both else self.p
        t = np.clip(((p - a) @ (b - a)) / float((b - a) @ (b - a)), 0, 1)
        q = p - a - t[..., None] * (b - a)
        return np.sqrt((q * q).sum(-1)) - (ra + ((ra if rb is None else rb) - ra) * t)

    def add(self, shape, k=.1):
        self.d = people.melt(self.d, shape, k).astype(np.float32)
        return self

    def cut(self, shape, k=.05):
        self.d = people.carve(self.d, shape, k).astype(np.float32)
        return self

    def mesh(self):
        d = self.d
        d[0], d[-1], d[:, 0], d[:, -1], d[:, :, 0], d[:, :, -1] = 1, 1, 1, 1, 1, 1
        points, faces, normals, _ = marching_cubes(d, 0)
        slope = np.stack([map_coordinates(g, points.T, order=1) for g in np.gradient(d)], -1)
        slope /= np.maximum(np.linalg.norm(slope, axis=1, keepdims=True), 1e-6)
        return points * self.step + np.array(self.low), faces[:, ::-1], slope


def noise(points, size, seed=1, octaves=3):
    """Soft lumps between 0 and 1."""
    total, weight = 0, 0
    for k in range(octaves):
        lump = np.random.default_rng(seed + k).uniform(0, 1, (24, 24, 24))
        total = total + map_coordinates(lump, (points / size * 2 ** k + 7.3).T, order=1, mode='grid-wrap') / 2 ** k
        weight += 1 / 2 ** k
    return total / weight


def plates(points, size, seed=1):
    """Splits a skin into scales. Gives the distance to the nearest seam and a shade per scale."""
    pick = np.random.default_rng(seed)
    order = pick.permutation(len(points))[:60000]
    kept, cells = [], {}
    for i in order:
        spot = points[i]
        home = tuple((spot // size).astype(int))
        near = [kept[j] for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1) for j in cells.get((home[0] + a, home[1] + b, home[2] + c), ())]
        if all(((spot - q) ** 2).sum() > size * size * .72 for q in near):
            cells.setdefault(home, []).append(len(kept))
            kept.append(spot)
    far, which = cKDTree(np.array(kept)).query(points, k=2)
    return np.clip((far[:, 1] - far[:, 0]) / size / .5, 0, 1), pick.uniform(0, 1, len(kept))[which[:, 0]]


def near(points, spot, r, both=True):
    q = points.copy()
    if both:
        q[:, 0] = np.abs(q[:, 0])
    return np.exp(-((q - np.array(spot)) ** 2).sum(1) / r ** 2)


# ── A SCENE ───────────────────────────────────────────
class Scene:
    def __init__(self, turn=0.0, lift=0.0, scale=1.0):
        kit.studio()
        scene = bpy.context.scene
        world = scene.world.node_tree.nodes['Background'].inputs
        world[0].default_value, world[1].default_value = rgb('#5a68a8'), .55
        for item in list(scene.collection.objects):
            bpy.data.objects.remove(item)
        self.at = place(0, 0, 0, turn, lift, scale=scale)
        self.sun('#ffe6c4', 4.2, (.55, .8, -.75), .08)
        self.sun('#5fa8ff', 7.0, (-.85, -.62, -.35), .1)
        self.sun('#4fd0ff', 3.2, (.9, -.5, -.1), .1)
        self.skins = {}

    def sun(self, color, power, aim, soft):
        light = bpy.data.lights.new('sun', 'SUN')
        light.color, light.energy, light.angle = rgb(color)[:3], power, soft
        item = bpy.data.objects.new('sun', light)
        item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.collection.objects.link(item)

    def lamp(self, spot, color, power, size=.15):
        kit.lamp(*(self.at @ Vector(spot)), color, power, size)

    def put(self, points, faces, tones, skin='wet', where=None):
        rough, bump, glow = {'wet': (.28, .12, .08), 'shell': (.42, .4, 0), 'dry': (.62, .3, .05), 'eye': (.06, 0, 0),
                             'bone': (.3, .12, .1), 'cloth': (.8, .3, 0), 'gold': (.25, .15, 0)}[skin]
        mat = self.skins.get(skin) or tone_material('sea-' + skin, rough, bump, glow)
        if skin == 'gold':
            mat.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .8
        self.skins[skin] = mat
        self._link(toned(skin, points, faces, tones, mat), where)

    def shine(self, points, faces, color, power=3.0, clear=0.0, where=None, edge=False):
        """Something that glows. With `clear` you can look through it."""
        mat = bpy.data.materials.new('shine')
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        out, light = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeEmission')
        light.inputs[0].default_value, light.inputs[1].default_value = rgb(color), power
        last = light.outputs[0]
        if clear:
            both, glass = nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeBsdfTransparent')
            facing, spread = nodes.new('ShaderNodeLayerWeight'), nodes.new('ShaderNodeMapRange')
            facing.inputs[0].default_value = .45
            spread.inputs['To Min'].default_value, spread.inputs['To Max'].default_value = 1 - clear, 1 if edge else 1 - clear
            links.new(facing.outputs['Facing'], spread.inputs['Value'])
            links.new(spread.outputs[0], both.inputs[0])
            links.new(glass.outputs[0], both.inputs[1])
            links.new(last, both.inputs[2])
            last = both.outputs[0]
        links.new(last, out.inputs[0])
        mesh = bpy.data.meshes.new('shine')
        mesh.from_pydata(np.asarray(points).tolist(), [], [tuple(map(int, f)) for f in faces])
        mesh.materials.append(mat)
        mesh.shade_smooth()
        self._link(mesh, where)

    def _link(self, mesh, where):
        item = bpy.data.objects.new(mesh.name, mesh)
        item.matrix_world = self.at @ where if where is not None else self.at
        bpy.context.scene.collection.objects.link(item)

    # Parts most creatures share.
    def eye(self, spot, r, iris, pupil='round', look=(0, -1, 0), glow=0.0, white='#d9d3b8'):
        ball = Clay((-1.1, -1.1, -1.1), (1.1, 1.1, 1.1), .05)
        points, faces, _ = ball.add(ball.egg((0, 0, 0), (1, 1, 1)), 0).mesh()
        aim = np.array(look, float)
        aim /= np.linalg.norm(aim)
        side = np.cross(aim, (0, 0, 1))
        side /= np.linalg.norm(side)
        up = np.cross(side, aim)
        x, z, front = points @ side, points @ up, points @ aim
        off = np.where(front > 0, np.hypot(x, z), 9)
        tones = np.repeat(ink(white)[None], len(points), 0)
        ring = ink(iris)
        streak = .75 + .5 * noise(np.stack([np.arctan2(x, z) * 2, off, off], -1), .3, 3)
        tones = np.where((off < .74)[:, None], ring * (streak * (.45 + 1.1 * np.clip(.5 - z, 0, 1)))[:, None], tones)
        tones = np.where(((off > .66) & (off < .78))[:, None], ring * .12, tones)
        hole = {'round': off < .32, 'slit': (np.abs(x) < .13 * np.sqrt(np.clip(1 - (z / .68) ** 2, 0, 1))) & (front > 0),
                'bar': (np.abs(z + .05) < .16 * np.sqrt(np.clip(1 - (x / .56) ** 2, 0, 1))) & (front > 0)}[pupil]
        tones = np.where(hole[:, None], .004, tones)
        self.put(points * r + np.array(spot), faces, tones, 'eye')
        if glow:
            self.shine(points * r * 1.03 + np.array(spot), faces, iris, glow, .72, edge=False)
        glint = np.array(spot) + (aim * .93 + up * .4 - side * .32) * r
        self.shine(points * r * .13 + glint, faces, '#ffffff', 4)

    def spikes(self, roots, ways, long, thick, dark, light, skin='bone', bend=(0, 0, 0)):
        points, faces, tones = [], [], []
        dark, light = ink(dark), ink(light)
        for root, way, h, r in zip(roots, ways, np.broadcast_to(long, len(roots)), np.broadcast_to(thick, len(roots))):
            turn = Vector(way).to_track_quat('Z', 'Y').to_matrix()
            base = len(points)
            for i, (t, w) in enumerate(((-.15, 1.05), (.2, .92), (.5, .66), (.8, .3), (1, .03))):
                for k in range(9):
                    points.append(Vector(root) + turn @ Vector((math.cos(TAU * k / 9) * r * w, math.sin(TAU * k / 9) * r * w, h * t)) + Vector(bend) * (h * t * t))
                    tones.append(dark + (light - dark) * min(1, max(0, t * 1.25)))
                    if i:
                        a = base + (i - 1) * 9
                        faces.append((a + k, a + (k + 1) % 9, a + 9 + (k + 1) % 9, a + 9 + k))
        # Quads only, so split them to keep one face size.
        self.put([tuple(p) for p in points], faces, tones, skin)

    def arm(self, path, thick, thin, top, under, suckers=None, skin='wet', spots=None, sides=18, ribs=0):
        """A tentacle along a smooth path. The under side faces `suckers`."""
        path = curve(path, 90)
        count = len(path)
        points, faces, tones, rows = [], [], [], []
        up = Vector(suckers or (0, 0, -1))
        top, under = ink(top), ink(under)
        for i, spot in enumerate(path):
            t = i / (count - 1)
            way = Vector(path[min(i + 1, count - 1)] - path[max(i - 1, 0)]).normalized()
            low = (up - way * up.dot(way)).normalized()
            side = way.cross(low)
            r = thick + (thin - thick) * t ** .8
            r *= 1 + ribs * math.sin(i * 1.7)
            rows.append((np.array(spot), np.array(low), np.array(side), r))
            for k in range(sides):
                a = TAU * k / sides
                points.append(np.array(spot) + (np.array(low) * math.cos(a) + np.array(side) * math.sin(a)) * r)
                tones.append(top + (under - top) * min(1, max(0, math.cos(a) * 1.8 - .5)))
                if i:
                    b = (i - 1) * sides
                    faces.append((b + k, b + (k + 1) % sides, b + sides + (k + 1) % sides, b + sides + k))
        points, tones = np.array(points), np.array(tones)
        grain = noise(points, .16, 5)
        tones = tones * (.55 + .95 * grain)[:, None]
        if spots:
            tones = blend(tones, ink(spots), (noise(points, .22, 9, 2) - .6) * 9)
        self.put(points, faces, tones, skin)
        if suckers:
            dots, mesh, shades = [], [], []
            i = 3
            while i < count - 4:
                spot, low, side, r = rows[i]
                for way in (-1, 1):
                    heart, wide = spot + low * r * .84 + side * r * .42 * way, r * .36
                    axis = np.cross(low, side)
                    base = len(dots)
                    for ring, (w, h, shade) in enumerate(((1, .1, .8), (.86, .42, 1.35), (.5, .34, .8), (.12, .02, .12))):
                        for k in range(12):
                            a = TAU * k / 12
                            dots.append(heart + (side * math.cos(a) + axis * math.sin(a)) * wide * w + low * wide * h)
                            shades.append(under * shade)
                            if ring:
                                b = base + (ring - 1) * 12
                                mesh.append((b + k, b + (k + 1) % 12, b + 12 + (k + 1) % 12, b + 12 + k))
                step = np.linalg.norm(path[i] - path[i - 1])
                i += max(2, int(r * .78 / max(step, .001)))
            self.put(dots, mesh, shades, 'wet')

    def fin(self, roots, tips, base, tip, ray=None, wave=.05, ragged=.22, thick=.035):
        """A skin stretched between spines. Roots and tips run along the fin."""
        roots, tips = curve(roots, len(tips) * 10), np.array(tips, float)
        spines = len(tips)
        across, long = (spines - 1) * 12 + 1, 14
        points, faces, tones = [], [], []
        base, tip, ray = ink(base), ink(tip), ink(ray or tip)
        root_at = np.linspace(0, len(roots) - 1, across)
        for i in range(across):
            s = i / 12
            k = min(int(s), spines - 2)
            f = s - k
            sag = math.sin(f * math.pi)
            root = roots[int(round(root_at[i]))]
            end = tips[k] * (1 - f) + tips[k + 1] * f
            end = root + (end - root) * (1 - ragged * sag)
            normal = np.array((0, -1, 0))
            for j in range(long):
                t = j / (long - 1)
                points.append(root + (end - root) * t + normal * (wave * math.sin(f * TAU) * t + (1 - sag) * thick * (1.2 - t)))
                shade = base + (tip - base) * t
                shade = shade + (ray - shade) * max(0, 1 - sag * 3.2) * .85
                tones.append(shade * (.75 + .45 * math.sin(t * 23 + i) ** 2 * .5 + .1))
        for i in range(across - 1):
            for j in range(long - 1):
                a = i * long + j
                faces.append((a, a + 1, a + long + 1, a + long))
        self.put(points, faces, tones, 'wet')

    def picture(self, path, zoom=3.3, samples=40, brush=3):
        scene = bpy.context.scene
        camera = bpy.data.cameras.new('camera')
        camera.lens, camera.clip_end = 85, 100
        item = bpy.data.objects.new('camera', camera)
        far = zoom * 85 / 36
        item.location, item.rotation_euler = (0, -far, .0), (math.pi / 2, 0, 0)
        scene.collection.objects.link(item)
        scene.camera = item
        scene.render.resolution_x = scene.render.resolution_y = 640
        scene.render.film_transparent = True
        scene.render.image_settings.file_format, scene.render.image_settings.color_mode = 'PNG', 'RGBA'
        scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 5
        scene.cycles.transparent_max_bounces = 16
        rough = TRY / (path.stem + '-raw.png')
        scene.render.filepath = str(rough)
        bpy.ops.render.render(write_still=True)
        paint(rough, path, brush=brush, ink=.62, quality=100)


def curve(points, count):
    """A smooth line through a few points."""
    points = np.array(points, float)
    if len(points) == 2:
        return points[0] + (points[1] - points[0]) * np.linspace(0, 1, count)[:, None]
    full = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    result = []
    for s in np.linspace(0, len(points) - 1.0001, count):
        k = int(s)
        t = s - k
        a, b, c, d = full[k:k + 4]
        result.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(result)


def scaled(points, normals, size, deep, seed=1):
    """Raise every scale a little. Returns the points, the seams and a shade per scale."""
    seam, shade = plates(points, size, seed)
    return points + normals * (deep * np.sqrt(seam))[:, None], seam, shade


def teeth(scene, line, way, long, thick, seed=1, jitter=.25, dark='#8a7a50', light='#f4ecd0', bend=(0, 0, 0)):
    pick = np.random.default_rng(seed)
    size = np.broadcast_to(long, len(line)) * pick.uniform(1 - jitter, 1 + jitter, len(line))
    ways = np.asarray(way(np.asarray(line)) if callable(way) else [way] * len(line), float) + pick.normal(0, .07, (len(line), 3))
    scene.spikes(line, ways, size, thick, dark, light, bend=bend)


# ── THE CREATURES ─────────────────────────────────────
def crab():
    s = Scene(0, .1)
    c = Clay()
    c.add(c.egg((0, .1, .1), (1.02, .62, .56))).add(c.egg((0, -.25, -.12), (.72, .42, .36)), .15)
    c.add(c.egg((.5, -.2, .42), (.3, .3, .16), True), .12)
    c.cut(c.egg((0, -.72, -.22), (.34, .2, .1)), .05)
    # Arms and claws.
    c.add(c.rod((.75, -.1, -.2), (1.15, -.45, -.5), .19, .17, True), .07)
    c.add(c.rod((1.15, -.45, -.5), (1.2, -.7, -.12), .18, .2, True), .05)
    c.add(c.egg((1.14, -.8, .16), (.4, .26, .44), True), .06)
    c.add(c.rod((1.36, -.82, .42), (1.4, -.86, .8), .2, .15, True), .06).add(c.rod((1.4, -.86, .8), (1.08, -.9, 1.16), .15, .035, True), .05)
    c.add(c.rod((.94, -.85, .4), (.84, -.92, .7), .14, .1, True), .05).add(c.rod((.84, -.92, .7), (.96, -.94, .98), .1, .03, True), .05)
    for z, y in ((-.42, .1), (-.55, .3), (-.62, .5)):
        c.add(c.rod((.6, y, -.2), (1.25, y, z + .35), .13, .11, True), .05)
        c.add(c.rod((1.25, y, z + .35), (1.52, y - .1, z - .45), .11, .035, True), .03)
    points, faces, normals = c.mesh()
    points, seam, shade = scaled(points, normals, .1, .012, 4)
    lumps = noise(points, .3, 2)
    tone = blend(ink('#8c1f10'), ink('#e8622a'), (points[:, 2] + .35) * .9 + (lumps - .5) * 1.4)
    tone = blend(tone, ink('#f3b070'), (-.18 - points[:, 2]) * 2 * (points[:, 1] < -.2) * (np.abs(points[:, 0]) < .8))
    tone = blend(tone, ink('#3a1218'), (np.abs(points[:, 0]) > .75) * (points[:, 2] - .72) * 4)
    tone *= (.68 + .4 * seam + .25 * shade)[:, None]
    tone = blend(tone, ink('#2a0a0c'), near(points, (0, -.7, -.22), .24, False) * 1.4)
    s.put(points, faces, tone, 'shell')
    # Thorns along the shell and on the claws.
    turns = np.linspace(.12, math.pi - .12, 13)
    s.spikes([(math.cos(a) * .98, .02, .12 + math.sin(a) * .5) for a in turns], [(math.cos(a), -.25, math.sin(a) * .9) for a in turns], .2, .06, '#a83a18', '#ffd9a0')
    for side in (-1, 1):
        s.spikes([(side * x, -.8, z) for x, z in ((1.47, -.02), (1.52, .2), (1.55, .45), (1.52, .75))], [(side, -.2, .35)] * 4, .13, .05, '#a83a18', '#ffd9a0')
        line = [(side * x, -.95, z) for x, z in ((1.22, .6), (1.24, .74), (1.2, .88))]
        teeth(s, line, (-side, 0, 0), .1, .04)
        s.arm([(side * .28, -.55, .28), (side * .32, -.68, .5), (side * .3, -.74, .68)], .07, .075, '#b8431c', '#e8823c')
        s.eye((side * .3, -.78, .78), .16, '#ffd21f', 'bar', (-side * .12, -1, -.05), .5, '#2a1410')
        c = Clay((-.3, -.3, -.3), (.3, .3, .3), .02)
        c.add(c.egg((0, .03, .0), (.2, .2, .2)), 0)
        c.d = np.maximum(c.d, -(c.p[..., 2] - .055 - side * -.32 * c.p[..., 0]))
        lid, lid_faces, _ = c.mesh()
        s.put(lid + np.array((side * .3, -.78, .8)), lid_faces, np.repeat(ink('#c24a1e')[None], len(lid), 0), 'shell')
        for k in range(3):
            s.arm([(side * (.08 + k * .09), -.68, -.26), (side * (.1 + k * .1), -.86, -.34), (side * (.05 + k * .08), -.88, -.52 + k * .03)], .055, .02, '#c2521f', '#f3b070')
    for x, z, r in ((-.5, .52, .1), (-.36, .6, .07), (.62, .46, .08)):
        barnacle(s, (x, -.22, z), r)
    s.picture(TRY / 'crab.png', 3.85)


def lid(s, spot, r, slope, color):
    """A heavy lid, lower towards the nose."""
    c = Clay((-1.3, -1.3, -1.3), (1.3, 1.3, 1.3), .06)
    c.add(c.egg((0, 0, 0), (1, 1, 1)), 0)
    c.d = np.maximum(c.d, -(c.p[..., 2] - .28 - slope * c.p[..., 0]))
    points, faces, _ = c.mesh()
    s.put(points * r + np.array(spot), faces, np.repeat(ink(color)[None], len(points), 0) * (.7 + .5 * noise(points, .5, 3))[:, None], 'wet')


def barnacle(s, spot, r, way=(0, -.6, .8)):
    points, faces, tones = [], [], []
    turn = Vector(way).to_track_quat('Z', 'Y').to_matrix()
    for i, (w, h, shade) in enumerate(((1.15, -.3, .5), (1, .2, .8), (.62, .95, 1.2), (.48, .95, 1), (.36, .3, .1), (.02, .2, .03))):
        for k in range(16):
            a = TAU * k / 16
            f = 1 + .12 * (k % 2)
            points.append(np.array(spot) + np.array(turn @ Vector((math.cos(a) * w * r * f, math.sin(a) * w * r * f, h * r))))
            tones.append(ink('#b5ad98') * shade)
            if i:
                b = (i - 1) * 16
                faces.append((b + k, b + (k + 1) % 16, b + 16 + (k + 1) % 16, b + 16 + k))
    s.put(points, faces, tones, 'shell')


def puffer():
    s = Scene(.12, .02)
    c = Clay()
    c.add(c.egg((0, .1, 0), (1.12, 1.05, 1.08)))
    c.add(c.egg((0, -.88, -.2), (.42, .3, .28)), .16)
    c.add(c.egg((.5, -.72, .3), (.34, .32, .33), True), .1)
    c.cut(c.egg((0, -1.2, -.2), (.25, .3, .125)), .04)
    c.add(c.rod((.12, -1.04, .5), (.72, -.82, .74), .1, .13, True), .09)
    points, faces, normals = c.mesh()
    top = points[:, 2] + .15 * noise(points, .4, 3)
    tone = blend(ink('#f0dcae'), ink('#d99a1f'), (top + .42) * 2.4)
    tone = blend(tone, ink('#7a4a10'), (top - .25) * 1.3)
    spots = noise(points, .34, 8, 2)
    tone = blend(tone, ink('#3a2008'), (spots - .56) * 14 * np.clip((top + .3) * 3, 0, 1))
    tone *= (.72 + .5 * noise(points, .09, 5, 2))[:, None]
    tone = blend(tone, ink('#4a0f14'), (near(points, (0, -1.12, -.2), .27, False) - .32) * 3)
    s.put(points, faces, tone, 'wet')
    # Spines all over, leaving the face free.
    count, roots, ways = 210, [], []
    for i in range(count):
        z = 1 - 2 * (i + .5) / count
        a = i * 2.39996
        way = np.array((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
        if way[1] < -.35 and abs(way[0]) < .74 and -.42 < way[2] < .74 or way[1] > .75:
            continue
        roots.append(way * (1.1, 1.03, 1.06) + (0, .1, 0))
        ways.append(way + (0, -.12, -.1))
    s.spikes(roots, ways, .33, .055, '#a86c1c', '#fff3cf')
    for side in (-1, 1):
        s.eye((side * .5, -.88, .27), .27, '#ff9a1a', 'round', (side * -.12, -1, -.08), .35)
        s.fin([(side * 1.0, -.35, .2), (side * 1.06, -.35, -.05), (side * .98, -.35, -.3)],
              [(side * 1.5, -.5, .5), (side * 1.62, -.55, .22), (side * 1.64, -.55, -.06), (side * 1.56, -.5, -.34), (side * 1.38, -.45, -.56)], '#a86414', '#ffd36a', '#6b3a0a')
    for z, way in ((-.1, -1), (-.3, 1)):
        teeth(s, [(x, -1.14, z) for x in (-.12, -.04, .04, .12)], (0, -.1, way), .13, .05, jitter=.1)
    s.picture(TRY / 'puffer.png', 3.55)


def jelly():
    s = Scene(0, .06)
    c = Clay()
    c.add(c.egg((0, 0, .45), (1.08, .95, .95)))
    c.d = np.maximum(c.d, -(c.p[..., 2] - .12 - .07 * np.sin(np.arctan2(c.p[..., 0], c.p[..., 1]) * 12)))
    c.cut(c.egg((0, 0, .18), (.94, .82, .72)), .05)
    points, faces, _ = c.mesh()
    s.shine(points, faces, '#c659ff', 1.15, .86, edge=True)
    turns = np.arctan2(points[:, 0], -points[:, 1])
    ribs = np.clip(np.cos(turns * 9) - .72, 0, 1) * 3
    tone = blend(ink('#5a1a8c'), ink('#e58cff'), ribs * .8 + (points[:, 2] - .3) * .35)
    tone = blend(tone, ink('#ff9ee0'), (.32 - points[:, 2]) * 4)
    tone *= (.6 + .8 * noise(points, .2, 3))[:, None]
    s.put(points * (.985, .985, .985) + (0, .02, 0), faces, tone, 'wet')
    # A face of shadow with burning eyes.
    c = Clay()
    tilt = c.m
    c.d = np.sqrt(((tilt[..., 0] - .36) / .27) ** 2 + ((tilt[..., 1] + .84) / .12) ** 2 + ((tilt[..., 2] - .45 - (tilt[..., 0] - .36) * .5) / .125) ** 2) - 1
    points, faces, _ = c.mesh()
    s.put(points, faces, np.repeat(ink('#1a0430')[None], len(points), 0), 'wet')
    s.shine(points * (.8, 1, .62) + (.07, -.045, .17), faces, '#4fe8ff', 1.5)
    s.shine(points * (.42, 1, .3) + (.21, -.09, .315), faces, '#e8ffff', 2)
    for i in range(20):
        a = TAU * i / 20
        x, y = math.sin(a) * .92, -math.cos(a) * .8
        sway = rand(-.25, .25)
        path = [(x, y, .2), (x * 1.02 + sway * .4, y, -.3), (x * .9 - sway, y * .9, -.85), (x * 1.05 + sway, y * .8, -1.3 - rand(0, .35))]
        s.arm(path, .05, .012, '#ff7be0', '#ffd2f6')
        if i % 2:
            s.shine(*ball(path[2], .055), '#8ffcff', 4)
    for i in range(7):
        x = -.45 + i * .15
        sway = rand(-.2, .2)
        s.arm([(x * .7, -.3, .25), (x + sway * .5, -.45, -.25), (x * 1.1 - sway, -.4, -.7), (x * 1.3 + sway, -.4, -1.2)], .16, .03, '#8a2fc4', '#f0a0ff', ribs=.28)
    s.lamp((0, -.1, .3), '#ff7bf0', 40, .3)
    s.lamp((0, -1.4, -.4), '#8a5cff', 25, .3)
    s.picture(TRY / 'jelly.png', 3.55)


def ball(spot, r):
    c = Clay((-1.2, -1.2, -1.2), (1.2, 1.2, 1.2), .12)
    points, faces, _ = c.add(c.egg((0, 0, 0), (1, 1, 1)), 0).mesh()
    return points * r + np.array(spot), faces


def turtle():
    s = Scene(.22, .04)
    c = Clay()   # The shell.
    c.add(c.egg((0, .5, .15), (1.38, .8, 1.12)))
    c.cut(c.egg((0, -.45, -.22), (.72, .75, .6)), .1)
    points, faces, normals = c.mesh()
    points, seam, shade = scaled(points, normals, .46, .1, 12)
    tone = blend(ink('#1d2a14'), ink('#6f7a2c'), seam * .9 + (noise(points, .12, 4) - .5) * .8)
    tone = blend(tone, ink('#b98a34'), (seam - .72) * 2.6 * (.5 + shade))
    tone = blend(tone, ink('#4f8a2c'), (noise(points, .35, 7) - .58) * 7 * (points[:, 2] > .2))
    s.put(points, faces, tone, 'shell')
    c = Clay()   # Neck and head.
    c.add(c.rod((0, .3, -.55), (0, -.5, -.22), .52, .42))
    c.add(c.egg((0, -.68, .0), (.52, .55, .46)), .18).add(c.egg((0, -1.02, -.14), (.36, .34, .3)), .14)
    c.add(c.rod((.08, -1.12, .2), (.44, -.86, .32), .08, .11, True), .08)
    c.add(c.egg((0, -1.3, -.12), (.12, .1, .2)), .1)
    c.cut(c.egg((.33, -1.04, .08), (.15, .16, .13), True), .06)
    mouth = np.maximum(np.abs(c.p[..., 2] + .24 - .22 * np.abs(c.p[..., 0]) ** 1.3) - .018, c.p[..., 1] + .8)
    c.cut(mouth, .03)
    points, faces, normals = c.mesh()
    points, seam, shade = scaled(points, normals, .13, .022, 5)
    tone = blend(ink('#2f5a4a'), ink('#8fb06a'), seam * .7 + (points[:, 2] + .1) * .5)
    tone = blend(tone, ink('#d8c98c'), (-.35 - points[:, 2]) * 3)
    tone = blend(tone, ink('#c9b26a'), near(points, (0, -1.35, -.15), .27, False) * 1.5)
    tone *= (.6 + .45 * seam + .3 * shade)[:, None]
    s.put(points, faces, tone, 'dry')
    for side in (-1, 1):
        s.eye((side * .33, -.99, .09), .135, '#ffb81f', 'slit', (side * .1, -1, -.05), .4)
        c = Clay()
        c.add(c.rod((.7, 0, -.7), (1.2, -.35, -.95), .26, .3)).add(c.rod((1.2, -.35, -.95), (1.5, -.5, -1.4), .28, .12), .12)
        c.d = np.maximum(c.d, np.abs(c.p[..., 1] + .3) - .28)
        points, faces, normals = c.mesh()
        points, seam, shade = scaled(points, normals, .17, .025, 6)
        tone = blend(ink('#24493f'), ink('#86a861'), seam * .8 + shade * .3)
        s.put(points * (side, 1, 1), faces if side > 0 else faces[:, ::-1], tone, 'dry')
    for x, z, r in ((-.75, .82, .13), (-.6, .98, .09), (.82, .7, .1)):
        barnacle(s, (x, -.12, z), r)
    for x in (-.35, -.1, .2, .5):
        for _ in range(5):
            y = rand(-.1, .2)
            s.arm([(x, y, 1.15), (x + rand(-.15, .15), y - .1, 1.35), (x + rand(-.3, .3), y - .2, 1.5 + rand(-.1, .1))], .035, .008, '#2f6a24', '#8fc23a')
    s.picture(TRY / 'turtle.png', 3.5)


def gape(c, heart, size, lower, k=.05):
    """An open mouth: a hole, tilted down at the back."""
    return c.cut(c.egg(heart, size), k).cut(c.egg((heart[0], heart[1] - .3, heart[2] - lower), (size[0] * .8, size[1], size[2] * .8)), k)


def rim(heart, size, y, count, up, spread=.92):
    """Points along the upper or lower edge of a mouth."""
    turns = np.linspace(-1, 1, count) * math.pi / 2 * spread
    return [(heart[0] + math.sin(a) * size[0], y(math.sin(a)), heart[2] + (1 if up else -1) * math.cos(a) * size[2]) for a in turns]


def piranha():
    s = Scene(-.5, .04)
    c = Clay()
    c.add(c.egg((0, .3, .12), (.78, 1.05, 1.0))).add(c.egg((0, -.42, -.42), (.68, .68, .62)), .2)
    c.add(c.rod((.12, -.95, .42), (.62, -.5, .62), .11, .14, True), .1)
    gape(c, (0, -1.0, -.2), (.55, .62, .34), .05)
    c.cut(c.egg((.58, -.55, .3), (.17, .19, .19), True), .05)
    points, faces, normals = c.mesh()
    body = np.clip((points[:, 1] + .45) * 4, 0, 1)
    points, seam, shade = scaled(points, normals * (.3 + .7 * body)[:, None], .13, .03, 7)
    tone = blend(ink('#e03a1c'), ink('#3f6480'), (points[:, 2] + .28 + (noise(points, .3, 2) - .5) * .5) * 2.6)
    tone = blend(tone, ink('#122230'), (points[:, 2] - .45) * 1.6)
    tone *= (.42 + .7 * seam + .4 * shade)[:, None]
    tone = blend(tone, ink('#c9e4ee'), (shade > .86) * seam * body * .5)
    q = (points - (0, -1.0, -.22)) / (.56, .64, .38)
    tone = blend(tone, ink('#5c0c18'), (1.12 - np.linalg.norm(q, axis=1)) * 9)
    tone = blend(tone, ink('#0c0206'), (1.0 - np.linalg.norm(q, axis=1)) * 3 * (points[:, 1] > -.75))
    s.put(points, faces, tone, 'wet')
    front = lambda x: -1.02 + .42 * x * x
    teeth(s, rim((0, 0, -.2), (.54, 0, .33), front, 11, True), (0, -.12, -1), .27, .075, 2)
    teeth(s, rim((0, 0, -.24), (.52, 0, .36), front, 10, False), (0, -.15, 1), .3, .08, 3)
    for side in (-1, 1):
        s.eye((side * .56, -.55, .3), .19, '#ff3a14', 'round', (side * .75, -1, -.02), .7, '#e8c040')
        s.fin([(side * .6, .0, -.3), (side * .68, .1, -.55)], [(side * 1.15, .1, -.15), (side * 1.35, .15, -.42), (side * 1.3, .2, -.75), (side * 1.05, .2, -.98)], '#8c1f14', '#ff8a3a', '#4a0c0c')
    s.fin([(0, -.35, .98), (0, .2, 1.1), (0, .8, .95)], [(0, -.25, 1.42), (.02, .1, 1.62), (0, .5, 1.6), (0, .9, 1.45), (0, 1.2, 1.2)], '#22384a', '#d8452a', '#101c28')
    s.fin([(0, 1.1, .4), (0, 1.15, .0), (0, 1.1, -.3)], [(0, 1.9, .95), (0, 1.8, .5), (0, 1.7, .1), (0, 1.8, -.3), (0, 1.9, -.7)], '#22384a', '#d8452a', '#101c28')
    s.picture(TRY / 'piranha.png', 3.45)


def octopus():
    s = Scene(0, .05)
    c = Clay()
    c.add(c.egg((0, .3, .72), (.86, .8, .84))).add(c.egg((0, -.1, .02), (.72, .6, .5)), .25)
    c.add(c.rod((.1, -.62, .3), (.66, -.42, .52), .12, .17, True), .1)
    c.add(c.egg((.42, -.42, .16), (.3, .28, .26), True), .08)
    points, faces, normals = c.mesh()
    lumps = noise(points, .13, 5, 2)
    points = points + normals * (np.clip(lumps - .62, 0, 1) * .28)[:, None]
    tone = blend(ink('#3a0f4c'), ink('#a02a6c'), (points[:, 2] * .5 + .2) + (noise(points, .35, 2) - .5) * 1.3)
    tone = blend(tone, ink('#ff9a6a'), (lumps - .66) * 6)
    tone = blend(tone, ink('#1d0730'), (noise(points, .28, 11, 2) - .6) * 8)
    tone *= (.7 + .5 * noise(points, .07, 4, 2))[:, None]
    s.put(points, faces, tone, 'wet')
    for side in (-1, 1):
        s.eye((side * .42, -.55, .15), .215, '#ffc21a', 'bar', (side * .08, -1, -.04), .55, '#40200c')
        lid(s, (side * .42, -.55, .15), .235, side * .55, '#6a1a56')
    arms = [
        ([(.3, -.35, -.2), (.55, -.7, -.7), (1.05, -.75, -.75), (1.25, -.7, -.3), (1.0, -.75, -.02), (.82, -.8, -.25), (.98, -.82, -.42)], .25),
        ([(-.3, -.35, -.2), (-.6, -.7, -.62), (-1.1, -.7, -.55), (-1.35, -.65, .0), (-1.15, -.65, .5), (-.9, -.7, .35), (-1.02, -.72, .15)], .25),
        ([(.5, 0, -.1), (1.0, .0, -.3), (1.45, .0, .15), (1.4, -.05, .75), (1.08, -.1, .98), (.95, -.1, .72), (1.12, -.12, .62)], .22),
        ([(-.5, .1, -.2), (-1.0, .2, -.6), (-1.45, .2, -.95), (-1.3, .1, -1.4), (-.95, 0, -1.3)], .22),
        ([(.45, .0, -.3), (.9, .1, -.95), (1.35, .1, -1.15), (1.5, 0, -.85)], .22),
        ([(.1, -.4, -.3), (.2, -.75, -.8), (.05, -.8, -1.2), (.35, -.8, -1.45), (.6, -.8, -1.2), (.45, -.82, -1.08)], .24),
        ([(-.15, -.4, -.3), (-.35, -.6, -.85), (-.6, -.65, -1.15), (-.35, -.7, -1.45), (-.1, -.7, -1.55)], .23)]
    for path, thick in arms:
        heart = np.mean(np.array(path)[2:], 0)
        way = heart - np.array(path[2])
        s.arm(path, thick, .035, '#7a1f5c', '#f0b0a0', suckers=tuple(way * 1.0 + np.array((0, .12, 0))), spots='#2a0a3c')
    # Drops of ink.
    for _ in range(12):
        s.put(*ball((rand(-1.3, 1.3), -.9, rand(-1.5, -.6)), rand(.03, .075)), np.full((len(ball((0, 0, 0), 1)[0]), 3), .008), 'eye')
    s.picture(TRY / 'octopus.png', 3.6)


def eel():
    s = Scene(-.38, .02)
    c = Clay()
    c.add(c.egg((0, -.1, .55), (.5, .62, .5))).add(c.egg((0, -.62, .56), (.42, .56, .3)), .16)
    c.add(c.rod((0, -.1, .3), (0, -.92, -.06), .33, .24), .12)
    c.add(c.rod((.1, -1.0, .8), (.4, -.45, .92), .07, .12, True), .09)
    gape(c, (0, -.98, .27), (.36, .7, .2), .0, .04).add(c.rod((.0, -.2, -.02), (0, -1.05, .02), .3, .2), .08)
    c.cut(c.egg((.37, -.62, .74), (.12, .15, .13), True), .05)
    points, faces, normals = c.mesh()
    spots = noise(points, .2, 8, 2)
    tone = blend(ink('#0e3a44'), ink('#1f8c86'), (points[:, 2] - .3) + (noise(points, .25, 3) - .5))
    tone = blend(tone, ink('#e8d25a'), (spots - .58) * 12)
    tone = blend(tone, ink('#d8c98a'), (.02 - points[:, 2]) * 4)
    tone *= (.6 + .7 * noise(points, .06, 4, 2))[:, None]
    q = (points - (0, -.98, .27)) / (.38, .74, .23)
    tone = blend(tone, ink('#7a1430'), (1.15 - np.linalg.norm(q, axis=1)) * 8)
    tone = blend(tone, ink('#100208'), (1.0 - np.linalg.norm(q, axis=1)) * 4 * (points[:, 1] > -.75))
    s.put(points, faces, tone, 'wet')
    front = lambda x: -1.12 + .6 * x * x
    teeth(s, rim((0, 0, .36), (.33, 0, .06), front, 9, True), (0, -.15, -1), .2, .042, 2)
    teeth(s, rim((0, 0, .17), (.27, 0, .06), lambda x: -1.05 + .5 * x * x, 8, False), (0, -.15, 1), .18, .042, 3)
    for side in (-1, 1):
        s.eye((side * .36, -.62, .74), .14, '#eaff3a', 'slit', (side * .7, -1, 0), 1.2)
    body = [(0, .1, .45), (.05, .55, .1), (.45, .5, -.45), (.95, .1, -.75), (.75, -.35, -1.15), (.0, -.5, -1.1), (-.65, -.4, -.8), (-1.05, 0, -.3), (-1.2, .3, .35), (-.95, .5, .95), (-.55, .55, 1.25), (-.2, .5, 1.05)]
    s.arm(body, .47, .07, '#15606a', '#d8c98a', spots='#e8d25a', sides=28)
    line = curve(body, 90)
    ridge = [line[i] for i in range(0, 90, 6)]
    for a in range(0, 12, 6):
        part = ridge[a:a + 7]
        out = [p + (p - np.array((0, .2, 0))) / np.linalg.norm(p - np.array((0, .2, 0))) * .62 for p in part]
        s.fin(part, out, '#0a2c38', '#1f8a86', '#8fae4a', ragged=.15)
    # Lightning crawls over the coils.
    for k in range(6):
        i = int(rand(22, 66))
        a, b = line[i] + (0, -.45, .1), line[min(89, i + int(rand(9, 16)))] + (0, -.4, .1)
        bolt(s, a, b, '#4fdcff')
    for a, b in (((-.3, -1.0, .1), (-.95, -.8, -.45)), ((.35, -1.0, .15), (1.05, -.7, -.3)), ((.4, -.6, 1.0), (1.15, -.6, 1.3)), ((.5, -.5, .6), (1.4, -.5, .5))):
        bolt(s, a, b, '#7fe8ff', .03)
    s.lamp((0, -1.1, -.3), '#5ff0ff', 45, .1)
    s.lamp((.9, -1, .7), '#5ff0ff', 25, .1)
    s.picture(TRY / 'eel.png', 3.5)


def bolt(s, a, b, color, thick=.02):
    a, b = np.array(a, float), np.array(b, float)
    spots = [a + (b - a) * t + (np.array((rand(-.13, .13), rand(-.05, .05), rand(-.13, .13))) if 0 < t < 1 else 0) for t in np.linspace(0, 1, 8)]
    points, faces = [], []
    for i in range(7):
        way = Vector(spots[i + 1] - spots[i]).normalized()
        turn = way.to_track_quat('Z', 'Y').to_matrix()
        base = len(points)
        for spot, r in ((spots[i], thick * (1.2 - i / 7)), (spots[i + 1], thick * (1.2 - (i + 1) / 7))):
            points += [np.array(spot) + np.array(turn @ Vector((math.cos(TAU * k / 5) * r, math.sin(TAU * k / 5) * r, 0))) for k in range(5)]
        faces += [(base + k, base + (k + 1) % 5, base + 5 + (k + 1) % 5, base + 5 + k) for k in range(5)]
    s.shine(points, faces, color, 1.6)


def mantis():
    s = Scene(.2, .04)
    c = Clay()
    c.add(c.egg((0, .35, .1), (.72, .75, .62))).add(c.egg((0, -.3, .18), (.5, .6, .42)), .2)
    c.add(c.rod((0, -.1, .55), (0, -1.0, .32), .12, .05), .1)
    c.cut(c.egg((0, -.95, -.1), (.22, .25, .12)), .05)
    for k in range(5):
        c.add(c.egg((0, .55 + k * .02, -.3 - k * .28), (.72 - k * .06, .5, .2)), .03)
    points, faces, normals = c.mesh()
    points, seam, shade = scaled(points, normals, .2, .02, 3)
    tone = blend(ink('#138a6a'), ink('#5ae87a'), (points[:, 2] + .1) * .9 + (noise(points, .3, 3) - .5))
    tone = blend(tone, ink('#e8501c'), (np.abs(points[:, 0]) - .42) * 4 * (points[:, 2] < .35))
    tone = blend(tone, ink('#2a6cf0'), np.clip(np.sin(points[:, 2] * 22) - .3, 0, 1) * (points[:, 2] < -.2))
    tone = blend(tone, ink('#ffe07a'), (noise(points, .16, 9, 2) - .64) * 10)
    tone *= (.7 + .55 * seam + .25 * shade)[:, None]
    s.put(points, faces, tone, 'shell')
    for side in (-1, 1):
        s.arm([(side * .22, -.55, .5), (side * .34, -.72, .78), (side * .46, -.78, 1.0)], .1, .11, '#1f9a5a', '#e8501c')
        eye_spot = np.array((side * .5, -.82, 1.12))
        c = Clay((-.5, -.4, -.4), (.5, .4, .4), .02)
        c.add(c.egg((0, 0, 0), (.33, .24, .23)), 0)
        points, faces, _ = c.mesh()
        band = np.abs(points[:, 2])
        tone = blend(ink('#5a2fd0'), ink('#ff5ac8'), noise(points, .05, 3, 1) * 1.2 - .2 + points[:, 2] * 2)
        tone = np.where((band < .05)[:, None], ink('#0a0612'), tone)
        tone = np.where(((band < .075) & (band >= .05))[:, None], ink('#ffd23a'), tone)
        s.put(points + eye_spot, faces, tone, 'eye')
        s.shine(*ball(eye_spot + (-.09, -.2, .13), .032), '#ffffff', 4)
        # The club: folded arm with a heavy fist.
        c = Clay()
        c.add(c.rod((.45, -.2, -.2), (1.12, -.45, .18), .2, .22)).add(c.rod((1.12, -.45, .18), (1.02, -.9, -.42), .2, .17), .05)
        c.add(c.egg((.92, -1.0, -.6), (.36, .33, .34)), .08).add(c.egg((.7, -1.12, -.66), (.18, .2, .18)), .08)
        points, faces, normals = c.mesh()
        points, seam, shade = scaled(points, normals, .19, .02, 8)
        fist = near(points, (.88, -1.02, -.62), .42, False)
        tone = blend(ink('#17805a'), ink('#e8601c'), fist * 1.7 + (noise(points, .2, 4) - .5))
        tone = blend(tone, ink('#fff0c0'), (fist - .72) * 3)
        tone *= (.5 + .55 * seam + .25 * shade)[:, None]
        s.put(points * (side, 1, 1), faces if side > 0 else faces[:, ::-1], tone, 'shell')
        # Feelers and paddles.
        s.arm([(side * .12, -.95, .35), (side * .5, -1.1, .62), (side * 1.05, -.9, 1.0), (side * 1.55, -.6, 1.25)], .04, .008, '#ff8a3a', '#ffd98a')
        s.arm([(side * .1, -.95, .3), (side * .35, -1.2, .3), (side * .9, -1.1, .55), (side * 1.55, -.8, .62)], .035, .008, '#ff8a3a', '#ffd98a')
        s.fin([(side * .3, -.65, .3), (side * .42, -.55, .15)], [(side * .7, -1.0, .52), (side * .86, -.95, .36), (side * .84, -.9, .18)], '#2a6cf0', '#ff5a8a', '#ffd23a', ragged=.05)
        for k in range(3):
            s.arm([(side * (.08 + .1 * k), -.75, -.05), (side * (.12 + .13 * k), -1.0, -.2), (side * (.06 + .1 * k), -1.0, -.45)], .06, .025, '#e8501c', '#ffd98a')
    s.picture(TRY / 'mantis.png', 3.6)


def shark():
    s = Scene(.34, .1)
    c = Clay()
    c.add(c.egg((0, .55, .05), (.95, 1.0, .92))).add(c.egg((0, -.3, .3), (.72, .95, .5)), .25)
    c.add(c.egg((0, -.98, .47), (.4, .48, .27)), .2)
    c.add(c.egg((0, -.3, -.38), (.62, .72, .42)), .18)
    c.add(c.rod((.24, -.92, .66), (.6, -.4, .74), .06, .1, True), .1)
    gape(c, (0, -.92, -.12), (.52, .66, .3), .06)
    c.cut(c.egg((.53, -.66, .53), (.11, .13, .1), True), .04)
    c.cut(c.egg((.17, -1.38, .4), (.05, .08, .035), True), .02)
    for k in range(4):
        gill = np.maximum(np.abs(c.m[..., 1] - .3 - k * .16 + c.m[..., 2] * .2) - .015, np.maximum(np.abs(c.m[..., 2] - .05) - .34, .4 - c.m[..., 0]))
        c.cut(gill, .05)
    points, faces, normals = c.mesh()
    line = points[:, 2] - .16 + (noise(points, .3, 3) - .5) * .25 + .1 * (points[:, 1] < -.6)
    tone = blend(ink('#e4e8e6'), ink('#5d7c94'), line * 9)
    tone = blend(tone, ink('#1c3246'), (points[:, 2] - .35) * 1.6)
    tone *= (.62 + .7 * noise(points, .07, 4, 3))[:, None]
    for a, b in (((.1, -.95, .8), (.5, -.3, .85)), ((.02, -.8, .85), (.42, -.2, .92)), ((-.55, -.6, .2), (-.75, .1, .35))):
        a, b = np.array(a), np.array(b)
        t = np.clip((points - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        tone = blend(tone, ink('#d9a8a0'), (.035 - np.linalg.norm(points - a - t[:, None] * (b - a), axis=1)) * 60)
    q = (points - (0, -.92, -.14)) / (.54, .7, .33)
    tone = blend(tone, ink('#a02a38'), (1.13 - np.linalg.norm(q, axis=1)) * 9)
    tone = blend(tone, ink('#120206'), (.99 - np.linalg.norm(q, axis=1)) * 4 * (points[:, 1] > -.72))
    s.put(points, faces, tone, 'wet')
    front = lambda x: -1.03 + .5 * x * x
    for row, back in ((1, 0), (.82, .12)):
        teeth(s, rim((0, 0, -.12), (.5 * row, 0, .27), lambda x: front(x) + back, 13, True), (0, -.1 + back, -1), .21, .062, 2)
        teeth(s, rim((0, 0, -.16), (.47 * row, 0, .3), lambda x: front(x) + .04 + back, 12, False), (0, -.15 + back, 1), .2, .058, 5)
    for side in (-1, 1):
        s.eye((side * .52, -.66, .53), .125, '#ffd84a', 'slit', (side * .7, -1, -.05), .5, '#181410')
        s.fin([(side * .8, .25, -.2), (side * .85, .7, -.35)], [(side * 1.35, .0, -.55), (side * 1.6, .1, -.95), (side * 1.45, .3, -1.05), (side * 1.15, .6, -.9)], '#3f5a70', '#1c3246', '#5d7c94', ragged=.03, thick=.12)
    c = Clay()
    d = np.abs(c.p[..., 0] - .02) - .09 * np.clip(1.25 - c.p[..., 2] * .55, 0, 1)
    d = np.maximum(d, c.p[..., 1] - .55 - (c.p[..., 2] - 1.65) * .05)
    c.d = np.maximum(np.maximum(d, -(c.p[..., 1] + .28) + (c.p[..., 2] - .85) * .85), c.p[..., 2] - 1.64).astype(np.float32)
    c.d = np.maximum(c.d, .7 - c.p[..., 2])
    points, faces, _ = c.mesh()
    s.put(points, faces, blend(ink('#4a6a82'), ink('#1c3246'), (points[:, 2] - .8)) * (.6 + .7 * noise(points, .08, 4))[:, None], 'wet')
    s.picture(TRY / 'shark.png', 3.5)


def person(s, skin, lips, sheen, seed):
    """A sea person's head, from the villagers' head."""
    points, faces = people.head_mesh()
    # A narrower jaw, a finer nose, higher cheeks and a longer skull than a villager's.
    low = np.clip((-.2 - points[:, 2]) / .9, 0, 1) * np.clip((points[:, 2] + 1.75) / .4, 0, 1)
    points[:, 0] *= 1 - .3 * low
    points[:, 2] += .1 * np.clip((-.75 - points[:, 2]) / .4, 0, 1)
    nose = np.exp(-(points[:, 0] / .2) ** 2 - ((points[:, 2] + .25) / .3) ** 2) * np.clip((-.72 - points[:, 1]) / .2, 0, 1)
    points[:, 1] += .11 * nose
    points[:, 0] *= 1 - .22 * nose
    points[:, 2] += .1 * np.clip((np.abs(points[:, 0]) - .3) / .4, 0, 1) * np.exp(-((points[:, 2] - .1) / .3) ** 2) * (points[:, 1] < 0)
    tone = people.skin_tones(points, skin)
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    tone = blend(tone, ink(lips), (np.exp(-(((x / 1.25) ** 2 + (y + .92) ** 2 * .6 + ((z + .71) * 1.7) ** 2) / .0225)) - .3) * 2.4)
    tone = blend(tone, ink(lips) * .5, (near(points, (.34, -.84, .1), .3) - .2) * 1.7)
    # Scales on the temples, cheeks and neck.
    seam, shade = plates(points, .085, seed)
    where = np.clip((x - .5) * 4, 0, 1) * (z < .55) * (z > -.6) + np.clip((-1.15 - z) * 4, 0, 1) + np.clip((z - .42) * 4, 0, 1) * .8
    tone = blend(tone, ink(sheen) * (.35 + .9 * shade[:, None]), np.clip(where, 0, 1) * seam)
    tone *= (1 - .5 * np.clip(where, 0, 1) * (1 - seam))[:, None]
    s.put(points, faces, tone, 'dry')


def siren():
    s = Scene(.32, .02, .92)
    person(s, '#7cc8b0', '#8a1238', '#2fe0c0', 4)
    for side in (-1, 1):
        s.eye((side * .315, -.67, .04), .182, '#d8ff3a', 'slit', (-.32, -1, -.02), .5, '#0c2a26')
        lid(s, (side * .315, -.67, .04), .2, side * .42, '#5a1438')
        s.fin([(side * .84, .0, .25), (side * .88, .05, -.05), (side * .8, .05, -.35)],
              [(side * 1.25, .1, .85), (side * 1.5, .15, .5), (side * 1.55, .15, .15), (side * 1.42, .15, -.2), (side * 1.15, .1, -.45)], '#14665c', '#ff7a8c', '#c8ff5a', ragged=.3)
    reseed(9)
    paths = []
    for _ in range(330):
        turn = rand(-math.pi, math.pi)
        if abs(turn) < .4:
            turn = math.copysign(.4 + rand(0, .5), turn)
        start = rand(.55, 1)
        path = [people.skull(turn * .55, start, 1.04), people.skull(turn, .45, 1.08 + rand(0, .06)), people.skull(math.copysign(max(abs(turn), 1.25), turn), .02, 1.14 + rand(0, .1))]
        x, y, _z = path[-1]
        out = rand(1.05, 1.5)
        wave = rand(-.16, .16)
        path += [(x * out + wave, y, -.65), (x * out * 1.05 - wave, y - .05, -1.15), (x * out * 1.12 + wave, y - .1, -1.65)]
        paths.append(curve(path, 14))
    points, faces, tones = people.locks(paths, '#0f6a4a', .07)
    tones = blend(np.array(tones), ink('#8fe05a'), (noise(np.array([tuple(p) for p in points]), .5, 4) - .58) * 5)
    s.put([tuple(p) for p in points], faces, tones, 'dry')
    # A coral crown.
    reseed(3)
    for k in range(9):
        a = (k - 4) * .3
        root = people.skull(a, .5 + .1 * rand(), 1.02)
        tall = .75 - abs(k - 4) * .08
        tip = root + np.array((math.sin(a) * .35, -.05, tall))
        s.arm([root, (root + tip) / 2 + (rand(-.08, .08), 0, 0), tip], .075, .03, '#c42a4a', '#ff9a8a', skin='shell')
        for t, way in ((.45, 1), (.68, -1)):
            b = root + (tip - root) * t
            s.arm([b, b + (way * .12, -.03, .1), b + (way * .16, -.03, .27)], .045, .02, '#c42a4a', '#ffb09a', skin='shell')
    for k in (-1, 0, 1):
        spot = people.skull(k * .32, .33, 1.08)
        points, faces = ball(spot, .085 if k else .12)
        s.put(points, faces, np.repeat(ink('#f0e6da')[None], len(points), 0), 'eye')
    points, faces, tones = people.coat_mesh('#0f4a4a')
    seam, shade = plates(points, .16, 3)
    s.put(points, faces, blend(ink('#0a2f38'), ink('#2fae8c'), seam * .7 + shade * .4), 'wet')
    s.picture(TRY / 'siren.png', 3.6)


def queen():
    s = Scene(-.3, .05, .9)
    person(s, '#7f9fd6', '#3a0f66', '#2f7ce0', 6)
    for side in (-1, 1):
        s.eye((side * .315, -.67, .04), .182, '#1fd0ff', 'round', (.3, -1, .02), .35, '#7fc8e8')
        lid(s, (side * .315, -.67, .04), .2, side * .5, '#2a1258')
        s.fin([(side * .84, .0, .2), (side * .88, .05, -.05), (side * .8, .05, -.3)],
              [(side * 1.2, .1, .75), (side * 1.42, .12, .42), (side * 1.42, .15, .08), (side * 1.25, .15, -.3)], '#1a2f7a', '#5fd8ff', '#f0c258', ragged=.28)
    # Hair of living tentacles.
    reseed(21)
    for k in range(18):
        side = -1 if k % 2 else 1
        turn = side * (.62 + .15 * (k // 2))
        a, b = people.skull(turn * .7, .75, .98), people.skull(turn, .2, 1.08)
        reach = 1.12 + .055 * (k // 2) + rand(-.05, .05)
        low = -.75 - rand(0, .85)
        curl = side * rand(.16, .3)
        y = b[1] * .8 - .15
        s.arm([a, b, (side * reach, y, -.35), (side * (reach + .12), y - .05, low), (side * reach + curl, y - .12, low - .35), (side * reach + curl * 2.0, y - .15, low - .12), (side * reach + curl * 1.4, y - .17, low + .02)],
              .17, .03, '#4a1f9c', '#c89cf0', suckers=(-side * .9, .35, 0), spots='#1a0a50')
    # The crown: a gold band, tall points and sea gems.
    c = Clay((-1.4, -1.4, 0), (1.4, 1.4, 1.8), .02)
    ring = np.sqrt((c.p[..., 0] / .86) ** 2 + ((c.p[..., 1] - .15) / 1.0) ** 2)
    c.d = (np.maximum(np.abs(ring - 1.02) * .9 - .05, np.abs(c.p[..., 2] - .62 + c.p[..., 1] * .12) - .13)).astype(np.float32)
    points, faces, _ = c.mesh()
    s.put(points, faces, np.repeat(ink('#c98a24')[None], len(points), 0) * (.7 + .6 * noise(points, .08, 3))[:, None], 'gold')
    for k in range(-4, 5):
        a = k * .36
        root = np.array((math.sin(a) * .9, .15 - math.cos(a) * 1.04, .78 + .12 * math.cos(a)))
        tall = (.95, .55, .74, .46, .55)[abs(k)]
        s.spikes([root], [(math.sin(a) * .28, 0, 1)], tall, .085, '#8a5a14', '#ffe39a', 'gold')
        if k in (-2, 0, 2):
            for way in (-1, 1):
                b = root + np.array((math.sin(a) * .28, 0, 1)) * tall * .35
                s.arm([b, b + (way * .17, 0, .06), b + (way * .19, 0, tall * .42)], .045, .012, '#c98a24', '#ffe39a', skin='gold')
        points, faces = ball(root + (0, -.05, -.17), .1 if k % 2 == 0 else .06)
        s.shine(points, faces, '#2fd0ff' if k % 2 == 0 else '#dff6ff', 1.6)
    points, faces, tones = people.coat_mesh('#1c2a78')
    seam, shade = plates(points, .2, 3)
    tones = blend(tones, ink('#3f7ae0'), (seam - .6) * shade)
    s.put(points, faces, tones, 'cloth')
    s.lamp((0, -1.9, -1.1), '#4fd8ff', 8, .3)
    s.picture(TRY / 'queen.png', 3.75)


CREATURES = {crab: 'shore_crab', puffer: 'pufferfish', jelly: 'moon_jelly', turtle: 'old_turtle', piranha: 'piranhas', octopus: 'ink_octopus',
             eel: 'storm_eel', mantis: 'mantis_shrimp', siren: 'siren', shark: 'reef_shark', queen: 'tide_queen'}


def main():
    TRY.mkdir(exist_ok=True)
    for creature, foe in CREATURES.items():
        if sys.argv[1:] and creature.__name__ not in sys.argv[1:]:
            continue
        reseed(5)
        creature()
        picture = cv2.imread(str(TRY / (creature.__name__ + '.png')), cv2.IMREAD_UNCHANGED).astype(np.float32)
        solid = picture[..., 3:] / 255
        picture = picture[..., :3] * solid + np.array(NIGHT) * (1 - solid)
        cv2.imwrite(str(OUT / (foe + '.webp')), cv2.resize(picture, (SIZE, SIZE), interpolation=cv2.INTER_AREA).round().clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])


if __name__ == '__main__':
    main()
