'use strict';
// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
const COLS=12,ROWS=12;
const GEM_ICONS={R:'⚔️',B:'💧',G:'💚',Y:'✨',P:'🔮',W:'🌀',N:'❄️',S:'🪨',K:'💣',D:'💎'};
const GEM_COLORS=['R','B','G','Y','P','W','N']; // playable colors (S = stone, special)

// ── CLASSES ──────────────────────────────────────────
const CLASSES={
  warlord: {name:'Warlord',color:'R',badge:'🗡️ Warlord',hp:125,mp:24,manaRate:1,wildRate:.04,
    startPower:'rage', passive:'Frenzy every 4th ⚔️ match'},
  sentinel:{name:'Sentinel',color:'G',badge:'🛡️ Sentinel',hp:140,mp:18,manaRate:1,wildRate:.04,
    startPower:'smash', passive:'Overheal → shield'},
  arcanist:{name:'Arcanist',color:'P',badge:'🔮 Arcanist',hp:115,mp:30,manaRate:1.5,wildRate:.04,
    startPower:'recolor',passive:'Triple cast on full mana ×3 turns'},
  merchant:{name:'Merchant',color:'Y',badge:'💰 Merchant',hp:120,mp:22,manaRate:1,wildRate:.04,
    startPower:'delete', passive:'Gold delays enemy attacks'},
  wildcard:{name:'Wildcard',color:'W',badge:'🌀 Wildcard',hp:105,mp:22,manaRate:1,wildRate:.055,
    startPower:'extend', passive:'Combo 2+ → extended swap range'},
  templar: {name:'Templar', color:'B',badge:'⚡ Templar', hp:135,mp:30,manaRate:1,wildRate:.04,
    startPower:'inject', passive:'Blue gems deal 2 dmg each'},
};

// ── BOARD POWERS ──────────────────────────────────────
const BP_DATA={
  extend: {icon:'🔀',name:'Extended Swap',  threshold:5,  desc:'Swap gems up to 3 tiles away (1 use)'},
  recolor:{icon:'🎨',name:'Recolor Gem',    threshold:5,  desc:'Change one gem to the next color'},
  smash:  {icon:'🔨',name:'Smash Stone',    threshold:4,  desc:'Break a stone; gem above drops down'},
  inject: {icon:'💉',name:'Inject Color',   threshold:7,  desc:'Paint a gem, and maybe some around it, in one color'},
  delete: {icon:'💥',name:'Color Purge',    threshold:0,  desc:'Remove all of the most-common color (1/fight)'},
  rage:   {icon:'😤',name:'Bloodrage',      threshold:5,  desc:'Your next ⚔️ match deals ×3 damage'},
  // One per hero, learned from a level 9 talent. See HERO_GEMS.
  blood:  {icon:'🩸',name:'Blood Gems',     threshold:20, desc:'Turn 5 red gems into Blood Gems. Each deals triple damage but costs you 3 health'},
  thorn:  {icon:'🌹',name:'Thorn Gems',     threshold:20, desc:'Turn 5 green gems into Thorn Gems. Each also deals 10 damage and gives 4 shield'},
  void:   {icon:'🌌',name:'Void Gems',      threshold:20, desc:'Turn 5 purple gems into Void Gems. Each drains 2 of your mana to deal 14 damage'},
  jewel:  {icon:'👑',name:'Crown Jewels',   threshold:20, desc:'Turn 5 yellow gems into Crown Jewels. Each also gives 3 gold and deals 8 damage'},
  prism:  {icon:'🌈',name:'Prism Gems',     threshold:20, desc:'Turn 3 gems into Prism Gems. Each is wild, deals 8 damage and adds 0.5 to your combo'},
  storm:  {icon:'🌩️',name:'Storm Gems',     threshold:20, desc:'Turn 5 blue gems into Storm Gems. Each also deals 12 damage'},
};

// ── SKILL TREES ──────────────────────────────────────
// Alternating class and common talents let two heroes pursue different economies
// while still specializing in the gems that drive their own abilities.
const TALENT_LEVELS=[3,5,7,9,11,13,15,17,19];
const TALENT_THEMES=['Calling','Fortune','Discipline','Technique','Cardcraft','Formation','Legacy','Survival','Mastery'];

// Each hero can learn to charge gems of their own color. On the board a charged
// gem is the lowercase letter of its color, so it still matches like any other.
const HERO_GEMS={
  warlord:{power:'blood',count:5},
  sentinel:{power:'thorn',count:5,damage:10,shield:4},
  arcanist:{power:'void',count:5,damage:14,mana:2},
  merchant:{power:'jewel',count:5,damage:8,gold:3},
  wildcard:{power:'prism',count:3,damage:8,combo:.5},
  templar:{power:'storm',count:5,damage:12}
};
const BLOOD_PRICE=3;   // health per Blood Gem

function talentTree(hero,calling,technique,legacy){
  const gem=GEM_ICONS[CLASSES[hero].color];
  const {icon,name,desc}=BP_DATA[HERO_GEMS[hero].power];
  technique=[...technique,{id:'hero_gems',art:HERO_GEMS[hero].power,icon,name,desc:`New board power. ${desc}.`}];
  return [
    calling,
    [
      {id:'study',icon:'📚',name:'Field Study',desc:'Each purple group of 4+ gives 6 extra XP.'},
      {id:'mint',icon:'🪙',name:'Royal Mint',desc:'Each yellow group of 4+ gives 5 extra gold.'},
      {id:'bounty',icon:'💰',name:'Bounty Hunter',desc:'Gain 3 gold on every red group at combo 2 or higher.'},
    ],
    [
      {id:'attune',icon:gem,name:'Attunement',desc:`Each wave with ${gem} restores 3 mana.`},
      {id:'ward',icon:'🛡️',name:'Stoneguard',desc:'Gain 5 shield on each wave with a group of 4+.'},
      {id:'ice',icon:'❄️',name:'Ice Lance',desc:'Each white gem cleared deals 3 damage, even in triples.'},
    ],
    technique,
    [
      {id:'brand',icon:'🔥',name:'Brand',desc:'Cards that cost mana deal 10 extra damage at combo 2 or higher.'},
      {id:'aegis',icon:'🔰',name:'Spellguard',desc:'Cards that cost mana also grant 5 shield.'},
      {id:'toxin',icon:'☠️',name:'Catalyst',desc:'Cards that cost mana also add 1 poison, up to 6.'},
      {id:'quick_hands',icon:'🃏',name:'Quick Hands',desc:'Start every fight with 1 more card. Hold 2 more cards.'},
    ],
    [
      {id:'echo',icon:'🌊',name:'Aftershock',desc:'Waves with two or more groups deal 25 extra damage.'},
      {id:'mosaic',icon:'💠',name:'Mosaic',desc:'Each special shape restores 10 HP and 5 mana.'},
      {id:'duelist',icon:'⚔️',name:'Duelist',desc:'Red groups of exactly 3 deal 12 extra damage before multipliers.'},
      {id:'omen',icon:'🔭',name:'Good Omen',desc:'Draw a card each time your combo reaches 5, 10, 15 and so on.'},
    ],
    legacy,
    [
      {id:'resolve',icon:'❤️',name:'Resolve',desc:'Gain 45 maximum HP and heal 45 immediately.'},
      {id:'reversal',icon:'🩸',name:'Reversal',desc:'When below half HP, each red group also heals 10 HP.'},
      {id:'reservoir',icon:'🌊',name:'Tidal Wall',desc:'Blue gems grant 1 shield for every 2 mana that overflow.'},
    ],
    [
      {id:'nova',icon:gem,name:'Supernova',desc:`Each ${gem} cleared deals 8 extra damage.`},
      {id:'sanctum',icon:'🏰',name:'Sanctum',desc:`Raise maximum shield by 40. Gain 6 shield per ${gem} cleared.`},
      {id:'conduit',icon:'🌩️',name:'Conduit',desc:'Cards also deal damage equal to twice their mana cost.'},
    ]
  ];
}

const SKILL_TREES={
  warlord:talentTree('warlord',[
    {id:'w_dmg1',icon:'🗡️',name:'Blade Honing',desc:'+2 damage per red gem.'},
    {id:'w_frenzy2',icon:'⚡',name:'Quick Fury',desc:'Trigger Frenzy every third red group.'},
    {id:'w_vanguard',icon:'🛡️',name:'Vanguard',desc:'Each red group grants 4 shield.'},
  ],[
    {id:'w_berserker',icon:'💢',name:'Berserker',desc:'Deal 50% more red damage below 40% HP.'},
    {id:'w_splash',icon:'💥',name:'Cleave',desc:'Frenzy deals 40 extra damage.'},
    {id:'w_blood',icon:'🩸',name:'Blood Pact',desc:'Each Frenzy heals 15 HP.'},
  ],[
    {id:'w_execute',icon:'☠️',name:'Execute',desc:'Heal 15 HP after each victory.'},
    {id:'w_critmass',icon:'🎯',name:'Critical Mass',desc:'Red groups of 5+ deal 50% more damage.'},
    {id:'w_rally',icon:'📯',name:'Rally',desc:'Your first card that costs mana each turn readies Frenzy.'},
  ]),
  sentinel:talentTree('sentinel',[
    {id:'s_regen1',icon:'💚',name:'Thick Skin',desc:'+3 healing per green gem.'},
    {id:'s_shieldmax',icon:'🛡️',name:'Bulwark',desc:'Raise maximum shield by 40.'},
    {id:'s_briar',icon:'🌿',name:'Briar',desc:'Green gems deal 6 damage each, not 3.'},
  ],[
    {id:'s_thorn',icon:'🌹',name:'Thorn Armor',desc:'Reflect 15 damage on hits that reach HP.'},
    {id:'s_desperation',icon:'❤️',name:'Desperation',desc:'Double green healing below 30% HP.'},
    {id:'s_fortress',icon:'🏰',name:'Fortress',desc:'Each green group grants 6 shield before healing.'},
  ],[
    {id:'s_colossus_passive',icon:'🗿',name:'Unbreakable',desc:'Heal 8 HP every 3 enemy turns taking under 4 damage each.'},
    {id:'s_shieldburst',icon:'💥',name:'Shield Burst',desc:'Your shield deals back twice the damage it absorbs.'},
    {id:'s_ram',icon:'🐏',name:'Battering Ram',desc:'Red groups deal extra damage equal to half your shield after multipliers.'},
  ]),
  arcanist:talentTree('arcanist',[
    {id:'a_discount',icon:'💸',name:'Arcane Savings',desc:'All cards cost 2 less mana.'},
    {id:'a_mpbonus',icon:'🔋',name:'Deep Reserves',desc:'Gain 15 maximum mana.'},
    {id:'a_flux',icon:'💧',name:'Arcane Flux',desc:'Purple groups restore 4 mana.'},
  ],[
    {id:'a_chain',icon:'⛓️',name:'Card Chain',desc:'After a card that costs mana, the next match restores 3 mana.'},
    {id:'a_overload',icon:'💜',name:'Overload',desc:'Playing a card at full mana deals 8 extra damage.'},
    {id:'a_grimoire',icon:'📖',name:'Grimoire',desc:'Cards that cost mana also give 3 XP.'},
  ],[
    {id:'a_quadcast',icon:'✨',name:'Quad Cast',desc:'Triple Cast fires up to four times if you have the mana.'},
    {id:'a_manaburn',icon:'🔥',name:'Mana Burn',desc:'Each purple gem deals 2 damage.'},
    {id:'a_bolt',icon:'☄️',name:'Meteor',desc:'Arcane Bolt and Fireball deal 10 extra damage before the combo bonus.'},
  ]),
  merchant:talentTree('merchant',[
    {id:'m_goldbonus',icon:'💰',name:'Sharp Eye',desc:'+2 gold per yellow gem.'},
    {id:'m_golddelay2',icon:'⏱️',name:'Bribery',desc:'Bribe the enemy with every 8 gold from yellow groups of 4+, not 12.'},
    {id:'m_toll',icon:'⚖️',name:'Toll Collector',desc:'Each yellow group deals 6 damage.'},
  ],[
    {id:'m_buy_cheap',icon:'🏷️',name:'Haggler',desc:'Relics cost 4 less gold.'},
    {id:'m_purge2',icon:'💥',name:'Double Purge',desc:'Color Purge removes the two most common colors.'},
    {id:'m_credit',icon:'💧',name:'Store Credit',desc:'Each yellow group restores 4 mana.'},
  ],[
    {id:'m_goldarmor',icon:'🥇',name:'Gold Armor',desc:'Once per fight, automatically spend 5 gold to block a hit.'},
    {id:'m_treasure',icon:'💎',name:'Treasure Hunter',desc:'Yellow groups of 5+ give 15 extra gold.'},
    {id:'m_interest',icon:'🏦',name:'Compound Interest',desc:'Yellow groups deal 1 damage per 4 gold held, up to 40.'},
  ]),
  wildcard:talentTree('wildcard',[
    {id:'wc_wildrate',icon:'🌀',name:'Chaos Magnet',desc:'Wild gems spawn 50% more often.'},
    {id:'wc_comboless',icon:'🔓',name:'Loose Joints',desc:'Extended range starts at combo 1.'},
    {id:'wc_fortune',icon:'🎲',name:'Lucky Roll',desc:'Each wild gem gives 2 gold.'},
  ],[
    {id:'wc_contagion',icon:'🦠',name:'Contagion',desc:'Each cleared wild has a 40% chance to recolor a neighbor.'},
    {id:'wc_wildpower',icon:'💥',name:'Wild Power',desc:'Each wild gem deals 3 damage.'},
    {id:'wc_bluff',icon:'🃏',name:'Bluff',desc:'Each wild gem grants 3 shield.'},
  ],[
    {id:'wc_range3',icon:'🎯',name:'Far Reach',desc:'Swap up to 4 tiles away at combo 3 or higher.'},
    {id:'wc_reroll',icon:'🎲',name:'Reroll',desc:'Once per fight, reroll the board and keep stones.'},
    {id:'wc_jackpot',icon:'🎰',name:'Jackpot',desc:'Waves with at least two wilds deal 35 extra damage.'},
  ]),
  templar:talentTree('templar',[
    {id:'t_blueatkbonus',icon:'⚡',name:'Charged Blade',desc:'Blue gems deal 4 damage each.'},
    {id:'t_mpbig',icon:'🔋',name:'Capacitor',desc:'Gain 20 maximum mana.'},
    {id:'t_grace',icon:'💙',name:'Grace',desc:'Each blue group heals 4 HP.'},
  ],[
    {id:'t_barrier',icon:'🛡️',name:'Mana Barrier',desc:'Each 15 mana banked from blue gems gives 1 shield.'},
    {id:'t_thunder',icon:'🌩️',name:'Thunderstrike',desc:'Blue groups of 4+ deal 8 extra damage.'},
    {id:'t_judgment',icon:'⚖️',name:'Judgment',desc:'Cards that cost mana deal 8 extra damage while the enemy is weakened.'},
  ],[
    {id:'t_halo',icon:'☀️',name:'Halo',desc:'Cards that cost mana also heal 8 HP.'},
    {id:'t_mana_surge',icon:'💜',name:'Mana Surge',desc:'End a swap turn at full mana to deal 2 damage.'},
    {id:'t_discharge',icon:'⚡',name:'Discharge',desc:'Each point of overflowing blue mana deals 2 damage.'},
  ])
};

// ── ENEMIES ──────────────────────────────────────────
const ENEMY_TEMPLATES=[
  {id:'slime',       name:'Green Slime',      art:'🟢',type:'Basic',  maxHp:105, atk:60, turns:3,gold:4, xp:5,
   feedsOn:'G',feedHeal:.008,tip:'Feeds on green. Every green gem you clear also heals it a little.'},
  {id:'cave_rat',    name:'Cave Rat',          art:'🐀',type:'Basic',  maxHp:80,  atk:70, turns:2,gold:3, xp:4,
   steals:6,tip:'Steals 6 gold with every hit. Beat it to win back double.'},
  {id:'skel_war',    name:'Skeleton Warrior',  art:'💀',type:'Basic',  maxHp:160, atk:55, turns:2,gold:5, xp:6,
   hardBones:true,tip:'Hard bones: red groups of 3 deal half damage. Bigger groups hit in full.'},
  {id:'forest_troll',name:'Forest Troll',      art:'🧌',type:'Basic',  maxHp:240, atk:40, turns:3,gold:6, xp:8,
   regrow:.05,tip:'Heals 5% every turn. A red group of 4 or more stops the healing that turn.'},
  {id:'goblin',   name:'Goblin Scout',    art:'👹',type:'Standard', maxHp:300, atk:68,  turns:2,gold:9,  xp:12,
   bolder:.12,tip:'Gets bolder: every hit makes its next attack 12% stronger.'},
  {id:'bat',      name:'Cave Bat',        art:'🦇',type:'Berserker',maxHp:350, atk:75,  turns:3,gold:8,  xp:10,
   berserk:true,berserkAt:4,berserkBonus:30},
  {id:'guardian', name:'Stone Guardian', art:'🪨',type:'Armored',  maxHp:500, atk:88,  turns:2,gold:14, xp:18,
   shield:30},
  {id:'mage',     name:'Skeleton Mage',  art:'💀',type:'Caster',   maxHp:320, atk:72,  turns:2,gold:13, xp:16,
   mageShield:true,shieldHp:20,shieldMax:20},
  {id:'lizard',   name:'Poison Lizard',  art:'🦎',type:'Toxic',    maxHp:380, atk:65,  turns:2,gold:12, xp:15,
   poisonPlayer:true,poisonAmt:2},
  {id:'fish',     name:'Mana Fish',      art:'🐟',type:'Drainer',  maxHp:300, atk:68,  turns:2,gold:11, xp:14,
   manaDrain:true,drainTurns:2},
  {id:'orc',      name:'Orc Brute',      art:'👺',type:'Berserker',maxHp:425, atk:82,  turns:2,gold:18, xp:22,
   berserk:true,berserkAt:3,berserkBonus:15},
  {id:'witch',    name:'Dark Witch',     art:'🧙',type:'Caster',   maxHp:250, atk:78,  turns:2,gold:20, xp:28,
   mageShield:true,shieldHp:25,shieldMax:25},
  {id:'colossus', name:'Stone Colossus', art:'🗿',type:'Healer',   maxHp:480, atk:60,  turns:2,gold:30, xp:40,
   colossus:true,healThreshold:2,healAmt:.05},
  {id:'vampire',  name:'Vampire Lord',   art:'🧛',type:'Standard', maxHp:600, atk:95,  turns:2,gold:30, xp:38,
   drinks:true,tip:'Drinks blood: heals for all the damage it deals to your health.'},
  {id:'petrifier',name:'Stone Shaper',   art:'⛰️',type:'Petrifier',maxHp:420, atk:72,  turns:2,gold:20, xp:15,
   petrify:true,petrifyEvery:2,petrifyCount:3},
  {id:'dragon',   name:'Dragon Boss',    art:'🐉',type:'BOSS',     maxHp:330,  atk:45, turns:2,gold:90, xp:72,
   isBoss:true,eggEvery:2,berserk:true,berserkAt:6,berserkBonus:50},
];

// ── RELIC POOL ────────────────────────────────────────
const RELIC_POOL=[
  {id:'power',   icon:'💪',name:'Raw Power',    cost:26,desc:'⚔️ gems deal +2 bonus dmg each'},
  {id:'fountain',icon:'⛲',name:'Mana Fountain',cost:22,desc:'💧 gems give +2 extra mana each'},
  {id:'thorn',   art:'thorn_relic',icon:'🌹',name:'Thorn Armor',  cost:32,desc:'When hit, reflect 3 dmg back'},
  {id:'greed',   icon:'💰',name:'Gold Rush',    cost:18,desc:'✨ gems give triple base gold'},
  {id:'wisdom',  icon:'📚',name:'Wisdom',       cost:22,desc:'🔮 gems give +40% XP'},
  {id:'cascade', icon:'🌊',name:'Cascade',      cost:44,desc:'4+ attack matches deal +50% bonus dmg'},
  {id:'magnet',  icon:'🧲',name:'Gem Magnet',   cost:26,desc:'Board powers charge twice as fast'},
  {id:'siphon',  icon:'🩸',name:'Blood Siphon', cost:36,desc:'Kill blow heals 10 HP'},
  {id:'volatile',icon:'💥',name:'Volatile',     cost:32,desc:'Wild clears deal +7 bonus dmg'},
  {id:'focus',   art:'focus_relic',icon:'🎯',name:'Battle Focus', cost:50,desc:'Combo 3+: damage doubled'},
  {id:'icepick', icon:'🧊',name:'Ice Pick',     cost:24,desc:'❄️ row-breaks deal dmg equal to gems cleared'},
  {id:'poison_res',icon:'🧪',name:'Antidote',   cost:28,desc:'Reduce player poison stacks by 1 each turn'},
];

// ── CONSUMABLES ───────────────────────────────────────
// Shops stock a rotating selection of single-use items.
// Instant-effect consumables fire immediately on purchase.
// Fight-scoped purchases wait in pendingConsumables until the next combat node.
const CONSUMABLE_POOL=[
  {id:'hpot',  icon:'🧪',name:'Health Potion', cost:12,  desc:'Restore 40 HP immediately',       kind:'instant'},
  {id:'mpot',  icon:'💧',name:'Mana Draught',  cost:15, desc:'Start next fight with full mana', kind:'fight',flag:'fullMana'},
  {id:'egreed',icon:'✨',name:'Elixir of Greed',cost:18,desc:'+50% gold from gems next fight',   kind:'fight',flag:'goldBoost'},
  {id:'etome', icon:'📖',name:'Tome of Knowledge',cost:21,desc:'+50% XP from gems next fight',  kind:'fight',flag:'xpBoost'},
  {id:'ward',  art:'ward_supply',icon:'🛡️',name:'Ward Stone',    cost:15, desc:'Start next fight with 20 shield', kind:'fight',flag:'wardShield'},
];
for(const [id,power] of Object.entries(BP_DATA))power.id=id;
