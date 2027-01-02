'use strict';
// ═══════════════════════════════════════════════════════
//  INIT / START
// ═══════════════════════════════════════════════════════
// Clears everything a previous run left behind.
function resetRun(cls){
  closeDice();
  classKey=cls; classData=CLASSES[cls];
  document.getElementById('relic-list').innerHTML='';
  logLines.length=0;
  document.getElementById('log-box').innerHTML='';
  floor=1;score=0;combo=0;resolving=false;transitioning=false;selected=null;enemy=null;
  poisonStacks=0;playerPoison=0;manaDrainTurns=0;
  frenzyCount=0;frenzyReady=false;frenzyStored=0;manaFullTurns=0;tripleTurns=0;
  spellChainBonus=false;rerollAvail=true;
  pShield=0;relics=[];skillsTaken=new Set();lasting={};lastClear={};cardGrowth={};
  skillPoints=0;pendingSkillTiers=[];
  bpCharges=freshCharges();
  bpUnlocked=new Set([classData.startPower]);
  deletePurgeAvail=1;purgeRest=0;goldArmorAvail=0;baState={mode:null,extSrc:null};
  colossusNoHitTurns=0;pendingConsumables={};consumableBonuses={};killCount=0;
  mapData=null;currentNodeId=null;completedNodes=new Set();currentMapDepth=0;
  heroesFound=[];
  runStats={};runAchievements=[];lastGold=0;

  // Apply meta-progression bonuses
  gcMeta=loadMeta(cls);
  campBoost={};campRow=-1;campNews=[];
  applyBoosts();
  maxShield=startShieldLimit(cls);
  angelUsed=roped=baited=false;
  newInBag.clear();
  setupDeck();
}

// Without a seed the run gets a new one. `day` is only given for a daily run.
// `pack` is what the player brings from the village storage.
function startGame(cls,chosenWorld,seed=freshSeed(),day='',pack=null){
  if(!day&&!isHeroUnlocked(cls))return;
  if(profile.run){   // a saved run ends when a new one starts
    recordDaily(profile.run);
    if(!profile.run.daily)bringHome(profile.run.bag,profile.run.player.gold);
    bankRun(profile.run.stats??{},profile.run.score);
    profile.run=null;
  }
  runSeed=seed;
  daily=day;
  resetRun(cls);
  const hp=startHealth(cls,runUpgrades());
  const maxMp=mostMana(cls,runUpgrades());
  player={hp,maxHp:hp,mp:Math.round(maxMp/2),maxMp,xp:0,xpNext:20,level:1,gold:homeValue('th_purse')};
  if(pack&&!day)unpack(pack);
  runStartShards=gcMeta.shards;   // brought shards were not earned in this run
  runStartXP=gcMeta.lifetimeXP;
  world=day?chosenWorld:Math.min(newestWorld(),chosenWorld??newestWorld());
  fillDeck();
  runShardPay=day?countDailyTry(day):shardPay(world)*countCodePlay(runCode(cls,world,seed));
  shardChange=0;
  openDice('map');
  generateMap();
  if(!day)freely(campNewRun);
  document.getElementById('screen-title').classList.remove('active');
  addLog('Your run begins. Choose your path!','sys');
  showMapScreen();
}
