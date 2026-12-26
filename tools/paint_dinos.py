"""Paints the dinosaurs of World 6 into styles/foes/<id>.webp.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_dinos.py [id ...]

Every head is carved from soft shapes in 3D, dressed with teeth, horns and
feathers, and finished with the same brush as the village. With ids, only
those portraits are painted again.
"""
import sys
import tempfile
from pathlib import Path

import cv2

import paint_kit as kit
from paint_faces import carve, egg, grid, locks, melt, mesh_of, rod
from paint_kit import TAU, Euler, Vector, bpy, math, np, paint, rand, reseed, rgb, toned

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'styles' / 'foes'
WORK = Path(tempfile.gettempdir()) / 'dinos'
TILE = 400
STEP = .03


# ── MATERIALS ─────────────────────────────────────────
def scales(name, size=9.0, rough=.42, deep=.6):
    """Painted colours broken up into scales with dark seams."""
    if name in kit.made:
        return kit.made[name]
    kit.made[name] = mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    skin = nodes['Principled BSDF']
    skin.inputs['Roughness'].default_value = rough
    where = nodes.new('ShaderNodeTexCoord')
    warp = nodes.new('ShaderNodeTexNoise')
    warp.inputs['Scale'].default_value = 1.6
    links.new(where.outputs['Object'], warp.inputs['Vector'])
    cells = nodes.new('ShaderNodeTexVoronoi')
    cells.feature = 'DISTANCE_TO_EDGE'
    cells.inputs['Scale'].default_value = size
    links.new(where.outputs['Object'], cells.inputs['Vector'])
    seam = nodes.new('ShaderNodeMapRange')
    for key, value in {'From Min': 0, 'From Max': .16, 'To Min': .34, 'To Max': 1}.items():
        seam.inputs[key].default_value = value
    links.new(cells.outputs['Distance'], seam.inputs['Value'])
    tone = nodes.new('ShaderNodeAttribute')
    tone.attribute_name = 'tone'
    dark = nodes.new('ShaderNodeMixRGB')
    dark.blend_type = 'MULTIPLY'
    dark.inputs[0].default_value = deep
    links.new(tone.outputs['Color'], dark.inputs[1])
    links.new(seam.outputs[0], dark.inputs[2])
    spots = nodes.new('ShaderNodeMixRGB')
    spots.blend_type = 'OVERLAY'
    spots.inputs[0].default_value = .55
    links.new(dark.outputs[0], spots.inputs[1])
    links.new(warp.outputs[0], spots.inputs[2])
    dirt = nodes.new('ShaderNodeAmbientOcclusion')
    dirt.inputs['Distance'].default_value, dirt.samples = .5, 6
    shade = nodes.new('ShaderNodeMixRGB')
    shade.blend_type = 'MULTIPLY'
    shade.inputs[0].default_value = .8
    links.new(spots.outputs[0], shade.inputs[1])
    links.new(dirt.outputs['AO'], shade.inputs[2])
    links.new(shade.outputs[0], skin.inputs['Base Color'])
    relief = nodes.new('ShaderNodeBump')
    relief.inputs['Strength'].default_value, relief.inputs['Distance'].default_value = .75, .06
    links.new(seam.outputs[0], relief.inputs['Height'])
    links.new(relief.outputs[0], skin.inputs['Normal'])
    return mat


def ember(strength):
    """Glows in the colours painted on the mesh."""
    if 'ember-eye' in kit.made:
        return kit.made['ember-eye']
    kit.made['ember-eye'] = mat = bpy.data.materials.new('ember-eye')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    tone = nodes.new('ShaderNodeAttribute')
    tone.attribute_name = 'tone'
    skin = nodes['Principled BSDF']
    skin.inputs['Roughness'].default_value = .1
    links.new(tone.outputs['Color'], skin.inputs['Emission Color'])
    links.new(tone.outputs['Color'], skin.inputs['Base Color'])
    skin.inputs['Emission Strength'].default_value = strength
    return mat


def shine(name, color, strength):
    kit.GLOWS[name] = (color, strength)
    return kit.material(name)


# ── CARVING ───────────────────────────────────────────
def tint(code):
    return np.array(rgb(code)[:3], np.float32)


def ease(value, low, high):
    t = np.clip((value - low) / (high - low), 0, 1)
    return (t * t * (3 - 2 * t))[..., None]


def cone(path, thick, sides=9, flat=1.0, ribs=0, leaf=False):
    """A horn, tooth or claw: a tapered tube along a smooth curve."""
    path = np.array(path, float)
    steps = 14
    t = np.linspace(0, len(path) - 1, steps)
    if len(path) > 2:
        fit = np.polyfit(np.arange(len(path)), path, min(3, len(path) - 1))
        spine = np.stack([np.polyval(fit[:, k], t) for k in range(3)], 1)
    else:
        spine = path[0] + (path[1] - path[0]) * t[:, None]
    points, faces, along = [], [], []
    for i, spot in enumerate(spine):
        way = Vector(spine[min(i + 1, steps - 1)] - spine[max(i - 1, 0)])
        turn = np.array(way.to_track_quat('Z', 'Y').to_matrix())
        share = i / (steps - 1)
        r = thick * (math.sin(math.pi * (.16 + .84 * share)) ** .8 if leaf else (1 - share) ** .72) + .004
        if ribs:
            r *= 1 + .07 * math.sin(share * ribs * TAU)
        for k in range(sides):
            points.append(spot + turn @ np.array([math.cos(TAU * k / sides) * r, math.sin(TAU * k / sides) * r * flat, 0]))
            along.append(share)
        if i:
            a = (i - 1) * sides
            for k in range(sides):
                j = (k + 1) % sides
                faces += [(a + k, a + j, a + sides + j, a + sides + k)]
    return np.array(points), faces, np.array(along)


class Beast:
    """A head with its own direction on top of a neck and shoulders."""

    def __init__(self, turn=.7, nod=0.0, tilt=0.0, at=(0, 0, .35), size=1.0):
        self.spin = np.array(Euler((nod, tilt, turn), 'XYZ').to_matrix())
        self.at, self.size = np.array(at, float), size
        self.items = []

    def out(self, points):
        """From the head to the picture."""
        return np.asarray(points, float) * self.size @ self.spin.T + self.at

    def add(self, name, points, faces, tones, mat, head=True, smooth=True):
        points = self.out(points) if head else np.asarray(points, float)
        self.items.append(toned(name, points, faces, tones, mat, smooth))

    def carve_skin(self, head, body, colors, mat, box=((-2.3, -2.6, -2.3), (2.3, 1.9, 2.5)), blend=.25, step=STEP):
        low, high = box
        p = grid(low, high, step).astype(np.float32)
        local = ((p - self.at.astype(np.float32)) @ self.spin.astype(np.float32)) / self.size
        d = head(local) * self.size
        if body:
            d = melt(d, body(p), blend)
        for axis in range(3):   # close the cut at the edge of the box
            edge = [slice(None)] * 3
            for side in (0, -1):
                edge[axis] = side
                d[tuple(edge)] = np.maximum(d[tuple(edge)], .01)
        points, faces = mesh_of(d, low, step)
        inside = ((points - self.at) @ self.spin) / self.size
        self.items.append(toned('skin', points, faces, colors(inside, points), mat))

    def spikes(self, paths, thick, dark, light, name='bone', flat=1.0, head=True, ribs=0, rough=.3, leaf=False):
        mat = kit.tone_material(name, rough, .18)
        for k, path in enumerate(paths):
            wide = thick[k] if hasattr(thick, '__len__') else thick
            points, faces, along = cone(path, wide, 14 if leaf else 9, flat, ribs, leaf)
            mix = np.clip(along * 1.25, 0, 1)[:, None]
            self.add(name, points, faces, tint(dark) * (1 - mix) + tint(light) * mix, mat, head)

    def eyes(self, x, y, z, r=.1, color='#ffb224', strength=1.5, slit=True, look=(.75, -.62, .05)):
        for side in (-1, 1):
            low = (-r * 1.2,) * 3
            ball = grid(low, (r * 1.21,) * 3, r / 9)
            points, faces = mesh_of(np.sqrt((ball ** 2).sum(-1)) - r, low, r / 9)
            way = np.array([look[0] * side, look[1], look[2]])
            way = way / np.linalg.norm(way)
            spot = points / r
            front = spot @ way
            across = np.cross((0, 0, 1), way)
            pupil = (np.abs(spot @ (across / np.linalg.norm(across))) < .13) & (front > .1) if slit else front > .93
            rim = np.clip((1 - front) / .75, 0, 1)[:, None]
            tones = tint(color) * (1 - rim) + tint(color) * (.5, .12, .05) * rim
            self.add('eye', (points + (x * side, y, z)), faces, tones, ember(strength))
            if pupil.any():
                # The slit is a thin dark shell just above the glowing ball.
                keep = pupil[np.asarray(faces)].all(1)
                self.add('slit', points * 1.03 + (x * side, y, z), np.asarray(faces)[keep], np.zeros((len(points), 3)), kit.tone_material('slit', .2, 0))

    def feathers(self, paths, color, thick=.06, head=True):
        points, faces, tones = locks(paths, color, thick)
        self.add('feather', points, faces, tones, kit.tone_material('feather', .6, 0), head)

    def show(self):
        for mesh in self.items:
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))


def jaw(p, spots, wide, middle, tall, cut=None, up=True, soft=.04):
    """A long snout part. Widths and heights are given at a few places from the
    back to the tip, measured toward the viewer."""
    f = -p[..., 1]
    w, c, h = (np.interp(f, spots, row).astype(np.float32) for row in (wide, middle, tall))
    d = (np.sqrt((p[..., 0] / w) ** 2 + ((p[..., 2] - c) / h) ** 2) - 1) * np.minimum(w, h)
    d = np.maximum(d, np.maximum(spots[0] - f, f - spots[-1]))
    if cut is not None:
        edge = np.interp(f, spots, cut).astype(np.float32)
        d = carve(d, (edge - p[..., 2]) if up else (p[..., 2] - edge), soft)
    return d


def tooth_row(spots, wide, edge, start, stop, count, long, up, inset=.8, lean=.25):
    """Teeth on both sides of a jaw, longest a third of the way back from the tip."""
    paths, thick = [], []
    for side in (-1, 1):
        for k in range(count):
            share = (k + rand(.35, .65)) / count
            f = start + (stop - start) * share
            size = long * (.55 + .55 * math.sin(math.pi * (.15 + .8 * share)) ** 2) * rand(.78, 1.15)
            x = side * np.interp(f, spots, wide) * inset
            z = np.interp(f, spots, edge)
            way = 1 if up else -1
            paths.append([(x * .94, -f, z - way * .1), (x * 1.03, -f - size * .06, z + way * size * .5), (x * .98, -f + size * lean, z + way * size)])
            thick.append(size * .17)
    return paths, thick


def near(p, spot, r):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    return np.exp(-(((q - np.array(spot)) ** 2).sum(1)) / r ** 2)[:, None]


def mixed(tone, color, share):
    return tone + (tint(color) - tone) * np.clip(share, 0, 1)


# ── THE CAST ──────────────────────────────────────────
def hunter(beast, *, spots, wide, top, tall, cut, low_wide, low, low_tall, low_cut, colors, skull, body, extra=None,
           teeth=(13, .2), scale=17.0, brow=.1, eye=(.4, -.18, .46), eye_color='#ffb224', eye_size=.1, bite=(.35, None), tongue=True, back='#1d1a14', gum='#5e1520', wash=None):
    """Shared shape of every meat eater: two long jaws, a heavy brow and teeth."""
    base, belly, mark = colors
    eye_size *= 1.25
    tip = spots[-1]
    ex, ey, ez = eye

    def head(p):
        m = p.copy()
        m[..., 0] = np.abs(m[..., 0])
        d = melt(jaw(p, spots, wide, top, tall, cut, False), skull(p, m), .22)
        d = melt(d, rod(m, (ex * 1.04, ey + .26, ez + .2), (ex * .72, ey - .34, ez + .06), brow, brow * .75), .1)
        d = melt(d, jaw(p, spots, low_wide, low, low_tall, low_cut, True), .05)
        d = carve(d, egg(m, (ex + .04, ey - .02, ez - .02), (eye_size * 1.15, eye_size * 1.7, eye_size * 1.05)), .05)
        # Heavy lids, lower toward the snout, for an angry look.
        ball = np.sqrt(((m - np.array((ex, ey, ez), np.float32)) ** 2).sum(-1)) - eye_size * 1.3
        above = m[..., 2] - ez - eye_size * .3 - (m[..., 1] - ey) * .55
        below = ez - eye_size * .55 - m[..., 2]
        d = melt(d, np.maximum(ball, -np.maximum(above, below)), .03)
        hole = np.interp(tip - .16, spots, top) + np.interp(tip - .16, spots, tall) * .5
        d = carve(d, egg(m, (np.interp(tip - .16, spots, wide) * .62, -(tip - .16), hole), (.05, .08, .04)), .05)
        d = carve(d, egg(m, (np.interp(tip * .5, spots, wide) * 1.05, -tip * .52, np.interp(tip * .5, spots, top) + .1), (.07, .24, .1)), .12)
        return melt(d, extra(p, m), .06) if extra else d

    def paint_skin(h, p):
        f = -h[:, 1]
        tone = np.repeat(tint(base)[None], len(h), 0)
        tone = mixed(tone, belly, ease(-h[:, 2] - .16 * (f < .2) + .1, .1, .5))
        chest = ease(-p[:, 2], .35, 1.0) * ease(h[:, 1], -.5, .1)
        tone = mixed(tone, base, chest * .85) * (1 - .3 * chest)
        tone = mixed(tone, mark, chest * ease(np.sin(p[:, 0] * 5 + np.sin(p[:, 2] * 4) * 1.6), .3, .9) * .6)
        stripes = np.sin(f * 9 + np.sin(h[:, 2] * 5) * 1.1 + np.abs(h[:, 0]) * 2)
        tone = mixed(tone, mark, ease(stripes, .15, .75) * ease(h[:, 2], .1, .45) * ease(-f, -tip + .25, -tip + .6) * .85)
        tone = mixed(tone, back, near(h, (ex, ey, ez), .2) * .8)
        upper, lower = np.interp(f, spots, cut), np.interp(f, spots, low_cut)
        mouth = (h[:, 2] < upper + .02) & (h[:, 2] > lower - .02) & (f > .05) & (f < tip) & (np.abs(h[:, 0]) < np.interp(f, spots, wide) * 1.1)
        tone[mouth] = tint(gum)
        lips = np.minimum(np.abs(h[:, 2] - upper), np.abs(h[:, 2] - lower))
        tone = mixed(tone, back, (np.exp(-(lips / .05) ** 2) * (f > .2) * ~mouth)[:, None] * .6)
        return wash(tone, h, p) if wash else tone

    beast.carve_skin(head, body, paint_skin, scales('scales%s' % scale, scale))
    count, long = teeth
    if count:
        start = bite[0]
        stop = bite[1] or tip - .06
        beast.spikes(*tooth_row(spots, wide, cut, start, stop, count, long, False), '#8d7a52', '#f4ead0')
        beast.spikes(*tooth_row(spots, low_wide, low_cut, start + .05, stop - .03, count, long * .8, True), '#8d7a52', '#f4ead0')
    if tongue:
        mid = [(0, -f, np.interp(f, spots, low_cut) + lift) for f, lift in ((.2, .02), (tip * .5, .07), (tip * .8, .12))]
        points, faces, along = cone(mid, .15, 12, .5)
        beast.add('tongue', points, faces, np.repeat(tint('#a8404a')[None], len(points), 0), kit.tone_material('tongue', .25, .3))
    beast.eyes(ex, ey, ez, eye_size, eye_color)


def tyrant():
    b = Beast(turn=.62, nod=.08, at=(-.25, .1, .5), size=1.3)
    spots = [-.35, .1, .5, .95, 1.3, 1.5]
    arms = lambda p: melt(rod(p, (.1, .7, -.1), (.35, 1.1, -1.7), .95, 1.15), egg(p, (.2, .7, -1.95), (1.55, .95, .85)), .3)
    hunter(b, spots=spots, wide=[.62, .64, .5, .45, .4, .2], top=[.3, .32, .3, .24, .16, .08], tall=[.5, .5, .42, .38, .34, .2],
           cut=[-.1, -.06, 0, .0, -.05, -.02], low_wide=[.58, .58, .46, .38, .32, .14], low=[-.4, -.5, -.68, -.86, -.97, -.98],
           low_tall=[.32, .34, .3, .26, .24, .16], low_cut=[-.12, -.3, -.55, -.76, -.88, -.9],
           colors=('#7a2a1c', '#c08a54', '#2a0d10'), skull=lambda p, m: melt(egg(p, (0, .18, .3), (.66, .62, .6)), egg(m, (.42, .25, -.12), (.3, .42, .42)), .2),
           body=arms, teeth=(8, .4), scale=15, brow=.2, eye=(.5, -.24, .52), eye_color='#ff7a18', eye_size=.1)
    # Horny lumps down the snout and neck.
    lumps = [[(s * .2, -f, .6 - f * .12), (s * .24, -f + .03, .84 - f * .14)] for s in (-1, 1) for f in (.25, .5, .75, .98)]
    lumps += [[(s * .5, .02 - k * .2, .72), (s * .6, .1 - k * .2, 1.0 - k * .08)] for s in (-1, 1) for k in (0, 1)]
    b.spikes(lumps, .12, '#3a1413', '#8a5a3c', 'horn', ribs=2)
    ridge = [[(-.1 + k * .08, .3 + k * .13, 1.02 - k * .2), (-.18 + k * .1, .52 + k * .16, 1.36 - k * .2)] for k in range(6)]
    b.spikes(ridge, .16, '#2a0d10', '#a04a28', 'horn', head=False)
    # Old scars across the snout.
    b.spikes([[(.3 + k * .05, -.55 - k * .16, .62), (.47, -.6 - k * .16, .4), (.5, -.66 - k * .16, .16)] for k in range(3)], .028, '#d49a80', '#e0a890', 'scar')
    return b


def arm(p, shoulder, elbow, wrist, thick=.17):
    return melt(rod(p, shoulder, elbow, thick * 1.3, thick), rod(p, elbow, wrist, thick, thick * .8), .1)


def claws(beast, wrist, reach, spread, long, thick, dark='#1c1512', light='#d8c6a0', curl=(0, -.2, -.25)):
    """Three hooked claws on one hand."""
    paths = []
    for k in (-1, 0, 1):
        a = np.array(wrist, float) + np.array(spread) * k * .5
        way = np.array(reach, float) + np.array(spread) * k * .5
        paths.append([a, a + way * long * .55, a + way * long + np.array(curl) * long])
    beast.spikes(paths, thick, dark, light, 'claw', head=False)


def plumes(count, spot, length, lift, side=.3):
    """Feathers that sweep back from the points `spot` gives."""
    paths = []
    for _ in range(count):
        a = np.array(spot(), float)
        bend = rand(-side, side)
        way = np.array([a[0] * .5 + bend, 1, lift + rand(-.2, .2)])
        way = way / np.linalg.norm(way) * length * rand(.7, 1.2)
        paths.append([a, a + way * .35 + (0, 0, .05), a + way * .7, a + way + (0, 0, -length * .18)])
    return paths


def razor_raptor():
    b = Beast(turn=.72, nod=.12, at=(-.2, -.1, .62), size=1.05)
    spots = [-.35, .1, .5, .95, 1.4, 1.62]

    def body(p):
        d = melt(rod(p, (-.05, .45, .3), (.35, .9, -1.2), .4, .62), egg(p, (.35, .75, -1.7), (.95, .8, .85)), .3)
        return melt(d, np.minimum(arm(p, (-.35, .4, -1.3), (-1.15, .2, -1.6), (-1.2, -.6, -1.15), .13), arm(p, (.95, .4, -1.3), (1.55, .2, -1.6), (1.35, -.6, -1.2), .13)), .12)

    hunter(b, spots=spots, wide=[.45, .46, .36, .27, .2, .09], top=[.3, .3, .24, .16, .1, .06], tall=[.42, .42, .32, .25, .2, .1],
           cut=[-.05, -.02, .02, .0, -.02, 0], low_wide=[.4, .4, .31, .22, .16, .07], low=[-.25, -.32, -.44, -.58, -.68, -.7],
           low_tall=[.2, .22, .2, .16, .13, .08], low_cut=[-.08, -.18, -.34, -.5, -.61, -.63],
           colors=('#a5501c', '#d9b98a', '#33160e'), skull=lambda p, m: egg(p, (0, .15, .3), (.47, .5, .46)), body=body,
           teeth=(11, .19), scale=20, brow=.1, eye=(.36, -.2, .42), eye_color='#c8ff2e', eye_size=.085)
    b.feathers(plumes(110, lambda: (rand(-.32, .32), rand(-.1, .45), rand(.62, .74)), .85, .5), '#1f5f6a', .055)
    def neck():
        z, a = rand(-1.7, .3), rand(-1.5, 1.5)
        wide = np.interp(z, [-1.7, -1.1, .3], [1.0, .62, .42])
        return np.interp(z, [-1.2, .3], [.35, -.05]) + math.sin(a) * wide, np.interp(z, [-1.2, .3], [.85, .4]) - math.cos(a) * wide, z


    b.feathers([[(x, y, z), (x * 1.15, y + .1, z - .2), (x * 1.3, y + .2, z - .45), (x * 1.35, y + .3, z - .62)] for x, y, z in (neck() for _ in range(520))], '#9a4418', .045, False)
    claws(b, (-1.2, -.62, -1.1), (.25, -.5, .55), (.3, 0, .02), .95, .085, curl=(.3, -.1, -.5))
    claws(b, (1.35, -.62, -1.15), (-.25, -.5, .55), (.3, 0, .02), .95, .085, curl=(-.3, -.1, -.5))
    return b


def dome_basher():
    b = Beast(turn=.5, nod=.38, at=(-.05, -.1, .25), size=1.22)
    spots = [-.3, .1, .4, .7, .95, 1.08]
    hunter(b, spots=spots, wide=[.55, .55, .44, .34, .25, .14], top=[.1, .1, .04, -.02, -.08, -.12], tall=[.45, .45, .36, .28, .22, .12],
           cut=[-.28, -.27, -.25, -.24, -.24, -.24], low_wide=[.5, .48, .38, .28, .2, .1], low=[-.35, -.38, -.38, -.37, -.35, -.33],
           low_tall=[.2, .2, .18, .15, .12, .08], low_cut=[-.29, -.285, -.27, -.26, -.26, -.26],
           colors=('#3f5a78', '#b9a684', '#1a2440'), skull=lambda p, m: melt(egg(p, (0, .15, .1), (.6, .6, .55)), egg(p, (0, .12, .62), (.62, .72, .66)), .1),
           body=lambda p: melt(rod(p, (0, .4, .1), (.2, .9, -1.3), .55, .85), egg(p, (.1, .8, -1.8), (1.45, .9, .85)), .3),
           teeth=(0, 0), scale=17, brow=.13, eye=(.5, -.28, .16), eye_color='#ffd02e', eye_size=.095, tongue=False,
           wash=lambda tone, h, p: mixed(mixed(tone, '#c88a3c', ease(h[:, 2], .5, .72)), '#f0cf86', ease(h[:, 2], 1.0, 1.3) * .8))
    knobs = [[(math.sin(a) * .62, .12 - math.cos(a) * .7, .44), (math.sin(a) * .86, .12 - math.cos(a) * .95, .5)] for a in np.linspace(.55, TAU - .55, 19)]
    b.spikes(knobs, .115, '#5a3a1c', '#e8c890', 'horn')
    b.spikes([[(s * x, -f, z), (s * x * 1.4, -f - .14, z + .13)] for s in (-1, 1) for x, f, z in ((.13, .88, .12), (.24, .7, .2), (.12, .7, .32))], .06, '#5a3a1c', '#e8c890', 'horn')
    return b


def fern_longneck():
    b = Beast(turn=.78, nod=.1, at=(.1, -.3, .95), size=.98)
    spots = [-.3, .1, .45, .8, 1.1, 1.25]

    def body(p):
        d = melt(rod(p, (.0, .1, .85), (-.5, .6, -.2), .42, .56), rod(p, (-.5, .6, -.2), (-.05, .8, -1.5), .56, .95), .25)
        return melt(d, egg(p, (.3, 1.0, -2.0), (1.6, 1.0, .9)), .35)

    hunter(b, spots=spots, wide=[.42, .43, .38, .38, .36, .2], top=[.22, .22, .12, .06, .02, -.02], tall=[.4, .4, .3, .26, .24, .14],
           cut=[-.12, -.1, -.08, -.08, -.1, -.1], low_wide=[.38, .38, .33, .33, .3, .16], low=[-.24, -.27, -.28, -.3, -.31, -.3],
           low_tall=[.2, .2, .17, .16, .15, .1], low_cut=[-.14, -.15, -.17, -.2, -.23, -.23],
           colors=('#4f7a34', '#c3b683', '#1f3a22'), skull=lambda p, m: melt(egg(p, (0, .1, .25), (.42, .42, .42)), egg(p, (0, -.3, .56), (.16, .34, .2)), .16),
           body=body, teeth=(9, .1), scale=16, brow=.1, eye=(.34, -.2, .32), eye_color='#ffcf3a', eye_size=.085, tongue=False,
           wash=lambda tone, h, p: mixed(tone, '#1f3a22', ease(np.sin(p[:, 2] * 8 + p[:, 0] * 2), .35, .8) * ease(-p[:, 2], -.6, .1) * .7))
    leaves = []
    for k in range(9):
        a = np.array([rand(-.36, .36), -rand(.75, 1.15), -.15])
        leaves.append([a, a + (rand(-.25, .25) + np.sign(a[0]) * .2, -.2, -.05), a + (rand(-.3, .3) + np.sign(a[0]) * .35, -.3, -rand(.35, .6))])
    b.spikes(leaves, .1, '#2c6a1c', '#a8d848', 'leafy', flat=.18, leaf=True, rough=.5)
    return b


def crested_spitter():
    b = Beast(turn=.68, nod=-.02, at=(-.2, 0, .42), size=1.1)
    spots = [-.35, .1, .5, .9, 1.25, 1.42]
    hunter(b, spots=spots, wide=[.45, .46, .36, .28, .24, .12], top=[.25, .25, .2, .12, .06, .03], tall=[.38, .38, .3, .23, .2, .11],
           cut=[-.06, -.03, 0, -.02, -.05, -.02], low_wide=[.42, .42, .32, .24, .2, .1], low=[-.3, -.42, -.6, -.8, -.93, -.95],
           low_tall=[.22, .24, .2, .17, .14, .09], low_cut=[-.1, -.25, -.48, -.71, -.86, -.88],
           colors=('#5d6a1e', '#d8cf8a', '#1c2410'), skull=lambda p, m: egg(p, (0, .12, .25), (.47, .46, .42)),
           body=lambda p: melt(rod(p, (0, .4, .2), (.3, .8, -1.3), .42, .7), egg(p, (.25, .8, -1.8), (1.2, .85, .85)), .3),
           extra=lambda p, m: np.maximum(egg(np.stack([m[..., 0] - .3 * np.clip(m[..., 2] - .4, 0, 1), m[..., 1], m[..., 2] + .3 * m[..., 1]], -1), (.17, -.42, .55), (.055, .82, .44)), .25 - m[..., 2]),
           teeth=(9, .19), scale=19, brow=.09, eye=(.38, -.12, .36), eye_color='#ff5ad0', eye_size=.085, gum='#3c5a10',
           wash=lambda tone, h, p: mixed(mixed(tone, '#c4204a', ease(h[:, 2], .6, .74) * (h[:, 1] < .5)[:, None]), '#ffb03a', ease(h[:, 2], .95, 1.2) * (h[:, 1] < .5)[:, None]))
    goo = shine('emerald-goo', '#6fd818', .55)
    drops = [[(x, -f, -.05 - .55 * k), (x + .01, -f - .02, -.05 - .55 * k - size * .5), (x, -f - .02, -.05 - .55 * k - size)] for x, f, k, size in ((.18, .95, 0, .5), (-.18, 1.15, 0, .7), (.05, 1.3, 0, .35), (.1, .7, 0, .45))]
    for path in drops:
        points, faces, along = cone(path, .05)
        b.add('goo', points, faces, np.zeros((len(points), 3)), goo)
    b.feathers(plumes(60, lambda: (rand(-.2, .2), rand(.3, .5), rand(.35, .6)), .5, .2), '#8a1c3c', .045)
    return b


def cliff_swooper():
    b = Beast(turn=.7, nod=.2, at=(-.25, -.2, .3), size=1.0)
    spots = [-.3, .1, .5, 1.0, 1.6, 2.05]

    def wings(p):
        d = 9
        for s in (-1, 1):
            d = np.minimum(d, melt(rod(p, (s * .3, .8, -.9), (s * 1.0, 1.0, .5), .2, .13), rod(p, (s * 1.0, 1.0, .5), (s * 1.75, 1.1, 1.75), .13, .05), .06))
        return d

    hunter(b, spots=spots, wide=[.38, .38, .27, .18, .1, .03], top=[.25, .24, .16, .08, .02, -.02], tall=[.36, .36, .25, .17, .1, .04],
           cut=[-.05, -.04, -.03, -.03, -.03, -.02], low_wide=[.34, .34, .24, .16, .09, .03], low=[-.22, -.3, -.36, -.43, -.52, -.57],
           low_tall=[.18, .2, .16, .12, .07, .03], low_cut=[-.08, -.15, -.24, -.35, -.47, -.55],
           colors=('#6a6f86', '#d8c9b0', '#23263a'), skull=lambda p, m: egg(p, (0, .1, .25), (.4, .42, .38)),
           body=lambda p: np.minimum(melt(rod(p, (-.05, .2, .1), (.1, .7, -1.2), .3, .55), egg(p, (.05, .8, -1.6), (.7, .6, .8)), .3), wings(p)),
           extra=lambda p, m: np.maximum(np.abs(p[..., 0]) - .05, rod(p * (0, 1, 1), (0, -.35, .5), (0, 1.25, 1.35), .3, .06)),
           teeth=(0, 0), scale=22, brow=.09, eye=(.31, -.15, .33), eye_color='#ff8a1e', eye_size=.085,
           wash=lambda tone, h, p: mixed(mixed(tone, '#c8401e', ease(h[:, 2] + h[:, 1] * .35, .58, .8) * (h[:, 1] < 1.5)[:, None]), '#d8a040', ease(-h[:, 1], .55, .95) * .8))
    skin = kit.tone_material('wing', .6, .3)
    for s in (-1, 1):
        lead = [np.array(q) for q in ((s * .3, .9, -.9), (s * 1.0, 1.05, .5), (s * 1.75, 1.15, 1.75))]
        trail = [np.array(q) for q in ((s * .5, 1.0, -1.7), (s * 1.35, 1.1, -1.25), (s * 1.95, 1.15, -.3))]
        points, faces, tones = [], [], []
        for i in range(31):
            t = i / 15
            k = min(1, int(t))
            a, z = lead[k] + (lead[k + 1] - lead[k]) * (t - k), trail[k] + (trail[k + 1] - trail[k]) * (t - k)
            scallop = .22 * abs(math.sin(t * math.pi * 1.5))
            for j in range(16):
                q = j / 15 * (1 - scallop)
                points.append(a + (z - a) * q + (0, .1 * math.sin(q * 3), 0))
                vein = abs(math.sin(t * math.pi * 3 + q * .6)) ** 8
                tones.append(tint('#8a3a2a') * (1 - vein) * (1.15 - .6 * q) + tint('#3a1a20') * vein)
                if i and j:
                    n = len(points) - 1
                    faces.append((n, n - 1, n - 17, n - 16))
        b.add('wing', points, faces, tones, skin, False)
    b.feathers([[(x, y, z), (x * 1.2, y - .05, z - .2), (x * 1.35, y, z - .42)] for x, y, z in ((rand(-.45, .5), rand(.1, .3), rand(-1.6, -.4)) for _ in range(150))], '#7a7488', .05, False)
    return b


def plate(beast, spot, tall, wide, lean, dark, light, turn=0.0):
    a = np.array(spot, float)
    way = np.array([math.sin(lean), .12, math.cos(lean)])
    beast.spikes([[a, a + way * tall * .5, a + way * tall]], wide, dark, light, 'plate', flat=.2, head=False, leaf=True, rough=.55)


def spikeplate():
    b = Beast(turn=.62, nod=.22, at=(-.35, -.55, -.35), size=1.02)
    spots = [-.3, .1, .45, .8, 1.1, 1.25]

    def body(p):
        d = melt(rod(p, (-.3, -.2, -.35), (.2, .7, -.7), .42, .8), egg(p, (.35, 1.1, -1.0), (1.35, 1.1, 1.1)), .3)
        return melt(d, melt(rod(p, (1.1, 1.3, -.9), (1.6, 1.2, .1), .4, .22), rod(p, (1.6, 1.2, .1), (1.5, 1.1, 1.15), .22, .07), .15), .2)

    hunter(b, spots=spots, wide=[.4, .4, .32, .26, .2, .11], top=[.18, .18, .12, .05, 0, -.03], tall=[.36, .36, .28, .22, .18, .1],
           cut=[-.12, -.12, -.12, -.13, -.15, -.15], low_wide=[.37, .37, .29, .23, .17, .09], low=[-.24, -.26, -.27, -.28, -.28, -.26],
           low_tall=[.18, .18, .15, .13, .11, .08], low_cut=[-.13, -.135, -.14, -.15, -.17, -.17],
           colors=('#5f5a2c', '#c9ae78', '#2a2a14'), skull=lambda p, m: egg(p, (0, .1, .18), (.4, .42, .36)), body=body,
           teeth=(0, 0), scale=17, brow=.11, eye=(.34, -.2, .24), eye_color='#ff9a2a', eye_size=.085, tongue=False)
    for k, (x, y, z, tall, lean) in enumerate(((-.75, .7, -.25, .95, -.5), (-.35, .5, -.05, 1.25, -.32), (.05, .75, .1, 1.75, -.12), (.42, .55, .05, 1.65, .1), (.8, .85, -.1, 1.35, .32), (-.55, .1, -.45, .6, -.45))):
        plate(b, (x, y, z), tall, tall * .34, lean, '#4a1610', '#c8602a')
    b.spikes([[(1.5, 1.1, .45), (1.8, .9, .62), (1.98, .6, 1.0)], [(1.5, 1.1, .85), (1.75, .9, 1.1), (1.86, .7, 1.55)],
              [(1.55, 1.1, .45), (1.25, .8, .62), (1.05, .5, .95)], [(1.5, 1.1, .85), (1.28, .9, 1.1), (1.16, .7, 1.55)]], .095, '#6a5634', '#f4e6c4', head=False)
    return b


def clubtail():
    b = Beast(turn=.5, nod=.2, at=(-.25, -.45, -.1), size=1.2)
    spots = [-.35, .1, .4, .7, .92, 1.02]

    def body(p):
        d = melt(rod(p, (-.2, 0, -.2), (.1, .8, -.9), .6, 1.0), egg(p, (.1, 1.0, -1.35), (1.75, 1.1, 1.05)), .3)
        tail = melt(rod(p, (1.2, 1.3, -.9), (1.45, 1.2, .3), .34, .2), rod(p, (1.45, 1.2, .3), (1.15, 1.0, 1.15), .2, .17), .15)
        club = melt(egg(p, (.92, .95, 1.4), (.42, .36, .36)), egg(p, (1.4, .95, 1.45), (.36, .34, .34)), .14)
        return melt(d, melt(tail, club, .1), .2)

    top = lambda p, m: melt(egg(p, (0, .1, .12), (.72, .55, .45)), egg(m, (.5, .1, .05), (.32, .35, .32)), .15)
    hunter(b, spots=spots, wide=[.66, .66, .56, .47, .37, .22], top=[.08, .08, .02, -.04, -.08, -.12], tall=[.4, .4, .34, .28, .22, .12],
           cut=[-.24, -.24, -.23, -.23, -.24, -.24], low_wide=[.6, .6, .5, .41, .32, .18], low=[-.33, -.35, -.35, -.35, -.34, -.32],
           low_tall=[.2, .2, .17, .14, .12, .08], low_cut=[-.25, -.255, -.25, -.25, -.26, -.26],
           colors=('#6b5440', '#b79c74', '#32261e'), skull=top, body=body, teeth=(0, 0), scale=12, brow=.15, eye=(.56, -.26, .16), eye_color='#ff6a1e', eye_size=.085, tongue=False,
           wash=lambda tone, h, p: mixed(tone, '#4a4650', ease(p[:, 2], .85, 1.1) * (p[:, 0] > .4)[:, None] * .8))
    knobs, wide = [], []
    for x, f in [(x, f) for f in (-.2, .05, .3, .52, .72) for x in (-.36, -.12, .12, .36)]:
        z = .12 + .42 * math.sqrt(max(0, 1 - (x / .72) ** 2)) - max(0, f) ** 1.4 * .42 - (.12 if f < 0 else 0)
        knobs.append([(x, -f, z - .06), (x * 1.08, -f + .02, z + .13)])
        wide.append(.11)
    b.spikes(knobs, wide, '#40322a', '#c8ac7c', 'horn')
    b.spikes([[(s * .68, .15, .3), (s * .95, .35, .5), (s * 1.08, .55, .62)] for s in (-1, 1)] + [[(s * .72, .05, -.12), (s * .98, .2, -.25), (s * 1.08, .35, -.42)] for s in (-1, 1)], .19, '#40322a', '#ecd6a4', 'horn', ribs=3)
    rows = [[(x, .75 - abs(x) * .1, -.45 + .25 * math.cos(x) - r * .38), (x * 1.18, .35, -.18 + .2 * math.cos(x) - r * .38)] for r in range(3) for x in np.linspace(-1.45, 1.45, 8) + r % 2 * .18]
    b.spikes(rows, .16, '#40322a', '#d8bc88', 'horn', head=False)
    return b


def threehorn():
    b = Beast(turn=.42, nod=.2, at=(-.08, -.1, -.2), size=1.15)
    spots = [-.3, .1, .45, .8, 1.1, 1.25]
    lean = np.array(Euler((-.35, 0, 0)).to_matrix(), np.float32)

    def frill(p, m):
        q = (p - np.array((0, .45, .62), np.float32)) @ lean
        rim = 1 + .035 * np.cos(np.arctan2(q[..., 0], q[..., 2]) * 14)
        return egg(q / rim[..., None], (0, 0, 0), (1.22, .13, 1.02))

    def wash(tone, h, p):
        q = (h - np.array((0, .45, .62))) @ lean
        far = np.sqrt((q[:, 0] / 1.22) ** 2 + (q[:, 2] / 1.02) ** 2)
        on = ((h[:, 1] > .1) & (far > .45) & (np.abs(q[:, 1]) < .22))[:, None]
        tone = mixed(tone, '#a8481c', on * .9)
        tone = mixed(tone, '#f0b040', on * ease(np.cos(np.arctan2(q[:, 0], q[:, 2]) * 7), .3, .7) * ease(far, .55, .7) * ease(-far, -.92, -.85))
        return mixed(tone, '#3a2c20', ease(-h[:, 1], .95, 1.1) * .8)

    hunter(b, spots=spots, wide=[.55, .56, .44, .32, .2, .07], top=[.1, .1, .06, 0, -.08, -.16], tall=[.45, .45, .4, .34, .26, .14],
           cut=[-.25, -.24, -.22, -.24, -.3, -.34], low_wide=[.5, .5, .38, .26, .16, .06], low=[-.35, -.37, -.37, -.38, -.4, -.4],
           low_tall=[.2, .2, .18, .16, .12, .07], low_cut=[-.26, -.255, -.24, -.26, -.32, -.36],
           colors=('#6e4a34', '#c8a274', '#2e1c16'), skull=lambda p, m: egg(p, (0, .1, .15), (.56, .5, .5)),
           body=lambda p: melt(rod(p, (0, .4, -.3), (.1, .9, -1.3), .7, 1.0), egg(p, (.1, 1.0, -1.7), (1.65, 1.0, .95)), .3), extra=frill,
           teeth=(0, 0), scale=15, brow=.13, eye=(.46, -.26, .2), eye_color='#ffb224', eye_size=.085, tongue=False, wash=wash)
    b.spikes([[(s * .32, -.25, .42), (s * .5, -.85, .82), (s * .52, -1.25, 1.42)] for s in (-1, 1)] + [[(0, -.8, .28), (0, -1.02, .5), (0, -1.08, .78)]], [.17, .17, .13], '#5a4630', '#f4e8c8', 'horn', ribs=2)
    rim = []
    for a in np.linspace(-2.05, 2.05, 15):
        q = np.array([math.sin(a) * 1.2, 0, math.cos(a) * 1.0])
        rim.append([q @ lean.T + (0, .45, .62), q * 1.2 @ lean.T + (0, .42, .62)])
    b.spikes(rim, .12, '#6a5236', '#e8d4a4', 'horn')
    return b


def scytheclaw():
    b = Beast(turn=.7, nod=.2, at=(.1, -.1, 1.15), size=.82)
    spots = [-.3, .1, .45, .8, 1.05, 1.18]

    def body(p):
        d = melt(rod(p, (.05, .15, 1.0), (-.25, .5, .1), .3, .36), rod(p, (-.25, .5, .1), (.1, .8, -1.0), .36, .75), .2)
        d = melt(d, egg(p, (.1, .9, -1.6), (1.2, .85, .95)), .3)
        return melt(d, np.minimum(arm(p, (-.7, .5, -.9), (-1.45, -.1, -1.1), (-1.1, -.8, -.6), .19), arm(p, (.9, .5, -.9), (1.5, -.1, -1.2), (1.15, -.8, -.75), .19)), .15)

    hunter(b, spots=spots, wide=[.4, .4, .3, .23, .16, .08], top=[.2, .2, .13, .06, 0, -.03], tall=[.38, .38, .28, .21, .16, .09],
           cut=[-.08, -.06, -.05, -.06, -.09, -.1], low_wide=[.36, .36, .26, .19, .13, .06], low=[-.24, -.29, -.34, -.4, -.44, -.44],
           low_tall=[.18, .18, .15, .12, .1, .06], low_cut=[-.1, -.15, -.21, -.29, -.36, -.38],
           colors=('#54406e', '#cbb6a0', '#201838'), skull=lambda p, m: egg(p, (0, .1, .22), (.42, .42, .4)), body=body,
           teeth=(7, .1), scale=20, brow=.1, eye=(.33, -.18, .3), eye_color='#ff4a3a', eye_size=.09)
    b.feathers(plumes(90, lambda: (rand(-.28, .28), rand(-.05, .4), rand(.5, .62)), .8, .7), '#b0306a', .06)
    coat = []
    for _ in range(520):
        z = rand(-1.9, .75)
        wide = np.interp(z, [-1.9, -1, .1, .8], [1.15, .82, .42, .34])
        mid = np.interp(z, [-1, .1, 1], [.1, -.25, .05])
        a = rand(-1.5, 1.5)
        x, y = mid + math.sin(a) * wide, np.interp(z, [-1, .1, 1], [.75, .5, .15]) - math.cos(a) * wide * .85
        coat.append([(x, y, z), (x + math.sin(a) * .12, y - .08, z - .16), (x + math.sin(a) * .16, y - .1, z - .36), (x + math.sin(a) * .12, y - .06, z - .52)])
    b.feathers(coat, '#5a4488', .065, False)
    claws(b, (-1.1, -.9, -.55), (.42, -.12, .68), (.3, 0, -.18), 1.75, .13, '#3a2a20', '#f2e2bc', (.32, 0, -.12))
    claws(b, (1.15, -.9, -.72), (-.36, -.12, .62), (.3, 0, .18), 1.6, .13, '#3a2a20', '#f2e2bc', (-.3, 0, -.12))
    return b


def riverjaw():
    b = Beast(turn=.8, nod=.1, at=(-.5, -.1, .1), size=1.05)
    spots = [-.35, .1, .5, 1.0, 1.55, 1.85, 2.02]
    spin = np.array(Euler((0, 0, -.62)).to_matrix(), np.float32)
    middle = np.array((.45, 1.1, -.35), np.float32)
    sail = lambda p: egg((p - middle) @ spin, (0, 0, 0), (1.45, .07, 2.0))

    def wash(tone, h, p):
        q = (p - middle.astype(float)) @ spin
        on = ((np.abs(q[:, 1]) < .12) & (p[:, 1] > .3) & (p[:, 2] > -.5))[:, None]
        tone = mixed(tone, '#a8381c', on)
        tone = mixed(tone, '#f0a030', on * ease(q[:, 2], .7, 1.7) * .75)
        return mixed(tone, '#30201c', on * ease(np.cos(q[:, 0] * 19 / (1 + .12 * q[:, 2])), .72, .95) * .8)

    hunter(b, spots=spots, wide=[.45, .46, .33, .23, .19, .22, .12], top=[.25, .25, .17, .07, 0, -.01, -.03], tall=[.38, .38, .27, .19, .16, .17, .09],
           cut=[-.06, -.04, -.02, -.02, -.05, -.09, -.06], low_wide=[.42, .42, .3, .2, .16, .19, .1], low=[-.28, -.36, -.47, -.6, -.75, -.82, -.84],
           low_tall=[.2, .22, .18, .14, .12, .13, .08], low_cut=[-.1, -.2, -.35, -.51, -.68, -.75, -.78],
           colors=('#2f5a62', '#c4bd94', '#10262e'), skull=lambda p, m: egg(p, (0, .12, .25), (.47, .47, .42)),
           body=lambda p: np.minimum(melt(rod(p, (-.35, .3, 0), (.1, .9, -1.2), .48, .85), egg(p, (.2, .9, -1.7), (1.4, .9, .9)), .3), sail(p)),
           teeth=(14, .2), scale=17, brow=.11, eye=(.36, -.16, .38), eye_color='#ffd62e', eye_size=.085, wash=wash)
    b.spikes([[(0, -.35 - k * .12, .5 - k * .05), (0, -.3 - k * .12, .72 - k * .07)] for k in range(3)], .09, '#10262e', '#c8783a', 'horn')
    return b


CAST = {'razor_raptor': razor_raptor, 'dome_basher': dome_basher, 'fern_longneck': fern_longneck, 'crested_spitter': crested_spitter,
        'cliff_swooper': cliff_swooper, 'spikeplate': spikeplate, 'clubtail': clubtail, 'threehorn': threehorn, 'scytheclaw': scytheclaw,
        'riverjaw': riverjaw, 'tyrant': tyrant}


# ── THE PICTURES ─────────────────────────────────────────
def portrait(name, seed):
    scene = kit.studio()
    reseed(seed)
    CAST[name]().show()
    for spot, color, power in (((2.6, 1.6, 2.2), '#5f7bff', 260), ((-3, .4, .4), '#6a55ff', 120), ((-1.4, -3.4, 2.4), '#ffd9a8', 130)):
        kit.lamp(*spot, color, power, .5)
    scene.render.film_transparent = True
    rough = WORK / f'{name}-raw.png'
    kit.look(rough, (0, -9, .25), (0, 0, .05), 85, (640, 640), 40)
    target = WORK / f'{name}.png'
    paint(rough, target, brush=3, ink=.6)


def framed(name):
    """Fade the edges into the night blue behind the other portraits."""
    image = cv2.resize(cv2.imread(str(WORK / f'{name}.png'), cv2.IMREAD_UNCHANGED), (TILE, TILE), interpolation=cv2.INTER_AREA).astype(np.float32)
    far = np.arange(TILE)
    side = np.clip(np.minimum(far, far[::-1]) / 18, 0, 1)
    alpha = image[..., 3:] / 255 * (side[None, :] * np.clip((TILE - 8 - far) / 44, 0, 1)[:, None])[..., None]
    picture = np.array([38, 10, 4]) * (1 - alpha) + image[..., :3] * alpha
    OUT.mkdir(exist_ok=True)
    cv2.imwrite(str(OUT / f'{name}.webp'), picture.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])


def main():
    WORK.mkdir(exist_ok=True)
    names = sys.argv[1:] or list(CAST)
    for name in names:
        portrait(name, 20 + list(CAST).index(name))
        framed(name)
        print(name)


if __name__ == '__main__':
    main()
