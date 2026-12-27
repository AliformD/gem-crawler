"""Painted sheets for the Card Binder: the parts of the book, the back of a card and the table.

    python tools/binder_sheets.py prompt parts          # the words to paste: parts, back or table
    python tools/binder_sheets.py shapes out.png        # the shape sheet to attach for the parts
    python tools/binder_sheets.py cut parts sheet.png   # cuts a painted sheet into styles/binder

Pictures to attach: the painted stall sheet for the parts and the table, the shape sheet for the
parts, icons/logo.png for the back. Needs pillow, numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from ui_sheets import GREEN, HIGH, WIDE, without_green
from village_sheets import PAINT, numbered

OUT = Path(__file__).resolve().parent.parent / 'styles' / 'binder'

# id: (place on the sheet, words, left, top, width, height). The game stretches the middle of the
# cover, the page and the note, so that one painting fits a computer and a phone.
PARTS = {
    'cover': ('Top left, the biggest shape', 'The cover of an old, thick book, lying open and seen from straight above: one wide piece of dark red leather with rounded corners, a row of light brown stitches along the whole edge, and a strong brass corner piece with a small rivet in each corner. The inside is plain dark red leather with a soft, even grain', 30, 30, 880, 480),
    'page': ('Top right', 'One page of the book: thick, dark violet grey cloth with a thin sewn edge and slightly worn corners. The inside is plain and even', 950, 30, 420, 480),
    'pocket': ('Bottom row, first', 'One empty pocket for a card, sewn onto the page: a flat pocket of darker violet grey cloth with fine light stitches around the edge and a soft shadow inside. Empty', 30, 560, 300, 360),
    'note': ('Bottom row, second', 'A tall sheet of light old parchment with slightly torn edges, held by one small brass pin at the top. The inside is empty, plain and bright, so that dark words are easy to read on it', 370, 560, 340, 430),
    'tab': ('Bottom row, third, top', 'A divider tab of thick leather that sticks out of the side of the book: rounded corners on the left, a straight cut on the right, a line of stitches along the edge. The leather is very pale, almost white cream, because the game dyes it in six colors. Empty', 750, 560, 380, 130),
    'arrow': ('Bottom row, third, bottom', 'A wide little button of polished old brass with a raised rim. The middle is empty and smooth', 750, 760, 200, 100),
    'ring': ('Bottom row, last', 'One strong brass ring of a ring binder, seen from straight above: a thick, shining, flat oval ring that lies sideways. Through its middle there is only the plain green', 1200, 570, 230, 120),
}
START = 'Create one new image: {what} for the card collection screen of my dark fantasy gem game. The screen is an old leather book with card pockets that lies on a wooden table.'
STALL = 'The painted pieces of a market stall show HOW to paint. The new image must look like the same artist painted it on the same day. Do not put any of these pieces in the new image.'


def parts_prompt():
    return f"""{START.format(what='a sheet of 7 separate parts of a book')}

I attached two pictures:
- {STALL}
- The green picture with plain grey shapes shows WHERE everything goes and how big it is. Paint every part exactly over its grey shape: same place, same size. If I lay the new image over the grey one, they must line up. The grey shapes are only a map, so the finished parts have real, slightly uneven, hand made edges.

Match the painted stall pieces:
{PAINT}
- Real, worn materials: old leather with fine cracks, thick cloth, warm brass with scratches.
- Warm candle light from the upper left.

The game puts these parts together and lays many colorful cards on top, so this matters most:
- It must look like one real, precious old book, made by hand, never like plain computer boxes.
- The inside of every part is empty, calm and dark, and looks the same everywhere. Only the parchment, the pale tab and the brass are bright. All the decoration sits along the edges and in the corners.
- The straight sides between the corners are plain and look the same all the way along, because the game makes them longer or shorter.
- Everything is seen flat from straight above. No tilt.
- No cards, no text, no letters, no numbers and no icons on any part.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- Nothing touches another part or the edge of the image.
- The whole background is one flat, pure bright green, exactly #00FF00. No shadow, no glow and no light on the green.
- No green anywhere on the parts.

The parts, by their place in the green picture:
{numbered(f'{part[0]}: {part[1]}.' for part in PARTS.values())}
"""


def back_prompt():
    return f"""{START.format(what='the back of a playing card')} The player sees this back for every card that is still a secret.

I attached the logo of my game: a red dragon head in front of a violet gem. It shows how to paint, and it goes on the card.

The card:
- A tall card with rounded corners. It is 5 wide and 7 high, seen flat from the front.
- The ground is deep, dark violet leather with a very quiet pattern of small diamond shapes pressed into it.
- Around it runs a thin double frame of old gold, with one small shining violet gem in each corner.
- The dragon head with the gem from the logo is in the middle of the upper two thirds. Keep its look and its colors, and let a soft violet light shine from the gem.
- The lowest third is empty and gets darker toward the bottom, because the game writes a short hint there.

Paint it like the logo:
{PAINT}
- It must look good when it is as small as a thumbnail, so use few, big, clear shapes.

Layout:
- One portrait, 2:3 image, as large and sharp as you can make it, with the one card in the middle. The card is as big as possible, with a small gap all around.
- The background around the card is one flat, pure bright green, exactly #00FF00. No shadow and no glow on the green, and no green on the card.
- No text, no letters, no numbers, no question mark.
"""


def table_prompt():
    return f"""{START.format(what='the table, seen from straight above')}

I attached one picture. {STALL}

The table:
- Old, dark, warm brown planks fill the whole image. They run from left to right.
- A burning candle in a small brass holder stands in the upper left corner.
- An open ink pot with a white feather pen lies in the upper right corner.
- A few loose, rough gems in red, green, blue, yellow and violet lie along the upper edge and in the two lower corners, with one or two old gold coins.
- The warm light of the candle falls over the upper left part. The rest gets slowly darker.

Paint it like the attached picture:
{PAINT}

A big open book covers most of this picture in the game, so this matters most:
- One landscape, 3:2 image, as large and sharp as you can make it. The table fills the whole image.
- All things lie close to the edges: inside the outer eighth of the image, above all along the upper edge.
- Everything inside is only plain, dark, calm wood. No book, no cards and no cloth there.
- The upper edge between the candle and the ink pot stays a little darker and calm, because the game writes a title there.
- Everything is seen from straight above. No table edge, no floor, no room.
- No people, no hands, no text, no letters, no frame and no border.
"""


PROMPTS = {'parts': parts_prompt, 'back': back_prompt, 'table': table_prompt}


def shape_sheet(file):
    big = 2
    sheet = Image.new('RGB', (WIDE * big, HIGH * big), GREEN)
    draw = ImageDraw.Draw(sheet)
    metal, plate = (120, 124, 134), (52, 56, 68)
    for name, (_, _, x, y, wide, high) in PARTS.items():
        edge = [value * big for value in (x, y, x + wide, y + high)]
        if name == 'ring':
            draw.ellipse(edge, fill=metal)
            draw.ellipse([value * big for value in (x + 34, y + 30, x + wide - 34, y + high - 30)], fill=GREEN)
            continue
        corners = (True, name != 'tab', name != 'tab', True)
        draw.rounded_rectangle(edge, 18 * big, fill=metal, corners=corners)
        draw.rounded_rectangle([value * big for value in (x + 12, y + 12, x + wide - 12, y + high - 12)], 10 * big, fill=plate, corners=corners)
    sheet.resize((WIDE, HIGH), Image.LANCZOS).save(file)


def cut(name, file):
    import cv2
    OUT.mkdir(exist_ok=True)
    sheet = Image.open(file).convert('RGB')
    if name == 'table':
        sheet.resize((WIDE, HIGH), Image.LANCZOS).save(OUT / 'table.webp', quality=82, method=6)
        return
    if name == 'back':
        card = without_green(sheet)
        card = card.crop(card.getchannel('A').point(lambda a: 255 * (a > 128)).getbbox())
        print('back', card.size, 'should be 5 by 7:', round(card.width / card.height, 3))
        card.resize((500, 700), Image.LANCZOS).save(OUT / 'back.webp', quality=88, method=6)
        return
    clean = without_green(sheet.resize((WIDE, HIGH), Image.LANCZOS))
    paint = np.asarray(clean)
    _, spots, stats, middles = cv2.connectedComponentsWithStats((paint[..., 3] > 60).astype(np.uint8))
    for part, (_, _, x, y, wide, high) in PARTS.items():
        mine = [n for n in range(1, len(stats)) if stats[n, cv2.CC_STAT_AREA] > 60
                and x - 16 < middles[n][0] < x + wide + 16 and y - 16 < middles[n][1] < y + high + 16]
        alone = paint.copy()
        alone[..., 3][~np.isin(spots, mine)] = 0
        picture = Image.fromarray(alone)
        picture = picture.crop(picture.getbbox())
        picture.save(OUT / f'{part}.webp', quality=90, method=6)
        print(part, picture.size)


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
