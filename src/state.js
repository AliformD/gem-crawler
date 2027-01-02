'use strict';
// ═══════════════════════════════════════════════════════
//  STATE
// ═══════════════════════════════════════════════════════
let board=[], selected=null;
let resolving=false;   // board logic lock
let transitioning=false; // floor transition lock — blocks ALL input
let movesLeft=3, floor=1, score=0;
let combo=0;
const LONG_COMBO=10;    // past this, combo points are worth only a tenth as much
let classKey='warlord', classData=null;

let player={hp:110,maxHp:110,mp:0,maxMp:25,xp:0,xpNext:20,level:1,gold:0};
let pShield=0, maxShield=60;
let poisonStacks=0;           // stacks on ENEMY
let playerPoison=0;           // stacks on PLAYER (Poison Lizard)
let manaDrainTurns=0;         // player mana drain turns remaining
let frenzyCount=0, frenzyReady=false;
let frenzyStored=0;      // Frenzies that wait behind the ready one
let manaFullTurns=0, tripleTurns=0;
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

const freshCharges=()=>({extend:0,recolor:0,smash:0,inject:0,detonate:0,gravity:0,rage:0,blood:0,thorn:0,void:0,jewel:0,prism:0,storm:0});
let bpCharges=freshCharges();
let bpUnlocked=new Set(['delete']); // delete always available (1/fight)
let deletePurgeAvail=1;
let purgeRest=0;             // turns until the Merchant can pay for another Color Purge
let baState={mode:null,extSrc:null};
let goldArmorAvail=0;         // hits the merchant's Gold Armor still blocks
let pendingConsumables={};   // purchases awaiting the next combat node
let consumableBonuses={};    // fight-scoped consumable flags: goldBoost, xpBoost, wardShield, fullMana
const newInBag=new Set();   // items found since the last stop, to mark them
let roped=false,baited=false;   // Trail Rope and Monster Bait wait for the next stop and the next fight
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
const DEV_CHOICE_KEY='gc_dev_mode';   // kept until the game is closed, so every launch starts as a normal game
const UNLOCK_ROW=10;
const UNLOCK_COMBO=20;
const UNLOCK_STRONG=3;          // strong enemies of World 2, over all runs and heroes
const HERO_UNLOCKS={
  sentinel:`Reach row ${UNLOCK_ROW} of World 1`,
  arcanist:'Beat the boss of World 1',
  templar:`Beat ${UNLOCK_STRONG} strong enemies in World 2`,
  merchant:'Hire the Merchant in a shop',
  wildcard:`Reach a combo of ${UNLOCK_COMBO}`
};
let storageAvailable=true;
let savedElsewhere=false;       // another window or tab saved after this one, so this one stopped
let devMode=false;
let inTutorial=false;          // the tutorial has a save of its own that is never kept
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
    &&Object.values(wallet.upg).every(validCount);
}

// Cards made in the village: `cards` holds the rank of each one, `plans` the blueprints
// that were found, `slots` how many can come along on a run and `last` the ones that
// came last. `open` lists achievement cards that older saves already met in shops. `ink`
// is ink that waits in a card for its next rank, and `seen` every card met anywhere.
const freshMade=()=>({cards:{},plans:[],slots:1,last:[],open:[],ink:{},seen:[]});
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
  const open=Object.keys(data.heroes).filter(key=>data.heroes[key].lifetimeXP>0||Object.values(data.heroes[key].upg).some(level=>level>0));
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
  fillUnlocks(data);
  Object.values(data.heroes).forEach(refundRetired);
  return data;
}

function readProfile(){
  storageAvailable=true;
  savedElsewhere=false;
  try{
    lastProfileSave=localStorage.getItem(profileKey());
    if(lastProfileSave!=null)return peekProfile(profileKey());
    if(devMode||activeSlot)return freshProfile();
    // Leave the old save intact. Its full value can be claimed once by one hero.
    const legacy=localStorage.getItem('gc_meta');
    if(legacy==null)return freshProfile();
    const old=JSON.parse(legacy);
    if(!validWallet(old))throw Error('Invalid legacy wallet');
    const amount=old.shards+firstSpend(old);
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
  localStorage.removeItem(DEV_CHOICE_KEY);   // older versions kept it for good
  devMode=sessionStorage.getItem(DEV_CHOICE_KEY)==='on';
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
  try{sessionStorage.setItem(DEV_CHOICE_KEY,dev?'on':'off');}
  catch{/* Dev mode still works until the page is loaded again. */}
}

function saveMeta(){
  if(!storageAvailable||inTutorial)return;
  try{
    // Never overwrite progress saved by a different game tab.
    savedElsewhere=localStorage.getItem(profileKey())!==lastProfileSave;
    if(savedElsewhere)throw Error('Save changed');
    const next=JSON.stringify(profile);
    localStorage.setItem(profileKey(),next);
    lastProfileSave=next;
  }catch{
    storageAvailable=false;
    if(typeof showSaveStatus==='function')showSaveStatus();   // the tests load the rules without the screens
  }
}

const everythingOpen=()=>devMode&&profile.openAll===true;
function isHeroUnlocked(key){
  return everythingOpen()||profile.unlocked.includes(key);
}
// A new player only hears that there is more to come. The first new hero brings the hints.
const heroHint=key=>profile.unlocked.length>1?HERO_UNLOCKS[key]:'Keep playing to unlock';
// Returns true the first time a hero is earned.
function unlockHero(key){
  if(daily||inTutorial||profile.unlocked.includes(key))return false;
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

// The first worlds are quick and safe, so they pay fewer shards. It makes no difference
// how far the hero has come.
const WORLD_PAY=[.7,.8,.9];
const shardPay=number=>WORLD_PAY[number-1]??1;
// Shards the village finds don't depend on the world, only on whether the run itself pays.
const villagePay=()=>Math.min(1,runShardPay/shardPay(world));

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

// The first win over each boss, by any hero of the save. The village shows a monument for it.
function recordTrophy(world){
  const {id}=bossForWorld(world);
  if(daily||profile.trophies?.[id]||Object.values(profile.heroes).some(hero=>hero.bestWorld>=world))return;
  profile.trophies={...profile.trophies,[id]:{hero:classKey,at:Date.now(),fresh:true}};
}
function recordBossWin(world){
  recordTrophy(world);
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
  const upgrade=upgradesFor(key).find(item=>item.id===id);
  if(!upgrade||!isHeroUnlocked(key))return;
  const hero=loadMeta(key);
  const level=hero.upg[id]||0;
  const cost=upgradeCost(upgrade,level);
  if(hero.shards<cost)return;
  hero.shards-=cost;
  hero.upg[id]=level+1;
  delete hero.refund;
  saveMeta();
}

function refundUpgrades(key){
  const hero=loadMeta(key);
  hero.shards+=upgradeSpend(key,hero);
  hero.upg={};
  delete hero.refund;
  saveMeta();
}

function claimLegacy(key){
  if(!isHeroUnlocked(key)||!profile.legacy)return;
  loadMeta(key).shards+=profile.legacy;
  profile.legacy=0;
  saveMeta();
}


// Module-level meta bonus vars (applied in startGame)
let metaAtk=0,metaXp=0,metaGold=0,metaMana=0;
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

// ── HOW OFTEN FOES ATTACK ────────────────────────────
// `turns` and `atk` in the world files are the old pace. In a fight every foe attacks
// PACE times as often, and one attack does 1/PACE of the damage. `enemy.atk` stays
// the full number, because the other things a foe does are measured by it.
const PACE=2;
// Attacks until an enemy can be made to wait again. Bribe has a rest of its own.
const delayRest=()=>PACE;
const attackPart=damage=>Math.round(damage/PACE);
// enemy.timer goes down by PACE every enemy turn. The foe attacks at 0 or lower.
const turnsToAttack=()=>Math.max(0,Math.ceil(enemy.timer/PACE));
// How often a foe attacks, for the map: "every turn", "2 of 3 turns", "twice a turn".
function attackRate({turns,volley=1}){
  if(volley>1)return `twice every ${turns/PACE} turns`;
  if(turns===PACE)return 'every turn';
  return turns<PACE?'twice a turn':`${PACE} of ${turns} turns`;
}
// For tricks that would be too much on every attack. True on every second one.
function secondHit(foe){
  foe.hitsLanded=(foe.hitsLanded||0)+1;
  return foe.hitsLanded%2===0;
}
