"""Paints every picture of the village board into styles/village/.

    pip install bpy opencv-python-headless scipy
    python tools/paint_village.py            # the ground, goods, scaffold and sails
    python tools/paint_village.py hall-3     # only names that start with this

The game's buildings and lands now come from painted sheets, see village_sheets.py.
Naming one here replaces it with the old 3D look.
"""
import json
import sys
import tempfile
from pathlib import Path

import paint_kit as kit
from paint_kit import (DEPTH, TAU, Matrix, Model, Vector, lamp, math, np, paint, pine, place, rand, reseed, shadow_floor, shoot, studio,
                       tree, tufts)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'styles' / 'village'
ROUGH = Path(tempfile.gettempdir()) / 'village-renders'


# ── HOUSE PARTS ───────────────────────────────────────
def stones(m, a, b, low, high, mat='stone', size=(1.15, .62), deep=.5, gap=None):
    """A wall of separate blocks from a to b."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    way = b - a
    turn = math.atan2(way.y, way.x)
    rows = max(1, round((high - low) / size[1]))
    tall = (high - low) / rows
    for row in range(rows):
        along = -rand(0, .6) * size[0]
        while along < way.length:
            wide = size[0] * rand(.7, 1.35)
            start, end = max(0, along), min(way.length, along + wide)
            along += wide
            if end - start < .15:
                continue
            middle = (start + end) / 2
            if gap and gap[0] < middle < gap[1] and low + row * tall < gap[2]:
                continue
            spot = a + way.normalized() * middle
            m.box(mat, (end - start - .05, deep * rand(.9, 1.2), tall - .05), place(spot.x, spot.y, low + row * tall, turn), .035)


def window(m, x, y, z, turn, w=1.1, h=1.5, frame='timber'):
    here = place(x, y, z, turn)
    m.box('window', (w, .08, h), here)
    for side in (-1, 1):
        m.box(frame, (.24, .34, h + .3), here @ place(side * (w / 2 + .06), -.04, -.15), .02)
    m.box(frame, (w + .6, .46, .24), here @ place(0, -.08, -.26), .02)
    m.box(frame, (w + .5, .4, .26), here @ place(0, -.06, h), .02)
    m.box(frame, (.1, .16, h), here @ place(0, -.06, 0))
    m.box(frame, (w, .16, .1), here @ place(0, -.06, h * .48))


def door(m, x, y, turn, w=1.7, h=2.7, mat='plank', z=0.0):
    here = place(x, y, z, turn)
    m.box('darkstone', (w + .1, .1, h), here)
    for k in range(4):
        m.box(mat, (w / 4 - .04, .2, h - .1 - abs(k - 1.5) * .16), here @ place((k - 1.5) * w / 4, -.1, 0), .015)
    for up in (.22, .68):
        m.box('iron', (w * .92, .1, .16), here @ place(0, -.24, h * up), .01)
    m.box('gold', (.18, .16, .18), here @ place(w * .3, -.28, h * .45))
    for side in (-1, 1):
        for k in range(4):
            m.box('stone', (.46, .5, h / 4 - .04), here @ place(side * (w / 2 + .2), -.08, k * h / 4), .04)
    for k in range(5):
        lean = (k - 2) * .42
        m.box('stone', (.62, .52, .5), here @ place(math.sin(lean) * w * .72, -.08, h - .28 + math.cos(lean) * .62 - .3, lean=lean), .03)
    m.box('stone', (w + 1.0, 1.0, .22), here @ place(0, -.5, 0), .05)


def slope(m, mat, length, depth, rise, where, curve=1.25, size=.72, thick=.17):
    """Shingles from the ridge down. Local y points down the slope, seen from above."""
    rows = max(3, int(math.hypot(depth, rise) / (size * .78)))
    high = lambda t: rise * (1 - t) ** curve
    for row in range(rows + 1):
        t = row / rows
        y, z = depth * t, high(min(1, t))
        ahead = max(0.0, t - .5 / rows)
        slant = math.atan2(high(ahead) - high(min(1, ahead + 1 / rows)), depth / rows)
        along = -length / 2 - rand(0, size)
        while along < length / 2:
            wide = size * rand(.75, 1.3)
            start, end = max(-length / 2, along), min(length / 2, along + wide)
            along += wide
            if end - start < .12:
                continue
            sag = .16 * math.cos(math.pi * (start + end) / 2 / length)
            m.box(mat, (end - start - .035, size * 1.5, thick * rand(.75, 1.4)),
                  where @ place((start + end) / 2, -y + rand(-.05, .05), z - sag, 0, slant + rand(0, .07), rand(-.04, .04)), .03)


def chimney(m, x, y, low, high, wide=1.5):
    rows = round((high - low) / .55)
    for row in range(rows):
        for side in range(4):
            here = place(x, y, low + row * .55, side * TAU / 4) @ place(0, -wide / 2 + .2, 0)
            shift = .2 if row % 2 else -.2
            for part in (-1, 1):
                m.box('stone', (wide / 2 - .04, .42, .5), here @ place(part * wide / 4 + shift * .5, 0, 0), .04)
    m.box('darkstone', (wide + .5, wide + .5, .35), place(x, y, high), .05)
    m.box('darkstone', (wide * .6, wide * .6, .7), place(x, y, high + .3), .03, .8)


def flag(m, x, y, low, high, mat, size=1.0):
    m.tube('timber', [(x, y, low), (x, y, high)], [.11, .07], 6)
    m.rock('gold', (.2, .2, .2), place(x, y, high + .1))
    points, faces = [], []
    for k in range(9):
        t = k / 8
        wave = math.sin(t * 6) * .25 * t
        points += [(x + t * 2.6 * size, y - wave, high - .15 - .12 * t - wave * .3), (x + t * 2.6 * size - (.5 * size if k == 8 else 0), y - wave, high - 1.7 * size - .1 * t + wave * .3)]
    for k in range(8):
        faces.append((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2))
    m.add(mat, points, faces, tint=[.5 + .4 * math.cos(k * .8) for k in range(8)])


def house(m, x, y, turn=.62, long=8.0, wide=6.0, tall=4.2, peak=4.4, wall='plaster', roof='blueroof', base=1.2, front='door', lights=(-.22, .22), door_mat='plank', up=0.0):
    """The gable looks to the lower left, the long side to the lower right."""
    old, m.at = m.at, m.at @ place(x, y, up, turn)
    l, w = long / 2, wide / 2
    blocks = 'stone' if wall in ('stone', 'plaster', 'paleplaster', 'plank', 'redplank') else wall
    inside = wall if wall in ('plaster', 'paleplaster', 'plank', 'redplank') else 'darkstone'
    m.box(inside, (long - .5, wide - .5, tall), place(), .0, tint=.5)
    # The gable ends are thin wedges under the roof.
    m.add(inside, [(-l + .25, -w + .2, tall - .1), (-l + .25, w - .2, tall - .1), (-l + .25, 0, tall + peak - .5), (l - .25, -w + .2, tall - .1), (l - .25, w - .2, tall - .1), (l - .25, 0, tall + peak - .5)],
          [(2, 1, 0), (3, 4, 5)], tint=.5)
    high = tall if wall in ('stone', 'darkstone') else base
    for a, b in (((-l, w), (-l, -w)), ((-l, -w), (l, -w)), ((l, -w), (l, w))):
        stones(m, a, b, 0, high, blocks, deep=.55)
    if high < tall:
        for a, b in (((-l, -w), (-l, w)), ((-l, -w), (l, -w)), ((l, -w), (l, w))):
            m.beam('timber', (*a, tall - .2), (*b, tall - .2), .42)
            m.beam('timber', (*a, high + .15), (*b, high + .15), .38)
        posts = [(-l, -w), (-l, w), (l, -w), (l, w), (-l, 0)] + [(-l + long * k / 3, -w) for k in (1, 2)]
        for px, py in posts:
            m.beam('timber', (px, py, high), (px, py, tall), .42)
        for s in (-1, 1):
            m.beam('timber', (-l - .02, s * w, high + .2), (-l - .02, s * w * .45, tall - .3), .26)
        if wall in ('plank', 'redplank'):
            for k in range(int(wide / .6)):
                m.box(wall, (.1, .55, tall - high), place(-l + .12, -w + .3 + k * .6, high), .02)
            for k in range(int(long / .6)):
                m.box(wall, (.55, .1, tall - high), place(-l + .3 + k * .6, -w + .12, high), .02)
    # Gable timbers.
    m.beam('timber', (-l - .02, 0, tall), (-l - .02, 0, tall + peak - .8), .36)
    m.beam('timber', (-l - .02, -w * .62, tall + .1), (-l - .02, 0, tall + peak * .52), .26)
    m.beam('timber', (-l - .02, w * .62, tall + .1), (-l - .02, 0, tall + peak * .52), .26)
    m.beam('timber', (-l - .05, -w, tall), (-l - .05, w, tall), .4)
    over = .75
    for side in (0, math.pi):
        slope(m, roof, long + 1.5, w + over, peak + .75, place(0, 0, tall - .55, side))
    m.beam('timber', (-l - 1.05, 0, tall + peak + .28), (l + .8, 0, tall + peak + .28), .42, .05)
    # Carved boards along the front edge of the roof.
    for s in (-1, 1):
        last = None
        for k in range(6):
            t = k / 5
            spot = (-l - .82, s * (w + over) * t, tall - .45 + (peak + .75) * (1 - t) ** 1.25)
            if last:
                m.beam('timber', last, spot, .26, .02, .46)
            last = spot
    if front == 'door':
        door(m, -l - .22, 0, -math.pi / 2, min(1.8, wide * .3), min(2.8, tall * .72), door_mat)
        if peak > 3:
            window(m, -l - .1, 0, tall + peak * .22, -math.pi / 2, .9, 1.1)
    for spot in lights:
        window(m, spot * long, -w - .2, max(high if high < tall else 0, tall * .38) + .1, 0, 1.15, min(1.5, tall * .36))
    m.at = old


def tower(m, x, y, r=2.0, tall=9.0, roof='blueroof', peak=5.0, mat='stone', lights=2, up=0.0):
    old, m.at = m.at, m.at @ place(x, y, up)
    m.tube('darkstone', [(0, 0, 0), (0, 0, tall)], [r - .15, r - .15], 12, tint=.5)
    rows = round(tall / .66)
    for row in range(rows):
        flare = 1 + .16 * max(0, 1 - row / 3) + (.14 if row >= rows - 2 else 0)
        count = round(TAU * r / 1.05)
        for k in range(count):
            turn = TAU * (k + (row % 2) / 2) / count
            m.box(mat, (TAU * r * flare / count - .05, .5, tall / rows - .05), place(math.cos(turn) * r * flare, math.sin(turn) * r * flare, row * tall / rows, turn + math.pi / 2), .04)
    wide, rows = r * 1.55, int(peak / .5)
    for row in range(rows):
        t = row / rows
        ring = wide * (1 - t) ** 1.25 + .08
        count = max(5, round(TAU * ring / .72))
        slant = math.atan2(peak / rows, max(.05, wide * ((1 - t) ** 1.25 - max(0, 1 - t - 1 / rows) ** 1.25)))
        for k in range(count):
            turn = TAU * (k + (row % 2) / 2) / count
            m.box(roof, (TAU * ring / count * 1.02, .95, .17), place(math.cos(turn) * ring, math.sin(turn) * ring, tall - .1 + peak * t, turn + math.pi / 2, slant + rand(0, .07)), .03)
    m.tube('gold', [(0, 0, tall + peak - .5), (0, 0, tall + peak + .8)], [.22, .04], 6)
    for k in range(lights):
        turn = (-2.0, -1.0, -1.5)[k % 3]
        window(m, math.cos(turn) * (r + .12), math.sin(turn) * (r + .12), tall * (.62 if k % 2 == 0 else .3), turn + math.pi / 2, .75, 1.4, 'stone')
    m.at = old


# ── THINGS LYING AROUND ───────────────────────────────
def barrel(m, x, y, s=1.0):
    for k in range(10):
        turn = TAU * k / 10
        m.tube('plank', [(x + math.cos(turn) * r * s, y + math.sin(turn) * r * s, z * s) for r, z in ((.55, 0), (.72, .75), (.55, 1.5))], [.24 * s] * 3, 4)
    m.tube('plank', [(x, y, 0), (x, y, 1.42 * s)], [.6 * s, .6 * s], 10)
    for z, r in ((.35, .9), (1.15, .9)):
        m.tube('iron', [(x, y, z * s), (x, y, (z + .16) * s)], [r * s, r * s], 12)


def crate(m, x, y, s=1.5, turn=.3, z=0.0):
    old, m.at = m.at, m.at @ place(x, y, z, turn)
    m.box('plank', (s, s, s), place(), 0, tint=.3)
    for a in (-1, 1):
        for b in (-1, 1):
            m.beam('timber', (a * s / 2, b * s / 2, 0), (a * s / 2, b * s / 2, s), .24)
            m.beam('timber', (a * s / 2, b * s / 2 * -1, s * (a > 0)), (a * s / 2, b * s / 2, s * (a > 0)), .2)
        m.beam('timber', (-s / 2, -s / 2, s * (a > 0)), (s / 2, -s / 2, s * (a > 0)), .22)
        m.beam('timber', (-s / 2, a * s / 2, s), (s / 2, a * s / 2, s), .22)
    m.beam('timber', (-s / 2, -s / 2, .1), (s / 2, -s / 2, s), .2)
    m.at = old


def fence(m, points, tall=1.4):
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        steps = max(1, round(math.hypot(bx - ax, by - ay) / 1.5))
        for k in range(steps + 1):
            x, y = ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps
            m.box('plank', (.3, .3, tall * rand(.9, 1.2)), place(x, y, 0, rand(-.2, .2), rand(-.06, .06), rand(-.06, .06)), .02, .8)
        for z in (.45, .95):
            m.beam('plank', (ax, ay, tall * z * .8 + rand(-.05, .05)), (bx, by, tall * z * .8 + rand(-.05, .05)), .17)


def lantern(m, x, y, z=3.2, post=True):
    if post:
        m.tube('timber', [(x, y, 0), (x, y, z + .5)], [.17, .13], 6)
        m.beam('timber', (x, y, z + .35), (x + .9, y, z + .5), .14)
        x += .8
    m.box('ember', (.34, .34, .5), place(x, y, z - .5))
    m.box('iron', (.55, .55, .14), place(x, y, z - .62))
    m.box('iron', (.6, .6, .3), place(x, y, z), 0, .3)
    lamp(x, y - .7, z - .3, power=45)


def dirt(m, rx, ry, x=0, y=0, count=26):
    """A trodden patch with stones, so that nothing floats on the grass."""
    m.patch(x, y, rx, ry)
    for _ in range(count):
        turn, far = rand(0, TAU), rand(.65, 1.05)
        m.rock('rock', (rand(.15, .45), rand(.15, .4), rand(.1, .3)), place(x + math.cos(turn) * rx * far, y + math.sin(turn) * ry * far, .05, rand(0, 6)), 9)
    tufts(m, [(x + math.cos(t) * rx * k, y + math.sin(t) * ry * k, 0) for t, k in ((rand(0, TAU), rand(.8, 1.12)) for _ in range(count))], .8)


# ── BUILDINGS ─────────────────────────────────────────
def hall(m, level):
    dirt(m, 10.5, 7.5)
    grand = level > 1
    if level > 2:
        tower(m, -7.6, 1.2, 1.9, 9.6 if level > 3 else 8.4, lights=1)
        flag(m, -7.6, 1.2, 14, 17.2 if level > 3 else 16, 'goldcloth', .8)
    house(m, .4, .6, .55, 9.6 + level * .3, 7.0, 5.4 + (level > 2) * .6, 5.6, 'stone' if grand else 'plaster', 'blueroof')
    if grand:
        tower(m, 7.4, .2, 2.0, 8.2 + level * .5, lights=2)
        flag(m, 7.4, .2, 13, 16.2 + level * .5, 'redcloth', .85)
    else:
        flag(m, -4.4, -2.4, 8, 14.4, 'redcloth', .9)
    if level > 3:
        tower(m, 1.8, 4.6, 1.7, 11.6, peak=4.6, lights=1)
        flag(m, 1.8, 4.6, 15.6, 18.4, 'goldcloth', .7)
    if level > 4:
        for x, y in ((-8.6, -3.6), (-1.8, -7.0)):
            m.box('stone', (1.7, 1.7, 1.3), place(x, y, 0, .5), .05, .85)
            m.box('darkstone', (1.2, 1.2, .4), place(x, y, 1.3, .5), .04)
            m.crystal('sapphire', (.55, 2.3), place(x, y, 1.6))
            lamp(x, y - 1, 3.4, '#5aa8ff', 70)
    lantern(m, -6.6, -4.4)
    crate(m, 4.6, -5.4), barrel(m, 6.2, -4.6)


def farm(m, level):
    dirt(m, 6.5, 5, 4.5, 1)
    dirt(m, 6.5, 4.6, -6, -3.4, count=8)
    for row in range(4):
        y = -.4 - row * 1.8
        m.tube('soil', [(-11.4 + row * .5, y, 0), (-6, y + .1, .05), (-1.2 + row * .2, y, 0)], [.5, .55, .5], 7, jitter=.15)
        tufts(m, [(-11 + row * .5 + k * .62, y + rand(-.2, .2), .3) for k in range(16)], 1.9, 'wheat', 6, .3)
    house(m, 5.4, 1.4, .55, 7.6, 5.8, 4.4, 4.4, 'redplank', 'brownroof', .7, lights=(.1,))
    fence(m, [(-12, -7.6), (-1.0, -7.6), (.4, -5.2)])
    m.tube('straw', [(8.6, -4.6, .9), (10.4, -4.2, .9)], [1, 1], 10, jitter=.06)
    if level > 1:
        # The sails turn on the board, so they are a picture of their own.
        x, y = -5.4, 3.4
        dirt(m, 3.4, 2.4, x, y, count=6)
        for row in range(12):
            r = 2.5 - row * .1
            count = round(r * 5.4)
            for k in range(count):
                turn = TAU * (k + row % 2 / 2) / count
                m.box('paleplaster' if row > 3 else 'stone', (TAU * r / count, .5, .72), place(x + math.cos(turn) * r, y + math.sin(turn) * r, row * .7, turn + math.pi / 2), .04)
        m.tube('darkstone', [(x, y, 0), (x, y, 8.4)], [2.3, 1.3], 10)
        for row in range(6):
            ring = 2.1 * (1 - row / 6) + .1
            count = max(5, round(ring * 8))
            for k in range(count):
                turn = TAU * (k + row % 2 / 2) / count
                m.box('redroof', (TAU * ring / count, .9, .17), place(x + math.cos(turn) * ring, y + math.sin(turn) * ring, 8.3 + row * .45, turn + math.pi / 2, .85), .03)
        window(m, x + .2, y - 2.2, 4.3, 0, .8, 1.1)
        m.beam('timber', (x, y - 1.2, 7.6), (x, y - 2.9, 7.6), .4)


def sails(m, level):
    for k in range(4):
        old, m.at = m.at, place(0, 0, 0, 0, 0, k * TAU / 4 + .3)
        m.beam('timber', (0, 0, 0), (0, 0, 5.8), .3)
        for side in (.25, .85, 1.45):
            m.beam('timber', (side, 0, 1.3), (side, 0, 5.6), .12)
        for step in range(6):
            m.beam('timber', (0, -.05, 1.3 + step * .86), (1.5, -.05, 1.3 + step * .86), .12)
        m.box('cream', (1.35, .06, 4.3), place(.8, .1, 1.3), .03)
        m.at = old
    m.rock('iron', (.5, .5, .5), place(0, -.3, 0))


def lodge(m, level):
    dirt(m, 9, 6)
    if level > 1:
        house(m, 4.6, 3.6, .55, 6.6, 5.6, 7.2, 4.2, 'plaster', 'greenroof', 2.6, front='')
    chimney(m, 6.6 if level > 1 else 3.4, 3.4 if level > 1 else 2.2, 5, 13.6 if level > 1 else 10.6)
    house(m, -.8, .2, .55, 8.8, 6.6, 4.8, 5.0, 'plaster', 'greenroof', 1.3, lights=(-.3, 0, .3))
    m.beam('timber', (-7.2, -3.4, 0), (-7.2, -3.4, 5.6), .36)
    m.beam('timber', (-7.3, -3.4, 5.2), (-4.9, -3.4, 5.2), .28)
    m.box('plank', (2.0, .24, 1.5), place(-5.9, -3.4, 3.3), .03)
    m.box('gold', (.6, .2, .8), place(-6.0, -3.6, 3.6), .02)
    lantern(m, 2.8, -5.6)
    barrel(m, 6.6, -3.2), barrel(m, 8.2, -2.6), barrel(m, 7.6, -4.4, .9)


def prospector(m, level):
    dirt(m, 9, 6)
    house(m, -.6, .6, .55, 8.4, 6.4, 4.8, 5.0, 'paleplaster', 'purpleroof', 1.4)
    m.crystal('sapphire', (.6, 1.8), place(-5.6, -3.0, 5.4, 0, -.5, -.4))
    spots = [(7.6, -2.4, .9, 4.2, .15, 'amethyst'), (8.8, -3.4, .6, 2.6, .5, 'ruby'), (6.6, -3.6, .5, 2.2, -.3, 'amethyst')]
    if level > 1:
        spots += [(-7.8, -.6, 1.0, 5.2, -.15, 'emerald'), (-9.0, -1.6, .65, 3.0, -.5, 'topaz'), (-7.4, -2.8, .55, 2.2, .1, 'emerald'),
                  (4.8, 4.2, 1.2, 9.5, .12, 'amethyst'), (6.6, 3.6, .8, 6.5, .35, 'sapphire')]
    for x, y, r, h, lean, gem in spots:
        m.crystal(gem, (r, h), place(x, y, 0, rand(0, 1), 0, lean))
        m.rock('rock', (1.2, 1, .7), place(x, y - .3, .1, rand(0, 6)))
    lamp(7.4, -5, 2.4, '#b060ff', 90)
    if level > 1:
        lamp(-8.2, -3.8, 2.4, '#40ff90', 70)


def smithy(m, level):
    dirt(m, 9.4, 6)
    chimney(m, 4.4, 2.6, 4, 13.2, 2.3)
    lamp(4.4, 1.6, 15.2, '#ff7a20', 90)
    house(m, -.4, .8, .55, 8.8, 6.6, 4.8, 4.2, 'darkstone', 'greyroof', front='', lights=(.26,))
    # The forge is an open arch in the gable.
    old, m.at = m.at, m.at @ place(-.4, .8, 0, .55) @ place(-4.75, 0, 0, -math.pi / 2)
    m.box('fire', (2.6, .1, 1.5), place(0, 0, .5))
    m.hull('ember', [(-.9, -.2, .3), (.9, -.2, .3), (0, -.3, 1.7), (.4, -.5, .3), (-.4, -.5, .3)])
    for k in range(9):
        turn = math.pi * k / 8
        m.box('stone', (.8, 1.1, .7), place(math.cos(turn) * 1.8, -.3, .9 + math.sin(turn) * 1.7, 0, 0, math.pi / 2 - turn), .05)
    for side in (-1, 1):
        for k in range(2):
            m.box('stone', (.9, 1.1, .6), place(side * 1.8, -.3, k * .6), .05)
    m.at = old
    lamp(-6.6, -4.0, 1.8, '#ff6a14', 260)
    # Anvil on a stump.
    m.tube('bark', [(5.6, -4.4, 0), (5.6, -4.4, 1.3)], [.95, .8], 9, jitter=.08)
    m.box('iron', (1.0, .8, .5), place(5.6, -4.4, 1.3), .02, .7)
    m.box('iron', (2.1, .95, .5), place(5.6, -4.4, 1.8), .02)
    m.hull('iron', [(4.6, -4.8, 1.8), (4.6, -4.0, 1.8), (4.6, -4.8, 2.3), (4.6, -4.0, 2.3), (3.5, -4.4, 2.25)])
    barrel(m, 8.0, -2.8)
    if level > 1:
        flag(m, 5.6, -1.0, 4, 11.4, 'orangecloth', .8)
        m.beam('timber', (-9.6, -1.4, 2.2), (-6.6, -2.8, 2.2), .24)
        for k in range(4):
            x, y = -9.3 + k * .75, -1.6 - k * .36
            m.beam('timber', (x, y, 2.1), (x - .1, y - .35, 3.0), .16)
            m.hull('iron', [(x - .2, y - .5, 0), (x + .02, y - .45, 0), (x - .28, y - .4, 2.1), (x + .12, y - .4, 2.1), (x - .05, y - .3, 2.1), (x - .05, y - .7, -.05)])
        for x in (-9.6, -6.6):
            m.beam('timber', (x, -1.4 - (x + 9.6) * .47, 0), (x, -1.4 - (x + 9.6) * .47, 2.5), .26)


def tannery(m, level):
    dirt(m, 9.4, 5.6)
    house(m, 3.0, 1.0, .55, 7.4, 5.8, 4.4, 4.4, 'plank', 'brownroof', 1.0, lights=(.16,))
    for x, y in ((-9.6, -2.6), (-6.1, -3.1), (-2.6, -3.6)):
        m.beam('timber', (x, y, 0), (x, y, 5.2), .3)
    m.beam('timber', (-10, -2.5, 4.8), (-2.2, -3.7, 4.8), .28)
    for k, mat in enumerate(('hide', 'palehide')):
        x, y = -7.9 + k * 3.5, -2.95 - k * .5
        shape = [(-1.0, 4.6), (-.3, 4.4), (.3, 4.4), (1.0, 4.6), (1.4, 3.6), (.95, 3.1), (1.0, 2.0), (1.35, 1.1), (.6, 1.35), (0, .8), (-.6, 1.35), (-1.35, 1.1), (-1.0, 2.0), (-.95, 3.1), (-1.4, 3.6)]
        points = [(x, y - .3, 2.8)] + [(x + a, y - .1 - .16 * math.sin(b * 2), b) for a, b in shape]
        m.add(mat, points, [(0, (i + 1) % 15 + 1, i + 1) for i in range(15)], tint=[.5 + .22 * math.sin(i * 1.7) for i in range(15)])
    barrel(m, 7.8, -3.4), barrel(m, 9.2, -2.4), crate(m, -.2, -5.0, 1.2)


def scriptorium(m, level):
    dirt(m, 9.4, 6)
    tower(m, 3.8, 1.6, 2.4, 10.6, 'tealroof', 5.6, lights=3)
    house(m, -2.6, .2, .55, 7.0, 5.6, 4.4, 4.6, 'paleplaster', 'tealroof', 1.3, lights=(.05,))
    if level > 1:
        tower(m, 8.6, -.2, 1.8, 5.8, 'tealroof', .1, lights=1)
        dome = [(math.cos(TAU * k / 12) * math.cos(a) * 2.2, math.sin(TAU * k / 12) * math.cos(a) * 2.2, math.sin(a) * 2.2) for a in (0, .4, .8, 1.2) for k in range(12)]
        m.hull('gold', dome, place(8.6, -.2, 5.9))
        m.tube('iron', [(8.2, -.6, 7.2), (10.6, -2.4, 9.4)], [.5, .62], 10)
        m.tube('gold', [(10.5, -2.33, 9.3), (10.7, -2.48, 9.5)], [.75, .75], 10)
    # An open book on a stand.
    m.box('timber', (1.0, .8, 1.5), place(-7.6, -4.0, 0, .3), .03, .7)
    for side in (-1, 1):
        m.box('cream', (1.3, 1.5, .22), place(-7.6 + side * .62, -4.0 + side * .19, 1.6, .3, .35, side * .28), .02)
    m.crystal('sapphire', (.3, 1.0), place(5.6, -4.4, 1.0))
    m.box('stone', (1.1, 1.1, 1), place(5.6, -4.4, 0), .05, .8)
    lamp(5.6, -5.4, 2.4, '#50e0ff', 60)


def infirmary(m, level):
    dirt(m, 9, 5.6)
    chimney(m, 3.0, 2.4, 5, 10.8)
    house(m, -.6, .6, .55, 8.4, 6.4, 4.6, 4.8, 'paleplaster', 'mintroof', 1.2, door_mat='greenroof')
    # The healer's sign: a red cross on a hanging board.
    m.beam('timber', (-7.6, -3.0, 0), (-7.6, -3.0, 5.4), .32)
    m.beam('timber', (-7.7, -3.0, 5.1), (-5.4, -3.0, 5.1), .26)
    m.box('cream', (1.8, .22, 1.8), place(-6.4, -3.0, 2.9), .02)
    m.box('redcloth', (.42, .2, 1.4), place(-6.4, -3.15, 3.1), .01, tint=.8)
    m.box('redcloth', (1.3, .2, .42), place(-6.4, -3.15, 3.6), .01, tint=.8)
    for k in range(9):
        x, y = 4.0 + k * .62, -4.8 + k * .3
        tufts(m, [(x, y, 0)], 1.1, 'leaf', 9)
        m.rock(('redcloth', 'cream', 'purpleroof')[k % 3], (.2, .2, .18), place(x, y - .1, 1.1), 8, tint=.9)
    fence(m, [(3.4, -5.7), (9.6, -2.8)], 1.0)
    lantern(m, 1.4, -5.4)


def yard(m, level):
    dirt(m, 9.8, 6.4)
    fence(m, [(-9.2, 3.8), (2.0, 4.6)], 2.0)
    house(m, 5.0, 2.4, .55, 5.6, 4.8, 3.6, 3.6, 'plank', 'redroof', .9, lights=(.1,))
    for x, y in ((-6.4, -1.4), (-2.4, -2.4)):
        m.beam('timber', (x, y, 0), (x, y, 4.8), .36)
        m.beam('timber', (x - 1.8, y - .1, 3.4), (x + 1.8, y - .1, 3.4), .3)
        m.tube('straw', [(x, y - .1, 1.4), (x, y - .1, 2.4), (x, y - .1, 3.6)], [.75, .95, .6], 9, jitter=.1)
        m.rock('straw', (.65, .6, .7), place(x, y - .1, 4.6), 16)
        for z in (1.8, 3.0):
            m.tube('bark', [(x, y - .1, z), (x, y - .1, z + .16)], [1.0, .95], 9)
        m.tube('iron', [(x, y - .1, 4.7), (x, y - .1, 5.3), (x, y - .1, 5.6)], [.82, .6, .1], 9)
    for r, mat, d in ((1.9, 'straw', 0), (1.6, 'cream', .12), (1.15, 'redcloth', .2), (.72, 'cream', .27), (.32, 'redcloth', .34)):
        m.tube(mat, [(6.6, -3.6 - d, 2.1), (6.6, -3.9 - d, 2.15)], [r, r], 16, tint=.7)
    m.beam('timber', (5.4, -3.4, 0), (6.6, -3.2, 4.2), .24), m.beam('timber', (7.8, -3.4, 0), (6.6, -3.2, 4.2), .24)
    m.beam('timber', (6.9, -5.4, 2.6), (6.7, -3.8, 2.2), .1)
    flag(m, -8.8, -2.6, 0, 8.8, 'redcloth', 1.0)


def market(m, level):
    dirt(m, 9.6, 5)
    fruit = (('redcloth', 'orangecloth', 'purpleroof'), ('leaf', 'goldcloth', 'orangecloth'))
    for side, cloth in ((-1, 'redcloth'), (1, 'bluecloth')):
        x, y = side * 4.4, .4 - side * .5
        for a in (-3, 3):
            for b, h in ((-1.6, 4.4), (1.6, 6.0)):
                m.beam('timber', (x + a, y + b, 0), (x + a, y + b, h), .28)
        for k in range(8):
            u, v = x - 3.6 + k * .9, x - 3.6 + (k + 1) * .9
            sag = lambda t: -.25 * math.sin(math.pi * t)
            rows = [(y + 2.0 - 4.4 * t, 6.4 - 2.0 * t + sag(t)) for t in (0, .33, .66, 1)] + [(y - 2.45, 3.7)]
            points = [(p, q, z - (.25 if p == (u + v) / 2 else 0)) for q, z in rows for p in (u, v)]
            m.add(cloth if k % 2 else 'cream', points, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(4)], tint=[.75, .65, .55, .3])
        m.box('plank', (6.2, 2.4, 1.7), place(x, y - 1.1), .03)
        for k in range(8):
            m.box('timber', (.7, .14, 1.6), place(x - 2.7 + k * .78, y - 2.35, .05), .02)
        for k in range(3):
            bx = x - 2 + k * 2
            m.box('timber', (1.8, 1.7, .4), place(bx, y - 1.2, 1.7), .03)
            for _ in range(11):
                m.rock(fruit[side > 0][k], (.32, .32, .32), place(bx + rand(-.65, .65), y - 1.2 + rand(-.6, .6), 2.2 + rand(0, .25)), 12, tint=rand(.5, 1))
        lamp(x, y - 1.4, 4.0, power=80)
    crate(m, 9.2, -2.6), crate(m, 8.6, -3.8, 1.1), barrel(m, 0, -2.4), crate(m, -9.0, -2.2, 1.3)


def lot(m, level):
    dirt(m, 8, 5, count=34)
    corners = [(-6, -3), (6, -3), (6, 3), (-6, 3)]
    for k, (x, y) in enumerate(corners):
        m.beam('plank', (x, y, 0), (x + rand(-.2, .2), y, 2.2), .36)
        a, b = Vector((x, y, 1.6)), Vector((*corners[(k + 1) % 4], 1.6))
        m.tube('straw', [a.lerp(b, t) - Vector((0, 0, .55 * math.sin(math.pi * t))) for t in (0, .2, .4, .6, .8, 1)], [.09] * 6, 5)
    stones(m, (-3.4, 1.4), (1.0, 1.4), 0, .6), stones(m, (-3.4, -1.0), (-3.4, 1.4), 0, .6)
    for k in range(4):
        m.beam('plank', (1.6, -1.4 + k * .4, .15 + (k % 2) * .25), (5.2, -1.0 + k * .4, .15 + (k % 2) * .25), .34)


def scaffold(m, level):
    posts = [(x, y) for y in (-4.6, -2.6) for x in (-7, -.2, 6.6)]
    for x, y in posts:
        m.beam('plank', (x, y, 0), (x + rand(-.1, .1), y, 9.6 if x < 0 else 8.4), .3)
    for z in (2.9, 6.2):
        for y in (-4.6, -2.6):
            m.beam('plank', (-7.6, y, z), (7.2, y, z + rand(-.1, .1)), .24)
        for k in range(4):
            m.beam('plank', (-7.4, -4.4 + k * .52, z + .2), (7.0, -4.4 + k * .52, z + .2), .48, deep=.12)
    m.beam('plank', (-7, -4.8, .2), (-.2, -4.8, 6), .2), m.beam('plank', (6.6, -4.8, .2), (-.2, -4.8, 6), .2)
    for x in (2.2, 3.4):
        m.beam('plank', (x, -6.6, 0), (x, -4.9, 6.8), .2)
    for k in range(7):
        m.beam('plank', (2.1, -6.4 + k * .23, .8 + k * .9), (3.5, -6.4 + k * .23, .8 + k * .9), .16)
    crate(m, -4.6, -6.4), crate(m, -2.8, -6.6, 1.2)


# ── THE LAND ──────────────────────────────────────────
# A round token covers the middle of a place while there is work, so the
# landmarks stand around it: tall things behind, low things in front.
def around(count, rx, ry, hole=4.6, near=2.3):
    spots = []
    for _ in range(900):
        turn, far = rand(0, TAU), math.sqrt(rand())
        x, y = math.cos(turn) * rx * far, math.sin(turn) * ry * far / DEPTH
        if math.hypot(x, y * DEPTH * 1.3) < hole or any(math.hypot(x - a, (y - b) * .8) < near for a, b in spots):
            continue
        spots.append((x, y))
        if len(spots) == count:
            break
    return sorted(spots, key=lambda spot: -spot[1])


def brush_wood(m, count, rx, ry):
    tufts(m, [(math.cos(t) * rx * k, math.sin(t) * ry * k / DEPTH, 0) for t, k in ((rand(0, TAU), math.sqrt(rand())) for _ in range(count))], 1.0)


def forest(m, kind):
    for x, y in around(24, 12.6, 6.6, 4.8, 2.3):
        roll = rand()
        if roll < (.72 if kind == 1 else .45):
            pine(m, x, y, rand(6.5, 10.5) * (.8 if y < 0 else 1))
        else:
            tree(m, x, y, rand(5.4, 7.6) * (.82 if y < 0 else 1), mat='autumn' if roll > .9 else 'leaf')
    brush_wood(m, 110, 13, 7)
    for x, y in around(9, 12, 6, 4, 2):
        m.rock('rock', (rand(.5, 1), rand(.5, .9), rand(.4, .8)), place(x, y, .1, rand(0, 6)))
    # A felled trunk and a stump show that people work here.
    m.tube('bark', [(-7.6, -6.6, .6), (-3.4, -7.6, .6)], [.6, .5], 9, jitter=.08)
    m.tube('bark', [(4.4, -7.2, 0), (4.4, -7.2, 1.0)], [.95, .8], 9, jitter=.1)
    m.tube('straw', [(4.4, -7.2, 1.0), (4.4, -7.2, 1.03)], [.72, .72], 9, tint=.9)


def crag(m, x, y, wide, tall, snow=True):
    """A mountain cut into facets."""
    size = 90
    ax = np.linspace(-1.3, 1.3, size)
    gx, gy = np.meshgrid(ax, ax)
    height, facet = np.zeros_like(gx), np.zeros(gx.shape, int)
    for k in range(30):
        far = 0 if k == 0 else rand(.1, .85)
        turn, spin = rand(0, TAU), rand(0, TAU)
        cx, cy = math.cos(turn) * far, math.sin(turn) * far * .8
        top = 1 if k == 0 else (1 - far * .9) * rand(.6, 1.0)
        sides = np.stack([(gx - cx) * math.cos(spin + TAU * j / 5) + (gy - cy) * math.sin(spin + TAU * j / 5) for j in range(5)])
        level = top - sides.max(0) * rand(1.3, 2.0)
        facet = np.where(level > height, k * 5 + sides.argmax(0), facet)
        height = np.maximum(height, level)
    points = np.column_stack([gx.ravel() * wide + x, gy.ravel() * wide * .8 + y, height.ravel() * tall - .1])
    tone = kit.rng.uniform(.15, .85, 200)
    parts = {'rock': ([], []), 'snow': ([], [])}
    for j in range(size - 1):
        for i in range(size - 1):
            a, b, c, d = j * size + i, j * size + i + 1, (j + 1) * size + i + 1, (j + 1) * size + i
            for tri in ((a, b, c), (a, c, d)):
                level = points[list(tri), 2].mean() / tall
                if level < .004:
                    continue
                shade = tone[facet[j, i]]
                white = snow and level > .42 + shade * .34 + .04 * math.sin(points[a][0] * 5) * math.cos(points[a][1] * 4)
                faces, tints = parts['snow' if white else 'rock']
                faces.append(tri)
                tints.append(shade)
    for mat, (faces, tints) in parts.items():
        if faces:
            m.add(mat, points, faces, tint=tints)


def hills(m, kind):
    dirt(m, 13, 8.5, 0, -1, count=40)
    crag(m, -6.6 if kind == 1 else 6.6, 5.4, 6.4, 10.5)
    crag(m, 6.0 if kind == 1 else -6.0, 6.6, 7.0, 13)
    crag(m, 0, 7.4, 5, 7.5, False)
    # A timbered mine mouth with a glow inside, and a cart on rails.
    x, y = (-9.2, -2.6) if kind == 1 else (9.0, -2.2)
    for k in range(9):
        turn = math.pi * k / 8
        m.rock('rock', (1.4, 1.3, 1.2), place(x + math.cos(turn) * 2.8, y + 1.4, .7 + math.sin(turn) * 3.0, rand(0, 6)))
    m.box('soil', (4.4, .2, 3.4), place(x, y + 1.2, 0), tint=0)
    for side in (-1.5, 1.5):
        m.beam('timber', (x + side * 1.1, y, 0), (x + side, y, 3.3), .5)
    m.beam('timber', (x - 2.2, y - .05, 3.4), (x + 2.2, y - .05, 3.4), .55)
    lamp(x, y - .2, 2.4, power=60)
    m.box('ember', (.3, .3, .45), place(x + .9, y - .3, 2.4))
    for side in (-.5, .5):
        m.beam('iron', (x + side, y + .5, .12), (x + side * 1.4 + 1.2, y - 4.6, .12), .12)
    for k in range(6):
        m.beam('plank', (x - .9 + k * .2, y - k * .8, .05), (x + .9 + k * .26, y - k * .8, .05), .22)
    m.box('iron', (1.8, 1.6, 1.2), place(x + .7, y - 3.0, .5, .2), .03, 1.2)
    for _ in range(9):
        m.rock('gold' if kind == 1 else 'rock', (.4, .4, .35), place(x + .7 + rand(-.6, .6), y - 3.0 + rand(-.5, .5), 1.7 + rand(0, .3)), 9)
    for px, py in around(17, 12.6, 6.4, 5, 2.0):
        if py < 3:
            m.rock('rock', (rand(.6, 1.5), rand(.6, 1.3), rand(.5, 1.3)), place(px, py, .2, rand(0, 6)))
    side = 1 if kind == 1 else -1
    for k, gem in enumerate(('sapphire', 'amethyst', 'sapphire')):
        m.crystal(gem, (.42, rand(1.4, 2.4)), place(side * (9.6 + k * .8), -4.6 - k * .5, 0, 0, 0, (k - 1) * .4))
    for px in (-12.4, 11.8, 13):
        pine(m, px * side, rand(-1, 3), rand(5, 7))


def lake(m, kind):
    ring = [(math.cos(TAU * k / 60), math.sin(TAU * k / 60)) for k in range(60)]
    edge = [1 + .07 * math.sin(2 * TAU * k / 60 + kind) + .05 * math.sin(5 * TAU * k / 60 + kind) for k in range(60)]
    shape = lambda grow, z: [(x * 11.4 * e * grow, y * 5.4 / DEPTH * e * grow, z) for (x, y), e in zip(ring, edge)]
    outer, inner = shape(1.1, .02), shape(.97, .3)
    m.add('soil', outer + inner, [(k, (k + 1) % 60, 60 + (k + 1) % 60, 60 + k) for k in range(60)], tint=[rand(.4, .8) for _ in range(60)])
    rings = np.concatenate([shape(1 - k / 15, .24) for k in range(15)])
    m.add('water', rings, [(k * 60 + i, k * 60 + (i + 1) % 60, k * 60 + 60 + (i + 1) % 60, k * 60 + 60 + i) for k in range(14) for i in range(60)],
          tint=[max(0, 1 - k / 7) for k in range(14) for _ in range(60)])
    for k in range(60):
        if rand() < .75:
            x, y, _ = shape(rand(.99, 1.08), 0)[k]
            size = rand(.35, 1.1)
            m.rock('rock', (size, size * .9, size * .7), place(x, y, .15, rand(0, 6)))
    for k in (4, 7, 24, 26, 28, 33, 50, 53):
        x, y, _ = shape(.95, 0)[k]
        tufts(m, [(x + rand(-.7, .7), y + rand(-.5, .5), .1) for _ in range(5)], 2.7, 'leaf', 6)
    for _ in range(12):
        turn, far = rand(0, TAU), rand(.55, .85)
        x, y, r = math.cos(turn) * 10 * far, math.sin(turn) * 7 * far, rand(.4, .75)
        m.add('leaf', [(x, y, .3)] + [(x + math.cos(.5 + k * .5) * r, y + math.sin(.5 + k * .5) * r, .3) for k in range(12)], [(0, k + 1, k + 2) for k in range(11)], tint=rand(.5, .9))
    # A small pier, and in the far lands the bones of a ship.
    for k in range(8):
        m.box('plank', (.62, 2.2, .18), place(-12.2 + k * .68, -3.8 + k * .1, 1.0), .04)
    for k in (0, 3, 7):
        for side in (-1, 1):
            m.beam('timber', (-12.2 + k * .68, -3.8 + side + k * .1, -.3), (-12.2 + k * .68, -3.8 + side + k * .1, 1.9), .28)
    if kind == 2:
        for k in range(6):
            lean = .5 + k * .05
            m.tube('timber', [(4.6 + k, 2.4 + k * .3, 0), (4.0 + k, 1.4 + k * .3, 1.6), (4.2 + k, .9 + k * .3, 3.4 - abs(k - 2.5) * .4)], [.26, .22, .12], 6)
        m.beam('timber', (4.0, 2.6, .5), (11, 4.4, .8), .5)
        m.beam('timber', (6.6, 3.0, 0), (8.6, 3.0, 8), .36), m.beam('timber', (6.4, 2.9, 5.6), (10.0, 2.9, 5.0), .22)
        m.add('cream', [(6.9, 2.8, 5.5), (9.6, 2.8, 5.1), (9.2, 2.6, 2.6), (8.5, 2.6, 3.3), (7.9, 2.5, 2.4), (7.4, 2.6, 3.2)], [(0, 1, 2, 3, 4, 5)], tint=.3)
    pine(m, 12.0, 3.6, 8.5), pine(m, 13.4, 1.4, 6), tree(m, -11.4, 5.4, 7)
    brush_wood(m, 26, 14, 7.6)


def plains(m, kind):
    dirt(m, 12.6, 8.8, 0, 0, count=22)
    for row in range(7):
        y = 7.2 - row * 2.2
        half = 11 * math.sqrt(max(.1, 1 - (y / 11) ** 2))
        path = [(-half + k * half / 5, y + .5 * math.sin(k * .7 + kind), .02) for k in range(11)]
        m.tube('soil', path, [.55] * 11, 6, jitter=.12)
        spots = [(-half + k * .62, y + .5 * math.sin((k * .62) / half * 5 * .7 + kind) + rand(-.25, .25), .3) for k in range(int(half * 2 / .62))]
        tufts(m, [s for s in spots if not (abs(s[0]) < 4 and s[1] < -4)], 2.1 if y > 0 else 1.6, 'wheat', 8, .34)
    fence(m, [(-13.4, 2), (-12.6, 7), (-8, 9.8), (-2, 10.6)], 1.8)
    # A scarecrow on one side, a hay cart on the other.
    x = -10.6 if kind == 1 else 10.6
    m.beam('timber', (x, 4.4, 0), (x, 4.4, 6.2), .3), m.beam('timber', (x - 1.8, 4.3, 4.3), (x + 1.8, 4.3, 4.3), .24)
    m.hull('hide', [(x - 1.7, 4.1, 4.5), (x + 1.7, 4.1, 4.5), (x - 1.6, 4.2, 3.6), (x + 1.6, 4.2, 3.7), (x - .8, 4, 2.2), (x + .8, 4, 2.0), (x, 3.6, 3.4)])
    m.rock('straw', (.7, .65, .75), place(x, 4.2, 5.6), 16)
    m.tube('bark', [(x, 4.2, 6.0), (x, 4.2, 6.15), (x, 4.2, 7.3)], [1.35, .75, .1], 9)
    m.tube('straw', [(-x * .86 - 1.1, -6.4, 1.1), (-x * .86 + 1.1, -6.0, 1.1)], [1.2, 1.2], 12, jitter=.06)
    m.tube('straw', [(-x * .86 + 1.6, -8.0, 1), (-x * .86 + 3.4, -7.6, 1)], [1.05, 1.05], 12, jitter=.06)
    tree(m, 11.4 if kind == 1 else -11, 8, 7.4, mat='autumn')
    brush_wood(m, 40, 14, 8)


def column(m, x, y, tall, r=1.0):
    m.box('stone', (r * 2.9, r * 2.9, .6), place(x, y, 0, .2), .06)
    for k in range(round(tall / 1.5)):
        shift = rand(-.08, .08)
        m.tube('stone', [(x + shift, y, .6 + k * 1.5), (x + shift, y, 2.05 + k * 1.5)], [r * rand(.93, 1.02)] * 2, 10, jitter=.05)
    return .6 + round(tall / 1.5) * 1.5


def ruins(m, kind):
    dirt(m, 12.8, 8.6, count=36)
    for _ in range(70):
        x, y = rand(-10, 10), rand(-9, 9)
        if (x / 11) ** 2 + (y / 9) ** 2 < 1:
            m.box('darkstone', (rand(1, 1.7), rand(1, 1.6), .22), place(x, y, .02, rand(-.2, .2)), .08)
    # A broken gate with old writing that still glows.
    top = [column(m, x, y, h) for x, y, h in ((-7.4, 4.6, 9), (-3.6, 6.6, 4.5), (5.6, 5.6, 10.5), (9.4, 4.6, 10.5), (11.4, 0, 3))]
    m.box('stone', (6.4, 2.4, 1.1), place(7.5, 5.1, top[3], -.25), .08)
    m.box('darkstone', (5.0, 1.8, .7), place(7.4, 5.1, top[3] + 1.1, -.2), .08)
    m.box('stone', (2.6, 2.4, .8), place(-7.4, 4.6, top[0], .2, 0, .08), .1)
    for x, y, h in ((-7.4, 3.5, 3.4), (5.6, 4.5, 4.6), (9.4, 3.5, 4.0)):
        for k in range(3):
            m.box('rune', (.16 + .34 * (k % 2), .1, .5), place(x, y, h + k * 1.0))
        lamp(x, y - 1.4, h + 1, '#30f0d0', 45)
    m.tube('stone', [(-11.6, -3.8, .9), (-6.6, -5.6, .9)], [.95, .95], 10, jitter=.05)
    if kind == 1:
        # A fallen stone head, kin of the golem.
        old, m.at = m.at, m.at @ place(9.0, -3.6, .3, -.25, -.35, .12)
        m.box('stone', (3.4, 2.8, 3.6), place(), .22, .86)
        m.box('stone', (3.5, .9, .8), place(0, -1.3, 2.4), .1), m.box('stone', (.8, .9, 1.5), place(0, -1.6, 1.1), .1, .7)
        m.box('darkstone', (2.2, .5, .35), place(0, -1.45, .5), .05), m.box('stone', (2.6, .8, .5), place(0, -1.4, -.1), .1)
        for side in (-.85, .85):
            m.box('rune', (.75, .3, .34), place(side, -1.35, 1.95))
        m.at = old
        lamp(9.2, -7.6, 1.8, '#30f0d0', 40)
    else:
        for k in range(4):
            m.box('bone', (.3, .3, 2.6 - k * .3), place(8 + k * 1.0, -4.6, 0, 0, .3, 0), .03, .4)
            m.tube('bone', [(8 + k, -4.0, 0), (7.8 + k, -5.0, 2.4 - k * .2), (7.9 + k, -6.3, 2.5 - k * .2), (8.1 + k, -7.0, 1.2)], [.2, .18, .14, .06], 6)
        m.rock('bone', (.9, 1.0, .8), place(6.4, -5.6, .8), 18)
    for x, y in around(16, 12.6, 6.4, 5, 1.9):
        size = rand(.4, 1.2)
        m.box('stone', (size * 1.5, size, size), place(x, y, 0, rand(0, 6), rand(-.3, .3), rand(-.3, .3)), .12)
    pine(m, -12.6, 1.2, 7.5), pine(m, -11.0, 3.4, 6)
    brush_wood(m, 50, 13, 7.4)


LANDS = {'forest': forest, 'hills': hills, 'water': lake, 'plains': plains, 'ruins': ruins}
LAND_BOX = (-170, -190, 170, 110)
# ── THE GROUND ────────────────────────────────────────
# Where the roads of the first grounds led. The game has painted grounds without roads now.
LAYOUTS = json.loads('''{"wide":{"w":1200,"h":700,"village":[600,372],"zoom":0.5,"land":[[196,170],[470,132],[760,138],[1016,196],[1036,470],[768,598],[420,602],[164,452]],"far":[[230,190],[600,140],[970,190],[230,520],[970,520],[600,580]],"lots":{"hall":[600,300],"scriptorium":[340,210],"lodge":[880,226],"market":[606,470],"farm":[196,372],"prospector":[1040,350],"smithy":[940,520],"tannery":[330,566],"infirmary":[410,400],"yard":[694,604]}},"tall":{"w":760,"h":1080,"village":[380,548],"zoom":0.5,"land":[[170,180],[566,160],[142,410],[620,400],[128,690],[630,680],[210,930],[560,940]],"far":[[190,220],[570,220],[190,560],[570,560],[190,880],[570,880]],"lots":{"hall":[380,320],"scriptorium":[160,250],"lodge":[606,290],"market":[380,520],"farm":[160,480],"prospector":[612,510],"smithy":[606,752],"tannery":[160,720],"infirmary":[384,690],"yard":[380,950]}}}''')


def ground(name, region):
    """The land under a board: grass, roads, the village square and a dark wood around the edge."""
    layout = LAYOUTS[name]
    wide, tall = layout['w'] / 10, layout['h'] / 10
    here = lambda spot: (spot[0] / 10, -spot[1] / 10 / DEPTH)
    if region == 'village':
        middle = here((layout['lots']['hall'][0], layout['lots']['hall'][1] + 26))
        ends, square, clear = [here((x, y + 8)) for key, (x, y) in layout['lots'].items() if key != 'hall'], (13, 5.4), (11.5, 6.5)
    else:
        middle = here(layout['village'])
        near = 8
        ends, square, clear = [here(spot) for spot in (layout['places'][near:] if region == 'far' else layout['places'][:near])], (15, 8.4), (15.5, 9)
    square = (square[0], square[1] / DEPTH)
    steps = np.linspace(0, 1, 60)[:, None]
    roads = []
    for end in ends:
        a, b = np.array(middle), np.array(end)
        side = np.array([a[1] - b[1], b[0] - a[0]]) * rand(-.16, .16)
        roads.append((1 - steps) ** 2 * a + 2 * steps * (1 - steps) * ((a + b) / 2 + side) + steps ** 2 * b)
    trail = np.concatenate(roads)

    def road_at(x, y):
        off = np.sqrt(((trail - (x, y)) ** 2).sum(1).min())
        ring = math.hypot((x - middle[0]) / square[0], (y - middle[1]) / square[1])
        return max(1.2 - off / 2.1, (1.25 - ring) * 3)

    def free(x, y, room=1.0):
        return road_at(x, y) < -.4 * room and all(math.hypot((x - a) / clear[0], (y - b) * DEPTH / clear[1]) > room for a, b in ends) \
            and math.hypot((x - middle[0]) / 17, (y - middle[1] - 1) / (14 if region == 'village' else 16)) > room

    pad, step = 8, .34
    xs, ys = np.arange(-pad, wide + pad, step), np.arange(-tall / DEPTH - pad, pad, step)
    gx, gy = np.meshgrid(xs, ys)
    road = np.empty(gx.size, np.float32)
    flat = np.column_stack([gx.ravel(), gy.ravel()])
    for start in range(0, len(flat), 8000):
        part = flat[start:start + 8000]
        off = np.sqrt(((part[:, None] - trail[None, ::2]) ** 2).sum(2).min(1))
        ring = np.hypot((part[:, 0] - middle[0]) / square[0], (part[:, 1] - middle[1]) / square[1])
        road[start:start + 8000] = np.maximum(1.2 - off / 2.1, (1.25 - ring) * 3).clip(-.5, 1)
    swell = np.sin(gx * .21 + 1) * np.cos(gy * .17) * .35 + np.sin(gx * .5 + gy * .4) * .12
    height = swell.ravel() * np.clip(-road, 0, .5) * 2 - .06 * np.clip(road, 0, 1)
    kit.bare_ground(np.column_stack([flat, height]), len(xs), road, ground_far=region == 'far')

    m = Model()
    spots = [(rand(-3, wide + 3), rand(-tall / DEPTH - 3, 3), 0) for _ in range(int(wide * tall * 1.1))]
    tufts(m, [spot for spot in spots if road_at(*spot[:2]) < .1], .85, 'heath' if region == 'far' else 'grass', 6)
    # Flat stones pave the square and break up along the roads.
    laid = []
    for _ in range(9000):
        if rand() < .55:
            turn, far = rand(0, TAU), math.sqrt(rand())
            x, y = middle[0] + math.cos(turn) * square[0] * far, middle[1] + math.sin(turn) * square[1] * far
        else:
            x, y = trail[int(rand(0, len(trail)))] + (rand(-1.5, 1.5), rand(-1.5, 1.5))
            if rand() < .55:
                continue
        if any(abs(x - a) < 1.3 and abs(y - b) < 1.2 for a, b in laid[-2500:]):
            continue
        laid.append((x, y))
        size = rand(.62, .82)
        ring = [(math.cos(TAU * k / 7 + .2) * size * rand(.85, 1.1), math.sin(TAU * k / 7 + .2) * size * rand(.85, 1.1)) for k in range(7)]
        m.hull('stone', [(a, b, 0) for a, b in ring] + [(a * .86, b * .86, .16) for a, b in ring], place(x, y, -.04), tint=rand(.12, .6))
    for x, y in trail[::3]:
        for side in (-1, 1):
            if rand() < .5:
                m.rock('rock', (rand(.2, .5), rand(.2, .45), rand(.15, .35)), place(x + side * rand(1.7, 2.4), y + rand(-.8, .8), 0, rand(0, 6)), 9)
    for _ in range(int(wide * .9)):
        x, y = rand(0, wide), rand(-tall / DEPTH, 0)
        if free(x, y, .8):
            for _ in range(int(rand(1, 5))):
                size = rand(.3, 1.2)
                m.rock('rock', (size, size, size * .8), place(x + rand(-1.5, 1.5), y + rand(-1.5, 1.5), .1, rand(0, 6)))
    # Trees: a few in the open, many along the edge.
    trees = []
    for _ in range(4000):
        x, y = rand(-2, wide + 2), rand(-tall / DEPTH - 4, 2)
        inside = min(x, wide - x, -y * DEPTH, (tall + y * DEPTH) * .8 + 1.5)
        if not free(x, y, 1.0 if inside < 6 else 1.12) or any(math.hypot(x - a, y - b) < 2.5 for a, b in trees):
            continue
        if inside > 5 and rand() < .965:
            continue
        trees.append((x, y))
    for x, y in trees:
        roll = rand()
        # Low trees at the bottom, so that they never cover what is above them.
        size = .72 if (tall + y * DEPTH) < 9 else 1
        if roll < .68:
            pine(m, x, y, rand(6.5, 11) * size)
        else:
            tree(m, x, y, rand(5.5, 8) * size, mat='autumn' if roll > (.88 if region == 'far' else .96) else 'leaf', full=.7)
    m.build()


BUILDINGS = {hall: 5, farm: 2, lodge: 2, prospector: 2, smithy: 2, tannery: 1, scriptorium: 2, infirmary: 1, yard: 1, market: 1, lot: 1, scaffold: 1}
SAILS_BOX = (-65, -65, 65, 65)
BUILDING_BOX = (-130, -180, 130, 70)


# ── BEHIND THE BOARDS ─────────────────────────────────
def backdrop():
    """A night valley with the lights of the village, seen from a ridge."""
    steps = 150
    ax, ay = np.linspace(-150, 150, steps), np.linspace(-14, 150, steps)
    gx, gy = np.meshgrid(ax, ay)
    lift = np.sin(gx * .09) * np.cos(gy * .07) * 1.2 + np.clip((np.abs(gx) - 26) / 40, 0, 1) * 7 - np.clip(gy / 60, 0, 1) * 5
    path = np.abs(gx - np.sin(gy * .06) * 9 + 2)
    kit.bare_ground(np.column_stack([gx.ravel(), gy.ravel(), lift.ravel()]), steps, np.clip(1.3 - path.ravel() / 3.2, -.5, 1).astype(np.float32), True)
    ground = lambda x, y: lift[int(np.clip((y + 14) / 164 * (steps - 1), 0, steps - 1)), int(np.clip((x + 150) / 300 * (steps - 1), 0, steps - 1))]
    m = Model()
    for x, y, wide, tall in ((-95, 190, 60, 62), (-38, 205, 52, 78), (18, 215, 58, 60), (62, 190, 46, 70), (118, 200, 66, 84), (-150, 200, 60, 80)):
        crag(m, x, y, wide, tall)
    for _ in range(420):
        y = rand(6, 130)
        x = rand(-1, 1) * (22 + y * .75)
        if abs(x - math.sin(y * .06) * 9 + 2) < 5.5 or (y > 62 and abs(x) < 24) or (y < 30 and abs(x) < 13):
            continue
        pine(m, x, y, rand(8, 14), ground(x, y) - .3)
    old = m.at
    for x, y, build, step in ((0, 86, hall, 4), (-17, 78, lodge, 2), (17, 80, smithy, 1), (-10, 100, scriptorium, 1), (13, 100, infirmary, 1)):
        m.at = place(x, y, ground(x, y) + .2)
        build(m, step)
        lamp(x - 3, y - 9, ground(x, y) + 4, power=1500, size=1)
    m.at = old
    for _ in range(90):
        x, y = rand(-26, 26), rand(-9, 14)
        if abs(x + 2) > 4:
            size = rand(.3, 1.3)
            m.rock('rock', (size, size, size * .8), place(x, y, ground(x, y), rand(0, 6)))
    tufts(m, [(x, y, ground(x, y)) for x, y in ((rand(-40, 40), rand(-12, 40)) for _ in range(2600))], 1.0, 'heath', 7)
    for k, y in enumerate((-3, 6, 17, 30)):
        x = math.sin(y * .06) * 9 - 2 + (5.2 if k % 2 else -5.6)
        m.at = place(x, y, ground(x, y))
        lantern(m, 0, 0)
        m.at = old
        lamp(x + .8, y - 1, ground(x, y) + 3, power=420, size=.4)
    m.build()
    for y, high, tone, thick in ((150, 46, '#6a76b0', 1.5), (118, 24, '#5c68a4', 1.2), (66, 12, '#4c5890', .8), (34, 7, '#46528a', .5)):
        kit.mist(y, -7, high, 260, tone, .5, thick)
    # Moonlight instead of the evening sun.
    for item in kit.bpy.data.objects:
        if item.name == 'sun':
            item.data.color, item.data.energy = kit.rgb('#93a6ff')[:3], 2.0
    kit.bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .4
    kit.look(ROUGH / 'backdrop.png', (0, -26, 17), (0, 60, 1.5), 30, (1920, 1200))
    kit.night_sky(ROUGH / 'backdrop.png')
    paint(ROUGH / 'backdrop.png', OUT / 'backdrop.webp', quality=78)


# ── GOODS ─────────────────────────────────────────────
# One sheet, six cells across. The order must match styles/village.css.
def food(m):
    m.tube('hide', [(-1.35, .5, .5), (-1.0, .4, .62), (0, 0, .75), (1.0, -.4, .62), (1.35, -.5, .5)], [.2, .55, .7, .55, .2], 14, tint=.75)
    for k in range(4):
        m.beam('cream', (-.9 + k * .52, .0 - k * .16, 1.24 + .1 * (k in (1, 2))), (-.55 + k * .52, .65 - k * .16, 1.2 + .1 * (k in (1, 2))), .13, tint=.5)
    m.rock('redcloth', (.52, .52, .5), place(-.75, -1.0, .45), 40, tint=.95)
    m.beam('timber', (-.75, -1.0, .9), (-.65, -1.0, 1.25), .08)


def wood(m):
    for x, z in ((-.62, .5), (.62, .5), (0, 1.45)):
        m.tube('bark', [(x - .5, 1.0, z), (x + .3, -1.0, z)], [.58, .58], 11, tint=.75, jitter=.04)
        for r, mat, tint in ((.5, 'straw', .8), (.33, 'plank', .8), (.18, 'straw', .9)):
            m.tube(mat, [(x + .3, -1.0 - (.5 - r) * .1, z), (x + .32, -1.05 - (.5 - r) * .1, z)], [r, r], 11, tint=tint)


def stone(m):
    for x, y, s, turn in ((-.6, .3, 1.0, .4), (.7, .2, .85, 1.3), (.05, -.8, .8, 2.2)):
        m.rock('stone', (s, s * .9, s * .8), place(x, y, s * .55, turn), 14, tint=.75)


def ore(m):
    m.rock('darkstone', (1.35, 1.15, 1.15), place(0, 0, .8, .5), 18, tint=.6)
    for x, y, z, s in ((-.6, -.95, .8, .36), (.35, -1.05, .55, .3), (.1, -.75, 1.5, .4), (.9, -.6, 1.1, .3), (-.75, -.3, 1.55, .26)):
        m.rock('orangecloth', (s, s * .8, s), place(x, y, z, rand(0, 6)), 10, tint=.95)


def hides(m):
    m.tube('hide', [(-1.3, .4, .55), (1.3, .4, .55)], [.6, .6], 14, tint=.7)
    m.tube('palehide', [(-1.2, -.5, .5), (1.2, -.5, .5)], [.52, .52], 14, tint=.8)
    m.tube('hide', [(-1.1, 0, 1.3), (1.1, 0, 1.3)], [.52, .52], 14, tint=.95)
    for x in (-.55, .55):
        m.tube('cream', [(x + math.cos(t) * .02, math.sin(t) * 1.12, .92 + math.cos(t) * 1.0) for t in (k * TAU / 14 for k in range(15))], [.07] * 15, 5, tint=.6)


def coins(m):
    for x, y, high in ((-.6, .3, 5), (.6, .35, 8), (0, -.7, 3)):
        for k in range(high):
            m.tube('gold', [(x + rand(-.06, .06), y, k * .2), (x + rand(-.06, .06), y, k * .2 + .16)], [.62, .62], 16, tint=.85)


def cut_gem(gem):
    def draw(m):
        ring = lambda r, z, turn: [(math.cos(TAU * k / 8 + turn) * r, math.sin(TAU * k / 8 + turn) * r, z) for k in range(8)]
        m.hull(gem, ring(.75, .62, 0) + ring(1.32, .12, TAU / 16) + ring(1.32, -.02, TAU / 16) + [(0, 0, -1.4)], place(0, 0, 1.0, .2, .62))
    return draw


def shard(m):
    for x, h, lean in ((-.55, 1.7, -.35), (.5, 2.0, .3), (0, 2.8, 0)):
        m.crystal('amethyst', (.5, h), place(x, -.2 if lean else .1, 0, .3, 0, lean))


SHEET = [food, wood, stone, ore, hides, coins, cut_gem('ruby'), cut_gem('emerald'), cut_gem('sapphire'), cut_gem('topaz'), cut_gem('amethyst'), shard]


def goods():
    m = Model()
    for index, draw in enumerate(SHEET):
        m.at = place(index % 6 * 4 + 2, -(index // 6 * 4 + 3.0) / DEPTH, 0)
        draw(m)
    m.build(bevel=.03)
    shoot(ROUGH / 'goods.png', (0, 0, 240, 80), 8, 48)
    paint(ROUGH / 'goods.png', OUT / 'goods.webp', ink=.35, size=(576, 192), quality=90)


# ── RUNNING IT ────────────────────────────────────────
JOBS = {}
for build, levels in BUILDINGS.items():
    for step in range(1, levels + 1):
        JOBS[f'{build.__name__}-{step}'] = (build, step, BUILDING_BOX)
JOBS['sails-1'] = (sails, 1, SAILS_BOX)
for land, build in LANDS.items():
    for step in (1, 2):
        JOBS[f'{land}-{step}'] = (build, step, LAND_BOX)


for board in ('wide', 'tall'):
    for region in ('land', 'far', 'village'):
        JOBS[f'ground-{board}-{region}'] = (ground, (board, region), None)


JOBS['backdrop'], JOBS['goods'] = (backdrop, 0, None), (goods, 0, None)


ON_SHEETS = ('hall', 'farm', 'lodge', 'infirmary', 'prospector', 'scriptorium', 'smithy', 'tannery', 'market', 'yard', 'lot',
             'forest', 'hills', 'water', 'plains', 'ruins')


def main(wanted):
    OUT.mkdir(exist_ok=True)
    ROUGH.mkdir(exist_ok=True)
    for name, (build, step, box) in JOBS.items():
        if wanted and not any(name.startswith(start) for start in wanted):
            continue
        if not wanted and name.startswith(ON_SHEETS):
            continue
        studio()
        reseed(sum(map(ord, build.__name__)) + (step if box == LAND_BOX else 0))
        if box is None and build is not ground:
            build()
            continue
        if build is ground:
            ground(*step)
            size = (1200, 700) if step[0] == 'wide' else (760, 1080)
            shoot(ROUGH / f'{name}.png', (0, 0, *size), 1.5, 32, clear=False)
            paint(ROUGH / f'{name}.png', OUT / f'{name}.webp', quality=80)
            continue
        if build is not sails:
            shadow_floor()
        m = Model()
        build(m, step)
        m.build()
        shoot(ROUGH / f'{name}.png', box, 2, 40, front=build is sails)
        paint(ROUGH / f'{name}.png', OUT / f'{name}.webp')


if __name__ == '__main__':
    main(sys.argv[1:])
