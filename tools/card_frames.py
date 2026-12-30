"""Painted card frames. They come from an image maker, like the frames of the fight screen.

    python tools/card_frames.py prompt frames-1           # the words to paste
    python tools/card_frames.py shapes out_folder         # the shape sheets to attach
    python tools/card_frames.py cut frames-1 sheet.png [out_folder]   # writes styles/cards

Attach the painted fight frames (the look to match) and the shape sheet of the same name.
A frame sheet has three cards next to each other. Under each frame stand its name strip and its crest,
the small ornament on the middle of its lower edge. The game stretches the frames: the corners keep
their shape, the sides get longer or shorter. Green pieces are painted on pink, all others on green.
Needs pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from ui_sheets import LOOK

WIDE, HIGH = 1536, 1024
OUT = Path(__file__).resolve().parent.parent / 'styles' / 'cards'
GREEN, PINK = (0, 255, 0), (255, 0, 255)
RIM, CORNER = 30, 96   # pixels of 480: the straight sides and the corners that may be richer

# Every piece as left, top, right, bottom. On a frame sheet, 512 is added for each next card.
FRAME, NAME, CREST = (16, 20, 496, 692), (26, 734, 486, 818), (176, 858, 336, 1004)

# id: (frame, corners, name strip, crest)
FRAMES = {
    'warlord': ('Warlord, main color RED. Black battle iron with deep red enamel, dented and scratched in many fights',
                'iron plates with one short spike and a red ruby', 'torn red cloth ends', 'a small iron war helmet between two red flames'),
    'arcanist': ('Arcanist, main color VIOLET. Dark blue black metal with thin silver lines of old magic writing',
                 'silver half moons that hold a violet crystal', 'silver curls', 'one open violet eye in a silver star'),
    'wildcard': ('Wildcard, main color ORANGE and BLUE. Patches of orange and blue lacquered wood in a playful pattern, held by brass',
                 'brass curls with a small round bell', 'curled orange ribbon ends', 'a small jester cap in orange and blue'),
    'sentinel': ('Sentinel, main color GREEN. Heavy grey castle stone with moss in the cracks and an iron edge',
                 'square stone blocks with an emerald', 'iron ends with a leaf', 'a small stone tower shield with an emerald'),
    'merchant': ('Merchant, main color GOLD. Rich dark brown wood with polished gold lines',
                 'gold leaf ornaments with a round gold coin', 'gold curls', 'a small full money bag between two gold coins'),
    'templar': ('Templar, main color BLUE and WHITE. Bright silver with ivory and blue enamel, clean and noble',
                'silver feathers around a sapphire', 'silver feather ends', 'a small silver sword with two white wings'),
    'bronze': ('A simple card that is easy to find. Plain old bronze, brown and warm, with small dents',
               'a plain bronze plate with one round rivet', 'plain bronze ends', 'a small plain bronze knot'),
    'silver': ('A better card. Cool polished silver with dark lines cut into it',
               'silver leaves with a small clear crystal', 'pointed silver ends', 'a clear crystal in a silver setting'),
    'gold': ('The best kind of card in the shop. Shining, rich gold, clearly worth much more than the silver one',
             'golden leaves and curls with a warm yellow gem', 'golden leaf ends', 'a small golden crown with a yellow gem'),
    'violet': ('A rare prize from a strong enemy. Dark steel with thick veins of glowing violet crystal',
               'sharp violet crystals that grow out of the metal', 'steel ends with violet crystal', 'three pointed violet crystals'),
    'boss': ('A prize from a boss, the most dangerous frame of all. Black dragon scales with a dark red shine and worn gold edges',
             'black dragon claws that grip the frame', 'black claw ends', 'a small horned dragon skull with red eyes'),
    'handmade': ('A card the player made at home in the village. Warm oak wood with leather and rope, made with care',
                 'leather patches with a brass nail', 'rope tied around both ends', 'a small brass hammer and a feather pen, crossed'),
}
PARTS = {
    'mana': ((40, 40, 300, 300), 'round', 'Round badge for the price of a card. A deep blue sapphire disc in a silver ring with four tiny claws. The middle is smooth and calm, because the game writes a white number on it'),
    'pay': ((350, 60, 730, 260), 'pill', 'Long badge for a second price. A dark leather plate with round ends and a thick gold rim. The middle is empty and dark'),
    'need': ((780, 60, 1160, 260), 'cut', 'Long badge for a rule. The same size as the last one, but with slanted corners like a cut gem, and a steel rim with small notches. The middle is empty and dark'),
    'star': ((1220, 50, 1480, 300), 'star', 'One fat five pointed star of shining gold, a little worn'),
    'text': ((40, 380, 760, 960), 'panel', 'Large sheet of old parchment for the text of a card. A warm cream color, with a thin dark brown edge that is a little worn and burnt. The whole middle is even, clean and bright, because dark text stands on it'),
    'turns': ((830, 380, 1130, 580), 'pill', 'Small badge for the number of turns. A bronze plate with round ends and a dark, empty middle'),
    'star-empty': ((1220, 380, 1480, 630), 'star', 'The very same star as before, same size and shape, but only an empty socket of dark iron'),
    'inside': ((830, 680, 1480, 960), 'panel', 'Plain piece of the inside of a card: dark grey leather with a fine, even grain, the same everywhere. No edge, no seam and no pattern. The game dyes it in other colors'),
}
SHEETS = {
    'frames-1': ('Warlord, Arcanist and Wildcard', ('warlord', 'arcanist', 'wildcard'), GREEN),
    'frames-2': ('Sentinel, Merchant and Templar', ('sentinel', 'merchant', 'templar'), PINK),
    'frames-3': ('Bronze, silver and gold', ('bronze', 'silver', 'gold'), GREEN),
    'frames-4': ('Rare, boss and handmade', ('violet', 'boss', 'handmade'), GREEN),
    'parts': ('Badges, stars and parchment', tuple(PARTS), GREEN),
}

# The painted right half of this sheet has dark scratches.
MIRRORED = ('frames-2',)

TWO = """I attached two pictures:
- The six painted frames show HOW to paint. They are finished frames of my game. The new pieces will stand right beside them, so they must look like the same artist painted them on the same day. Do not copy these six.
- The picture with plain grey shapes shows WHERE everything goes and how big it is. Paint every piece exactly over its grey shape: same place, same size, same thickness. If I lay the new image over the grey one, they must line up."""
GROUND = """Background:
- Everything around the pieces is one flat, pure bright {color}, exactly {code}, like in the shape picture.{holes}
- No shadow, no glow and no light on the {color}. Every piece ends in a clean, sharp edge.
- No {color} anywhere on the pieces themselves.
- No text, no letters and no numbers. The game writes on them itself."""
CARDS = """The three cards stand next to each other. For each card there are three separate pieces, from top to bottom:
- The FRAME: tall, with one big empty hole. The game puts the picture and the text of the card in the hole.
- The NAME STRIP: a long flat strip for the name of the card. Its middle is smooth, bright, warm cream parchment, because dark letters stand on it. Only its two ends are decorated.
- The CREST: one small ornament. The game lays it over the middle of the lower edge of the frame.

These pieces make the player want to own the card, but they are also shown small, so this matters most:
- My game makes the frames longer and shorter. Put all decoration in the four corners, inside the lighter grey corner shapes. The four sides between the corners are straight, and look the same all the way along. No ornament in the middle of a side.
- The sides stay as thin as the grey shape. The hole stays big, empty and without any paint.
- Left and right halves mirror each other. All three frames have exactly the same size and the same hole.
- Each card has its own strong main color and material. Somebody who sees them as small as a stamp must still tell the three apart.
- Flat front view. No tilt and no perspective."""
SINGLE = """These pieces are shown small, so this matters most:
- Calm and simple shapes with a strong outline. Decoration only along the rim.
- Left and right halves mirror each other.
- Flat front view. No tilt and no perspective."""


def prompt(name):
    title, ids, ground = SHEETS[name]
    framed = name != 'parts'
    color, code = ('green', '#00FF00') if ground == GREEN else ('pink', '#FF00FF')
    first = ('Create one new image: a sheet with the frames of 3 playing cards' if framed else 'Create one new image: a sheet of 8 small parts for playing cards')
    look = LOOK.replace('like the monster portraits', 'like the six painted frames')
    if framed:
        listed = '\n\n'.join(f'{place} card: {FRAMES[card][0]}.\n- Corners of the frame: {FRAMES[card][1]}.\n- Ends of the name strip: {FRAMES[card][2]}.\n- Crest: {FRAMES[card][3]}.'
                             for place, card in zip(('Left', 'Middle', 'Right'), ids))
    else:
        where = ('Top row, first', 'Top row, second', 'Top row, third', 'Top row, last', 'Below, the largest one on the left', 'Below, the small one in the middle',
                 'Below, on the right', 'At the bottom right')
        listed = '\n'.join(f'- {place}: {PARTS[part][2]}.' for place, part in zip(where, ids))
    ground_words = GROUND.format(color=color, code=code, holes=f' The holes of the three frames are the same flat {color}.' if framed else '')
    return (f'{first} for my dark fantasy gem matching game.\n\n{TWO}\n\n{look}\n\n{CARDS if framed else SINGLE}\n\n{ground_words}\n\n'
            f'Layout: one landscape, 3:2 image, as large and sharp as you can make it. Nothing touches the piece next to it.\n\nWhat to paint:\n{listed}\n')


def pieces(name):
    """Each piece of a sheet: its file name and its box."""
    if name == 'parts':
        return [(part, PARTS[part][0]) for part in PARTS]
    return [(f'{kind}-{card}', (left + at * 512, top, right + at * 512, bottom))
            for at, card in enumerate(SHEETS[name][1])
            for kind, (left, top, right, bottom) in (('frame', FRAME), ('name', NAME), ('crest', CREST))]


def shape_sheet(name):
    big, ground = 2, SHEETS[name][2]
    sheet = Image.new('RGB', (WIDE * big, HIGH * big), ground)
    draw = ImageDraw.Draw(sheet)
    metal, light, plate, cream = (110, 114, 124), (150, 154, 164), (52, 56, 68), (214, 206, 186)

    def panel(box, color, inset=0, round_by=14):
        left, top, right, bottom = box
        draw.rounded_rectangle([value * big for value in (left + inset, top + inset, right - inset, bottom - inset)], max(round_by - inset / 2, 2) * big, fill=color)

    for piece, box in pieces(name):
        left, top, right, bottom = box
        kind = piece.split('-')[0]
        if kind == 'frame':
            panel(box, metal, round_by=22)
            for x in (left, right - CORNER):
                for y in (top, bottom - CORNER):
                    panel((x, y, x + CORNER, y + CORNER), light, round_by=22)
            # The hole is a cross at the corners, so the ornaments may reach in a little.
            panel(box, ground, RIM, 20)
            for x, turn in ((left + RIM, 1), (right - RIM, -1)):
                for y, down in ((top + RIM, 1), (bottom - RIM, -1)):
                    reach = CORNER - RIM
                    draw.polygon([(value[0] * big, value[1] * big) for value in ((x, y), (x + reach * turn, y), (x, y + reach * down))], fill=light)
        elif kind == 'name':
            panel(box, metal, round_by=10)
            panel((left + 46, top, right - 46, bottom), cream, 8, 6)
        elif kind == 'crest':
            draw.ellipse([value * big for value in box], fill=light)
        else:
            shape = PARTS[piece][1]
            if shape == 'round':
                for inset, color in ((0, metal), (26, (60, 96, 170))):
                    draw.ellipse([value * big for value in (left + inset, top + inset, right - inset, bottom - inset)], fill=color)
            elif shape == 'star':
                x, y, size = (left + right) / 2, (top + bottom) / 2 + 8, (right - left) / 2
                turns = np.arange(10) * np.pi / 5 - np.pi / 2
                reach = np.where(np.arange(10) % 2, size * .5, size)
                draw.polygon([(float(x + np.cos(turn) * r) * big, float(y + np.sin(turn) * r) * big) for turn, r in zip(turns, reach)], fill=(200, 160, 60) if piece == 'star' else plate)
            elif shape == 'cut':
                for inset, color in ((0, metal), (18, plate)):
                    slant = 60 - inset * .4
                    a, b, c, d = left + inset, top + inset, right - inset, bottom - inset
                    draw.polygon([(px * big, py * big) for px, py in ((a + slant, b), (c - slant, b), (c, b + slant), (c, d - slant), (c - slant, d), (a + slant, d), (a, d - slant), (a, b + slant))], fill=color)
            elif shape == 'pill':
                panel(box, metal, round_by=(bottom - top) / 2)
                panel(box, plate, 18, (bottom - top) / 2)
            else:
                panel(box, cream if piece == 'text' else plate, round_by=10)
    return sheet.resize((WIDE, HIGH), Image.LANCZOS)


def without_ground(sheet, ground):
    """The flat color becomes see-through, and edges lose their shine of it."""
    pixels = np.asarray(sheet.convert('RGB'), dtype=np.float32)
    red, green, blue = np.moveaxis(pixels, 2, 0)
    extra = green - np.maximum(red, blue) if ground == GREEN else np.minimum(red, blue) - green
    alpha = 1 - np.clip((extra - 12) / 190, 0, 1)
    solid = (pixels - (1 - alpha[..., None]) * np.array(ground)) / np.maximum(alpha, .05)[..., None]
    if ground == GREEN:
        solid[..., 1] = np.minimum(solid[..., 1], np.maximum(solid[..., 0], solid[..., 2]))
    else:   # pink edges turn grey
        edge = (alpha < .98)
        limit = np.maximum(solid[..., 1], 0)
        for channel in (0, 2):
            solid[..., channel] = np.where(edge, np.minimum(solid[..., channel], limit), solid[..., channel])
    alpha[alpha < .08] = 0
    return Image.fromarray(np.dstack([np.clip(solid, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')


def cut(name, file, out=OUT):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    sheet = without_ground(Image.open(file).convert('RGB').resize((WIDE, HIGH), Image.LANCZOS), SHEETS[name][2])
    for piece, (left, top, right, bottom) in pieces(name):
        if piece == 'name-warlord':   # its cloth hangs down, so the paper would not be in the middle
            bottom = 782
        # A thorn or a leaf may reach a little past its shape, but never into the next piece.
        room = sheet.crop((max(left - 14, 0), max(top - 18, 0), min(right + 14, WIDE), min(bottom + 18, HIGH)))
        if name in MIRRORED and piece.startswith('frame'):   # the right half gets the clean left half
            half = room.crop((0, 0, room.width // 2, room.height))
            room.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (room.width - half.width, 0))
        image = room.crop(room.getchannel('A').point(lambda value: 255 * (value > 40)).getbbox())
        if piece == 'inside':   # only the even middle, without its edge
            image = image.crop((20, 20, image.width - 20, image.height - 20)).convert('RGB')
        image.save(out / f'{piece}.webp', quality=90, method=6)
        print(piece, image.size)


def main():
    task, *rest = sys.argv[1:] or ['']
    if task == 'prompt' and len(rest) == 1 and rest[0] in SHEETS:
        print(prompt(rest[0]))
    elif task == 'shapes' and len(rest) == 1:
        for name in SHEETS:
            shape_sheet(name).save(Path(rest[0]) / f'{name}-shapes.png')
    elif task == 'cut' and len(rest) in (2, 3) and rest[0] in SHEETS:
        cut(*rest)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
