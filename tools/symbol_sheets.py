"""Painted symbols, class icons and card pictures. They come from an image maker, like the other icons.

    python tools/symbol_sheets.py prompt symbols           # the words to paste
    python tools/symbol_sheets.py list                     # every sheet and what is on it
    python tools/symbol_sheets.py cut symbols sheet.png    # writes styles/village/icons-symbols.webp

Attach a finished sheet of icons (the look to match). The `symbols` sheet also gets a picture of the
signs the game uses now, so that every sign stays the same. Each sheet is 6 by 4, in the order below.
After cutting, add the sheet and its ids to ICON_SHEETS in src/art.js.
Needs pillow, numpy and opencv.
"""
import sys

import village_new_sheets as sheets
from ui_sheets import LOOK

# The first twelve are the coins of SYMBOLS in src/card-symbols.js. Then the heroes and the map.
SYMBOLS = {
    'damage': 'COIN, bright red: one short sword, pointing to the upper right',
    'health': 'COIN, fresh green: one heart',
    'shield': 'COIN, steel grey blue: one plain shield',
    'mana': 'COIN, strong blue: one drop of water',
    'gold': 'COIN, all shining gold: a small diamond shape in the middle',
    'xp': 'COIN, violet: one open book',
    'card': 'COIN, dark indigo with a bright gold rim: one playing card with an arrow pointing up on it',
    'combo': 'COIN, hot orange: two arrow tips stacked on top of each other, both pointing up',
    'turn': 'COIN, brown bronze: one hourglass',
    'move': 'COIN, teal: one arrow with a tip at both ends, left and right',
    'foe': 'COIN, very dark blood red: three long claw scratches',
    'poison': 'COIN, sickly yellow green: one skull',
    'warlord': 'CLASS SIGN of the Warlord, main color red: a scarred iron war helmet with a dark slit for the eyes and a red crest',
    'sentinel': 'CLASS SIGN of the Sentinel, main color green: a huge tower shield of mossy stone and iron with an emerald in its middle',
    'arcanist': 'CLASS SIGN of the Arcanist, main color purple: a pointed wizard hat with a bent tip and one glowing violet eye on its band',
    'merchant': 'CLASS SIGN of the Merchant, main color gold: a fat leather money bag, tied with rope, with gold coins spilling from the top',
    'wildcard': 'CLASS SIGN of the Wildcard, main color orange: a jester cap with three points and round bells',
    'templar': 'CLASS SIGN of the Templar, main color blue: a shining silver sword that points down, with two white wings on its hilt and a sapphire',
    'basic': 'MAP SIGN for an enemy: two crossed, chipped iron axes',
    'elite': 'MAP SIGN for a strong enemy: a horned demon skull with violet fire in its eyes',
    'rest': 'MAP SIGN for a campsite: a small warm campfire on three logs',
    'shop': 'MAP SIGN for a shop: a small market stall with a red and cream striped roof',
    'mystery': 'MAP SIGN for a mystery: a question mark made of twisting blue smoke with glowing light inside',
    'boss': 'MAP SIGN for a boss: a skull that wears a heavy golden crown',
}
SYMBOL_RULES = """These signs are shown tiny in the game, some only as big as a letter in a text, so this matters most:
- One big, simple, bold sign in each cell. You must know what it is at a glance, even when it is tiny.
- Strong outline and strong contrast between the sign and what is behind it. No small details and no scenery.
- No two signs may look alike.

Cells 1 to 12 are COINS:
- All twelve are the same coin: the same perfect circle, the same size, the same thin worn metal rim, seen flat from the front. The middle is colored enamel in the color the list gives.
- The sign on the coin is raised ivory white metal with a dark edge. It fills most of the coin.
- Keep each sign the way it is in my picture of the signs. Only paint it better.

Cells 13 to 18 are CLASS SIGNS, one for each hero, and cells 19 to 24 are MAP SIGNS:
- They are single painted objects without a coin, a circle or a frame behind them.
- The six class signs are the most beautiful things on the sheet, like the crest of a proud order. Each one has its own main color and its own outline."""
SYMBOL_PICTURES = """I attached two pictures:
- The picture with 24 painted icons shows HOW to paint. They are finished icons of my game. The new signs will stand right beside them, so they must look like the same artist painted them on the same day.
- The picture with flat, simple signs shows WHAT stands in each cell right now. Those signs look too plain and too modern. Keep the order and the meaning, and paint them new. Where my list below says something different, follow the list."""

UI = {
    'detonate': 'a round black bomb that cracks open with orange fire inside',
    'gravity': 'a heavy dark violet stone ball with thick glowing arrows that press down on it from above',
    'lock': 'a closed iron padlock with a brass keyhole',
    'time': 'a brass pocket watch with an open lid',
    'energy': 'one thick yellow lightning bolt',
    'hurt': 'an arm wrapped in white bandages with one red spot',
    'worker': 'a straw hat with a wooden pitchfork behind it',
    'deck': 'a stack of old playing cards with dark blue backs',
    'trophy': 'a golden laurel wreath with a red ribbon',
    'leave': 'one worn brown leather walking boot',
    'sk_wood': 'a woodcutter axe stuck in a log',
    'sk_farming': 'a tied bundle of golden wheat',
    'sk_fishing': 'a wooden fishing rod with a silver fish on the line',
    'sk_hunting': 'a wooden bow with one arrow on the string',
    'sk_mining': 'a pickaxe in front of a grey rock with orange ore',
    'sk_building': 'a wooden hammer and two iron nails',
    'sk_smithing': 'a black anvil with a glowing orange iron bar on it',
    'sk_leather': 'a stretched brown animal hide on a wooden frame',
    'sk_jewels': 'a jeweler lens on a brass stand over a bright pink gem',
    'sk_scribing': 'a white feather pen in a small ink pot',
    'sk_healing': 'a stone bowl with green healing herbs',
    'sk_charm': 'a red rose with a small golden ribbon',
    'sk_scouting': 'a long brass spyglass',
    'sk_fighting': 'a clenched fist in a spiked iron glove',
}
HEROES = {
    'heavy_strike': 'a huge glowing red sword on a black anvil, with sparks',
    'war_cry': 'a curved war horn with iron bands and red sound waves coming out',
    'savage_swing': 'three deep red slashes across dark leather, dripping blood',
    'battle_trance': 'the burning red eyes of a warrior in the dark slit of an iron helmet',
    'shield_bash': 'a round iron shield that smashes forward with bright yellow cracks around it',
    'raise_shield': 'a tall green and silver knight shield held up by an iron glove',
    'living_stone': 'a round mossy boulder with green sprouts growing out of its cracks',
    'second_wind': 'a green heart with two small feathered wings',
    'arcane_bolt': 'one violet bolt of magic with a bright tip and a long tail',
    'mana_weave': 'a round spider web made of glowing blue threads',
    'frost_ward': 'a shield cut from clear blue ice',
    'time_slip': 'a silver hourglass with violet sand that flows upward',
    'nepotism': 'two golden signet rings linked together',
    'bribe': 'an open hand with a folded purse and gold coins, seen from the front',
    'appraise': 'a brass magnifying glass over a yellow gem',
    'greedy_business': 'a green glass bottle with a price tag on a string',
    'wild_touch': 'a pointing finger with a swirl of orange and blue magic at its tip',
    'shuffle_up': 'three gems, red, blue and green, that chase each other in a circle',
    'lucky_shot': 'a dart with red feathers in the middle of a round wooden board',
    'double_down': 'two red dice with gold dots, tumbling',
    'smite': 'a golden war hammer that comes down with a blue lightning bolt',
    'holy_water': 'a crystal flask of shining water with a silver sun on it',
    'devote': 'two praying hands in front of a soft blue light',
    'radiance': 'a blazing white and gold sun with long straight rays',
}
DECK_1 = {
    'fireball': 'a roaring ball of orange fire with a short tail',
    'daggers': 'two crossed steel daggers with red grips',
    'mend': 'a needle with golden thread that closes a tear in a green cloth heart',
    'iron_wall': 'a thick wall piece of riveted iron plates',
    'focus': 'a calm blue third eye with a soft ring of light',
    'red_dye': 'a paint brush dipped in thick red paint',
    'green_dye': 'a glass jar of bright green dye with a leaf on it',
    'blue_dye': 'a bunch of three dark blue berries with one splash of blue juice',
    'royal_dye': 'a bunch of purple grapes',
    'pickaxe': 'a worn iron pickaxe with a wooden handle',
    'purify': 'a splash of clear water that washes over a white flower',
    'coin_toss': 'one large gold coin spinning in the air',
    'battle_guard': 'a round wooden shield with red and white paint and one deep cut',
    'quick_draw': 'two playing cards that fly up from a leather glove',
    'small_bomb': 'a small round black bomb with a lit fuse',
    'bomb_kit': 'an open wooden box with three black bombs in straw',
    'first_snow': 'one large white snowflake',
    'wild_seed': 'a cracked seed with orange and blue light shining out',
    'finisher': 'a long silver sword with a wide bright white slash behind it',
    'lightning': 'a dark cloud with one thick yellow lightning bolt under it',
    'haste': 'a brown boot with small golden wings',
    'ambush': 'a dagger that sticks out from under a dark green hood',
    'echo_screech': 'a screaming brown bat with open wings',
    'guardian_wall': 'a stone castle wall with three battlements',
}
DECK_2 = {
    'lizard_brew': 'a clay bottle with a green lizard curled around it',
    'deep_gulp': 'the open mouth of a deep sea fish with a glowing blue lure',
    'rampage': 'a roaring green orc head with big tusks',
    'witch_brew': 'a black iron cauldron with bubbling purple brew',
    'colossus_fist': 'a giant grey stone fist, seen from the front',
    'crimson_feast': 'a silver goblet of dark red blood with two bite marks beside it',
    'petrify': 'the stone head of a woman with snakes for hair',
    'venom': 'a small round bottle of bright green poison with a snake skull stopper',
    'hex': 'a blue glass eye charm on a string with dark purple smoke',
    'red_rally': 'a red war drum with two drum sticks',
    'green_gift': 'a green gift box with a golden bow',
    'blue_insight': 'a glass lantern with a bright blue spark inside',
    'golden_deal': 'two hands that shake, in golden light',
    'violet_vision': 'a violet crystal ball on a small iron stand',
    'white_flurry': 'a gust of white wind full of snowflakes',
    'chain_reaction': 'two crossed iron chains with a bright orange spark where they meet',
    'big_haul': 'a woven basket full of gems in many colors',
    'light_fuse': 'a burning match that touches a short rope fuse',
    'turntable': 'a stone wheel with four colored gems on it and a curved arrow',
    'stir': 'a wooden spoon that stirs a swirl of small colored gems',
    'dust_devil': 'a sand colored whirlwind',
    'magnet_pull': 'a red horseshoe magnet with silver tips',
    'lodestone': 'a rough black stone with small gems stuck to it',
    'avalanche': 'big grey boulders that tumble down a steep slope',
}
DECK_3 = {
    'follow_up': 'two steel swords, one right behind the other, both striking to the right',
    'fresh_sap': 'a cut branch with a thick drop of golden green sap',
    'undertow': 'a dark blue whirlpool seen from above',
    'golden_touch': 'a hand whose fingers have turned to shining gold',
    'violet_flame': 'a tall violet flame',
    'snap_freeze': 'a red gem locked inside a block of blue ice',
    'drawn_bow': 'a dark wooden bow, fully drawn, with a glowing arrow tip',
    'deep_breath': 'a pale green breath of wind that curls around a small leaf',
    'siege_shot': 'an iron cannonball on fire that breaks a wall stone',
    'crescendo': 'a golden lute with bright sound waves',
    'hungry_blade': 'a black sword with a mouth full of teeth in the blade',
    'young_oak': 'a small oak tree with a round green crown',
    'tide_pearl': 'an open sea shell with one glowing white pearl',
    'sleeping_book': 'a closed red book with a sleeping face on the cover',
    'blood_ink': 'a black feather pen with a red drop at its tip',
    'soul_bread': 'a round loaf of bread with pale blue light rising from it',
    'sleepless': 'a thin yellow moon behind a burnt down candle',
    'golden_cannon': 'a short golden cannon on wooden wheels',
    'shield_throw': 'a round steel shield that flies sideways and leaves a curved bright trail',
    'fester': 'a swollen green mushroom that lets out a yellow green cloud',
    'old_tricks': 'three worn playing cards in a fan, with a black top hat behind them',
    'care_package': 'a brown parcel tied with string and a red wax seal',
    'dragon_breath': 'the open jaws of a red dragon that breathe a wide stream of fire',
    'golden_scales': 'a piece of armor made of golden dragon scales',
}
DECK_4 = {
    'crashing_tide': 'a tall blue wave that breaks over a black rock',
    'coral_armor': 'a chest armor grown from pink and orange coral',
    'stone_throne': 'a heavy throne cut from grey stone',
    'kings_wrath': 'a black iron crown with red hot spikes',
    'wyrm_fang': 'one long curved ivory fang with green venom at its tip',
    'bramble_cage': 'a round cage of thick thorny vines with green light inside',
    'open_chest': 'an open treasure chest with golden light and coins',
    'bull_rush': 'the head of a charging brown bull with lowered horns',
    'hound_bite': 'the snarling head of a black hound with glowing orange eyes',
    'magma_plate': 'a chest armor of black lava rock with glowing orange cracks',
    'phoenix_plume': 'one long red and gold feather that burns at the tip',
    'genie_favor': 'a golden oil lamp with blue smoke that rises from its spout',
    'forge_hammer': 'a heavy smith hammer with a glowing orange head',
    'ink_cloud': 'a purple octopus in a cloud of black ink',
    'eel_shock': 'a curled dark blue eel with yellow sparks along its body',
    'shell_breaker': 'a big red crab claw that cracks a shell',
    'siren_song': 'a silver harp with blue sea water flowing around it',
    'blood_scent': 'the wide open jaws of a shark',
    'heart_of_oak': 'a heart carved from oak wood with one green leaf',
    'wild_shape': 'the head of a brown bear, half hidden behind a wooden mask of the same bear',
    'falling_star': 'a bright violet star with a long tail that falls to the lower left',
    'spring_bloom': 'a branch with three large pink blossoms',
    'fae_dust': 'a blue and pink butterfly that sheds golden dust',
    'bear_swipe': 'a huge white bear paw with long black claws',
}
DECK_5 = {
    'blubber': 'the head of a fat grey walrus with long tusks',
    'wolf_pack': 'the heads of three grey wolves, side by side',
    'frost_breath': 'a cone of icy blue breath with sharp ice splinters',
    'mammoth_stomp': 'one huge brown mammoth foot that cracks the ground',
    'snowball': 'one big round snowball with a little flying snow',
    'yeti_roar': 'the roaring white face of a yeti with a blue mouth',
    'crushing_jaws': 'the open skull jaws of a giant dinosaur',
    'thunder_step': 'a deep three toed footprint with yellow lightning in it',
    'night_swarm': 'five small black bats in front of a full pale moon',
    'coffin_rest': 'an open wooden coffin lined with red velvet',
    'storm_heart': 'a dark blue crystal heart with yellow lightning inside',
    'moon_howl': 'one wolf that howls with its nose up, seen from the side',
    'grave_lantern': 'a carved pumpkin with a burning grin',
    'final_act': 'two theater masks, one laughing in white and one crying in black',
    'mirror_image': 'a silver hand mirror with a pale blue shine',
    'pocket_star': 'a small golden star held inside an open brass pocket case',
    'twin_stars': 'two stars, one blue and one orange, that circle each other',
    'pack': 'a sealed pack of cards in dark purple paper with a gold star',
    'backpack': 'a packed green travel backpack with a rolled blanket on top',
    'page': 'one torn, yellowed page with burnt edges',
    'burn': 'an open book that burns with orange flames',
    'camp': 'a small patched tent with a warm light inside',
    'tablet': 'a cracked stone tablet with glowing blue lines',
    'pray': 'a small stone altar with two white candles',
}

PICTURES = {
    'symbols': ('Coins, classes and map', '24 small signs', SYMBOLS, SYMBOL_RULES),
    'ui': ('Powers, skills and small signs', '24 icons for buttons and skills', UI, sheets.ICON_RULES),
    'cards-hero': ('Hero cards', '24 pictures for playing cards', HEROES, sheets.ICON_RULES),
    'cards-1': ('Deck cards 1', '24 pictures for playing cards', DECK_1, sheets.ICON_RULES),
    'cards-2': ('Deck cards 2', '24 pictures for playing cards', DECK_2, sheets.ICON_RULES),
    'cards-3': ('Deck cards 3', '24 pictures for playing cards', DECK_3, sheets.ICON_RULES),
    'cards-4': ('Deck cards 4', '24 pictures for playing cards', DECK_4, sheets.ICON_RULES),
    'cards-5': ('Deck cards 5 and camp', '24 pictures for playing cards', DECK_5, sheets.ICON_RULES),
}
sheets.ICONS.update(PICTURES)
sheets.LIKE_ICONS = (*sheets.LIKE_ICONS, *PICTURES)


def prompt(name):
    words = sheets.icon_prompt(name)
    if name == 'symbols':
        assert sheets.FINISHED in words
        words = words.replace(sheets.FINISHED, SYMBOL_PICTURES).replace('no circles around the icons', 'no circles around the signs in cells 13 to 24')
        words = words.replace('like in the attached picture', 'like behind the painted icons')
    return words


def main():
    task, *rest = sys.argv[1:] or ['']
    if task == 'list':
        for name, (title, _, things, _) in PICTURES.items():
            print(f'{name}: {title}: {" ".join(things)}')
    elif task == 'prompt' and len(rest) == 1 and rest[0] in PICTURES:
        print(prompt(rest[0]))
    elif task == 'cut' and len(rest) == 2 and rest[0] in PICTURES:
        sheets.cut_icons(*rest)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
