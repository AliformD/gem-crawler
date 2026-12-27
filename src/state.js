'use strict';
// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
let board=[], selected=null;
let resolving=false;   // board logic lock
let transitioning=false; // floor transition lock — blocks ALL input
let movesLeft=3, floor=1, score=0;
let combo=0;
const LONG_COMBO=9;    // past this, combo points are worth only a tenth as much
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
let lastClear={};             // gems cleared since the last move began, by color
let cardGrowth={};            // gems cleared this run for each growing card, by id
let lasting={};               // cards that stay in play this fight, by id
let skillPoints=0;            // pending upgrade points
let pendingSkillTiers=[];     // queue of tiers to show

const freshCharges=()=>({extend:0,recolor:0,smash:0,inject:0,rage:0,blood:0,thorn:0,void:0,jewel:0,prism:0,storm:0});
let bpCharges=freshCharges();
let bpUnlocked=new Set(['delete']); // delete always available (1/fight)
let deletePurgeAvail=1;
let baState={mode:null,extSrc:null};
let goldArmorAvail=false;     // merchant skill
let sentinelNoHitTurns=0;    // sentinel 'Unbreakable' passive — turns without taking 4+ dmg
let pendingConsumables={};   // purchases awaiting the next combat node
let consumableBonuses={};    // fight-scoped consumable flags: goldBoost, xpBoost, wardShield, fullMana
let hurtBefore=0;          // damage taken this run when the fight began
let playerHitsThisFight=0; // tracks enemy hits for dynamic stone rate scaling

// ── META-PROGRESSION (persists via localStorage) ──────
// Each hero owns a wallet, permanent bonuses and a record of completed worlds.
// A save slot holds one profile: every hero, what is unlocked and the current run.
// The first slot keeps the original key, so older saves simply become slot 1.
const LAST_WORLD=8;   // harder versions of old worlds come later
const SLOT_KEYS=['gc_classes_v1','gc_slot_2','gc_slot_3'];
const SLOT_CHOICE_KEY='gc_active_slot';
const DEV_KEY='gc_dev_profile';   // dev mode never touches a real save
const DEV_CHOICE_KEY='gc_dev_mode';
const UNLOCK_ROW=10;
const UNLOCK_COMBO=20;
const HERO_UNLOCKS={
  sentinel:`Reach row ${UNLOCK_ROW} of World 1`,
  arcanist:'Reach the boss of World 1',
  templar:'Beat the boss of World 1',
  merchant:'Hire the Merchant in a shop',
  wildcard:`Reach a combo of ${UNLOCK_COMBO}`
};
const META_UPGRADES=[
  {id:'hp',art:'health',icon:'❤️',name:'Vitality',desc:'+5 starting HP',cost:35,legacy:20},
  {id:'atk',art:'wins',icon:'⚔️',name:'Strength',desc:'+1 damage per red gem',cost:45,legacy:25},
  {id:'xp',art:'xp',icon:'🔮',name:'Insight',desc:'+1 XP per purple gem',cost:30,legacy:15},
  {id:'gold',art:'gold',icon:'✨',name:'Fortune',desc:'+1 gold per yellow gem',cost:30,legacy:15},
  {id:'mana',art:'mana',icon:'💧',name:'Attunement',desc:'+1 mana per blue gem',cost:35,legacy:20},
  {id:'lvlhp',art:'level',icon:'⬆️',name:'Fortitude',desc:'+2 HP per level gained',cost:35,legacy:20}
];
let storageAvailable=true;
let devMode=false;
let activeSlot=0;
let runStartShards=0,runStartXP=0;
let runShardPay=1,shardChange=0;
let heroesFound=[];           // unlocked during this run, for the summary
let lastProfileSave=null;

function freshHero(){
  return {shards:0,upg:{},bestWorld:0,lifetimeXP:0};
}

function validCount(value){
  return Number.isSafeInteger(value)&&value>=0;
}

function validWallet(wallet){
  return validCount(wallet?.shards)&&wallet.upg&&typeof wallet.upg==='object'&&!Array.isArray(wallet.upg)
    &&META_UPGRADES.every(({id})=>!(id in wallet.upg)||validCount(wallet.upg[id]));
}

function upgradeCost(upgrade,level){
  return upgrade.cost+Math.floor(level*upgrade.cost/2);
}

// Sum base + floor(base * level / 2) for all purchased levels, including odd costs.
function upgradeSpend(wallet,price='cost'){
  return META_UPGRADES.reduce((sum,upgrade)=>{
    const levels=wallet.upg[upgrade.id]||0;
    const base=upgrade[price];
    const growth=base*levels*(levels-1)/4;
    const rounding=base%2 ? Math.floor(levels/2)/2 : 0;
    return sum+base*levels+growth-rounding;
  },0);
}

// Cards made in the village: `cards` holds the rank of each one, `plans` the blueprints
// that were found, `slots` how many can come along on a run and `last` the ones that
// came last. `open` lists achievement cards that older saves already met in shops.
const freshMade=()=>({cards:{},plans:[],slots:1,last:[],open:[]});
function freshProfile(){
  return {heroes:{},legacy:0,unlocked:['warlord'],run:null,made:freshMade()};
}
function profileKey(){
  return devMode?DEV_KEY:SLOT_KEYS[activeSlot];
}

function validProfile(data){
  return validCount(data?.legacy)&&data.heroes&&typeof data.heroes==='object'&&!Array.isArray(data.heroes)
    &&Object.values(data.heroes).every(hero=>validWallet(hero)&&validCount(hero.bestWorld)
      &&Number.isFinite(hero.lifetimeXP)&&hero.lifetimeXP>=0);
}

// Saves from before heroes were unlocked one by one keep every hero that was
// already played, plus the ones their old boss wins had opened.
function fillUnlocks(data){
  if(Array.isArray(data.unlocked))return data;
  const beat=hero=>data.heroes[hero]?.bestWorld>=1;
  const open=Object.keys(data.heroes).filter(key=>data.heroes[key].lifetimeXP>0||upgradeSpend(data.heroes[key])>0);
  if(beat('warlord'))open.push('merchant');
  if(beat('arcanist'))open.push('wildcard');
  if(beat('sentinel'))open.push('templar');
  data.unlocked=[...new Set(['warlord',...open])];
  return data;
}

// Read any save without opening it. Returns null for an empty one.
function peekProfile(key){
  const raw=localStorage.getItem(key);
  if(raw==null)return null;
  const data=JSON.parse(raw);
  if(!validProfile(data))throw Error('Invalid class profile');
  return fillUnlocks(data);
}

function readProfile(){
  storageAvailable=true;
  try{
    lastProfileSave=localStorage.getItem(profileKey());
    if(lastProfileSave!=null)return peekProfile(profileKey());
    if(devMode||activeSlot)return freshProfile();
    // Leave the old save intact. Its full value can be claimed once by one hero.
    const legacy=localStorage.getItem('gc_meta');
    if(legacy==null)return freshProfile();
    const old=JSON.parse(legacy);
    if(!validWallet(old))throw Error('Invalid legacy wallet');
    const amount=old.shards+upgradeSpend(old,'legacy');
    if(!validCount(amount))throw Error('Invalid legacy balance');
    return {...freshProfile(),legacy:amount};
  }catch{
    storageAvailable=false;
    return freshProfile();
  }
}

function remember(key,value){
  try{localStorage.setItem(key,value);}
  catch{storageAvailable=false;}
}
try{
  activeSlot=Math.max(0,SLOT_KEYS.indexOf(localStorage.getItem(SLOT_CHOICE_KEY)));
  devMode=localStorage.getItem(DEV_CHOICE_KEY)==='on';
}catch{/* readProfile reports the problem. */}

let profile=readProfile();
function loadMeta(key=classKey){
  return profile.heroes[key]??=freshHero();
}
let gcMeta=loadMeta();
// Switch to another slot, or in and out of dev mode.
function openProfile(slot=activeSlot,dev=devMode){
  activeSlot=slot;
  devMode=dev;
  profile=readProfile();
  classKey='warlord';
  gcMeta=loadMeta();
  remember(SLOT_CHOICE_KEY,SLOT_KEYS[slot]);
  remember(DEV_CHOICE_KEY,dev?'on':'off');
}

function saveMeta(){
  if(!storageAvailable)return;
  try{
    // Never overwrite progress saved by a different game tab.
    if(localStorage.getItem(profileKey())!==lastProfileSave)throw Error('Save changed');
    const next=JSON.stringify(profile);
    localStorage.setItem(profileKey(),next);
    lastProfileSave=next;
  }catch{storageAvailable=false;}
}

const everythingOpen=()=>devMode&&profile.openAll===true;
function isHeroUnlocked(key){
  return everythingOpen()||profile.unlocked.includes(key);
}
// Returns true the first time a hero is earned.
function unlockHero(key){
  if(daily||profile.unlocked.includes(key))return false;
  profile.unlocked.push(key);
  heroesFound.push(key);
  saveMeta();
  announceHero(key);
  return true;
}

// The hardest world this hero may enter. Beating a boss opens the next one.
function newestWorld(hero=gcMeta){
  return everythingOpen()?LAST_WORLD:Math.min(LAST_WORLD,hero.bestWorld+1);
}

const worldsBack=(hero,number)=>Math.max(0,Math.min(LAST_WORLD,hero.bestWorld+1)-number);

// Older worlds stay open, but each step back from the newest halves the shards.
const shardPay=(hero,number)=>.5**worldsBack(hero,number);

const payText=pay=>`${Math.round(pay*1000)/10}% shards`;

// Keep the leftover fraction so small finds still add up to the right total.
function earnShards(amount,pay=runShardPay){
  shardChange+=amount*pay;
  const whole=Math.floor(shardChange);
  shardChange-=whole;
  gcMeta.shards+=whole;
  count('shards',whole);
  if(profile.run)profile.run.shardsSince+=whole;
  saveMeta();
  return whole;
}

function recordBossWin(world){
  if(daily||world<=gcMeta.bestWorld)return;
  gcMeta.bestWorld=world;
  saveMeta();
}

function recordClassXP(amount){
  if(!Number.isFinite(amount)||amount<=0)return;
  gcMeta.lifetimeXP=Math.round((gcMeta.lifetimeXP+amount)*100)/100;
  saveMeta();
}

function spendShards(key,id){
  const upgrade=META_UPGRADES.find(item=>item.id===id);
  if(!upgrade||!isHeroUnlocked(key))return;
  const hero=loadMeta(key);
  const level=hero.upg[id]||0;
  const cost=upgradeCost(upgrade,level);
  if(hero.shards<cost)return;
  hero.shards-=cost;
  hero.upg[id]=level+1;
  saveMeta();
}

function refundUpgrades(key){
  const hero=loadMeta(key);
  hero.shards+=upgradeSpend(hero);
  hero.upg={};
  saveMeta();
}

function claimLegacy(key){
  if(!isHeroUnlocked(key)||!profile.legacy)return;
  loadMeta(key).shards+=profile.legacy;
  profile.legacy=0;
  saveMeta();
}


// Module-level meta bonus vars (applied in startGame)
let metaAtk=0,metaXp=0,metaGold=0,metaMana=0,metaLvlHp=0;
let boostHeal=0;              // extra healing per green gem, from the Gem Workshop

let overlayMode='';
let killCount=0;
let mapData=null;
let currentNodeId=null;
let completedNodes=new Set();
let currentMapDepth=0;

// Colossus tracking (NOTE: enemy.colossusNoHitTurns is the canonical counter;
// this global is kept only for legacy references — do not add new uses of it)
let colossusNoHitTurns=0;     // turns since last 4+ match hit

