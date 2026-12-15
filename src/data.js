'use strict';
// ═══════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════
let COLS=13,ROWS=13;
const GEM_ICONS={R:'⚔️',B:'💧',G:'💚',Y:'✨',P:'🔮',W:'🌀',N:'❄️',S:'🪨',K:'💣',D:'💎'};
const GEM_COLORS=['R','B','G','Y','P','W','N']; // playable colors (S = stone, special)

// ── CLASSES ──────────────────────────────────────────
const CLASSES={
  warlord: {name:'Warlord',color:'R',badge:'🗡️ Warlord',hp:120,mp:18,manaRate:1,wildRate:.04,
    startPower:'inject', passive:'Frenzy every 4th ⚔️ match'},
  sentinel:{name:'Sentinel',color:'G',badge:'🛡️ Sentinel',hp:120,mp:14,manaRate:1,wildRate:.04,
    startPower:'smash', passive:'Overheal → shield'},
  arcanist:{name:'Arcanist',color:'P',badge:'🔮 Arcanist',hp:120,mp:36,manaRate:2,wildRate:.04,
    startPower:'recolor',passive:'Triple cast on full mana ×3 turns'},
  merchant:{name:'Merchant',color:'Y',badge:'💰 Merchant',hp:120,mp:22,manaRate:1,wildRate:.04,
    startPower:'delete', passive:'Gold delays enemy attacks'},
  wildcard:{name:'Wildcard',color:'W',badge:'🌀 Wildcard',hp:120,mp:22,manaRate:1,wildRate:.13,
    startPower:'extend', passive:'Combo ×2+ → extended swap range'},
  templar: {name:'Templar', color:'B',badge:'⚡ Templar', hp:120,mp:30,manaRate:1,wildRate:.04,
    startPower:'inject', passive:'Blue gems deal 1 dmg each'},
};

// ── SKILL TREES ──────────────────────────────────────
// Each class has tiers 0-3, each tier offers [optionA, optionB]
// Effects are applied via applySkill(id)
const SKILL_TREES={
  warlord:[
    [{id:'w_dmg1',    icon:'🗡️',name:'Blade Honing',    desc:'+2 dmg per ⚔️ gem matched'},
     {id:'w_frenzy2', icon:'⚡',name:'Quick Fury',       desc:'Frenzy triggers every 3rd ⚔️ match (was 4th)'}],
    [{id:'w_berserker',icon:'💢',name:'Berserker',       desc:'Below 40% HP: ⚔️ matches deal +50% dmg'},
     {id:'w_splash',  icon:'💥',name:'Cleave',           desc:'On Frenzy, also deal 5 dmg to adjacent rows'}],
    [{id:'w_unlock_smash',icon:'🔨',name:'War Hammer',   desc:'Unlock Smash Stone board power'},
     {id:'w_unlock_extend',icon:'🔀',name:'Reach',       desc:'Unlock Extended Swap board power'}],
    [{id:'w_execute', icon:'☠️',name:'Execute',          desc:'Killing blow heals 15 HP'},
     {id:'w_critmass',icon:'🎯',name:'Critical Mass',   desc:'5+ ⚔️ in one match deals ×2 dmg'}],
  ],
  sentinel:[
    [{id:'s_regen1',  icon:'💚',name:'Thick Skin',       desc:'+3 HP healed per 💚 gem matched'},
     {id:'s_shieldmax',icon:'🛡️',name:'Bulwark',        desc:'Max shield increased to 80'}],
    [{id:'s_thorn',   icon:'🌹',name:'Thorn Armor',      desc:'Being hit reflects 3 dmg back'},
     {id:'s_desperation',icon:'❤️',name:'Desperation',  desc:'Below 30% HP: 💚 heals double'}],
    [{id:'s_unlock_recolor',icon:'🎨',name:'Warden\'s Eye',desc:'Unlock Recolor Gem board power'},
     {id:'s_unlock_inject', icon:'💉',name:'Mend the Rift',desc:'Unlock Inject Color board power'}],
    [{id:'s_colossus_passive',icon:'🗿',name:'Unbreakable',desc:'Every 3 turns without taking 4+ dmg: heal 8 HP'},
     {id:'s_shieldburst',icon:'💣',name:'Shield Burst',  desc:'Shield pop deals full value as dmg (not half)'}],
  ],
  arcanist:[
    [{id:'a_discount',icon:'💸',name:'Arcane Savings',   desc:'All spells cost 2 less MP'},
     {id:'a_mpbonus', icon:'🔋',name:'Deep Reserves',    desc:'+15 max mana'}],
    [{id:'a_chain',   icon:'⛓️',name:'Spell Chain',     desc:'After casting, next match gives +3 MP'},
     {id:'a_overload',icon:'💜',name:'Overload',         desc:'Casting at full mana deals 8 bonus dmg'}],
    [{id:'a_unlock_delete',icon:'💥',name:'Unravel',     desc:'Unlock Color Purge board power'},
     {id:'a_unlock_smash',icon:'🔨',name:'Stone Shatter',desc:'Unlock Smash Stone board power'}],
    [{id:'a_quadcast',icon:'✨',name:'Quad Cast',        desc:'Triple Cast becomes Quad Cast (×4)'},
     {id:'a_manaburn',icon:'🔥',name:'Mana Burn',        desc:'Each 🔮 gem matched also deals 2 dmg'}],
  ],
  merchant:[
    [{id:'m_goldbonus',icon:'💰',name:'Sharp Eye',       desc:'+2 gold per ✨ gem matched'},
     {id:'m_golddelay2',icon:'⏱️',name:'Bribery',       desc:'Every 8 gold (not 10) delays enemy 1 turn'}],
    [{id:'m_buy_cheap',icon:'🏷️',name:'Haggler',        desc:'Relic costs reduced by 4 gold'},
     {id:'m_purge2',   icon:'💥',name:'Double Purge',    desc:'Color Purge clears 2 colors at once'}],
    [{id:'m_unlock_inject',icon:'💉',name:'Import Gems', desc:'Unlock Inject Color board power'},
     {id:'m_unlock_recolor',icon:'🎨',name:'Transmute',  desc:'Unlock Recolor Gem board power'}],
    [{id:'m_goldarmor',icon:'🥇',name:'Gold Armor',      desc:'Spend 5 gold to absorb an enemy hit (1/fight)'},
     {id:'m_treasure', icon:'💎',name:'Treasure Hunter', desc:'Yellow 5-chains give +15 bonus gold'}],
  ],
  wildcard:[
    [{id:'wc_wildrate',icon:'🌀',name:'Chaos Magnet',    desc:'Wild gems spawn 50% more often'},
     {id:'wc_comboless',icon:'🔓',name:'Loose Joints',   desc:'Extended swap unlocks at combo ×1 (any combo)'}],
    [{id:'wc_contagion',icon:'🦠',name:'Contagion',      desc:'Wild clear has 40% chance to convert neighbor'},
     {id:'wc_wildpower',icon:'💥',name:'Wild Power',     desc:'Wild gems also deal 3 dmg when cleared'}],
    [{id:'wc_unlock_inject',icon:'💉',name:'Wild Injection',desc:'Unlock Inject Color board power'},
     {id:'wc_unlock_delete',icon:'💥',name:'Wild Purge',  desc:'Unlock Color Purge board power'}],
    [{id:'wc_range3',  icon:'🎯',name:'Far Reach',        desc:'Extended swap reaches 4 tiles at combo ×3+'},
     {id:'wc_reroll',  icon:'🎲',name:'Reroll',           desc:'Once per fight: reroll the board (keeps stones)'}],
  ],
  templar:[
    [{id:'t_blueatkbonus',icon:'⚡',name:'Charged Blade',desc:'Blue gems deal +1 extra dmg each (total 2)'},
     {id:'t_mpbig',    icon:'🔋',name:'Capacitor',       desc:'+20 max mana'}],
    [{id:'t_barrier',  icon:'🛡️',name:'Mana Barrier',   desc:'Every 15 MP banked gives 1 temp shield'},
     {id:'t_thunder',  icon:'🌩️',name:'Thunderstrike',  desc:'4+ blue match: bonus 8 lightning dmg'}],
    [{id:'t_unlock_smash',icon:'🔨',name:'Holy Hammer',  desc:'Unlock Smash Stone board power'},
     {id:'t_unlock_recolor',icon:'🎨',name:'Sanctify',   desc:'Unlock Recolor Gem board power'}],
    [{id:'t_allspells', icon:'📜',name:'Grand Library',  desc:'Unlock all 4 spells (if not already)'},
     {id:'t_mana_surge',icon:'💜',name:'Mana Surge',     desc:'When mana is full, auto-deal 2 dmg per turn'}],
  ],
};

// ── ENEMIES ──────────────────────────────────────────
const ENEMY_TEMPLATES=[
  {id:'slime',       name:'Green Slime',      art:'🟢',type:'Basic',  maxHp:105, atk:60, turns:3,gold:4, xp:5},
  {id:'cave_rat',    name:'Cave Rat',          art:'🐀',type:'Basic',  maxHp:80,  atk:70, turns:2,gold:3, xp:4},
  {id:'skel_war',    name:'Skeleton Warrior',  art:'💀',type:'Basic',  maxHp:160, atk:55, turns:2,gold:5, xp:6},
  {id:'forest_troll',name:'Forest Troll',      art:'🧌',type:'Basic',  maxHp:240, atk:40, turns:3,gold:6, xp:8},
  {id:'goblin',   name:'Goblin Scout',    art:'👹',type:'Standard', maxHp:300, atk:68,  turns:2,gold:9,  xp:12},
  {id:'bat',      name:'Cave Bat',        art:'🦇',type:'Berserker',maxHp:350, atk:75,  turns:3,gold:8,  xp:10,
   berserk:true,berserkAt:4,berserkBonus:30},
  {id:'guardian', name:'Stone Guardian', art:'🪨',type:'Armored',  maxHp:500, atk:88,  turns:2,gold:14, xp:18,
   shield:30},
  {id:'mage',     name:'Skeleton Mage',  art:'💀',type:'Caster',   maxHp:320, atk:72,  turns:1,gold:13, xp:16,
   mageShield:true,shieldHp:20,shieldMax:20},
  {id:'lizard',   name:'Poison Lizard',  art:'🦎',type:'Toxic',    maxHp:380, atk:65,  turns:2,gold:12, xp:15,
   poisonPlayer:true,poisonAmt:2},
  {id:'fish',     name:'Mana Fish',      art:'🐟',type:'Drainer',  maxHp:300, atk:68,  turns:2,gold:11, xp:14,
   manaDrain:true,drainTurns:2},
  {id:'orc',      name:'Orc Brute',      art:'👺',type:'Berserker',maxHp:550, atk:90,  turns:2,gold:18, xp:22,
   berserk:true,berserkAt:3,berserkBonus:40},
  {id:'witch',    name:'Dark Witch',     art:'🧙',type:'Caster',   maxHp:250, atk:78,  turns:1,gold:20, xp:28,
   mageShield:true,shieldHp:25,shieldMax:25},
  {id:'colossus', name:'Stone Colossus', art:'🗿',type:'Healer',   maxHp:700, atk:65,  turns:1,gold:30, xp:40,
   colossus:true,healThreshold:2,healAmt:.25},
  {id:'vampire',  name:'Vampire Lord',   art:'🧛',type:'Standard', maxHp:600, atk:95,  turns:2,gold:30, xp:38},
  {id:'petrifier',name:'Stone Shaper',   art:'⛰️',type:'Petrifier',maxHp:420, atk:72,  turns:2,gold:20, xp:15,
   petrify:true,petrifyEvery:2,petrifyCount:3},
  {id:'dragon',   name:'Dragon Boss',    art:'🐉',type:'BOSS',     maxHp:550,  atk:145, turns:2,gold:90, xp:72,
   isBoss:true,eggEvery:2,berserk:true,berserkAt:6,berserkBonus:50},
];

// ── RELIC POOL ────────────────────────────────────────
const RELIC_POOL=[
  {id:'power',   icon:'💪',name:'Raw Power',    cost:26,desc:'⚔️ gems deal +2 bonus dmg each'},
  {id:'fountain',icon:'⛲',name:'Mana Fountain',cost:22,desc:'💧 gems give +2 extra mana each'},
  {id:'thorn',   icon:'🌹',name:'Thorn Armor',  cost:32,desc:'When hit, reflect 3 dmg back'},
  {id:'greed',   icon:'💰',name:'Gold Rush',    cost:18,desc:'✨ gems give triple base gold'},
  {id:'wisdom',  icon:'📚',name:'Wisdom',       cost:22,desc:'🔮 gems give +40% XP'},
  {id:'cascade', icon:'🌊',name:'Cascade',      cost:44,desc:'4+ attack matches deal +50% bonus dmg'},
  {id:'magnet',  icon:'🧲',name:'Gem Magnet',   cost:26,desc:'Board powers charge twice as fast'},
  {id:'siphon',  icon:'🩸',name:'Blood Siphon', cost:36,desc:'Kill blow heals 10 HP'},
  {id:'volatile',icon:'💥',name:'Volatile',     cost:32,desc:'Wild clears deal +7 bonus dmg'},
  {id:'focus',   icon:'🎯',name:'Battle Focus', cost:50,desc:'Combo ×3+: damage doubled'},
  {id:'icepick', icon:'🧊',name:'Ice Pick',     cost:24,desc:'❄️ row-breaks deal dmg equal to gems cleared'},
  {id:'poison_res',icon:'🧪',name:'Antidote',   cost:28,desc:'Reduce player poison stacks by 1 each turn'},
];

// ── CONSUMABLES ───────────────────────────────────────
// One-time-use items that appear on the reward screen alongside relics.
// Instant-effect consumables fire immediately on purchase.
// Fight-scoped purchases wait in pendingConsumables until the next combat node.
const CONSUMABLE_POOL=[
  {id:'hpot',  icon:'🧪',name:'Health Potion', cost:12,  desc:'Restore 40 HP immediately',       kind:'instant'},
  {id:'mpot',  icon:'💧',name:'Mana Draught',  cost:15, desc:'Start next fight with full mana', kind:'fight',flag:'fullMana'},
  {id:'egreed',icon:'✨',name:'Elixir of Greed',cost:18,desc:'+50% gold from gems next fight',   kind:'fight',flag:'goldBoost'},
  {id:'etome', icon:'📖',name:'Tome of Knowledge',cost:21,desc:'+50% XP from gems next fight',  kind:'fight',flag:'xpBoost'},
  {id:'ward',  icon:'🛡️',name:'Ward Stone',    cost:15, desc:'Start next fight with 20 shield', kind:'fight',flag:'wardShield'},
];

// ── BOARD POWERS ──────────────────────────────────────
const BP_DATA={
  extend: {icon:'🔀',name:'Extended Swap',  threshold:5,  desc:'Swap gems up to 3 tiles away (1 use)'},
  recolor:{icon:'🎨',name:'Recolor Gem',    threshold:5,  desc:'Cycle a gem\'s color'},
  smash:  {icon:'🔨',name:'Smash Stone',    threshold:4,  desc:'Break a stone; gem above drops down'},
  inject: {icon:'💉',name:'Inject Color',   threshold:7,  desc:'Place 2 gems of a random color in 3×3 region'},
  delete: {icon:'💥',name:'Color Purge',    threshold:0,  desc:'Remove all of the most-common color (1/fight)'},
  rage:   {icon:'😤',name:'Bloodrage',      threshold:5,  desc:'Next ⚔️ match deals ×3 damage — Warlord only (free action)'},
};

