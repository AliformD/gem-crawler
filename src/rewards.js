'use strict';
// ═══════════════════════════════════════════════════════
//  VICTORY / DEFEAT
// ═══════════════════════════════════════════════════════
const TROPHY_SHARDS=4;
const BOSS_PRIZE={first:60,repeat:10};   // shards, multiplied by the world number

function enemyDefeated(){
  resolving=false;
  combo=0;   // cards on the next screens show their plain numbers
  killCount++;playSound('defeat');
  const node=mapData?.nodes.find(n=>n.id===currentNodeId);
  if(node){
    node.completed=true;
    completedNodes.add(node.id);
  }
  addLog(`🏆 ${enemy.name} defeated!`,'xp');
  // Warlord fights are short, so trophies make up for the shards missed on the board.
  if(classKey==='warlord')earnShards(TROPHY_SHARDS);
  const elite=node?.type==='elite'||node?.type==='boss';
  const xp=enemy.xp+(relics.some(r=>r.id==='scholar')?12:0);
  player.xp+=xp;
  recordClassXP(xp);
  player.gold+=enemy.gold+(elite&&relics.some(r=>r.id==='bounty')?15:0);
  if(enemy.stolen){
    player.gold+=enemy.stolen*2;
    addLog(`🪙 You win back ${enemy.stolen*2} gold.`,'gold');
  }
  poisonStacks=0;
  if(relics.some(r=>r.id==='siphon'))player.hp=Math.min(player.maxHp,player.hp+10);
  if(skillsTaken.has('w_execute'))player.hp=Math.min(player.maxHp,player.hp+15);
  score+=enemy.maxHp*20;
  if(node?.type==='boss'){
    winWorld();
    return;
  }
  checkLevelUp();
  updateUI();
  if(pendingSkillTiers.length)showNextSkillTier();
  else showRewardScreen();
}

// A run covers one world. The prize is large the first time and small after that.
function winWorld(){
  const firstWin=world>gcMeta.bestWorld;
  const prize=earnShards(firstWin?BOSS_PRIZE.first*world:BOSS_PRIZE.repeat*world);
  recordBossWin(world);
  unlockHero('templar');
  const opened=firstWin&&world<LAST_WORLD?` World ${world+1} is now open!`:'';
  finishRun(true,`World ${world} cleared`,`Boss prize: ${prize} shards.${opened}`);
}

function cardReward(card,tag){
  return {card,tag,grant:()=>{deck.push(card);}};
}

// A normal win gives one small thing. Strong enemies offer cards instead.
function spoils(elite=false){
  if(elite)return randomCards(3,[1,2,2,3]).map(card=>cardReward(card,'Add to deck'));
  const gold=3+Math.floor(Math.random()*4);
  const xp=5+Math.floor(Math.random()*5);
  const hp=Math.min(player.maxHp-player.hp,10);
  const mp=Math.min(player.maxMp-player.mp,8);
  const options=[
    {icon:'🪙',tone:'gold',name:`${gold} gold`,desc:'Spend it in a shop.',gain:{gold},grant:()=>{player.gold+=gold;}},
    {icon:'📖',tone:'xp',name:`${xp} XP`,desc:`${Math.ceil(player.xpNext-player.xp)} XP to level ${player.level+1}.`,gain:{xp},
      grant:()=>{player.xp+=xp;recordClassXP(xp);checkLevelUp();}}
  ];
  if(hp>0)options.push({icon:'❤️',tone:'health',name:`${hp} health`,desc:'Heal your wounds.',gain:{hp},grant:()=>{player.hp+=hp;}});
  if(mp>0)options.push({icon:'💧',tone:'mana',name:`${mp} mana`,desc:'Start the next fight ready.',gain:{mp},grant:()=>{player.mp+=mp;}});
  const picks=shuffle(options).slice(0,3);
  if(Math.random()<.3)picks[picks.length-1]=cardReward(randomCards(1,[1,1,2])[0],'Add to deck');
  if(Math.random()<.02){
    const relic=shuffle(RELIC_POOL.filter(r=>!relics.some(owned=>owned.id===r.id)))[0];
    if(relic)picks.push({...relic,tag:'Rare trade',grant:()=>equipRelic(relic)});
  }
  return picks;
}

function showRewardScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  const elite=node.type==='elite';
  const grid=openScreen({mode:'reward',title:`${enemy.name} defeated`,foe:enemy,button:'Skip',
    text:`You found ${enemy.gold} gold. ${elite?'Choose a card for your deck.':'Choose one reward.'}`});
  for(const item of spoils(elite)){
    const card=offerCard(item);
    if(!card.disabled)card.onclick=()=>{
      if(overlayMode!=='reward'||node.rewardClaimed||player.gold<(item.cost||0))return;
      node.rewardClaimed=true;
      player.gold-=item.cost||0;
      item.grant();
      playSound('gold');
      updateUI();
      if(pendingSkillTiers.length)showNextSkillTier();
      else onSkillsComplete();
    };
    grid.appendChild(card);
  }
}

// A level can come from either the kill or the XP card. Only the former still
// has a reward pending when talent selection ends.
function onSkillsComplete(){
  const node=mapData?.nodes.find(n=>n.id===currentNodeId);
  if(!node?.rewardClaimed&&node?.foe){
    showRewardScreen();
    return;
  }
  overlayMode='';
  showMapScreen();
}

function useConsumable(c){
  if(c.kind==='instant'){
    if(c.id==='hpot')player.hp=Math.min(player.maxHp,player.hp+40);
  }else{
    pendingConsumables[c.flag]=true;
    addLog(`${c.icon} ${c.name} active next fight!`,'sys');
  }
}

function equipRelic(relic){
  relics.push(relic);
  const label=document.createElement('div');
  label.className='relic';
  label.tabIndex=0;
  label.dataset.tip=relic.desc;
  label.textContent=`${relic.icon} ${relic.name}`;
  document.getElementById('relic-list').appendChild(label);
}

function playerDied(){finishRun(false);}

function finishRun(won,title='You Fell...',news=''){
  clearTimeout(stuckTimer);
  transitioning=true;
  resolving=false;
  const row=floor;
  const shards=gcMeta.shards-runStartShards;
  const xp=Math.floor(gcMeta.lifetimeXP-runStartXP);
  forgetRun();
  openScreen({mode:won?'victory':'death',scene:won?'victory':'death',title,hero:false,
    foe:enemy,button:won?'New Run':'Try Again',
    text:news||(row>=8?`So close. You reached row ${row} of 15.`:`You reached row ${row} of 15.`)});
  const facts=[['🗺️',`World ${world}, row ${row}`,'Reached'],['⭐',player.level,'Level'],['⚔️',killCount,'Wins'],
    ['💎',`+${shards}`,runShardPay<1?`Shards (${runShardPay*100}% pay)`:'Shards'],['📖',`+${xp}`,'Career XP'],['🏅',score.toLocaleString(),'Score']];
  const found=heroesFound.map(key=>`<div class="found-hero">${HERO_FACES[key]} <strong>${CLASSES[key].name}</strong> is now playable!</div>`).join('');
  document.getElementById('ov-extra').innerHTML=`<div class="run-facts">${facts.map(([icon,value,name])=>
    `<div><span aria-hidden="true">${icon}</span><strong>${value}</strong><small>${name}</small></div>`).join('')}</div>${found}`;
}

function overlayAction(){
  const mode=overlayMode;
  document.getElementById('overlay').style.display='none';
  if(mode==='death'||mode==='victory'){
    document.getElementById('screen-game').classList.remove('active');
    returnToTitle();
  }else if(mode==='reward'){
    mapData.nodes.find(n=>n.id===currentNodeId).rewardClaimed=true;
    onSkillsComplete();
  }else if(mode==='deck'){
    overlayMode='';
    afterDeck(null);
  }else if(mode==='shop'||mode==='stop'){
    if(pendingSkillTiers.length)showNextSkillTier();
    else showMapScreen();
  }
}

function activateConsumables(){
  consumableBonuses=pendingConsumables;
  pendingConsumables={};
  if(consumableBonuses.fullMana){player.mp=player.maxMp;addLog('💧 Mana filled!','mana');}
  if(consumableBonuses.wardShield){
    pShield=Math.min(maxShield,pShield+20);
    addLog('🛡️ Ward Stone: +20 shield','sys');
  }
}
