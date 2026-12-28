'use strict';
// ═══════════════════════════════════════════════════════
//  VICTORY / DEFEAT
// ═══════════════════════════════════════════════════════
const TROPHY_SHARDS=4;
const BOSS_PRIZE={first:60,repeat:10};   // shards, multiplied by the world number

function enemyDefeated(){
  if(inTutorial){lessonWon();return;}
  resolving=false;
  openDice(`prize ${currentNodeId}`);
  combo=0;   // cards on the next screens show their plain numbers
  killCount++;playSound('defeat');
  count('wins');
  if(player.hp<=10)count('closeWins');
  if(!(runStats.hurt>hurtBefore))count('cleanWins');
  const node=mapData?.nodes.find(n=>n.id===currentNodeId);
  if(node){
    node.completed=true;
    completedNodes.add(node.id);
  }
  addLog(`🏆 ${enemy.name} defeated!`,'xp');
  // Warlord fights are short, so trophies make up for the shards missed on the board.
  if(classKey==='warlord')earnShards(TROPHY_SHARDS);
  const elite=node?.type==='elite'||node?.type==='boss';
  if(node?.type==='elite')count('strongWins');
  if(node?.type==='boss')count('bossWins');
  const xp=enemy.xp+(relics.some(r=>r.id==='scholar')?12:0);
  player.xp+=xp;
  recordClassXP(xp);
  player.gold+=enemy.gold+(elite&&relics.some(r=>r.id==='bounty')?15:0);
  if(enemy.stolen){
    player.gold+=enemy.stolen*2;
    addLog(`🪙 You win back ${enemy.stolen*2} gold.`,'gold');
  }
  if(node&&!enemy.isBoss)node.loot=collectLoot(rollLoot(enemy,elite));
  poisonStacks=0;
  if(relics.some(r=>r.id==='siphon'))player.hp=Math.min(player.maxHp,player.hp+10);
  afterWinPerks();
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
  const firstWin=!daily&&world>gcMeta.bestWorld;
  // The first prize can only be won once, so a repeated code still pays it in full.
  const prize=firstWin?earnShards(BOSS_PRIZE.first*world,1):earnShards(BOSS_PRIZE.repeat*world);
  recordBossWin(world);
  unlockHero('templar');
  const opened=firstWin&&world<LAST_WORLD?` World ${world+1} is now open!`:'';
  finishRun(true,`World ${world} cleared`,`Boss prize: ${prize} shards.${opened}`,dropBossCard(bossForWorld(world).id));
}

function cardReward(card,tag){
  return {card,tag,grant:()=>{deck.push(card);}};
}

function collectLoot({item,card}){
  const found=item?takeItem(item):'';
  if(found)addLog(`🎒 ${enemy.name} dropped ${found}.`,'gold');
  if(card)addLog(`🃏 ${enemy.name} dropped a rare card: ${CARDS[card].name}!`,'shape');
  return {found,card};
}

// A normal win gives one small thing. Strong enemies offer cards instead.
function spoils(elite=false){
  if(elite)return randomCards(3,[1,2,2,3]).map(card=>cardReward(card,'Add to deck'));
  const gold=3+Math.floor(chance()*4);
  const xp=5+Math.floor(chance()*5);
  const hp=Math.min(player.maxHp-player.hp,10);
  const mp=Math.min(player.maxMp-player.mp,8);
  const options=[
    {art:'gold',icon:'🪙',tone:'gold',name:`${gold} gold`,desc:'Spend it in a shop.',gain:{gold},grant:()=>{player.gold+=gold;}},
    {art:'xp',icon:'📖',tone:'xp',name:`${xp} XP`,desc:`${Math.ceil(player.xpNext-player.xp)} XP to level ${player.level+1}.`,gain:{xp},
      grant:()=>{player.xp+=xp;recordClassXP(xp);checkLevelUp();}}
  ];
  if(hp>0)options.push({art:'health',icon:'❤️',tone:'health',name:`${hp} health`,desc:'Heal your wounds.',gain:{hp},grant:()=>{player.hp+=hp;}});
  if(mp>0)options.push({art:'mana',icon:'💧',tone:'mana',name:`${mp} mana`,desc:'Start the next fight ready.',gain:{mp},grant:()=>{player.mp+=mp;}});
  const picks=shuffle(options).slice(0,3);
  if(chance()<.3)picks[picks.length-1]=cardReward(randomCards(1,[1,1,2])[0],'Add to deck');
  if(chance()<.02){
    const relic=shuffle(RELIC_POOL.filter(r=>!relics.some(owned=>owned.id===r.id)))[0];
    if(relic)picks.push({...relic,tone:'relic',look:'relic',tag:'Rare trade',grant:()=>equipRelic(relic)});
  }
  return picks;
}

function showRewardScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  const elite=node.type==='elite';
  const grid=openScreen({mode:'reward',title:`${enemy.name} defeated`,foe:enemy,button:'Skip',
    text:`You found ${enemy.gold} gold${node.loot?.found?` and ${node.loot.found}`:''}. ${elite?'Choose a card for your deck.':'Choose one reward.'}`});
  const offers=spoils(elite);
  if(node.loot?.card)offers.unshift({...cardReward(newCard(node.loot.card),`Only from ${enemy.name}`),rare:true});
  for(const item of offers){
    const card=offerCard(item);
    if(!card.disabled)card.onclick=()=>{
      if(overlayMode!=='reward'||node.rewardClaimed||player.gold<(item.cost||0))return;
      node.rewardClaimed=true;
      player.gold-=item.cost||0;
      item.grant();
      if(item.rare){
        count('rareCards');
        if(learnPlan(node.loot.card))addLog(`📜 You got the blueprint of ${CARDS[node.loot.card].name}.`,'xp');
      }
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
  pendingConsumables[c.flag]=true;
  addLog(`${c.icon} ${c.name} active next fight!`,'sys');
}

function equipRelic(relic){
  relics.push(relic);
  showRelics();
}
function showRelics(){
  document.getElementById('relic-list').innerHTML=relics.map(relic=>kitTile(relic,'relic')).join('');
}

function playerDied(){finishRun(false);}

function finishRun(won,title='You Fell...',news='',drop=null){
  clearTimeout(stuckTimer);
  transitioning=true;
  resolving=false;
  const row=floor;
  best('bestRow',(world-1)*15+row);
  const stats=runStats;
  const shards=gcMeta.shards-runStartShards;
  const xp=Math.floor(gcMeta.lifetimeXP-runStartXP);
  recordDaily({daily,score,row,won});
  bankRun();
  forgetRun();
  checkAchievements();
  dropToasts();
  openScreen({mode:won?'victory':'death',scene:won?'victory':'death',title,hero:false,
    foe:enemy,button:'Main Menu',
    text:news||`${row>=8?'So close. ':''}You reached row ${row} of 15 in World ${world}.`});
  document.getElementById('ov-extra').innerHTML=runSummary({shards,xp,stats,heroes:heroesFound,medals:runAchievements,drop});
  addRunAgain();
  const more=document.getElementById('more-medals');
  if(more)more.onclick=()=>{
    const list=document.getElementById('run-medals');
    const firstHidden=list.children[MEDALS_SHOWN];
    list.classList.add('all');
    more.remove();
    firstHidden.focus();
  };
}

// A run can end with no unlocks or with dozens, so the medal list starts short.
const MEDALS_SHOWN=6;
function runSummary({shards,xp,stats,heroes,medals,drop}){
  const gains=[['shards',shards,runShardPay<1?`Shards (${Math.round(runShardPay*1000)/10}% pay)`:'Shards'],['xp',xp,'Career XP']];
  const facts=[['level',player.level,'Level'],['wins',killCount,'Wins'],['score',score.toLocaleString(),'Score'],
    ['fireball',number(stats.damage||0),'Damage'],['cascade',number(stats.bestCombo||0),'Best combo'],
    ['heavy_strike',number(stats.bestTurn||0),'Best turn'],['jewel',number(stats.gems||0),'Gems cleared']];
  const hidden=medals.length-MEDALS_SHOWN;
  const heroPart=heroes.length?`<section><h3>${heroes.length>1?'New heroes':'New hero'}</h3>
    <div class="run-heroes">${heroes.map(key=>`<div data-c="${CLASSES[key].color}"><span class="hero-face">${art(key)}</span><strong>${CLASSES[key].name}</strong></div>`).join('')}</div></section>`:'';
  const dropPart=drop?`<section class="run-drop"><h3>${foeById(CARDS[drop.id].boss).name} dropped a new card</h3>
    <span class="deck-card" data-kind="${CARDS[drop.id].kind}" data-frame="${cardFrame(CARDS[drop.id])}">${cardFace(drop)}</span>
    <p>You can now find it in shops, rewards and packs, and make it in the Card Workshop.</p></section>`:'';
  const medalPart=medals.length?`<section><h3>${medals.length>1?`${medals.length} achievements`:'Achievement'}</h3>
    <div class="run-medals" id="run-medals" data-count="${medals.length}">${medals.map(item=>
      `<div tabindex="-1"><span>${itemArt(item)}</span><p><strong>${item.name}</strong>${item.desc} ${prizeNote([item])}</p></div>`).join('')}</div>
    ${hidden>0?`<button class="more-medals" id="more-medals">Show ${hidden} more</button>`:''}</section>`:'';
  return `<div class="run-summary">
    <div class="run-gains">${gains.map(([icon,value,name])=>`<div class="${icon}"><span>${art(icon)}</span><strong>+${number(value)}</strong><small>${name}</small></div>`).join('')}</div>
    ${dropPart}${heroPart}${medalPart}
    <dl class="run-facts">${facts.map(([icon,value,name])=>`<div><dt><span>${art(icon)}</span>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
  </div>`;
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
