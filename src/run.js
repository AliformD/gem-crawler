'use strict';
// ═══════════════════════════════════════════════════════
//  INIT / START
// ═══════════════════════════════════════════════════════
function startGame(cls,chosenWorld){
  const practice=document.getElementById('class-practice')?.checked===true;
  if(!practice&&!isHeroUnlocked(cls))return;
  practiceMode=practice;
  classKey=cls; classData=CLASSES[cls];
  document.getElementById('relic-list').innerHTML='';
  document.getElementById('log-box').innerHTML='';
  // Reset state
  floor=1;score=0;combo=0;resolving=false;transitioning=false;selected=null;
  poisonStacks=0;playerPoison=0;manaDrainTurns=0;
  frenzyCount=0;frenzyReady=false;manaFullTurns=0;tripleReady=false;
  goldBank=0;goldDelays=0;spellChainBonus=false;rerollAvail=true;
  pShield=0;maxShield=60;relics=[];skillsTaken=new Set();
  skillPoints=0;pendingSkillTiers=[];
  bpCharges={extend:0,recolor:0,smash:0,inject:0,rage:0};
  bpUnlocked=new Set(['delete',classData.startPower]);
  if(cls==='warlord')bpUnlocked.add('rage');
  deletePurgeAvail=1;goldArmorAvail=false;baState={mode:null,extSrc:null};
  colossusNoHitTurns=0;sentinelNoHitTurns=0;pendingConsumables={};consumableBonuses={};killCount=0;
  mapData=null;currentNodeId=null;completedNodes=new Set();currentMapDepth=0;

  // Apply meta-progression bonuses
  gcMeta=practiceMode?freshHero():loadMeta(cls);
  runStartShards=gcMeta.shards;
  runStartXP=gcMeta.lifetimeXP;
  metaAtk  =(gcMeta.upg.atk  ||0);
  metaXp   =(gcMeta.upg.xp   ||0);
  metaGold =(gcMeta.upg.gold ||0);
  metaMana =(gcMeta.upg.mana ||0);
  metaLvlHp=(gcMeta.upg.lvlhp||0);
  const metaHpBonus=(gcMeta.upg.hp||0)*5;
  player={hp:classData.hp+metaHpBonus,maxHp:classData.hp+metaHpBonus,mp:0,maxMp:classData.mp,
          xp:0,xpNext:20,level:1,gold:0};

  const newest=practiceMode?LAST_WORLD:newestWorld();
  world=Math.min(newest,chosenWorld??newestWorld());
  runShardPay=shardPay(gcMeta,world);
  shardChange=0;
  generateMap();
  document.getElementById('screen-title').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  addLog('Your run begins — choose your path!','sys');
  showMapScreen();
}

