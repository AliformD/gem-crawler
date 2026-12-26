"""Paints the foes of the fire world, one picture each, into styles/foes.

    pip install bpy opencv-python-headless scipy scikit-image
    python tools/paint_foes_fire.py

Name some foes to paint only those.
"""
import sys
import tempfile
from pathlib import Path

import numpy as np

import paint_kit as kit
from clay import Clay, SPAN, ball, block, chain, egg, eye, flames, mirror, rod, stand, strands, teeth, tone
from paint_kit import Matrix, paint, place, shoot, studio

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'foes'
CELL = 320


def glare(c, x, z, size, iris='#ffb020', power=2.4, slit=True, sink=.45, look=(0, 0), tall=.62):
    """Two eyes set into the face."""
    y = c.front(x, z)
    return [eye((side * x, y + size * sink, z), (size, size, size * tall), iris, power * .4, slit, (side * -look[0], look[1])) for side in (-1, 1)]


def ember_newt():
    c = Clay().add('#1a161f', egg((0, -.1, .3), (1.02, .95, .56)))
    c.add('#1a161f', egg((0, -.85, .1), (.78, .52, .4)), .3)
    c.add('#1a161f', egg((.62, -.38, .6), (.34, .36, .3)), .16, both=True)
    c.add('#1a161f', rod((0, .3, -.1), (0, .55, -1.9), .7, 1.05), .3)
    c.add('#1a161f', chain([(.75, .2, -1.0), (1.3, -.35, -.95), (1.2, -.75, -1.45)], [.36, .27, .22]), .15, both=True)
    for toe in (-.3, 0, .3):
        c.add('#d9660e', rod((1.2 + toe * .4, -.8, -1.45), (1.2 + toe, -1.15, -1.62), .1, .12), .06, both=True)
    eyes = glare(c, .66, .62, .25, '#ffc21a', 1.5, look=(.12, -.1), sink=.35)
    c.add('#2b2028', chain([(.2, -.98, .58), (.62, -.86, .84), (.98, -.45, .92)], [.09, .12, .08]), .08, both=True)
    c.add('#050505', egg((.17, -1.36, .26), (.05, .06, .04)), .03, both=True, cut=True)
    fangs = c.mouth(.72, .05, -.24, .2, upper=13, lower=11, long=.13, fang=0, color='#6a1206', glow=.35)
    s = c.surface()
    x, y, z = s.points.T
    spots = np.clip((s.noise(.5, 14, 2) - .54) * 12, 0, 1) * (np.abs(x) > .16)
    s.scales(.1, .02, vary=.5).rough(.25, .02, vary=.25)
    s.tint('#e8660c', spots)
    s.light += (spots ** 2)[:, None] * tone('#ff5a08') * .55
    s.push(spots * .035)
    back = s.roots(150, (np.abs(x) < .42) & (y > -.45) & (z > .55), 3)
    side = s.roots(120, (np.abs(x) > .45) & (y > .2) & (z > -1.2) & (z < .5), 4)
    return [s.mesh(.3), *eyes, *fangs, flames(back[0], back[1] * .5 + (0, .5, 1), .75, .1), flames(side[0], side[1] + (0, .3, .5), .42, .07, seed=9)], .3


def lava_crab():
    c = Clay().add('#3b2a2c', egg((0, .1, .0), (1.2, .85, .78)))
    c.add('#3b2a2c', egg((0, -.3, -.2), (.95, .65, .42)), .2)
    for k in range(3):
        c.add('#54302a', chain([(.75, 0, -.4 - k * .1), (1.35 + k * .05, -.2, -.3 - k * .32), (1.62 - k * .22, -.5, -.85 - k * .2)], [.16, .13, .04]), .08, both=True)
    c.add('#5a3028', chain([(.85, -.25, -.1), (1.35, -.55, .1), (1.3, -.8, .55)], [.2, .19, .22]), .1, both=True)
    c.add('#6b3428', egg((1.22, -.9, .85), (.36, .3, .42)), .1, both=True)
    c.add('#7a3a28', chain([(1.42, -.95, 1.05), (1.45, -1.0, 1.42), (1.18, -1.05, 1.72)], [.2, .16, .03]), .08, both=True)
    c.add('#7a3a28', chain([(1.02, -.95, 1.05), (.9, -1.0, 1.32), (1.0, -1.05, 1.55)], [.15, .11, .03]), .06, both=True)
    c.add('#54302a', rod((.32, -.72, .3), (.4, -.88, .72), .1, .09), .06, both=True)
    for x, z in ((0, .72), (.42, .62), (.8, .42)):
        c.add('#4a3230', rod((x, -.1, z - .1), (x * 1.15, -.15, z + .28), .16, .02), .08, both=True)
    c.add('#2c1e22', chain([(.1, -1.02, .22), (.5, -.98, .4), (.85, -.72, .38)], [.09, .11, .07]), .1, both=True)
    fangs = c.mouth(.42, -.1, -.36, -.06, upper=6, lower=5, long=.17, fang=1, color='#c23a06', glow=.8)
    s = c.surface()
    x, y, z = s.points.T
    shell = (np.abs(x) < 1.1) & (y > -.95)
    s.cracks(.62, .08, .05, where=np.where(np.abs(x) < 1.15, 1, .0) * np.clip((z + .3) * 4, 0, 1), power=4)
    s.scales(.09, .02, vary=.5).rough(.2, .035, vary=.4)
    rise = s.roots(70, (z > .5) & (np.abs(x) < .75) & (y > .1), 3)
    return [s.mesh(.45), *fangs, *[ball((side * .4, -.93, .8), (.15, .15, .15), '#ffb428', 2.2) for side in (-1, 1)], *[ball((side * .38, -1.05, .8), (.05, .05, .09), '#050303') for side in (-1, 1)],
            flames(rise[0], rise[1] * .3 + (0, .2, 1), .55, .1)], .16


def cinder_finch():
    c = Clay().add('#221b22', egg((0, 0, .45), (.78, .85, .74)))
    c.add('#221b22', egg((0, .35, -1.0), (1.05, .85, 1.2)), .3)
    c.add('#30262c', chain([(.12, -.72, .72), (.42, -.7, .82), (.72, -.4, .92)], [.1, .13, .06]), .1, both=True)
    eyes = glare(c, .4, .55, .19, '#ff8a10', 3, slit=False, sink=.5)
    s = c.surface()
    beak = Clay().add('#8a6a3a', chain([(0, -.6, .42), (0, -1.05, .38), (0, -1.5, .16), (0, -1.68, -.06)], [.36, .27, .12, .02]))
    beak.add('#4e3a26', chain([(0, -.6, .18), (0, -1.05, .05), (0, -1.38, -.06)], [.26, .17, .03]), .02)
    beak.add('#250404', chain([(.36, -.75, .2), (.18, -1.15, .18), (0, -1.55, .05)], [.03, .035, .01]), .02, both=True, cut=True)
    b = beak.surface()
    b.rough(.18, .02, vary=.4)
    b.tint('#1b1210', np.clip((-1.2 - b.points[:, 1]) * 3, 0, 1) * .85)
    x, y, z = s.points.T
    skip = ~((np.hypot(np.abs(x) - .4, z - .55) < .2) & (y < 0)) & ~((np.hypot(x, z - .3) < .3) & (y < 0))
    meshes = [s.mesh(.7), b.mesh(.3), *eyes]
    # Feathers lie back from the beak and down the chest.
    r, n, _ = s.roots(2300, skip & (z > -.35), 3)
    flow = r - (0, -1.0, .35)
    flow = flow / np.linalg.norm(flow, axis=1)[:, None]
    heat = np.clip(.35 + (r[:, 2] - .7) * 1.2, 0, 1)[:, None]
    meshes.append(strands(r, flow + n * .22, .3, .055, tone('#0f0c12'), tone('#4a3a42') * (1 - heat) + tone('#c2410c') * heat, flat=.25, vary=.5))
    r, n, _ = s.roots(1500, z < -.2, 4)
    meshes.append(strands(r, n * .35 + (0, -.1, -1), .5, .1, tone('#120d12'), tone('#a8380c'), flat=.25, glow=.12, vary=.6))
    top = s.roots(90, (z > .95) & (np.abs(x) < .4), 5)
    meshes.append(flames(top[0], top[1] * .4 + (0, 1.1, .7), .75, .09))
    for side in (-1, 1):
        k = np.linspace(0, 1, 15)
        root = np.stack([side * (.85 + k * .35), .35 + k * 0, -.55 - k * .7], -1)
        way = np.stack([side * (1.0 - k * .5), .1 + k * 0, .95 - k * 1.5], -1)
        meshes.append(strands(root, way, 1.05, .14, tone('#141016'), tone('#ff6a10'), glow=.5, flat=.2, vary=.25, seed=20))
    return meshes, .5


def ash_iguana():
    c = Clay().add('#6a625e', egg((0, .1, .42), (.68, .9, .62)))
    c.add('#6a625e', egg((0, -.75, .22), (.5, .72, .36)), .3)
    c.add('#756a62', egg((.42, .05, .05), (.34, .5, .4)), .2, both=True)
    c.add('#6a625e', chain([(0, .5, .1), (0, .95, -.9), (0, .8, -1.9)], [.58, .75, 1.0]), .3)
    c.add('#5e5550', egg((0, -.1, -.55), (.12, .5, .6)), .2)
    c.add('#837469', egg((.58, .1, -.05), (.16, .2, .2)), .06, both=True)
    eyes = glare(c, .46, .56, .19, '#ffa51c', 2.2, sink=.15)
    c.add('#54494a', chain([(.24, -.82, .6), (.44, -.45, .78), (.62, 0, .8)], [.07, .11, .08]), .08, both=True)
    c.add('#120808', egg((.2, -1.38, .36), (.05, .08, .05)), .03, both=True, cut=True)
    fangs = c.mouth(.5, .08, -.1, .1, deep=.7, upper=12, lower=10, long=.1, fang=0, color='#8c1a06', glow=.3)
    s = c.surface()
    x, y, z = s.points.T
    s.scales(.13, .04, vary=.8)
    s.cracks(.62, .06, .03, where=np.clip((-.1 - z) * 2 + (y > .3), 0, 1), power=3)
    s.rough(.4, .02, vary=.5)
    k = np.linspace(0, 1, 26)
    crest = np.stack([0 * k, -.35 + k * 1.55, 1.0 - k ** 2 * 1.4], -1)
    ways = np.stack([0 * k, .35 + k * .5, 1 - k * .3], -1)
    meshes = [s.mesh(.55), *eyes, *fangs, strands(crest, ways, .55 + .3 * np.sin(k * 3.1), .11, tone('#6e2b14'), tone('#ffa030'), glow=.8, flat=.4, vary=.15, seed=2)]
    beads = [(.3 * np.sin(a), -.1 - .5 * np.cos(a), -.95 - .05 * a, 1) for a in np.linspace(-1.5, 1.5, 7)]
    meshes.append(teeth(beads, .22, .07, (0, -.3, -1), '#c8b49a'))
    return meshes, .72


def cinder_imp():
    c = Clay().add('#8a1f16', egg((0, 0, .3), (.78, .8, .78)))
    c.add('#8a1f16', egg((0, -.35, -.2), (.58, .52, .5)), .25)
    c.add('#a82c1a', egg((.42, -.5, .02), (.24, .22, .2)), .16, both=True)
    c.add('#8a1f16', chain([(.7, .05, .3), (1.2, .15, .62), (1.72, .25, .9)], [.26, .19, .02]), .1, both=True)
    c.add('#420c0c', chain([(.8, -.1, .36), (1.2, -.02, .62), (1.5, .1, .8)], [.12, .09, .01]), .05, both=True, cut=True)
    c.add('#a82c1a', chain([(0, -.72, .28), (0, -1.02, .06), (0, -1.12, -.08)], [.1, .13, .08]), .1)
    c.add('#6c1512', chain([(.08, -.84, .36), (.36, -.78, .54), (.66, -.5, .74)], [.09, .13, .07]), .08, both=True)
    c.add('#8a1f16', rod((0, .2, -.7), (0, .3, -1.9), .36, .8), .2)
    c.add('#8a1f16', chain([(.7, .2, -1.35), (1.15, -.1, -1.55), (1.1, -.6, -1.2)], [.32, .24, .2]), .15, both=True)
    eyes = glare(c, .32, .3, .17, '#ffd23a', 3, sink=.4)
    fangs = c.mouth(.5, -.22, -.5, .2, upper=9, lower=8, long=.17, fang=2, color='#ff7a14', glow=1.0)
    s = c.surface()
    x, y, z = s.points.T
    s.rough(.22, .03, vary=.7).scales(.07, .01, vary=.4)
    s.cracks(.5, .07, .03, where=np.clip((-.75 - z) * 3, 0, 1), power=4)
    s.tint('#1d0d10', np.clip((np.abs(x) - 1.1) * 1.6, 0, .9))
    horns = Clay()
    horns.add('#2a2024', chain([(.42, -.25, .85), (.62, -.3, 1.2), (.62, -.45, 1.55), (.46, -.62, 1.75)], [.17, .13, .08, .01]), both=True)
    h = horns.surface()
    ridge = np.sin(h.points[:, 2] * 46)
    h.push(ridge * .012)
    h.color = h.color * (1 + ridge * .45)[:, None] + tone('#ff5a10') * np.clip((h.points[:, 2] - 1.4) * 1.6, 0, .6)[:, None]
    hair = s.roots(230, (z > .72) & (y > -.35) & (np.abs(x) < .6), 5)
    palm = np.array([[side * 1.1 + dx, -.75, -1.0] for side in (-1, 1) for dx in np.linspace(-.12, .12, 24)])
    return [s.mesh(.45), h.mesh(.4), *eyes, *fangs, flames(hair[0], hair[1] * .35 + (0, .4, 1) + hair[0] * (.7, 0, 0), .68, .1), flames(palm, np.tile((0., 0, 1), (48, 1)) + (palm - (0, 0, -1.6)) * .1, .6, .1, seed=12)], .22


def hell_hound():
    c = Clay().add('#1b161c', egg((0, .1, .42), (.72, .75, .62)))
    c.add('#1b161c', egg((0, -.75, .12), (.4, .72, .36)), .25)
    c.add('#1b161c', egg((0, -.55, -.32), (.34, .62, .2)), .1)
    c.add('#1b161c', egg((.45, -.1, .1), (.36, .45, .4)), .2, both=True)
    c.add('#1b161c', egg((0, .7, -.9), (1.15, .8, 1.3)), .4)
    c.add('#241c22', chain([(.42, .1, .85), (.62, .12, 1.25), (.72, .05, 1.68)], [.24, .18, .02]), .1, both=True)
    c.add('#5c1610', chain([(.46, -.12, .95), (.62, -.05, 1.25), (.7, 0, 1.5)], [.11, .09, .01]), .04, both=True, cut=True)
    c.add('#0c0a0d', egg((0, -1.42, .3), (.17, .14, .12)), .06)
    eyes = glare(c, .33, .52, .15, '#ff5a10', 5, slit=False, sink=.45)
    c.add('#2a2026', chain([(.1, -.62, .6), (.32, -.6, .74), (.62, -.3, .86)], [.08, .11, .07]), .08, both=True)
    fangs = c.mouth(.34, .0, -.32, .16, deep=.95, upper=8, lower=7, long=.2, fang=2, color='#a01c06', glow=.6)
    s = c.surface()
    x, y, z = s.points.T
    face = (y < -.15) & (z > -.45)
    muzzle = (y < -.62) & (np.abs(x) < .42)
    near_eye = (np.hypot(np.abs(x) - .33, z - .52) < .17) & (y < 0)
    gap = (np.abs(x) < .4) & (z < .06) & (z > -.38) & (y < -.5)
    r, n, _ = s.roots(3000, face & ~muzzle & ~near_eye & ~gap & (z < 1.0), 3)
    flow = r - (0, -1.3, .2)
    flow /= np.linalg.norm(flow, axis=1)[:, None]
    meshes = [s.rough(.12, .02, vary=.5).mesh(.5), *eyes, *fangs, strands(r, flow + n * .15, .24, .03, tone('#0c090d'), tone('#4e4048'), flat=.5, vary=.6)]
    r, n, _ = s.roots(2600, (y > -.1) & (z < .9), 4)
    away = r - (0, .2, .2)
    away /= np.linalg.norm(away, axis=1)[:, None]
    meshes.append(strands(r, away + (0, -.2, -.35), .62, .06, tone('#0e0a0e'), tone('#5c2414'), flat=.5, vary=.7, seed=8))
    mane = s.roots(260, (y > .1) & (z > -.9) & ((np.abs(x) > .5) | (z > .7)) & (np.abs(x) < 1.1) & (z < 1.05), 5)
    out = mane[0] - (0, .2, .1)
    meshes.append(flames(mane[0], out / np.linalg.norm(out, axis=1)[:, None] + (0, .1, .7), .85, .11))
    return meshes, .34


def magma_golem():
    c = Clay().add('#2f2a33', block((0, 0, .5), (.62, .55, .6), (.05, 0, .05), .14))
    c.add('#2f2a33', block((0, -.35, .05), (.5, .45, .32), (.15, 0, 0), .12), .05)
    c.add('#3b343c', block((.33, -.6, .74), (.36, .2, .13), (.25, .32, 0), .08), .05, both=True)
    c.add('#2f2a33', block((0, .35, -1.15), (1.0, .7, .85), (.1, 0, 0), .2), .06)
    c.add('#37313a', block((1.2, .1, -.35), (.52, .5, .5), (.2, .4, .3), .14), .05, both=True)
    c.add('#2a262e', block((1.42, -.3, -1.25), (.36, .4, .6), (.2, -.15, .2), .12), .05, both=True)
    c.add('#37313a', block((.42, -.35, -.95), (.4, .3, .32), (0, .12, .1), .1), .03, both=True)
    for x, z, h, lean in ((0, 1.0, .75, 0), (.4, .95, .6, .4), (1.15, .1, .85, .3), (1.5, 0, .6, .75), (.82, .2, .5, .05)):
        c.add('#3f1a14', chain([(x, .25, z), (x + h * lean, .3, z + h)], [.22, .03]), .04, both=True, glow=.12)
    s_eyes = [ball((side * .3, -.56, .5), (.13, .1, .07), '#ffb030', 1.6) for side in (-1, 1)]
    c.add('#ff6a10', egg((.3, -.62, .5), (.2, .16, .1)), .03, both=True, cut=True, glow=.5)
    fangs = c.mouth(.36, .06, -.12, -.05, upper=0, lower=0, color='#ff8a1c', glow=1.6)
    s = c.surface()
    x, y, z = s.points.T
    s.cracks(.8, .08, .07, where=np.clip(1.1 - np.clip(z - .9, 0, 1) * 3, 0, 1), power=5)
    s.rough(.28, .07, vary=.8).scales(.13, .02, vary=.4)
    return [s.mesh(.6), *s_eyes, *fangs], .2


def phoenix():
    c = Clay().add('#a8300c', egg((0, 0, .5), (.6, .72, .56)))
    c.add('#a8300c', chain([(0, .15, .3), (0, .45, -.5), (0, .3, -1.9)], [.5, .62, 1.35]), .3)
    c.add('#c8480e', chain([(.1, -.62, .72), (.34, -.55, .8), (.6, -.2, .86)], [.07, .11, .05]), .08, both=True)
    eyes = glare(c, .32, .58, .16, '#ffc030', 3, slit=False, sink=.45)
    s = c.surface()
    beak = Clay().add('#e0a02c', chain([(0, -.45, .52), (0, -.9, .54), (0, -1.25, .36), (0, -1.36, .04)], [.27, .24, .14, .02]))
    beak.add('#a86a1c', chain([(0, -.45, .3), (0, -.85, .22), (0, -1.1, .12)], [.2, .13, .03]), .02)
    b = beak.surface()
    b.rough(.2, .02, vary=.3)
    x, y, z = s.points.T
    skip = ~((np.hypot(np.abs(x) - .32, z - .58) < .16) & (y < 0)) & ~((np.hypot(x, z - .42) < .25) & (y < 0))
    r, n, _ = s.roots(1900, skip & (z > -.3), 3)
    flow = r - (0, -.95, .45)
    flow /= np.linalg.norm(flow, axis=1)[:, None]
    meshes = [s.mesh(.6), b.mesh(.25), *eyes, strands(r, flow + n * .2, .28, .055, tone('#7a1606'), tone('#ff9a1c'), flat=.25, glow=.25, vary=.4)]
    r, n, _ = s.roots(1300, z < -.15, 4)
    meshes.append(strands(r, n * .35 + (0, -.1, -1), .45, .1, tone('#6a1006'), tone('#ffb62c'), flat=.25, glow=.25, vary=.4))
    crest = s.roots(80, (z > .95) & (np.abs(x) < .3), 5)
    meshes.append(flames(crest[0], crest[1] * .3 + (0, .9, .8), .8, .1))
    for side in (-1, 1):
        for row, (count, long, back) in enumerate(((13, 1.75, .6), (12, 1.2, .45), (11, .75, .3))):
            k = np.linspace(0, 1, count)
            root = np.stack([side * (.45 + k * .75), back + 0 * k, -.75 + np.sin(k * 2.6) * .55], -1)
            way = np.stack([side * (.25 + k * 1.2), 0 * k, 1.15 - k * 1.5], -1)
            inner, outer = (('#6a0c06', '#ff5a0c'), ('#a82408', '#ff8c14'), ('#d8560c', '#ffd040'))[row]
            meshes.append(strands(root, way, long, .13, tone(inner), tone(outer), glow=.7, flat=.2, vary=.2, seed=30 + row, rings=9))
    return meshes, .5


def fire_genie():
    c = Clay().add('#a33a14', egg((0, .1, .45), (.66, .78, .76)))
    c.add('#a33a14', egg((0, -.16, -.08), (.52, .56, .62)), .2)
    c.add('#a33a14', egg((0, -.5, -.52), (.26, .2, .18)), .14)
    c.add('#b8481a', egg((.36, -.42, .08), (.18, .16, .14)), .16, both=True)
    c.add('#a33a14', chain([(0, -.64, .42), (0, -.88, .12)], [.07, .12]), .08)
    c.add('#a33a14', egg((.12, -.76, .08), (.08, .08, .06)), .05, both=True)
    c.add('#7c2810', chain([(.08, -.7, .42), (.32, -.66, .5), (.58, -.4, .66)], [.08, .1, .05]), .07, both=True)
    c.add('#a33a14', chain([(.62, .1, .2), (.84, .15, .4), (1.05, .25, .72)], [.15, .11, .01]), .07, both=True)
    c.add('#a33a14', rod((0, .2, -.4), (0, .25, -1.1), .36, .42), .15)
    c.add('#a33a14', chain([(0, .3, -1.35), (.85, .25, -1.25), (1.35, .15, -1.75)], [.5, .44, .4]), .2, both=True)
    c.add('#a33a14', egg((.42, -.1, -1.6), (.45, .3, .35)), .1, both=True)
    eyes = glare(c, .27, .28, .13, '#ffb020', 4, slit=False, sink=.35, tall=.6)
    fangs = c.mouth(.27, -.2, -.33, .06, upper=8, lower=6, long=.09, fang=2, color='#ff9a28', glow=1.1)
    s = c.surface()
    x, y, z = s.points.T
    s.rough(.3, .025, vary=.45)
    s.cracks(.6, .05, .02, where=np.clip((-1.0 - z) * 3, 0, 1) + (z > .75), power=4)
    gold = Clay()
    gold.add('#a8741c', chain([(0, -.3, -1.02), (.36, -.16, -.94), (.52, .2, -.82), (.3, .55, -.75)], [.12, .11, .1, .1]), both=True)
    gold.add('#a8741c', chain([(0, -.62, .74), (.4, -.42, .86), (.66, .08, .9)], [.07, .055, .05]), .03, both=True)
    gold.add('#a8741c', egg((0, -.68, .84), (.12, .06, .2)), .04)
    for a in np.linspace(0, 6.28, 9)[:-1]:
        gold.add('#a8741c', egg((.72 + np.cos(a) * .13, .02, -.16 + np.sin(a) * .13), (.055, .055, .055)), .03, both=True)
    g = gold.surface()
    g.rough(.1, .015, vary=.6)
    horns = Clay()
    horns.add('#1d1518', chain([(.42, -.1, .95), (.85, -.1, 1.15), (1.12, -.2, 1.42), (1.02, -.3, 1.72)], [.17, .15, .1, .01]), both=True)
    h = horns.surface()
    h.push(np.sin(h.points[:, 0] * 50) * .012)
    h.rough(.1, .02, vary=.6)
    hair = s.roots(200, (z > .85) & (y > -.35), 5)
    beard = s.roots(110, (z < -.42) & (z > -.75) & (y < -.25) & (np.abs(x) < .3), 6)
    smoke = s.roots(120, (z < -1.4) & (np.abs(x) > .9), 7)
    return [s.mesh(.4), g.mesh(.25), h.mesh(.35), *eyes, *fangs, ball((0, -.75, .86), (.06, .05, .09), '#ff2a10', 1.5),
            flames(hair[0], hair[1] * .3 + (0, .5, 1) + hair[0] * (.7, 0, 0), .68, .1), flames(beard[0], beard[1] * .3 + (0, -.2, -1), .5, .07, rise=-.2, seed=8),
            flames(smoke[0], smoke[1] * .6 + (0, 0, .7), .5, .1, seed=9)], .3


def forge_giant():
    c = Clay().add('#6b4636', egg((0, .1, .3), (.72, .8, .72)))
    c.add('#6b4636', egg((0, -.2, -.12), (.62, .58, .5)), .2)
    c.add('#7a4c38', egg((.38, -.52, .06), (.22, .18, .16)), .14, both=True)
    c.add('#7f4a36', chain([(0, -.66, .36), (0, -.95, .08)], [.12, .19]), .1)
    c.add('#7f4a36', egg((.17, -.82, .04), (.11, .11, .09)), .06, both=True)
    c.add('#59382c', chain([(.05, -.76, .42), (.32, -.76, .46), (.62, -.45, .56)], [.12, .14, .08]), .08, both=True)
    c.add('#6b4636', egg((0, .4, -1.45), (1.4, .8, .85)), .3)
    eyes = glare(c, .29, .24, .13, '#ffb428', 4, slit=False, sink=.35, tall=.65)
    s = c.surface()
    x, y, z = s.points.T
    s.rough(.2, .035, vary=.8)
    iron = Clay().add('#3b3f4b', lambda p: np.maximum(np.abs(egg((0, .12, .42), (.84, .92, .86))(p)) - .06, .5 - p[..., 2]))
    iron.add('#5c5148', lambda p: np.maximum(np.abs(egg((0, .12, .42), (.9, .98, .9))(p)) - .09, np.abs(p[..., 2] - .6) - .1), .02)
    iron.add('#5c5148', lambda p: np.maximum(np.abs(egg((0, .12, .42), (.9, .98, .94))(p)) - .08, np.maximum(np.abs(p[..., 0]) - .1, .55 - p[..., 2])), .02)
    iron.add('#3b3f4b', egg((1.22, .3, -.95), (.62, .6, .5)), .03, both=True)
    iron.add('#5c5148', lambda p: np.maximum(np.abs(egg((1.22, .3, -.95), (.66, .64, .54))(p)) - .06, np.abs(p[..., 2] + 1.15) - .08), .02, both=True)
    for a in np.linspace(-1.2, 1.2, 7):
        iron.add('#8a7a5c', egg((.95 * np.sin(a), .12 - 1.03 * np.cos(a), .6), (.05, .05, .05)), .01)
    for px, pz, lean in ((1.0, -.5, -.05), (1.35, -.5, .25), (1.65, -.68, .5)):
        iron.add('#6d6258', rod((px, .15, pz), (px + lean, .05, pz + .5), .13, .01), .04, both=True)
    i = iron.surface()
    i.rough(.14, .02, vary=.9)
    i.cracks(.8, .035, .02, where=(np.abs(i.points[:, 0]) > .8) * 1.0, power=3)
    horns = Clay()
    horns.add('#4a3a30', chain([(.72, .1, .8), (1.15, .05, .95), (1.4, -.1, 1.3), (1.32, -.25, 1.68)], [.2, .17, .11, .01]), both=True)
    h = horns.surface()
    h.push(np.sin(h.points[:, 2] * 40 + h.points[:, 0] * 20) * .012)
    h.rough(.12, .02, vary=.7)
    r, n, _ = s.roots(1000, (y < .1) & (z < -.02 - .3 * np.exp(-(x / .22) ** 2)) & (z > -.62) & (np.hypot(x, z - .1) > .2), 5)
    beard = strands(r, n * .35 + (0, -.15, -1) + r * (.25, 0, 0), .85, .055, tone('#3a0c04'), tone('#ff8a18'), glow=1.0, flat=.6, wave=.08, vary=.55, rings=8)
    lip = np.array([(side * u * .3, -.93 + u * .1, -.12 - u * .05) for side in (-1, 1) for u in np.linspace(.05, 1, 26)])
    moustache = strands(lip, np.stack([np.sign(lip[:, 0]) * .8, 0 * lip[:, 0] - .1, 0 * lip[:, 0] - .6], -1), .5, .055, tone('#5a1406'), tone('#ffa030'), glow=1.0, vary=.4, droop=(0, 0, -.2))
    sparks = s.roots(60, (z < -.4) & (y < -.2) & (np.abs(x) < .5), 9)
    return [s.mesh(.5), i.mesh(.35), h.mesh(.4), *eyes, beard, moustache, flames(sparks[0] + (0, -.15, -.6), np.tile((0., -.1, -1), (len(sparks[0]), 1)), .5, .08, rise=.1)], .24


def basalt_king():
    c = Clay().add('#26232c', block((0, .1, .3), (.78, .6, .7), (0, 0, 0), .2))
    c.add('#26232c', egg((0, -.2, -.2), (.6, .56, .55)), .15)
    c.add('#332d36', egg((.42, -.5, .06), (.22, .2, .2)), .1, both=True)
    c.add('#332d36', chain([(0, -.66, .36), (0, -.92, .02)], [.12, .17]), .07)
    c.add('#3a333c', block((.34, -.62, .5), (.38, .2, .13), (.2, .38, .1), .08), .06, both=True)
    c.add('#26232c', egg((0, .45, -1.5), (1.5, .8, .85)), .2)
    # A crown and mantle of six-sided pillars, the way lava cools.
    draw = np.random.default_rng(4)

    def pillar(x, y, low, high, r):
        way = np.stack([(np.cos(a), np.sin(a)) for a in np.arange(3) * np.pi / 3 + draw.uniform(0, 1)])
        slant = draw.uniform(-.25, .25)
        return lambda p: np.maximum(np.abs((p[..., :2] - (x, y)) @ way.T).max(-1) - r, np.maximum(p[..., 2] - high - (p[..., 0] - x) * slant, low - p[..., 2]))
    for k, a in enumerate(np.linspace(-2.6, 2.6, 13)):
        tall = 1.12 + .36 * np.cos(a) + draw.uniform(-.12, .1)
        c.add('#3a363f', pillar(np.sin(a) * .74, .12 - np.cos(a) * .62, .62, tall, .165), .02)
    for x in (.85, 1.13, 1.41, 1.68):
        for y in (.1, .42):
            c.add('#34303a', pillar(x, y, -1.8, -.35 - abs(x - 1.13) * .75 + draw.uniform(-.1, .2), .16), .02, both=True)
    hot = Clay().add('#ff7a14', egg((0, .1, .95), (.6, .55, .3)))
    c.add('#ff6a10', egg((.3, -.62, .27), (.21, .18, .1)), .03, both=True, cut=True, glow=.5)
    eyes = [ball((side * .3, -.56, .27), (.13, .1, .07), '#ffb030', 1.6) for side in (-1, 1)]
    fangs = c.mouth(.4, -.2, -.48, -.1, upper=7, lower=6, long=.17, fang=2, color='#ff7a14', glow=1.3)
    s = c.surface()
    x, y, z = s.points.T
    s.cracks(.75, .07, .05, where=np.where(z > .72, .0, 1.0) * np.where(np.abs(x) > .78, .5, 1), power=5)
    s.rough(.24, .03, vary=.8)
    s.light += (tone('#ff5a10') * np.clip((.95 - z) * 2.2, 0, 1)[:, None] * (z > .6)[:, None] * np.clip(s.noise(.2, 5) * 2 - .8, 0, 1)[:, None]) * .7
    r, n, _ = s.roots(330, (z < -.5) & (z > -.95) & (y < -.2) & (np.abs(x) < .6), 5)
    beard = flames(r, n * .3 + (0, -.25, -1) + r * (.3, 0, 0), .8, .1, rise=-.15, wave=.12)
    crown = np.array([(np.sin(a) * draw.uniform(0, .5), .1 - np.cos(a) * draw.uniform(0, .4), 1.05) for a in np.linspace(-3, 3, 130)])
    return [s.mesh(.55), hot.surface().mesh(.5), *eyes, *fangs, beard, flames(crown, np.tile((0., .05, 1), (130, 1)) + crown * (.9, .2, 0), .72, .12)], .16


FOES = [ember_newt, lava_crab, cinder_finch, ash_iguana, cinder_imp, hell_hound, magma_golem, phoenix, fire_genie, forge_giant, basalt_king]


def shot(name, sculpt, path, scale=3):
    studio()
    scene = kit.bpy.context.scene
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = kit.rgb('#4a4a90')
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = .55
    # Firelight from below on both sides, the way lava lights a cave.
    kit.lamp(-2.6, -1.6, -2.0, '#ff5a18', 130, .5)
    kit.lamp(2.8, .9, .6, '#ff7a28', 190, .5)
    meshes, turn = sculpt()
    stand(meshes, Matrix.Translation((0, 0, 0)) @ place(0, 0, -.2, turn, scale=.92))
    rough = Path(tempfile.gettempdir()) / f'{name}-rough.png'
    edge = 17.6
    shoot(rough, (-edge, -edge, edge, edge), CELL * 2 / (edge * 2), 40, front=True)
    paint(rough, path, brush=4, ink=.6, size=(CELL, CELL), quality=90)


def main(wanted):
    OUT.mkdir(exist_ok=True)
    for foe in FOES:
        if not wanted or foe.__name__ in wanted:
            shot(foe.__name__, foe, OUT / f'{foe.__name__}.webp')
            print(foe.__name__, flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
