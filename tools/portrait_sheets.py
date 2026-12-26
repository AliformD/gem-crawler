"""Enemy portraits come as one sheet per world, painted by an image maker.

    python tools/portrait_sheets.py prompt 2              # the words to paste for World 2
    python tools/portrait_sheets.py cut 2 sheet.png       # cuts the sheet into the game

The descriptions are in portrait-prompts.json. Attach styles/enemies.webp with
every prompt: it is the look to match. Cutting needs pillow.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORLDS = json.loads((ROOT / 'tools' / 'portrait-prompts.json').read_text())
KEEP = ('Green Slime, Cave Rat, Skeleton Warrior, Forest Troll, Goblin Scout, Cave Bat, Stone Guardian, Skeleton Mage, '
        'Poison Lizard, Mana Fish, Orc Brute, Dark Witch, Stone Colossus, Vampire Lord, Stone Shaper, Dragon')
STYLE = """Match the attached sheet exactly:
- Painterly dark fantasy digital art with fine detail. It must look hand painted, never like a 3D render, clay, plastic, a toy, a photo or a flat cartoon.
- Crisp dark outlines, sharp chiseled highlights, deep black shadows, strong contrast.
- Rich colors: one main color for each creature, plus one accent color.
- Gritty surfaces: scars, cracks, wet scales, single hairs, worn metal and leather.
- Small, intense eyes under a heavy brow, often glowing. No big round toy eyes.
- Warm main light from above, and a thin cool violet blue light along the edges.
- Head and shoulders only. The head is big and fills most of its square, slightly turned or facing us, with a menacing look.
- The bottom of each bust fades out in rough, ragged brush strokes."""
SHAPES = {6: (3, 2), 13: (4, 4), 14: (4, 4)}   # columns and rows by number of portraits
SIZE = 400
# Creatures that stick out of their square on the finished sheet: how far to move the cut, as a share of a square.
NUDGES = {'tide_queen': (0, -.036), 'storm_eel': (0, -.036)}


def prompt(world):
    foes = WORLDS[world]
    columns, rows = SHAPES[len(foes)]
    empty = columns * rows - len(foes)
    listed = '\n'.join(f"{n}. {name.replace('_', ' ').title()}: {look}" for n, (name, look) in enumerate(foes.items(), 1))
    shape = 'square' if columns == rows else 'landscape, 3:2'
    return f"""Create one new image: a sheet of {len(foes)} new enemy portraits for my dark fantasy gem game.

The attached picture is the style reference. It shows the 16 original portraits, which are finished and stay as they are: {KEEP}. Do not redraw or copy them. The new portraits must look like the same artist painted them on the same day.

{STYLE}

Layout:
- One {shape} image, as large and sharp as you can make it.
- An even grid of {columns} columns and {rows} rows, all squares the same size, one creature in each square.
- Fill the grid from left to right, top to bottom, in the order of the list.{f'''
- Leave the last {empty} squares empty, just background.''' if empty else ''}
- Each creature stays inside its own square with a little space around it. Nothing crosses into the next square.
- The whole background is one plain, very dark navy blue, almost black, like the attached picture.
- No lines between the squares, no frames, no text, no numbers.

The {len(foes)} creatures:
{listed}
"""


def cut(world, sheet):
    from PIL import Image
    foes = WORLDS[world]
    columns, rows = SHAPES[len(foes)]
    picture = Image.open(sheet).convert('RGB')
    wide, tall = picture.width / columns, picture.height / rows
    side = min(wide, tall)
    for n, name in enumerate(foes):
        middle, center = (n % columns + .5) * wide, (n // columns + .5) * tall
        right, down = NUDGES.get(name, (0, 0))
        middle, center = middle + right * side, center + down * side
        box = (middle - side / 2, center - side / 2, middle + side / 2, center + side / 2)
        face = picture.crop([round(edge) for edge in box])
        face.thumbnail((SIZE, SIZE), Image.LANCZOS)
        face.save(ROOT / 'styles' / 'foes' / f'{name}.webp', quality=90, method=6)
    name_pictures(world)


def name_pictures(world):
    """Adds the css line of each picture, and drops the World 1 face it borrowed."""
    style = ROOT / 'styles' / f'world-{world}.css'
    code = ROOT / 'src' / 'worlds' / f'world-{world}.js'
    css, script = style.read_text(), code.read_text()
    lines = ''.join(f'[data-enemy={name}]{{--face:url(foes/{name}.webp)}}\n' for name in WORLDS[world] if f'[data-enemy={name}]{{--face' not in css)
    last = css.rfind('[data-enemy=')
    at = css.index('\n', last) + 1 if last >= 0 else 0
    style.write_text(css[:at] + lines + css[at:])
    for name in WORLDS[world]:
        script = re.sub(rf"(id:'{name}',(?:(?!id:')[\s\S])*?)\s?portrait:'\w+',", r'\1', script, count=1)
    code.write_text(script)


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'prompt':
        print(prompt(sys.argv[2]))
    elif len(sys.argv) == 4 and sys.argv[1] == 'cut':
        cut(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
