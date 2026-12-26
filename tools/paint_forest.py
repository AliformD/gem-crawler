"""Paints the enemies of World 4 into styles/foes, one picture each.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_forest.py                 # everything
    python tools/paint_forest.py walking_oak     # only this one
"""
import sys
from pathlib import Path

from forest_parts import *

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
GREENS = ['#2f5a1c', '#4f7a22', '#7d9a2c', '#1f4426']


def oak():
    """Walking Oak: an old trunk with a face."""
    m = stage(rim='#8fd06a')
    p = space(step=.027) + (0, 0, .28)
    q = both(p)
    turn = np.arctan2(p[..., 0], -p[..., 1])
    d = rod(p, (0, .2, -2.4), (0, .15, 1.0), 1.08, .8)
    d = melt(d, rod(q, (.9, .2, -1.3), (1.9, .1, -1.9), .42, .5), .4)
    d = melt(d, rod(q, (.5, .1, .8), (1.3, .15, 1.75), .3, .13), .3)
    d = melt(d, rod(p, (0, -.72, .35), (0, -1.12, -.22), .13, .24), .12)          # nose
    d = melt(d, rod(q, (.06, -.98, .36), (.78, -.66, .82), .17, .13), .08)         # brows
    d = melt(d, egg(q, (.5, -.62, -.25), (.32, .24, .24)), .16)                    # cheeks
    d = carve(d, egg(q, (.4, -.98, .2), (.27, .34, .17)), .06)                     # eye hollows
    d = carve(d, rod(q, (0, -1.0, -.66), (.52, -.85, -.8), .13, .07), .05)         # mouth
    d = melt(d, rod(q, (0, -1.0, -.98), (.45, -.85, -.95), .13, .08), .1)
    ridges = np.abs(np.sin(turn * 11 + noise(p, .8, 3) * 3.4 + p[..., 2] * .5))
    cracks = np.abs(noise(p * (1.5, 1.5, .5), 2.6, 3))
    face = np.exp(-((p[..., 0] / .8) ** 4 + ((p[..., 2] + .15) / .95) ** 4)) * (p[..., 1] < 0)
    d = d + (ridges ** .5 - .7) * -.13 * (1 - face * .7) + np.clip(.12 - cracks, 0, 1) * .42
    body = Shape(d, p)
    body.mottle('#1c110b', '#4a2f1c', '#8a6238', 1.6, .55)
    moss = noise(body.points, 1.3, 4, 5) + body.normals[:, 2] * .9 - .45
    body.dye('#33480f', moss * 2.2).dye('#76862a', (moss - .45) * 2)
    body.dye('#070303', body.near((.4, -.8, .2), .26) * 1.3 + body.near((0, -.75, -.7), .3) + body.near((.3, -.75, -.74), .25))
    body.put(m['bark'])
    for side in (-1, 1):
        glow_ball((side * .39, -.8, .18), (.1, .08, .065), '#ff9a1e', 3)
    points, normals = body.pick(900, (body.points[:, 2] > .8) * (body.normals[:, 2] > -.3) + (moss > .5) * .3 * (np.abs(body.points[:, 0]) > .85))
    leaves(points, normals + (0, -.4, .2), GREENS + ['#8a4f1a'], .23, m['leaf'])
    for _ in range(40):
        x = rand(-.45, .45)
        rope([(x, -1.05, -1.0 + abs(x) * .1), (x * 1.2 + rand(-.08, .08), -1.13, -1.35), (x * 1.3 + rand(-.15, .15), -1.05, -1.8 - rand(0, .3))], .05, ('#1d120a', '#6b4d2c'), m['bark'])
    return shoot([((-.39, -.85, .18), .24, '#ffa52e', .6), ((.39, -.85, .18), .24, '#ffa52e', .6)], middle=(0, -.28), turn=.2)


def cloak(m, dark, middle, light, p, neck=.62, folds=9):
    """Shoulders under heavy cloth."""
    q = both(p)
    d = melt(rod(q, (0, .35, -1.75), (1.5, .35, -2.25), .62, .6), rod(p, (0, .3, -1.3), (0, .3, -2.6), neck, 1.0), .3)
    d = d + np.sin(np.arctan2(p[..., 0], -p[..., 1] + .4) * folds + noise(p, .8, 2) * 2) * .05
    d = carve(d, rod(p, (0, -.2, -.6), (0, -.5, -1.6), .5, .1), .08)
    return Shape(d, p).mottle(dark, middle, light, 1.8, .5)


def hood(m, p, tones, open_=.8, peak=.35):
    d = np.abs(egg(p, (0, .2, .25), (1.04, 1.12, 1.35))) - .06
    d = melt(d, rod(p, (0, .4, 1.4), (0, .9, 1.4 + peak), .25, .05), .3)
    gap = egg(p, (0, -1.0, -.12), (open_, 1.15, 1.18))
    d = carve(d, gap, .06)
    rim = np.sqrt(np.maximum(np.abs(gap), 0) ** 2 + np.abs(np.abs(egg(p, (0, .2, .25), (1.04, 1.12, 1.35)))) ** 2) - .085
    d = melt(d, rim, .05)
    d = np.maximum(d, -1.35 - p[..., 2])
    d = d + noise(p * (1, 1, .5), 1.7, 3) * .035
    return Shape(d, p).mottle(*tones, 1.8, .5)


def eyes(m, spot, iris, r=.155, slit=False, white='#d8cfae'):
    for side in (-1, 1):
        eyeball((side * spot[0], spot[1], spot[2]), r, iris, m['wet'], slit, white, (side * -.04, -1, -.02))


def long_hair(tone, m, count=260, wide=.8, fall=1.7, part=0.0, back=False):
    paths = []
    for _ in range(count):
        side = rand(-1, 1)
        way = math.copysign(1, side - part)
        far = abs(side)
        deep = rand(-.62, .5) if not back else rand(.1, .8)
        crown = (part * .3 + side * .1, -.45 + rand(0, .7), 1.28 + rand(0, .06))
        edge = wide + .12 + rand(0, .16)
        paths.append([crown, (way * edge * .62, deep * .8 - .1, 1.05 + rand(-.1, .1)), (way * edge, deep, .35), (way * (edge + .06), deep, -.4),
                      (way * (edge + rand(-.12, .2)), deep - .1, -1.1), (way * (edge + rand(-.2, .25)), deep - .15, -fall - rand(0, .5))])
    strands(paths, tone, .06, m['hair'])


def archer():
    """Elven Archer: a hooded marksman with a drawn bow."""
    m = stage(rim='#7fc4ff')
    p = space()
    skin = Shape(pointed_ears(p, visage(p, .66, .27), .64, .8, .42), p).mottle('#6e4632', '#b98262', '#e2b592', .9, .25)
    face_paint(skin, brow='#3a2412').put(m['skin'])
    eyes(m, (.27, -.66, .04), '#4fae4a')
    hair_cap(p, ('#4a3010', '#a37a34', '#e0bd70'), .66, .5).put(m['hair'])
    long_hair('#b98f45', m, 260, .6, 1.3)
    hood(m, p, ('#0e1c10', '#234523', '#4d7436'), .78, .2).put(m['cloth'])
    cloak(m, '#0c170e', '#1f3d20', '#4a6e34', p).put(m['cloth'])
    rope([(-1.25, -.9, 1.95), (-1.62, -1.0, 1.2), (-1.42, -1.05, .2), (-1.32, -1.05, -.3), (-1.62, -1.0, -1.2), (-1.3, -.9, -2.0)], [.03, .07, .085, .085, .07, .03], ('#2d170a', '#a3733a'), m['bark'])
    rope([(-1.25, -.9, 1.95), (-.62, -1.25, -.15), (-1.3, -.9, -2.0)], [.012] * 3, ('#cfc6a4', '#fff7da'), m['skin'])
    rope([(-.5, -1.27, -.16), (-1.2, -1.2, -.02), (-1.95, -1.1, .13)], [.025] * 3, ('#5c3d20', '#c79d62'), m['skin'])
    points, normals = [(x, -.55, -1.42 + abs(x) * -.28) for x in np.linspace(-1.1, 1.1, 16)], [(x * .4, -.6, -1) for x in np.linspace(-1, 1, 16)]
    leaves(points, normals, ['#5d8a2a', '#86a83a', '#3b6424'], .42, m['leaf'])
    return shoot(middle=(-.15, -.05), turn=.22)


def druid():
    """Grove Druid: an old elf under an antlered hide."""
    m = stage(rim='#8ef07a')
    p = space()
    skin = Shape(pointed_ears(p, visage(p, .72, .34, stern=.14, nose=.1), .72, .95, .3), p).mottle('#4a3324', '#8f6547', '#c39a72', 1.0, .4)
    lines = np.sin(skin.points[:, 2] * 34 + noise(skin.points, 2) * 3)
    skin.dye('#3d281c', np.clip(lines - .4, 0, 1) * (skin.points[:, 2] > .33) * .8 + skin.near((.52, -.5, -.05), .2) * np.clip(lines, 0, 1) * .6)
    x, z = np.abs(skin.points[:, 0]), skin.points[:, 2]
    face_paint(skin, brow='#d8d2bd')
    skin.dye('#79d644', (np.exp(-((x - .5 - (z + .3) * .2) / .035) ** 2) + np.exp(-((x - .4 - (z + .3) * .2) / .025) ** 2)) * (z < -.12) * (z > -.5) * (skin.points[:, 1] < -.2) * .85)
    skin.put(m['skin'])
    for side in (-1, 1):
        glow_ball((side * .27, -.7, .04), (.11, .12, .055), '#9dff5c', 2.5)
    from paint_faces import beard_paths
    beard = [[(a * .82, b * .9 + .06, c * 1.0 + .03 - max(0, -.75 - c) * .7) for a, b, c in path] for path in beard_paths()]
    strands(beard, '#b9b39c', .05, m['hair'])
    long_hair('#a59e86', m, 160, .72, 1.6)
    q = both(p)
    d = np.abs(egg(p, (0, .25, .5), (.98, 1.08, 1.06))) - .09
    d = np.maximum(d, -(p[..., 2] - .42 + np.clip(p[..., 1] + .2, 0, 2) * 1.2))
    d = melt(d, egg(q, (.68, .1, 1.35), (.2, .12, .24)), .08)
    hide = Shape(d + noise(p, 3, 2) * .03, p).mottle('#1d120b', '#4b2f1b', '#80572f', 1.4, .4)
    hide.put(m['cloth'])
    fur(hide, 2600, (hide.normals[:, 1] < .3) * 1.0, '#5a3a20', .28, .035, (0, -.35, -1), .5, m['hair'])
    for side in (-1, 1):
        rope([(side * .45, .1, 1.35), (side * .85, .05, 1.75), (side * 1.3, 0, 1.75), (side * 1.7, -.1, 2.15)], .11, ('#4a3a26', '#cdb78a'), m['bark'])
        rope([(side * .85, .05, 1.72), (side * .82, -.1, 2.15)], .075, ('#4a3a26', '#cdb78a'), m['bark'])
        rope([(side * 1.25, 0, 1.75), (side * 1.62, -.2, 1.5)], .065, ('#4a3a26', '#cdb78a'), m['bark'])
    mantle = cloak(m, '#101a0c', '#2b3f1a', '#5c6d2c', p, .7)
    mantle.put(m['cloth'])
    points, normals = mantle.pick(420, (mantle.normals[:, 1] < .1) * (np.abs(mantle.points[:, 0]) > .55))
    leaves(points, normals * .5 + (0, -.2, -1), GREENS + ['#a35c1e', '#c48a2a'], .34, m['leaf'])
    return shoot([((-.27, -.75, .04), .16, '#9dff5c', .55), ((.27, -.75, .04), .16, '#9dff5c', .55)], middle=(0, .12), turn=.25)


def star(m, x, y, z, r, tone='#ffd76a', power=2.5):
    mat_points, faces = [], []
    for k in range(8):
        far = r if k % 2 == 0 else r * .28
        mat_points.append((x + math.sin(TAU * k / 8) * far, y, z + math.cos(TAU * k / 8) * far))
    mat_points += [(x, y - r * .22, z), (x, y + r * .22, z)]
    for k in range(8):
        faces += [(k, (k + 1) % 8, 8), ((k + 1) % 8, k, 9)]
    mat = bpy.data.materials.new('star')
    mat.use_nodes = True
    skin = mat.node_tree.nodes['Principled BSDF']
    skin.inputs['Base Color'].default_value = skin.inputs['Emission Color'].default_value = rgb(tone)
    skin.inputs['Emission Strength'].default_value, skin.inputs['Metallic'].default_value = power * .3, .3
    put(toned('star', mat_points, faces, np.ones((10, 3)), mat, smooth=False))


def weaver():
    """Star Weaver: a silver-haired elf mage with stars between the hands."""
    m = stage(key='#e8dcff', rim='#5aa0ff')
    p = space()
    skin = Shape(pointed_ears(p, visage(p, .66, .26, stern=.1), .64, 1.0, .5), p).mottle('#6a5a86', '#b3a2c9', '#ded2ea', .9, .25)
    face_paint(skin, lips='#7a3a78', blush='#a878b4', lid='#241645', brow='#8f8aa8').put(m['skin'])
    for side in (-1, 1):
        glow_ball((side * .27, -.7, .04), (.11, .12, .06), '#8fd4ff', 2.2)
    hair_cap(p, ('#3d4568', '#98a4c6', '#e6edff'), .66, .56).put(m['hair'])
    long_hair('#a9b4cf', m, 520, .68, 1.8)
    robe = cloak(m, '#0a0f30', '#1c2a6b', '#4659b0', p, .66)
    robe.put(m['cloth'])
    q = both(p)
    collar = np.maximum(np.abs(np.sqrt((p[..., 0] / 1.15) ** 2 + (p[..., 1] - .4) ** 2) - .85 - (p[..., 2] + 1.6) * .3) - .045, np.maximum(p[..., 2] + .55 - np.clip(q[..., 0], 0, 1.2) * .35 + np.clip(-p[..., 1] + .2, 0, 1.4) * .95, -1.75 - p[..., 2]))
    rim = Shape(collar, p).mottle('#0c1238', '#24357f', '#5a70c8', 1.8, .5)
    top = rim.points[:, 2] + .55 - np.clip(np.abs(rim.points[:, 0]), 0, 1.2) * .35 + np.clip(-rim.points[:, 1] + .2, 0, 1.4) * .95
    rim.dye('#e0b04a', (top + .1) * 30).put(m['cloth'])
    rope([(-.74, -.15, .62), (-.45, -.72, .56), (0, -.92, .46), (.45, -.72, .56), (.74, -.15, .62)], [.035] * 5, ('#7a5316', '#f3cf6e'), m['metal'])
    star(m, 0, -1.0, .62, .27)
    glows = [((-.27, -.75, .04), .15, '#6fbcff', .55), ((.27, -.75, .04), .15, '#6fbcff', .55), ((0, -1.0, .62), .26, '#ffd76a', .35)]
    for x, z, r in ((-1.45, .9, .2), (1.5, .55, .24), (-1.55, -.25, .13), (1.3, 1.45, .14), (-1.05, 1.6, .11), (0, -1.45, .22)):
        star(m, x, -1.1, z, r)
        glows.append(((x, -1.1, z), r * 1.3, '#ffd76a', .55))
    return shoot(glows, middle=(.15, -.05), turn=.22)


def flower(m, spot, way, r, tones, center='#ffd45a', petals=6):
    way = np.asarray(way, float) / np.linalg.norm(way)
    side = np.cross(way, (.1, .2, 1))
    side /= np.linalg.norm(side)
    up = np.cross(way, side)
    verts, faces, colors = [], [], []
    for ring, (far, lift) in enumerate(((1, .35), (.66, .6))):
        for k in range(petals):
            angle = TAU * (k + ring * .5) / petals
            out = side * math.cos(angle) + up * math.sin(angle)
            across = np.cross(way, out)
            base = len(verts)
            tone = color(tones[ring % len(tones)]) * rand(.8, 1.2)
            for t, w in ((.05, .06), (.35, .3), (.7, .36), (.95, .2), (1.02, .02)):
                mid = np.asarray(spot) + out * r * far * t + way * r * lift * t * t
                verts += [mid - across * r * far * w + way * r * .06, mid, mid + across * r * far * w + way * r * .06]
                colors += [tone * (.55 + .6 * t)] * 3
            for i in range(4):
                faces += [(base + i * 3, base + i * 3 + 1, base + i * 3 + 4, base + i * 3 + 3), (base + i * 3 + 1, base + i * 3 + 2, base + i * 3 + 5, base + i * 3 + 4)]
    put(toned('flower', verts, faces, colors, m['leaf']))
    glow_ball(np.asarray(spot) + way * r * .18, r * .17, center, .5)


def dryad():
    """Dryad: leaf hair, green skin and spring blossoms."""
    m = stage(rim='#ff9ad0')
    p = space()
    skin = Shape(pointed_ears(p, visage(p, .66, .26, stern=.02, lips=.055), .65, .75, .35), p).mottle('#28441f', '#5f8a43', '#a9c777', .9, .3)
    bark = np.clip(np.abs(skin.points[:, 0]) * 1.3 - .62 + noise(skin.points, 2.4) * .5, 0, 1) * (skin.points[:, 1] < .2)
    skin.dye('#3c2817', bark * .7 + (skin.points[:, 2] < -1.25) * np.clip(noise(skin.points * (1, 1, .3), 4) + .3, 0, 1))
    face_paint(skin, lips='#7c3a3c', blush='#8a8a3a', lid='#1b2a18', brow='#243214').put(m['skin'])
    eyes(m, (.27, -.66, .04), '#e8a52c')
    hair_cap(p, ('#101a0a', '#2c4a18', '#5d7a2c'), .66, .56).put(m['hair'])
    paths = []
    for _ in range(54):
        side = rand(-1, 1)
        way = math.copysign(1, side)
        paths.append([(side * .3, -.3 + rand(0, .5), 1.15), (way * rand(.6, .85), -.35, 1.0), (way * rand(.85, 1.05), -.3, .2), (way * rand(.9, 1.3), -.35, -.7), (way * rand(.8, 1.6), -.4, -1.7 - rand(0, .5))])
    for path in paths:
        line = rope(path, [.05, .06, .05, .04, .02], ('#1f2f12', '#5d7a2c'), m['bark'], sides=6)
        spots = line[kit.rng.integers(3, len(line), 13)]
        leaves(spots, np.stack([spots[:, 0] * .8, -.6 + 0 * spots[:, 0], -.7 + 0 * spots[:, 0]], -1), GREENS + ['#96b440'], .27, m['leaf'])
    points = [(math.sin(t) * .82, -.3 - math.cos(t) * .42, 1.0 + math.cos(t) * .1) for t in np.linspace(-1.6, 1.6, 34)]
    leaves(points, [(x * .6, -.5, 1) for x, _, _ in points], GREENS + ['#96b440'], .36, m['leaf'])
    for x, y, z, r in ((-.62, -.78, .92, .3), (-.2, -.95, 1.05, .22), (.72, -.72, .82, .25), (-1.05, -.75, .2, .22), (1.15, -.75, -.55, .28), (-1.2, -.8, -1.0, .26), (.95, -.75, .3, .16)):
        flower(m, (x, y, z), (x * .4, -1, .25), r, ('#d8458a', '#ff9cc8'))
    chest = Shape(melt(rod(both(p), (0, .3, -1.75), (1.05, .35, -1.95), .4, .3), rod(p, (0, .25, -1.8), (0, .3, -2.6), .7, .8), .2), p).mottle('#28441f', '#5f8a43', '#a9c777', 1.2, .3)
    chest.put(m['skin'])
    points, normals = chest.pick(260, (chest.points[:, 2] < -1.72 + np.abs(chest.points[:, 0]) * .1) * (chest.normals[:, 1] < 0))
    leaves(points, normals * .4 + (0, -.2, -1), GREENS, .36, m['leaf'])
    return shoot(middle=(.05, -.05), turn=.22, zoom=1.05)


def sprite():
    """Briar Sprite: a grinning imp made of thorns."""
    m = stage(rim='#ff8f6a')
    p = space()
    q = both(p)
    d = melt(egg(p, (0, .1, .3), (1.02, .9, .86)), egg(p, (0, -.2, -.42), (.7, .66, .56)), .25)
    d = melt(d, rod(p, (0, -.55, -.8), (0, -.72, -1.08), .2, .06), .15)
    d = melt(d, rod(q, (.08, -.8, .4), (.72, -.6, .78), .12, .06), .1)
    d = carve(d, egg(q, (.42, -.86, .14), (.33, .3, .27)), .08)
    d = melt(d, rod(p, (0, -.75, .1), (0, -1.16, -.14), .07, .05), .1)
    mouth = np.maximum(np.abs(p[..., 2] + .52 - p[..., 0] ** 2 * .55) - .085 * np.clip(1 - (p[..., 0] / .56) ** 2, .05, 1), np.maximum(np.abs(p[..., 0]) - .56, p[..., 1] + .3))
    d = carve(d, mouth, .03)
    ear = np.maximum(rod(q, (.9, .1, .3), (1.85, .3, .95), .24, .02), np.abs(q[..., 1] - .1 - (q[..., 0] - .9) * .2) - .07)
    d = melt(d, carve(ear, rod(q, (1.0, -.05, .34), (1.6, .1, .78), .14, .01), .04), .07)
    d = melt(d, rod(p, (0, .15, -.6), (0, .2, -2.6), .3, .36), .15)
    d = d + noise(p, 3, 3) * .02
    skin = Shape(d, p).mottle('#241c0c', '#6a6a24', '#b3ad4c', 1.3, .5)
    skin.dye('#8a3a22', skin.near((1.4, .1, .65), .4) * .8 + skin.near((0, -1.1, -.12), .16) * .7 + skin.near((.6, -.6, -.25), .2) * .5)
    skin.dye('#160606', skin.near((0, -.62, -.52), .2) + skin.near((.3, -.55, -.47), .17) + skin.near((.42, -.72, .14), .24) * .8)
    skin.put(m['skin'])
    eyes(m, (.4, -.6, .14), '#ff7a1e', .27, True, '#e8d36a')
    verts, faces, colors = [], [], []
    for x in np.linspace(-.46, .46, 9):
        spike(verts, faces, colors, np.array((x, -.72 + x * x * .5, -.43 + x * x * .55)), (0, -.15, -1), .15, .05, color('#a89a68'), color('#fff3c4'))
        spike(verts, faces, colors, np.array((x + .05, -.7 + x * x * .5, -.62 + x * x * .55)), (0, -.15, 1), .12, .045, color('#a89a68'), color('#fff3c4'))
    put(toned('teeth', verts, faces, colors, m['skin']))
    for k in range(9):
        a, b = -1.9 + k * .42, rand(.75, 1.0)
        rope([(math.sin(a) * .95, .1, .75), (math.sin(a) * .7, -.45, 1.12 + rand(-.1, .15)), (math.sin(a + .9) * .7, -.4, 1.25 + rand(0, .2)), (math.sin(a + 1.2) * 1.0, .0, .95), (math.sin(a + .7) * 1.35, -.2, 1.3 + rand(0, .5))], .085, ('#24130b', '#7a4a2a'), m['bark'], 14)
    for side in (-1, 1):
        for _ in range(4):
            rope([(side * .1, .1, -1.3), (side * rand(.5, .8), -.35, -1.35 - rand(0, .2)), (side * rand(1.0, 1.3), -.3, -1.7), (side * rand(1.2, 1.7), -.1, -2.4)], .15, ('#1c2410', '#5f7030'), m['bark'], 16)
    spots = [(rand(-1.3, 1.3), -.45, -1.5 - rand(0, .5)) for _ in range(46)] + [(math.sin(a) * .9, -.4, 1.1) for a in np.linspace(-1.5, 1.5, 18)]
    leaves(spots, [(x * .5, -.6, .2) for x, _, _ in spots], ['#3f6a22', '#6f8f2e', '#8f3a24'], .3, m['leaf'])
    flower(m, (-.55, -.72, 1.15), (-.3, -1, .3), .34, ('#b31b2c', '#e8465a'), '#ffb04a', 7)
    flower(m, (.95, -.6, -1.45), (.3, -1, .3), .26, ('#b31b2c', '#e8465a'), '#ffb04a', 7)
    return shoot(middle=(.05, -.05), turn=.2)


def puffcap():
    """Puffcap: a sulky mushroom full of spores."""
    m = stage(rim='#c58aff')
    p = space()
    q = both(p)
    d = melt(egg(p, (0, .1, -.75), (.92, .82, 1.1)), egg(p, (0, 0, -1.7), (1.25, .9, .8)), .3)
    d = melt(d, rod(q, (.1, -.76, -.2), (.6, -.6, .02), .12, .08), .1)
    d = carve(d, egg(q, (.36, -.86, -.36), (.25, .24, .18)), .06)
    d = melt(d, egg(p, (0, -.8, -.62), (.2, .2, .15)), .1)
    d = melt(d, egg(q, (.56, -.55, -.82), (.26, .22, .2)), .1)
    mouth = np.maximum(np.abs(p[..., 2] + 1.05 + p[..., 0] ** 2 * .8) - .06, np.maximum(np.abs(p[..., 0]) - .4, p[..., 1] + .25))
    d = melt(carve(d, mouth, .05), rod(q, (0, -.8, -1.2), (.3, -.66, -1.27), .07, .04), .07)
    stem = Shape(d + noise(p * (1, 1, .35), 4, 3) * .022, p).mottle('#4d3a2a', '#a48b66', '#e2cfa2', 1.3, .3)
    stem.dye('#2a1420', stem.near((.36, -.66, -.36), .23) + stem.near((0, -.6, -1.1), .2) + stem.near((.22, -.55, -1.1), .16)).dye('#b0584a', stem.near((.56, -.72, -.82), .2) * .55 + stem.near((0, -.98, -.62), .13) * .5)
    stem.put(m['skin'])
    eyes(m, (.35, -.62, -.34), '#c23bd0', .17, False, '#e6dcc0')
    dome = egg(p, (0, .05, .12), (1.75, 1.42, 1.5))
    d = np.maximum(dome, .1 - p[..., 2] - .1 * np.hypot(p[..., 0], p[..., 1]) + noise(p, 1.6, 2) * .07)
    d = carve(d, egg(p, (0, .05, -.05), (1.5, 1.2, .5)), .08)
    cap = Shape(d + noise(p, 1.2, 3) * .035, p).mottle('#4a0d18', '#a3202a', '#e0553a', 1.0, .4)
    cap.dye('#5c1430', (.35 - cap.points[:, 2]) * 2)
    gills = np.abs(np.sin(np.arctan2(cap.points[:, 0], cap.points[:, 1]) * 40))
    cap.dye('#c79a80', (cap.normals[:, 2] < -.3) * (.35 + gills * .5))
    points, normals = cap.pick(400, (cap.normals[:, 1] < .2) * (cap.points[:, 2] > .3))
    spots = []
    for a, n in zip(points, normals):
        r = rand(.09, .25)
        if all(np.linalg.norm(a - b) > r + s + .1 for b, s in spots) and len(spots) < 24:
            spots.append((a, r))
    for a, r in spots:
        cap.dye('#5c0d1a', np.clip((r * 1.25 - np.linalg.norm(cap.points - a, axis=1)) * 25, 0, 1) * .8)
    cap.put(m['wet'])
    for a, r in spots:
        glow = Shape(egg(space((-1.3,) * 3, (1.31,) * 3, .13), (0, 0, 0), (1, 1, 1)), space((-1.3,) * 3, (1.31,) * 3, .13))
        glow.points = glow.points * r * (1 + noise(glow.points, 2, 2)[:, None] * .12) * (1, .55, 1) + a
        glow.mottle('#b39a78', '#e8d8b0', '#fff4d8', 2, .2).put(m['skin'])
    glows = []
    for _ in range(30):
        x, z, r = rand(-1.85, 1.85), rand(-1.7, 1.6), rand(.018, .045)
        glow_ball((x, -1.35, z), r, '#d79bff', 3)
        glows.append(((x, -1.35, z), r * 2.6, '#b95cff', .6))
    for side in (-1, 1):
        small = space((-.6, -.5, -.7), (.6, .5, .5), .035)
        d = np.minimum(rod(small, (0, 0, -.7), (0, 0, .05), .11, .08), np.maximum(egg(small, (0, 0, 0), (.42, .4, .34)), -small[..., 2]))
        baby = Shape(d, small).mottle('#4a0d18', '#a3202a', '#e0553a', 1.4, .4)
        baby.dye('#d8c49a', (.02 - baby.points[:, 2]) * 30)
        baby.points = baby.points * (.95 if side < 0 else .72) + (side * 1.35, -.6, -1.35 if side < 0 else -1.6)
        baby.put(m['skin'])
    return shoot(glows, middle=(.05, -.28), turn=.2)


def wisp():
    """Marsh Wisp: a ghost light with a face, caught between bare twigs."""
    m = stage(key='#bfe8ff', rim='#4fe0ff', power=1.6)
    p = space((-2.1, -1.2, -2.3), (2.1, 1.2, 2.2))
    bend = p.copy()
    bend[..., 0] = p[..., 0] + np.sin(p[..., 2] * 2.4 + .4) * np.clip(p[..., 2] + .3, 0, 3) * .2
    d = egg(p, (0, 0, -.4), (.98, .8, .95))
    for x, tall, r in ((0, 1.95, .55), (-.55, 1.15, .34), (.58, 1.35, .32), (-.85, .4, .25), (.9, .55, .24)):
        d = melt(d, rod(bend, (x * .9, 0, .0), (x * 1.25, 0, tall), r, .015), .22)
    q = both(p)
    d = carve(d, egg(q, (.38, -.75, -.28), (.24, .4, .2)) + np.clip(p[..., 2] + .28 - (q[..., 0] - .38) * .75 + .02, 0, 1) * .9, .05)
    jaw = np.maximum(np.abs(p[..., 2] + .92 - q[..., 0] ** 2 * .7 + np.sin(p[..., 0] * 24) * .05) - .085 * np.clip(1 - (p[..., 0] / .52) ** 2, .02, 1), np.maximum(q[..., 0] - .52, p[..., 1] + .2))
    d = carve(d, jaw, .04)
    fire = Shape(d + noise(p, 2, 3) * .02, p)
    lift = np.clip((fire.points[:, 2] + 1.3) / 3, 0, 1)
    facing = np.clip(-fire.normals[:, 1], 0, 1)
    swirl = np.clip(noise(fire.points * (1.6, 1, .8), 1.5, 3) * .5 + .5, 0, 1)
    fire.dye('#0b5fae').dye('#2fc0e6', (1 - lift) * swirl * 1.3).dye('#c8fbff', facing ** 3 * (.8 - lift) * swirl * 1.5).dye('#2348c8', (lift - .5) * 1.6)
    fire.dye('#06204a', fire.near((.38, -.6, -.3), .25) * 1.6 + fire.near((0, -.6, -.92), .16) + fire.near((.24, -.6, -.88), .15))
    mat = bpy.data.materials.new('fire')
    mat.use_nodes = True
    skin = mat.node_tree.nodes['Principled BSDF']
    tone = mat.node_tree.nodes.new('ShaderNodeAttribute')
    tone.attribute_name = 'tone'
    mat.node_tree.links.new(tone.outputs['Color'], skin.inputs['Emission Color'])
    mat.node_tree.links.new(tone.outputs['Color'], skin.inputs['Base Color'])
    skin.inputs['Emission Strength'].default_value = .75
    fire.put(mat)
    for side in (-1, 1):
        glow_ball((side * .37, -.55, -.33), .075, '#ffffff', 5)
        for k in range(4):
            x = side * (1.0 + k * .16)
            line = rope([(side * .2, -.2, -2.4), (x * .8, -.65 + k * .3, -1.75), (x * 1.1, -.6 + k * .3, -.9 + k * .2), (x * .95 + side * .15, -.5 + k * .2, -.1 + k * .35), (x * 1.2, -.5, .5 + k * .3)], .1, ('#0b0a10', '#3a3340'), m['bark'], 3, wobble=.2)
            for _ in range(3):
                a = line[kit.rng.integers(10, len(line) - 3)]
                rope([a, a + (side * rand(.1, .35), -.1, rand(.1, .3)), a + (side * rand(.2, .5), -.1, rand(.35, .6))], .035, ('#0b0a10', '#3a3340'), m['bark'])
    glows = [((0, 0, -.35), 1.25, '#2fc4ff', .3)]
    for _ in range(12):
        x, z, r = rand(-1.7, 1.7), rand(-.6, 1.8), rand(.02, .05)
        glow_ball((x, -1, z), r, '#bff6ff', 4)
        glows.append(((x, -1, z), r * 2.6, '#4fdcf4', .7))
    kit.lamp(0, -1.2, -.4, '#5fe0ff', 25, .4)
    return shoot(glows, middle=(.05, -.05), turn=.2)


def stag():
    """Old Stag: moss on its antlers and a temper."""
    m = stage(rim='#a8d8ff')
    p = space()
    q = both(p)
    d = melt(egg(p, (0, .2, .35), (.62, .72, .6)), rod(p, (0, -.3, .15), (0, -.95, -.72), .42, .27), .25)
    d = melt(d, rod(p, (0, .4, -.1), (0, .6, -2.6), .6, 1.15), .3)
    d = melt(d, rod(q, (.12, -.42, .56), (.52, -.22, .5), .13, .09), .12)
    d = carve(d, egg(q, (.46, -.52, .22), (.14, .22, .12)), .07)
    d = melt(d, egg(p, (0, -1.12, -.7), (.24, .16, .16)), .1)
    d = carve(d, egg(q, (.13, -1.28, -.7), (.06, .1, .05)), .04)
    d = carve(d, rod(q, (0, -1.25, -.95), (.24, -.85, -.88), .014, .01), .03)
    ear = np.maximum(rod(q, (.55, .3, .5), (1.35, .35, .55), .2, .03), np.abs(q[..., 1] - .25) - .08)
    d = melt(d, carve(ear, rod(q, (.65, .1, .5), (1.2, .15, .55), .11, .01), .04), .08)
    hide = Shape(d + noise(p, 3, 3) * .02, p).mottle('#20130c', '#5f3c22', '#a0723f', 1.2, .3)
    hide.dye('#d6c199', hide.near((0, -1.0, -1.0), .26) * .8 + hide.near((0, -.95, -.35), .16) * .5).dye('#120b0a', hide.near((0, -1.25, -.68), .2) * 1.3 + hide.near((.46, -.5, .22), .13))
    away = 1 - hide.near((0, -1.2, -.72), .3) * 1.5 - hide.near((.46, -.5, .22), .2)
    coat = np.sin(hide.points[:, 0] * 46 + noise(hide.points, 4, 2) * 5) * np.clip(away, 0, 1)
    hide.tones *= (1 + coat * .22)[:, None]
    hide.dye('#3a2314', hide.near((0, -.55, .3), .3) * .5)
    hide.put(m['skin'])
    fur(hide, 3600, (hide.points[:, 2] < -.75) * (hide.normals[:, 1] < .3) * 1.0, '#8d6a42', .5, .035, (0, -.1, -1), .35, m['hair'])
    for side in (-1, 1):
        eyeball((side * .43, -.42, .22), .15, '#ffb52e', m['wet'], False, '#2a1608', (side * .35, -1, 0))
        rope([(side * .2, -.68, .3), (side * .42, -.6, .42), (side * .62, -.32, .4)], [.05, .08, .04], ('#2a180d', '#7d5630'), m['skin'])
        bone = ('#4a3524', '#cdb68c')
        main_ = rope([(side * .25, .1, .85), (side * .75, .1, 1.15), (side * 1.35, 0, 1.2), (side * 1.72, -.2, 1.65), (side * 1.6, -.35, 2.25)], [.14, .13, .115, .09, .03], bone, m['bark'])
        for at, tip in ((.1, (.1, -.55, .4)), (.32, (-.05, -.3, .85)), (.52, (.05, -.2, .85)), (.72, (.35, -.2, .35))):
            a = main_[int(at * len(main_))]
            t = np.array((side * tip[0], tip[1], tip[2]))
            rope([a, a + t * .5 + (side * .08, 0, -.04), a + t], .085, bone, m['bark'])
        spots = main_[kit.rng.integers(4, len(main_) - 8, 34)]
        leaves(spots + kit.rng.normal(0, .06, spots.shape), [(0, -.3, -1)] * len(spots), GREENS, .2, m['leaf'])
    return shoot(middle=(.05, .2), turn=.3, zoom=1.08)


def scales(shape, size=9.0):
    """Overlapping scale rows, drawn with light and dark."""
    q = shape.points
    a = np.arctan2(q[:, 0], q[:, 1] + 3) * 3 * size
    row = np.floor(q[:, 2] * size + noise(q, 1, 2) * .6)
    part = q[:, 2] * size + noise(q, 1, 2) * .6 - row
    across = (a + row * .5) % 1 - .5
    return np.clip(1 - np.hypot(across * 1.7, part - .15) * 1.15, 0, 1)


def drake():
    """Fae Drake: a small bright dragon with moth wings."""
    m = stage(key='#ffeede', rim='#ff7ae0')
    p = space()
    q = both(p)
    d = melt(egg(p, (0, .15, .35), (.72, .72, .6)), rod(p, (0, -.3, .1), (0, -.92, -.3), .42, .26), .22)
    d = melt(d, rod(p, (0, .3, .0), (.0, .45, -2.6), .4, .85), .25)
    d = melt(d, rod(q, (.14, -.62, .42), (.62, -.2, .66), .1, .09), .1)
    d = carve(d, egg(q, (.44, -.62, .24), (.26, .26, .22)), .06)
    d = melt(d, egg(q, (.12, -1.1, -.14), (.1, .1, .07)), .06)
    d = carve(d, rod(q, (0, -1.25, -.4), (.42, -.55, -.24), .022, .012), .04)
    d = melt(d, rod(q, (.55, .1, .6), (1.0, .35, 1.25), .13, .02), .1)
    skin = Shape(d + noise(p, 3, 2) * .012, p).mottle('#0c3a52', '#1f94a8', '#7fe8d4', 1.0, .4)
    skin.dye('#d2449c', (skin.points[:, 2] - .55 + noise(skin.points, 2) * .15) * 2.4 + skin.near((.6, -.2, .3), .25) * .5)
    skin.dye('#f3e2a8', (np.abs(skin.points[:, 0]) < .34) * (skin.points[:, 2] < -.5) * (skin.points[:, 1] < .1) * .75)
    bright = scales(skin, 7)
    skin.tones *= (.62 + .7 * bright)[:, None]
    skin.put(m['skin'])
    eyes(m, (.41, -.47, .24), '#ffd23a', .22, True, '#f3f0c0')
    for side in (-1, 1):
        for low, high, r, tones in ((.1, 1.0, 1.75, ('#7a2f9e', '#ff8ad4')), (-.9, .05, 1.25, ('#1d5fa8', '#7ff0e0'))):
            verts, faces, colors = [], [], []
            rows, cols = 26, 34
            for i in range(rows):
                for j in range(cols):
                    t, a = i / (rows - 1), j / (cols - 1)
                    angle = low + (high - low) * a
                    far = r * t * (.62 + .42 * math.sin(math.pi * (.15 + .75 * a))) * (1 + .05 * math.sin(a * 22) * t)
                    x, z = .25 + math.cos(angle) * far, .0 + math.sin(angle) * far * 1.25
                    verts.append((side * x, .65 - t * .25 + .05 * math.sin(a * 16), z))
                    vein = abs(math.sin(a * 16)) ** .3
                    ring = math.exp(-(((t - .74) / .1) ** 2 + ((a - .55) / .12) ** 2))
                    tone = color(tones[0]) + (color(tones[1]) - color(tones[0])) * min(1, .1 + t * .95)
                    tone = tone * (.35 + .75 * vein) * (1 if t < .93 else .25)
                    colors.append(tone + (color('#fff2a0') - tone) * min(1, ring * 1.2))
                    if i and j:
                        k = i * cols + j
                        faces.append((k - cols - 1, k - cols, k, k - 1))
            put(toned('wing', verts, faces, colors, m['skin']))
        rope([(side * .2, -.35, .85), (side * .45, -.7, 1.5), (side * .85, -.8, 1.75)], .035, ('#5a1c5c', '#ff9ae0'), m['skin'])
        glow_ball((side * .86, -.8, 1.76), .08, '#ffe27a', 3)
    glows = [((-.86, -.8, 1.76), .22, '#ffe27a', .7), ((.86, -.8, 1.76), .22, '#ffe27a', .7)]
    for _ in range(16):
        x, z, r = rand(-1.8, 1.8), rand(-1.6, 1.7), rand(.015, .035)
        glow_ball((x, -1.2, z), r, '#ffd0f4', 4)
        glows.append(((x, -1.2, z), r * 2.8, '#ff8ae0', .6))
    return shoot(glows, middle=(.05, .05), turn=.28)


def wyrm():
    """Briar Wyrm: a dragon grown out of thorns."""
    m = stage(rim='#a6ff5a')
    p = space(step=.03)
    q = both(p)
    d = melt(egg(p, (0, .2, .45), (.78, .8, .6)), rod(p, (0, -.35, .2), (0, -1.0, -.42), .5, .34), .25)
    d = melt(d, rod(p, (0, .4, .0), (0, .55, -2.6), .62, 1.05), .3)
    d = melt(d, rod(q, (.1, -.72, .42), (.78, -.28, .82), .15, .1), .1)
    d = carve(d, egg(q, (.44, -.72, .28), (.24, .24, .13)), .05)
    d = melt(d, egg(q, (.18, -1.2, -.2), (.13, .13, .1)), .07)
    d = carve(d, egg(q, (.19, -1.36, -.2), (.055, .1, .045)), .03)
    jaw = np.maximum(np.abs(p[..., 2] + .62 - np.clip(p[..., 1] + 1.2, 0, 2) * .32) - .13 * np.clip((-p[..., 1] + .1) / 1.1, 0, 1), np.maximum(p[..., 1] + .05, q[..., 0] - .75))
    d = melt(d, rod(p, (0, -.3, -.55), (0, -1.02, -.95), .4, .2), .12)
    d = carve(d, jaw, .04)
    d = melt(d, rod(q, (.6, -.1, -.1), (.95, .1, -.35), .22, .1), .15)
    ridges = np.abs(np.sin(p[..., 2] * 11 + np.abs(p[..., 0]) * 5 + noise(p, 1.4, 3) * 2.6))
    d = d + (.6 - ridges ** .5) * .03 + noise(p, 3.5, 3) * .01
    skin = Shape(d, p).mottle('#0a1408', '#234419', '#6d9030', 1.4, .7)
    skin.dye('#6a4a24', noise(skin.points, 1.1, 3, 9) * 1.4 - .1)
    skin.tones *= (.7 + .55 * scales(skin, 6))[:, None]
    skin.dye('#3a0a12', skin.near((0, -.9, -.68), .3) * 1.4 + skin.near((.3, -.65, -.6), .22) * 1.2).dye('#050304', skin.near((.44, -.66, .28), .17) * 1.2)
    skin.put(m['skin'])
    for side in (-1, 1):
        glow_ball((side * .42, -.6, .28), (.12, .08, .05), '#e6ff3a', 2.5)
    verts, faces, colors = [], [], []
    for x in np.linspace(-.3, .3, 7):
        big = .3 if abs(abs(x) - .2) < .02 else .15
        spike(verts, faces, colors, np.array((x, -1.24 + abs(x) * .6, -.5)), (x * .3, -.1, -1), big, .055, color('#9a8a58'), color('#fff6cf'))
        spike(verts, faces, colors, np.array((x * .85, -1.1 + abs(x) * .6, -.82)), (x * .3, -.1, 1), big * .8, .05, color('#9a8a58'), color('#fff6cf'))
    for side in (-1, 1):
        for y in (-.85, -.65, -.45):
            spike(verts, faces, colors, np.array((side * (.44 + (y + .85) * .3), y, -.42 + (y + .85) * .2)), (0, 0, -1), .16, .05, color('#9a8a58'), color('#fff6cf'))
    points, normals = skin.pick(90, (skin.points[:, 2] < -.9) * (skin.normals[:, 1] < .1) + (skin.points[:, 2] > .7) * (skin.normals[:, 2] > .2) * 1.5)
    for a, n in zip(points, normals):
        spike(verts, faces, colors, a, n + (0, 0, .3), rand(.14, .34), .06, color('#3a2414'), color('#d8b478'))
    put(toned('spikes', verts, faces, colors, m['skin']))
    for side in (-1, 1):
        rope([(side * .4, .1, .85), (side * .75, .15, 1.35), (side * 1.25, .1, 1.45), (side * 1.55, -.15, 1.15), (side * 1.45, -.35, .8)], .2, ('#23130b', '#8a6238'), m['bark'], 16)
        rope([(side * .25, .2, .95), (side * .35, .3, 1.5), (side * .75, .3, 1.95), (side * 1.15, .2, 1.95)], .15, ('#23130b', '#8a6238'), m['bark'], 10)
        for k in range(5):
            z = -.5 - k * .32
            rope([(side * .3, .5, z + .5), (side * rand(.9, 1.2), -.1, z + .1), (side * rand(1.1, 1.5), -.3, z - .3), (side * rand(1.5, 1.95), -.35, z + rand(-.6, .3)), (side * rand(1.3, 1.9), -.5, z - rand(.3, .7))], .13, ('#16210d', '#54702a'), m['bark'], 14)
        flower(m, (side * 1.02, -.5, -.78 if side < 0 else -1.2), (side * .3, -1, .2), .28, ('#a8172c', '#ea4a5e'), '#ffb04a', 7)
    points, normals = skin.pick(150, (skin.points[:, 2] < -.95) * (skin.normals[:, 1] < .2) * 1.0 + (np.abs(skin.points[:, 0]) > .55) * .5)
    leaves(points, normals + (0, 0, -.4), GREENS + ['#7a2a1c'], .28, m['leaf'])
    return shoot([((-.42, -.66, .28), .2, '#d8ff3a', .5), ((.42, -.66, .28), .2, '#d8ff3a', .5)], middle=(.1, .15), turn=.32, zoom=1.15)


# ── WHAT GROWS ON THE BOARD ──────────────────────────
def wrap(tones, thorns, leafy):
    """A plant wound around the edge of one square, open in the middle."""
    m = stage(rim='#a6ff5a')
    for turn, wide in ((0, .24), (1.7, .2), (3.4, .16)):
        path = [(math.cos(turn + k * .52) * (1.62 + .22 * math.sin(k * 2.1 + turn)), -.3 * math.sin(k * 1.3 + turn), math.sin(turn + k * .52) * (1.62 + .22 * math.cos(k * 1.9))) for k in range(10)]
        path = [(np.clip(x * 1.12, -1.72, 1.72), y, np.clip(z * 1.12, -1.72, 1.72)) for x, y, z in path]
        line = rope(path, wide, tones, m['bark'], thorns)
        if leafy:
            spots = line[kit.rng.integers(5, len(line) - 2, 5)]
            leaves(spots, [(-x, -1.5, -z) for x, _, z in spots], GREENS, .62, m['leaf'])
    return shoot(middle=(0, 0))


def mushroom():
    m = stage(rim='#c58aff')
    p = space(step=.05)
    stem = Shape(rod(p, (.1, 0, -1.7), (0, 0, .2), .5, .36), p).mottle('#6d5638', '#c9b080', '#f6e8c0', 1.5, .3)
    stem.put(m['skin'])
    cap = Shape(np.maximum(egg(p, (0, 0, -.1), (1.75, 1.5, 1.7)), -.12 - p[..., 2]), p).mottle('#5a0d1c', '#b8242c', '#ee6040', 1, .4)
    cap.put(m['wet'])
    for x, z, r in ((-.75, .55, .3), (.2, .95, .36), (.95, .4, .26), (-.1, .2, .2), (-.4, 1.25, .18)):
        glow_ball((x, -1.42 * math.sqrt(max(.05, 1 - (x / 1.75) ** 2 - ((z + .1) / 1.7) ** 2)), z), (r, .1, r), '#ffe9bd', .25)
    return shoot(middle=(0, 0))


def blossom():
    m = stage(rim='#ff9ad0')
    leaves([(math.cos(k) * .5, .2, math.sin(k) * .5) for k in range(6)], [(math.cos(k), 0, math.sin(k)) for k in range(6)], GREENS, 1.6, m['leaf'])
    flower(m, (0, -.2, 0), (0, -1, .15), 1.55, ('#d8458a', '#ff9cc8'))
    return shoot(middle=(0, 0))


PIECES = {'forest-vine': lambda: wrap(('#16260c', '#6d9030'), 9, True), 'forest-root': lambda: wrap(('#1c110a', '#8a6238'), 0, False),
          'forest-mushroom': mushroom, 'forest-flower': blossom}
PORTRAITS = {'marsh_wisp': wisp, 'briar_sprite': sprite, 'puffcap': puffcap, 'elven_archer': archer, 'old_stag': stag,
             'walking_oak': oak, 'grove_druid': druid, 'star_weaver': weaver, 'dryad': dryad, 'fae_drake': drake, 'briar_wyrm': wyrm}


def main(names):
    OUT.mkdir(exist_ok=True)
    for name in names or [*PORTRAITS, *PIECES]:
        reseed(4)
        picture = PORTRAITS[name]() if name in PORTRAITS else cv2.resize(PIECES[name](), (120, 120), interpolation=cv2.INTER_AREA)
        cv2.imwrite(str(OUT / f'{name}.webp'), picture, [cv2.IMWRITE_WEBP_QUALITY, 90])


if __name__ == '__main__':
    main(sys.argv[1:])
