"""Village art comes as painted sheets from an image maker, like the enemy portraits.

    python tools/village_sheets.py prompt villagers     # the words to paste: villagers, buildings or land
    python tools/village_sheets.py shapes out_folder    # the shape sheets to attach for buildings and land
    python tools/village_sheets.py cut villagers sheet.png   # cuts the villagers into the game
    python tools/village_sheets.py cut villagers-2 sheet.png # cuts the 15 faces of the second sheet into the game
    python tools/village_sheets.py cut land sheet.png        # cuts the pieces of land into the game
    python tools/village_sheets.py cut buildings sheet.png   # cuts the buildings into the game

Attach styles/enemies.webp with every prompt: it is the look to match. Buildings and land
also need their shape sheet, so that everything keeps its form, angle and place.
Needs pillow. Cutting land and buildings also needs opencv-python-headless.
"""
import sys
from pathlib import Path

ART = Path(__file__).resolve().parent.parent / 'styles' / 'village'
NAVY = (0, 7, 34)
ORIGINALS = ('Green Slime, Cave Rat, Skeleton Warrior, Forest Troll, Goblin Scout, Cave Bat, Stone Guardian, Skeleton Mage, '
             'Poison Lizard, Mana Fish, Orc Brute, Dark Witch, Stone Colossus, Vampire Lord, Stone Shaper, Dragon')

# One face for every name in WORKER_NAMES in src/camp.js, in the same order.
VILLAGERS = {
    'Pip': 'a cheerful lad of about eighteen, light freckled skin, messy chestnut brown hair, a crooked grin with a chipped tooth, bright hazel eyes, a patched moss green tunic and a rust red neckerchief.',
    'Mora': 'a steady woman in her thirties, deep brown skin, thick black curls held back by an ochre headband, calm dark eyes, a small knowing smile, a dark teal wool cloak with a bronze pin.',
    'Bram': 'a big broad man in his forties, ruddy light skin, a full ginger beard with one braid, a nose that was broken once, warm grey eyes with laugh lines, a brown leather jerkin over a cream shirt.',
    'Tilly': 'a lively young woman, warm tan skin, two thick honey blond braids, a wide straw hat with a dark red band, green eyes, an open smile, a faded blue dress with a laced leather bodice.',
    'Osk': 'a quiet giant of a man, pale weathered skin, a shaved head, a short grey blond beard, an old scar through one eyebrow, gentle pale blue eyes, a heavy grey fur collar over dark wool.',
    'Wren': 'a sharp eyed young woman, olive skin, short choppy black hair, a small feather behind one ear, a curious half smile, amber brown eyes, a forest green hood pushed back on her shoulders.',
    'Dag': 'a stocky old fisherman type, sun browned wrinkled skin, a bushy white beard, a dark blue knitted cap, squinting merry blue eyes, a thick cream sweater with a rope collar.',
    'Fenna': 'a tall confident woman, pale skin with rosy cheeks, long wavy copper red hair with small braids, grey green eyes, a proud smile, a dark red wool dress with a bronze brooch.',
    'Rook': 'a lean man of about thirty, dark brown skin, short black locs tied back, a neat goatee, watchful dark eyes, a wry smile, a black leather coat with a high collar and a silver earring.',
    'Isla': 'a gentle young woman, fair skin, long ash brown hair in a loose side braid with tiny blue flowers, soft blue eyes, a kind smile, a sky blue hooded cloak with silver trim.',
    'Gus': 'a round jolly man in his fifties, light rosy skin, bald on top with grey curls at the sides, a huge curled grey moustache, twinkling brown eyes, a mustard yellow vest over a rolled up shirt.',
    'Nell': 'a tough older woman, light brown skin with deep smile lines, iron grey hair in a tight bun, one raised eyebrow, warm brown eyes, a dark plum shawl over a plain grey dress.',
    'Hob': 'a small wiry old man, pale spotted skin, big ears, wild white hair, thick eyebrows, a toothy friendly grin, round brass spectacles, a worn brown coat with many patches.',
    'Yara': 'a bold young woman, golden brown skin, long straight black hair with red beads and a side braid, dark almond shaped eyes, a determined smile, a burnt orange scarf over leather.',
    'Finn': 'a handsome easygoing man in his twenties, lightly tanned skin, shaggy sandy blond hair, short stubble, sea green eyes, a relaxed smile, an open collar linen shirt and a dark blue vest.',
    'Greta': 'a strong square jawed woman in her forties, light skin with a smudge of soot on one cheek, short blond hair under a dark red head scarf, steel blue eyes, a firm honest smile, a heavy leather apron.',
    'Milo': 'a dreamy young man, light brown skin, a mop of dark brown curls, thin round glasses, thoughtful brown eyes, a shy smile, a deep violet scholar robe with a simple gold trim.',
    'Sunna': 'a radiant woman in her thirties, very dark skin, short cropped black hair, large golden earrings, bright brown eyes, a warm wide smile, a sun yellow wrap over a white dress.',
    'Tam': 'a serious youth of about nineteen, East Asian features, black hair in a topknot with loose strands, a small scar on the chin, focused dark eyes, a faint smile, a grey green quilted jacket.',
    'Edda': 'a wise old woman, pale deeply wrinkled skin, long silver white hair in two braids, clear light blue eyes, a gentle smile, a dark blue hooded cloak with a carved bone clasp.',
}
BUILDINGS = {
    'hall-1': 'Great Hall, a small timber hall with a deep blue shingle roof, a red banner and warm lit windows',
    'hall-2': 'Great Hall, now stone walls and one round tower on the right with a pointed blue roof and a red banner',
    'hall-3': 'Great Hall with two round blue roofed towers, left and right, with banners',
    'hall-4': 'Great Hall as a small castle: blue roofed towers left, right and behind, with banners',
    'farm-2': 'Farm: a brown roofed cottage, a fenced field of golden wheat, and a round stone windmill tower with a red cap. The windmill has NO sails, because the game adds turning sails itself',
    'lodge-1': 'Hearth Inn, a cosy inn with a mossy green roof, a stone chimney, a hanging sign and barrels',
    'lodge-2': 'Hearth Inn, longer, with a second taller part, more lit windows and more barrels',
    'infirmary-1': 'Healer\'s House, a cottage with a jade green roof, a stone chimney, a white sign with a red cross and a small herb garden',
    'prospector-1': 'Jeweler, a cottage with a rich purple roof, a blue gem over the door and small purple and red crystals beside it',
    'prospector-2': 'Jeweler, the same cottage with huge purple, blue and green crystals growing around it',
    'scriptorium-1': 'Scriptorium, a teal roofed library house with a round stone tower with a pointed teal roof, and open scrolls by the door',
    'scriptorium-2': 'Scriptorium, the same with a second smaller stone tower on the right with a golden dome and a telescope',
    'smithy-1': 'Smithy, a dark grey stone forge with a slate roof, a tall chimney, an anvil, and an open furnace glowing orange on the left end',
    'tannery-1': 'Tannery, a brown roofed workshop with animal hides stretched on wooden frames, and barrels',
    'market-1': 'Market, two wooden stalls full of fruit and goods, one with a red and white striped awning, one with a blue and white striped awning, crates around them',
    'yard-1': 'Training Yard, a small red roofed hut, a fenced dirt yard with two straw training dummies, a red banner and a round archery target',
}
LAND = {
    'forest-1': 'Forest: a ring of dark pines and rust colored autumn trees around a small dark clearing',
    'hills-1': 'Mountains: craggy grey peaks with snow caps, a timbered mine entrance, loose rocks and a few blue and purple crystals',
    'water-1': 'Lake: deep teal water with lily pads, a stony shore, reeds, a small wooden dock and trees',
    'plains-1': 'Wheat field: thick golden wheat, a scarecrow, a wooden fence, straw bales and an autumn tree',
    'ruins-1': 'Ruins: broken pillars and a stone gate with glowing cyan runes, cracked mossy paving and a fallen stone head',
    'lot-1': 'Building plot: a flat patch of dirt marked off with four wooden posts and rope, with a few planks',
}
# The middle of each face on the finished sheet, 1536 by 1024, and the side of the square to cut.
FACES = [(175, 115), (480, 115), (772, 115), (1085, 115), (1388, 110),
         (185, 378), (478, 378), (782, 378), (1105, 378), (1395, 378),
         (165, 634), (480, 634), (772, 634), (1095, 634), (1392, 634),
         (185, 890), (482, 890), (780, 890), (1095, 890), (1396, 890)]
FACE_CUT, FACE_SIZE = 222, 224
# Where each thing sat in its first picture. The sheets were laid out from these, so they never change.
BOXES = {
    'hall-1': (44, 133, 495, 465), 'hall-2': (44, 89, 495, 465), 'hall-3': (40, 82, 495, 465),
    'hall-4': (40, 16, 495, 465), 'farm-2': (5, 143, 491, 462), 'lodge-1': (63, 150, 459, 449),
    'lodge-2': (63, 88, 483, 449), 'infirmary-1': (78, 144, 465, 440), 'prospector-1': (75, 157, 474, 437),
    'prospector-2': (53, 154, 482, 437), 'scriptorium-1': (62, 79, 482, 445), 'scriptorium-2': (62, 79, 486, 445),
    'smithy-1': (57, 101, 482, 437), 'tannery-1': (58, 170, 482, 435), 'market-1': (61, 225, 481, 433),
    'yard-1': (45, 182, 483, 446), 'forest-1': (63, 105, 631, 525), 'hills-1': (49, 104, 632, 508),
    'water-1': (41, 192, 641, 491), 'plains-1': (55, 152, 633, 522), 'ruins-1': (45, 98, 630, 529),
    'lot-1': (78, 278, 449, 424),
}
SHEETS = {'buildings': (BUILDINGS, 4, 4, 512), 'land': (LAND, 3, 2, 683)}

PAINT = """- Painterly dark fantasy digital art with fine detail. It must look hand painted, never like a 3D render, clay, plastic, a toy, a photo or a flat cartoon.
- Crisp dark outlines, sharp chiseled highlights, deep black shadows, strong contrast."""


def numbered(things):
    return '\n'.join(f'{n}. {thing}' for n, thing in enumerate(things, 1))


def villagers_prompt():
    return f"""Create one new image: a sheet of 20 villager portraits for my dark fantasy gem game.

The attached picture is the style reference. It shows 16 finished monster portraits: {ORIGINALS}. Do not redraw or copy them. The villagers must look like the same artist painted them on the same day, for the same game.

Match the way the attached sheet is painted:
{PAINT}
- Rich colors: one main color for each person, plus one accent color.
- Real texture: single hairs, freckles, wrinkles, weathered skin, worn leather, coarse wool, scratched metal.
- Warm main light from above, and a thin cool violet blue light along the edges.
- The bottom of each bust fades out in rough, ragged brush strokes.

But these are not monsters. They are the friendly people of my village:
- Ordinary, likeable humans you would want on your side: brave, warm and a little rough from hard work.
- Natural human eyes that do not glow. No fangs, no evil grins, no angry stares, no blood.
- 20 clearly different people. Give each one a different face shape, nose, jaw, age and build, not the same face with other hair.
- Believable grown faces with character. Not pretty dolls, not anime, not a children's book.
- Simple medieval village clothes. No crowns, no armor, no weapons and no tools. No hands in the picture.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 5 columns and 4 rows, all cells the same size, one person in each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Head and shoulders only, face turned slightly to the side or toward us. Every head is the same size and in the middle of its cell.
- Hair, hats and shoulders stay inside their own cell with a little space around them. Nothing crosses into the next cell.
- The whole background is one plain, very dark navy blue, almost black, like the attached picture.
- No lines between the cells, no frames, no text, no names, no numbers.

The 20 people. The names are only for you, do not write them in the picture:
{numbered(f'{name}: {look}' for name, look in VILLAGERS.items())}
"""


def places_prompt(kind):
    things, columns, rows, _ = SHEETS[kind]
    what = {'buildings': 'village buildings', 'land': 'pieces of land'}[kind]
    shape = 'square' if columns == rows else 'landscape, 3:2'
    extra = ("""- Buildings that appear more than once are the same building growing bigger. Keep their walls, roof and colors the same each time.
- Old, lived in and cosy: uneven shingles, chipped stone, mossy edges, rough wood grain, warm yellow light in the windows.
""" if kind == 'buildings' else """- Wild and old: rough bark, single leaves, cracked stone, wet edges, deep shadow between things.
""")
    return f"""Repaint the {what} in my game. Make one new image.

I attached two pictures:
- The picture with {len(things)} {what} shows WHAT to paint. These are plain 3D models that look too blocky and too much like toys.
- The picture with 16 monster portraits shows HOW to paint. Use only its painting style. Do not put monsters in the new image.

Keep from the picture with the {what}:
- The same {len(things)} things in the same grid of {columns} columns and {rows} rows, in the same order.
- Each one keeps its place, size, outline, colors and the direction it faces. If I lay the new image over the old one, they must line up.
- The same camera, looking down at an angle. Do not turn anything and do not make it bigger or smaller.

Paint it like the monster portraits:
{PAINT}
- Rich, deep colors with one main color for each thing.
{extra}- Warm main light from the upper left, and a thin cool violet blue light along the edges.
- Strong clear shapes, because each one is shown small in the game.

Layout:
- One {shape} image, as large and sharp as you can make it.
- The whole background is one plain, very dark navy blue, almost black. Nothing around the things but that: no sky, no grass, no glow and no shadow on the background.
- The patch of ground under each thing ends in a clear edge. Nothing crosses into the next cell.
- No people, no lines between the cells, no frames, no text, no numbers.

What is in each cell, from left to right, top to bottom:
{numbered(things.values())}
"""


def fitted(kind):
    """Where each picture sits on its shape sheet: name, scale, left and top. Cutting uses the same numbers."""
    from PIL import Image
    things, columns, _, cell = SHEETS[kind]
    for n, name in enumerate(things):
        art = Image.open(ART / f'{name}.webp').convert('RGBA')
        left, top, right, bottom = BOXES[name]
        scale = cell * .9 / max(right - left, bottom - top)
        yield (name, art, scale, round((n % columns + .5) * cell - (left + right) / 2 * scale),
               round((n // columns + .5) * cell - (top + bottom) / 2 * scale))


def shapes(folder):
    from PIL import Image
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for kind, (_, columns, rows, cell) in SHEETS.items():
        sheet = Image.new('RGB', (columns * cell, rows * cell), NAVY)
        for _, art, scale, x, y in fitted(kind):
            # Faint cast shadows are left out. They would only be copied into the paint.
            art.putalpha(art.getchannel('A').point(lambda a: max(0, min(255, (a - 120) * 3))))
            art = art.resize((round(art.width * scale), round(art.height * scale)), Image.LANCZOS)
            sheet.paste(art, (x, y), art)
        sheet.save(folder / f'{kind}-shapes.png')


def cut_villagers(sheet):
    """Faces fill round frames in the game, so each is cut closer than its cell."""
    from PIL import Image
    picture = Image.open(sheet).convert('RGB')
    grow = picture.width / 1536
    faces = Image.new('RGB', (5 * FACE_SIZE, 4 * FACE_SIZE))
    for n, (x, y) in enumerate(FACES):
        # Stay inside the cell, so no neighbor shows.
        left = min(max(x - FACE_CUT / 2, n % 5 * 307.2 + 4), (n % 5 + 1) * 307.2 - 4 - FACE_CUT)
        top = min(max(y - FACE_CUT / 2, n // 5 * 256 + 4), (n // 5 + 1) * 256 - 4 - FACE_CUT)
        box = [edge * grow for edge in (left, top, left + FACE_CUT, top + FACE_CUT)]
        faces.paste(picture.resize((FACE_SIZE, FACE_SIZE), Image.LANCZOS, box), (n % 5 * FACE_SIZE, n // 5 * FACE_SIZE))
    faces.save(ART / 'faces.webp', quality=90, method=6)


def cut_more_villagers(sheet):
    """The second sheet: 15 faces, 5 by 3, for styles/village/faces-2.webp."""
    from PIL import Image
    picture = Image.open(sheet).convert('RGB')
    wide, high = picture.width / 5, picture.height / 3
    side = min(wide, high) * .92
    faces = Image.new('RGB', (5 * FACE_SIZE, 3 * FACE_SIZE))
    for n in range(15):
        left, top = n % 5 * wide + (wide - side) / 2, n // 5 * high + (high - side) * .4
        faces.paste(picture.resize((FACE_SIZE, FACE_SIZE), Image.LANCZOS, (left, top, left + side, top + side)), (n % 5 * FACE_SIZE, n // 5 * FACE_SIZE))
    faces.save(ART / 'faces-2.webp', quality=90, method=6)


def without_background(picture):
    """Clears the plain dark blue, also inside gates and between branches, and keeps soft edges."""
    import cv2
    import numpy as np
    rgb = np.asarray(picture.convert('RGB')).astype(np.float32)
    plain = np.median(rgb[:12].reshape(-1, 3), 0)
    away = np.abs(cv2.GaussianBlur(rgb, (0, 0), .6) - plain).max(-1)
    count, spots, stats, _ = cv2.connectedComponentsWithStats((away < 13).astype(np.uint8), connectivity=4)
    empty = np.isin(spots, [n for n in range(1, count) if stats[n, cv2.CC_STAT_AREA] > 160])
    # Near the empty part, paint fades by how much it still looks like the background.
    edge = cv2.dilate(empty.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    alpha = np.where(empty, 0, np.where(edge, np.clip((away - 8) / 45, 0, 1), 1))
    clean = np.where(alpha[..., None] > 0, (rgb - (1 - alpha[..., None]) * plain) / np.maximum(alpha[..., None], .15), 0)
    return np.dstack([clean.clip(0, 255), alpha * 255]).round().astype(np.uint8)


def pieces(kind, picture, cut):
    """Every piece in the frame of the old picture, so it lands where the old one stood."""
    from PIL import Image
    _, columns, _, cell = SHEETS[kind]
    grow = picture.width / (columns * cell)
    for n, (name, art, scale, x, y) in enumerate(fitted(kind)):
        # The old picture's frame can be wider than its cell, so the neighbors are cleared first.
        left, top = n % columns * cell * grow, n // columns * cell * grow
        alone = Image.new('RGBA', cut.size)
        box = [round(edge) for edge in (left, top, left + cell * grow, top + cell * grow)]
        alone.paste(cut.crop(box), box[:2])

        def framed(sheet, art=art, scale=scale, x=x, y=y):
            frame = (x * grow, y * grow, (x + art.width * scale) * grow, (y + art.height * scale) * grow)
            return sheet.transform(art.size, Image.EXTENT, frame, Image.BICUBIC)
        yield name, alone, framed


def keep(piece, name):
    piece.save(ART / f'{name}.webp', quality=88, method=6)


def cut_land(sheet):
    """The second look of a land is its mirror image."""
    from PIL import Image, ImageOps
    picture = Image.open(sheet)
    for name, alone, framed in pieces('land', picture, Image.fromarray(without_background(picture))):
        keep(framed(alone), name)
        if name != 'lot-1':
            keep(ImageOps.mirror(framed(alone)), f'{name[:-1]}2')


# Outlines of the parts that are used again, on a 1254 sheet.
CRYSTALS = [(243, 815), (256, 801), (269, 815), (270, 829), (278, 825), (287, 838), (284, 856), (286, 862), (281, 873), (240, 874),
            (223, 867), (222, 857), (230, 853), (226, 845), (232, 836), (242, 842)]
FLAG = [(94, 68), (100, 68), (101, 74), (134, 75), (131, 84), (118, 92), (101, 93), (100, 102), (94, 102)]


def lifted(cut, outline):
    from PIL import Image, ImageChops, ImageDraw
    mask = Image.new('L', cut.size)
    ImageDraw.Draw(mask).polygon(outline, fill=255)
    part = cut.copy()
    part.putalpha(ImageChops.multiply(cut.getchannel('A'), mask))
    return part.crop(mask.getbbox())


def cut_buildings(sheet):
    """The three levels that are not on the sheet are put together from parts that are. Spots are for a 1254 sheet."""
    import numpy as np
    from PIL import Image, ImageOps
    picture = Image.open(sheet).convert('RGB').resize((1254, 1254), Image.LANCZOS)
    cut = Image.fromarray(without_background(picture))
    crystals = np.asarray(lifted(cut, CRYSTALS)).copy()
    color = crystals[..., :3].astype(float)
    # Purple and red crystals turn blue. The stones below them keep their color.
    bright, gem = color.max(-1), (color.max(-1) - color.min(-1) > 70)
    white = color.min(-1) / 255
    crystals[..., :3][gem] = np.stack([bright * white * .8, bright * (.5 + .5 * white), bright], -1)[gem]
    crystals = Image.fromarray(crystals)
    flag, barrels = lifted(cut, FLAG), cut.crop((545, 511, 599, 561))
    for name, alone, framed in pieces('buildings', picture, cut):
        keep(framed(alone), name)
        if name == 'hall-4':
            alone.alpha_composite(ImageOps.mirror(crystals), (944, 196))
            alone.alpha_composite(crystals, (1184, 204))
            keep(framed(alone), 'hall-5')
        elif name == 'farm-2':
            # Without the mill. The wheat in front of it is yellow, the mill is not.
            paint = np.asarray(alone).copy()
            mill = paint[355:502, 55:152]
            rows = np.arange(355, 502)[:, None]
            red, green, blue = (mill[..., k].astype(int) for k in range(3))
            wheat = (rows > np.where(np.arange(55, 152) < 68, 480, 487)) & (red - blue > 62) & (green > red * .55)
            mill[..., 3][~wheat] = 0
            paint[464:488, 150:162, 3] = 0   # the shadow of the mill
            keep(framed(Image.fromarray(paint)), 'farm-1')
        elif name == 'smithy-1':
            alone.alpha_composite(flag, (84, 1032))
            alone.alpha_composite(barrels, (222, 1146))
            keep(framed(alone), 'smithy-2')


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'prompt' and sys.argv[2] in ('villagers', *SHEETS):
        print(villagers_prompt() if sys.argv[2] == 'villagers' else places_prompt(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == 'shapes':
        shapes(sys.argv[2])
    elif len(sys.argv) == 4 and sys.argv[1:3] == ['cut', 'villagers']:
        cut_villagers(sys.argv[3])
    elif len(sys.argv) == 4 and sys.argv[1:3] == ['cut', 'villagers-2']:
        cut_more_villagers(sys.argv[3])
    elif len(sys.argv) == 4 and sys.argv[1:3] == ['cut', 'land']:
        cut_land(sys.argv[3])
    elif len(sys.argv) == 4 and sys.argv[1:3] == ['cut', 'buildings']:
        cut_buildings(sys.argv[3])
    else:
        sys.exit(__doc__)
