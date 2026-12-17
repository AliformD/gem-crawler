'use strict';
// ═══════════════════════════════════════════════════════
//  VICTORY / DEFEAT
// ═══════════════════════════════════════════════════════
function enemyDefeated(){
  resolving=false;
  killCount++;playSound('defeat');
  const node=mapData?.nodes.find(n=>n.id===currentNodeId);
  if(node){
    node.completed=true;
    completedNodes.add(node.id);
  }
  addLog(`🏆 ${enemy.name} defeated!`,'xp');
  const elite=node?.type==='elite'||node?.type==='boss';
  const xp=enemy.xp+(relics.some(r=>r.id==='scholar')?12:0);
  player.xp+=xp;
  recordClassXP(xp);
  player.gold+=enemy.gold+(elite&&relics.some(r=>r.id==='bounty')?15:0);
  poisonStacks=0;
  if(relics.some(r=>r.id==='siphon'))player.hp=Math.min(player.maxHp,player.hp+10);
  if(skillsTaken.has('w_execute'))player.hp=Math.min(player.maxHp,player.hp+15);
  if(node?.type==='boss')node.unlockedHero=recordBossWin(world);
  score+=enemy.maxHp*20;
  checkLevelUp();
  updateUI();
  if(pendingSkillTiers.length)showNextSkillTier();
  else showRewardScreen();
}

function offerCard(item){
  const card=document.createElement('button');
  card.className='reward-card';
  card.disabled=player.gold<(item.cost||0);
  const price=item.cost?` · ${item.cost} gold`:'';
  card.innerHTML=`<div class="ri">${item.icon}</div><div class="rn">${item.name}</div>
    <div class="rd">${item.desc}</div><div class="offer-tag">${item.tag}${price}</div>`;
  return card;
}

function spoils(boss){
  const gold=boss?30:5+Math.floor(Math.random()*5);
  const xp=boss?36:8+Math.floor(Math.random()*7);
  const hp=Math.min(player.maxHp-player.hp,boss?55:15);
  const mp=Math.min(player.maxMp-player.mp,boss?30:10);
  const options=[
    {icon:'🪙',name:`+${gold} gold`,desc:'Save for the next shop.',grant:()=>{player.gold+=gold;}},
    {icon:'📖',name:`+${xp} XP`,desc:`${player.xpNext-player.xp} XP to level ${player.level+1}.`,
      grant:()=>{player.xp+=xp;recordClassXP(xp);checkLevelUp();}}
  ];
  if(hp>0)options.push({icon:'❤️',name:`+${hp} health`,desc:`${player.hp} / ${player.maxHp} HP`,grant:()=>{player.hp+=hp;}});
  if(mp>0)options.push({icon:'💧',name:`+${mp} mana`,desc:`${player.mp} / ${player.maxMp} MP`,grant:()=>{player.mp+=mp;}});
  const picks=shuffle(options).slice(0,3).map(item=>({...item,tag:'Free'}));
  if(Math.random()<.02){
    const relic=shuffle(RELIC_POOL.filter(r=>!relics.some(owned=>owned.id===r.id)))[0];
    if(relic)picks.push({...relic,tag:'Rare trade',grant:()=>equipRelic(relic)});
  }
  return picks;
}

function showRewardScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  const boss=node.type==='boss';
  document.getElementById('ov-title').textContent=boss?`World ${world} cleared`:`${enemy.name} defeated`;
  document.getElementById('ov-title').style.color='var(--yellow)';
  const destination=boss?`Next · ${regionForWorld(world+1).name}`:`${player.gold} gold`;
  const unlocked=node.unlockedHero?`${node.unlockedHero} unlocked! · `:'';
  document.getElementById('ov-sub').textContent=`${unlocked}Choose one reward · ${destination}`;
  document.getElementById('ov-btn').textContent='Skip reward';
  document.getElementById('ov-btn').style.display='inline-block';
  document.getElementById('ov-skill').style.display='none';
  overlayMode='reward';
  const grid=document.getElementById('ov-grid');
  grid.innerHTML='';
  for(const item of spoils(boss)){
    const card=offerCard(item);
    if(!card.disabled)card.onclick=()=>{
      if(overlayMode!=='reward'||node.rewardClaimed||player.gold<(item.cost||0))return;
      node.rewardClaimed=true;
      player.gold-=item.cost||0;
      item.grant();
      addLog(item.name,'xp');
      updateUI();
      if(pendingSkillTiers.length)showNextSkillTier();
      else onSkillsComplete();
    };
    grid.appendChild(card);
  }
  document.getElementById('overlay').style.display='flex';
}

// A level can come from either the kill or the XP card. Only the former still
// has a reward pending when talent selection ends.
function onSkillsComplete(){
  const node=mapData?.nodes.find(n=>n.id===currentNodeId);
  if(!node?.rewardClaimed){
    showRewardScreen();
    return;
  }
  if(node.type==='boss'){
    world++;
    currentNodeId=null;
    currentMapDepth=0;
    completedNodes.clear();
    generateMap(true);
    addLog(`World ${world} · ${regionForWorld(world).name}`,'sys');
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

function finishRun(won,reason='You Fell...'){
  clearTimeout(stuckTimer);
  transitioning=true;
  resolving=false;
  document.getElementById('ov-title').textContent=won?'Dragon Defeated!':reason;
  document.getElementById('ov-title').style.color=won?'var(--yellow)':'var(--red)';
  const progress=practiceMode?'Practice · no progress saved':
    `${classData.name} · +${gcMeta.shards-runStartShards} shards · +${Math.floor(gcMeta.lifetimeXP-runStartXP)} career XP`;
  document.getElementById('ov-sub').textContent=
    `World ${world} · Floor ${floor} · Level ${player.level} · Score ${score.toLocaleString()} · ${player.gold}g\n${progress}`;
  document.getElementById('ov-grid').innerHTML='';document.getElementById('ov-skill').style.display='none';
  document.getElementById('ov-btn').textContent=won?'New Run':'Try Again';document.getElementById('ov-btn').style.display='inline-block';
  overlayMode=won?'victory':'death';document.getElementById('overlay').style.display='flex';
}

function overlayAction(){
  document.getElementById('overlay').style.display='none';
  if(overlayMode==='death'||overlayMode==='victory'){
    document.getElementById('screen-game').classList.remove('active');
    returnToTitle();
  } else if(overlayMode==='reward'){
    mapData.nodes.find(n=>n.id===currentNodeId).rewardClaimed=true;
    onSkillsComplete();
  } else if(overlayMode==='shop'){ showMapScreen();
  } else if(overlayMode==='skill'){
    // Skipped skill tier — just advance
    document.getElementById('ov-skill').style.display='none';
    if(pendingSkillTiers.length)showNextSkillTier();
    else onSkillsComplete();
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
