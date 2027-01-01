"""Painted sheets for the bigger village: hero homes, new buildings, grounds and small icons.

    python tools/village_new_sheets.py list                    # every sheet and what it is
    python tools/village_new_sheets.py prompt homes-1          # the words to paste
    python tools/village_new_sheets.py guide out.png           # the clearing to attach for the grounds
    python tools/village_new_sheets.py cut homes-1 sheet.png   # cuts a painted sheet into the game

Pictures to attach: the painted buildings for homes, buildings and towns, styles/enemies.webp for the icons
(the finished upgrades sheet for hero-1 and hero-2), the painted lands and the guide for the grounds.
Buildings need no shape sheet: cutting finds each
thing in its cell. Needs pillow, numpy and opencv-python-headless.
"""
import sys
from pathlib import Path

from ui_sheets import ICON, LOOK, ONE, START, without_navy
from village_sheets import ART, PAINT, numbered, without_background

# Every building picture has this size. The thing stands on the line FLOOR, in the middle of CENTER.
FRAME, CENTER, FLOOR = (520, 500), 268, 452
MOST_WIDE, MOST_HIGH = 456, 440

# Three looks for each hero: the first home, a bigger one, and the full one.
HOMES = {
    'home_warlord': ('the Warlord', [
        'a small war lodge of dark, heavy timber with a roof of blood red hides, two huge crossed tusks over the door and a rack with two axes',
        'the same lodge, longer, with a wall of sharp wooden spikes in front, one burning iron fire bowl and a red war banner',
        'the same lodge as a small fortress: a second taller hall behind it, spikes all around, two fire bowls, big red banners and a horned beast skull over the door']),
    'home_sentinel': ('the Sentinel', [
        'a low, round, very thick stone tower with a flat top, dark green ivy, a heavy iron door and one big emerald green shield above it',
        'the same round tower, taller, with a low strong stone wall around its foot and a green banner',
        'the same round tower, twice as tall, with a high stone wall, a second smaller round tower, green banners and thorny rose vines on the walls']),
    'home_arcanist': ('the Arcanist', [
        'a thin, crooked wizard tower of dark stone with a bent, pointed violet roof, one round glowing violet window and a small golden star on the tip',
        'the same crooked tower, taller, with one small side tower hanging from it, a golden star on each tip and one floating purple crystal',
        'the same crooked tower, very tall, with two side towers, a golden star on each tip, a ring of brass around the top and three floating purple crystals']),
    'home_merchant': ('the Merchant', [
        'a neat little trading house with cream colored walls, a roof of golden yellow tiles, a hanging sign with a pair of brass scales, and a loaded hand cart',
        'the same house with a second floor, a balcony with yellow cloth, and stacked chests by the door',
        'the same house, three floors high with a small golden dome, the balcony, and an open strongroom door with gold shining inside']),
    'home_wildcard': ('the Wildcard', [
        'a crooked little house of cards: the walls and the steep roof are giant old playing cards that lean on each other, patched in red, green, blue, yellow and violet, with a round door and a paper lantern. The cards show only plain diamond patterns, no letters and no numbers',
        'the same crooked house of cards with a second, wobbly floor of cards on top and a string of colorful lanterns',
        'the same crooked house of cards, now a tall leaning tower of four floors, with a big wheel of fortune on the side, two giant dice by the door, small flags and many lanterns']),
    'home_templar': ('the Templar', [
        'a small chapel of pale white stone with a steep, deep sapphire blue roof, a tall blue glass window lit from inside, and an iron lightning rod on the roof',
        'the same chapel, longer, with a square bell tower with a golden bell',
        'the same chapel with a high bell tower, a big round blue glass window, two winged stone statues beside the door and small blue sparks on the lightning rod']),
}
SIZES = ['small', 'bigger', 'biggest']


def homes(*ids):
    return {f'{home}-{level}': f'Home of {HOMES[home][0]}, {SIZES[level - 1]}: {look}'
            for home in ids for level, look in enumerate(HOMES[home][1], 1)}


WORKSHOPS = {
    'sawmill-1': 'Lumber Yard, small: an open wooden shed with a mossy brown plank roof, a big saw blade on a bench and a few logs',
    'sawmill-2': 'Lumber Yard, bigger: the same shed with a wooden water wheel on its side and a tall pile of logs',
    'sawmill-3': 'Lumber Yard, biggest: the same shed with a second roofed hall, the water wheel, a wooden crane that lifts a log, and stacks of pale planks',
    'stoneyard-1': 'Stonecutter, small: a low hut of rough grey stone with a flat slab roof, beside a small pit with cut stone blocks and a pickaxe',
    'stoneyard-2': 'Stonecutter, bigger: the same hut with a wooden tripod crane that lifts a stone block, and neat stacks of blocks',
    'stoneyard-3': 'Stonecutter, biggest: the same hut with a second stone hall, a deep stepped pit, a big crane, and a half carved stone lion',
    'pasture-1': 'Pasture, small: a round fenced meadow of short green grass with a little wooden shelter and a water trough',
    'pasture-2': 'Pasture, bigger: the same meadow with a longer fence, a small red brown barn and a stack of hay',
    'pasture-3': 'Pasture, biggest: the same meadow with a big red brown barn with white beams, a hay loft, two troughs and a second fenced part',
    'crystal_spring-1': 'Crystal Spring, small: a little pool of glowing violet water between grey rocks, with a few tiny violet crystals',
    'crystal_spring-2': 'Crystal Spring, bigger: the same pool with a carved stone rim, tall violet crystals and a thin waterfall from the rocks',
    'crystal_spring-3': 'Crystal Spring, biggest: the same pool under a round roof on four white stone pillars, with huge violet crystals behind it',
}
MORE = {
    'workshop-1': 'Card Workshop, small: a timber shed with a dark orange roof and one tall window, with a wooden card press visible inside and small blank cards drying on a line',
    'workshop-2': 'Card Workshop, bigger: the same shed with a second floor, a hanging sign shaped like a blank card, and two drying lines',
    'workshop-3': 'Card Workshop, biggest: the same house with gold trim on the dark orange roof, a tall glowing arched window and a small round tower',
    'farm-3': 'Farm, biggest: a big red brown roofed farmhouse with a barn, two fields of golden wheat, and a tall round stone windmill tower with a red cap on the left. The windmill has NO sails, because the game adds turning sails itself',
    'prospector-3': 'Jeweler, biggest: the attached purple roofed house with crystals around it, now with a second purple roof and one huge glowing white crystal rising behind it',
    'hall-5': 'Great Hall, biggest: the attached small castle with blue roofs and three round towers, now with a tall main tower in the middle, a stone gate, gold tips on the roofs and long blue and gold banners',
    'watchtower-1': 'Watchtower, small: a tall open wooden lookout tower on four legs, with a ladder, a small pointed roof and a lantern',
    'watchtower-2': 'Watchtower, bigger: the same tower with a stone base, a wider covered platform, a burning signal fire and a brass spyglass on a stand',
    'smithy-2': 'Smithy, bigger: the attached dark grey stone forge with the glowing furnace, now with a second chimney, a covered work place with two anvils, and a rack with finished swords',
    'stables-1': 'Stables, small: a low wooden stable with a straw roof, two half doors, a hitching rail and a hay bale. No horses',
    'stables-2': 'Stables, bigger: the same stable, longer, with four half doors, a wooden wagon beside it and a round weather vane on the roof. No horses',
    'scaffold-1': 'An empty builder\'s scaffold, no building inside: a tall open frame of rough wooden poles and planks with a ladder, stacked planks and a bucket. The gaps between the poles show only the plain background',
}

LATE = {
    'furnace-1': 'Shard Furnace, small: a low, round furnace of dark grey stone with one short chimney and an iron door with bright violet fire inside, and a few tiny violet crystals in a heap of ash',
    'furnace-2': 'Shard Furnace, bigger: the same furnace, taller, with a slate roof on two wooden posts over the fire door, a leather bellows, and a cart full of logs',
    'furnace-3': 'Shard Furnace, biggest: the same furnace with two tall chimneys, thick iron bands with glowing violet runes, a wide roof, and big violet crystals growing behind it',
    'monument-1': 'Great Monument, step 1: a wide, low, square stone base with steps, with one rough uncut block of pale stone on it and a few chisels',
    'monument-2': 'Great Monument, step 2: the same base, with the front half of a sitting lion carved out of the pale stone block. The back half is still a rough block, with a small wooden scaffold',
    'monument-3': 'Great Monument, step 3: the same base with the finished sitting lion of pale stone, proud, with a big mane, looking to the front',
    'monument-4': 'Great Monument, step 4: the same stone lion with a golden mane and golden paws, a round shield of five colored gems on its chest, and a burning bowl on both sides',
    'monument-5': 'Great Monument, step 5: the same lion, now all shining gold on a taller white marble base, a golden crown with a big rainbow colored gem, and tall crystals in red, green, blue, yellow and violet around its feet',
    'lodge-3': 'Hearth Inn, biggest: the attached cosy inn with the mossy green roof, now three floors high, with a balcony, two stone chimneys, many lit windows, a hanging sign without words, and barrels',
    'market-2': 'Market, bigger: the attached stalls with the red and white and the blue and white awnings, now with a third stall with a green and white awning, strings of small lanterns, and piles of crates and sacks',
    'infirmary-2': 'Healer\'s House, bigger: the attached cottage with the jade green roof and the white sign with a red cross, now with a second floor, a small glass house full of herbs on its side, and a bench',
    'yard-2': 'Training Yard, bigger: the attached fenced yard with the red roofed hut, now with a longer hut, three straw dummies, two archery targets and a rack with wooden swords and shields',
}

# Small icons. The five gem colors come in three sizes that must differ in outline.
COLORS = {'R': 'ruby red', 'G': 'emerald green', 'B': 'sapphire blue', 'Y': 'golden yellow', 'P': 'amethyst violet'}
GEMS = {
    **{color: f'small gem, {look}: one little rough pebble of raw gem, uneven and round, only half as wide as the other gems' for color, look in COLORS.items()},
    'food': 'a round loaf of bread with a red apple',
    **{f'{color}2': f'big gem, {look}: one cleanly cut gem with eight flat sides and sharp edges, seen from the front' for color, look in COLORS.items()},
    'wood': 'three brown logs, stacked, with pale cut ends',
    **{f'{color}3': f'giant gem, {look}: a tall pointed crystal, bigger than all others, held at the bottom by four golden claws, with a soft light inside' for color, look in COLORS.items()},
    'stone': 'a pile of three grey stone blocks',
    'rainbow': 'the rainbow gem, the best of all: a star shaped gem with every color of the rainbow in it and white sparkles',
    'shards': 'three long broken pieces of violet crystal, spread like a fan',
    'ore': 'a dark lump of rock with rusty orange iron in it',
    'hides': 'a rolled brown animal hide tied with a cord',
    'gold': 'a small pile of old gold coins',
    'rainbow_setting': 'a round golden brooch with a rainbow colored gem in the middle',
}

# Round pictures of the wild places. The ids are those of JOB_TYPES in src/camp.js.
PLACES = {
    'forest': 'an axe stuck in a tree stump',
    'berries': 'a small branch with fat red berries and green leaves',
    'hunt': 'the head of a deer with wide antlers',
    'quarry': 'a pickaxe on two grey stone blocks',
    'iron': 'a dark rock with thick rusty orange iron veins',
    'gem_vein': 'a grey rock split open with a few small gems of different colors inside',
    'old_mine': 'an old iron mine cart full of violet crystals',
    'lake': 'a silver fish that jumps out of blue water',
    'wreck': 'the broken front half of a sunken wooden ship',
    'meadow': 'a tied bundle of golden wheat',
    'caravan_job': 'a covered wagon with a white cloth roof',
    'ruins': 'a broken stone pillar with one glowing cyan rune',
    'driftwood': 'pale twisted driftwood on a small piece of sand',
    'pearls': 'an open sea shell with a big shining white pearl',
    'giant_tree': 'one giant old tree with a huge thick trunk and a small wooden door between its roots',
    'granite': 'a steep dark red granite cliff',
    'great_hunt': 'the head of a huge angry boar with long tusks',
    'herbs': 'a bunch of green herbs with small violet flowers, tied with string',
    'hives': 'a golden beehive with dripping honey',
    'shrine': 'a small stone shrine under a bright crescent moon',
    'library': 'a tall stack of old books covered in moss, with one glowing page',
    'hoard': 'an open treasure chest half buried in earth, full of gold',
    'great_vein': 'a cave wall packed with huge white crystals that shine brightly',
    'rainbow_cave': 'a dark round cave mouth with glowing crystals in every color of the rainbow around it',
}

# The shard upgrades, then what the Card Workshop uses, two lasting cards and two more places.
UPGRADES = {
    'strength': 'a strong bent arm with a leather wrist band',
    'learning': 'a wise brown owl with big golden eyes',
    'mana_well': 'a silver cup full of glowing blue water',
    'vampirism': 'two long white fangs with a drop of red blood',
    'iron_hide': 'a chest plate of thick black iron scales',
    'vitality': 'a big green heart with roots growing from it',
    'fortitude': 'a huge square tower shield of green steel',
    'spellpower': 'a purple flame in the shape of a star',
    'mana_shield': 'a round bubble of violet magic with a bright spark inside',
    'polish': 'a white cloth that wipes a sparkling yellow gem',
    'gilded': 'a golden knight glove, closed to a fist',
    'wild_blood': 'a swirl of red, green, blue, yellow and violet paint around a white core',
    'dumb_luck': 'two white dice in the air',
    'zeal': 'a war hammer with a white stone head and blue lightning around it',
    'renewal': 'a golden sun with a small blue feather in front',
    'paper': 'a stack of thick cream colored blank cards held by a leather strap',
    'leaf': 'three thin sheets of beaten gold on a dark cloth',
    'seal': 'a round violet wax seal with one simple glowing rune',
    'blueprint': 'a half rolled out blue sheet of paper with the outline of one playing card drawn in white lines',
    'cardcase': 'a small brown leather case with brass corners and a few cards sticking out',
    'warm_hearth': 'a stone fireplace with a cosy orange fire',
    'hide_drum': 'a war drum with a stretched hide and two crossed drum sticks',
    'village': 'three small huts with straw roofs close together',
    'vault': 'a heavy round iron vault door with a wheel in the middle',
}

# The home talents (src/hero-homes.js) and the cards from the homes and the Card Workshop.
# Polishing Cloth can use the picture of the upgrade `polish`.
HERO_1 = {
    'wl_ready': 'the face of an angry war chief with red war paint, shouting',
    'wl_thirst': 'one huge, shining drop of red blood',
    'wl_scars': 'a cracked leather shoulder with three long, pale old scars across it',
    'wl_finish': 'a heavy executioner axe with a wide red edge, blade down',
    'wl_grit': 'a clenched set of strong teeth biting on a leather strap',
    'bs_wall': 'a short, thick castle wall with green vines growing through the stones',
    'bs_quarry': 'a grey boulder bursting apart, with green light in the cracks',
    'bs_roots': 'a small tree stump with very long, thick, twisted roots below it',
    'bs_titan': 'the head of a giant made of mossy stone, with glowing green eyes',
    'bs_spikes': 'a round green iron shield covered in long sharp spikes',
    'st_dawn': 'one bright golden star rising over a thin violet cloud',
    'st_free': 'four small stars in a diamond shape: three dark violet ones and one shining gold one',
    'st_sight': 'one big open eye with a violet iris and a golden rim',
    'st_fire': 'a comet of purple fire falling down with a long tail',
    'st_warp': 'an old brass hourglass with glowing violet sand',
    'titan_slam': 'a giant stone fist smashing straight down into cracked ground',
    'great_heart': 'two green glass hearts, a big one with a small one in front, with golden rims',
    'shield_crush': 'a green shield breaking into big sharp pieces',
    'blood_feast': 'a golden cup, full to the edge with dark red blood that spills over',
    'mind_burst': 'a human brain with violet lightning shooting out of it',
    'harvest_feast': 'a black iron pot of hot vegetable stew with a wooden spoon',
    'field_surgery': 'a curved steel needle with red thread and a roll of white bandage',
    'sparring': 'one old red leather boxing glove',
    'trade_route': 'a wooden hand cart loaded with colorful cloth and barrels',
}
HERO_2 = {
    'th_purse': 'a fat leather purse, tied at the top, with gold coins falling out',
    'th_rebate': 'a blank paper price tag on a string, cut in half by scissors',
    'th_interest': 'three stacks of gold coins growing like stairs, from low to high',
    'th_blade': 'a straight sword made completely of shining gold',
    'th_guard': 'a steel guard helmet with a yellow feather in front of two crossed spears',
    'hc_ace': 'a colorful sleeve with one playing card sliding out. The card shows only one big star, no letters and no numbers',
    'hc_hand': 'a hand holding five playing cards spread like a fan. The cards show only plain colored diamonds, no letters and no numbers',
    'hc_warm': 'three small flames in a row, orange, green and blue, each bigger than the last',
    'hc_fury': 'a wild tornado in all colors of the rainbow',
    'hc_net': 'a round rope net, stretched on a ring, catching a falling red juggling ball',
    'ch_prayer': 'two hands folded in prayer with soft golden light behind them',
    'ch_fire': 'a white and gold flame burning in a silver bowl',
    'ch_armor': 'a polished silver chest plate with a big blue gem in the middle',
    'ch_avenge': 'a silver sword with two white wings on its handle and blue sparks',
    'ch_angel': 'two big spread white angel wings under a golden ring of light',
    'wild_harvest': 'a farm scythe with a long curved blade that shines in all colors of the rainbow',
    'holy_burst': 'an exploding ball of white light with thick golden rays',
    'call_to_arms': 'a big curved war horn with golden bands and a red cord',
    'rune_blade': 'a wide dark steel sword with glowing cyan runes along the blade',
    'gem_cutter': 'a small steel chisel splitting a blue gem in two clean halves',
    'second_draft': 'a white feather pen writing a curved line on a torn page',
    'collectors_pride': 'a golden trophy cup with two handles and a violet gem on the front',
    'masterwork': 'a perfect silver dagger with a golden handle, lying on a red velvet cushion',
    'war_council': 'a round wooden table with a map and three small flags stuck in it',
}

# Everything that fits in the bag (ITEMS in src/bag.js), the sign of a foil card and the letter of a big order.
BAG = {
    'herb': 'a small bunch of fresh green leaves tied with a red string',
    'tonic': 'a square brown glass bottle with a cork and a green leaf label without words',
    'hpot': 'a big round glass bottle full of bright red potion with a cork',
    'spark_dust': 'a small open leather pouch with shining yellow sparks flying out',
    'storm_vial': 'a thin tall glass tube with a blue white lightning bolt trapped inside',
    'smoke': 'a round black clay bomb with a short burning fuse and thick grey smoke around it',
    'mana_potion': 'a tall pointed glass bottle, shaped like a drop, full of glowing blue potion, with a silver stopper',
    'stone_ward': 'a flat upright grey stone, shaped like a small shield, with one simple glowing green rune',
    'scholar_scroll': 'an open parchment scroll with wooden rollers and a glowing violet star in the middle, no writing',
    'lucky_coin': 'one big shining gold coin with a four leaf clover on it',
    'trail_rope': 'a thick coil of pale rope with an iron climbing hook',
    'monster_bait': 'a big raw piece of red meat on a bone, with a soft violet glow',
    'tooth': 'one long curved yellowish monster tooth',
    'idol': 'a small ugly old statue of dark green stone with a big mouth and round eyes',
    'goblet': 'a golden cup with red and blue jewels',
    'ink': 'a short wide black glass ink pot with glowing violet ink inside and a black feather pen',
    'ruby_elixir': 'ELIXIR, bright ruby red',
    'sapphire_elixir': 'ELIXIR, bright sapphire blue',
    'emerald_elixir': 'ELIXIR, bright emerald green',
    'topaz_elixir': 'ELIXIR, bright golden yellow',
    'amethyst_elixir': 'ELIXIR, bright amethyst violet',
    'diamond_elixir': 'ELIXIR, shining white like a diamond',
    'foil': 'one playing card, a little tilted, that shines like metal in all colors of the rainbow, with one big star on it, no letters and no numbers',
    'order': 'a rolled letter of cream parchment with a red ribbon and a big round red wax seal',
}

# name: (title, what it is, things, columns, rows, shape of the image)
SCENES = {
    'homes-1': ('Homes: Warlord, Sentinel, Arcanist', '9 homes for three heroes', homes('home_warlord', 'home_sentinel', 'home_arcanist'), 3, 3, 'square, 1:1'),
    'homes-2': ('Homes: Merchant, Wildcard, Templar', '9 homes for three heroes', homes('home_merchant', 'home_wildcard', 'home_templar'), 3, 3, 'square, 1:1'),
    'buildings-1': ('New buildings, part 1', '12 village buildings', WORKSHOPS, 3, 4, 'portrait, 2:3'),
    'buildings-2': ('New buildings, part 2', '12 village buildings', MORE, 3, 4, 'portrait, 2:3'),
    'late': ('Furnace, monument and bigger houses', '12 village buildings', LATE, 3, 4, 'portrait, 2:3'),
}
GROWING = """- Each row shows one place that grows from left to right: small, bigger, biggest. Keep the walls, roof and colors the same in the whole row, so that everybody sees it is the same place."""
EXTRA = {
    'homes-1': GROWING + """
- These are the most special houses of the village. The three heroes must look very different from each other, in outline and in color, and also different from the attached buildings.""",
    'buildings-1': GROWING + """
- The four places must look very different from each other and from the attached buildings.""",
    'buildings-2': """- Things with the same name are the same building growing bigger. Keep its walls, roof and colors the same each time.
- The Farm, the Jeweler, the Great Hall and the Smithy are already in the attached picture. Paint them again, bigger and richer, and keep their look so that everybody knows them. All the others are new.""",
}
EXTRA['homes-2'] = EXTRA['homes-1']
EXTRA['late'] = """- Things with the same name are the same building growing bigger. Keep its stone, roof and colors the same each time.
- The Shard Furnace burns violet, never orange, so that nobody takes it for the smithy.
- The Great Monument is the proudest thing in the whole village. All five steps have the same base in the same place, and the lion always sits the same way. The lion is a statue, not an animal. The last step must look like a real wonder.
- The Hearth Inn, the Market, the Healer's House and the Training Yard are already in the attached picture. Paint them again, bigger and richer, and keep their look so that everybody knows them. The Furnace and the Monument are new."""
SIZE = {'square, 1:1': (1536, 1536), 'portrait, 2:3': (1536, 2304)}   # cutting works at this size

GEMS_RULES = """These icons are shown very small in the game, about as big as a fingernail, so this matters most:
- One simple, bold object in each cell. You must know what it is at a glance, even when it is tiny.
- The gems come in five colors and three kinds. All five gems of one kind have exactly the same shape and size, only the color changes.
- The three kinds must be easy to tell apart by their outline alone: the small one is a little rough pebble, the big one is a cut gem with eight sides, the giant one is a tall crystal in golden claws.
- The rainbow gem is clearly the most precious thing on the sheet.
- Bright main object, strong outline. No small details and no scenery."""
ICON_RULES = """Every icon is shown very small in the game, about as big as a fingernail, so this matters most:
- One big, simple, bold object in each cell. You must know what it is at a glance, even when it is tiny.
- Bright main object, strong outline, one main color. No small details, no scenery and no second object unless the list asks for it.
- No two icons may look alike."""
ICON_LAYOUT = """Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 6 columns and 4 rows, 24 square cells of the same size, one icon in each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Each object is in the exact middle of its cell and stays inside a circle that fills about three quarters of the cell. The corners of the cell stay empty, because the game cuts the icons into round shapes.
- The whole background is one plain, very dark navy blue, almost black, like the monster picture.
- No lines between the cells, no frames, no circles around the icons, no text, no numbers."""
BAG_RULES = ICON_RULES + """
- The six ELIXIRS are the same bottle: small and round with a long thin neck, a golden stopper and a golden ring around the neck. All six have exactly the same shape and size, only the color of the glowing potion changes.
- The other three bottles (cells 2, 3 and 7) have outlines of their own, so nobody mixes them up with an elixir."""
# name: (title, what it is, things, rules)
ICONS = {
    'gems': ('Gems and goods', '24 gem and treasure icons', GEMS, GEMS_RULES),
    'upgrades': ('Upgrades and card making', '24 icons of powers and tools', UPGRADES, ICON_RULES),
    'places': ('Wild places', '24 icons of wild places', PLACES, ICON_RULES),
    'hero-1': ('Warlord, Sentinel and Arcanist', '24 icons of hero powers and cards', HERO_1, ICON_RULES),
    'hero-2': ('Merchant, Wildcard and Templar', '24 icons of hero powers and cards', HERO_2, ICON_RULES),
    'bag': ('Bag items', '24 icons of things in the bag of a hero', BAG, BAG_RULES),
}
# These sheets go along with the finished `upgrades` sheet instead of the monsters.
LIKE_ICONS = 'hero-1', 'hero-2', 'bag'
FINISHED = """I attached 24 finished icons of my game. They show HOW to paint. The new icons will stand right beside them, so they must look like the same artist painted them on the same day. Do not put any of these 24 things in the new image again."""

# id: (title, what the ground looks like, what grows or stands along the edge)
GROUNDS = {
    'village': ('Village: the center', 'a friendly village clearing: short green grass with warm brown patches of trampled earth, a few flat stones and small flowers', 'dark pines and round green trees, with a few rust colored autumn trees'),
    'hillside': ('Village: the hillside', 'a sunny hillside: dry golden green grass in soft wide steps, low mossy stone edges, and patches of heather', 'dark pines, grey boulders and a few old stone walls'),
    'riverside': ('Village: Riverside', 'a sunny river bank: lush green grass, warm sand and round pebbles. One narrow, shallow, clear blue river runs along the right edge only', 'reeds, yellow water flowers, willows, round green trees and a few wet stones'),
    'terrace': ('Village: High Terrace', 'a high mountain terrace: large, pale, worn stone slabs with short alpine grass and small white flowers in the gaps', 'low old walls of pale stone, small dark pines, pale rocks and a few blue flowers'),
    'square': ('Village: the old square', 'an old town square: large worn paving stones with moss and grass growing in the gaps, and bare earth where stones are missing', 'broken low walls, ivy, old stone lanterns that are not lit, and round green trees'),
    'land': ('Wilds: Homelands', 'a wild green meadow: thick grass, clover, small ferns and a few stones', 'thick dark pine forest with round green trees and a few rust colored autumn trees'),
    'far': ('Wilds: Far Wilds', 'a cool, misty blue green moor: pale grass, dark moss and small puddles', 'tall blue grey pines and bare twisted trees'),
    'river': ('Wilds: River Valley', 'a wet river valley: lush green grass, sand and round river pebbles. One narrow, shallow blue river runs along the left edge and the bottom edge only', 'reeds, willows and big wet stones'),
    'peaks': ('Wilds: High Peaks', 'a cold, high mountain field: grey rock and frozen brown grass with thin patches of snow', 'sharp grey rocks, snow banks and small snowy pines'),
    'lost': ('Wilds: Lost Kingdom', 'the dark floor of a lost kingdom: cracked black green paving, dead grass and roots, with a few thin cracks that glow faintly violet', 'dead twisted trees, broken pillars, thorn bushes and a few small violet crystals'),
}


# The villages to trade with (styles/trade.css). The last picture is a spare one for the trade screen.
TOWNS = {
    'millbrook': 'Millbrook, main color GOLD: a big windmill with four white sails in the middle, golden wheat fields all around it, two small farm houses and a little blue mill stream',
    'stonehollow': 'Stonehollow, main color LIGHT GREY: square grey stone houses on the steps of a deep quarry, with one tall wooden crane that lifts a stone block',
    'fernwick': 'Fernwick, main color DARK GREEN: three brown log cabins between very tall, dark fir trees, with animal hides drying on wooden frames',
    'saltmere': 'Saltmere, main color BRIGHT BLUE: wooden fishing huts on stilts over blue sea, a pier, two small boats and hanging nets',
    'emberfall': 'Emberfall, main color GLOWING ORANGE: black stone forges with tall glowing chimneys, below a dark volcano with orange lava running down',
    'caravan': 'No village here: two covered trade wagons with white cloth roofs on a road over green hills, loaded with barrels, cloth and crates',
}


def towns_prompt():
    return f"""Create one new image: a sheet of 6 small square paintings for my dark fantasy gem game. Five show a neighbor village that the player trades with, and the last one shows a trade caravan.

I attached the finished buildings of my own village. They show HOW to paint. The new pictures must look like the same artist painted them on the same day. Do not copy or repeat any of these buildings.

Match the attached picture:
{PAINT}
- The same camera: we look down at an angle, from a small height.
- Rich, deep colors and warm yellow light in the windows.
- Warm main light from the upper left.

These pictures are shown very small in the game, about as big as a fingernail, so this matters most:
- Each picture is a whole tiny village with its land around it, but it has only one big, bold main thing that you see at a glance.
- Each picture has its own strong main color, as said in the list. Somebody who sees only blurry dots of color must still tell the six apart.
- Few, big shapes. No tiny details.
- Bright enough to stand out on a dark brown button.

Layout:
- One landscape, 3:2 image, as large and sharp as you can make it.
- An even grid of 3 columns and 2 rows, 6 square pictures of exactly the same size.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Every picture is painted all the way to the edges of its square: land, water or sky in every corner, no empty background.
- Keep the main thing in the middle of its square.
- One thin, straight, plain black line between the pictures. No other frames and no round corners.
- No people, no animals, no text, no names, no letters, no numbers.

What is in each square, from left to right, top to bottom:
{numbered(TOWNS.values())}
"""


def cut_towns(file):
    """Six squares. A small edge goes away with the black lines."""
    from PIL import Image
    sheet = Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS)
    for number, town in enumerate(TOWNS):
        x, y = number % 3 * 512, number // 3 * 512
        sheet.resize((256, 256), Image.LANCZOS, (x + 16, y + 16, x + 496, y + 496)).save(ART / f'town-{town}.webp', quality=86, method=6)


# In the order of the worlds.
TROPHIES = {
    'dragon': "Dragon: the head of a red dragon with big dark curved horns, a golden throat and its mouth a little open so the teeth show. Main color: deep red",
    'basalt': "Basalt King: the head of a giant king of black basalt columns, with a stone beard and a stone crown. Its cracks are only a faint dull orange now. Main color: black and ember orange",
    'tide': "Tide Queen: the head of a sea queen like a ship's figurehead, with pale blue skin, long purple hair, fin ears and a tall golden crown with pearls. Main color: pale blue and purple",
    'briar': "Briar Wyrm: the head and short neck of a green wyrm with a hooked snout, wrapped in thorny vines with three big red roses. Main color: leaf green",
    'yeti': "Yeti: the head of a white shaggy yeti with a dark blue face and two thick curved horns covered in ice. Main color: snow white and ice blue",
    'tyrant': "Old Tyrant: the huge head of an old T-Rex from the side, rust red, with scars and long teeth. Main color: rust red and bone",
    'vampire': "Vampire Lord: a statue head of a pale vampire with long black hair, two fangs and a very high dark red collar with gold trim. Main color: black and wine red",
    'star': "The Hollow Star: a round ball of dark violet rock with long spikes, with one big orange eye, half closed, held by four iron claws on the post. Main color: violet and orange",
}


def trophies_prompt():
    return f"""Create one new image: a sheet of 8 boss monuments for the village in my dark fantasy gem game. When a player beats a big boss, its head is put up in the village as a proud trophy.

I attached two pictures:
- Picture 1 shows the 8 bosses, in the same order as the list below. Each head must clearly be that same creature.
- Picture 2 shows finished things from my village. It shows HOW to paint. Look closely at the lion statue on its stone steps. The new monuments will stand right beside these things, so they must look like the same artist painted them on the same day. Do not copy or repeat any of them.

Match picture 2:
{PAINT}
- The same camera: we look down at an angle, from the same side and the same height. We see the front, one side and a little of the top of every block of stone, so that it looks solid and heavy. Never flat and never straight from the front.
- Each monument stands on its own small, roughly oval patch of dark earth with a few stones and tufts of grass, like the lion. The monument darkens the earth right beside it, so that it stands firmly on the ground.
- Warm main light from the upper left, deep shadow on the right side, and a thin cool violet blue light along the edges.

How every monument is built, from bottom to top:
- Two wide, low, square steps of white marble with grey veins, chipped corners and a little moss.
- A thick, square pillar of the same marble with carved edges and one plain gold band. It is short and strong, never a thin column.
- A heavy block of dark carved oak with iron corners on top of the pillar. It carries the head.
- The head of the boss, big and round, with real depth. It is the star of the picture: nearly half of the whole height and wider than the pillar. It is calm and beaten, its eyes are dull and do not glow. No blood and no cut neck: fur, scales, hair or a collar cover the place where it meets the wood.
- The same stone and wood each time. One or two small things from the boss's world lie at the foot of the pillar, for example scales, lava stones, shells, roses, ice, bones, candles or star rocks.

Layout:
- One landscape image, 1536 x 1024, as large and sharp as you can make it.
- An even grid of 4 columns and 2 rows, all cells the same size, one monument in the middle of each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- All 8 monuments are equally tall, nearly as tall as their cell, and turned the same way.
- Keep a clear empty gap around everything, also around horns and spikes. Nothing touches the next cell or the edge of the image.
- They are shown small in the game, so each head needs a strong clear outline and its own main color.
- The whole background is one plain, very dark navy blue, almost black. Nothing around the monuments but that: no sky, no glow and no shadow on the background.
- No people, no lines between the cells, no frames, no text, no letters, no numbers.

The 8 heads, from left to right, top to bottom:
{numbered(text + '.' for text in TROPHIES.values())}
"""


def cut_trophies(file):
    """Eight monuments on the same floor in one sheet. Then the village starts to show them."""
    from PIL import Image
    wide, high = 320, 480
    cut = see_through(Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS))
    found = list(things_on(cut, 4, 2))
    grow = min(min((wide - 8) / piece.width, (high - 8) / piece.height) for piece in found)
    sheet = Image.new('RGBA', (wide * 4, high * 2))
    for number, piece in enumerate(found):
        piece = piece.resize((round(piece.width * grow), round(piece.height * grow)), Image.LANCZOS)
        sheet.alpha_composite(piece, (number % 4 * wide + (wide - piece.width) // 2, (number // 4 + 1) * high - 4 - piece.height))
    sheet.save(ART / 'trophies.webp', quality=90, method=6)
    for file, old, new in ((ART.parent.parent / 'src' / 'trophies.js', 'let trophiesPainted=false', 'let trophiesPainted=true'),
                           (ART.parent / 'camp.css', 'background:0 0/400% 200%', 'background:url(village/trophies.webp) 0 0/400% 200%')):
        file.write_text(file.read_text(encoding='utf-8').replace(old, new), encoding='utf-8')


def scene_prompt(name):
    _, what, things, columns, rows, shape = SCENES[name]
    return f"""Create one new image: a sheet of {what}, for the village in my dark fantasy gem game.

I attached the finished buildings of my village. They show HOW to paint. The new ones will stand right beside them, so they must look like the same artist painted them on the same day. Do not copy or repeat any of them.

Match the attached picture:
{PAINT}
- The same camera: we look down at an angle, from the same side and the same height. Every thing faces the same way as the attached buildings.
- Each thing stands on its own small, flat, roughly oval patch of dark earth with a few stones and tufts of grass, like the attached buildings.
- Rich, deep colors with one main color for each thing.
- Warm main light from the upper left, and a thin cool violet blue light along the edges.
- Strong clear shapes, because each one is shown small in the game.

About these pictures:
{EXTRA[name]}
- The small pictures fill about two thirds of their cell. The biggest ones fill almost the whole cell.
- Old and lived in: uneven roofs, chipped stone, mossy edges, rough wood grain, warm yellow light in the windows.

Layout:
- One {shape} image, as large and sharp as you can make it.
- An even grid of {columns} columns and {rows} rows, all cells the same size, one thing in the middle of each cell.
- Fill the grid from left to right, top to bottom, in the order of the list.
- Keep a clear empty gap around everything, also around flags, tips and floating parts. Nothing touches the next cell or the edge of the image.
- The whole background is one plain, very dark navy blue, almost black. Nothing around the things but that: no sky, no grass, no glow and no shadow on the background.
- No people, no animals, no lines between the cells, no frames, no text, no letters, no numbers.

What is in each cell, from left to right, top to bottom:
{numbered(things.values())}
"""


def see_through(sheet):
    """Like without_background(), but light that fades into the background stays a soft glow."""
    import cv2
    import numpy as np
    from PIL import Image
    cut = without_background(sheet)
    rgb = np.asarray(sheet).astype(np.float32)
    plain = np.median(rgb[:12].reshape(-1, 3), 0)
    smooth = cv2.GaussianBlur(rgb, (0, 0), 1.2)
    # From the empty part, walk on wherever the color changes slowly. Painted edges are sharp and stop it.
    slope = np.hypot(*(np.abs(cv2.Sobel(smooth, cv2.CV_32F, x, 1 - x, ksize=3)).max(-1) / 8 for x in (0, 1)))
    calm = ((slope < 5) & (smooth.max(-1) < 120) & (smooth.min(-1) >= plain.min() - 4) & (smooth[..., 2] > plain[2] - 5)).astype(np.uint8)
    _, spots = cv2.connectedComponents(calm, connectivity=4)
    outside = np.bincount(spots[(cut[..., 3] == 0) & (calm > 0)], minlength=spots.max() + 1) > 160
    outside[0] = False
    glow = outside[spots] & (cut[..., 3] > 0)
    light = np.clip(rgb - plain, 0, None)
    alpha = np.clip(light.max(-1) / 150, 0, 1)
    color = np.clip(light / np.maximum(alpha, .02)[..., None], 0, 255)
    cut[glow] = np.dstack([color, alpha * 255]).astype(np.uint8)[glow]
    return Image.fromarray(cut)


def things_on(cut, columns, rows):
    """Every thing on the sheet with its floating parts, in reading order. Big ones may reach past their cell."""
    import cv2
    import numpy as np
    from PIL import Image
    paint = np.asarray(cut)
    solid = cv2.dilate((paint[..., 3] > 60).astype(np.uint8), np.ones((5, 5), np.uint8))
    _, spots, stats, middles = cv2.connectedComponentsWithStats(solid)
    order = sorted(range(1, len(stats)), key=lambda n: -stats[n, cv2.CC_STAT_AREA])
    big, small = order[:columns * rows], order[columns * rows:]
    owner = {n: n for n in big}
    for n in small:
        if stats[n, cv2.CC_STAT_AREA] < 60:
            continue   # a speck of the background
        x, y, wide, high = stats[n, :4]

        def away(other):
            left, top, across, down = stats[other, :4]
            return max(left - x - wide, x - left - across, 0) + max(top - y - high, y - top - down, 0)
        owner[n] = min(big, key=lambda other: (away(other), np.hypot(*(middles[n] - middles[other]))))
    big.sort(key=lambda n: stats[n, cv2.CC_STAT_TOP] + stats[n, cv2.CC_STAT_HEIGHT])
    lines = [sorted(big[at:at + columns], key=lambda n: middles[n][0]) for at in range(0, len(big), columns)]
    for thing in sum(lines, []):
        alone = paint.copy()
        alone[..., 3][~np.isin(spots, [n for n in owner if owner[n] == thing])] = 0
        picture = Image.fromarray(alone)
        yield picture.crop(picture.getbbox())


def cut_scenes(name, file):
    """Puts every thing on the same floor in its own picture."""
    from PIL import Image
    _, _, things, columns, rows, shape = SCENES[name]
    cut = see_through(Image.open(file).convert('RGB').resize(SIZE[shape], Image.LANCZOS))
    found = dict(zip(things, things_on(cut, columns, rows)))
    fits = {thing: min(MOST_WIDE / piece.width, MOST_HIGH / piece.height, 1.02) for thing, piece in found.items()}
    for thing, piece in found.items():
        # All sizes of one building shrink alike, so it really grows.
        grow = min(fit for other, fit in fits.items() if other[:-1] == thing[:-1])
        piece = piece.resize((round(piece.width * grow), round(piece.height * grow)), Image.LANCZOS)
        picture = Image.new('RGBA', FRAME)
        picture.alpha_composite(piece, (round(CENTER - piece.width / 2), FLOOR - piece.height))
        picture.save(ART / f'{thing}.webp', quality=88, method=6)
        print(thing, piece.size, round(grow, 2))


def icon_prompt(name):
    _, what, things, rules = ICONS[name]
    listed = numbered(text[0].upper() + text[1:] + '.' for text in things.values())
    words = (START.format(what=what, pictures=FINISHED if name in LIKE_ICONS else ONE) + f'\n{LOOK}\n\n{rules}\n\n{ICON_LAYOUT}\n\n'
             f'What is in each cell, from left to right, top to bottom:\n{listed}\n')
    if name in LIKE_ICONS:
        words = words.replace('like the monster portraits', 'like the attached icons').replace('like the monster picture', 'like in the attached picture')
    return words


# These two go along with a finished ground, which shows the look and the camera at once.
LIKE_GROUND = {'riverside': 'a sunny village clearing', 'terrace': 'a sunny hillside'}


def ground_prompt(name):
    _, floor, edge = GROUNDS[name]
    words = ground_words(floor, edge)
    if name in LIKE_GROUND:
        start, end = words.index('I attached two pictures:'), words.index('The place:')
        words = words[:start] + f"""I attached one finished ground of my game, {LIKE_GROUND[name]}. It shows HOW to paint, the camera, the size of the trees and how much stays open. The new ground must look like the same artist painted it on the same day, but it is a different place. Do not copy the attached one.

""" + words[end:]
        words = words.replace('Paint it like the six pieces of land:', 'Paint it like the attached ground:').replace('The same camera as the clearing', 'The same camera as the attached ground')
    return words


LETTER = """Create one new image: one big empty parchment letter for my dark fantasy gem matching game. The game writes a trade order on it.

I attached a finished screen of my game. It shows HOW to paint. The letter will hang in front of this market stall, so it must look like the same artist painted it on the same day. Paint only the letter, not the stall and not the people.

The letter:
- One wide sheet of old, warm cream parchment, seen flat from the front, with slightly torn, curled and burnt edges.
- A thin rope and two old iron nails hold it at the two upper corners. The two lower corners are a little curled.
- A small round red wax seal without any sign hangs on a short red ribbon at the lower left corner, close to the edge.

My game stretches the letter to fit wide and tall screens, so this matters most:
- All decoration stays in the four corners. The straight parts of the edges between the corners look the same all the way along.
- The big middle is calm, bright and nearly plain, because dark text stands on it. No stains, no folds and no pattern there.
- No text, no letters, no numbers, no lines to write on.

Paint it like the attached screen:
- Painterly dark fantasy digital art. It must look hand painted, never like a 3D render, plastic, a photo or a flat cartoon.
- Crisp dark outlines, deep shadows, strong contrast. Warm main light from the upper left.

Background:
- Everything around the letter is one flat, pure bright green, exactly #00FF00.
- No shadow, no glow and no light on the green. The letter ends in a clean, sharp edge. No green anywhere on the letter.

Layout: one landscape, 3:2 image, as large and sharp as you can make it. The letter fills nearly the whole image, with a small green gap on all sides.
"""


def ground_words(floor, edge):
    return f"""Create one new image: an empty piece of ground, the board of my dark fantasy gem game. The game places buildings and people on top of it.

I attached two pictures:
- The six pieces of land show HOW to paint. The new ground must look like the same artist painted it on the same day. Do not copy those six things into the new image.
- The forest clearing shows the camera, the size of the trees and how much stays open. It is an old computer model and looks too smooth. Do not copy its trees one by one.

The place:
- The open ground: {floor}.
- Along all four edges: {edge}.

Paint it like the six pieces of land:
{PAINT}
- Warm main light from the upper left, soft shadows to the lower right, and a thin cool violet blue light along the edges of things.

The game puts many bright pictures on the open ground, so this matters most:
- One landscape, 3:2 image, as large and sharp as you can make it. The ground fills the whole image.
- The same camera as the clearing: from high above, looking down at an angle. No horizon and no sky.
- The things along the edges take only the outer tenth of each side. Everything inside is open and flat.
- The open ground is calm, a little dark and low in contrast. No big objects, no trees in the middle, no bright spots, and nothing that looks like something to click on.
- No roads, no paths, no round place in the middle, no buildings, no fences.
- A phone shows only the middle half, from top to bottom. That part must look good alone, as a tall picture.
- No people, no animals, no text, no letters, no frame and no border.
"""


def prompt(name):
    if name == 'towns':
        return towns_prompt()
    if name == 'letter':
        return LETTER
    if name == 'trophies':
        return trophies_prompt()
    return (scene_prompt if name in SCENES else icon_prompt if name in ICONS else ground_prompt)(name)


# Dark cloth and dark rock would get holes, so only these icons lose their dark halo.
GLOWING = 'rainbow', 'shards', 'mana_well', 'spellpower', 'zeal', 'polish', 'shrine', 'monster_bait', 'spark_dust'
# These shine so strongly that their light itself becomes see-through.
SHINING = ('st_dawn', 'st_free', 'st_fire', 'mind_burst', 'th_blade', 'hc_warm', 'hc_fury', 'ch_prayer', 'ch_fire',
           'ch_avenge', 'ch_angel', 'holy_burst', 'rune_blade', 'harvest_feast')
# Dark insides that are paint and not a gap to look through.
FILLED = 'wl_ready', 'wl_scars', 'wl_grit', 'bs_titan', 'st_sight', 'sparring', 'hc_ace', 'ch_armor', 'harvest_feast', 'smoke', 'idol', 'ink'


def as_light(sheet):
    """The darker the paint, the more see-through. Only the solid parts stay as they are."""
    import cv2
    import numpy as np
    from PIL import Image
    rgb = np.asarray(sheet).astype(np.float32)
    plain = np.median(rgb[:12].reshape(-1, 3), 0)
    light = np.clip(rgb - plain, 0, None).max(-1)
    grey = (rgb.min(-1) > 38).astype(np.uint8)   # stone, steel and feathers, never a pure color
    solid = cv2.GaussianBlur(cv2.morphologyEx(grey, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 1.2)
    alpha = np.maximum(np.clip((light - 6) / 110, 0, 1), solid * (light > 6))
    color = (rgb - (1 - alpha[..., None]) * plain) / np.maximum(alpha, .05)[..., None]
    return Image.fromarray(np.dstack([color.clip(0, 255), alpha * 255]).astype(np.uint8))


def filled(cell, painted):
    """Closes the holes of one icon with the paint that was there."""
    import cv2
    import numpy as np
    from PIL import Image
    cut = np.asarray(cell).copy()
    solid = cv2.morphologyEx(np.pad((cut[..., 3] > 60).astype(np.uint8), 16), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    _, spots = cv2.connectedComponents(1 - solid, connectivity=4)
    hole = (spots != spots[0, 0])[16:-16, 16:-16] & (cut[..., 3] < 250)
    cut[hole] = np.dstack([np.asarray(painted), np.full(cut.shape[:2], 255, np.uint8)])[hole]
    return Image.fromarray(cut)


def cut_icons(name, file):
    """Every icon fills its place. Only small gems stay smaller, so that nobody takes them for big ones."""
    from PIL import Image, ImageDraw
    ids = list(ICONS[name][2])
    sheet = Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS)
    whole, soft, light = Image.fromarray(without_background(sheet)), see_through(sheet), as_light(sheet)
    faces = {}
    for number, face in enumerate(ids):
        x, y = number % 6 * 256, number // 6 * 256
        cut = light if face in SHINING else soft if face in GLOWING or face in COLORS else whole
        cell = cut.crop((x, y, x + 256, y + 256))
        if face in FILLED:
            cell = filled(cell, sheet.crop((x, y, x + 256, y + 256)))
        if face == 'rainbow_cave':   # the dark inside of the cave is not a hole
            ImageDraw.Draw(cell).ellipse((90, 92, 168, 178), fill=(2, 4, 14, 255))
            cell.alpha_composite(cut.crop((x, y, x + 256, y + 256)))
        cell = cell.crop(cell.getchannel('A').point(lambda a: 255 * (a > 60)).getbbox())
        grow = ICON * (.7 if face in COLORS else .97) / max(cell.size)
        cell = cell.resize((round(cell.width * grow), round(cell.height * grow)), Image.LANCZOS)
        faces[face] = Image.new('RGBA', (ICON, ICON))
        faces[face].alpha_composite(cell, ((ICON - cell.width) // 2, (ICON - cell.height) // 2))
    # The goods have two sheets of their own. Their order is the one in styles/village.css.
    for sheet, order in ({'goods': [*'food wood stone ore hides gold'.split(), *COLORS, 'shards'],
                          'big-gems': [*(c + '2' for c in COLORS), 'rainbow', *(c + '3' for c in COLORS), 'rainbow_setting']}
                         if name == 'gems' else {f'icons-{name}': ids}).items():
        picture = Image.new('RGBA', (ICON * 6, ICON * (len(order) // 6)))
        for number, face in enumerate(order):
            picture.alpha_composite(faces[face], (number % 6 * ICON, number // 6 * ICON))
        picture.save(ART / f'{sheet}.webp', quality=88, method=6)


def cut_letter(file):
    """The green goes away. styles/orders.css stretches the straight parts and keeps the corners."""
    import cv2
    import numpy as np
    from PIL import Image
    rgb = np.asarray(Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS)).astype(np.float32)
    red, green, blue = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    more = green - np.maximum(red, blue)
    empty = (more > 60).astype(np.uint8)
    # Nothing inside the letter is a hole.
    _, spots = cv2.connectedComponents(empty, connectivity=4)
    outside = np.isin(spots, np.unique(np.concatenate([spots[0], spots[-1], spots[:, 0], spots[:, -1]]))) & (empty > 0)
    near = cv2.dilate(outside.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    alpha = np.where(outside, 0, np.where(near, 1 - np.clip(more / 90, 0, 1), 1))
    rgb[..., 1] = np.where(near, np.minimum(green, np.maximum(red, blue)), green)
    cut = Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8))
    cut = cut.crop(cut.getchannel('A').point(lambda a: 255 * (a > 100)).getbbox()).resize((1200, 800), Image.LANCZOS)
    cut.save(ART.parent / 'trade' / 'letter.webp', quality=88, method=6)


def cut_ground(name, file):
    """The wide board takes nearly everything. The tall one joins the left and right part, so it keeps all four edges."""
    from PIL import Image
    sheet = Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS)
    sheet.resize((1536, 896), Image.LANCZOS, (0, 32, 1536, 992)).save(ART / f'ground-wide-{name}.webp', quality=82, method=6)
    wide, soft = 720, 200
    tall = sheet.crop((1536 - wide, 0, 1536, 1024))
    fade = Image.new('L', (wide, 1024))
    fade.paste(255, (0, 0, (wide - soft) // 2, 1024))
    fade.paste(Image.linear_gradient('L').rotate(270).resize((soft, 1024)), ((wide - soft) // 2, 0))
    tall.paste(sheet.crop((0, 0, wide, 1024)), (0, 0), fade)
    tall.save(ART / f'ground-tall-{name}.webp', quality=82, method=6)


def guide(file):
    """The old clearing with its roads painted over by the grass beside them."""
    import cv2
    import numpy as np
    old = cv2.imread(str(ART / 'ground-wide-land.webp'))
    blue, green, red = (cv2.GaussianBlur(old, (0, 0), 9)[..., k].astype(int) for k in range(3))
    road = ((red - green > 4) & (blue > 30)).astype(np.uint8)
    road[:130], road[-130:], road[:, :150], road[:, -150:] = 0, 0, 0, 0
    road = cv2.dilate(cv2.morphologyEx(road, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8)), np.ones((45, 45), np.uint8))
    grass, high, wide = old.copy(), *old.shape[:2]
    patch, spots = old[640:760, 450:640], np.random.default_rng(3)
    tall, broad = patch.shape[:2]
    fade = cv2.GaussianBlur(np.pad(np.ones((tall - 60, broad - 60), np.float32), 30), (0, 0), 10)[..., None]
    # Many soft patches of clean grass, turned now and then, so that nothing repeats in rows.
    for y in range(0, high - tall, 40):
        for x in range(0, wide - broad, 60):
            left, top = x + spots.integers(0, 20), min(y + spots.integers(0, 20), high - tall)
            left = min(left, wide - broad)
            under = grass[top:top + tall, left:left + broad]
            under[:] = under * (1 - fade) + patch[:, ::spots.choice([-1, 1])] * fade
    soft = cv2.GaussianBlur(road.astype(np.float32), (0, 0), 12)[..., None]
    cv2.imwrite(file, (old * (1 - soft) + grass * soft).astype(np.uint8))


if __name__ == '__main__':
    everything = {**SCENES, **ICONS, 'towns': ('Neighbor villages',), 'trophies': ('Monuments of beaten bosses',), 'letter': ('The letter of a big order',), **GROUNDS}
    task, rest = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ('', [])
    if task == 'list':
        print('\n'.join(f'{name}: {sheet[0]}' for name, sheet in everything.items()))
    elif task == 'prompt' and len(rest) == 1 and rest[0] in everything:
        print(prompt(rest[0]))
    elif task == 'guide' and len(rest) == 1:
        guide(rest[0])
    elif task == 'cut' and len(rest) == 2 and rest[0] == 'letter':
        cut_letter(rest[1])
    elif task == 'cut' and len(rest) == 2 and rest[0] == 'trophies':
        cut_trophies(rest[1])
    elif task == 'cut' and len(rest) == 2 and rest[0] == 'towns':
        cut_towns(rest[1])
    elif task == 'cut' and len(rest) == 2 and rest[0] in everything:
        (cut_scenes if rest[0] in SCENES else cut_icons if rest[0] in ICONS else cut_ground)(*rest)
    else:
        sys.exit(__doc__)
