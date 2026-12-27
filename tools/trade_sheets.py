"""Painted sheets for the trade screen: crates of goods, the pieces of the stall, the five traders and the market square.

    python tools/trade_sheets.py prompt crates         # the words to paste: crates, stall, traders or market
    python tools/trade_sheets.py shapes out.png        # the shape sheet to attach for the stall
    python tools/trade_sheets.py cut stall sheet.png   # cuts a painted sheet into styles/trade

Pictures to attach: the painted village buildings for all four, the painted goods and gems for the crates,
the shape sheet for the stall and styles/village/faces.webp for the traders. Needs pillow, numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from ui_sheets import GREEN, HIGH, WIDE, without_green
from village_new_sheets import see_through, things_on
from village_sheets import PAINT, numbered

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'trade'

# id: (words, left, top, width, height). Cutting looks for each piece around its place here.
STALL = {
    'awning': ('The cloth roof of the stall, seen from the front: a long strip of heavy canvas with wide red and cream stripes, and a row of round scallops along the lower edge. Every stripe has the same width, so that the strip can repeat sideways. Old, a bit faded, with soft folds', 168, 24, 1200, 150),
    'sign': ('A hanging wooden sign: a thick old board with a dull iron rim and two short iron chains going up. The board is empty', 40, 212, 400, 200),
    'sign-on': ('The very same hanging sign, now chosen. Same shape and size, but the rim is polished gold and warm lantern light falls on the board', 480, 212, 400, 200),
    'tag': ('A small price tag of thick, light parchment with a hole and a short string at the left end. Empty', 930, 262, 240, 100),
    'ribbon': ('A small bright red ribbon with golden edges and split ends, for a bargain. Empty and flat in the middle', 1230, 262, 240, 100),
    'scales': ('Big old brass scales, seen exactly from the front: a short, strong middle post on a small foot, a straight beam, and two wide, flat, empty pans that hang on thin chains at the same height. Between the chains there is only the plain green. The game draws goods on the pans', 438, 452, 660, 230),
    'speech': ('A wide note of light old parchment with slightly torn edges, held by a small iron nail in each upper corner. The middle is empty, plain and bright, so that dark words are easy to read on it', 40, 750, 600, 200),
    'button': ('A wide button: a carved plate of warm brown wood with a strong brass rim and one small brass flower at each end. The middle is empty and smooth', 760, 775, 680, 150),
}

# In the order of the sheet. The last one is a spare.
TRADERS = {
    'millbrook': 'A cheerful, round miller woman of about fifty with rosy cheeks, a white head scarf, rolled up sleeves and an apron dusty with flour',
    'stonehollow': 'A very broad quarry man with a huge black beard full of stone dust, a leather vest and thick arms',
    'fernwick': 'A calm, sharp eyed huntress with brown skin, a dark red hood, grey wolf furs on her shoulders and a bow on her back',
    'saltmere': 'A thin old sea captain with a tanned, wrinkled face, a white beard, a dark blue coat with brass buttons and a fishing net over one shoulder',
    'emberfall': 'A strong young smith woman with very dark skin and short hair, soot on her face, a heavy leather apron, and tongs with a glowing piece of iron in one hand',
    'peddler': 'A friendly travelling peddler with a big patched hat, a long mustache and a huge backpack hung with pots, bags and small lanterns',
}

START = 'Create one new image: {what} for the trade screen of my dark fantasy gem game. The player trades with people from other villages there.'
VILLAGE = 'The painted village buildings show HOW to paint. The trade screen opens from that village, so the new image must look like the same artist painted it on the same day. Do not put any of these buildings in the new image.'
GROUND = """- The whole background is one flat, pure bright green, exactly #00FF00. No shadow, no glow and no light on the green.
- No green anywhere on the {things}."""


def stall_prompt():
    return f"""{START.format(what='a sheet of 8 separate pieces of an old wooden market stall')}

I attached two pictures:
- {VILLAGE}
- The green picture with plain grey shapes shows WHERE everything goes and how big it is. Paint every piece exactly over its grey shape: same place, same size. If I lay the new image over the grey one, they must line up. The grey shapes are only a map, so the finished pieces have real, uneven, hand made edges.

Match the village buildings:
{PAINT}
- Real, worn materials: rough wood grain, chipped planks, old iron, warm brass, thick cloth.
- Warm lantern light from the upper left.

The game puts these pieces together and writes on them, so this matters most:
- They must look like real things from one lively old market, made by hand, never like plain computer buttons.
- The middle of the signs, tag, ribbon, note and button stays empty and calm. All the decoration sits along the edges and corners.
- Left and right halves of the signs, note, scales and button mirror each other. The straight parts between their corners are plain and look the same all the way along.
- Flat front view, no tilt.
- No text, no letters, no numbers, no icons and no goods on any piece.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- Nothing touches another piece or the edge of the image.
{GROUND.format(things='pieces')}

The pieces, by their place in the green picture:
{numbered(f'{place}: {words[0]}.' for place, words in zip(PLACES, STALL.values()))}
"""


PLACES = ['Top, the long strip', 'Second row, first wide shape', 'Second row, second wide shape', 'Second row, first small shape',
          'Second row, second small shape', 'Middle, the scales', 'Bottom left', 'Bottom right']


def traders_prompt():
    return f"""{START.format(what='a sheet of 6 traders')}

I attached two pictures:
- The portraits show the people who live in my village. The new people must look like the same artist painted them for the same game, with the same kind of faces, light and brush work. Do not repeat any of these people.
- {VILLAGE}

Match the attached portraits:
{PAINT}
- Full of character: strong faces, lively eyes and a warm, friendly look, as if they greet a customer.
- Warm main light from the upper left, and a thin cool violet blue light along the edges.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 3 columns and 2 rows, 6 square cells of the same size, one person in each cell.
- Every person is shown from the waist up and turned a little to the right, with the eyes on the viewer and one hand resting low in front, as on a counter. Do not paint the counter.
- All six have the same size. Head and shoulders are in the upper two thirds of the cell, near its middle, and the body ends in one straight cut exactly at the lower edge of the cell.
- Hats, hair, backpacks and tools stay inside the cell, with a clear green gap to the left, right and top. Nobody touches the next cell.
{GROUND.format(things='people or their clothes')}
- No lines between the cells, no frames, no text, no letters, no numbers.

Who is in each cell, from left to right, top to bottom:
{numbered(who + '.' for who in TRADERS.values())}
"""


def market_prompt():
    return f"""{START.format(what='the background picture')}

I attached one picture. {VILLAGE}

The place:
- We stand inside an old wooden market stall and look out over its counter at a village market square at dusk.
- One thick, dark wooden post stands at the left edge and one at the right edge, with a warm glowing lantern hanging on each.
- A strong counter of old, worn planks goes across the whole width and fills the lowest third of the image. It is seen a little from above and it is completely empty.
- Behind the counter, a bit out of focus: other small stalls with striped cloth, timber houses with yellow lit windows, strings of small lanterns, dark trees and a deep violet blue evening sky.

Paint it like the attached picture:
{PAINT}
- Warm orange lantern light against cool violet blue shadows. Cozy, busy and full of life, even without people.

The game puts a trader, crates and signs on top of it, so this matters most:
- One landscape, 3:2 image, as large and sharp as you can make it. The picture fills the whole image.
- The middle is calm, a little dark and low in contrast. The bright and detailed things stay near the left and right edges and at the top.
- The counter is plain wood all the way along. No goods, no crates, no scales, no cloth on it.
- A phone shows only the middle half. That part must look good alone, as a tall picture.
- No people, no animals, no text, no letters, no signs with words, no frame and no border.
"""


CRATES = {
    'food': 'A wide woven basket heaped with round loaves of bread, red apples and a wheel of cheese',
    'wood': 'A wooden crate heaped with thick brown logs, pale cut ends to the front',
    'stone': 'A strong wooden crate heaped with square grey stone blocks',
    'ore': 'An iron bound crate heaped with dark lumps of rock with bright rusty orange iron in them',
    'hides': 'A wooden crate heaped with rolled brown and tan animal hides, tied with cord',
    **{color: f'A small wooden crate lined with dark cloth, heaped with rough, shining {look} gems' for color, look in
       (('R', 'ruby red'), ('G', 'emerald green'), ('B', 'sapphire blue'), ('Y', 'golden yellow'), ('P', 'amethyst violet'))},
    'empty': 'The same wooden crate, completely empty: old planks inside, with a little straw on the bottom',
    'gold': 'A small open wooden chest with brass corners, heaped with old gold coins',
}


def crates_prompt():
    return f"""{START.format(what='a sheet of 12 crates and baskets full of goods')}

I attached two pictures:
- {VILLAGE}
- The small icons show the goods and gems of my game. The goods in the new crates must be the same things in the same colors, so that everybody knows them. Do not copy the icons themselves.

Match the attached pictures:
{PAINT}
- Real, worn materials: rough wood grain, chipped planks, old iron, thick cloth, shining crystal.
- Warm lantern light from the upper left, and a thin cool violet blue light along the edges.

These crates stand on the counter of a market stall and are the main thing people look at, so this matters most:
- They look rich and full. The goods are piled high above the edge of the crate, and you want to buy them.
- You must know at a glance what is inside, also when the picture is small. So the goods are big and few, not many tiny ones.
- All twelve have the same size and are seen from the same side: from the front and a little from above.
- Each crate stands flat, and its lower edge is straight.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 4 columns and 3 rows, 12 cells of the same size, one crate in the middle of each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Keep a clear empty gap around every crate. Nothing touches the next cell or the edge of the image, and nothing lies beside a crate.
- The whole background is one plain, very dark navy blue, almost black, like behind the buildings. No glow, no floor and no shadow on it.
- No people, no hands, no lines between the cells, no frames, no price tags, no text, no letters, no numbers.

What is in each cell, from left to right, top to bottom:
{numbered(words + '.' for words in CRATES.values())}
"""


PROMPTS = {'crates': crates_prompt, 'stall': stall_prompt, 'traders': traders_prompt, 'market': market_prompt}


def shape_sheet(file):
    big = 2
    sheet = Image.new('RGB', (WIDE * big, HIGH * big), GREEN)
    draw = ImageDraw.Draw(sheet)

    def block(left, top, right, bottom, color):
        draw.rounded_rectangle([value * big for value in (left, top, right, bottom)], 12 * big, fill=color)
    for name, (_, x, y, wide, high) in STALL.items():
        if name == 'awning':
            step = wide // 12
            block(x, y, x + wide, y + high - step // 2, (120, 124, 134))
            for at in range(x, x + wide, step):
                draw.ellipse([value * big for value in (at, y + high - step, at + step, y + high)], fill=(120, 124, 134))
            continue
        if name == 'scales':
            middle, floor = x + wide // 2, y + high
            block(middle - 13, y, middle + 13, floor, (120, 124, 134))
            block(middle - 70, floor - 22, middle + 70, floor, (120, 124, 134))
            block(x + 90, y + 22, x + wide - 90, y + 38, (120, 124, 134))
            for pan in (x, x + wide - 260):
                for end in (pan + 12, pan + 248):
                    draw.line([value * big for value in (pan + 130, y + 30, end, floor - 50)], fill=(120, 124, 134), width=5 * big)
                block(pan, floor - 56, pan + 260, floor - 26, (120, 124, 134))
            continue
        block(x, y, x + wide, y + high, (120, 124, 134))
        block(x + 12, y + 12, x + wide - 12, y + high - 12, (52, 56, 68))
    sheet.resize((WIDE, HIGH), Image.LANCZOS).save(file)


def cut(name, file):
    OUT.mkdir(exist_ok=True)
    sheet = Image.open(file).convert('RGB').resize((WIDE, HIGH), Image.LANCZOS)
    if name == 'market':
        sheet.save(OUT / 'scene-wide.webp', quality=84, method=6)
        # The planks of the counter are also the wood of the stall and the cart.
        sheet.crop((0, 762, 1536, 1024)).resize((1152, 196), Image.LANCZOS).save(OUT / 'wood.webp', quality=80, method=6)
        return
    if name == 'crates':
        size = 330
        found = list(things_on(see_through(sheet), 4, 3))
        grow = min(size / max(side) for side in (piece.size for piece in found))
        for crate, piece in zip(CRATES, found):
            piece = piece.resize((round(piece.width * grow), round(piece.height * grow)), Image.LANCZOS)
            picture = Image.new('RGBA', (size, size))
            picture.alpha_composite(piece, ((size - piece.width) // 2, size - piece.height))
            picture.save(OUT / f'crate-{crate}.webp', quality=88, method=6)
        return
    clean = without_green(sheet)
    if name == 'traders':
        faces = Image.new('RGBA', (WIDE, HIGH))
        for number in range(6):
            x, y = number % 3 * 512, number // 3 * 512
            person = clean.crop((x, y, x + 512, y + 512))
            left, top, right, bottom = person.getbbox()
            faces.alpha_composite(person.crop((left, top, right, bottom)), (x + (512 - right + left) // 2, y + 512 - bottom + top))
        faces.save(OUT / 'traders.webp', quality=88, method=6)
        return
    import cv2
    _, spots, stats, middles = cv2.connectedComponentsWithStats((np.asarray(clean)[..., 3] > 60).astype(np.uint8))
    paint = np.asarray(clean)
    for piece, (_, x, y, wide, high) in STALL.items():
        mine = [n for n in range(1, len(stats)) if stats[n, cv2.CC_STAT_AREA] > 60
                and x - 16 < middles[n][0] < x + wide + 16 and y - 16 < middles[n][1] < y + high + 16]
        alone = paint.copy()
        alone[..., 3][~np.isin(spots, mine)] = 0
        picture = Image.fromarray(alone)
        picture = picture.crop(picture.getbbox())
        picture.save(OUT / f'{piece}.webp', quality=90, method=6)
        print(piece, picture.size)


if __name__ == '__main__':
    task, rest = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ('', [])
    if task == 'prompt' and rest and rest[0] in PROMPTS:
        print(PROMPTS[rest[0]]())
    elif task == 'shapes' and rest:
        shape_sheet(rest[0])
    elif task == 'cut' and len(rest) == 2 and rest[0] in PROMPTS:
        cut(*rest)
    else:
        sys.exit(__doc__)
