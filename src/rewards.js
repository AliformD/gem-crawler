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
  player.xp+=enemy.xp;player.gold+=enemy.gold;poisonStacks=0;
  if(relics.some(r=>r.id==='siphon'))player.hp=Math.min(player.maxHp,player.hp+10);
  if(skillsTaken.has('w_execute'))player.hp=Math.min(player.maxHp,player.hp+15);
  score+=enemy.maxHp*20;checkLevelUp();updateUI();
  if(node?.type==='boss'){finishRun(true);return;}
  // Show skill tiers first, then rewards
  if(pendingSkillTiers.length){showNextSkillTier();return;}
  showRewardScreen();
}

function showRewardScreen(){
  const owned=relics.map(r=>r.id);
  const relicPool=RELIC_POOL.filter(r=>!owned.includes(r.id));
  // Later floors offer 1 relic + 2 consumables; early floors 2 relics + 1 consumable
  const relicCount=floor>=4?1:2;
  const consCount=floor>=4?2:1;
  const relicPicks=shuffle(relicPool).slice(0,relicCount);
  const consPicks=shuffle([...CONSUMABLE_POOL]).slice(0,consCount);

  document.getElementById('ov-title').textContent='Enemy Defeated!';
  document.getElementById('ov-title').style.color='var(--yellow)';
  document.getElementById('ov-sub').textContent=`Choose a reward — or skip and keep your ${player.gold} gold.`;
  document.getElementById('ov-btn').textContent='Skip (keep gold)';
  document.getElementById('ov-btn').style.display='inline-block';
  document.getElementById('ov-skill').style.display='none';
  overlayMode='reward';
  const g=document.getElementById('ov-grid');g.innerHTML='';
  const disc=skillsTaken.has('m_buy_cheap')?4:0;

  // Build a unified pool: relics + consumables + unowned board powers (with a gold cost).
  // Shuffle everything together and pick 3 — BPs compete naturally and won't always appear.
  const _bpPool=shuffle(['extend','recolor','smash','inject'].filter(id=>!bpUnlocked.has(id)))
    .map(id=>({_kind:'bp',id,cost:Math.max(1,16-disc),...BP_DATA[id]}));
  const pool=shuffle([
    ...relicPicks.map(r=>({...r,_kind:'relic',cost:Math.max(1,r.cost-disc)})),
    ...consPicks.map(c=>({...c,_kind:'cons',cost:Math.max(1,c.cost-Math.floor(disc/2))})),
    ..._bpPool,
  ]).slice(0,3);

  for(const item of pool){
    const canAfford=player.gold>=item.cost;
    const card=document.createElement('div');card.className='reward-card';
    if(item._kind==='bp')card.style.borderColor='rgba(74,158,255,.35)';
    else if(item._kind==='cons')card.style.borderColor=canAfford?'rgba(78,203,113,.3)':'';
    card.style.opacity=canAfford?'1':'0.45';card.style.cursor=canAfford?'pointer':'not-allowed';
    const tagColor=item._kind==='relic'?'#f5c842':item._kind==='cons'?'#4ecb71':'var(--blue)';
    const tagLabel=item._kind==='relic'?'Permanent relic':item._kind==='cons'?'One-time use':'Board Power Unlock';
    card.innerHTML=`<div class="ri">${item.icon}</div><div class="rn">${item.name}</div><div class="rd">${item.desc}</div>
      <div style="margin-top:5px;font-size:.6rem;color:${tagColor};font-style:italic">${tagLabel}</div>
      <div style="margin-top:4px;font-size:.7rem;color:${canAfford?tagColor:'#664422'};font-weight:600">${canAfford?'💰 '+item.cost+' gold':'Need '+item.cost+' gold'}</div>`;
    if(canAfford){
      if(item._kind==='relic')card.onclick=()=>pickRelic(item,item.cost);
      else if(item._kind==='cons')card.onclick=()=>pickConsumable(item,item.cost);
      else card.onclick=()=>{player.gold-=item.cost;bpUnlocked.add(item.id);buildBPList();addLog(`🔓 Unlocked: ${item.name} (-${item.cost}g)!`,'sys');document.getElementById('overlay').style.display='none';updateUI();showMapScreen();};
    }
    g.appendChild(card);
  }

  document.getElementById('overlay').style.display='flex';
}

function pickConsumable(c,cost){
  player.gold-=cost;
  addLog(`${c.icon} Used: ${c.name} (-${cost}g)`,'xp');
  if(c.kind==='instant'){
    if(c.id==='hpot'){player.hp=Math.min(player.maxHp,player.hp+40);addLog('🧪 +40 HP','heal');floatTxt('+40 HP','#4ecb71');}
  } else {
    pendingConsumables[c.flag]=true;
    addLog(`${c.icon} ${c.name} active next fight!`,'sys');
  }
  document.getElementById('overlay').style.display='none';
  updateUI();showMapScreen();
}

function pickRelic(r,cost){
  player.gold-=cost;relics.push(r);
  const el=document.getElementById('relic-list');
  const d=document.createElement('div');d.className='relic';d.dataset.tip=r.desc;d.textContent=`${r.icon} ${r.name}`;
  el.appendChild(d);addLog(`✨ Relic: ${r.name} (-${cost}g)`,'xp');
  document.getElementById('overlay').style.display='none';
  showMapScreen();
}

function playerDied(){finishRun(false);}

function finishRun(won,reason='You Fell...'){
  clearTimeout(comboTimer);
  clearTimeout(stuckTimer);
  transitioning=true;
  resolving=false;
  document.getElementById('ov-title').textContent=won?'Dragon Defeated!':reason;
  document.getElementById('ov-title').style.color=won?'var(--yellow)':'var(--red)';
  document.getElementById('ov-sub').textContent=`Floor ${floor} · Level ${player.level} · Score ${score.toLocaleString()} · ${player.gold}g`;
  document.getElementById('ov-grid').innerHTML='';document.getElementById('ov-skill').style.display='none';
  document.getElementById('ov-btn').textContent=won?'New Run':'Try Again';document.getElementById('ov-btn').style.display='inline-block';
  overlayMode=won?'victory':'death';document.getElementById('overlay').style.display='flex';
}

function overlayAction(){
  document.getElementById('overlay').style.display='none';
  if(overlayMode==='death'||overlayMode==='victory'){
    document.getElementById('screen-game').classList.remove('active');
    document.getElementById('screen-title').classList.add('active');
  } else if(overlayMode==='reward'){
    addLog('Skipped reward.','sys');showMapScreen();
  } else if(overlayMode==='shop'){ showMapScreen();
  } else if(overlayMode==='skill'){
    // Skipped skill tier — just advance
    document.getElementById('ov-skill').style.display='none';
    if(pendingSkillTiers.length)setTimeout(showNextSkillTier,200);
    else showRewardScreen();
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

function nextFloor(){
  floor++;resolving=false;transitioning=false;movesLeft=3;combo=0;selected=null;
  poisonStacks=0;deletePurgeAvail=1;bpCharges={extend:0,recolor:0,smash:0,inject:0,rage:0};
  baState={mode:null,extSrc:null};goldArmorAvail=skillsTaken.has('m_goldarmor');
  colossusNoHitTurns=0;sentinelNoHitTurns=0;
  activateConsumables();
  // HP/mana persist — intentional
  spawnEnemy();buildBoard();renderAll();buildSpellList();buildBPList();
  addLog(`⬇️ Floor ${floor} — HP:${player.hp}/${player.maxHp} MP:${player.mp}/${player.maxMp}`,'sys');
  setTurn('your');
}

