"""Art for the fight screen comes as painted sheets from an image maker, like the portraits.

    python tools/ui_sheets.py prompt frames       # the words to paste: frames, plates, effects, cards or powers
    python tools/ui_sheets.py shapes out_folder   # the shape sheets to attach for frames and plates
    python tools/ui_sheets.py cut frames sheet.png   # cuts a painted sheet into styles/fight

Attach styles/enemies.webp with every prompt: it is the look to match. Frames and plates also need
their shape sheet. Those two are painted on flat green, so that the outside and the holes can be
cut away. The icons stay on dark navy, because the game shows each one inside a round or square frame.
Needs pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

WIDE, HIGH = 1536, 1024
GREEN = (0, 255, 0)
OUT = Path(__file__).resolve().parent.parent / 'styles' / 'fight'
ICON = 144   # pixels for one icon in the game

# id: (words, shape, width, height, thickness of the metal; 0 means a filled plate).
# Shapes stand in the middle of their cell. Cutting uses the same numbers.
FRAMES = {
    'board': ('Border for the gem board, the most important one. A strong square border of dark iron with a thin worn brass line along its inner edge. One small rough violet crystal set in each corner. The four sides between the corners are plain and straight.', 'square', 432, 432, 44),
    'panel': ('Border for the side panels. The quiet little sister of the first one: a thin square border of the same dark iron, with a small worn brass corner piece in each corner and no crystals.', 'square', 432, 432, 26),
    'portrait': ('Round border for the picture of the enemy. A heavy ring of dark iron and brass with four small claws that hold the picture, at the top, bottom, left and right.', 'round', 424, 424, 48),
    'good': ('Round border for a good effect on the player. A smooth, friendly ring of polished gold with four small blue sapphires.', 'round', 400, 400, 56),
    'bad': ('Border with eight sides for a harmful effect. Rough, dark red iron with short sharp thorns that point outward. It must look dangerous and clearly different from the gold ring, even when it is tiny.', 'eight', 400, 400, 56),
    'item': ('Square border for one item in the bag. Stitched brown leather with a small brass stud in each corner.', 'square', 400, 400, 50),
}
PLATES = {
    'bar-hero': ('Long holder for the health of the hero. A slim iron and brass tube with a small rounded gold cap at each end. The long middle is an empty hole.', 'square', 680, 96, 20),
    'bar-enemy': ('Long holder for the health of the enemy. The same size, but darker and meaner: black iron with a small bone fang at each end. The long middle is an empty hole.', 'square', 680, 96, 20),
    'power': ('Button that is not ready yet. A plate of dark slate with a thin dull iron rim. Cold and quiet, no light.', 'square', 680, 150, 0),
    'power-ready': ('The very same button, now ready to press. Same shape and size, but the rim is bright polished gold with a warm amber light along the inside of the rim. The middle stays dark.', 'square', 680, 150, 0),
    'turn-hero': ('Sign that says it is the turn of the player. A dark blue steel plate with a brass rim and one small sapphire at each end. The middle is empty and dark.', 'square', 520, 140, 0),
    'turn-enemy': ('Sign that says the enemy is acting. The same size, but dark red iron with a jagged rim and one small ruby at each end. The middle is empty and dark.', 'square', 520, 140, 0),
    'combo': ('Sign for the combo number. A dark bronze plate with small flames of worked gold metal curling up at the left and right end. The middle is empty and dark.', 'square', 560, 170, 0),
    'heading': ('Slim plate behind the name of a panel. Dark iron with a thin brass line on top and below, and a small brass diamond at each end. The middle is empty and dark.', 'square', 680, 84, 0),
}

# What can happen to the hero or the enemy. src/fight-effects.js uses the same ids.
EFFECTS = {
    'frenzy': 'two crossed swords wrapped in blood red fire',
    'triple': 'three violet magic sparks that spin around one open hand',
    'reach': 'a gloved hand that stretches out for a glowing orange gem',
    'poison': 'a green skull that melts into poison drops',
    'drained': 'an empty, cracked blue mana bottle with an iron chain around it',
    'stuck': 'a leather boot caught in spider web and thorny vines',
    'waiting': 'a fat gold coin purse that blocks the sand in an hourglass',
    'weak': 'a broken, rusty sword, bent downward, in dull purple light',
    'strong': 'a big jagged axe that glows red hot',
    'armored': 'a heavy steel shield without any scratches',
    'cracked': 'a steel shield split in two, with bright light in the crack',
    'charging': 'a ball of white and yellow lightning between two dark claws',
    'countdown': 'an hourglass of black iron with the last red sand running out',
    'healing': 'a green glowing heart with stitches',
    'faded': 'a pale blue ghostly hand that turns into mist',
    'angry': 'the head of a furious bull with red eyes and steam from its nose',
    'sack': 'a stuffed old thief sack tied with rope',
    'watching': 'one big yellow monster eye with a slit pupil',
    'burning': 'a tall orange flame on black lava rock',
    'frozen': 'a sharp cluster of ice blue crystals',
    'rising': 'a dark blue wave that curls over, with white foam',
    'swarm': 'many small pairs of glowing red eyes in the dark',
    'bomb_walk': 'a round black bomb with a lit fuse and two little running boots',
    'powder_rain': 'three small black bombs with lit fuses that fall like rain',
}
# Cards that stay in play. The ids are the ones in src/cards.js and src/earned-cards.js.
CARDS = {
    'anchor': 'a heavy old iron ship anchor with a bit of rope',
    'bone_ward': 'a small shield made of a skull and crossed bones',
    'gem_heart': 'a heart cut from a pink ruby',
    'regrowth': 'a fresh green sprout with three leaves that grows from dark wood',
    'thorn_coat': 'a piece of green armor covered in long thorns',
    'mana_spring': 'a small stone fountain with glowing blue water',
    'stone_skin': 'a strong arm made of grey cracked stone, with a closed fist',
    'ember_aura': 'a ring of glowing orange embers around a dark coal',
    'rain_dance': 'a storm cloud with silver rain and one small lightning bolt',
    'golden_hour': 'a golden sun half behind dark mountains',
    'candle': 'a burning candle on a small stack of old books',
    'domino': 'three bone dominoes that knock each other over',
    'war_banner': 'a torn red war flag on a spear',
    'last_stand': 'one white feathered wing behind a chipped sword that stands in the ground',
    'brittle': 'a grey rock that bursts into sharp pieces',
    'red_moon': 'a huge blood red full moon',
    'green_season': 'a bright green four leaf clover',
    'high_tide': 'a clear blue wave around a small round sapphire',
    'gold_rush': 'a pickaxe that hits a vein of shining gold ore',
    'violet_dusk': 'a violet evening sky with one bright star over black hills',
    'wild_wind': 'a swirl of orange wind with small leaves in it',
    'encore': 'a smiling gold theater mask with a red ribbon',
    'puppet_strings': 'a wooden hand cross with strings that hold a small wooden puppet',
    'marked': 'a round red and white archery target with an arrow in the middle',
}
# Board powers first, with the ids of BP_DATA. Then the numbers of the run and of the fight.
POWERS = {
    'extend': 'two gems, one red and one blue, that trade places along two curved gold arrows',
    'recolor': 'a paint brush with thick rainbow paint dripping from it',
    'smash': 'a stone hammer that breaks a grey rock',
    'inject': 'a brass syringe filled with glowing pink dye',
    'delete': 'a bright white and gold explosion that throws out gem pieces',
    'rage': 'the screaming face of a warrior with red war paint',
    'blood': 'a dark red gem that drips blood',
    'thorn': 'an emerald gem wrapped in thorny rose vines with one red rose',
    'void': 'a purple gem with a black hole in its middle',
    'jewel': 'a golden royal crown with yellow gems',
    'prism': 'a clear crystal that splits light into a rainbow',
    'storm': 'a blue gem struck by lightning',
    'floor': 'worn stone stairs that lead down into the dark',
    'level': 'a silver star medal with a blue ribbon',
    'gold': 'a small pile of old gold coins',
    'shards': 'three long broken pieces of violet crystal',
    'score': 'a gold trophy cup',
    'kills': 'a plain bone white skull with a crack',
    'health': 'a shining red heart',
    'mana': 'a glowing blue drop of water',
    'xp': 'an open old book with purple light rising from the pages',
    'shield': 'a round wooden shield with an iron rim',
    'attack': 'one steel sword that points up',
    'bag': 'a closed brown leather adventurer bag with a brass buckle',
}

LOOK = '''Paint it like the monster portraits:
- Painterly dark fantasy digital art. It must look hand painted, never like a 3D render, plastic, a photo or a flat cartoon.
- Crisp dark outlines, sharp chiseled highlights, deep shadows, strong contrast.
- Real, worn materials: scratched iron, old brass, chipped crystal, cracked leather.
- Warm main light from the upper left.'''
START = '''Create one new image: a sheet of {what} for my dark fantasy gem matching game.

{pictures}
'''
TWO = '''I attached two pictures:
- The 16 monster portraits show HOW to paint. The new pieces must look like the same artist painted them for the same game. Do not put any monsters in the new image.
- The green picture with plain grey shapes shows WHERE everything goes and how big it is. Paint every piece exactly over its grey shape: same place, same size, same thickness. If I lay the new image over the grey one, they must line up.'''
ONE = '''I attached 16 monster portraits. They show HOW to paint. The new icons must look like the same artist painted them for the same game. Do not put any of these monsters in the new image.'''

BUILD = '''My game stretches these pieces to fit any size, so this matters most:
- Calm and simple. The colorful gems next to them must stay the first thing people see. Put decoration only in the corners and at the ends.
- The straight parts between the corners or ends are plain and look the same all the way along. No ornament in the middle of a side.
- Left and right halves mirror each other.
- Flat front view. No tilt and no perspective.

Background:
- Everything around the pieces is one flat, pure bright green, exactly #00FF00, like in the shape picture. {holes}
- No shadow, no glow and no light on the green. Every piece ends in a clean, sharp edge.
- No green anywhere on the pieces themselves.
- No text, no letters, no numbers and no icons on the pieces. The game writes on them itself.'''

ICONS = '''Every icon is shown very small in the game, about as big as a fingernail, so this matters most:
- One big, simple, bold object in each cell. You must know what it is at a glance, even when it is tiny.
- Bright main object, strong outline, one main color. No small details, no scenery and no second object unless the list asks for it.
- No two icons may look alike.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 6 columns and 4 rows, 24 square cells of the same size, one icon in each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Each object is in the exact middle of its cell and fits inside a circle that fills about three quarters of the cell. The corners of the cell stay empty, because the game cuts the icons into round shapes.
- The whole background is one plain, very dark navy blue, almost black, like the monster picture.
- No lines between the cells, no frames, no circles around the icons, no text, no numbers.'''

# name: (title, what it is, pieces, columns, rows)
SHEETS = {
    'frames': ('Frames', '6 empty frames', FRAMES, 3, 2),
    'plates': ('Bars and buttons', '8 empty bars, buttons and signs', PLATES, 2, 4),
    'effects': ('Effects', '24 effect icons', EFFECTS, 6, 4),
    'cards': ('Lasting cards', '24 magic effect icons', CARDS, 6, 4),
    'powers': ('Powers and numbers', '24 icons', POWERS, 6, 4),
}


def prompt(name):
    _, what, pieces, columns, rows = SHEETS[name]
    built = name in ('frames', 'plates')
    words = START.format(what=what, pictures=TWO if built else ONE) + '\n' + LOOK + '\n\n'
    if built:
        words += BUILD.format(holes='The holes inside the frames are the same flat green.' if name == 'frames'
                              else 'The long holes inside the first two pieces are the same flat green. The other six are filled, dark and smooth in the middle.')
        words += f'''

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- A grid of {columns} columns and {rows} rows with one piece in each cell, as in the green picture. Nothing touches the next cell.'''
    else:
        words += ICONS
    lines = [text[0] if built else text for text in pieces.values()]
    listed = '\n'.join(f'{number}. {line[0].upper() + line[1:].rstrip(".")}.' for number, line in enumerate(lines, 1))
    return f'{words}\n\nWhat is in each cell, from left to right, top to bottom:\n{listed}\n'


def box(name, number):
    """The outer edge of a piece on a sheet of WIDE by HIGH."""
    _, _, pieces, columns, rows = SHEETS[name]
    _, _, wide, high, _ = list(pieces.values())[number]
    x = (number % columns + .5) * WIDE / columns
    y = (number // columns + .5) * HIGH / rows
    return x - wide / 2, y - high / 2, x + wide / 2, y + high / 2


def shape_sheet(name):
    big = 2   # drawn larger, then shrunk, for smooth edges
    sheet = Image.new('RGB', (WIDE * big, HIGH * big), GREEN)
    draw = ImageDraw.Draw(sheet)
    metal, plate = (120, 124, 134), (52, 56, 68)

    def outline(shape, left, top, right, bottom, color):
        edge = [value * big for value in (left, top, right, bottom)]
        if shape == 'round':
            draw.ellipse(edge, fill=color)
        elif shape == 'eight':
            cut = (right - left) * .293
            draw.polygon([(x * big, y * big) for x, y in (
                (left + cut, top), (right - cut, top), (right, top + cut), (right, bottom - cut),
                (right - cut, bottom), (left + cut, bottom), (left, bottom - cut), (left, top + cut))], fill=color)
        else:
            draw.rounded_rectangle(edge, 14 * big, fill=color)

    for number, (_, shape, _, _, thick) in enumerate(SHEETS[name][2].values()):
        left, top, right, bottom = box(name, number)
        outline(shape, left, top, right, bottom, metal)
        inset = thick or 10
        outline(shape, left + inset, top + inset, right - inset, bottom - inset, GREEN if thick else plate)
    return sheet.resize((WIDE, HIGH), Image.LANCZOS)


def without_green(sheet):
    """Green becomes see-through, and edges lose their green shine."""
    pixels = np.asarray(sheet.convert('RGB'), dtype=np.float32)
    red, green, blue = np.moveaxis(pixels, 2, 0)
    extra = green - np.maximum(red, blue)
    alpha = 1 - np.clip((extra - 12) / 190, 0, 1)
    solid = (pixels - (1 - alpha[..., None]) * np.array([3, 249, 4])) / np.maximum(alpha, .05)[..., None]
    solid[..., 1] = np.minimum(solid[..., 1], np.maximum(solid[..., 0], solid[..., 2]))
    alpha[alpha < .08] = 0
    return Image.fromarray(np.dstack([np.clip(solid, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')


def without_navy(sheet):
    """The plain dark ground becomes see-through and glows stay soft. Only for dark places."""
    pixels = np.asarray(sheet.convert('RGB'), dtype=np.float32)
    ground = np.median(pixels[:8].reshape(-1, 3), axis=0)
    away = np.abs(pixels - ground).max(axis=2)
    alpha = np.clip((away - 10) / 60, 0, 1)
    solid = (pixels - (1 - alpha[..., None]) * ground) / np.maximum(alpha, .05)[..., None]
    return Image.fromarray(np.dstack([np.clip(solid, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')


def repeating(frame, corner, blend=48):
    """Makes the sides between the corners start the way they end, so the game can repeat them."""
    pixels = np.asarray(frame, dtype=np.float32)
    for _ in range(2):   # the width, then the height
        end = pixels.shape[1] - corner
        side = pixels[:, corner:end]
        fade = np.linspace(0, 1, blend)[None, :, None]
        joined = side[:, :-blend].copy()
        joined[:, :blend] = side[:, -blend:] * (1 - fade) + side[:, :blend] * fade
        pixels = np.concatenate([pixels[:, :corner], joined, pixels[:, end:]], axis=1).transpose(1, 0, 2)
    return Image.fromarray(pixels.astype(np.uint8), 'RGBA')


CORNERS = {'board': 72, 'panel': 48}   # must match border-image in styles/fight-art.css


def cut(name, file):
    OUT.mkdir(exist_ok=True)
    sheet = Image.open(file).convert('RGB').resize((WIDE, HIGH), Image.LANCZOS)
    _, _, pieces, columns, rows = SHEETS[name]
    if name not in ('frames', 'plates'):
        without_navy(sheet).resize((ICON * columns, ICON * rows), Image.LANCZOS).save(OUT / f'{name}.webp', quality=86, method=6)
        return
    sheet = without_green(sheet)
    wide, high = WIDE // columns, HIGH // rows
    for number, piece in enumerate(pieces):
        x, y = number % columns * wide, number // columns * high
        cell = sheet.crop((x, y, x + wide, y + high))
        shape = pieces[piece][1]
        # Round pieces keep their middle, so that a longer thorn does not push the hole aside.
        image = cell.crop((16, 16, 496, 496)) if shape != 'square' else cell.crop(cell.getchannel('A').getbbox())
        if piece in CORNERS:
            image = repeating(image, CORNERS[piece])
        image.save(OUT / f'{piece}.webp', quality=90, method=6)
        print(piece, image.size)


if __name__ == '__main__':
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    task, where = sys.argv[1:3]
    if task == 'prompt':
        print(prompt(where))
    elif task == 'shapes':
        for sheet in ('frames', 'plates'):
            shape_sheet(sheet).save(Path(where) / f'{sheet}-shapes.png')
    elif task == 'cut':
        cut(where, sys.argv[3])
    else:
        sys.exit(__doc__)
