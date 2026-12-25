'use strict';
// ═══════════════════════════════════════════════════════
//  INIT / START
// ═══════════════════════════════════════════════════════
// Clears everything a previous run left behind.
function resetRun(cls){
  classKey=cls; classData=CLASSES[cls];
  document.getElementById('relic-list').innerHTML='';
  logLines.length=0;
  document.getElementById('log-box').innerHTML='';
  floor=1;score=0;combo=0;resolving=false;transitioning=false;selected=null;enemy=null;
  poisonStacks=0;playerPoison=0;manaDrainTurns=0;
  frenzyCount=0;frenzyReady=false;manaFullTurns=0;tripleReady=false;
  goldBank=0;goldDelays=0;spellChainBonus=false;rerollAvail=true;
  pShield=0;maxShield=cls==='sentinel'?100:60;relics=[];skillsTaken=new Set();lasting={};
  skillPoints=0;pendingSkillTiers=[];
  bpCharges=freshCharges();
  bpUnlocked=new Set([classData.startPower]);
  deletePurgeAvail=1;goldArmorAvail=false;baState={mode:null,extSrc:null};
  colossusNoHitTurns=0;sentinelNoHitTurns=0;pendingConsumables={};consumableBonuses={};killCount=0;
  mapData=null;currentNodeId=null;completedNodes=new Set();currentMapDepth=0;
  heroesFound=[];
  runStats={};runAchievements=[];lastGold=0;

  // Apply meta-progression bonuses
  gcMeta=loadMeta(cls);
  metaAtk  =(gcMeta.upg.atk  ||0);
  metaXp   =(gcMeta.upg.xp   ||0);
  metaGold =(gcMeta.upg.gold ||0);
  metaMana =(gcMeta.upg.mana ||0);
  metaLvlHp=(gcMeta.upg.lvlhp||0);
  setupDeck();
}

function startGame(cls,chosenWorld){
  if(!isHeroUnlocked(cls))return;
  if(profile.run){   // a saved run ends when a new one starts
    bankRun(profile.run.stats??{},profile.run.score);
    profile.run=null;
  }
  resetRun(cls);
  runStartShards=gcMeta.shards;
  runStartXP=gcMeta.lifetimeXP;
  const hp=classData.hp+(gcMeta.upg.hp||0)*5;
  player={hp,maxHp:hp,mp:Math.min(10,classData.mp),maxMp:classData.mp,xp:0,xpNext:20,level:1,gold:0};
  world=Math.min(newestWorld(),chosenWorld??newestWorld());
  runShardPay=shardPay(gcMeta,world);
  shardChange=0;
  generateMap();
  document.getElementById('screen-title').classList.remove('active');
  addLog('Your run begins. Choose your path!','sys');
  showMapScreen();
}
