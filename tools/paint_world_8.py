"""Paints the enemies of World 8 into styles/foes/.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_world_8.py             all of them
    python tools/paint_world_8.py hush        one or more by name

Bodies are carved from soft shapes, lit in Blender and finished with the same
brush as the village.
"""
import sys
import tempfile
from pathlib import Path

import cv2

import paint_kit
from paint_faces import carve, egg, grid, melt, mesh_of, rod
from paint_kit import (PALETTE, TAU, Matrix, Model, Vector, bpy, look, math, np, paint, place, rand, reseed, rgb, studio, toned)

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
SIZE = 420
PALETTE['rust'] = ('#2a0d06', '#8a3414', '#e08038', 1.4, .5, .55, .6)
near = lambda p, spot, r: np.exp(-((p - np.array(spot)) ** 2).sum(-1) / r ** 2)


def tone(code, strength=1.0):
    return np.array(rgb(code)[:3]) * strength


def mixed(a, b, share):
    share = np.clip(np.asarray(share), 0, 1)[..., None]
    return a * (1 - share) + b * share


def grain(p, size=1.0, seed=0.0):
    """Cheap smooth noise from 0 to 1."""
    total = 0
    for k, scale in enumerate((2.1, 4.3, 8.9, 17.3)):
        s = scale / size
        a, b, c = p[..., 0] * s + seed + k, p[..., 1] * s + seed * 1.7, p[..., 2] * s - seed
        total = total + (np.sin(a + 1.7 * np.sin(b * .9 + c * .6)) * np.sin(b + 1.3 * np.sin(c * 1.1)) * np.sin(c + 1.9 * np.sin(a * .8))) / 1.6 ** k
    return np.clip(.5 + total * .42, 0, 1)


def tone_material(name, rough=.55, bump=.25, glow=0.0):
    """The colors on the mesh, with dark creases, light worn ridges and fine pores."""
    mat = paint_kit.tone_material(name, rough, 0, glow)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    if 'worn' in nodes:
        return mat
    skin, color = nodes['Principled BSDF'], nodes['Attribute']

    def ramp(value, *stops):
        item = nodes.new('ShaderNodeValToRGB')
        band = item.color_ramp.elements
        band[0].position, band[1].position = stops[0][0], stops[-1][0]
        for spot, shade in stops[1:-1]:
            band.new(spot)
        for part, (_, shade) in zip(band, stops):
            part.color = (*shade, 1)
        links.new(value, item.inputs[0])
        return item.outputs[0]

    def times(a, b):
        item = nodes.new('ShaderNodeVectorMath')
        item.operation = 'MULTIPLY'
        links.new(a, item.inputs[0])
        links.new(b, item.inputs[1])
        return item

    where = nodes.new('ShaderNodeTexCoord').outputs['Object']

    def noise(scale, detail):
        item = nodes.new('ShaderNodeTexNoise')
        item.inputs['Scale'].default_value, item.inputs['Detail'].default_value, item.inputs['Roughness'].default_value = scale, detail, .7
        links.new(where, item.inputs['Vector'])
        return item.outputs[0]
    ridge = ramp(nodes.new('ShaderNodeNewGeometry').outputs['Pointiness'], (.42, (.12, .09, .2)), (.495, (.85, .85, .9)), (.51, (1, 1, 1)), (.6, (2.0, 1.85, 1.75)))
    dirt = ramp(noise(7, 8), (.34, (.42, .38, .5)), (.52, (1, 1, 1)), (.7, (1.35, 1.3, 1.2)))
    worn = times(times(color.outputs['Color'], ridge).outputs[0], dirt)
    worn.name = 'worn'
    links.new(worn.outputs[0], skin.inputs['Base Color'])
    if bump:
        relief, pores = nodes.new('ShaderNodeBump'), nodes.new('ShaderNodeBump')
        relief.inputs['Strength'].default_value, relief.inputs['Distance'].default_value = min(1, bump * 1.6), .11
        pores.inputs['Strength'].default_value, pores.inputs['Distance'].default_value = min(1, bump * 1.3), .035
        links.new(noise(4.5, 7), relief.inputs['Height'])
        links.new(noise(19, 5), pores.inputs['Height'])
        links.new(relief.outputs[0], pores.inputs['Normal'])
        links.new(pores.outputs[0], skin.inputs['Normal'])
    return mat


# ── PUTTING THINGS IN THE SCENE ───────────────────────
def show(mesh, where=None):
    item = bpy.data.objects.new(mesh.name, mesh)
    if where is not None:
        item.matrix_world = where
    bpy.context.scene.collection.objects.link(item)
    return item


def carved(name, field, low, high, step, color, mat, where=None):
    """Carve `field(p)` and paint every point with `color(points)`."""
    p = grid(low, high, step)
    d = field(p)
    for axis in range(3):
        edge = [slice(None)] * 3
        for side in (0, -1):
            edge[axis] = side
            d[tuple(edge)] = np.maximum(d[tuple(edge)], .01)
    points, faces = mesh_of(d, low, step)
    return show(toned(name, points, faces, color(points), mat), where)


def glowing(name, code, strength):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    glow, out = nodes.new('ShaderNodeEmission'), nodes.new('ShaderNodeOutputMaterial')
    glow.inputs[0].default_value, glow.inputs[1].default_value = rgb(code), strength
    mat.node_tree.links.new(glow.outputs[0], out.inputs[0])
    return mat


def lit_edges(name, edge, strength=1.6, clear=0.0, rough=.2, bump=0.0):
    """Painted on the mesh, with light in the edges. `clear` lets the middle show what is behind."""
    mat = tone_material(name, rough, bump)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin, out = nodes['Principled BSDF'], nodes['Material Output']
    facing = nodes.new('ShaderNodeLayerWeight')
    facing.inputs[0].default_value = .42
    power = nodes.new('ShaderNodeMath')
    power.operation = 'POWER'
    power.inputs[1].default_value = 2.2
    links.new(facing.outputs['Facing'], power.inputs[0])
    gain = nodes.new('ShaderNodeMath')
    gain.operation = 'MULTIPLY'
    gain.inputs[1].default_value = strength
    links.new(power.outputs[0], gain.inputs[0])
    skin.inputs['Emission Color'].default_value = rgb(edge)
    links.new(gain.outputs[0], skin.inputs['Emission Strength'])
    if clear:
        glass, both, solid = nodes.new('ShaderNodeBsdfTransparent'), nodes.new('ShaderNodeMixShader'), nodes.new('ShaderNodeMapRange')
        solid.inputs['To Min'].default_value, solid.inputs['To Max'].default_value = 1 - clear, 1
        links.new(power.outputs[0], solid.inputs['Value'])
        links.new(solid.outputs[0], both.inputs[0])
        links.new(glass.outputs[0], both.inputs[1])
        links.new(skin.outputs[0], both.inputs[2])
        links.new(both.outputs[0], out.inputs[0])
    return mat


def self_lit(name, strength=1.0, rough=.5, bump=.3):
    """Points painted brighter than .5 also give light, for cracks and glowing veins."""
    mat = tone_material(name, rough, bump)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    glow = nodes.new('ShaderNodeAttribute')
    glow.attribute_name = 'glow'
    gain = nodes.new('ShaderNodeMath')
    gain.operation = 'MULTIPLY'
    gain.inputs[1].default_value = strength
    links.new(glow.outputs['Fac'], gain.inputs[0])
    links.new(nodes['Attribute'].outputs['Color'], skin.inputs['Emission Color'])
    links.new(gain.outputs[0], skin.inputs['Emission Strength'])
    return mat


def add_glow(item, share):
    item.data.attributes.new('glow', 'FLOAT', 'POINT').data.foreach_set('value', np.clip(share, 0, 1).astype(np.float32))


def ball(mat, spot, r, squash=(1, 1, 1), turn=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24)
    item = bpy.context.object
    item.matrix_world = place(*spot, turn) @ Matrix.Diagonal((r * squash[0], r * squash[1], r * squash[2], 1))
    item.data.shade_smooth()
    item.data.materials.append(mat)
    return item


def eye(spot, r, code, slit=0.0, power=1.0, squash=(1, 1, 1), lid=.35):
    """A burning eye: hot around the pupil, dark at the rim, under a heavy slanted lid."""
    side = 1 if spot[0] > .02 else -1 if spot[0] < -.02 else 0
    low, step = (-1.1,) * 3, .05
    p = grid(low, (1.1,) * 3, step)
    points, faces = mesh_of(np.sqrt((p ** 2).sum(-1)) - 1, low, step)
    # Everything here is measured on the front, seen from the viewer.
    x, z = points[:, 0] + side * .12, points[:, 2]
    far = np.sqrt((x * squash[0]) ** 2 + (z * squash[2]) ** 2) / max(squash[0], squash[2])
    streak = .75 + .35 * np.sin(np.arctan2(z, x) * 17 + far * 5)
    hot = np.exp(-(far / .5) ** 2)
    tones = mixed(tone(code, .05), tone(code), np.clip(1.25 - far * 1.1, 0, 1) * streak)
    tones = mixed(tones, tone('#ffe9b0'), hot * .4)
    pupil = np.sqrt((x / (slit or .8)) ** 2 + (z / 1.5 if slit else z / .8) ** 2) / .42
    tones = tones * (1 / (1 + np.exp(-(pupil - 1) * 16)))[:, None]
    share = np.clip(tones.max(1) * 1.2, 0, 1)
    where = Matrix.Translation(spot) @ Matrix.Diagonal((r * squash[0], r * squash[1], r * squash[2], 1))
    item = show(toned('eye', points, faces, tones, self_lit('eyes', 1.1 * power, .12, 0)), where)
    add_glow(item, share)
    if lid:
        # The upper lid cuts the eye at an angle, lower toward the nose.
        slant = side * .5
        shade = carved('lid', lambda q: np.maximum(np.abs(np.sqrt((q ** 2).sum(-1)) - 1.1) - .1, (1 - 2 * lid) + slant * q[..., 0] - q[..., 2]),
                       (-1.35,) * 3, (1.35,) * 3, .06, lambda q: mixed(tone('#07040c'), tone(code, .16), np.clip(q[:, 2], 0, 1) * .7), tone_material('lids', .45, .3), where)
        shade.name = 'lid'
    ball(glowing('glint', '#ffffff', 2.5), (spot[0] - r * .3 * squash[0], spot[1] - r * .98 * squash[1], spot[2] + r * .12 * squash[2]), r * .09)


def tone_dark():
    name = 'dark'
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    skin = mat.node_tree.nodes['Principled BSDF']
    skin.inputs['Base Color'].default_value, skin.inputs['Roughness'].default_value = (.004, .003, .008, 1), .15
    return mat


def light(spot, code, power, size=.4):
    data = bpy.data.lights.new('light', 'POINT')
    data.color, data.energy, data.shadow_soft_size = rgb(code)[:3], power, size
    item = bpy.data.objects.new('light', data)
    item.location = spot
    bpy.context.scene.collection.objects.link(item)


def limb(name, path, radii, color, mat, sides=14):
    """A smooth bent limb through a few points."""
    path = [Vector(p) for p in path]
    fine, thick = [], []
    for i in range(len(path) - 1):
        a, b, c, d = path[max(0, i - 1)], path[i], path[i + 1], path[min(len(path) - 1, i + 2)]
        for k in range(8):
            t = k / 8
            fine.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            thick.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    fine.append(path[-1])
    thick.append(radii[-1])
    points, faces = [], []
    for i, (spot, r) in enumerate(zip(fine, thick)):
        way = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized()
        turn = way.to_track_quat('Z', 'Y').to_matrix()
        points += [spot + turn @ Vector((math.cos(TAU * k / sides) * r, math.sin(TAU * k / sides) * r, 0)) for k in range(sides)]
        if i:
            faces += [((i - 1) * sides + k, (i - 1) * sides + (k + 1) % sides, i * sides + (k + 1) % sides, i * sides + k) for k in range(sides)]
    points = np.array(points)
    along = np.repeat(np.linspace(0, 1, len(fine)), sides)
    return show(toned(name, points, faces, color(points, along), mat))


# ── THE ENEMIES ───────────────────────────────────────
def star_tick():
    shell, belly = tone_material('shell', .28, .35), self_lit('belly', 1.3, .3, .1)

    def body(p):
        d = egg(p, (0, .75, .42), (1.55, 1.25, 1.22))
        # Plates that overlap like armor.
        band = np.sqrt(p[..., 0] ** 2 * .5 + (p[..., 2] - 1.9) ** 2)
        return d - .05 * np.abs(np.sin(band * 6.2)) ** .6

    def paint_body(p):
        band = np.sqrt(p[:, 0] ** 2 * .5 + (p[:, 2] - 1.9) ** 2)
        base = mixed(tone('#2a1240'), tone('#7a3aa8'), np.abs(np.sin(band * 6.2)) ** 2 * .8 * grain(p))
        return mixed(base, tone('#d49cff'), np.clip(grain(p, .35, 3) - .8, 0, 1) * 5)
    carved('body', body, (-1.9, -.8, -1.1), (1.9, 2.2, 2.0), .03, paint_body, shell)
    # A swollen see-through belly full of light.
    low = carved('belly', lambda p: egg(p, (0, .2, -.42), (1.18, 1.0, .82)), (-1.5, -1.1, -1.5), (1.5, 1.4, .6), .03,
                 lambda p: mixed(tone('#19607c'), tone('#58f0ff'), grain(p, .7, 2) ** 2 * 1.3), belly)
    points = np.array([v.co for v in low.data.vertices])
    add_glow(low, grain(points, .7, 2) ** 3 * 1.4)

    def head(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = egg(p, (0, -.95, .12), (.72, .62, .55))
        d = melt(d, egg(m, (.34, -1.2, .42), (.3, .24, .18)), .12)
        d = melt(d, rod(m, (.22, -1.3, -.1), (.5, -1.62, -.42), .17, .1), .1)
        d = melt(d, rod(m, (.5, -1.62, -.42), (.16, -1.86, -.78), .1, .02), .05)
        return melt(d, rod(p, (0, -1.4, -.15), (0, -1.78, -.62), .13, .03), .08)
    carved('head', head, (-1.1, -2.1, -1.1), (1.1, -.2, .9), .02,
           lambda p: mixed(tone('#1c0c2b'), tone('#8d4a9c'), grain(p, .5, 5) * np.clip(p[:, 2] + .8, .1, 1)), shell)
    for x, z, r in ((.27, .2, .15), (.5, .36, .1), (.17, .47, .08)):
        for side in (-1, 1):
            eye((side * x, -1.5 + abs(x) * .45, z), r, '#ff3a2a', .45, 1)

    def leg_tone(p, along):
        return mixed(tone('#32174a'), tone('#a55fc4'), np.abs(np.sin(along * 19)) ** 3 * .8)
    for side in (-1, 1):
        for reach, up, y, foot in ((1.5, 1.25, -.4, -1.5), (1.95, .75, -.7, -1.6), (1.45, .1, -1.1, -1.7), (1.15, 1.75, .3, -.2)):
            limb('leg', [(side * .55, y * .6, -.05), (side * reach * .72, y - .2, up * .75), (side * reach, y - .35, up * .35), (side * reach * 1.02, y - .6, foot)],
                 [.17, .15, .12, .025], leg_tone, shell)
    light((0, -2.5, -1.2), '#48e8ff', 60)


def glass_drifter():
    bell = lit_edges('bell', '#6fe9ff', 2.6, .8, .08)
    inner = self_lit('inner', 1.3, .3, 0)

    def dome(p):
        turn = np.arctan2(p[..., 0], p[..., 1])
        d = egg(p, (0, 0, .45), (1.5, 1.4, 1.25))
        d = np.maximum(d, -.18 + .1 * np.cos(turn * 10) - p[..., 2])
        return np.maximum(d, -egg(p, (0, 0, .3), (1.36, 1.26, 1.1))) - .012 * np.cos(turn * 20)
    carved('bell', dome, (-1.7, -1.6, -.5), (1.7, 1.6, 1.9), .028,
           lambda p: mixed(tone('#0d4a86'), tone('#a779ff'), np.clip(p[:, 2] * .7, 0, 1)), bell)

    def core(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = egg(m, (.34, -.1, .62), (.42, .42, .5))
        d = melt(d, egg(p, (0, 0, .2), (.75, .6, .35)), .25)
        return d + .05 * np.sin(p[..., 0] * 13) * np.sin(p[..., 2] * 12 + p[..., 1] * 9)
    heart = carved('core', core, (-1, -.9, -.4), (1, .8, 1.4), .024,
                   lambda p: mixed(tone('#8a1f9c'), tone('#ff9af0'), grain(p, .6, 1)), inner)
    points = np.array([v.co for v in heart.data.vertices])
    add_glow(heart, .18 + grain(points, .6, 1) ** 2 * .6)
    for side in (-1, 1):
        eye((side * .42, -1.16, .34), .2, '#f4ffb0', .4, 1, squash=(1.15, .7, .8))
    reseed(4)
    for k in range(26):
        turn = TAU * k / 26 + rand(-.1, .1)
        far, long = rand(.55, 1.25), rand(1.2, 2.4)
        path = [(math.sin(turn) * far * w + math.sin(k * 2 + s * 4) * .16 * s, -math.cos(turn) * far * w * .9, -.05 - long * s) for s, w in ((0, 1), (.25, 1.05), (.5, .95), (.75, 1.1), (1, .9))]
        thick = rand(.03, .075)
        strand = limb('strand', path, [thick, thick * .9, thick * .7, thick * .5, .008],
                      lambda p, along: mixed(tone('#c06bff'), tone('#58e6ff'), along), inner, 8)
        add_glow(strand, np.full(len(strand.data.vertices), .28))
    for side in (-1, 1):
        for lean in (.25, .6):
            path = [(side * lean, -.35, .0), (side * lean * 1.3, -.6, -.6), (side * lean * .8, -.55, -1.2), (side * lean * 1.5, -.5, -1.9)]
            frill = limb('frill', path, [.22, .19, .14, .03], lambda p, along: mixed(tone('#e874ff'), tone('#7b3df0'), along + .3 * np.sin(along * 60)), inner, 10)
            add_glow(frill, np.full(len(frill.data.vertices), .2))
    light((0, -.2, .6), '#ff8df5', 45, .2)


def moss_pilot():
    metal, flesh = tone_material('metal', .4, .5), tone_material('flesh', .55, .3, .1)
    glass = lit_edges('glass', '#bfe8ff', 1.1, .97, .04)

    def suit(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(egg(p, (0, .3, -1.75), (1.45, .95, .95)), egg(m, (1.35, .3, -1.35), (.62, .6, .55)), .12)
        ring = np.sqrt((np.sqrt(p[..., 0] ** 2 + (p[..., 1] - .1) ** 2) - 1.02) ** 2 + (p[..., 2] + .82) ** 2) - .2
        turn = np.arctan2(p[..., 0], p[..., 1])
        bolts = np.sqrt((np.mod(turn + TAU / 24, TAU / 12) - TAU / 24) ** 2 * 1.2 + (np.sqrt(p[..., 0] ** 2 + (p[..., 1] - .1) ** 2) - 1.21) ** 2 + (p[..., 2] + .78) ** 2) - .07
        d = np.minimum(np.minimum(d, ring), bolts)
        hose = np.sqrt((np.sqrt((m[..., 0] - .72) ** 2 + (p[..., 2] + 1.6) ** 2) - .42) ** 2 + (p[..., 1] + .6) ** 2) - .11 - .025 * np.sin(np.arctan2(m[..., 0] - .72, p[..., 2] + 1.6) * 22)
        return np.minimum(d, hose)

    def suit_tone(p):
        brass = np.exp(-((p[:, 2] + .82) / .24) ** 2)
        base = mixed(tone('#3c4a55'), tone('#a7a08a'), grain(p, 1, 2))
        base = mixed(base, mixed(tone('#4e2c0c'), tone('#e0a044'), grain(p, .6, 1)), brass)
        moss = (grain(p, .9, 7) - .5) * 4 * np.clip(p[:, 2] + 2.1, 0, 1)
        return mixed(base, mixed(tone('#1d3509'), tone('#8fb52c'), grain(p, .25, 4)), moss)
    carved('suit', suit, (-2.1, -1.2, -2.5), (2.1, 1.4, -.4), .03, suit_tone, metal)

    def face(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(egg(p, (0, .12, -.1), (.58, .52, .74)), egg(p, (0, .1, -.72), (.72, .6, .3)), .2)
        cap = np.maximum(egg(p, (0, .1, .42), (.9, .85, .52)), .3 + .06 * np.sin(np.arctan2(p[..., 0], p[..., 1]) * 9) - p[..., 2])
        d = melt(d, cap, .07)
        d = carve(d, egg(m, (.25, -.42, .0), (.19, .2, .13)), .07)
        d = melt(d, rod(m, (.07, -.5, .1), (.42, -.36, .24), .06, .05), .05)
        d = carve(d, rod(m, (0, -.42, -.38), (.33, -.33, -.27), .055, .02), .04)
        for x, z, r in ((.62, .36, .17), (-.55, .55, .14), (.05, .82, .16)):
            d = melt(d, egg(p, (x, -.35 if z < .8 else -.1, z), (r, r, r * .6)), .05)
        return d

    def face_tone(p):
        cap = np.clip((p[:, 2] - .28) * 9, 0, 1)
        base = mixed(tone('#6d6a3a'), tone('#d9d49a'), grain(p, .5, 2))
        spots = np.clip((grain(p, .55, 9) - .62) * 9, 0, 1)
        top = mixed(mixed(tone('#7c1420'), tone('#e2472e'), grain(p, .8, 3)), tone('#ffe9b8'), spots)
        base = mixed(base, tone('#1c1608'), near(np.abs(p) * (1, 0, 1), (.25, 0, 0), .2) * (p[:, 1] < 0) * .85)
        return mixed(base, top, cap)
    carved('face', face, (-1.05, -.85, -1.1), (1.05, 1.1, 1.05), .02, face_tone, flesh)
    for side in (-1, 1):
        eye((side * .25, -.36, .0), .115, '#c8ff3a', 0, 1)
    # The helmet, cracked open on one side.
    carved('helmet', lambda p: np.maximum(np.abs(egg(p, (0, .1, .12), (1.18, 1.15, 1.18))) - .02, -egg(p, (.95, -.75, .95), (.62, .6, .5)) - .06 * np.sin(p[..., 0] * 19 + p[..., 2] * 13)),
           (-1.3, -1.2, -1.0), (1.3, 1.4, 1.45), .024, lambda p: np.repeat(tone('#7fb4c9')[None], len(p), 0), glass)
    m = Model()
    reseed(3)
    for _ in range(46):
        x = rand(-1.7, 1.7)
        spot = (x, -.35 - rand(0, .5), -1.0 - abs(x) * .32 - rand(0, .5))
        stem = rand(.12, .32)
        limb('stem', [spot, (spot[0] + rand(-.05, .05), spot[1] - .04, spot[2] + stem * .5), (spot[0] + rand(-.08, .08), spot[1] - .08, spot[2] + stem)], [.03, .024, .02],
             lambda p, along: np.repeat(tone('#cfc58c')[None], len(p), 0), flesh, 7)
        ball(glowing('cap', '#a6e83a', rand(.5, 1.5)), (spot[0], spot[1] - .08, spot[2] + stem), rand(.045, .1), (1, 1, .6))
    light((0, -.95, -.35), '#d7ff70', 14, .2)


def pebblekin():
    reseed(12)
    m = Model()
    # A crowd of rocks around one warm heart, with a brow and a jaw.
    for x, y, z, size in ((0, .2, 1.05, (.85, .6, .42)), (-.62, -.25, .62, (.52, .36, .22)), (.62, -.25, .62, (.52, .36, .22)), (0, -.1, -.78, (.92, .5, .36)),
                          (-1.0, .15, .1, (.36, .45, .55)), (1.0, .15, .1, (.36, .45, .55)), (0, -.42, .02, (.2, .28, .27)), (-.5, -.35, -.32, (.32, .24, .2)), (.5, -.35, -.32, (.32, .24, .2)),
                          (0, .7, .2, (1.0, .5, .9))):
        m.rock('rock' if y < .5 else 'darkstone', size, place(x, y, z, rand(-.25, .25), 0, x * -.28 if z > .5 and x else rand(-.15, .15)), 24, rand(.25, .8))
    for _ in range(26):
        turn, far = rand(0, TAU), rand(1.45, 2.1)
        s = rand(.07, .3) * (1.15 if far < 1.8 else .7)
        m.rock('rock', (s, s * .8, s * .85), place(math.cos(turn) * far, rand(-.5, .5), math.sin(turn) * far * .98, rand(0, TAU), rand(0, TAU)), 14)
    for x, z, turn, h in ((-.5, 1.28, -.5, .75), (.1, 1.4, .05, 1.0), (.6, 1.25, .55, .7), (-1.25, -.05, -1.6, .55), (1.25, .1, 1.5, .6)):
        m.crystal('amethyst', (.15, h), place(x, 0, z - .1, 0, 0, turn))
        m.crystal('amethyst', (.09, h * .6), place(x + .17, -.1, z - .1, 0, 0, turn + .4))
    m.build(.035)
    heart = carved('heart', lambda p: egg(p, (0, .32, .05), (.86, .8, .86)) - .1 * np.abs(np.sin(p[..., 0] * 9 + 2 * np.sin(p[..., 2] * 5))) * np.abs(np.sin(p[..., 2] * 8)), (-1.1, -.8, -1.1), (1.1, 1.4, 1.2), .03,
                   lambda p: mixed(tone('#12052e'), tone('#8a3df0'), grain(p, .5, 3) ** 2.2 * 1.3), self_lit('heart', .9, .2, .4))
    add_glow(heart, grain(np.array([v.co for v in heart.data.vertices]), .5, 3) ** 3)
    for side in (-1, 1):
        eye((side * .46, -.42, .25), .17, '#ffd23a', 0, 1, squash=(1.3, .6, .7), lid=.42)
    for spot in ((0, -.6, -.45), (-.75, -.7, .1), (.75, -.7, .1), (0, -.3, .85)):
        light(spot, '#a45cff', 16, .15)


def hush():
    skin, cloth = tone_material('skin', .32, .18, .2), tone_material('cloth', .75, .5)

    def head(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(egg(p, (0, .15, .62), (.78, .86, 1.0)), egg(p, (0, -.12, -.32), (.46, .52, .72)), .3)
        # Two long crests sweep up and back.
        d = melt(d, rod(m, (.42, .25, 1.05), (1.12, .55, 1.75), .38, .07), .3)
        d = melt(d, rod(m, (1.0, .55, 1.6), (1.02, .7, 2.3), .15, .02), .15)
        d = melt(d, egg(m, (.38, -.34, -.05), (.2, .2, .15)), .16)
        d = carve(d, egg(m, (.33, -.74, .3), (.3, .28, .2)), .12)
        d = carve(d, egg(p, (0, -.86, .98), (.13, .2, .22)), .08)
        d = carve(d, egg(m, (.42, -.52, -.55), (.13, .25, .3)), .2)
        d = melt(d, rod(p, (0, -.68, .5), (0, -.72, -.12), .05, .05), .1)
        d = melt(d, rod(p, (0, .25, -.8), (0, .35, -2.2), .27, .34), .2)
        for x in (.07, .2):
            d = carve(d, rod(m, (x, -.95, -.52), (x * .7, -.9, -.85), .012, .008), .03)
        return d

    def head_tone(p):
        m = np.abs(p) * (1, 0, 1)
        base = mixed(tone('#2f2a63'), tone('#a99ad0'), .35 + .6 * grain(p, 1.4, 1))
        base = mixed(base, tone('#3a1f66'), near(m, (.33, 0, .3), .36) * (p[:, 1] < -.2))
        base = mixed(base, tone('#46e0d0'), np.clip(np.sin(p[:, 2] * 15 + np.abs(p[:, 0]) * 7) - .55, 0, 1) * np.clip(p[:, 2] - 1.0, 0, 1) * 2.2)
        return mixed(base, tone('#2c2350'), np.clip(-.75 - p[:, 2], 0, 1) * 1.6)
    carved('head', head, (-1.4, -1.1, -2.1), (1.4, 1.3, 2.5), .024, head_tone, skin)
    for side in (-1, 1):
        ball(tone_dark(), (side * .32, -.56, .3), .26, (1.05, .72, .74))
        ball(glowing('iris', '#43ffe4', 1.6), (side * .315, -.735, .3), .062, (.6, .4, 1.4))
        ball(glowing('glint', '#ffffff', 5), (side * .32 - .1, -.74, .39), .026)
    ball(glowing('mind', '#43ffe4', 1.3), (0, -.66, .98), .1, (.75, .6, 1.4))

    def robe(p):
        far = np.sqrt((p[..., 0] / 1.08) ** 2 + (p[..., 1] - .4) ** 2)
        turn = np.arctan2(p[..., 0], -(p[..., 1] - .4))
        collar = np.abs(far - .72 - (p[..., 2] + 1.6) * .5) - .055
        top = -.1 - 1.15 * np.exp(-(turn / .85) ** 2)
        collar = np.maximum(collar, np.maximum(p[..., 2] - top, -2.3 - p[..., 2]))
        body = egg(p, (0, .4, -2.45), (1.75, 1.0, 1.0)) + .05 * np.sin(p[..., 0] * 11)
        return np.minimum(collar, body)

    def robe_tone(p):
        base = mixed(tone('#170f33'), tone('#4b34a0'), grain(p, .9, 3))
        far = np.sqrt((p[:, 0] / 1.08) ** 2 + (p[:, 1] - .4) ** 2)
        turn = np.arctan2(p[:, 0], -(p[:, 1] - .4))
        rim = np.exp(-((p[:, 2] - (-.16 - 1.15 * np.exp(-(turn / .85) ** 2))) / .06) ** 2) * (far > .6)
        return mixed(base, tone('#e8b75a'), rim)
    carved('robe', robe, (-2.0, -1.2, -2.5), (2.0, 1.7, .1), .03, robe_tone, cloth)
    m = Model()
    m.crystal('sapphire', (.17, .46), place(0, -.78, -1.92))
    m.build()
    light((0, -1.6, .5), '#43ffe4', 9, .3)


def rust_swarm():
    reseed(9)
    m = Model()

    def face(p):
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])
        d = melt(egg(p, (0, .1, .35), (1.15, .85, 1.05)), egg(p, (0, -.1, -.72), (.72, .6, .6)), .25)
        d = carve(d, egg(q, (.46, -.72, .3), (.36, .5, .26)), .08)
        d = carve(d, egg(p, (0, -.75, -.72), (.52, .4, .2)), .08)
        return carve(d, egg(p, (0, -.9, -.14), (.13, .3, .2)), .06)
    low, step = (-1.5, -1.2, -1.6), .05
    points, faces = mesh_of(face(grid(low, (1.5, 1.2, 1.6), step)), low, step)
    show(toned('dark', points * .93, faces, np.repeat(tone('#160806')[None], len(points), 0), tone_material('soot', .9, .6)))

    def mite(spot, out, size):
        """One little beetle: a split shell, a head and pincers."""
        turn = Vector(out).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        at = Matrix.Translation(spot) @ turn @ Matrix.Rotation(rand(0, TAU), 4, 'Z') @ Matrix.Scale(size, 4)
        shade = 'rust' if rand() < .72 else 'iron' if rand() < .7 else 'gold'
        for side in (-1, 1):
            m.rock(shade, (.42, .85, .34), at @ place(side * .3, 0, .1, side * .16), 16, rand())
            m.beam('iron', at @ Vector((side * .15, .9, .1)), at @ Vector((side * .1, 1.55, .2)), .13 * size, 0)
            for y in (-.4, .1, .6):
                m.beam('iron', at @ Vector((side * .5, y, 0)), at @ Vector((side * 1.15, y * 1.4, -.1)), .09 * size, 0)
        m.rock('iron', (.32, .3, .25), at @ place(0, .85, .1), 12)
    order = np.random.default_rng(2).permutation(len(points))
    taken = []
    middle = np.array((0, .1, 0))
    for index in order:
        spot = points[index]
        if spot[1] > .35 or any(((spot - other) ** 2).sum() < .034 for other in taken):
            continue
        taken.append(spot)
        out = spot - middle
        mite(spot, out / np.linalg.norm(out) + (rand(-.35, .35), rand(-.5, 0), rand(-.35, .35)), rand(.11, .16))
    for k in range(120):
        turn, far = rand(0, TAU), 1.25 + abs(rand(-.5, .95))
        spot = np.array((math.cos(turn) * far, rand(-.7, .6), math.sin(turn) * far * .95 - .05))
        mite(spot, (rand(-1, 1), rand(-1.2, -.2), rand(-1, 1)), rand(.05, .13) * (1.35 - .3 * far / 2))
    m.build(.012)
    for side in (-1, 1):
        eye((side * .45, -.42, .32), .2, '#ff7a1c', .4, 1.3, squash=(1.25, .7, .85))
        light((side * .45, -.75, .3), '#ff6a14', 12, .15)
    ball(glowing('maw', '#ff4a0c', 1.2), (0, -.28, -.74), .3, (1.35, .5, .42))
    light((0, -.8, -.75), '#ff5210', 12, .15)


def star_strider():
    shell, bone = self_lit('hide', 1.6, .42, .45), tone_material('bone', .45, .4)

    def head(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        # A long helm-like skull with a crown of three fins and one tall eye.
        d = melt(egg(p, (0, .15, .55), (.82, .85, .92)), egg(p, (0, -.2, -.45), (.5, .5, .85)), .28)
        d = melt(d, rod(m, (.55, .1, 1.0), (1.35, .3, 1.95), .3, .03), .22)
        d = melt(d, rod(p, (0, .1, 1.2), (0, .35, 2.25), .3, .03), .2)
        d = melt(d, rod(m, (.6, -.1, .1), (1.25, -.2, -.65), .24, .03), .16)
        d = melt(d, rod(m, (.3, -.45, -.75), (.42, -.75, -1.5), .16, .02), .12)
        d = carve(d, egg(p, (0, -.88, .42), (.33, .4, .56)), .1)
        d = melt(d, np.maximum(np.abs(np.sqrt((p[..., 0] / .72) ** 2 + ((p[..., 2] - .42) / 1.1) ** 2) - .52) - .06, np.abs(p[..., 1] + .6) - .18), .1)
        return d - .025 * np.sin(p[..., 2] * 17 + np.abs(p[..., 0]) * 9) * (p[..., 1] < .4)

    def veins(p):
        lines = np.abs(np.sin(p[:, 2] * 5.2 + 2.2 * np.sin(np.abs(p[:, 0]) * 4.5 + p[:, 1] * 2)))
        return np.clip(1 - lines / .1, 0, 1) * (np.abs(p[:, 0]) > .42)

    def head_tone(p):
        base = mixed(tone('#0f1c38'), tone('#5f86b8'), grain(p, 1.1, 2) * .9)
        base = mixed(base, tone('#c9d6de'), np.clip((np.linalg.norm(p * (1, .3, .8) - (0, 0, .3), axis=1) - 1.05) * 1.3, 0, 1))
        return mixed(base, tone('#59d0ff'), veins(p))
    skull = carved('head', head, (-1.6, -1.2, -1.7), (1.6, 1.3, 2.4), .027, head_tone, shell)
    add_glow(skull, veins(np.array([v.co for v in skull.data.vertices])))
    ball(tone_dark(), (0, -.42, .42), .42, (.72, .55, 1.15))
    ball(glowing('iris', '#3fb8f0', 1.1), (0, -.56, .42), .24, (.85, .55, 1.5))
    ball(tone_dark(), (0, -.67, .42), .13, (.5, .5, 2.0))
    ball(glowing('glint', '#ffffff', 7), (-.09, -.72, .6), .035)
    # Three legs arch behind the head.

    def leg_tone(p, along):
        return mixed(tone('#101b33'), tone('#6f93bd'), np.abs(np.sin(along * 26)) ** 4 + .15)
    for side, y in ((-1, .4), (1, .4)):
        leg = limb('leg', [(side * .3, .6, -.6), (side * 1.25, y + .2, .55), (side * 1.85, y, .75), (side * 1.95, y - .3, -.4), (side * 1.7, y - .6, -2.4)], [.3, .27, .25, .19, .1], leg_tone, shell)
        add_glow(leg, np.zeros(len(leg.data.vertices)))
    chest = carved('chest', lambda p: egg(p, (0, .75, -1.35), (1.15, .75, 1.0)) - .04 * np.sin(p[..., 2] * 14), (-1.4, -.2, -2.5), (1.4, 1.7, -.2), .035, head_tone, shell)
    add_glow(chest, veins(np.array([v.co for v in chest.data.vertices])))
    reseed(21)
    m = Model()
    for _ in range(16):
        turn = rand(0, TAU)
        far = rand(1.5, 2.2)
        s = rand(.06, .2)
        m.rock('darkstone', (s, s, s * .8), place(math.cos(turn) * far, rand(-.9, 0), math.sin(turn) * far, rand(0, 6), rand(0, 6)), 13)
    m.build(.02)
    light((0, -1.3, .4), '#5fd8ff', 22, .2)


def brood_lantern():
    shell, sac = tone_material('chitin', .25, .3), self_lit('sac', 1.7, .25, 0)

    def head(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(egg(p, (0, .05, .1), (.72, .72, .8)), egg(p, (0, -.35, -.5), (.46, .5, .5)), .22)
        d = melt(d, rod(m, (.35, 0, .6), (1.0, .35, 1.25), .32, .12), .22)
        d = melt(d, rod(m, (1.0, .35, 1.25), (1.62, .3, 1.15), .12, .02), .08)
        d = melt(d, rod(m, (.25, .1, .75), (.5, .5, 1.95), .24, .02), .18)
        d = melt(d, rod(m, (.12, -.6, .42), (.62, -.45, .52), .12, .1), .08)
        d = carve(d, egg(m, (.4, -.68, .16), (.27, .25, .17)), .08)
        d = melt(d, rod(m, (.4, -.45, -.5), (.62, -.95, -.85), .15, .1), .1)
        d = melt(d, rod(m, (.62, -.95, -.85), (.13, -1.15, -1.3), .1, .015), .05)
        d = melt(d, rod(m, (.2, -.75, -.7), (.17, -.95, -1.05), .075, .012), .04)
        return d - .02 * np.sin(p[..., 2] * 21 + np.abs(p[..., 0]) * 8)

    def head_tone(p):
        base = mixed(tone('#1a0a12'), tone('#8e2338'), grain(p, .9, 4) * np.clip(p[:, 2] * .35 + .85, .3, 1.2))
        tips = np.clip((np.linalg.norm(p - (0, -.1, 0), axis=1) - 1.0) * 1.3, 0, 1)
        return mixed(base, tone('#ffb45c'), tips * .75)
    carved('head', head, (-1.8, -1.35, -1.45), (1.8, 1.1, 2.1), .025, head_tone, shell)
    for side in (-1, 1):
        eye((side * .38, -.52, .16), .2, '#ffe04a', .3, 1, squash=(1.2, .7, .75))
        eye((side * .2, -.68, .52), .06, '#ffe04a', .4, 1)
        eye((side * .55, -.46, .62), .055, '#ffe04a', .4, 1)

    # Glowing brood sacs hang from her crown and shoulders.
    reseed(8)
    spots = [(-1.35, .1, .3, .44), (1.35, .1, .3, .44), (-1.0, .55, -.55, .5), (1.0, .55, -.55, .5), (-1.65, .5, -.75, .38), (1.65, .5, -.75, .38), (0, .75, 1.35, .5), (-.75, .9, 1.35, .3), (.75, .9, 1.35, .3), (-1.35, .1, -1.4, .47), (1.35, .1, -1.4, .47)]
    for x, y, z, r in spots:
        def skin_tone(p, r=r):
            veins = np.clip(1 - np.abs(np.sin(p[:, 0] / r * 4 + 2 * np.sin(p[:, 2] / r * 3))) / .22, 0, 1)
            curl = np.array((np.sin(p[:, 2] / r * 3.2) * r * .22, 0 * r, 0 * r), dtype=object)[0].astype(float)
            inside = near(p + np.stack([curl, 0 * curl, 0 * curl], -1), (0, -r * .75, -r * .1), r * .42)
            return mixed(mixed(tone('#6b1c06'), tone('#ff9a2c'), np.clip(.45 - p[:, 2] / r * .6, 0, 1)), tone('#2a0606'), np.clip(veins * .8 + inside * 1.1, 0, 1))
        item = carved('sac', lambda p: egg(p, (0, 0, 0), (r, r, r * 1.18)), (-r * 1.3,) * 3, (r * 1.3,) * 3, r / 16, skin_tone, sac, place(x, y, z))
        points = np.array([v.co for v in item.data.vertices])
        add_glow(item, np.clip(.24 - points[:, 2] / r * .16, 0, 1) * (1 - near(points, (0, -r * .5, -r * .1), r * .5)))
        limb('cord', [(x * .55, y + .15, z + .5), (x * .85, y + .05, z + r * 1.35), (x, y, z + r * 1.05)], [.1, .07, .1], lambda p, along: np.repeat(tone('#5e1a28')[None], len(p), 0), shell, 9)
        light((x, y - r - .25, z), '#ff8a24', 5, .2)
    carved('chest', lambda p: egg(p, (0, .55, -1.45), (1.25, .7, .95)) - .05 * np.abs(np.sin(p[..., 2] * 8)), (-1.5, -.3, -2.5), (1.5, 1.5, -.3), .035, head_tone, shell)


def echo_twin():
    def face(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(egg(p, (0, .15, .35), (.72, .8, .9)), egg(p, (0, -.1, -.4), (.5, .55, .72)), .25)
        d = melt(d, rod(m, (.05, -.62, .3), (.52, -.45, .48), .1, .07), .1)
        d = carve(d, egg(m, (.28, -.74, .14), (.25, .22, .12)), .08)
        d = melt(d, rod(p, (0, -.62, .2), (0, -.86, -.2), .06, .09), .08)
        d = melt(d, egg(m, (.36, -.42, -.14), (.18, .18, .14)), .14)
        d = carve(d, rod(m, (0, -.72, -.5), (.2, -.62, -.46), .03, .015), .04)
        d = melt(d, rod(p, (0, .2, -.7), (0, .3, -2.0), .3, .42), .2)
        d = melt(d, rod(m, (0, .35, -2.0), (1.15, .35, -2.15), .5, .3), .25)
        # Hair of drawn-out light.
        for k, (x, z) in enumerate(((.2, 1.95), (.62, 1.75), (.95, 1.35), (1.12, .85))):
            d = melt(d, rod(m, (x * .45, .2, .85), (x, .45, z), .22, .015), .1)
        # Cut like a gem.
        return d

    def make(where, dark, bright, edge, strength, clear, eyes):
        mat = lit_edges('spirit' + edge, edge, strength, clear, .18, .5)
        body = carved('spirit', face, (-1.5, -1.1, -2.4), (1.5, 1.2, 2.1), .027,
               lambda p: mixed(tone(dark), tone(bright), np.clip(.15 + .45 * grain(p, 1.3, 2) + .3 * np.sin(p[:, 2] * 24 + 3 * np.sin(p[:, 0] * 3)) ** 8, 0, 1)), mat, where)
        cut = body.modifiers.new('cut', 'DECIMATE')
        cut.ratio = .012
        body.data.shade_flat()
        for side in (-1, 1):
            item = ball(glowing('eyes' + eyes, eyes, 2.2), (0, 0, 0), .13, (1.45, .5, .55))
            item.matrix_world = where @ place(side * .29, -.62, .13, 0, 0, -side * .32) @ Matrix.Diagonal((.2, .08, .06, 1))
    make(place(-.48, -.25, 0, .22), '#0a1f5c', '#3f7dff', '#6ff0ff', 1.5, 0, '#eaffff')
    make(place(.72, .75, .14, -.3, scale=1.04), '#3a0a58', '#c43cf0', '#ff7af2', 1.6, .75, '#ffe3ff')
    m = Model()
    reseed(5)
    for _ in range(34):
        x, z = rand(-2.1, 2.1), rand(-1.9, 2.0)
        if abs(x) < 1.25:
            continue
        m.crystal('sapphire' if x < 0 else 'amethyst', (rand(.03, .08), rand(.15, .4)), place(x, rand(-.6, .4), z, 0, rand(-.4, .4), rand(-.5, .5)))
    m.build()


def void_collector():
    mask, cloth, skin = tone_material('mask', .22, .1), tone_material('cloth', .85, .6), tone_material('skin', .4, .3)

    def visor(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = egg(p, (0, 0, .2), (.68, .55, .95))
        d = melt(d, rod(p, (0, -.4, .15), (0, -.98, -.75), .2, .035), .22)     # a long beak
        d = melt(d, rod(m, (.1, -.5, .55), (.55, -.25, .8), .08, .05), .1)
        for x, z, r in ((.29, .33, .17), (.42, .74, .1), (.38, -.1, .1)):
            d = carve(d, egg(m, (x, -.5 + x * .35, z), (r, .22, r * .85)), .04)
        return d

    def visor_tone(p):
        m = np.abs(p) * (1, 0, 1)
        base = mixed(tone('#a89a86'), tone('#f6ecd6'), .3 + .7 * grain(p, 1.5, 2))
        gold = np.exp(-((np.abs(p[:, 0]) - .06) / .022) ** 2) + sum(np.exp(-((np.linalg.norm((m - np.array((x, 0, z))) * (1, 0, 1.15), axis=1) - r * 1.22) / .028) ** 2) for x, z, r in ((.29, .33, .17), (.42, .74, .1), (.38, -.1, .1)))
        cracks = np.clip(1 - np.abs(np.sin(p[:, 0] * 5 + 3 * np.sin(p[:, 2] * 3.3 + 1))) / .035, 0, 1) * (p[:, 0] > .1)
        return mixed(mixed(base, tone('#2b1d1c'), cracks * .8), tone('#d99a2c'), gold * (p[:, 1] < 0))
    carved('mask', visor, (-.95, -1.15, -1.0), (.95, .75, 1.3), .018, visor_tone, mask)
    for x, z, r in ((.29, .33, .13), (.42, .74, .075), (.38, -.1, .075)):
        for side in (-1, 1):
            eye((side * x, -.38 + x * .35, z), r, '#e64bff', .4, 1)

    def hood(p):
        fold = .05 * np.sin(np.arctan2(p[..., 0], p[..., 2] + 1.0) * 17 + p[..., 1] * 5)
        d = np.abs(egg(p, (0, .28, .3), (1.12, 1.08, 1.42))) - .08 + fold * .5
        d = np.maximum(d, -egg(p, (0, -.95, .12), (.82, .95, 1.12)))
        d = melt(d, rod(p, (0, .35, 1.5), (.3, .75, 2.05), .3, .03), .25)
        body = egg(p, (0, .55, -2.0), (1.85, 1.0, 1.25)) + fold
        return melt(np.maximum(d, -1.3 - p[..., 2]), body, .12)

    def hood_tone(p):
        base = mixed(tone('#0f0a1d'), tone('#4a2467'), grain(p, 1.0, 4))
        front = np.exp(-(egg(p, (0, -.95, .12), (.82, .95, 1.12)) / .06) ** 2) * (p[:, 2] > -1.1)
        stars = np.clip((grain(p, .22, 8) - .87) * 18, 0, 1)
        return mixed(mixed(base, tone('#8fb8ff'), stars), tone('#c98a2a'), front)
    carved('hood', hood, (-2.1, -.95, -2.5), (2.1, 1.7, 2.2), .032, hood_tone, cloth)

    # Long thin arms, each with something that belongs to someone else.
    def arm_tone(p, along):
        return mixed(tone('#3b2650'), tone('#a98ab8'), .25 + .6 * grain(p, .5, 2))
    for side, hand_at, elbow in ((-1, (-1.42, -.95, .75), (-1.95, -.2, -.35)), (1, (1.42, -.95, .75), (1.95, -.2, -.35)), (-1, (-.95, -1.25, -1.25), (-1.7, -.5, -1.75)), (1, (.95, -1.25, -1.25), (1.7, -.5, -1.75))):
        limb('arm', [(side * .9, .2, -1.35), elbow, hand_at], [.17, .12, .085], arm_tone, skin)
        x, y, z = hand_at
        for k in range(4):
            lean = (k - 1.5) * .11
            limb('finger', [(x + lean * .6, y, z), (x + lean * 1.5, y - .14, z + .2), (x + lean * 1.3, y - .2, z + .4)], [.045, .035, .012], arm_tone, skin, 8)
    m = Model()
    m.crystal('ruby', (.17, .5), place(-1.42, -1.08, .95))
    m.crystal('emerald', (.17, .5), place(1.42, -1.08, .95))
    for x, turn in ((-.95, .25), (.95, -.25)):
        # Stolen cards.
        for k in (-1, 0, 1):
            where = place(x + k * .12, -1.42 - k * .03, -1.15, 0, -.15, turn + k * .28)
            m.box('gold', (.36, .02, .52), where, tint=.8)
            m.box('bluecloth' if k else 'redcloth', (.3, .03, .45), where @ place(0, -.004, .035), tint=.6)
    m.box('gold', (.34, .06, .34), place(0, -.62, -1.55, 0, 0, .785), tint=.8)
    m.crystal('amethyst', (.1, .3), place(0, -.68, -1.45))
    m.build(.015)
    light((0, -1.5, .3), '#e64bff', 7, .3)


def hollow_star():
    rock, fire = self_lit('crust', 1.8, .65, .9), glowing('fire', '#ff8a1e', 2.4)

    def cracks(p):
        way = p / np.linalg.norm(p, axis=-1, keepdims=True)
        a = way[..., 0] * 3.1 + 1.1 * np.sin(way[..., 2] * 4.3 + way[..., 1] * 2)
        b = way[..., 2] * 3.4 + 1.2 * np.sin(way[..., 0] * 4.1 + 1.7)
        c = (way[..., 0] - way[..., 2]) * 2.6 + .9 * np.sin(way[..., 1] * 5 + way[..., 0] * 3)
        return np.minimum(np.minimum(np.abs(np.sin(a * 1.7)), np.abs(np.sin(b * 1.6))), np.abs(np.sin(c * 1.5 + .6)))

    def ball_field(p):
        far = np.sqrt((p ** 2).sum(-1))
        deep = np.clip(1 - cracks(p + 1e-6) / .16, 0, 1)
        d = far - 1.38 + .13 * deep - .06 * grain(p, 1.2, 3)
        socket = np.sqrt((p[..., 0] / 1.05) ** 2 + (p[..., 2] / .66) ** 2) - .92
        d = carve(d, np.maximum(socket * .7, p[..., 1] + .55), .08)
        lids = np.maximum(np.abs(socket) - .1, np.abs(far - 1.36) - .13)
        return melt(d, np.maximum(lids, p[..., 1]), .06)

    def crust_tone(p):
        heat = np.clip(1 - cracks(p) / .13, 0, 1)
        base = mixed(tone('#0f0c18'), tone('#6a6078'), grain(p, .7, 5) * .9)
        return mixed(base, mixed(tone('#d8340a'), tone('#ffc04a'), heat ** 3), heat * 1.4)
    star = carved('star', ball_field, (-1.75, -1.75, -1.75), (1.75, 1.75, 1.75), .027, crust_tone, rock)
    add_glow(star, np.clip(1 - cracks(np.array([v.co for v in star.data.vertices])) / .11, 0, 1))
    # The eye: burning rings around a hole that lets nothing out.
    disc = grid((-1.0, -.02, -.66), (1.0, .02, .66), .012)[:, 0]
    x, z = disc[..., 0], disc[..., 2]
    far = np.sqrt(x ** 2 + z ** 2)
    turn = np.arctan2(z, x)
    swirl = .5 + .28 * np.sin(turn * 23 + far * 9) + .22 * np.sin(turn * 41 - far * 14 + 2 * np.sin(turn * 5))
    heat = np.clip(1.25 - far * 1.05, 0, 1) * (.55 + .6 * swirl)
    tones = mixed(mixed(tone('#5a0c30'), tone('#ff6a12'), heat * 1.6), tone('#fff0b0'), np.clip(heat * 2.2 - 1.15, 0, 1) + np.exp(-((far - .345) / .035) ** 2))
    rows, columns = x.shape
    points = np.stack([x.ravel(), (-1.02 + .32 * far ** 2).ravel(), z.ravel()], -1)
    faces = [(i * columns + k, i * columns + k + 1, (i + 1) * columns + k + 1, (i + 1) * columns + k) for i in range(rows - 1) for k in range(columns - 1)]
    iris = show(toned('iris', points, faces, tones.reshape(-1, 3), self_lit('iris', 1.15, .5, 0)))
    add_glow(iris, np.clip(.25 + heat, 0, 1).ravel())
    ball(tone_dark(), (0, -1.03, 0), .31, (.8, .35, 1.05))
    hole = bpy.data.materials.new('nothing')
    hole.use_nodes = True
    hole.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0, 0, 0, 1)
    hole.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0
    ball(hole, (0, -1.1, 0), .315, (.82, .3, 1.05))
    # A broken ring of rocks and thin rings of light.
    reseed(17)
    m = Model()
    tilt = Matrix.Rotation(.42, 4, 'Y') @ Matrix.Rotation(-.24, 4, 'X')
    for k in range(120):
        turn = TAU * k / 120 + rand(-.03, .03)
        away = rand(1.86, 2.2)
        s = rand(.04, .15)
        spot = tilt @ Vector((math.cos(turn) * away, math.sin(turn) * away, rand(-.05, .05)))
        m.rock('darkstone', (s, s, s * .75), Matrix.Translation(spot) @ place(0, 0, 0, rand(0, 6), rand(0, 6)), 12, rand(.2, .9))
    # Horn-like shards of the cage it broke.
    for turn, h in ((.55, .95), (1.05, 1.15), (1.57, 1.35), (2.09, 1.15), (2.6, .95), (-.7, .7), (-1.25, .6), (-1.9, .6), (-2.45, .7)):
        where = place(math.cos(turn) * 1.22, .1, math.sin(turn) * 1.22, 0, 0, math.pi / 2 - turn)
        m.hull('darkstone', np.array([(-.24, -.2, 0), (.24, -.2, 0), (.2, .25, 0), (-.2, .25, 0), (-.14, -.12, h * .6), (.12, -.1, h * .55), (.03, .1, h)]), where, .5)
    m.build(.025)
    for away, thick in ((1.75, .012), (2.28, .016)):
        path = [tilt @ Vector((math.cos(TAU * k / 48) * away, math.sin(TAU * k / 48) * away, 0)) for k in range(49)]
        limb('ring', path, [thick] * 49, lambda p, along: np.repeat(tone('#ffb25a')[None], len(p), 0), glowing('ringlight', '#a060ff', .9), 6)
    light((0, -2.0, 0), '#ff7a1e', 30, .3)


# name: how far away the viewer stands, and where the middle is
FOES = {
    star_tick: (4.5, (0, 0, .15)), glass_drifter: (4.2, (0, 0, -.15)), moss_pilot: (4.3, (0, 0, -.45)), pebblekin: (4.1, (0, 0, .1)),
    hush: (4.5, (0, 0, -.05)), rust_swarm: (3.8, (0, 0, -.05)), star_strider: (4.7, (0, 0, .2)), brood_lantern: (4.2, (0, 0, .05)),
    echo_twin: (4.7, (.05, 0, -.15)), void_collector: (4.6, (0, 0, -.1)), hollow_star: (4.0, (0, 0, .12)),
}


def backdrop(image):
    """The dark blue behind every enemy, a few stars and a soft glow around the shape."""
    tall, wide = image.shape[:2]
    alpha = image[..., 3:].astype(np.float32) / 255
    color = image[..., :3].astype(np.float32)
    # Wide shadows go deeper and small highlights stay crisp.
    color += (color - cv2.GaussianBlur(color, (0, 0), wide * .02)) * .4
    color = (np.clip(color, 0, 255) / 255) ** 1.18 * 255
    y, x = np.mgrid[0:tall, 0:wide].astype(np.float32)
    back = np.zeros((tall, wide, 3), np.float32) + np.array([28, 9, 4], np.float32)
    back += np.exp(-((x - wide / 2) ** 2 + (y - tall / 2) ** 2) / (wide * .42) ** 2)[..., None] * np.array([34, 14, 13], np.float32)
    halo = cv2.GaussianBlur(color * alpha, (0, 0), wide * .035) * .34
    dots = np.random.default_rng(3)
    for _ in range(46):
        cv2.circle(back, (int(dots.uniform(0, wide)), int(dots.uniform(0, tall))), int(dots.choice([0, 0, 1])), tuple(float(v) for v in np.array([255, 215, 200]) * dots.uniform(.2, .7)), -1, cv2.LINE_AA)
    # The bottom melts into the dark, like the other portraits.
    fade = np.clip((tall - y) / (tall * .09), 0, 1)[..., None]
    alpha = alpha * fade
    return np.clip(color * alpha + (back + halo) * (1 - alpha), 0, 255).astype(np.uint8)


def portrait_light():
    """A warm key from the left, cold edges from both sides."""
    for item in list(bpy.context.scene.objects):
        bpy.data.objects.remove(item)
    world = bpy.context.scene.world.node_tree.nodes['Background']
    world.inputs[0].default_value, world.inputs[1].default_value = rgb('#4a52a0'), .22
    for code, power, size, aim in (('#ffdcb4', 4.2, .1, (.62, .62, -.85)), ('#6f7dff', 5.5, .2, (-.85, -.6, -.35)), ('#b45cff', 3.6, .2, (.9, -.55, -.2))):
        lamp = bpy.data.lights.new('sun', 'SUN')
        lamp.color, lamp.energy, lamp.angle = rgb(code)[:3], power, size
        item = bpy.data.objects.new('sun', lamp)
        item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.collection.objects.link(item)


def main(names):
    OUT.mkdir(parents=True, exist_ok=True)
    for make, (far, middle) in FOES.items():
        if names and make.__name__ not in names:
            continue
        studio()
        portrait_light()
        make()
        rough = Path(tempfile.gettempdir()) / f'{make.__name__}.png'
        away = far * 2.05
        look(rough, (middle[0], -away, middle[2] + .25), middle, 74, (SIZE * 2, SIZE * 2), 28)
        painted = rough.with_name(f'{make.__name__}-painted.png')
        paint(rough, painted, 3, .5)
        image = cv2.imread(str(painted), cv2.IMREAD_UNCHANGED)
        if image.shape[2] == 3:
            image = np.dstack([image, np.full(image.shape[:2], 255, np.uint8)])
        image = cv2.resize(backdrop(image), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f'{make.__name__}.webp'), image, [cv2.IMWRITE_WEBP_QUALITY, 88])
        print(make.__name__, flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
