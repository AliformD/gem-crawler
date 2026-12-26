"""Paints enemy portraits, styles/foes/<id>.webp, to sit beside the enemy sheet.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_foes.py            # every portrait
    python tools/paint_foes.py mimic      # only one

Each portrait is carved from soft shapes, covered in fur or planks, lit from
the upper left with a cold violet edge light, and then brushed over. All
measures are in units where a portrait is 4 wide.
"""
import sys
import tempfile
from pathlib import Path

import cv2
import paint_kit as kit
from paint_faces import carve, egg, grid, locks, melt, mesh_of, rod
from paint_kit import TAU, Matrix, Vector, bpy, material, math, np, paint, place, rand, reseed, rgb, studio, tone_material, toned

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
SIZE = 512
NIGHT = '#02041a'      # the backdrop of the enemy sheet
color_of = lambda code: np.array(rgb(code)[:3])
kit.PALETTE['steel'] = ('#20222c', '#626878', '#c9cfdb', 2.2, .35, .34, .8)
kit.PALETTE['brass'] = ('#5a3208', '#c98a24', '#ffdc78', 2.0, .2, .3, .7)


# ── SET ───────────────────────────────────────────────
def beam(name, color, power, aim, size=.2):
    lamp = bpy.data.lights.new(name, 'SUN')
    lamp.color, lamp.energy, lamp.angle = rgb(color)[:3], power, size
    item = bpy.data.objects.new(name, lamp)
    item.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(item)


def stage(edge='#8f5cff'):
    """An empty scene with a warm key light and cold light on both edges."""
    scene = studio()
    for item in list(scene.collection.objects):
        bpy.data.objects.remove(item)
    sky = scene.world.node_tree.nodes['Background']
    sky.inputs[0].default_value, sky.inputs[1].default_value = rgb('#5560a0'), .34
    beam('key', '#ffe2ba', 4.6, (.55, .8, -.95))
    beam('left edge', edge, 5.5, (.95, -.62, -.2))
    beam('right edge', '#5a86ff', 4.2, (-1, -.5, -.25))


def put(mesh, where=Matrix()):
    item = bpy.data.objects.new(mesh.name, mesh)
    item.matrix_world = where
    bpy.context.scene.collection.objects.link(item)
    return item


def glow(name, code, strength):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    skin = mat.node_tree.nodes['Principled BSDF']
    skin.inputs['Base Color'].default_value = (0, 0, 0, 1)
    skin.inputs['Emission Color'].default_value = rgb(code)
    skin.inputs['Emission Strength'].default_value = strength
    return mat


def burning(name, strength):
    """Glows in the colours painted on the mesh."""
    mat = glow(name, '#ffffff', strength)
    tree = mat.node_tree
    color = tree.nodes.new('ShaderNodeAttribute')
    color.attribute_name = 'tone'
    tree.links.new(color.outputs['Color'], tree.nodes['Principled BSDF'].inputs['Emission Color'])
    return mat


def fierce_eye(radius, side, core, edge, slit, lid=.5, squint=.35):
    """An eye that faces -y. The lid slants down toward the nose."""
    reach, step = radius * 1.2, radius / 22
    p = grid((-reach,) * 3, (reach,) * 3, step)
    ball = np.sqrt((p ** 2).sum(-1)) - radius
    ball = np.maximum(ball, p[..., 2] - radius * squint - lid * p[..., 0] * side)
    ball = np.maximum(ball, -p[..., 2] - radius * .72)

    def tone(points):
        x, z = points[:, 0] / radius, points[:, 2] / radius
        far = np.clip(np.sqrt(x ** 2 + z ** 2), 0, 1)[:, None]
        ray = .82 + .18 * np.sin(np.arctan2(z, x) * 17)[:, None]
        look = (color_of(core) * (1 - far) + color_of(edge) * far) * ray * (1 - .8 * far ** 6)
        dark = ((x / slit) ** 2 + (z / .82) ** 2 < 1) | (points[:, 1] > radius * .3)
        return np.where(dark[:, None], .001, look)
    return solid('eye', ball, (-reach,) * 3, step, burning('burning', 1.9), tone)


def solid(name, field, low, step, mat, tone=None):
    points, faces = mesh_of(field, low, step)
    if tone is None:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(points.tolist(), [], faces.tolist())
        mesh.materials.append(mat)
        mesh.shade_smooth()
        return mesh
    return toned(name, points, faces, tone(points), mat)


def picture(name, shine=0.0):
    """Render the scene, brush over it and set it on the night backdrop."""
    rough = Path(tempfile.gettempdir()) / f'{name}-rough.png'
    brushed = Path(tempfile.gettempdir()) / f'{name}-brushed.png'
    kit.look(rough, (0, -13, .75), (0, 0, 0), 116, (SIZE * 2, SIZE * 2), 48)
    bpy.ops.render.render(write_still=True)
    paint(rough, brushed, brush=4, ink=.7)
    image = cv2.imread(str(brushed), cv2.IMREAD_UNCHANGED).astype(np.float32)
    color, alpha = image[..., :3], image[..., 3:] / 255
    # The foot of the picture sinks into the dark, as on the enemy sheet.
    height = np.linspace(0, 1, len(image))[:, None, None]
    alpha = alpha * np.clip((.985 - height) / .07, 0, 1)
    color = color * (1 - .5 * np.clip((height - .72) / .28, 0, 1))
    night = np.array([int(NIGHT[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
    canvas = color * alpha + night * (1 - alpha)
    if shine:
        bright = np.clip(canvas - 205, 0, None) * (color.max(2, keepdims=True) - color.min(2, keepdims=True) > 90)
        canvas += cv2.GaussianBlur(bright, (0, 0), 14) * shine
    canvas = cv2.resize(canvas.clip(0, 255), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    OUT.mkdir(exist_ok=True)
    cv2.imwrite(str(OUT / f'{name}.webp'), canvas.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    print(name, 'painted')


def box(p, middle, half, round_=.04):
    q = np.abs(p - np.array(middle)) - (np.array(half) - round_)
    return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - round_


def fang(low_radius, length, bend=0.0):
    """A tooth with its root at the origin, pointing up."""
    points, faces, sides, rings = [], [], 10, 9
    for i in range(rings):
        t = i / (rings - 1)
        r = low_radius * (1 - t ** 1.7) + .004
        for k in range(sides):
            points.append((math.cos(TAU * k / sides) * r, math.sin(TAU * k / sides) * r + bend * t * t, length * t))
        if i:
            start = i * sides
            faces += [(start - sides + k, start - sides + (k + 1) % sides, start + (k + 1) % sides, start + k) for k in range(sides)]
    points = np.array(points)
    share = (points[:, 2] / length)[:, None]
    tones = color_of('#7d5a34') * (1 - share) ** 1.5 + color_of('#efe3c0') * (1 - (1 - share) ** 1.5)
    return toned('fang', points, faces, tones, tone_material('tooth', .28, .1))


# ── MIMIC ─────────────────────────────────────────────
WIDE, DEEP = 1.42, .86        # half the width and depth of the chest


def planks(points, across):
    """Wood with grain along x and a dark gap between boards."""
    x, level = points[:, 0], points[:, across]
    board = np.floor(level / .3)
    shade = .78 + .42 * np.abs(np.sin(board * 12.9 + 1.7))
    grain = np.sin(level * 95 + np.sin(x * 2.6 + board * 5) * 3.2) * .16 + np.sin(level * 41 + x * 1.7) * .1
    gap = np.exp(-(((level / .3) % 1 - .02) / .06) ** 2)
    return color_of('#8a4a1f') * (shade * (1 + grain) * (1 - .85 * gap))[:, None]


def chest_half(lid):
    """The tub (lid False) or the lid (True). The opening lies at z 0."""
    low, step = (-1.7, -1.15, -1.25), .02
    p = grid(low, (1.7, 1.15, 1.25), step)
    if lid:
        shape = np.maximum(np.sqrt((p[..., 1] / DEEP) ** 2 + (p[..., 2] / .82) ** 2) * .82 - .82, np.abs(p[..., 0]) - WIDE)
        shape = np.maximum(shape, -p[..., 2])
        hollow = np.maximum(np.sqrt((p[..., 1] / (DEEP - .13)) ** 2 + (p[..., 2] / .68) ** 2) * .68 - .68, np.abs(p[..., 0]) - WIDE + .13)
        level = np.arctan2(p[..., 2], p[..., 1]) * .82
    else:
        shape = box(p, (0, 0, -.55), (WIDE, DEEP, .55), .05)
        hollow = box(p, (0, 0, 0), (WIDE - .13, DEEP - .13, .85), .05)
        level = p[..., 2]
    skin = np.maximum(shape, -hollow)
    gap = np.exp(-(((level / .3) % 1 - .02) / .07) ** 2)
    wood = skin + gap * .022 + .006 * np.sin(level * 95 + np.sin(p[..., 0] * 2.6) * 3)
    # Iron straps around both ends and the middle, and a rim along the opening.
    ends = np.minimum(np.abs(np.abs(p[..., 0]) - 1.22) - .13, np.abs(np.abs(p[..., 0]) - .5) - .09)
    ends = np.minimum(ends, np.abs(p[..., 2]) - .12)
    dents = .01 * np.sin(p[..., 0] * 23 + p[..., 2] * 17) * np.sin(p[..., 1] * 19 + p[..., 2] * 11)
    strap = np.maximum(np.maximum(shape - .045 + dents, -shape - .03), ends)
    if lid:
        strap = np.maximum(strap, -.0 - p[..., 2])
    flesh = np.maximum(np.maximum(hollow - .012, -hollow - .05 + .03 * np.sin(p[..., 0] * 19) * np.sin(p[..., 1] * 13)), (.04 - p[..., 2]) if lid else p[..., 2] + .04)
    return low, step, wood, strap, flesh, level


def studs(where, mat):
    ring = grid((-.09,) * 3, (.091,) * 3, .012)
    stud = solid('stud', np.sqrt((ring ** 2).sum(-1)) - .055, (-.09,) * 3, .012, mat)
    for spot in where:
        yield stud, spot


def mimic():
    stage()
    reseed(4)
    wood, iron, gold = tone_material('wood', .55, .35), material('steel'), material('brass')
    flesh = tone_material('flesh', .22, .35, .2)
    whole = place(0, .1, -.62, -.3, .1, 0, 1.12)
    hinge = place(0, DEEP, .02, 0, -.92) @ place(0, -DEEP, 0)
    raw = lambda points: color_of('#7c1236') * (.75 + .35 * np.sin(points[:, 0] * 23 + points[:, 1] * 9) * np.sin(points[:, 1] * 17))[:, None]
    for lid in (False, True):
        low, step, boards, strap, meat, _ = chest_half(lid)
        where = whole @ hinge if lid else whole
        around = (lambda points: planks(np.c_[points[:, 0], np.arctan2(points[:, 2], points[:, 1]) * .82], 1)) if lid else (lambda points: planks(points, 2))
        put(solid('boards', boards, low, step, wood, around), where)
        put(solid('strap', strap, low, step, iron), where)
        put(solid('meat', meat, low, step, flesh, raw), where)
        spots = [(side * x, -DEEP - .045, -z) for side in (-1, 1) for x in (1.22, .5) for z in (.3, .62, .94)] if not lid else \
                [(side * x, -math.cos(a) * (DEEP + .045), math.sin(a) * .865) for side in (-1, 1) for x in (1.22, .5) for a in (.32, .75, 1.2)]
        for stud, spot in studs(spots, gold):
            put(stud, where @ place(*spot))
        # Teeth along the front and both sides.
        gum = lambda a, b: solid('gum', rod(gums, a, b, .085) + .012 * np.sin(gums[..., 0] * 27) * np.sin(gums[..., 1] * 29), (-1.6, -1.1, -.2), .02, flesh, lambda points: np.repeat(color_of('#8e1c3c')[None], len(points), 0))
        gums = grid((-1.6, -1.1, -.2), (1.6, 1.1, .2), .02)
        rim_x, rim_y, rim_z = WIDE - .09, -DEEP + .08, .03 if lid else -.03
        for a, b in (((-rim_x, rim_y, rim_z), (rim_x, rim_y, rim_z)), ((-rim_x, rim_y, rim_z), (-rim_x, .8, rim_z)), ((rim_x, rim_y, rim_z), (rim_x, .8, rim_z))):
            put(gum(a, b), where)
        count = 17
        for i in range(count):
            x = (i / (count - 1) - .5) * 2 * (WIDE - .08)
            big = 1.75 if i in (3, 13) else 1.25 if i % 2 else .8
            size = big * rand(.8, 1.15)
            tooth = fang(.058 + .024 * size, .36 * size, rand(.02, .12))
            flip = place(x, -DEEP + .07 + rand(-.03, .03), .01 if lid else -.01, rand(-.4, .4), math.pi if lid else 0, rand(-.24, .24))
            put(tooth, where @ flip)
        for side in (-1, 1):
            for i in range(5):
                size = rand(.7, 1.05)
                put(fang(.068 * size, .36 * size, 0), where @ place(side * (WIDE - .08), -DEEP + .32 + i * .3, 0, 0, math.pi if lid else 0, rand(-.1, .1)))
    # The lock plate hangs from the front like a chin.
    low, step = (-.4, -.25, -.5), .014
    p = grid(low, (.4, .25, .5), step)
    plate = np.maximum(box(p, (0, 0, 0), (.27, .07, .32), .05), -np.minimum(np.sqrt(p[..., 0] ** 2 + (p[..., 2] - .06) ** 2) - .075, box(p, (0, 0, -.09), (.03, .4, .12), .01)))
    put(solid('lock', plate, low, step, gold), whole @ place(0, -DEEP - .09, -.6))
    # The tongue rolls out over the rim and curls.
    low, step = (-1.3, -2.1, -1.7), .024
    p = grid(low, (1.7, .9, .7), step)
    path = [(-.1, .5, -.25), (-.1, -.2, .1), (-.05, -.75, .22), (.05, -1.12, .02), (.2, -1.3, -.4), (.48, -1.38, -.8), (.86, -1.42, -.92), (1.16, -1.42, -.68), (1.1, -1.42, -.42)]
    wide = [.34, .36, .34, .3, .26, .21, .16, .1, .03]
    d = np.full(p.shape[:-1], 9.0)
    for a, b, ra, rb in zip(path, path[1:], wide, wide[1:]):
        flat = (1, 1, 1)
        d = melt(d, rod(p * flat, a, b, ra * .72, rb * .72), .12)
    put(solid('tongue', d + .007 * np.sin(p[..., 0] * 34) * np.sin(p[..., 2] * 31 + p[..., 1] * 27), low, step, tone_material('tongue', .2, .12, .25),
              lambda points: color_of('#a5193c') * (.7 + .55 * np.clip(points[:, 2:] + .6, 0, 1)) * (1 - .45 * np.exp(-((points[:, :1] - np.interp(-points[:, 2:], (-.2, .4, .8), (0, .2, .48))) / .045) ** 2))), whole)
    # Two eyes burn in the dark under the lid.
    for side in (-1, 1):
        eye = fierce_eye(.3, side, '#ffd23a', '#e03c00', .2)
        put(eye, whole @ place(side * .58, .12, .62, 0, -.1))
        # A heavy fold of flesh frowns over each eye.
        low = (-.7, -.5, -.6)
        p = grid(low, (.7, .5, .6), .02)
        fold = melt(rod(p, (side * -.4, -.2, -.12), (side * .12, -.24, .14), .07, .12), rod(p, (side * .12, -.24, .14), (side * .55, .0, .34), .12, .03), .08)
        put(solid('fold', fold + .02 * np.sin(p[..., 0] * 46 + p[..., 2] * 30), low, .02, tone_material('brow', .6, .5), lambda points: np.repeat(color_of('#360a1c')[None], len(points), 0)), whole @ place(side * .58, .05, .62, 0, -.1))
    lamp = kit.lamp
    lamp(0, -.55, .3, '#ff3a6a', 34, .3)
    lamp(-.6, -3, -1.2, '#ffb347', 55, .5)
    # Loose coins at its feet.
    coin_field = grid((-.2, -.2, -.05), (.201, .201, .051), .01)
    far = np.sqrt(coin_field[..., 0] ** 2 + coin_field[..., 1] ** 2)
    coin = solid('coin', np.maximum(far - .165, np.abs(coin_field[..., 2]) - .022 - .012 * (np.abs(far - .14) < .02)), (-.2, -.2, -.05), .01, gold)
    for _ in range(120):
        x = rand(-1.95, 1.95)
        put(coin, place(x, rand(-1.75, -1.05), -1.86 + .28 * abs(x) / 1.9 + rand(-.1, .12), rand(0, TAU), rand(-.9, .9), rand(-.9, .9)))
    picture('mimic', .8)


# ── MINOTAUR ──────────────────────────────────────────
def bull():
    low, step = (-1.95, -1.75, -2.1), .028
    p = grid(low, (1.96, 1.5, 1.6), step)
    m = p.copy()
    m[..., 0] = np.abs(m[..., 0])
    d = melt(egg(p, (0, .1, .55), (.72, .85, .62)), egg(p, (0, -.42, .1), (.55, .62, .6)), .25)      # skull
    d = melt(d, rod(p, (0, -.5, .2), (0, -1.12, -.42), .44, .37), .2)                                 # bridge
    d = melt(d, egg(p, (0, -1.12, -.5), (.5, .4, .34)), .16)                                          # muzzle
    d = melt(d, egg(p, (0, -.86, -.88), (.35, .38, .2)), .1)                                          # jaw
    d = carve(d, rod(m, (0, -1.5, -.79), (.46, -.98, -.7), .085, .05), .05)                           # mouth
    d = melt(d, egg(m, (.25, -1.42, -.4), (.17, .12, .16)), .07)                                      # nostril wings
    d = carve(d, egg(m, (.25, -1.55, -.41), (.085, .13, .085)), .05)
    d = melt(d, rod(m, (.12, -.93, .4), (.62, -.6, .7), .15, .13), .08)                                # brows, angled in
    d = carve(d, egg(m, (.42, -.86, .3), (.17, .16, .11)), .08)                                       # sockets
    d = melt(d, rod(m, (.5, -.62, .08), (.42, -.9, -.3), .13, .06), .14)                              # cheekbones
    d = melt(d, rod(m, (.55, .15, .72), (.95, .15, .86), .2, .17), .16)                               # horn roots
    ear = melt(rod(m, (.66, .2, .42), (1.06, .1, .3), .1, .15), rod(m, (1.06, .1, .3), (1.42, .05, .12), .15, .03), .08)
    d = melt(d, carve(ear, rod(m, (.85, -.1, .36), (1.35, -.06, .15), .07, .02), .05), .06)
    d = melt(d, rod(p, (0, .45, .1), (0, .5, -1.5), .72, 1.0), .3)                                    # neck
    d = melt(d, rod(m, (.3, .5, -1.5), (1.5, .45, -1.75), .72, .62), .3)                              # shoulders
    d = melt(d, egg(m, (.5, -.15, -1.95), (.62, .5, .42)), .2)                                        # chest
    d[:, :, 0] = d[0] = d[-1] = 1
    return low, step, d


def bull_tones(points):
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    near = lambda a, b, c, r: np.exp(-(((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / r ** 2))[:, None]
    tone = np.repeat(color_of('#3f1f14')[None], len(points), 0)
    tone += (color_of('#6f5148') - tone) * np.clip(near(0, -1.3, -.55, .5) * 1.25, 0, 1)
    tone += (color_of('#6b2f2a') - tone) * near(.25, -1.5, -.42, .15) * .7
    tone += (color_of('#1a0d0c') - tone) * near(.42, -.86, .32, .24) * .95
    tone += (color_of('#8a4a3c') - tone) * near(1.1, -.02, .25, .25) * .6
    return tone


def fur(points, faces):
    """Strands that follow the coat: short on the face, long on neck and brow."""
    points, faces = np.asarray(points), np.asarray(faces)
    a, b, c = (points[faces[:, k]] for k in range(3))
    normal = np.cross(b - a, c - a)
    area = np.linalg.norm(normal, axis=1)
    normal /= np.maximum(area, 1e-9)[:, None]
    middle = (a + b + c) / 3
    if (normal * (middle - (0, .3, 0))).sum(1).mean() < 0:
        normal = -normal
    x, y, z = np.abs(middle[:, 0]), middle[:, 1], middle[:, 2]
    muzzle = (y < -.95) & (z < -.12)
    eyes = ((x - .42) ** 2 + (y + .84) ** 2 + (z - .3) ** 2) < .05
    seen = (normal[:, 1] < .5) & ~muzzle & ~eyes & (z > -2)
    picks = kit.rng.choice(len(middle), 30000, p=area * seen / (area * seen).sum())
    groups = {'#4c281b': [], '#23110f': [], '#7a4a30': []}
    names = list(groups)
    for i in picks:
        spot, out = middle[i], normal[i]
        side = math.copysign(1, spot[0])
        body = spot[2] < -.35 and spot[1] > -.75
        mane = spot[2] > .8 and abs(spot[0]) < .6
        long = rand(.34, .62) if body else rand(.3, .55) if mane else rand(.09, .17)
        way = np.array([side * .25, -.1, -1.0]) if body or not mane else np.array([side * .5, .5, .5])
        if not body and not mane:
            way = np.array([side * .55 * min(1, abs(spot[0]) / .25), .55, .35])
        way = way - out * (way @ out)
        way /= max(np.linalg.norm(way), .001)
        way += kit.rng.normal(0, .16, 3)
        lift = .2 if body or mane else .1
        path = [spot - out * .02, spot + way * long * .35 + out * lift * long * 1.3, spot + way * long * .7 + out * lift * long, spot + way * long + (0, 0, -.12 * long)]
        groups[names[0 if (u := rand()) < .55 else 1 if u < .82 else 2]].append(path)
    return groups


def horn(side):
    """Sweeps out, forward and up, ringed near the root."""
    path = [Vector((side * x, y, z)) for x, y, z in ((.62, .15, .76), (1.02, .08, .84), (1.42, -.1, .98), (1.66, -.32, 1.26), (1.66, -.5, 1.58), (1.5, -.6, 1.86))]
    points, faces, tones, sides, rings = [], [], [], 20, 90
    for i in range(rings):
        t = i / (rings - 1)
        at = t * (len(path) - 1)
        k = min(int(at), len(path) - 2)
        f = at - k
        get = lambda n: path[max(0, min(len(path) - 1, n))]
        p0, p1, p2, p3 = get(k - 1), get(k), get(k + 1), get(k + 2)
        spot = .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
        way = (.5 * ((p2 - p0) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * f + 3 * (3 * p1 - p0 - 3 * p2 + p3) * f * f)).normalized()
        turn = way.to_track_quat('Z', 'Y').to_matrix()
        r = .25 * (1 - t) ** .72 + .006
        r *= 1 + .07 * math.sin(t * 95) * max(0, 1 - t * 1.7)
        shade = color_of('#4d3a2b') * (1 - t) + color_of('#d9c59a') * t if t < .72 else color_of('#d9c59a') * (1 - (t - .72) / .28) + color_of('#2c211c') * (t - .72) / .28
        start = len(points)
        for s in range(sides):
            points.append(tuple(spot + turn @ Vector((math.cos(TAU * s / sides) * r, math.sin(TAU * s / sides) * r, 0))))
            tones.append(shade * (1 + .18 * math.sin(s * 2.4 + t * 6)) * (1 + .3 * math.sin(t * 95) * max(0, 1 - t * 1.7)))
        if i:
            faces += [(start - sides + s, start - sides + (s + 1) % sides, start + (s + 1) % sides, start + s) for s in range(sides)]
    return toned('horn', points, faces, tones, tone_material('horn', .38, .3))


def minotaur():
    stage('#a052ff')
    reseed(9)
    whole = place(0, .1, -.12, -.24, .06, .03, .98)
    low, step, field = bull()
    points, faces = mesh_of(field, low, step)
    put(toned('bull', points, faces, bull_tones(points), tone_material('hide', .5, .4)), whole)
    for color, paths in fur(points, faces).items():
        put(toned('fur', *locks(paths, color, .021, 4), tone_material('fur', .5, 0)), whole)
    for side in (-1, 1):
        put(horn(side), whole)
    # Eyes.
    for side in (-1, 1):
        put(fierce_eye(.135, side, '#ffc02e', '#e02a00', .28, .45, .5), whole @ place(side * .39, -.82, .29, side * .25))
        # Tusks from the lower jaw.
        put(fang(.06, .3, -.05), whole @ place(side * .29, -1.2, -.86, 0, .12, side * .2))
        put(fang(.04, .15, 0), whole @ place(side * .15, -1.33, -.87, 0, .1, side * .1))
    kit.lamp(0, -1.9, .3, '#ff6a20', 5, .3)
    # A gold ring through the nose, and gold bands on the horns.
    bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.036, major_segments=48, minor_segments=14)
    nose = bpy.context.object
    nose.data.materials.append(material('brass'))
    nose.data.shade_smooth()
    nose.matrix_world = whole @ place(0, -1.56, -.6, 0, math.pi / 2 - .25)
    for side in (-1, 1):
        bpy.ops.mesh.primitive_cylinder_add(radius=.262, depth=.15, vertices=40)
        band = bpy.context.object
        band.data.materials.append(material('brass'))
        band.matrix_world = whole @ place(side * 1.0, .09, .835, 0, 0, side * 1.36)
    # Spiked iron plates strapped over the shoulders.
    low, step = (-1.1, -1.1, -.2), .024
    p = grid(low, (1.1, 1.1, 1.0), step)
    dome = np.maximum(np.abs(egg(p, (0, 0, 0), (.82, .85, .66))) - .045, .04 - p[..., 2])
    lip = np.maximum(np.abs(egg(p, (0, 0, 0), (.86, .89, .7))) - .05, np.abs(p[..., 2] - .1) - .07)
    plate, trim = solid('plate', dome + .008 * np.sin(p[..., 0] * 15) * np.sin(p[..., 1] * 13), low, step, material('steel')), solid('trim', lip, low, step, material('brass'))
    spike = fang(.13, .52)
    spike.materials.clear()
    spike.materials.append(material('steel'))
    for side in (-1, 1):
        where = whole @ place(side * 1.42, .1, -1.52, 0, .3, side * .62)
        put(plate, where)
        put(trim, where)
        for a, lift in ((-.75, .5), (0, .64), (.75, .5)):
            put(spike, where @ place(math.sin(a) * .6, -.12, lift - .06, 0, .15, a * .9))
    picture('minotaur', .8)


FOES = {'mimic': mimic, 'minotaur': minotaur}

if __name__ == '__main__':
    for name in sys.argv[1:] or FOES:
        FOES[name]()
