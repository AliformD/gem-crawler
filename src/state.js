'use strict';
// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
let board=[], selected=null;
let resolving=false;   // board logic lock
let transitioning=false; // floor transition lock — blocks ALL input
let movesLeft=3, floor=1, score=0;
let combo=0, comboTimer=null;
let classKey='warlord', classData=null;

let player={hp:110,maxHp:110,mp:0,maxMp:25,xp:0,xpNext:20,level:1,gold:0};
let pShield=0, maxShield=60;
let poisonStacks=0;           // stacks on ENEMY
let playerPoison=0;           // stacks on PLAYER (Poison Lizard)
let manaDrainTurns=0;         // player mana drain turns remaining
let frenzyCount=0, frenzyReady=false;
let manaFullTurns=0, tripleReady=false;
let goldBank=0, goldDelays=0;
let spellChainBonus=false;    // arcanist chain skill
let rerollAvail=true;         // wildcard reroll skill

let enemy=null;
let relics=[];
let skillsTaken=new Set();
let skillPoints=0;            // pending upgrade points
let pendingSkillTiers=[];     // queue of tiers to show

let bpCharges={extend:0,recolor:0,smash:0,inject:0,rage:0};
let bpUnlocked=new Set(['delete']); // delete always available (1/fight)
let deletePurgeAvail=1;
let baState={mode:null,extSrc:null};
let goldArmorAvail=false;     // merchant skill
let sentinelNoHitTurns=0;    // sentinel 'Unbreakable' passive — turns without taking 4+ dmg
let pendingConsumables={};   // purchases awaiting the next combat node
let consumableBonuses={};    // fight-scoped consumable flags: goldBoost, xpBoost, wardShield, fullMana
let playerHitsThisFight=0; // tracks enemy hits for dynamic stone rate scaling

// ── META-PROGRESSION (persists via localStorage) ──────
const META_UPGRADES=[
  {id:'hp',    icon:'❤️', name:'+5 Max HP',      desc:'All classes start with 5 more HP per purchase',     cost:20},
  {id:'atk',   icon:'⚔️', name:'+1 Red Dmg',     desc:'+1 damage per red gem per purchase',                cost:25},
  {id:'xp',    icon:'🔮', name:'+1 XP/gem',       desc:'+1 XP per purple gem per purchase',                 cost:15},
  {id:'gold',  icon:'✨', name:'+1 Gold/gem',      desc:'+1 gold per yellow gem per purchase',               cost:15},
  {id:'mana',  icon:'💧', name:'+1 Mana/gem',      desc:'+1 mana per blue gem per purchase',                 cost:20},
  {id:'lvlhp', icon:'⬆️', name:'+2 HP on Level',  desc:'+2 extra HP gained on each level-up per purchase',  cost:20},
];
let storageAvailable=true;
function loadMeta(){
  try{
    const raw=localStorage.getItem('gc_meta');
    if(raw===null)return {shards:0,upg:{}};
    const data=JSON.parse(raw);
    const valid=n=>Number.isSafeInteger(n)&&n>=0;
    if(!valid(data.shards)||!data.upg||typeof data.upg!=='object'||Array.isArray(data.upg)
       ||META_UPGRADES.some(({id})=>id in data.upg&&!valid(data.upg[id])))throw Error('Invalid upgrades');
    return data;
  }catch{
    storageAvailable=false;
    return {shards:0,upg:{}};
  }
}
function saveMeta(){
  if(!storageAvailable)return;
  try{localStorage.setItem('gc_meta',JSON.stringify(gcMeta));}
  catch{storageAvailable=false;}
}
let gcMeta=loadMeta();
// Module-level meta bonus vars (applied in startGame)
let metaAtk=0,metaXp=0,metaGold=0,metaMana=0,metaLvlHp=0;

let overlayMode='';
let killCount=0;
let mapData=null;
let currentNodeId=null;
let completedNodes=new Set();
let currentMapDepth=0;

// Colossus tracking (NOTE: enemy.colossusNoHitTurns is the canonical counter;
// this global is kept only for legacy references — do not add new uses of it)
let colossusNoHitTurns=0;     // turns since last 4+ match hit

