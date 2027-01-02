'use strict';
// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
const COLS=12,ROWS=12;
const GEM_ICONS={R:'⚔️',B:'💧',G:'💚',Y:'✨',P:'🔮',W:'🌀',N:'❄️',S:'🪨',K:'💣',D:'💎'};
const COLOR_NAMES={R:'red',B:'blue',G:'green',Y:'yellow',P:'purple',N:'white'};
const GEM_COLORS=['R','B','G','Y','P','W','N']; // playable colors (S = stone, special)

// ── CLASSES ──────────────────────────────────────────
// `shield` is the maximum shield, `blue` the mana of each blue gem.
const CLASSES={
  warlord: {name:'Warlord',color:'R',badge:'🗡️ Warlord',hp:125,mp:20,mpLevel:3,shield:70,blue:3,wildRate:.04,
    startPower:'rage', passive:'Frenzy every 4th ⚔️ match'},
  sentinel:{name:'Sentinel',color:'G',badge:'🛡️ Sentinel',hp:140,mp:18,mpLevel:3,shield:120,blue:3,wildRate:.04,
    startPower:'smash', passive:'Overheal → shield'},
  arcanist:{name:'Arcanist',color:'P',badge:'🔮 Arcanist',hp:130,mp:25,mpLevel:4,shield:85,blue:4,wildRate:.04,
    startPower:'recolor',passive:'Full mana for 2 turns → 2 turns of Triple Cast'},
  merchant:{name:'Merchant',color:'Y',badge:'💰 Merchant',hp:120,mp:18,mpLevel:3,shield:60,blue:3,wildRate:.04,colorBoost:.5,
    startPower:'delete', passive:'Gold buys combo in a fight'},
  wildcard:{name:'Wildcard',color:'W',badge:'🌀 Wildcard',hp:120,mp:22,mpLevel:3,shield:60,blue:3,wildRate:.055,
    startPower:'extend', passive:'Combo 3+ → extended swap range'},
  templar: {name:'Templar', color:'B',badge:'⚡ Templar', hp:145,mp:25,mpLevel:4,shield:75,blue:4,wildRate:.04,
    startPower:'inject', passive:'Blue gems deal 6 dmg each, more with a combo'},
};

const blueMana=hero=>CLASSES[hero].blue;

// ── BOARD POWERS ──────────────────────────────────────
const BP_DATA={
  extend: {icon:'🔀',name:'Extended Swap',  threshold:5,  desc:'Swap gems up to 3 tiles away (1 use)'},
  recolor:{icon:'🎨',name:'Recolor Gem',    threshold:5,  desc:'Change one gem to any color you pick'},
  smash:  {icon:'🔨',name:'Smash Stone',    threshold:4,  desc:'Break a stone; gem above drops down. With a shield, the Sentinel turns it green instead'},
  inject: {icon:'💉',name:'Inject Color',   threshold:7,  desc:'Paint 3 gems in a 3 by 3 square any color you pick'},
  delete: {icon:'💥',name:'Color Purge',    threshold:0,  desc:'Remove all of the most common color (1/fight)'},
  detonate:{icon:'🧨',name:'Detonate',      threshold:15, desc:'Set off a random bomb on the board'},
  gravity:{icon:'🪐',name:'Gravity',        threshold:15, desc:'Slam a gem you pick down 4 spaces. The gem it lands on leaves the board'},
  rage:   {icon:'😤',name:'Bloodrage',      threshold:8,  desc:'Your next ⚔️ match sets off Frenzy. Use it twice for two in a row'},
  // One per hero, learned at POWER_LEVEL. See HERO_GEMS.
  blood:  {icon:'🩸',name:'Blood Gems',     threshold:20, desc:'Turn 5 red gems into Blood Gems. Each deals triple damage but costs you 3 health'},
  thorn:  {icon:'🌹',name:'Thorn Gems',     threshold:20, desc:'Turn 5 green gems into Thorn Gems. Each also deals 10 damage and gives 4 shield'},
  void:   {icon:'🌌',name:'Void Gems',      threshold:20, desc:'Turn 5 purple gems into Void Gems. Each also deals 10 damage, plus 1 for every 5 mana you have'},
  jewel:  {icon:'👑',name:'Crown Jewels',   threshold:20, desc:'Turn 5 yellow gems into Crown Jewels. Each also gives 3 gold and deals 8 damage'},
  prism:  {icon:'🌈',name:'Prism Gems',     threshold:20, desc:'Turn 3 gems into Prism Gems. Each is wild, deals 8 damage and adds 0.5 to your combo'},
  storm:  {icon:'🌩️',name:'Storm Gems',     threshold:20, desc:'Turn 5 blue gems into Storm Gems. Each also deals 12 damage'},
};

// ── SKILL TREES ──────────────────────────────────────
// Every level of every hero offers one talent for damage, one for healing and one for
// utility: gold, XP, mana, cards, shield or a trick. Some are shared, most are not.
const TALENT_LEVELS=[3,5,7,9,11,13,15,17,19];
const POWER_LEVEL=9;   // every hero also learns to charge gems here
const TALENT_THEMES=['Calling','Fortune','Discipline','Technique','Cardcraft','Formation','Legacy','Survival','Mastery'];

// Each hero can learn to charge gems of their own color. On the board a charged
// gem is the lowercase letter of its color, so it still matches like any other.
const HERO_GEMS={
  warlord:{power:'blood',count:5},
  sentinel:{power:'thorn',count:5,damage:10,shield:4},
  arcanist:{power:'void',count:5,damage:10,hoard:5},
  merchant:{power:'jewel',count:5,damage:8,gold:3},
  wildcard:{power:'prism',count:3,damage:8,combo:.5},
  templar:{power:'storm',count:5,damage:12}
};
const BLOOD_PRICE=3;   // health per Blood Gem

// The numbers of these talents, for their texts and for what they do.
const TALENT={
  honing:3,drinker:6,fervor:2,bloodlust:4,lessons:1,plunder:1,cleave:4,pact:12,spoils:6,rations:5,
  execute:20,harvest:20,triumph:8,thirst:2,council:1,
  siphon:5,purge:2,wildpower:6,jackpot:35,burstback:3,credit:5,thorns:.2,business:4,charm:2,thunder:20,absolve:8,tithe:4,
  ice:5,brand:20,echo:35,toll:9,nova:8,bloom:4,sanctum:6,well:8,spill:1,discharge:2,
  quake:.5,quakeCharge:40,briarCharge:10,chargeMost:200,moss:10,prospect:8,unbreakable:.06,worldtree:.01,
  manaburn:3,flux:1,spark:25,balm:15,dye:4,overload:.5,meteor:3,still:12,runes:.5,savings:5,
  burst:.25,drink:12,violet:3,haven:.2,reserves:20,capacitor:20,
  healer:.5,blades:1,goldharvest:20,bite:10,patch:5,streak:15
};
// Where a pick is between three ways to play, each choice says which one it is.
const TALENT_KINDS={damage:'Damage',heal:'Healing',utility:'Utility'};
const threeWays=(damage,heal,utility)=>[{kind:'damage',...damage},{kind:'heal',...heal},{kind:'utility',...utility}];

const shareText=share=>`${Math.round(share*100)}%`;
// Talents that several heroes can take.
const SHARED={
  study:{id:'study',icon:'📚',name:'Field Study',desc:'Each purple group of 4+ gives 6 extra XP.'},
  mint:{id:'mint',icon:'🪙',name:'Royal Mint',desc:'Each yellow group of 4+ gives 5 extra gold.'},
  feast:{id:'w_execute',art:'harvest_feast',icon:'🍲',name:'Victory Feast',desc:`Heal ${TALENT.execute} HP after each victory.`},
  ward:{id:'ward',icon:'🛡️',name:'Stoneguard',desc:'Gain 5 shield on each wave with a group of 4+.'},
  ice:{id:'ice',icon:'❄️',name:'Ice Lance',desc:`Each white gem cleared deals ${TALENT.ice} damage, more with a combo.`},
  well:{id:'well',icon:'⛲',name:'Healing Well',desc:`Each blue group heals ${TALENT.well} HP.`},
  reversal:{id:'reversal',icon:'🩸',name:'Reversal',desc:'When below half HP, each red group also heals 10 HP.'},
  brand:{id:'brand',icon:'🔥',name:'Brand',desc:`Cards that cost mana also deal ${TALENT.brand} damage, more with a combo.`},
  rations:{id:'w_rations',icon:'🍖',name:'War Rations',desc:`Cards that cost mana also heal ${TALENT.rations} HP.`},
  hands:{id:'quick_hands',icon:'🃏',name:'Quick Hands',desc:'Start every fight with 1 more card. Hold 2 more cards.'},
  echo:{id:'echo',icon:'🌊',name:'Aftershock',desc:`Waves with two or more groups deal ${TALENT.echo} extra damage, more with a combo.`},
  mosaic:{id:'mosaic',icon:'💠',name:'Mosaic',desc:'Each special shape restores 10 HP and 5 mana.'},
  duelist:{id:'duelist',icon:'⚔️',name:'Duelist',desc:'Red groups of exactly 3 deal 12 extra damage before multipliers.'},
  omen:{id:'omen',icon:'🔭',name:'Good Omen',desc:'Draw a card each time your combo reaches 5, 10, 15 and so on.'},
  resolve:{id:'resolve',icon:'❤️',name:'Resolve',desc:'Gain 45 maximum HP and heal 45 immediately.'},
  conduit:{id:'conduit',icon:'🌩️',name:'Conduit',desc:'Cards also deal twice their mana cost as damage, more with a combo.'},
  // What to do with mana that does not fit.
  discharge:{id:'t_discharge',icon:'⚡',name:'Discharge',desc:`Each point of mana over your maximum deals ${TALENT.discharge} damage, more with a combo.`},
  spill:{id:'spill',icon:'💞',name:'Brimming Heart',desc:`Each point of mana over your maximum heals ${TALENT.spill} HP.`},
  reservoir:{id:'reservoir',icon:'🌊',name:'Tidal Wall',desc:'Every 2 mana over your maximum give 1 shield.'}
};
// These work with the hero's own gem. Wild gems are rare, so each one is worth twice as much.
const signWorth=hero=>hero==='wildcard'?2:1;
function signature(hero){
  const gem=GEM_ICONS[CLASSES[hero].color],worth=signWorth(hero);
  return {
    attune:{id:'attune',icon:gem,name:'Attunement',desc:`Each wave with ${gem} restores 3 mana.`},
    nova:{id:'nova',icon:gem,name:'Supernova',desc:`Each ${gem} cleared deals ${TALENT.nova*worth} extra damage, more with a combo.`},
    bloom:{id:'bloom',icon:'🌸',name:'Full Bloom',desc:`Each ${gem} cleared heals ${TALENT.bloom*worth} HP.`},
    sanctum:{id:'sanctum',icon:'🏰',name:'Sanctum',desc:`Raise maximum shield by 40. Gain ${TALENT.sanctum*worth} shield per ${gem} cleared.`}
  };
}
const RED=signature('warlord'),GREEN=signature('sentinel'),PURPLE=signature('arcanist'),YELLOW=signature('merchant'),WILD=signature('wildcard'),BLUE=signature('templar');

// The Warlord hits hard and lacks everything else, so every level offers one of each:
// more damage, some healing, or the gold, XP, mana and cards the hero is short of.
const SKILL_TREES={
  warlord:[
    threeWays(
      {id:'w_dmg1',icon:'🗡️',name:'Blade Honing',desc:`+${TALENT.honing} damage per red gem.`},
      {id:'w_bloodlust',icon:'🩸',name:'Bloodlust',desc:`Each red group heals ${TALENT.bloodlust} HP.`},
      {id:'w_lessons',icon:'📖',name:'Battle Lessons',desc:`Each red gem gives ${TALENT.lessons} XP.`}),
    threeWays(
      {id:'w_frenzy2',icon:'⚡',name:'Quick Fury',desc:'Trigger Frenzy every third red group.'},
      {id:'w_execute',icon:'☠️',name:'Execute',desc:`Heal ${TALENT.execute} HP after each victory.`},
      {id:'w_plunder',icon:'🪙',name:'Plunder',desc:`Each red gem gives ${TALENT.plunder} gold.`}),
    threeWays(
      {id:'w_berserker',icon:'💢',name:'Berserker',desc:'Deal 50% more red damage below half HP.'},
      SHARED.reversal,
      RED.attune),
    threeWays(
      {id:'w_splash',icon:'💥',name:'Cleave',desc:`Frenzy hits for ×${TALENT.cleave}, not ×3.`},
      {id:'w_blood',icon:'🩸',name:'Blood Pact',desc:`Each Frenzy heals ${TALENT.pact} HP.`},
      {id:'w_spoils',icon:'💰',name:'Spoils of War',desc:`Each Frenzy gives ${TALENT.spoils} gold, XP and mana.`}),
    threeWays(
      SHARED.brand,
      {id:'w_drinker',icon:'🩸',name:'Blood Drinker',desc:`Every hit of your cards heals ${TALENT.drinker} HP.`},
      SHARED.hands),
    threeWays(
      SHARED.duelist,SHARED.mosaic,SHARED.omen),
    threeWays(
      {id:'w_critmass',icon:'🎯',name:'Critical Mass',desc:'Red groups of 5+ deal 50% more damage.'},
      {id:'w_harvest',icon:'🍷',name:'Red Harvest',desc:`Red groups of 5+ heal ${TALENT.harvest} HP.`},
      {id:'w_triumph',icon:'🏆',name:'Triumph',desc:`Red groups of 5+ give ${TALENT.triumph} mana and ${TALENT.triumph} gold.`}),
    threeWays(
      RED.nova,
      SHARED.resolve,
      {id:'w_vanguard',icon:'🛡️',name:'Vanguard',desc:'Each red group grants 4 shield.'}),
    threeWays(
      {id:'w_rally',icon:'📯',name:'Rally',desc:'Your first card that costs mana each turn readies Frenzy.'},
      {id:'w_thirst',icon:'🧛',name:'Red Thirst',desc:`Each red gem heals ${TALENT.thirst} HP.`},
      {id:'w_council',icon:'🃏',name:'War Drums',desc:'Each Frenzy draws a card.'})
  ],
  // Green and stones. The shield is the weapon, so shield counts as utility here.
  sentinel:[
    threeWays(
      {id:'s_briar',icon:'🌿',name:'Briar',desc:`Green gems deal 6 damage each, not 3. While your shield is full, each one also adds ${TALENT.briarCharge} to your next Shield Bash, up to ${TALENT.chargeMost}.`},
      {id:'s_regen1',icon:'💚',name:'Thick Skin',desc:'+3 healing per green gem.'},
      {id:'s_shieldmax',icon:'🛡️',name:'Bulwark',desc:'Raise maximum shield by 40.'}),
    threeWays(
      {id:'s_quake',icon:'🌋',name:'Rockslide',desc:`Broken stones deal ${shareText(TALENT.quake)} more damage. Each one adds ${TALENT.quakeCharge} to your next Shield Bash, up to ${TALENT.chargeMost}.`},
      {id:'s_moss',icon:'🌱',name:'Soft Moss',desc:`Each broken stone heals ${TALENT.moss} more HP.`},
      {id:'s_prospect',icon:'⛏️',name:'Prospector',desc:`Each broken stone gives ${TALENT.prospect} gold and ${TALENT.prospect} XP.`}),
    threeWays(SHARED.ice,SHARED.well,GREEN.attune),
    threeWays(
      {id:'s_thorn',icon:'🌹',name:'Thorn Armor',desc:`Each time the enemy attacks, it takes ${shareText(TALENT.thorns)} of your maximum health as damage.`},
      {id:'s_desperation',icon:'❤️',name:'Desperation',desc:'Double green healing below 30% HP.'},
      {id:'s_fortress',icon:'🏰',name:'Fortress',desc:'Each green group grants 5 shield before healing.'}),
    threeWays(SHARED.brand,SHARED.rations,SHARED.hands),
    threeWays(SHARED.echo,SHARED.mosaic,SHARED.omen),
    threeWays(
      {id:'s_shieldburst',icon:'💥',name:'Shield Burst',desc:`Your shield deals back ${TALENT.burstback} times the damage it absorbs.`},
      {id:'s_colossus_passive',icon:'🗿',name:'Unbreakable',desc:`After an enemy turn that costs you less than 4 HP, heal ${shareText(TALENT.unbreakable)} of your maximum health.`},
      {id:'s_keystone',icon:'🪨',name:'Keystone',desc:'Draw a card the first time you break stones each turn.'}),
    threeWays(
      {id:'s_ram',icon:'🐏',name:'Battering Ram',desc:'Red groups deal extra damage equal to your shield.'},
      SHARED.resolve,SHARED.reservoir),
    threeWays(GREEN.nova,
      {id:'s_worldtree',icon:'🌳',name:'World Tree',desc:`Each green gem also heals ${shareText(TALENT.worldtree)} of your maximum health.`},
      GREEN.sanctum)
  ],
  // Save mana, then spend it all at once. Red and blue mix to purple, and purple pays for everything.
  arcanist:[
    threeWays(
      {id:'a_manaburn',icon:'🔥',name:'Mana Burn',desc:`Purple gems deal ${TALENT.manaburn} more damage each.`},
      {id:'a_siphon',icon:'💗',name:'Life Siphon',desc:`Each purple group heals ${TALENT.siphon} HP.`},
      {id:'a_flux',icon:'💧',name:'Arcane Flux',desc:`Purple gems give ${TALENT.flux} more mana each.`}),
    threeWays(
      {id:'a_spark',icon:'🎆',name:'Violet Spark',desc:`Clear red and blue in the same turn to deal ${TALENT.spark} damage, more with a combo. Once a turn.`},
      {id:'a_balm',icon:'🧴',name:'Violet Balm',desc:`Clear red and blue in the same turn to heal ${TALENT.balm} HP. Once a turn.`},
      {id:'a_dye',icon:'🎨',name:'Violet Dye',desc:`Clear red and blue in the same turn to turn ${TALENT.dye} random gems purple. Once a turn.`}),
    threeWays(SHARED.discharge,SHARED.spill,SHARED.reservoir),
    threeWays(
      {id:'a_overload',icon:'💜',name:'Overload',desc:`A card played at full mana also deals ${shareText(TALENT.overload)} of your mana as damage, more with a combo.`},
      {id:'a_still',icon:'🧘',name:'Stillness',desc:`Start a turn at full mana to heal ${TALENT.still} HP.`},
      {id:'a_grimoire',icon:'📖',name:'Grimoire',desc:'Cards that cost mana also give 3 XP, and your next match restores 3 mana.'}),
    threeWays(SHARED.conduit,
      {id:'a_runes',icon:'🔤',name:'Healing Runes',desc:`Cards also heal ${shareText(TALENT.runes)} of their mana cost.`},
      {id:'a_discount',icon:'💸',name:'Arcane Savings',desc:`All cards cost ${TALENT.savings} less mana.`}),
    threeWays(
      {id:'a_burst',icon:'💥',name:'Arcane Burst',desc:`Purple groups of 4+ also deal ${shareText(TALENT.burst)} of your mana as damage, more with a combo.`},
      {id:'a_drink',icon:'🍷',name:'Soul Drink',desc:`Purple groups of 4+ heal ${TALENT.drink} HP.`},
      {id:'a_violet',icon:'🌧️',name:'Violet Rain',desc:`Purple groups of 4+ turn ${TALENT.violet} random gems blue.`}),
    threeWays(
      {id:'a_bolt',icon:'☄️',name:'Meteor',desc:`Start a turn at full mana and a meteor deals ${TALENT.meteor} times your maximum mana as damage.`},
      {id:'a_haven',icon:'🌙',name:'Moonlight',desc:`When Triple Cast starts, heal ${shareText(TALENT.haven)} of your maximum health.`},
      {id:'a_swift',icon:'⏩',name:'Swift Mind',desc:'Triple Cast needs only 1 turn of full mana.'}),
    threeWays(PURPLE.nova,SHARED.resolve,
      {id:'a_mpbonus',icon:'🔋',name:'Deep Reserves',desc:`Gain ${TALENT.reserves} maximum mana. Start every fight with full mana.`}),
    threeWays(
      {id:'a_quadcast',icon:'✨',name:'Quad Cast',desc:'Triple Cast plays every card 4 times, not 3.'},
      PURPLE.bloom,
      {id:'a_eternal',icon:'♾️',name:'Endless Magic',desc:'Triple Cast lasts 1 turn longer.'})
  ],
  // Gold heals, hurts and delays, so every coin has more than one use.
  merchant:[
    threeWays(
      {id:'m_toll',icon:'⚖️',name:'Toll Collector',desc:`Each yellow group deals ${TALENT.toll} damage, more with a combo.`},
      {id:'m_healer',icon:'💉',name:'Paid Healer',desc:`Heal 1 HP for every ${1/TALENT.healer} gold you spend in a fight.`},
      {id:'m_goldbonus',icon:'💰',name:'Sharp Eye',desc:'+2 gold per yellow gem.'}),
    threeWays(
      {id:'m_blades',icon:'🗡️',name:'Hired Blades',desc:`Each gold you spend in a fight deals ${TALENT.blades} damage, more with a combo.`},
      SHARED.feast,SHARED.mint),
    threeWays(SHARED.ice,SHARED.well,
      {id:'m_golddelay2',icon:'⏱️',name:'Bribery',desc:'Each Bribe makes the next one only 5 gold dearer, not 10.'}),
    threeWays(
      {id:'m_purge2',icon:'💥',name:'Double Purge',desc:`Color Purge removes the two most common colors and deals ${TALENT.purge} damage per gem.`},
      {id:'m_business',icon:'💚',name:'Healthy Business',desc:`Each yellow group heals ${TALENT.business} HP.`},
      {id:'m_credit',icon:'💧',name:'Store Credit',desc:`Each yellow group restores ${TALENT.credit} mana. Relics cost 4 less gold.`}),
    threeWays(SHARED.brand,SHARED.rations,SHARED.hands),
    threeWays(SHARED.echo,SHARED.mosaic,SHARED.omen),
    threeWays(
      {id:'m_interest',icon:'🏦',name:'Compound Interest',desc:'Yellow groups deal 1 damage per 4 gold held, up to 40, more with a combo.'},
      {id:'m_harvest',icon:'🌾',name:'Golden Harvest',desc:`Yellow groups of 5+ heal ${TALENT.goldharvest} HP.`},
      {id:'m_treasure',icon:'💎',name:'Treasure Hunter',desc:'Yellow groups of 5+ give 15 extra gold.'}),
    threeWays(YELLOW.nova,SHARED.resolve,
      {id:'m_goldarmor',icon:'🥇',name:'Gold Armor',desc:'Twice per fight, automatically spend 3 gold to block a hit.'}),
    threeWays(SHARED.conduit,YELLOW.bloom,YELLOW.sanctum)
  ],
  // Wild gems and combos.
  wildcard:[
    threeWays(
      {id:'wc_bite',icon:'🦷',name:'Wild Bite',desc:`Each wave with a wild gem deals ${TALENT.bite} damage, more with a combo.`},
      {id:'wc_patch',icon:'🩹',name:'Lucky Break',desc:`Each wave with a wild gem heals ${TALENT.patch} HP.`},
      {id:'wc_wildrate',icon:'🌀',name:'Chaos Magnet',desc:'Wild gems spawn 50% more often.'}),
    threeWays(SHARED.duelist,SHARED.feast,
      {id:'wc_fortune',icon:'🎲',name:'Lucky Roll',desc:'Each wild gem gives 2 gold.'}),
    threeWays(SHARED.ice,SHARED.well,
      {id:'wc_comboless',icon:'🔓',name:'Loose Joints',desc:'Extended range starts at combo 1.'}),
    threeWays(
      {id:'wc_wildpower',icon:'💥',name:'Wild Power',desc:`Each wild gem deals ${TALENT.wildpower} damage, more with a combo.`},
      {id:'wc_charm',icon:'🍀',name:'Lucky Charm',desc:`Each wild gem heals ${TALENT.charm} HP.`},
      {id:'wc_contagion',icon:'🦠',name:'Contagion',desc:'Each cleared wild has a 40% chance to recolor a neighbor.'}),
    threeWays(SHARED.brand,SHARED.rations,SHARED.hands),
    threeWays(SHARED.echo,SHARED.mosaic,SHARED.omen),
    threeWays(
      {id:'wc_jackpot',icon:'🎰',name:'Jackpot',desc:`Waves with at least two wilds deal ${TALENT.jackpot} extra damage, more with a combo.`},
      {id:'wc_streak',icon:'🏅',name:'Winning Streak',desc:`Heal ${TALENT.streak} HP each time your combo reaches 5, 10, 15 and so on.`},
      {id:'wc_range3',icon:'🎯',name:'Far Reach',desc:'Swap up to 4 tiles away at combo 3 or higher.'}),
    threeWays(WILD.nova,SHARED.resolve,
      {id:'wc_reroll',icon:'🎲',name:'Reroll',desc:'Once per fight, reroll the board and keep stones.'}),
    threeWays(SHARED.conduit,WILD.bloom,WILD.sanctum)
  ],
  // Blue gems hurt, heal and fill the mana.
  templar:[
    threeWays(
      {id:'t_blueatkbonus',icon:'⚡',name:'Charged Blade',desc:'Blue gems now deal 9 damage each.'},
      {id:'t_grace',icon:'💙',name:'Grace',desc:'Each blue match heals 5 HP.'},
      {id:'t_mpbig',icon:'🔋',name:'Capacitor',desc:`Gain ${TALENT.capacitor} maximum mana.`}),
    threeWays(SHARED.duelist,SHARED.feast,
      {id:'t_fervor',icon:'⚡',name:'Holy Fervor',desc:`Every hit of your cards gives ${TALENT.fervor} mana.`}),
    threeWays(SHARED.ice,SHARED.reversal,SHARED.ward),
    threeWays(
      {id:'t_thunder',icon:'🌩️',name:'Thunderstrike',desc:`Blue groups of 4+ deal ${TALENT.thunder} extra damage, more with a combo.`},
      {id:'t_absolve',icon:'🙏',name:'Absolution',desc:`Blue groups of 4+ heal ${TALENT.absolve} HP.`},
      {id:'t_tithe',icon:'🪙',name:'Tithe',desc:`Blue groups of 4+ give ${TALENT.tithe} gold and ${TALENT.tithe} XP.`}),
    threeWays(SHARED.brand,
      {id:'t_halo',icon:'☀️',name:'Halo',desc:'Cards that cost mana also heal 8 HP.'},
      SHARED.hands),
    threeWays(SHARED.echo,SHARED.mosaic,SHARED.omen),
    threeWays(SHARED.discharge,SHARED.spill,SHARED.reservoir),
    threeWays(BLUE.nova,SHARED.resolve,
      {id:'t_mana_surge',icon:'💜',name:'Mana Surge',desc:'Start a turn at full mana to draw a card.'}),
    threeWays(SHARED.conduit,BLUE.bloom,BLUE.sanctum)
  ]
};

// ── RELIC POOL ────────────────────────────────────────
const HIT_PAY={gold:1,shield:3,xp:2};   // what some relics give for each hit of a card
const RELIC_POOL=[
  {id:'power',   icon:'💪',name:'Raw Power',    cost:26,desc:'⚔️ gems deal +2 bonus dmg each'},
  {id:'fountain',icon:'⛲',name:'Mana Fountain',cost:22,desc:'💧 gems give +2 extra mana each'},
  {id:'thorn',   art:'thorn_relic',icon:'🌹',name:'Thorn Armor',  cost:32,desc:'When hit, reflect 2 dmg back'},
  {id:'greed',   icon:'💰',name:'Gold Rush',    cost:18,desc:'✨ gems give triple base gold'},
  {id:'wisdom',  icon:'📚',name:'Wisdom',       cost:22,desc:'🔮 gems give +40% XP'},
  {id:'cascade', icon:'🌊',name:'Cascade',      cost:44,desc:'4+ attack matches deal +50% bonus dmg'},
  {id:'magnet',  icon:'🧲',name:'Gem Magnet',   cost:26,desc:'Board powers charge twice as fast'},
  {id:'siphon',  icon:'🩸',name:'Blood Siphon', cost:36,desc:'Kill blow heals 10 HP'},
  {id:'volatile',icon:'💥',name:'Volatile',     cost:32,desc:'Wild clears deal +7 bonus dmg'},
  {id:'focus',   art:'focus_relic',icon:'🎯',name:'Battle Focus', cost:50,desc:'Combo 3+: red gems deal double damage'},
  {id:'icepick', icon:'🧊',name:'Ice Pick',     cost:24,desc:'❄️ row-breaks deal dmg equal to gems cleared'},
  {id:'coin_knife',icon:'🔪',name:'Coin Knife', cost:30,desc:`Every hit of your cards gives ${HIT_PAY.gold} gold`},
  {id:'spiked_glove',icon:'🥊',name:'Spiked Glove',cost:32,desc:`Every hit of your cards gives ${HIT_PAY.shield} shield`},
  {id:'old_dummy',icon:'🎯',name:'Training Dummy',cost:28,desc:`Every hit of your cards gives ${HIT_PAY.xp} XP`},
  {id:'poison_res',icon:'🧪',name:'Antidote',   cost:28,desc:'Reduce player poison stacks by 1 each turn'},
];

// ── CONSUMABLES ───────────────────────────────────────
// Shops stock a rotating selection of single-use items. Items for the bag are in bag.js.
// Fight-scoped purchases wait in pendingConsumables until the next combat node.
const CONSUMABLE_POOL=[
  {id:'mpot',  icon:'💧',name:'Mana Draught',  cost:15, desc:'Start next fight with full mana', kind:'fight',flag:'fullMana'},
  {id:'egreed',icon:'✨',name:'Elixir of Greed',cost:18,desc:'+50% gold from gems next fight',   kind:'fight',flag:'goldBoost'},
  {id:'etome', icon:'📖',name:'Tome of Knowledge',cost:21,desc:'+50% XP from gems next fight',  kind:'fight',flag:'xpBoost'},
  {id:'ward',  art:'ward_supply',icon:'🛡️',name:'Ward Stone',    cost:15, desc:'Start next fight with 20 shield', kind:'fight',flag:'wardShield'},
];
for(const [id,power] of Object.entries(BP_DATA))power.id=id;
