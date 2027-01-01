"""Painted symbols, class icons and card pictures. They come from an image maker, like the other icons.

    python tools/symbol_sheets.py prompt signs           # the words to paste
    python tools/symbol_sheets.py list                     # every sheet and what is on it
    python tools/symbol_sheets.py cut signs sheet.png    # writes styles/village/icons-signs.webp

Attach a finished sheet of icons (the look to match). The `signs` sheet also gets a picture of the
signs the game uses now, so that every sign stays the same. Each sheet is 6 by 4, in the order below.
After cutting, add the sheet and its ids to ICON_SHEETS in src/art.js.
Needs pillow, numpy and opencv.
"""
import sys

import village_new_sheets as sheets
from ui_sheets import LOOK

# The first twelve are the coins of SYMBOLS in src/card-symbols.js, with sign_ in front. Then the heroes and the map.
SYMBOLS = {
    'sign_damage': 'COIN, bright red: one short sword, pointing to the upper right',
    'sign_health': 'COIN, fresh green: one heart',
    'sign_shield': 'COIN, steel grey blue: one plain shield',
    'sign_mana': 'COIN, strong blue: one drop of water',
    'sign_gold': 'COIN, all shining gold: a small diamond shape in the middle',
    'sign_xp': 'COIN, violet: one open book',
    'sign_card': 'COIN, dark indigo with a bright gold rim: one playing card with an arrow pointing up on it',
    'sign_combo': 'COIN, hot orange: two arrow tips stacked on top of each other, both pointing up',
    'sign_turn': 'COIN, brown bronze: one hourglass',
    'sign_move': 'COIN, teal: one arrow with a tip at both ends, left and right',
    'sign_foe': 'COIN, very dark blood red: three long claw scratches',
    'sign_poison': 'COIN, sickly yellow green: one skull',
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
    'buyout': 'two golden signet rings linked together',
    'bribe': 'an open hand with a folded purse and gold coins, seen from the front',
    'corner_market': 'a brass magnifying glass over a yellow gem',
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

# Talents, relics, gear and next-fight items, which still have plain white line icons.
TALENTS_RED = {
    'w_dmg1': 'a red hot sword blade on a grindstone with bright sparks',
    'w_bloodlust': 'a red claw mark of three cuts with one big drop of blood',
    'w_lessons': 'a red leather war book with a small sword on its cover',
    'w_frenzy2': 'two short red swords that swing so fast they leave bright curved trails',
    'w_execute': 'a heavy headsman axe with a broad, dark red edge',
    'w_plunder': 'a small iron chest, cracked open by a red axe, full of gold coins',
    'w_berserker': 'a roaring red bear head with burning eyes',
    'reversal': 'a cracked red heart, held together by a glowing gold seam',
    'attune': 'a red gem and a blue gem that touch and share one glow',
    'w_splash': 'one huge curved red sword stroke that cuts a stone in half',
    'w_blood': 'a dark iron goblet filled with glowing red blood',
    'w_spoils': 'a captured red battle flag stuck in a heap of gold',
    'brand': 'a branding iron with a glowing orange flame sign at its end',
    'w_drinker': 'a black dagger with a red glowing groove that soaks up blood',
    'quick_hands': 'two leather gloved hands that hold five fanned out cards',
    'duelist': 'one thin, elegant rapier with a golden basket around its grip',
    'mosaic': 'a round window of colored glass in six bright colors',
    'omen': 'a black raven with one bright golden eye, its wings spread wide',
    'w_critmass': 'a big red crystal that bursts apart from a white hot middle',
    'w_harvest': 'a steel sickle in front of a bundle of bright red wheat',
    'w_triumph': 'a golden laurel wreath around a red gem',
    'nova': 'a round red and white star blast with long sharp rays',
    'resolve': 'a clenched iron gauntlet that holds up a shining red heart',
    'w_vanguard': 'a red shield with a spear leaning in front of it',
}
TALENTS_GREEN = {
    'w_rally': 'a golden battle horn with a short red banner hanging from it',
    'w_thirst': 'a red gem with a small drop falling from it onto a green leaf',
    'w_council': 'a big war drum of dark wood with two crossed drumsticks',
    's_briar': 'a green gem wrapped in sharp, thorny vines',
    's_regen1': 'a thick green scaled hide, stretched like a shield, with a healing glow',
    's_shieldmax': 'a tall castle tower with a green flag, built like a shield',
    's_quake': 'big grey rocks that tumble down a steep slope',
    's_moss': 'a round boulder covered with soft, bright green moss and tiny white flowers',
    's_prospect': 'a miner pan full of river sand and shining gold nuggets',
    'ice': 'a long, sharp lance of pale blue ice',
    'well': 'a round stone well with glowing blue water',
    's_thorn': 'an iron shoulder plate covered with long steel thorns',
    's_desperation': 'a small green sprout that grows from a cracked skull',
    's_fortress': 'a wide stone castle gate with two towers and a closed iron grate',
    'w_rations': 'a loaf of bread and a big piece of roast meat on a wooden plate',
    'echo': 'a fist of stone that hits the ground, with two rings of cracks around it',
    's_shieldburst': 'a green shield that bursts outward in bright sharp pieces',
    's_colossus_passive': 'a huge stone giant with crossed arms, seen from the chest up',
    's_keystone': 'an old stone arch whose middle stone glows green',
    's_ram': 'a battering ram: a heavy log with an iron ram head at its end',
    'reservoir': 'a stone dam with a tall wall of blue water behind it',
    's_worldtree': 'a giant tree with a glowing green crown and wide roots',
    'sanctum': 'a small stone temple with pillars under a dome of green light',
    't_mana_surge': 'a spinning ring of bright blue water with a white spark in its middle',
}
TALENTS_PURPLE = {
    'a_manaburn': 'a purple flame that burns on a drop of blue water',
    'a_siphon': 'a stream of red light that flows into a purple crystal',
    'a_flux': 'three purple crystals joined by streams of blue light',
    'a_spark': 'one sharp, zigzag bolt of violet lightning',
    'a_balm': 'a small open jar of glowing violet cream',
    'a_dye': 'a tipped over glass bottle that spills thick violet dye',
    't_discharge': 'a brass ball on a pole that throws blue lightning in all directions',
    'spill': 'a silver goblet in the shape of a heart that overflows with blue water',
    'a_overload': 'a glass ball so full of purple light that it cracks',
    'a_still': 'a calm violet lotus flower on dark water',
    'a_grimoire': 'a thick purple spell book with brass corners and an eye on its cover',
    'conduit': 'a wooden wizard staff with a glowing violet crystal at its top',
    'a_runes': 'a round grey stone with one glowing green rune cut into it',
    'a_discount': 'an hourglass filled with purple sand',
    'a_burst': 'four purple gems that fly apart from a bright blast',
    'a_drink': 'a pale ghost that is pulled into a small purple bottle',
    'a_violet': 'a dark cloud that rains violet and blue drops',
    'a_bolt': 'a burning purple meteor that falls to the lower left with a long tail',
    'a_haven': 'a big silver crescent moon with soft light and one star',
    'a_swift': 'a glowing violet feather with wind trails',
    'a_mpbonus': 'a big round bottle filled to the top with deep blue light',
    'a_quadcast': 'four purple magic balls set in a square, joined by light',
    'bloom': 'one large purple flower, wide open, with a shining middle',
    'a_eternal': 'a purple snake made of light that bites its own tail, forming a ring',
}
TALENTS_GOLD = {
    'm_toll': 'a closed wooden toll barrier with a golden coin nailed to it',
    'm_healer': 'a doctor leather bag with a red heart sign and two gold coins beside it',
    'm_goldbonus': 'a brass monocle with a gold coin mirrored in its glass',
    'm_blades': 'two crossed curved daggers tied together with a gold chain',
    'mint': 'a coin press: an iron stamp that strikes a shining new gold coin',
    'm_golddelay2': 'an open hand in a fine glove that offers a small stack of coins',
    'm_purge2': 'a stiff broom that sweeps red and green gem pieces away',
    'm_business': 'a healthy green apple made of gold and leaves, with a bite of light',
    'm_credit': 'a rolled contract with a blue wax seal and a feather pen',
    'm_interest': 'three stacks of gold coins, each one taller than the last',
    'm_harvest': 'a bundle of golden wheat with coins instead of grains',
    'm_treasure': 'an old treasure map with a red X and a brass compass on it',
    'm_goldarmor': 'a polished golden chest armor',
    't_blueatkbonus': 'a silver sword whose blade crackles with blue lightning',
    't_grace': 'a white dove with a soft blue glow',
    't_mpbig': 'a blue crystal held tight between two silver clamps',
    't_fervor': 'a silver mace with a holy blue flame around its head',
    'ward': 'a square stone block with a glowing blue shield sign',
    't_thunder': 'a dark storm cloud with one thick blue lightning bolt',
    't_absolve': 'two praying hands with white light behind them',
    't_tithe': 'a silver church bowl filled with gold coins',
    't_halo': 'a bright golden ring of light above two small white wings',
    'coat': 'a thick vest of quilted brown leather and cloth with brass buckles',
    'plate': 'a heavy steel chest plate with bronze edges and rivets, a little scratched',
}
TALENTS_WILD = {
    'wc_bite': 'a grinning row of sharp white teeth with an orange tongue',
    'wc_patch': 'a bright patchwork heart with big stitches',
    'wc_wildrate': 'a red horseshoe magnet that pulls in a rainbow colored gem',
    'wc_fortune': 'two ivory dice, one showing six golden dots',
    'wc_comboless': 'the jointed wooden arm of a puppet, bent the wrong way',
    'wc_wildpower': 'a fist that holds a rainbow colored lightning bolt',
    'wc_charm': 'a green four leaf clover on a thin gold chain',
    'wc_contagion': 'a splash of orange paint that drips over a blue gem',
    'wc_jackpot': 'a wooden wheel of fortune with bright colored fields',
    'wc_streak': 'a burning orange comet made of three playing cards in a row',
    'wc_range3': 'a very long striped sleeve with a gloved hand that reaches to the upper right',
    'wc_reroll': 'one big red die, tumbling, with curved wind trails around it',
    'power': 'a strong bent arm made of red bronze',
    'fountain': 'a small stone fountain with bright blue water',
    'thorn_relic': 'a dark iron ring covered with spikes',
    'greed': 'a golden idol with a greedy grin and ruby eyes',
    'wisdom': 'a wise brown owl that sits on a purple book',
    'cascade': 'a waterfall of red gems',
    'magnet': 'a black stone magnet wrapped in copper wire with blue sparks',
    'siphon': 'a glass tube with brass ends, half full of red blood',
    'volatile': 'a round glass bottle with a shaking, rainbow colored liquid and a burning cork',
    'focus_relic': 'a red warrior headband with a golden eye sign',
    'icepick': 'a small ice pick with a wooden grip and a frosty steel point',
    'coin_knife': 'a short dagger whose guard is one big gold coin',
}
ITEMS = {
    'spiked_glove': 'one heavy leather glove with steel spikes on the knuckles',
    'old_dummy': 'an old straw training dummy on a wooden pole with a painted target',
    'poison_res': 'a small green bottle with a white cork and a leaf label',
    'rainbow_setting': 'an ornate gold ring that holds one round gem shining in all rainbow colors',
    'mpot': 'a tall, narrow blue glass flask with a silver cap and glowing water',
    'egreed': 'a fat golden flask with a coin pressed into its wax seal',
    'etome': 'an open book with violet light rising from its pages',
    'ward_supply': 'a flat grey rune stone with a glowing blue shield carved into it',
}
# The last sheet has free cells. New pictures go there first.

PICTURES = {
    'signs': ('Coins, classes and map', '24 small signs', SYMBOLS, SYMBOL_RULES),
    'ui': ('Powers, skills and small signs', '24 icons for buttons and skills', UI, sheets.ICON_RULES),
    'cards-hero': ('Hero cards', '24 pictures for playing cards', HEROES, sheets.ICON_RULES),
    'cards-1': ('Deck cards 1', '24 pictures for playing cards', DECK_1, sheets.ICON_RULES),
    'cards-2': ('Deck cards 2', '24 pictures for playing cards', DECK_2, sheets.ICON_RULES),
    'cards-3': ('Deck cards 3', '24 pictures for playing cards', DECK_3, sheets.ICON_RULES),
    'cards-4': ('Deck cards 4', '24 pictures for playing cards', DECK_4, sheets.ICON_RULES),
    'cards-5': ('Deck cards 5 and camp', '24 pictures for playing cards', DECK_5, sheets.ICON_RULES),
    'talents-red': ('Warlord talents', '24 icons for talents', TALENTS_RED, sheets.ICON_RULES),
    'talents-green': ('Sentinel talents', '24 icons for talents', TALENTS_GREEN, sheets.ICON_RULES),
    'talents-purple': ('Arcanist talents', '24 icons for talents', TALENTS_PURPLE, sheets.ICON_RULES),
    'talents-gold': ('Merchant and Templar talents', '24 icons for talents', TALENTS_GOLD, sheets.ICON_RULES),
    'talents-wild': ('Wildcard talents and relics', '24 icons for talents and relics', TALENTS_WILD, sheets.ICON_RULES),
}
sheets.ICONS.update(PICTURES)
sheets.LIKE_ICONS = (*sheets.LIKE_ICONS, *PICTURES)


def prompt(name):
    words = sheets.icon_prompt(name)
    if name == 'signs':
        assert sheets.FINISHED in words
        words = words.replace(sheets.FINISHED, SYMBOL_PICTURES).replace('no circles around the icons', 'no circles around the signs in cells 13 to 24')
        words = words.replace('like in the attached picture', 'like behind the painted icons')
    return words


# Icons made of light: the darker the paint, the more see-through. Where something solid stands in the
# light, its outline follows, as points on the painted cell of 256 by 256.
ALL = None
LIGHT = {
    'nova': ALL, 'a_manaburn': ALL, 'a_spark': ALL, 'a_flux': ALL, 'a_burst': ALL, 'a_quadcast': ALL, 'a_swift': ALL, 't_mana_surge': ALL, 'w_critmass': ALL,
    'energy': ALL, 'elite': ALL, 'mystery': ALL, 'arcane_bolt': ALL, 'mana_weave': ALL, 'time_slip': ALL,
    'shuffle_up': ALL, 'devote': ALL, 'radiance': ALL, 'fireball': ALL, 'focus': ALL, 'coin_toss': ALL, 'finisher': ALL,
    'wild_seed': ALL, 'white_flurry': ALL, 'chain_reaction': ALL, 'light_fuse': ALL, 'stir': ALL, 'undertow': ALL,
    'golden_touch': ALL, 'violet_flame': ALL, 'drawn_bow': ALL, 'deep_breath': ALL, 'sleepless': ALL, 'falling_star': ALL,
    'fae_dust': ALL, 'siren_song': ALL, 'frost_breath': ALL, 'snowball': ALL, 'twin_stars': ALL, 'phoenix_plume': ALL,
    'rest': [('line', 10, 142, 105, 112, 150, 112, 250, 142, 250, 205, 10, 205)],
    'detonate': [('round', 50, 75, 222, 246), ('box', 108, 72, 172, 120)],
    'sk_smithing': [('box', 0, 78, 256, 256)],
    'heavy_strike': [('box', 0, 168, 220, 256)],
    'war_cry': [('box', 0, 0, 180, 256)],
    'shield_bash': [('round', 46, 42, 208, 242)],
    'wild_touch': [('box', 0, 112, 185, 256)],
    'smite': [('line', 25, 5, 135, 5, 150, 70, 250, 170, 225, 195, 110, 100, 25, 125)],
    'small_bomb': [('round', 32, 60, 188, 232), ('box', 88, 55, 160, 100)],
    'lightning': [('box', 0, 0, 256, 118)],
    'quick_draw': [('box', 20, 126, 256, 256)],
    'hex': [('round', 70, 106, 203, 242), ('box', 92, 50, 172, 122)],
    'blue_insight': [('box', 60, 0, 194, 256)],
    'golden_deal': [('line', 0, 38, 60, 38, 130, 85, 195, 45, 256, 42, 256, 165, 160, 192, 70, 175, 0, 165)],
    'deep_gulp': [('line', 150, 20, 256, 20, 256, 256, 20, 256, 20, 152, 95, 152, 108, 90)],
    'siege_shot': [('round', 148, 72, 242, 164), ('box', 0, 0, 62, 256), ('box', 60, 0, 132, 76), ('box', 55, 160, 140, 240)],
    'crescendo': [('line', 0, 90, 140, 10, 245, 10, 245, 60, 155, 105, 155, 240, 0, 240)],
    'shield_throw': [('round', 100, 10, 248, 214)],
    'fester': [('line', 10, 10, 192, 10, 192, 85, 125, 110, 125, 175, 160, 215, 10, 215)],
    'dragon_breath': [('line', 0, 0, 165, 0, 165, 85, 110, 95, 110, 125, 130, 160, 110, 215, 0, 215)],
    'kings_wrath': [('box', 0, 122, 256, 256)],
    'open_chest': [('line', 25, 10, 222, 10, 180, 90, 250, 125, 250, 240, 25, 240)],
    'forge_hammer': [('line', 115, 5, 240, 55, 232, 132, 190, 128, 95, 58), ('line', 95, 55, 168, 85, 92, 226, 32, 215)],
    'soul_bread': [('round', 8, 74, 234, 222)],
    'genie_favor': [('box', 0, 85, 215, 256)],
    'burn': [('line', 0, 100, 60, 78, 125, 105, 195, 78, 256, 100, 256, 256, 0, 256)],
    'pray': [('box', 0, 40, 256, 256)],
    'witch_brew': [('box', 0, 84, 256, 256)],
}
# You really look through the gaps of these. Every other gap is dark paint.
OPEN = ('lock', 'trophy', 'sk_fishing', 'sk_hunting', 'sk_leather', 'buyout', 'big_haul', 'basic', 'magnet_pull', 'daggers',
        'spring_bloom', 'eel_shock', 'first_snow', 'purify', 'a_eternal', 'thorn_relic', 'magnet', 'wc_charm', 't_halo')
# Big dark paint, so big gaps are closed too.
DARK = ('hound_bite', 'old_tricks', 'colossus_fist', 'witch_brew', 'small_bomb', 'blubber', 'sk_fighting', 'blood_ink', 'wolf_pack',
        'siege_shot', 'deep_gulp', 'blood_scent', 'crushing_jaws', 'ink_cloud', 'battle_trance', 'rampage', 'detonate')


def whole_things(cut):
    """For every cell, the things that stand mostly in it, also where they reach into the next one."""
    import cv2
    import numpy as np
    solid = cv2.dilate((cut[..., 3] > 60).astype(np.uint8), np.ones((3, 3), np.uint8))
    _, spots, stats, _ = cv2.connectedComponentsWithStats(solid)
    high, wide = spots.shape
    cell = (np.arange(high)[:, None] // (high // 4) * 6 + np.arange(wide)[None] // (wide // 6))
    count = np.zeros((len(stats), 24), int)
    np.add.at(count, (spots, cell), 1)
    owner = count.argmax(1)[spots]
    # Sparks and drops belong to the big thing next to them.
    big = (stats[:, cv2.CC_STAT_AREA] > 1500)[spots] & (spots > 0)
    _, near = cv2.distanceTransformWithLabels((~big).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    names = np.zeros(near.max() + 1, int)
    names[near[big]] = owner[big]
    return np.where(spots > 0, np.where(big, owner, names[near]), -1), cell


def close(cut, sheet, wide):
    """Fills the gaps in dark paint with the paint that was there."""
    import cv2
    import numpy as np
    solid = np.pad((cut[..., 3] > 60).astype(np.uint8), wide)
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (wide, wide)))
    _, spots = cv2.connectedComponents(1 - solid, connectivity=4)
    hole = (spots != spots[0, 0])[wide:-wide, wide:-wide] & (cut[..., 3] < 250)
    full = cut.copy()
    full[hole] = np.dstack([sheet, np.full(cut.shape[:2], 255, np.uint8)])[hole]
    return full


# The pictures on cards are also shown big, in the Card Binder and on a 4K screen.
CARD_ICON = 240   # pixels for one card picture, close to what the painted sheet holds


def cut(name, file):
    """Every sign and picture fills its place. All coins are equally big."""
    import cv2
    import numpy as np
    from PIL import Image, ImageDraw
    from village_sheets import without_background
    sheet = Image.open(file).convert('RGB').resize((1536, 1024), Image.LANCZOS)
    solid, soft, light = without_background(sheet), np.asarray(sheets.see_through(sheet)), np.asarray(sheets.as_light(sheet))
    owner, cell = whole_things(solid)
    size = CARD_ICON if name.startswith('cards-') else sheets.ICON
    picture = Image.new('RGBA', (size * 6, size * 4))
    for number, face in enumerate(PICTURES[name][2]):
        x, y = number % 6 * 256 - 32, number // 6 * 256 - 32

        def part(whole, empty=0):
            edge = np.pad(whole, ((32, 32), (32, 32)) + ((0, 0),) * (whole.ndim - 2), constant_values=empty)
            return edge[y + 32:y + 352, x + 32:x + 352].copy()
        mine = part(owner, -1) == number
        others = (part(owner, -1) >= 0) & ~mine
        paint = part(soft if face in ('eel_shock', 'purify') else solid)
        paint[~mine] = 0
        if face not in OPEN:
            paint = close(paint, part(np.asarray(sheet)), 25 if face in DARK else 11)
        if face in LIGHT:
            glow = part(light)
            glow[others | (part(cell, -1) != number) & ~mine] = 0
            stands = Image.new('L', (320, 320))
            draw = ImageDraw.Draw(stands)
            for shape, *at in LIGHT[face] or ():
                at = [n + 32 for n in at]
                {'round': draw.ellipse, 'box': draw.rectangle, 'line': draw.polygon}[shape](at, fill=255)
            stands = cv2.GaussianBlur(np.asarray(stands).astype(np.float32) / 255, (0, 0), 2)[..., None]
            stands = np.where(paint[..., 3:] > glow[..., 3:], stands, 0)
            paint = (glow * (1 - stands) + paint * stands).astype(np.uint8)
        if face.startswith('sign_'):   # a perfect circle, all of them alike
            top, left = (np.flatnonzero((paint[..., 3] > 60).sum(axis) > 12) for axis in (1, 0))
            ring = Image.new('L', (1280, 1280))
            ImageDraw.Draw(ring).ellipse([n * 4 + side for n, side in zip((left[0], top[0], left[-1], top[-1]), (4, 4, 0, 0))], fill=255)
            paint = np.dstack([part(np.asarray(sheet)), np.asarray(ring.resize((320, 320), Image.LANCZOS))])
        icon = Image.fromarray(paint)
        icon = icon.crop(icon.getchannel('A').point(lambda a: 255 * (a > 60)).getbbox())
        grow = size * .97 / max(icon.size)
        icon = icon.convert('RGBa').resize((round(icon.width * grow), round(icon.height * grow)), Image.LANCZOS).convert('RGBA')
        place = [(size - side) // 2 for side in icon.size]
        picture.alpha_composite(icon, (number % 6 * size + place[0], number // 6 * size + place[1]))
    picture.save(sheets.ART / f'icons-{name}.webp', quality=88, method=6)


def main():
    task, *rest = sys.argv[1:] or ['']
    if task == 'list':
        for name, (title, _, things, _) in PICTURES.items():
            print(f'{name}: {title}: {" ".join(things)}')
    elif task == 'prompt' and len(rest) == 1 and rest[0] in PICTURES:
        print(prompt(rest[0]))
    elif task == 'cut' and len(rest) == 2 and rest[0] in PICTURES:
        cut(*rest)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
