"""Shared parts for painting the village: shapes, materials, light and brush work.

Everything is built in 3D with Blender (the `bpy` package) and then finished
like a painting. One unit is 10 pixels of the 1200 by 700 village board.
"""
import math

import bpy
import addon_utils
import cv2
import numpy as np
from mathutils import Euler, Matrix, Vector
from scipy.spatial import ConvexHull

PITCH = math.radians(40)            # How far the camera looks down.
DEPTH = math.sin(PITCH)             # One step north, seen on the board.
RISE = math.cos(PITCH)              # One step up, seen on the board.
TAU = math.tau
rng = np.random.default_rng(7)


def reseed(seed):
    global rng
    rng = np.random.default_rng(seed)


def rand(low=0.0, high=1.0):
    return float(rng.uniform(low, high))


def place(x=0, y=0, z=0, turn=0, tilt=0, lean=0, scale=1):
    """A position: turn around the up axis, tilt around x, lean around y."""
    return Matrix.Translation((x, y, z)) @ Euler((tilt, lean, turn), 'XYZ').to_matrix().to_4x4() @ Matrix.Scale(scale, 4)


# ── MATERIALS ─────────────────────────────────────────
def rgb(code):
    values = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in values], 1)


# name: dark, middle, light, noise size, bump, roughness, worn edges
PALETTE = {
    'stone': ('#24232c', '#5a5862', '#99938f', 1.1, .5, .8, .55),
    'darkstone': ('#17161f', '#3b3a48', '#6d6a76', 1.1, .5, .75, .5),
    'rock': ('#1e1b26', '#514b58', '#8e8582', .55, .8, .85, .5),
    'plaster': ('#5f4a35', '#a88a62', '#cbb088', .5, .35, .9, .15),
    'paleplaster': ('#6d6558', '#aea48e', '#d6ccb2', .5, .35, .9, .15),
    'timber': ('#1a0e09', '#3f2415', '#6b4223', 1.6, .6, .8, .5),
    'plank': ('#2a180d', '#5c3a20', '#8f6236', 1.6, .6, .8, .5),
    'redplank': ('#2b0c0b', '#6a201b', '#a04230', 1.6, .6, .8, .5),
    'blueroof': ('#0d1730', '#1f3c72', '#3f6cae', 1.4, .4, .6, .5),
    'redroof': ('#2c0c0c', '#6d2320', '#aa4a34', 1.4, .4, .7, .5),
    'greenroof': ('#101d12', '#2c4a26', '#5d7a3b', 1.4, .4, .8, .4),
    'purpleroof': ('#1b0d2c', '#44246c', '#7a48ac', 1.4, .4, .6, .5),
    'greyroof': ('#141319', '#34323d', '#625f6b', 1.4, .4, .6, .5),
    'brownroof': ('#1e120b', '#4a2e1a', '#7d5530', 1.4, .4, .8, .4),
    'tealroof': ('#081f27', '#164b58', '#36818a', 1.4, .4, .6, .5),
    'mintroof': ('#0b231c', '#1f5746', '#4a917a', 1.4, .4, .7, .5),
    'iron': ('#15161c', '#3b3f4b', '#8890a0', 2.0, .2, .38, .7),
    'gold': ('#4a2a08', '#a8721d', '#f0c258', 2.0, .15, .35, .6),
    'bark': ('#150d0a', '#38261b', '#65482f', 1.4, .9, .9, .4),
    'pine': ('#0a1d17', '#1d4a33', '#5a8a48', .8, 0, .8, 0),
    'leaf': ('#0f1c0a', '#2f4a19', '#76893a', .8, 0, .8, 0),
    'autumn': ('#24140a', '#5c3a18', '#97702f', .8, 0, .8, 0),
    'grass': ('#101c0b', '#30461b', '#6f7f35', .6, 0, .9, 0),
    'heath': ('#161a20', '#3f4438', '#7f7450', .6, 0, .9, 0),
    'wheat': ('#4a3812', '#a08836', '#e2cf7c', .8, 0, .8, 0),
    'soil': ('#150e0a', '#33231a', '#57402c', .8, .8, .95, 0),
    'hide': ('#3a1f10', '#7d4d2a', '#b98452', .7, .4, .8, .2),
    'palehide': ('#5a4530', '#9c8160', '#cdb48c', .7, .4, .8, .2),
    'straw': ('#3c2a12', '#775a28', '#b08d45', 1.4, .5, .9, .3),
    'redcloth': ('#2e080c', '#8c1d25', '#cc4440', .6, .1, .8, .1),
    'bluecloth': ('#0a1738', '#20478f', '#4c80cc', .6, .1, .8, .1),
    'goldcloth': ('#4b2b08', '#a8741c', '#e2b34c', .6, .1, .8, .1),
    'orangecloth': ('#401506', '#a8481a', '#e08838', .6, .1, .8, .1),
    'cream': ('#5d5140', '#b5a588', '#e6dabc', .6, .1, .8, .1),
    'bone': ('#51452f', '#a89a78', '#ddd2b0', 1, .3, .6, .3),
    'snow': ('#7c8aa8', '#b9c4d8', '#eef3fa', .8, .3, .6, 0),
    'moss': ('#18230b', '#3e5418', '#7d8e33', 1.5, .7, .95, 0),
}
# name: colour, strength
GLOWS = {'window': ('#ff9a30', 2.4), 'fire': ('#ff5a0c', 2.6), 'ember': ('#ffb040', 3.2), 'rune': ('#2ff0d0', 6)}
GEMS = {'amethyst': '#8a35e6', 'ruby': '#e0263f', 'emerald': '#1fae62', 'sapphire': '#2f7ff0', 'topaz': '#eda321'}
made = {}


def material(name):
    if name in made:
        return made[name]
    made[name] = mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')

    def node(kind, **inputs):
        item = nodes.new('ShaderNode' + kind)
        for key, value in inputs.items():
            item.inputs[key.replace('_', ' ')].default_value = value
        return item

    def link(a, b):
        links.new(a, b)

    if name in GLOWS:
        color, strength = GLOWS[name]
        glow = node('Emission', Color=rgb(color), Strength=strength)
        link(glow.outputs[0], out.inputs[0])
        return mat
    if name in GEMS:
        shine = node('BsdfPrincipled', Base_Color=tuple(c * .42 for c in rgb(GEMS[name])[:3]) + (1,), Roughness=.2, Metallic=.1)
        shine.inputs['Emission Color'].default_value = rgb(GEMS[name])
        facing = node('LayerWeight', Blend=.35)
        ramp = node('MapRange')
        ramp.inputs['To Min'].default_value, ramp.inputs['To Max'].default_value = .22, 0
        link(facing.outputs['Facing'], ramp.inputs['Value'])
        link(ramp.outputs[0], shine.inputs['Emission Strength'])
        link(shine.outputs[0], out.inputs[0])
        return mat

    if name == 'water':
        # Dark in the deep middle, with long pale ripples.
        long = node('Mapping')
        long.inputs['Scale'].default_value = (.16, .75, 1)
        link(node('TexCoord').outputs['Object'], long.inputs[0])
        waves = node('TexNoise', Scale=1.5, Detail=4, Roughness=.55, Distortion=1.2)
        link(long.outputs[0], waves.inputs['Vector'])
        depth = nodes.new('ShaderNodeAttribute')
        depth.attribute_name = 'tint'
        both = node('Math')
        both.operation = 'MULTIPLY_ADD'
        link(depth.outputs['Fac'], both.inputs[0])
        both.inputs[1].default_value = .32
        link(waves.outputs[0], both.inputs[2])
        ramp = node('ValToRGB')
        band = ramp.color_ramp.elements
        band[0].position, band[1].position = .36, .92
        band[0].color, band[1].color = rgb('#061a2b'), rgb('#6fb9c0')
        for spot, tone in ((.55, '#0c3a50'), (.68, '#17607a'), (.78, '#24788a')):
            band.new(spot).color = rgb(tone)
        link(both.outputs[0], ramp.inputs[0])
        water = node('BsdfPrincipled', Roughness=.25)
        link(ramp.outputs[0], water.inputs['Base Color'])
        link(water.outputs[0], out.inputs[0])
        return mat

    faded = name == 'patch'
    dark, middle, light, size, bump, rough, wear = PALETTE['soil' if faded else name]
    where = node('TexCoord')
    stretch = node('Mapping')
    if name in ('timber', 'plank', 'redplank', 'bark'):
        stretch.inputs['Scale'].default_value = (2.2, 2.2, .7)
    link(where.outputs['Object'], stretch.inputs[0])
    noise = node('TexNoise', Scale=size, Detail=7, Roughness=.68)
    link(stretch.outputs[0], noise.inputs['Vector'])
    tint = nodes.new('ShaderNodeAttribute')
    tint.attribute_name = 'tint'
    # Half of the colour comes from the part, half from the grain.
    mix = node('Math')
    mix.operation = 'MULTIPLY_ADD'
    link(noise.outputs[0], mix.inputs[0])
    mix.inputs[1].default_value = 1.0
    shift = node('Math')
    shift.operation = 'MULTIPLY_ADD'
    if not faded:
        link(tint.outputs['Fac'], shift.inputs[0])
    else:
        shift.inputs[0].default_value = .45
    vary = .34 if name.endswith('roof') else .62
    shift.inputs[1].default_value, shift.inputs[2].default_value = vary, -vary / 2
    link(shift.outputs[0], mix.inputs[2])
    ramp = node('ValToRGB')
    band = ramp.color_ramp.elements
    band[0].position, band[1].position = .26, .8
    band[0].color, band[1].color = rgb(dark), rgb(light)
    band.new(.5).color = rgb(middle)
    link(mix.outputs[0], ramp.inputs[0])
    color = ramp.outputs[0]

    def blend(kind, amount, a, b):
        item = nodes.new('ShaderNodeMixRGB')
        item.blend_type = kind
        for slot, value in zip(item.inputs, (amount, a, b)):
            if hasattr(value, 'is_output'):
                link(value, slot)
            else:
                slot.default_value = value
        return item.outputs[0]

    if wear:
        # Light catches worn edges, the way the stone golem is painted.
        soft = node('Bevel', Radius=.13)
        soft.samples = 4
        flat = nodes.new('ShaderNodeNewGeometry')
        dot = nodes.new('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        link(soft.outputs[0], dot.inputs[0])
        link(flat.outputs['Normal'], dot.inputs[1])
        edge = node('MapRange')
        for key, value in {'From Min': .995, 'From Max': .86, 'To Min': 0, 'To Max': wear}.items():
            edge.inputs[key].default_value = value
        link(dot.outputs['Value'], edge.inputs['Value'])
        color = blend('ADD', edge.outputs[0], color, tuple(c * .55 for c in rgb(light)[:3]) + (1,))
    if name in ('stone', 'darkstone', 'rock', 'greyroof', 'brownroof', 'greenroof', 'blueroof', 'tealroof', 'redroof', 'bark'):
        # Moss settles on what faces the sky.
        up = nodes.new('ShaderNodeNewGeometry')
        split = nodes.new('ShaderNodeSeparateXYZ')
        link(up.outputs['Normal'], split.inputs[0])
        spots = node('TexNoise', Scale=.42, Detail=5, Roughness=.7)
        link(where.outputs['Object'], spots.inputs['Vector'])
        cover = node('Math')
        cover.operation = 'MULTIPLY'
        link(split.outputs['Z'], cover.inputs[0])
        link(spots.outputs[0], cover.inputs[1])
        step = node('MapRange')
        low = .34 if name == 'rock' else .44
        for key, value in {'From Min': low, 'From Max': low + .1, 'To Min': 0, 'To Max': .8}.items():
            step.inputs[key].default_value = value
        link(cover.outputs[0], step.inputs['Value'])
        color = blend('MIX', step.outputs[0], color, rgb('#40521c'))
    dirt = node('AmbientOcclusion', Distance=1.1)
    dirt.samples = 6
    dirt_ramp = node('MapRange')
    for key, value in {'From Min': .25, 'From Max': .95, 'To Min': .8, 'To Max': 0}.items():
        dirt_ramp.inputs[key].default_value = value
    link(dirt.outputs['AO'], dirt_ramp.inputs['Value'])
    color = blend('MULTIPLY', dirt_ramp.outputs[0], color, rgb('#2a1d30'))
    skin = node('BsdfPrincipled', Roughness=rough, Metallic=.75 if name in ('iron', 'gold') else 0)
    link(color, skin.inputs['Base Color'])
    if bump:
        relief = node('Bump', Strength=bump, Distance=.25)
        fine = node('TexNoise', Scale=size * 3.2, Detail=6, Roughness=.65)
        link(stretch.outputs[0], fine.inputs['Vector'])
        link(fine.outputs[0], relief.inputs['Height'])
        link(relief.outputs[0], skin.inputs['Normal'])
    if faded:
        # The tint is how solid the soil is. Noise makes its edge ragged.
        clear = nodes.new('ShaderNodeBsdfTransparent')
        thick = node('MapRange')
        for key, value in {'From Min': .42, 'From Max': .78, 'To Min': 0, 'To Max': 1}.items():
            thick.inputs[key].default_value = value
        rough_edge = node('Math')
        rough_edge.operation = 'MULTIPLY_ADD'
        link(noise.outputs[0], rough_edge.inputs[0])
        rough_edge.inputs[1].default_value = .7
        link(tint.outputs['Fac'], rough_edge.inputs[2])
        link(rough_edge.outputs[0], thick.inputs['Value'])
        cover = nodes.new('ShaderNodeMixShader')
        link(thick.outputs[0], cover.inputs[0])
        link(clear.outputs[0], cover.inputs[1])
        link(skin.outputs[0], cover.inputs[2])
        link(cover.outputs[0], out.inputs[0])
        return mat
    link(skin.outputs[0], out.inputs[0])
    return mat


# ── SHAPES ────────────────────────────────────────────
class Model:
    """Collects simple shapes and turns them into one object per material."""

    def __init__(self):
        self.parts = {}
        self.solid = []
        self.at = Matrix.Identity(4)

    def add(self, mat, points, faces, where=None, tint=None):
        spot = np.array(self.at @ where if where is not None else self.at)
        points = np.asarray(points, float)
        points = points @ spot[:3, :3].T + spot[:3, 3]
        verts, polys, tints = self.parts.setdefault(mat, ([], [], []))
        base = sum(map(len, verts))
        verts.append(points)
        polys.extend([tuple(int(i) + base for i in face) for face in faces])
        tint = rand() if tint is None else tint
        tints.extend(tint if hasattr(tint, '__len__') else [tint] * len(faces))

    def patch(self, x, y, rx, ry, z=.05):
        """Bare soil that fades into the grass."""
        rings = [(0, .7), (.55, .7), (.8, .45), (1.0, .12), (1.18, -.4)]
        points = [(x + math.cos(TAU * k / 40) * rx * far, y + math.sin(TAU * k / 40) * ry * far, z) for far, _ in rings for k in range(40)]
        self.solid.append(np.repeat([solid for _, solid in rings], 40))
        self.add('patch', points, [(i * 40 + k, i * 40 + (k + 1) % 40, i * 40 + 40 + (k + 1) % 40, i * 40 + 40 + k) for i in range(4) for k in range(40)], tint=0)

    def box(self, mat, size, where, jitter=0.0, taper=1.0, tint=None):
        """A box standing on its bottom face. Taper narrows the top."""
        w, d, h = size
        points = np.array([(x * w / 2 * k, y * d / 2 * k, z) for z, k in ((0, 1), (h, taper)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        if jitter:
            points = points + rng.uniform(-jitter, jitter, points.shape)
        self.add(mat, points, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], where, tint)

    def beam(self, mat, a, b, thick, jitter=.03, deep=None, tint=None):
        a, b = Vector(a), Vector(b)
        way = b - a
        turn = way.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        self.box(mat, (thick, deep or thick, way.length), Matrix.Translation(a) @ turn, jitter, tint=tint)

    def tube(self, mat, path, radii, sides=8, tint=None, jitter=0.0):
        path = [Vector(p) for p in path]
        rings = []
        for i, point in enumerate(path):
            way = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            turn = way.to_track_quat('Z', 'Y').to_matrix()
            for k in range(sides):
                r = radii[i] * (1 + rand(-jitter, jitter))
                rings.append(point + turn @ Vector((math.cos(TAU * k / sides) * r, math.sin(TAU * k / sides) * r, 0)))
        faces = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
                 for i in range(len(path) - 1) for k in range(sides)]
        faces += [tuple(range(sides))[::-1], tuple(range((len(path) - 1) * sides, len(path) * sides))]
        self.add(mat, rings, faces, tint=tint)

    def hull(self, mat, points, where=None, tint=None):
        points = np.asarray(points, float)
        hull = ConvexHull(points)
        middle = points.mean(0)
        faces = []
        for tri, plane in zip(hull.simplices, hull.equations):
            a, b, c = points[tri]
            faces.append(tri if np.dot(np.cross(b - a, c - a), a - middle) > 0 else tri[::-1])
        self.add(mat, points, faces, where, tint)

    def rock(self, mat, size, where, points=15, tint=None):
        """A chiselled boulder."""
        spread = rng.normal(size=(points, 3))
        spread /= np.linalg.norm(spread, axis=1)[:, None]
        self.hull(mat, spread * np.array(size) * rng.uniform(.82, 1.08, (points, 1)), where, tint)

    def crystal(self, mat, size, where):
        r, h = size
        ring = [(math.cos(TAU * k / 6) * r, math.sin(TAU * k / 6) * r) for k in range(6)]
        points = [(x * .75, y * .75, 0) for x, y in ring] + [(x, y, h * rand(.6, .7)) for x, y in ring] + [(rand(-.2, .2) * r, 0, h)]
        faces = [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)] + [(6 + k, 6 + (k + 1) % 6, 12) for k in range(6)]
        self.add(mat, points, faces, where)

    def build(self, bevel=.05, smooth=()):
        objects = []
        for mat, (verts, polys, tints) in self.parts.items():
            mesh = bpy.data.meshes.new(mat)
            mesh.from_pydata(np.concatenate(verts).tolist(), [], polys)
            if mat == 'patch':
                mesh.attributes.new('tint', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(self.solid).astype(np.float32))
            else:
                mesh.attributes.new('tint', 'FLOAT', 'FACE').data.foreach_set('value', np.array(tints, np.float32))
            mesh.materials.append(material(mat))
            item = bpy.data.objects.new(mat, mesh)
            bpy.context.scene.collection.objects.link(item)
            if mat in smooth:
                mesh.shade_smooth()
            elif bevel and mat not in GEMS and mat not in GLOWS and mat not in ('pine', 'leaf', 'autumn', 'grass', 'heath', 'wheat', 'water', 'patch'):
                round_off = item.modifiers.new('bevel', 'BEVEL')
                round_off.width = bevel
                round_off.segments = 1
                round_off.limit_method = 'ANGLE'
            objects.append(item)
        return objects


# ── PLANTS ────────────────────────────────────────────
def pine(m, x, y, h=9.0, z=0.0, mat='pine'):
    m.tube('bark', [(x, y, z - .3), (x + rand(-.15, .15), y, z + h * .5), (x, y, z + h * .95)], [h * .045, h * .03, .03], 6)
    tiers = int(5 + h * .75)
    points, faces, tints = [], [], []
    for tier in range(tiers):
        up = tier / (tiers - 1)
        level = z + h * (.14 + .8 * up ** .9)
        reach = h * .31 * (1 - up) ** .85 + .22
        count = max(6, int(15 - up * 8))
        for branch in range(count):
            turn = TAU * (branch + rand(-.3, .3)) / count + tier * .7
            far = reach * rand(.78, 1.12)
            out = np.array([math.cos(turn), math.sin(turn), 0])
            side = np.array([-out[1], out[0], 0])
            start = np.array([x, y, level])
            for step in range(6):
                t = step / 5
                root = start + out * far * t * .82 + np.array([0, 0, -far * (.18 * t + .42 * t * t)])
                wide = far * .3 * (1 - t * .72)
                for way in ((-1, 1) if step < 5 else (0,)):
                    tip = root + out * far * .24 + side * wide * way + np.array([0, 0, -far * .12 - rand(0, .12)])
                    base = len(points)
                    points += [root - out * far * .1 + (0, 0, .1), root + out * far * .12, tip]
                    faces.append((base, base + 1, base + 2))
                    tints.append(np.clip(.05 + .62 * t + rand(-.16, .2) + up * .2, 0, 1))
    m.add(mat, points, faces, tint=tints)


def tree(m, x, y, h=7.0, z=0.0, mat='leaf', full=1.0):
    """A gnarled broadleaf tree."""
    lean = rand(-.6, .6)
    fork = (x + lean * .6, y, z + h * .42)
    m.tube('bark', [(x, y, z - .3), (x + lean * .1, y, z + h * .12), (x + lean * .8, y, z + h * .28), fork], [h * .1, h * .062, h * .055, h * .05], 7, jitter=.15)
    for k in range(5):
        turn = TAU * k / 5 + rand(-.4, .4)
        m.tube('bark', [(x, y, z + h * .1), (x + math.cos(turn) * h * .09, y + math.sin(turn) * h * .09, z + .15), (x + math.cos(turn) * h * .2, y + math.sin(turn) * h * .2, z - .2)], [h * .045, h * .035, .04], 5)
    points, faces, tints = [], [], []
    for k in range(7):
        turn = TAU * k / 6 + rand(-.3, .3)
        far = h * rand(.2, .3) if k < 6 else 0
        heart = np.array([fork[0] + math.cos(turn) * far, fork[1] + math.sin(turn) * far, z + h * (rand(.58, .72) if k < 6 else .84)])
        m.tube('bark', [fork, (np.array(fork) + heart) / 2 + (0, 0, -.2), heart], [h * .035, h * .024, .04], 5)
        r = h * rand(.17, .23)
        for _ in range(int(420 * full)):
            way = rng.normal(size=3)
            way /= np.linalg.norm(way)
            spot = heart + way * r * np.array([1.1, 1.1, .75]) * rand(.72, 1.06)
            side = np.cross(way, rng.normal(size=3))
            side /= np.linalg.norm(side)
            down = np.cross(way, side)
            size = h * rand(.02, .036)
            base = len(points)
            points += [spot - side * size, spot - down * size * .55 + way * .04, spot + side * size, spot + down * size * .55 + way * .04]
            faces.append((base, base + 1, base + 2, base + 3))
            tints.append(np.clip(.45 + way[2] * .42 + rand(-.2, .2), 0, 1))
    m.add(mat, points, faces, tint=tints)


def tufts(m, spots, tall=.8, mat='grass', blades=7, spread=.35):
    points, faces, tints = [], [], []
    for x, y, z in spots:
        shade = rand(.1, .9)
        for _ in range(blades):
            turn, bend = rand(0, TAU), rand(.1, .6)
            a = np.array([x + rand(-spread, spread), y + rand(-spread, spread), z - .05])
            out = np.array([math.cos(turn), math.sin(turn), 0])
            side = np.array([-out[1], out[0], 0]) * tall * .08
            h = tall * rand(.6, 1.2)
            mid = a + out * bend * h * .35 + (0, 0, h * .6)
            base = len(points)
            points += [a - side, a + side, mid + side * .7, mid - side * .7, a + out * bend * h + (0, 0, h)]
            faces += [(base, base + 1, base + 2, base + 3), (base + 3, base + 2, base + 4)]
            tints += [shade * .7, min(1, shade + .2)]
    if points:
        m.add(mat, points, faces, tint=tints)


def bare_ground(points, across, road, ground_far):
    rows = len(points) // across
    faces = [(j * across + i, j * across + i + 1, (j + 1) * across + i + 1, (j + 1) * across + i) for j in range(rows - 1) for i in range(across - 1)]
    mesh = bpy.data.meshes.new('ground')
    mesh.from_pydata(points.tolist(), [], faces)
    mesh.attributes.new('road', 'FLOAT', 'POINT').data.foreach_set('value', road)
    mesh.materials.append(ground_material(ground_far))
    mesh.shade_smooth()
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('ground', mesh))


def tone_material(name, rough=.55, bump=.25, glow=0.0):
    """A material whose colours are painted on the mesh itself."""
    if name in made:
        return made[name]
    made[name] = mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    skin.inputs['Roughness'].default_value = rough
    color = nodes.new('ShaderNodeAttribute')
    color.attribute_name = 'tone'
    links.new(color.outputs['Color'], skin.inputs['Base Color'])
    if glow:
        skin.inputs['Subsurface Weight'].default_value = glow
        skin.inputs['Subsurface Radius'].default_value = (.12, .05, .03)
    if bump:
        where, noise, relief = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeTexNoise'), nodes.new('ShaderNodeBump')
        noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 5, 6
        relief.inputs['Strength'].default_value, relief.inputs['Distance'].default_value = bump, .08
        links.new(where.outputs['Object'], noise.inputs['Vector'])
        links.new(noise.outputs[0], relief.inputs['Height'])
        links.new(relief.outputs[0], skin.inputs['Normal'])
    return mat


def toned(name, points, faces, tones, mat, smooth=True):
    """A mesh with one colour per point."""
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(points).tolist(), [], np.asarray(faces).tolist())
    full = np.ones((len(points), 4), np.float32)
    full[:, :3] = np.clip(tones, 0, 1)
    mesh.attributes.new('tone', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', full.ravel())
    mesh.materials.append(mat)
    if smooth:
        mesh.shade_smooth()
    return mesh


def mist(y, low, high, wide, color, strength, thick):
    """A standing sheet of haze, densest at its foot."""
    mat = bpy.data.materials.new('mist')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out, both = nodes.new('ShaderNodeOutputMaterial'), nodes.new('ShaderNodeMixShader')
    glow, clear = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeBsdfTransparent')
    glow.inputs[0].default_value, glow.inputs[1].default_value = rgb(color), strength
    where, split, noise = nodes.new('ShaderNodeTexCoord'), nodes.new('ShaderNodeSeparateXYZ'), nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value, noise.inputs['Detail'].default_value = 5, 4
    links.new(where.outputs['Generated'], split.inputs[0])
    links.new(where.outputs['Generated'], noise.inputs['Vector'])
    fall = nodes.new('ShaderNodeMapRange')
    for key, value in {'From Min': 0, 'From Max': 1, 'To Min': thick, 'To Max': -thick * .15}.items():
        fall.inputs[key].default_value = value
    links.new(split.outputs['Z'], fall.inputs['Value'])
    share = nodes.new('ShaderNodeMath')
    share.operation, share.use_clamp = 'MULTIPLY', True
    links.new(fall.outputs[0], share.inputs[0])
    links.new(noise.outputs[0], share.inputs[1])
    links.new(share.outputs[0], both.inputs[0])
    links.new(clear.outputs[0], both.inputs[1])
    links.new(glow.outputs[0], both.inputs[2])
    links.new(both.outputs[0], out.inputs[0])
    mesh = bpy.data.meshes.new('mist')
    mesh.from_pydata([(-wide, y, low), (wide, y, low), (wide, y, high), (-wide, y, high)], [], [(0, 1, 2, 3)])
    mesh.materials.append(mat)
    item = bpy.data.objects.new('mist', mesh)
    item.visible_shadow = item.visible_diffuse = item.visible_glossy = False
    bpy.context.scene.collection.objects.link(item)


def look(path, eye, aim, lens, size, samples=40):
    """Render a scene through an ordinary camera."""
    scene = bpy.context.scene
    camera = bpy.data.cameras.new('camera')
    camera.lens, camera.clip_end = lens, 2000
    item = bpy.data.objects.new('camera', camera)
    item.location = eye
    item.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(item)
    scene.camera = item
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.film_transparent = True
    scene.render.image_settings.file_format, scene.render.image_settings.color_mode = 'PNG', 'RGBA'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, True, 4
    scene.cycles.transparent_max_bounces = 16
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def night_sky(path):
    """Put a moonlit sky behind a render."""
    image = cv2.imread(str(path), cv2.IMREAD_UNCHANGED).astype(np.float32)
    tall, wide = image.shape[:2]
    y, x = np.mgrid[0:tall, 0:wide].astype(np.float32)
    t = np.clip(y / (tall * .36), 0, 1)[..., None]
    sky = np.array([58, 26, 20], np.float32) * (1 - t) + np.array([128, 78, 92], np.float32) * t
    clouds = sum(cv2.resize(rng.uniform(0, 1, (3 * 2 ** k, 4 * 2 ** k)).astype(np.float32), (wide, tall), interpolation=cv2.INTER_CUBIC) / 2 ** k for k in range(5)) / 1.94
    sky += (np.clip(clouds - .46, 0, 1) * 190)[..., None] * np.array([1, .72, .74], np.float32)
    off = np.hypot(x - wide * .73, y - tall * .085)
    sky += (np.exp(-off / (wide * .06)) * 130)[..., None] * np.array([1, .86, .7], np.float32)
    moon = np.clip(wide * .021 - off, 0, 1.5)[..., None] / 1.5
    sky = sky * (1 - moon) + np.array([205, 226, 238], np.float32) * moon * (.86 + .2 * np.clip(clouds, 0, 1))[..., None]
    alpha = image[..., 3:] / 255
    result = image[..., :3] * alpha + sky * (1 - alpha)
    cv2.imwrite(str(path), np.dstack([result, np.full((tall, wide), 255, np.float32)]).clip(0, 255).astype(np.uint8))


def ground_material(far):
    """Moss, dry grass and trodden earth. The road value is painted on the mesh."""
    mat = bpy.data.materials.new('ground')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    skin.inputs['Roughness'].default_value = .95
    where = nodes.new('ShaderNodeTexCoord')

    def noise(scale, detail=7):
        item = nodes.new('ShaderNodeTexNoise')
        item.inputs['Scale'].default_value, item.inputs['Detail'].default_value, item.inputs['Roughness'].default_value = scale, detail, .66
        links.new(where.outputs['Object'], item.inputs['Vector'])
        return item.outputs[0]

    def ramp(value, *stops):
        item = nodes.new('ShaderNodeValToRGB')
        band = item.color_ramp.elements
        band[0].position, band[1].position = stops[0][0], stops[-1][0]
        band[0].color, band[1].color = rgb(stops[0][1]), rgb(stops[-1][1])
        for spot, tone in stops[1:-1]:
            band.new(spot).color = rgb(tone)
        links.new(value, item.inputs[0])
        return item.outputs[0]

    def mix(kind, amount, a, b):
        item = nodes.new('ShaderNodeMixRGB')
        item.blend_type = kind
        if hasattr(amount, 'is_output'):
            links.new(amount, item.inputs[0])
        else:
            item.inputs[0].default_value = amount
        links.new(a, item.inputs[1])
        links.new(b, item.inputs[2])
        return item.outputs[0]

    tones = ('#172a30', '#2c4a47', '#48634f', '#6d7350') if far else ('#1a2a12', '#34491d', '#54622a', '#75763a')
    grass = mix('OVERLAY', .55, ramp(noise(.075), *zip((.3, .47, .6, .72), tones)), ramp(noise(1.1), (.3, '#3a3a3a'), (.7, '#b4b4b4')))
    earth = ramp(noise(.8), (.3, '#231c18'), (.5, '#4a3d31'), (.72, '#75664f'))
    road = nodes.new('ShaderNodeAttribute')
    road.attribute_name = 'road'
    edge = nodes.new('ShaderNodeMath')
    edge.operation = 'MULTIPLY_ADD'
    links.new(noise(.9), edge.inputs[0])
    edge.inputs[1].default_value = .9
    links.new(road.outputs['Fac'], edge.inputs[2])
    cover = nodes.new('ShaderNodeMapRange')
    cover.inputs['From Min'].default_value, cover.inputs['From Max'].default_value = .72, 1.05
    links.new(edge.outputs[0], cover.inputs['Value'])
    links.new(mix('MIX', cover.outputs[0], grass, earth), skin.inputs['Base Color'])
    relief = nodes.new('ShaderNodeBump')
    relief.inputs['Strength'].default_value, relief.inputs['Distance'].default_value = .7, .4
    links.new(noise(1.6), relief.inputs['Height'])
    links.new(relief.outputs[0], skin.inputs['Normal'])
    return mat


# ── LIGHT, CAMERA AND BRUSH ───────────────────────────
def studio():
    """An empty scene lit by a low warm sun and a cold sky."""
    addon_utils.enable('cycles')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('cycles')
    made.clear()
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = rgb('#6d78b8')
    world.node_tree.nodes['Background'].inputs[1].default_value = .8
    for name, color, power, size, aim in (
            ('sun', '#ffd3a0', 5.4, .05, (.5, .42, -.95)),
            ('rim', '#7f8bff', 1.5, .3, (-.8, -.75, -.42))):
        lamp = bpy.data.lights.new(name, 'SUN')
        lamp.color, lamp.energy, lamp.angle = rgb(color)[:3], power, size
        item = bpy.data.objects.new(name, lamp)
        item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(item)
        if name == 'rim':
            lamp.use_shadow = True
    return scene


def lamp(x, y, z, color='#ff9a3c', power=60, size=.3):
    light = bpy.data.lights.new('lamp', 'POINT')
    light.color, light.energy, light.shadow_soft_size = rgb(color)[:3], power, size
    item = bpy.data.objects.new('lamp', light)
    item.location = (x, y, z)
    bpy.context.scene.collection.objects.link(item)


def shadow_floor():
    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.object.is_shadow_catcher = True


def shoot(path, box, scale=2.0, samples=40, clear=True, front=False):
    """Render part of the board. The box is left, top, right, bottom in board pixels."""
    scene = bpy.context.scene
    left, top, right, bottom = [v / 10 for v in box]
    camera = bpy.data.cameras.new('camera')
    camera.type = 'ORTHO'
    camera.ortho_scale = max(right - left, bottom - top)
    camera.clip_end = 900
    item = bpy.data.objects.new('camera', camera)
    scene.collection.objects.link(item)
    pitch = 0 if front else PITCH
    item.rotation_euler = (math.pi / 2 - pitch, 0, 0)
    # The middle of the picture, moved back along the line of sight.
    middle = -(top + bottom) / 2
    up = Vector((0, math.sin(pitch), math.cos(pitch)))
    back = Vector((0, -math.cos(pitch), math.sin(pitch)))
    item.location = Vector(((left + right) / 2, 0, 0)) + up * middle + back * 300
    scene.camera = item
    scene.render.resolution_x = round((right - left) * 10 * scale)
    scene.render.resolution_y = round((bottom - top) * 10 * scale)
    scene.render.film_transparent = clear
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def strokes(image, radius):
    """Kuwahara filter: every pixel takes the calmest patch around it, like a brush dab."""
    image = image.astype(np.float32)
    grey = image[..., :3].mean(2)
    soft = lambda layer: cv2.GaussianBlur(layer, (0, 0), radius * .5)
    mean = soft(image)
    calm = soft(grey * grey) - soft(grey) ** 2
    total, weight = 0, 0
    for k in range(8):
        turn = TAU * k / 8
        move = np.float32([[1, 0, math.cos(turn) * radius], [0, 1, math.sin(turn) * radius]])
        shift = lambda layer: cv2.warpAffine(layer, move, image.shape[1::-1], borderMode=cv2.BORDER_REPLICATE)
        share = 1 / (1 + np.maximum(shift(calm), 0) / 12) ** 4
        total = total + shift(mean) * share[..., None]
        weight = weight + share
    return total / weight[..., None]


def paint(source, target, brush=3, ink=.55, quality=86, size=None):
    """Turn a render into a painting: brush dabs, dark ink in the creases, crisp light."""
    image = cv2.imread(str(source), cv2.IMREAD_UNCHANGED).astype(np.float32)
    alpha = image[..., 3:] / 255
    color = image[..., :3] * alpha
    dabs = strokes(np.dstack([color, image[..., 3]]), brush)
    body = dabs[..., :3] / np.maximum(dabs[..., 3:] / 255, .02)
    sharp = image[..., :3]
    body = np.where(alpha > .02, body * .7 + sharp * .3, body)
    grey = body.mean(2)
    # Ink sits where a pixel is darker than what is around it.
    lines = np.clip((cv2.GaussianBlur(grey, (0, 0), 2.6) - cv2.GaussianBlur(grey, (0, 0), .9)) / 26, 0, 1)
    body *= (1 - ink * lines)[..., None]
    body += (body - cv2.GaussianBlur(body, (0, 0), 1.3)) * .7
    body += (body - cv2.GaussianBlur(body, (0, 0), 14)) * .22
    body = (np.clip(body, 0, 255) / 255) ** .86
    body = body * (1 - .3) + (body * body * (3 - 2 * body)) * .3
    grey = body.mean(2, keepdims=True)
    body = np.clip(grey + (body - grey) * 1.18, 0, 1) * 255
    solid = (alpha[..., 0] > .06).astype(np.uint8)
    if solid.mean() < .98:
        # A thin dark outline holds each piece together.
        rim = cv2.distanceTransform(solid, cv2.DIST_L2, 3)
        body *= np.where(solid > 0, np.clip(.35 + rim / 3.2, 0, 1), 1)[..., None]
    # Shadows fade out before the picture ends.
    if solid.mean() < .98:
        tall, wide = solid.shape
        away = np.minimum(np.minimum(np.arange(wide), np.arange(wide)[::-1])[None, :], np.minimum(np.arange(tall), np.arange(tall)[::-1])[:, None])
        image[..., 3] *= np.where(alpha[..., 0] > .97, 1, np.clip(away / (wide * .09), 0, 1))
    result = np.dstack([body, image[..., 3]]).round().clip(0, 255).astype(np.uint8)
    if size:
        result = cv2.resize(result, size, interpolation=cv2.INTER_AREA)
    if (result[..., 3] > 250).all():
        result = result[..., :3]
    cv2.imwrite(str(target), result, [cv2.IMWRITE_WEBP_QUALITY, quality])
