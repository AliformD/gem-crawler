"""Paints the portraits of World 7 into styles/foes/ and its map picture into styles/caves/.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_manor.py                 # all of them
    python tools/paint_manor.py mummy werewolf  # only these

The clay, eyes, spikes and lights come from tools/paint_sea.py. The Vampire Lord
keeps his picture in styles/enemies.webp.
paint_sea.py arrives with World 3, so join that branch before running this.
"""
import sys
import tempfile
from pathlib import Path

import cv2

import paint_faces as people
import paint_kit as kit
import paint_sea as sea
from paint_kit import TAU, math, np, paint, rand, reseed
from paint_sea import Clay, Scene, ball, blend, bolt, curve, ink, lid, near, noise, plates, scaled, teeth

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
TRY = Path(tempfile.gettempdir()) / 'manor'
SIZE = 320


def flat(points, color):
    return np.repeat(ink(color)[None], len(points), 0)


def head(jaw=0.0, brow=0.0, nose=0.0, cheeks=0.0, long=0.0):
    """The villagers' head, pushed into another shape."""
    points, faces = people.head_mesh()
    x, y, z = points.T.copy()
    front = np.clip((-.2 - y) / .4, 0, 1)
    points[:, 0] *= 1 + jaw * np.clip((-.2 - z) / .6, 0, 1) * np.clip((z + 1.6) / .4, 0, 1)
    ridge = np.exp(-((z - .27) / .13) ** 2) * front * np.clip((.75 - np.abs(x)) * 4, 0, 1)
    points[:, 1] -= brow * ridge
    tip = np.exp(-(x / .2) ** 2 - ((z + .28) / .28) ** 2) * np.clip((-.72 - y) / .2, 0, 1)
    points[:, 1] -= nose * tip
    hollow = np.exp(-(((np.abs(x) - .6) / .2) ** 2 + ((z + .5) / .24) ** 2)) * front
    points[:, 1] += cheeks * hollow
    points[:, 0] -= np.sign(x) * cheeks * hollow * .7
    points[:, 2] += long * np.clip(z, 0, 1)
    return points, faces


def lips(points, tone, color, power=2.4):
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    return blend(tone, ink(color), (np.exp(-(((x / 1.25) ** 2 + (y + .92) ** 2 * .6 + ((z + .71) * 1.7) ** 2) / .0225)) - .3) * power)


def sockets(points, tone, color, power=1.6):
    return blend(tone, ink(color), (near(points, (.33, -.82, .05), .3) - .2) * power)


def strands(s, paths, color, thick, light=None, skin='dry', smooth=12):
    points, faces, tones = people.locks([curve(path, smooth) for path in paths], color, thick)
    points = np.array([tuple(p) for p in points])
    tones = np.array(tones)
    if light:
        tones = blend(tones, ink(light), (noise(points, .5, 4) - .55) * 4)
    s.put(points, faces, tones, skin)


def coat(s, color, light, collar=True):
    points, faces, tones = people.coat_mesh(color)
    worn = noise(points, .25, 6)
    s.put(points, faces, blend(tones * (.5 + worn)[:, None], ink(light), (worn - .58) * 3), 'cloth')


def stitch(s, path, color='#15100c', count=7, wide=.09):
    """A seam with cross threads."""
    line = curve(path, count * 4)
    s.arm(line[::3], .017, .017, '#4a2420', '#4a2420', skin='dry')
    for i in range(2, len(line) - 1, 4):
        way = line[i + 1] - line[i - 1]
        side = np.cross(way, (0, -1, 0))
        side = side / max(np.linalg.norm(side), 1e-6) * wide
        out = np.array((0, -.035, 0))
        s.arm([line[i] - side, line[i] + out, line[i] + side], .017, .017, color, color, skin='dry', sides=6)


def on_face(points, x, z, out=.02):
    """The place on a skin that the camera sees at x, z."""
    off = (points[:, 0] - x) ** 2 + (points[:, 2] - z) ** 2
    spots = points[off < .003]
    y = spots[:, 1].min() if len(spots) else -.8
    return np.array((x, y - out, z))


def cloak_collar(s, inside, trim, high=1.35, wide=.85, low=-1.75, tall_at=1.25):
    """A stiff collar that stands open at the front, highest beside the face."""
    points, faces, tones = [], [], []
    across, up = 61, 16
    for layer in (0, .05):
        for i, a in enumerate(np.linspace(.42, TAU - .42, across)):
            side = min(a, TAU - a)
            tall = high * (.45 + .55 * math.exp(-((side - tall_at) / .45) ** 2)) * min(1, (side - .3) / .5)
            for j in range(up):
                h = j / (up - 1)
                far = .62 + layer + wide * h ** 1.4
                points.append((math.sin(a) * far * 1.08, .2 - math.cos(a) * far * .82, low + tall * h * 1.25 + .1 * math.cos(a) * -1))
                tones.append(ink(trim) if h > .9 or i in (0, 1, across - 2, across - 1) else ink(inside) * (.55 + .7 * h + .12 * math.sin(i * 1.3)))
    size = across * up
    for i in range(across - 1):
        for j in range(up - 1):
            a = i * up + j
            faces += [(a, a + 1, a + up + 1, a + up), (size + a + up, size + a + up + 1, size + a + 1, size + a)]
        a = i * up + up - 1
        faces.append((a, size + a, size + a + up, a + up))
    s.put(points, faces, tones, 'cloth')


# ── NORMAL ENEMIES ────────────────────────────────────
def zombie():
    s = Scene(.24, .03, .93)
    points, faces = head(jaw=.06, brow=.07, cheeks=.16)
    lumps = noise(points, .35, 3)
    tone = blend(ink('#5f7a45'), ink('#a9b87c'), (lumps - .3) * 1.7)
    tone = blend(tone, ink('#6a4a5e'), (noise(points, .6, 8) - .6) * 5)
    tone = sockets(points, tone, '#2c2433', 2.2)
    tone = lips(points, tone, '#3a2430')
    tone = blend(tone, ink('#3d3322'), (noise(points, .13, 12) - .66) * 6)
    points = points + (points / np.linalg.norm(points, axis=1)[:, None]) * ((lumps - .5) * .07)[:, None]
    s.put(points, faces, tone, 'wet')
    s.eye((-.31, -.66, .03), .2, '#e8d94a', 'round', (.1, -1, -.05), .5, '#cfd0a8')
    s.eye((.32, -.68, .03), .175, '#e8d94a', 'round', (-.3, -1, .12), .3, '#cfd0a8')
    lid(s, (.32, -.67, .03), .2, .12, '#5d7244')
    # An open grin with a few teeth left.
    c = Clay((-.6, -.3, -.4), (.6, .3, .4), .02)
    c.add(c.egg((0, 0, 0), (.3, .13, .13)), 0)
    mouth, mouth_faces, _ = c.mesh()
    s.put(mouth + (0, -.86, -.73), mouth_faces, flat(mouth, '#190a10'), 'wet')
    teeth(s, [(x, -.97, -.65) for x in (-.18, -.04, .16)], (0, -.1, -1), .13, .042, 4, dark='#8a7a3a', light='#e6dca4')
    teeth(s, [(x, -.95, -.84) for x in (-.1, .07)], (0, -.1, 1), .11, .042, 5, dark='#8a7a3a', light='#e6dca4')
    stitch(s, [on_face(points, x, z) for x, z in ((.3, .72), (.42, .55), (.58, .42), (.68, .22))])
    reseed(8)
    paths = []
    for _ in range(95):
        turn = rand(-math.pi, math.pi)
        root = people.skull(turn, rand(.35, 1), 1.0)
        paths.append([root, root * 1.1 + (0, 0, .06), root * 1.12 + (rand(-.22, .22), -.05, rand(-.25, .12)), root * 1.12 + (rand(-.32, .32), -.08, rand(-.55, -.05))])
    strands(s, paths, '#2e2a1c', .035, '#6d6a3a')
    coat(s, '#4a3b2c', '#75674a')
    s.fin([(-.9, -.5, -1.75), (-.2, -.72, -1.6), (.5, -.7, -1.62), (1, -.4, -1.75)],
          [(-1.1, -.75, -2.1), (-.7, -.95, -1.85), (-.3, -.95, -2.1), (.1, -.98, -1.88), (.5, -.95, -2.1), (1, -.7, -1.95)], '#6a2a24', '#8c4a38', ragged=.4)
    s.lamp((-1.2, -1.6, -1), '#9dff6a', 9, .3)
    s.picture(TRY / 'zombie.png', 3.55)


def wraps(points, tilt, size, seed):
    """Bandages around a shape. Gives how far from a seam a point is, and a shade for its strip."""
    x, y, z = points.T
    level = z / size + tilt * x + .35 * np.sin(np.arctan2(x, -y) * 2 + seed) + 40
    strip = np.floor(level).astype(int)
    part = level - strip
    shade = np.random.default_rng(seed).uniform(0, 1, 200)[strip % 200]
    return part, shade


def mummy():
    s = Scene(-.26, .03, .95)
    c = Clay(step=.02)
    c.add(c.egg((0, .15, .38), (.88, 1.02, .98))).add(c.egg((0, -.14, -.3), (.7, .74, .9)), .25)
    c.add(c.egg((0, -.66, -1.0), (.3, .2, .2)), .2).add(c.rod((0, -.8, .12), (0, -1.0, -.3), .1, .13), .12)
    c.add(c.rod((0, .3, -.8), (0, .38, -2.3), .46, .55), .2)
    c.add(c.rod((.3, .35, -1.85), (1.5, .35, -2.15), .62, .5, True), .25)
    c.cut(c.egg((.33, -.98, .05), (.27, .3, .15), True), .06)
    c.cut(c.rod((-.6, -1.02, .05), (.6, -1.02, .05), .1), .06)
    points, faces, normals = c.mesh()
    a, one = wraps(points, .34, .21, 2)
    b, two = wraps(points, -.55, .33, 5)
    over = two > .5
    part, shade = np.where(over, b, a), np.where(over, two, one)
    lift = np.minimum(1, np.minimum(part, 1 - part) * 9)
    points = points + normals * (.03 * lift + .025 * part + .03 * over)[:, None]
    weave = .82 + .3 * noise(points, .05, 3)
    tone = blend(ink('#9c8152'), ink('#ead9ac'), shade * .8 + part * .3) * (weave * (.42 + .58 * lift))[:, None]
    tone = blend(tone, ink('#5a4426'), (noise(points, .5, 7) - .6) * 4)
    dark = np.maximum(near(points, (.33, -.85, .05), .25), 0)
    tone = blend(tone, ink('#0e0912'), (dark - .3) * 3.2)
    s.put(points, faces, tone, 'cloth')
    for side in (-1, 1):
        s.eye((side * .31, -.68, .04), .15, '#39f0c0', 'round', (side * -.05 + .2, -1, 0), 1.3, '#0e2a26')
        s.lamp((side * .31, -1.05, .04), '#39f0c0', 1.6, .05)
    # Loose ends.
    for path, wide in (([(.8, -.3, .75), (1.2, -.4, .95), (1.5, -.35, .7), (1.7, -.4, .85)], .13), ([(-.75, -.45, -.5), (-1.1, -.6, -.6), (-1.25, -.6, -.95), (-1.5, -.6, -1.05)], .12),
                       ([(.55, -.6, -.75), (.9, -.75, -.95), (.95, -.75, -1.3), (1.2, -.75, -1.45)], .1)):
        line = curve(path, 30)
        ribbon = [p for spot in line for p in (spot + (0, 0, wide), spot - (0, 0, wide))]
        back = [np.array(p) + (0, .03, 0) for p in ribbon]
        size = len(ribbon)
        mesh = [(i, i + 1, i + 3, i + 2) for i in range(0, size - 2, 2)]
        mesh += [(i + size + 2, i + size + 3, i + size + 1, i + size) for i in range(0, size - 2, 2)]
        spots = np.array(ribbon + back)
        s.put(spots, mesh, flat(spots, '#d8c696') * (.6 + .6 * noise(spots, .15, 3))[:, None], 'cloth')
    # A gold collar with a scarab stone.
    for ring, (r, color) in enumerate(((.075, '#c98a24'), (.07, '#1f8f8a'), (.08, '#c98a24'))):
        s.arm([(math.sin(a) * (.8 + ring * .16), .25 - math.cos(a) * (.92 + ring * .1), -1.5 - ring * .14 - .12 * math.cos(a)) for a in np.linspace(-1.5, 1.5, 12)], r, r, color, color, skin='gold')
    spots, mesh = ball((0, -.95, -1.8), .19)
    s.put(spots, mesh, flat(spots, '#d1262f'), 'eye')
    s.picture(TRY / 'mummy.png', 3.75)


def ghost():
    s = Scene(.2, .04, .98)
    c = Clay((-1.75, -1.4, -1.8), (1.75, 1.2, 1.6), .022)
    c.add(c.egg((0, .05, .45), (.78, .78, .85))).add(c.rod((0, .05, .2), (.1, .1, -1.5), .72, 1.05), .3)
    c.add(c.rod((.6, -.1, -.35), (1.15, -.55, -.1), .3, .24, True), .2).add(c.rod((1.15, -.55, -.1), (1.35, -.7, .1), .22, .13, True), .1)
    turn = np.arctan2(c.p[..., 0], -c.p[..., 1])
    low = np.clip((-.1 - c.p[..., 2]) / 1.4, 0, 1)
    c.d = c.d + low * (.13 * np.sin(turn * 9 + c.p[..., 2] * 1.5) + .05 * np.sin(turn * 17))
    # Slanted eyes and a long wailing mouth.
    side = c.m[..., 0]
    c.cut(np.maximum(c.egg((.29, -.78, .48), (.22, .34, .2), True), (c.p[..., 2] - .5) - (side - .27) * .7), .03)
    c.cut(c.egg((0, -.82, -.1), (.17, .34, .33)), .05)
    c.add(c.rod((.08, -.7, .6), (.52, -.52, .82), .07, .05, True), .12)
    c.cut(c.egg((.62, -.62, .1), (.1, .3, .3), True), .3)
    # The hem is torn.
    c.d = np.maximum(c.d, -1.35 + .22 * np.sin(turn * 7) - c.p[..., 2]).astype(np.float32)
    points, faces, normals = c.mesh()
    tone = blend(ink('#1f4a7c'), ink('#cfe6f4'), (points[:, 2] + 1.5) / 2.3 + (noise(points, .4, 3) - .5) * .9)
    tone = blend(tone, ink('#3a5a78'), (noise(points, .16, 12) - .6) * 4)
    pits = np.maximum(near(points, (.27, -.5, .5), .27), near(points, (0, -.5, -.1), .3, False))
    tone = blend(tone, ink('#081028'), (pits - .3) * 3.4)
    s.put(points, faces, tone, 'cloth')
    s.shine(points + normals * .035, faces, '#8fd4ff', .55, .85, edge=True)
    for side in (-1, 1):
        spots, mesh = ball((side * .27, -.56, .43), .062)
        s.shine(spots, mesh, '#c8f4ff', 3.4)
        s.lamp((side * .27, -.75, .5), '#8fe0ff', 1.2, .05)
    # Chains over the arms.
    for side in (-1, 1):
        for k in range(6):
            spot = np.array((side * (1.12 + .015 * k), -.72 + .02 * k, -.32 - k * .17))
            ring = [spot + ((math.cos(a) * .075, 0, math.sin(a) * .11) if k % 2 else (0, math.cos(a) * .075, math.sin(a) * .11)) for a in np.linspace(0, TAU, 14)]
            s.arm(ring, .028, .028, '#3b4252', '#9aa6bc', skin='gold', sides=8)
    s.lamp((0, -1.8, -1.2), '#4aa8ff', 14, .4)
    s.picture(TRY / 'ghost.png', 3.5)


def young_vampire():
    s = Scene(-.3, .02, .95)
    points, faces = head(jaw=-.2, nose=.06, cheeks=.08)
    tone = people.skin_tones(points, '#cdbcd6')
    tone = sockets(points, tone, '#5a2248', 1.5)
    tone = lips(points, tone, '#8a1230')
    s.put(points, faces, tone, 'dry')
    for side in (-1, 1):
        s.eye((side * .31, -.65, .03), .18, '#ff3324', 'round', (.3, -1, .02), .6, '#f0dcd8')
        lid(s, (side * .31, -.65, .03), .2, side * .42, '#8a5c84')
        s.spikes([(side * .86, .1, .0)], [(side * .5, .25, .85)], .42, .13, '#b8a4c4', '#d8c8de', 'dry')
    s.spikes([(-.13, -1.0, -.68), (.13, -1.0, -.68)], [(0, -.12, -1)] * 2, .17, .04, '#d8d0c0', '#ffffff')
    # Slick hair with a peak over the brow.
    reseed(9)
    paths = []
    for _ in range(420):
        turn = rand(-2.6, 2.6)
        line = .24 + .17 * math.sin(min(abs(turn), 1.1) / 1.1 * math.pi)
        up = line if abs(turn) < 1.15 else .02
        root = people.skull(turn, up, 1.02)
        paths.append([root, people.skull(turn * .96, min(1, up + .25), 1.09 + rand(0, .05)), people.skull(turn * .9, min(1, up + .55), 1.09 + rand(0, .05)),
                      people.skull(turn * .9 + math.pi * .9, .8, 1.1), people.skull(math.copysign(2.6, turn), .1, 1.12 + rand(0, .1))])
    strands(s, paths, '#5a1a14', .055, '#b04a2a')
    coat(s, '#231a38', '#3d2c5e')
    cloak_collar(s, '#8a1238', '#e8b84a')
    spots, mesh = ball((0, -.82, -1.62), .13)
    s.put(spots, mesh, flat(spots, '#7a3cff'), 'eye')
    s.arm([(math.sin(a) * .19, -.8, -1.62 + math.cos(a) * .19) for a in np.linspace(0, TAU, 18)], .035, .035, '#d8a03a', '#ffe08a', skin='gold')
    s.lamp((.8, -1.9, -1.1), '#c04aff', 9, .3)
    s.picture(TRY / 'young_vampire.png', 3.55)


def crow(s, spot, size, way):
    c = Clay((-1.4, -1.2, -1.2), (1.4, 1.2, 1.2), .035)
    c.add(c.egg((-.15, 0, -.2), (.62, .42, .45))).add(c.egg((.38, -.08, .38), (.34, .32, .33)), .25).add(c.rod((-.5, 0, -.35), (-1.25, .1, -.75), .26, .1), .2)
    points, faces, normals = c.mesh()
    points, seam, shade = scaled(points, normals, .17, .05, 3)
    tone = blend(ink('#07070d'), ink('#2c2f52'), seam * .55 + shade * .45)
    turn = lambda p: np.asarray(p) * (way * size, size, size) + np.array(spot)
    s.put(turn(points), faces, tone, 'wet')
    s.spikes([turn((.6, -.16, .36))], [(way, -.25, -.12)], .55 * size, .14 * size, '#2a2622', '#6d6458')
    s.eye(turn((.46, -.34, .46)), .085 * size, '#ffb020', 'round', (way * .3, -1, 0), .5, '#20140a')


def scarecrow():
    s = Scene(.22, .02, .93)
    c = Clay()
    c.add(c.egg((0, .05, .2), (.86, .88, .98))).add(c.egg((0, -.1, -.45), (.68, .7, .62)), .25)
    c.add(c.rod((0, .1, -.9), (0, .15, -1.5), .34, .5), .12)
    turn = np.arctan2(c.p[..., 0], -c.p[..., 1])
    c.d = c.d + .035 * np.sin(turn * 15) * np.clip((-.5 - c.p[..., 2]) * 2, 0, 1)
    c.cut(c.egg((.33, -.9, .22), (.2, .25, .15), True), .05)
    points, faces, normals = c.mesh()
    x, y, z = points.T
    weave = np.sin(turn_of(points) * 70) * np.sin(z * 62)
    points = points + normals * (.008 * weave + .05 * (noise(points, .3, 4) - .5))[:, None]
    tone = blend(ink('#7a5228'), ink('#d0a262'), noise(points, .45, 5) * 1.5 - .3) * (1 + .3 * weave)[:, None]
    patch = np.clip((.27 - np.maximum(np.abs(x + .52), np.abs(z - .72))) * 30, 0, 1) * (y < 0)
    tone = blend(tone, ink('#7a2a30') * (1 + .3 * weave)[:, None], patch)
    tone = blend(tone, ink('#120a08'), (near(points, (.33, -.72, .22), .2) - .3) * 3)
    s.put(points, faces, tone, 'cloth')
    for side in (-1, 1):
        s.eye((side * .32, -.68, .22), .15, '#ff9a20', 'slit', (-.2, -1, 0), 1.2, '#4a1c08')
        lid(s, (side * .32, -.68, .22), .175, side * .5, '#6a4824')
        s.lamp((side * .32, -.95, .22), '#ff8a20', 1.6, .05)
    s.spikes([(0, -.82, .02)], [(0, -1, -.1)], .3, .11, '#a83a14', '#ff9a40', 'cloth')
    # A sewn smile.
    smile = [on_face(points, a, -.32 - .2 * math.cos(a / .5 * math.pi / 2)) for a in np.linspace(-.5, .5, 9)]
    stitch(s, smile, '#1a0f0a', 9, .085)
    stitch(s, [on_face(points, x, z) for x, z in ((-.25, .5), (-.24, .7), (-.26, .95))], '#d8c08a', 4, .05)
    # Straw sticks out below the hat and at the neck.
    reseed(4)
    paths = []
    for _ in range(230):
        a = rand(-1.9, 1.9)
        root = np.array((math.sin(a) * .72, .1 - math.cos(a) * .8, .62))
        out = np.array((math.sin(a), -math.cos(a) * .7, 0))
        paths.append([root, root + out * .22 + (0, 0, -.08), root + out * rand(.3, .42) + (rand(-.1, .1), 0, -rand(.2, .5))] if abs(a) > .75 else [root + (0, 0, .1), root + out * .15 + (0, 0, .05), root + out * .2 + (0, 0, -.05)])
    for _ in range(260):
        a = rand(-math.pi, math.pi)
        root = np.array((math.sin(a) * .45, .1 - math.cos(a) * .5, -1.02))
        out = np.array((math.sin(a), -math.cos(a), 0))
        paths.append([root, root + out * .25 + (0, 0, -.1), root + out * rand(.35, .75) + (0, 0, -rand(.2, .5))])
    strands(s, paths, '#a87a2c', .022, '#f0d080')
    hat, hat_faces, tones = people.straw_mesh()
    grime = noise(hat, .3, 6)
    s.put(hat + (0, -.05, -.02), hat_faces, blend(tones * .5, ink('#2c2140'), (grime - .55) * 2), 'cloth')
    coat(s, '#2f3d3a', '#5a6a50')
    crow(s, (1.32, -.55, -.95), .5, -1)
    s.picture(TRY / 'scarecrow.png', 3.75)


def turn_of(points):
    return np.arctan2(points[:, 0], -points[:, 1])


# ── STRONGER ENEMIES ──────────────────────────────────
def giant():
    s = Scene(.24, .06, .93)
    points, faces = head(jaw=.24, brow=.17, nose=.03, cheeks=.1)
    points = points + (points / np.linalg.norm(points, axis=1)[:, None]) * ((noise(points, .4, 5) - .5) * .06)[:, None]
    tone = people.skin_tones(points, '#c9ab6a')
    tone = blend(tone, ink('#8f8f78'), np.clip((points[:, 0] - .12 + .1 * np.sin(points[:, 2] * 4)) * 14, 0, 1) * .75)
    tone = sockets(points, tone, '#4a2c3a', 1.7)
    tone = lips(points, tone, '#2a1a20', 2.6)
    tone = blend(tone, ink('#7a4a58'), (noise(points, .4, 11) - .62) * 4)
    s.put(points, faces, tone, 'dry')
    for side in (-1, 1):
        s.eye((side * .31, -.68, .02), .155, '#d8f0ff', 'round', (-.24, -1, .02), .6, '#d8d2a4')
        lid(s, (side * .31, -.67, .02), .185, side * .1, '#8f7a50')
    seam = [on_face(points, .1 - .1 * math.sin(z * 4), z) for z in (.95, .75, .55, .4)]
    stitch(s, seam, count=7, wide=.1)
    stitch(s, [on_face(points, x, z) for x, z in ((-.68, .1), (-.62, -.15), (-.52, -.35), (-.5, -.6))], count=7, wide=.09)
    stitch(s, [on_face(points, x, z) for x, z in ((.3, -.45), (.45, -.62), (.5, -.85), (.42, -1.05))], count=6, wide=.08)
    stitch(s, [on_face(points, x, -1.36 - .08 * math.cos(x * 3)) for x in np.linspace(-.42, .42, 7)], count=9, wide=.09)
    # Long black hair, as in the book.
    reseed(9)
    paths = []
    for _ in range(300):
        turn = rand(-math.pi, math.pi)
        if abs(turn) < .3:
            turn = math.copysign(.3 + rand(0, .5), turn)
        side = math.copysign(max(abs(turn), 1.15), turn)
        path = [people.skull(turn * .5, rand(.7, 1), 1.08), people.skull(turn, .36, 1.12 + rand(0, .05)), people.skull(side, .05, 1.16 + rand(0, .08))]
        x, y, _z = path[-1]
        wave = rand(-.12, .12)
        path += [(x * 1.05 + wave, y, -.6), (x * 1.12 - wave, y - .05, -1.1), (x * 1.2 + wave, y - .1, -1.5 - rand(0, .3))]
        paths.append(path)
    strands(s, paths, '#141118', .06, '#3a3a58')
    coat(s, '#3a3230', '#6a5a48')
    reseed(14)
    for a, b in (((-1.75, -.3, 1.3), (-.95, -.5, -.5)), ((1.7, -.3, 1.45), (1.05, -.5, -.2)), ((-1.5, -.6, -.2), (-.9, -.9, -1.5)), ((1.7, -.6, .1), (1.1, -.9, -1.5))):
        bolt(s, a, b, '#58b4ff', .045)
        s.lamp(b, '#5ab8ff', 9, .1)
    s.picture(TRY / 'giant.png', 3.6)


def werewolf():
    s = Scene(.34, .02, .95)
    c = Clay((-1.75, -1.9, -1.75), (1.75, 1.3, 1.75), .024)
    c.add(c.egg((0, .1, .3), (.8, .85, .75))).add(c.egg((.48, -.2, .02), (.36, .45, .4), True), .2)
    c.add(c.rod((0, -.55, -.02), (0, -1.38, -.16), .36, .23), .16).add(c.egg((0, -1.55, -.06), (.17, .13, .12)), .05)
    c.add(c.egg((.15, -1.32, -.24), (.17, .26, .14), True), .06)
    c.add(c.rod((0, -.4, -.5), (0, -1.12, -.66), .32, .16), .12)
    c.add(c.rod((.12, -.66, .34), (.5, -.52, .5), .13, .14, True), .1)
    c.add(c.rod((.48, .15, .8), (.72, .2, 1.45), .3, .05, True), .08).cut(c.rod((.51, -.12, .85), (.72, .02, 1.35), .16, .03, True), .04)
    c.cut(c.egg((0, -1.15, -.43), (.27, .55, .13)), .04)
    c.add(c.rod((0, .3, -.5), (0, .4, -2), .6, 1.0), .3)
    points, faces, normals = c.mesh()
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    tone = blend(ink('#3a2c28'), ink('#7a6250'), noise(points, .4, 3) * 1.4 - .3)
    tone = blend(tone, ink('#a89478'), np.clip((-.15 - z) * 2, 0, 1) * (y < -.6) * .8)
    tone = blend(tone, ink('#0c090c'), np.maximum((near(points, (0, -1.6, -.03), .19, False) - .3) * 4, (near(points, (.32, -.75, .22), .16) - .3) * 2.5))
    tone = blend(tone, ink('#5a1018'), (np.exp(-(((z + .43) / .13) ** 2 + (x / .28) ** 2)) * (y > -1.5) * (y < -.45) - .35) * 3)
    tone = blend(tone, ink('#8a5048'), (near(points, (.55, .02, 1.05), .24) - .4) * 2.4)
    points = points + normals * (.03 * (noise(points, .09, 4) - .5))[:, None]
    s.put(points, faces, tone, 'dry')
    for side in (-1, 1):
        s.eye((side * .32, -.63, .2), .155, '#ffc81e', 'round', (-.2, -1, -.05), .9, '#3a2408')
        lid(s, (side * .32, -.63, .2), .18, side * .55, '#2c211f')
        up = [(side * a, b, -.31) for a, b in ((.1, -1.48), (.2, -1.3), (.23, -1.12), (.25, -.95))]
        teeth(s, up, (side * .05, -.1, -1), [.13, .28, .14, .12], [.04, .06, .045, .045], 3, .08)
        teeth(s, [(side * a, b, -.55) for a, b in ((.08, -1.2), (.17, -1.12), (.2, -.95))], (side * .05, -.1, 1), [.11, .22, .11], [.035, .05, .04], 4, .08)
    # Fur flows back from the face.
    reseed(12)
    pick = np.random.default_rng(3).permutation(len(points))
    paths = []
    for i in pick:
        p, n = points[i], normals[i]
        if p[1] < -.72 and p[2] > -.75 or near(p[None], (.32, -.65, .2), .2)[0] > .35 or near(p[None], (.55, -.05, 1.1), .26)[0] > .45 and n[1] < -.2:
            continue
        flow = np.array((np.sign(p[0]) * (.35 + .5 * abs(p[0])), .55, .25 if p[2] > .3 else -.75))
        long = .16 if p[1] < -.35 and p[2] > -.3 else rand(.28, .5)
        paths.append([p - n * .03, p + n * long * .3 + flow * long * .3, p + n * long * .35 + flow * long * .75 + (rand(-.04, .04),) * 3, p + n * long * .15 + flow * long * 1.15])
        if len(paths) > 3400:
            break
    strands(s, paths, '#54403a', .034, '#a88f78', smooth=7)
    s.fin([(-1.0, -.55, -1.55), (-.3, -.85, -1.45), (.4, -.85, -1.45), (1.05, -.5, -1.6)],
          [(-1.5, -.7, -2.0), (-.9, -1.0, -1.75), (-.4, -1.1, -2.1), (.1, -1.1, -1.8), (.6, -1.05, -2.1), (1.4, -.7, -1.85)], '#5a1a20', '#8c3a34', ragged=.4)
    s.lamp((1.6, -1, 1.6), '#a8c8ff', 26, .3)
    s.picture(TRY / 'werewolf.png', 3.75)


def pumpkin(s, spot, r):
    c = Clay((-1.3, -1.3, -1.2), (1.3, 1.3, 1.2), .024)
    turn = np.arctan2(c.p[..., 0], -c.p[..., 1])
    lobes = .9 + .1 * np.abs(np.cos(turn * 5))
    c.add(c.egg((0, 0, 0), (1.08, 1.05, .86)) + (1 - lobes) * 1.0, 0)
    c.cut(c.egg((0, 0, .95), (.3, .3, .22)), .1)
    inside = np.sqrt((c.p ** 2).sum(-1)) - .72
    x, z = c.p[..., 0], c.p[..., 2]
    side = np.abs(x)
    eye = np.maximum(np.maximum(z - .42 + .1 * (side < 0) - (side - .2) * .55, .06 - z + (side - .4) * -.25), np.maximum(.15 - side, side - .58))
    nose = np.maximum(np.abs(x) - (.06 - z) * .55, np.maximum(-.12 - z, z - .06))
    curve_up = .42 * side ** 2
    zig = .075 * np.abs(((x * 4.2) % 2) - 1)
    mouth = np.maximum(np.maximum(z + .2 - curve_up - zig, -.5 + curve_up * 1.15 + zig - z), side - .68)
    holes = np.maximum(np.minimum(np.minimum(eye, nose), mouth), c.p[..., 1] + .2)
    c.d = np.maximum(c.d, -holes)
    c.d = np.maximum(c.d, -inside).astype(np.float32)
    points, faces, _ = c.mesh()
    far = np.linalg.norm(points, axis=1)
    groove = np.abs(np.cos(turn_of(points) * 5))
    tone = blend(ink('#8a2c08'), ink('#ff8a1e'), groove * .8 + (noise(points, .3, 4) - .4) * .8)
    tone = blend(tone, ink('#ffd060'), np.clip((.86 - far) * 9, 0, 1))
    s.put(points * r + np.array(spot), faces, tone, 'wet')
    s.arm([np.array(spot) + np.array(p) * r for p in ((0, 0, .7), (.03, 0, .95), (.14, -.05, 1.15), (.3, -.08, 1.2))], .15 * r, .1 * r, '#4a5a24', '#8a8a44', skin='shell', ribs=.12)
    heart, mesh = ball(spot, .5 * r)
    s.shine(heart, mesh, '#ffb830', 3.2)
    s.lamp(np.array(spot) + (0, -1.25 * r, -.1), '#ff8a20', 9, .2)


def rider():
    s = Scene(-.12, .02, .95)
    # Shoulders, an empty collar and a cloak.
    coat(s, '#1c2030', '#3a4260')
    c = Clay((-1.75, -1.3, -1.9), (1.75, 1.3, 1.3), .024)
    c.add(c.rod((0, .4, -.1), (1.15, .4, -.5), .5, .4, True)).add(c.rod((0, .4, -.2), (0, .45, -1.9), .75, 1.0), .25)
    c.add(c.rod((1.15, .35, -.5), (1.3, -.1, -1.25), .36, .26, True), .1)
    turn = np.arctan2(c.p[..., 0], -c.p[..., 1])
    c.d = (c.d + .025 * np.sin(c.p[..., 0] * 17 + c.p[..., 2] * 3)).astype(np.float32)
    points, faces, _ = c.mesh()
    tone = blend(ink('#141826'), ink('#38405e'), noise(points, .3, 5) * 1.5 - .4)
    middle = np.exp(-(points[:, 0] / .05) ** 2) * (points[:, 1] < 0)
    s.put(points, faces, blend(tone, ink('#b08a3a'), middle * .8), 'cloth')
    cloak_collar(s, '#8a1a20', '#e0a840', 1.15, .62, -.15)
    for side in (-1, 1):
        s.fin([(side * .7, .2, .1), (side * 1.2, .4, -.1), (side * 1.4, .6, -.4)], [(side * 1.1, .3, -1.7), (side * 1.4, .4, -1.75), (side * 1.62, .5, -1.6), (side * 1.72, .6, -1.2), (side * 1.7, .7, -.7)], '#4a1018', '#7a1c22', '#a83028', ragged=.12)
        for k in range(3):
            spots, mesh = ball((side * .17, -.3 - k * .06, -.05 - k * .2), .055)
            s.put(spots, mesh, flat(spots, '#d8a03a'), 'gold')
    # Cold light where the head should be.
    spots, mesh = ball((0, .15, .42), .26)
    s.shine(spots, mesh, '#4ae0c0', 1.6, .55)
    s.lamp((0, .0, .75), '#4ae0c0', 14, .15)
    reseed(6)
    for k in range(7):
        a = rand(-.3, .3)
        s.shine(*tapered([(a, .1, .45), (a + rand(-.15, .15), .1, .8), (a * 1.5 + rand(-.2, .2), .1, 1.1 + rand(0, .35))], .1, .01), '#5af0d0', 1.1, .55)
    pumpkin(s, (.08, -.95, -.82), .68)
    # Gloves hold the pumpkin.
    for side in (-1, 1):
        c = Clay((-.3, -1.9, -1.6), (1.5, -.3, -.3), .02)
        c.add(c.rod((1.15, -.45, -1.05), (.8, -.95, -.95), .24, .24))
        for k in range(4):
            z = -.68 - k * .17
            c.add(c.rod((.84, -1.05, z), (.68, -1.45, z + .02), .1, .09), .05).add(c.rod((.68, -1.45, z + .02), (.42, -1.6, z + .03), .09, .075), .04)
        points, faces, _ = c.mesh()
        tone = blend(ink('#5a3216'), ink('#b0703a'), noise(points, .2, 3) * 1.4 - .2)
        points = points * (side, 1, 1) + (.08, 0, 0)
        s.put(points, faces if side > 0 else faces[:, ::-1], tone, 'shell')
    s.picture(TRY / 'rider.png', 3.6)


def tapered(path, thick, thin):
    line = curve(path, 16)
    points = [spot + np.array((math.cos(TAU * k / 8), math.sin(TAU * k / 8), 0)) * (thick + (thin - thick) * i / 15) for i, spot in enumerate(line) for k in range(8)]
    faces = [(i * 8 + k, i * 8 + (k + 1) % 8, i * 8 + 8 + (k + 1) % 8, i * 8 + 8 + k) for i in range(15) for k in range(8)]
    return points, faces


def phantom():
    s = Scene(.28, .03, .95)
    # A smooth porcelain mask with gold lines.
    c = Clay((-1.2, -1.45, -1.5), (1.2, .4, 1.2), .018)
    c.add(c.egg((0, .05, .15), (.8, .95, .92))).add(c.egg((0, -.12, -.45), (.58, .72, .72)), .25)
    c.add(c.egg((0, -.7, -.98), (.18, .15, .14)), .16)
    c.add(c.egg((.42, -.6, -.2), (.22, .2, .18), True), .2).add(c.rod((.08, -.86, .38), (.55, -.68, .44), .07, .05, True), .12)
    c.add(c.rod((0, -.84, .2), (0, -1.16, -.28), .06, .1), .09)
    c.add(c.rod((0, -.88, -.6), (.2, -.8, -.58), .055, .025, True), .05).add(c.rod((0, -.86, -.72), (.14, -.8, -.7), .055, .025, True), .05)
    c.cut(c.egg((.32, -.95, .1), (.2, .32, .085), True), .02)
    c.d = np.maximum(c.d, c.p[..., 1] + .12).astype(np.float32)
    points, faces, _ = c.mesh()
    x, y, z = np.abs(points[:, 0]), points[:, 1], points[:, 2]
    tone = blend(ink('#b9b0b8'), ink('#f6efe4'), .7 + (noise(points, .6, 3) - .5))
    tone = blend(tone, ink('#0a0610'), (near(points, (.32, -.62, .1), .2) - .45) * 5)
    ring = np.hypot((x - .32) / 1.7, (z - .1) / 1)
    gold = np.maximum(np.exp(-((ring - .155) / .018) ** 2), np.exp(-((z - .55 - .22 * np.cos(x * 5)) / .025) ** 2) * (x < .62))
    gold = np.maximum(gold, np.exp(-((x - .5 - .1 * np.sin(z * 9)) / .02) ** 2) * (z < -.15) * (z > -.8))
    tone = blend(tone, ink('#c08a24'), gold * (y < -.2) * 1.3)
    tone = blend(tone, ink('#8a1428'), (np.exp(-((x / .17) ** 2 + ((z + .65) / .1) ** 2)) - .35) * 4 * (y < -.75))
    s.put(points, faces, tone, 'eye')
    for side in (-1, 1):
        spots, mesh = ball((side * .32, -.58, .1), .13)
        s.shine(spots, mesh, '#c050ff', 1.8)
    crack = [on_face(points, x, z, .004) for x, z in ((-.62, .52), (-.5, .42), (-.52, .3), (-.42, .22))]
    s.arm(crack, .012, .006, '#1a1018', '#1a1018', skin='dry')
    # The dark behind it, hair and a wide hat with a feather.
    shade, shade_faces = head()
    s.put(shade * (.94, .9, .94) + (0, .16, 0), shade_faces, flat(shade, '#0c0812'), 'cloth')
    c = Clay((-1.75, -1.7, 0), (1.75, 1.7, 1.75), .026)
    far = np.sqrt(c.p[..., 0] ** 2 + (c.p[..., 1] - .1) ** 2)
    bend = .72 + .16 * (c.p[..., 0] / 1.5) ** 2 - .1 * c.p[..., 1] * -.6
    brim = np.maximum(np.abs(c.p[..., 2] - bend) - .05, far - 1.55)
    crown = np.maximum(np.sqrt((c.p[..., 0] / .8) ** 2 + ((c.p[..., 1] - .1) / .88) ** 2) - 1 + (c.p[..., 2] - .7) * .12, np.maximum(.6 - c.p[..., 2], c.p[..., 2] - 1.42))
    c.d = people.melt(brim, crown, .1).astype(np.float32)
    hat, hat_faces, _ = c.mesh()
    band = (hat[:, 2] > .84) & (hat[:, 2] < 1.02) & (np.hypot(hat[:, 0], hat[:, 1] - .1) < .98)
    tone = flat(hat, '#2a1838') * (.55 + .9 * noise(hat, .3, 4))[:, None]
    tone[band] = ink('#a87a24')
    s.put(hat, hat_faces, tone, 'cloth')
    reseed(3)
    spine = curve([(.75, -.5, .95), (1.15, -.5, 1.3), (1.05, -.4, 1.6), (.4, -.35, 1.62)], 60)
    paths = []
    for i in range(6, 60):
        way = spine[min(i + 1, 59)] - spine[i - 1]
        way /= np.linalg.norm(way)
        side = np.array((-way[2], 0, way[0]))
        for k in range(6):
            flip = 1 if k % 2 else -1
            long = .3 * math.sin(math.pi * min(1, i / 60 + .12)) + .05
            root = spine[i] + (0, rand(-.03, .03), 0)
            paths.append([root, root + (side * flip * .6 + way * .5) * long * .6, root + (side * flip + way * 1.0) * long * rand(.85, 1.1)])
    strands(s, paths, '#a81828', .022, '#ff6a58', smooth=6)
    coat(s, '#1c1228', '#3c2658')
    cloak_collar(s, '#6a1036', '#d8a03a', 1.1)
    spots, mesh = ball((0, -.85, -1.62), .13)
    s.put(spots, mesh, flat(spots, '#b01830'), 'eye')
    s.lamp((-1, -1.8, -1.1), '#b04aff', 9, .3)
    s.picture(TRY / 'phantom.png', 3.95)


def mirror():
    s = Scene(-.2, .02, .97)
    c = Clay((-1.5, -.6, -1.75), (1.5, .5, 1.75), .02)
    x, y, z = c.p[..., 0], c.p[..., 1], c.p[..., 2]
    oval = np.sqrt((x / .82) ** 2 + ((z + .05) / 1.12) ** 2)
    tube = np.hypot((oval - 1.12) * .88, y) - .17
    tube += .03 * np.sin(np.arctan2(x, z) * 22) * (oval > 1.1)
    c.d = np.minimum(tube, np.hypot((oval - 1.0) * .88, y + .12) - .05).astype(np.float32)
    # Curls on the frame, claws below and a crest on top.
    for a in np.linspace(.45, 2.7, 7):
        heart = np.array((math.sin(a) * 1.08, -.05, -.05 + math.cos(a) * 1.4))
        out = np.array((math.sin(a), 0, math.cos(a)))
        c.add(c.egg(heart, (.13, .13, .13), True), .05)
        c.add(c.rod(heart, heart + out * .24 + (0, 0, .1), .09, .03, True), .05)
    c.add(c.egg((0, -.08, 1.4), (.3, .2, .24)), .08).add(c.rod((.18, -.05, 1.42), (.62, -.05, 1.68), .12, .03, True), .06)
    c.cut(c.egg((.11, -.28, 1.44), (.065, .09, .05), True), .02).cut(c.egg((0, -.28, 1.29), (.1, .08, .025)), .02)
    points, faces, _ = c.mesh()
    tone = blend(ink('#5a3410'), ink('#f0c050'), noise(points, .12, 4) * 1.3 - .15)
    tone = blend(tone, ink('#1f4a40'), (noise(points, .35, 9) - .6) * 4)
    s.put(points, faces, tone, 'gold')
    for side in (-1, 1):
        spots, mesh = ball((side * .11, -.24, 1.44), .035)
        s.shine(spots, mesh, '#ff4a3a', 3)
    # The glass, with a face that looks back.
    turns = np.linspace(0, TAU, 49)[:-1]
    rings = np.linspace(0, 1.06, 40)
    glass = np.array([(math.sin(a) * r * .82, 0, math.cos(a) * r * 1.12 - .05) for r in rings for a in turns])
    mesh = [(i * 48 + k, i * 48 + (k + 1) % 48, i * 48 + 48 + (k + 1) % 48, i * 48 + 48 + k) for i in range(39) for k in range(48)]
    shade = blend(ink('#16305e'), ink('#050a1c'), np.repeat(rings, 48) ** 2)
    s.put(glass, mesh, shade + ink('#2a5a9a') * np.clip(noise(glass, .4, 5) - .5, 0, 1)[:, None], 'eye')
    c = Clay((-1, -1.4, -1.6), (1, .3, 1.3), .024)
    c.add(c.egg((0, 0, .2), (.72, .5, .85))).add(c.egg((0, -.05, -.5), (.46, .42, .6)), .25)
    c.add(c.rod((0, -.45, .25), (0, -.62, -.18), .07, .1), .12).add(c.rod((.1, -.48, .38), (.5, -.36, .55), .1, .07, True), .1)
    c.cut(c.egg((.27, -.55, .2), (.19, .24, .13), True), .06)
    mouth = np.hypot(c.p[..., 0] / .34, (c.p[..., 2] + .5 - .35 * c.p[..., 0] ** 2 * 3) / .1) - 1
    c.cut(np.maximum(mouth * .1, c.p[..., 1] + .2), .03)
    spots, face, _ = c.mesh()
    tone = blend(ink('#2a6ac0'), ink('#b8f0ff'), (-spots[:, 1] - .05) * 2.0)
    tone = blend(tone, ink('#060c24'), np.maximum((near(spots, (.27, -.36, .2), .2) - .4) * 4, (np.exp(-((spots[:, 0] / .36) ** 2 + ((spots[:, 2] + .47) / .1) ** 2)) - .35) * 3 * (spots[:, 1] < -.1)))
    s.put(spots * (.78, .45, .8) + (0, .02, -.02), face, tone, 'wet')
    s.shine(spots * (.79, .46, .81) + (0, .015, -.02), face, '#4ac0ff', .5, .85, edge=True)
    for side in (-1, 1):
        dots, dot_faces = ball((side * .21, -.17, .14), .055)
        s.shine(dots, dot_faces, '#e8ffff', 4)
    reseed(2)
    for a, b in (((.62, -.28, .62), (.2, -.3, .72)), ((.62, -.28, .62), (.42, -.3, .15)), ((.62, -.28, .62), (.72, -.2, .25)), ((.62, -.28, .62), (.35, -.28, .95))):
        bolt(s, a, b, '#dff6ff', .009)
    # Ghost hands grip the frame.
    for side, high in ((-1, -.55), (1, -.2)):
        for k in range(4):
            z = high - k * .15
            s.arm([(side * .5, -.12, z), (side * .74, -.3, z + .06), (side * .98, -.3, z + .03), (side * 1.06, -.12, z - .02)], .065, .045, '#4a90d8', '#c8f0ff', skin='wet')
    s.lamp((0, -1.2, 0), '#4ab0ff', 10, .3)
    s.picture(TRY / 'mirror.png', 3.7)


# ── THE MAP PICTURE ───────────────────────────────────
def manor():
    """A crooked house on a hill, seen across its graveyard. The middle stays calm, because the map is drawn on it."""
    kit.studio()
    scene = kit.bpy.context.scene
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = kit.rgb('#3c4a86')
    for item in scene.collection.objects:
        item.data.energy *= .32 if item.name == 'sun' else 1.3
        if item.name == 'sun':
            item.data.color = kit.rgb('#9fb4ff')[:3]
    m = kit.Model()
    # Rolling ground, higher at the back and at both sides.
    wide, deep = 90, 60
    xs, ys = np.linspace(-150, 150, wide), np.linspace(-30, 190, deep)
    height = lambda x, y: 9 * np.exp(-(((x - 26) / 34) ** 2 + ((y - 95) / 34) ** 2)) + 5 * np.clip((np.abs(x) - 16) / 30, 0, 1) * np.exp(-((y - 5) / 30) ** 2) + .5 * np.sin(x * .31) * np.cos(y * .23)
    ground = np.array([(x, y, height(x, y)) for y in ys for x in xs])
    road = np.exp(-((ground[:, 0] - 13 * np.sin(ground[:, 1] / 26)) / 4.5) ** 2).astype(np.float32)
    kit.bare_ground(ground, wide, road, True)

    def house(x, y, z, w, d, h, roof, windows, turn=0.0):
        at = kit.place(x, y, z, turn)
        m.box('darkstone', (w, d, h), at, .12)
        m.box('darkstone', (w + .8, d + .8, .7), at @ kit.place(0, 0, h - .3), .1)
        m.box('purpleroof', (w + 1.6, d + 1.6, roof), at @ kit.place(0, 0, h + .3), .15, taper=.04)
        for a, b in windows:
            m.box('timber', (1.7, .3, 2.7), at @ kit.place(a, -d / 2 - .02, b), .03)
            m.box('window', (1.15, .3, 2.1), at @ kit.place(a, -d / 2 - .12, b + .3))
            m.box('timber', (.14, .3, 2.1), at @ kit.place(a, -d / 2 - .2, b + .3))
        return at

    top = float(height(26, 95)) - .8
    house(26, 98, top, 26, 12, 13, 9, [(-9, 3), (-4.5, 3), (4.5, 3), (9, 3), (-9, 8.5), (0, 8.5), (9, 8.5)])
    house(13, 95, top - 1, 7.5, 7.5, 21, 13, [(0, 15.5), (0, 9)], .06)
    house(39, 96, top - 1.5, 7, 7, 16, 11, [(0, 11), (0, 5)], -.08)
    house(27, 101, top + 8, 6, 6, 17, 14, [(0, 12)], .04)
    m.box('timber', (3.4, .6, 5.5), kit.place(26, 91.7, top), .05)
    m.box('window', (.5, .7, 1), kit.place(26, 91.6, top + 4.2))
    # Graves, a crypt and an iron fence.
    for k in range(34):
        side = -1 if k % 2 else 1
        y = rand(4, 62)
        x = side * rand(9 + y * .16, 22 + y * .5)
        at = kit.place(x, y, float(height(x, y)) - .3, rand(-.35, .35), rand(-.12, .12), rand(-.16, .16))
        size = rand(.8, 1.25)
        if k % 5 == 0:
            m.box('stone', (.55, .5, 4 * size), at, .05)
            m.box('stone', (2.3 * size, .5, .55), at @ kit.place(0, 0, 2.5 * size), .05)
        else:
            m.box('stone', (2 * size, .55, 2.2 * size), at, .07)
            m.hull('stone', [(math.cos(a) * size, b, 2.1 * size + math.sin(a) * .85 * size) for a in np.linspace(0, math.pi, 9) for b in (-.27, .27)], at)
    for side in (-1, 1):
        for k in range(26):
            x = side * (6.5 + k * 1.35)
            y = 1 + .1 * k
            z = float(height(x, y))
            m.beam('iron', (x, y, z - .3), (x, y, z + 3.6), .16)
            m.crystal('iron', (.22, .8), kit.place(x, y, z + 3.5))
            if k:
                for up in (1, 3):
                    m.beam('iron', (last[0], last[1], last[2] + up), (x, y, z + up), .13)
            last = (x, y, z)
        z = float(height(side * 5.4, 1))
        m.box('stone', (1.9, 1.9, 5), kit.place(side * 5.4, 1, z - .4), .1)
        m.box('stone', (2.5, 2.5, .6), kit.place(side * 5.4, 1, z + 4.5), .08)
        m.box('iron', (.9, .9, 1.2), kit.place(side * 5.4, 1, z + 5.1), .02)
        m.box('window', (.98, .98, .8), kit.place(side * 5.4, 1, z + 5.3))
        kit.lamp(side * 5.4, -1, z + 6.2, '#ff9a3c', 420, .4)
    # Bare trees frame the picture.
    def branch(a, way, long, thick, left):
        way = way / np.linalg.norm(way)
        b = a + way * long + np.array((rand(-.1, .1), 0, rand(-.05, .1))) * long
        m.tube('bark', [a, (a + b) / 2 + np.array((rand(-.09, .09), 0, rand(-.05, .09))) * long, b], [thick, thick * .8, thick * .62], 7, jitter=.12)
        for _ in range((2 if rand() < .55 else 3) if left else 0):
            branch(b, way + np.array((rand(-.95, .95), rand(-.4, .4), rand(-.35, .5))), long * rand(.62, .85), thick * .6, left - 1)

    for x, y, tall, thick, lean in ((-20, -3, 7.5, 1.15, .28), (21, -4, 6.8, 1.05, -.3), (-34, 24, 7, .9, .2), (46, 30, 7, .9, -.2), (-14, 74, 6, .7, .1), (62, 80, 8, .9, -.1)):
        branch(np.array((x, y, float(height(x, y)) - .6)), np.array((lean, 0, 1.0)), tall, thick, 5)
    for x, y in ((-52, 90), (-60, 105), (-44, 118), (-72, 120), (74, 118), (84, 100), (-30, 128), (66, 132), (-85, 95)):
        kit.pine(m, x, y, rand(16, 24), float(height(x, y)) - 1)
    kit.tufts(m, [(x, y, float(height(x, y))) for x, y in ((rand(-32, 32), rand(-8, 26)) for _ in range(260)) if abs(x - 13 * math.sin(y / 26)) > 4.5], 1.1, 'heath')
    m.build(.05)
    for spot, color, power in (((-11, 2, 7), '#5a8cff', 900), ((26, 84, top + 7), '#ffa040', 1500), ((-26, 40, 9), '#6a5cff', 2600)):
        kit.lamp(*spot, color, power, 1)
    for y, tone, thick in ((150, '#4a4a90', .75), (72, '#46509a', .5), (30, '#3c4c8c', .4), (9, '#34447c', .3)):
        kit.mist(y, -2, 13 + y * .14, 200, tone, .42, thick)
    rough = TRY / 'manor-raw.png'
    kit.look(rough, (0, -34, 9), (3, 60, 13.5), 32, (1672, 941), 24)
    kit.night_sky(rough)
    # The map is drawn on top, so the picture has to stay dark.
    cv2.imwrite(str(rough), (cv2.imread(str(rough), cv2.IMREAD_UNCHANGED) * np.array((1, .86, .86, 1))).astype(np.uint8))
    paint(rough, OUT.parent / 'caves' / 'world-7.webp', quality=84)


CREATURES = {zombie: 'zombie', mummy: 'mummy', ghost: 'ghost', young_vampire: 'young_vampire', scarecrow: 'scarecrow', giant: 'stitched_giant',
             werewolf: 'werewolf', rider: 'headless_rider', phantom: 'phantom', mirror: 'haunted_mirror', manor: None}


def main():
    TRY.mkdir(exist_ok=True)
    sea.TRY = TRY
    for creature, foe in CREATURES.items():
        if sys.argv[1:] and creature.__name__ not in sys.argv[1:]:
            continue
        reseed(5)
        creature()
        if not foe:
            continue
        picture = cv2.imread(str(TRY / (creature.__name__ + '.png')), cv2.IMREAD_UNCHANGED).astype(np.float32)
        solid = picture[..., 3:] / 255
        picture = picture[..., :3] * solid + np.array(sea.NIGHT) * (1 - solid)
        cv2.imwrite(str(OUT / (foe + '.webp')), cv2.resize(picture, (SIZE, SIZE), interpolation=cv2.INTER_AREA).round().clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])


if __name__ == '__main__':
    main()
