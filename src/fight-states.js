'use strict';
// ═══════════════════════════════════════════════════════
//  ACTIVE EFFECTS
// ═══════════════════════════════════════════════════════
// Everything that lasts is shown in one of two places: #hero-states under the
// hero's bars and #foe-states under the enemy's. heroStates() and foeStates()
// only look at the fight. They return a list of:
//   id     unique in its list
//   art    an icon, see painted() in art.js
//   name   a word or two
//   left   how long it lasts, or what it still needs
//   badge  a very short number for the small version
//   tip    what it does, for hovering or holding
//   tone   'good' or 'bad' for the player, 'calm' while it is not working yet
//   heat   how close it is, 0 to 3, for an effect that burns
//   loud   always shows its words, even when there are many effects
const turnsText=turns=>turns===1?'1 turn':`${turns} turns`;

// What every hero can always do, or is saving up for.
// `resting` is for the map, where there is no enemy.
function heroHabit(resting=false){
  if(classKey==='warlord'){
    const need=skillsTaken.has('w_frenzy2')?3:4,missing=need-frenzyCount%need;
    const ready=frenzyReady||missing===1;
    const hits='×'+frenzyPower(),many=frenzyStored+1;
    return {id:'frenzy',art:'frenzy',name:'Frenzy',heat:ready?3:Math.round(3*(need-missing)/(need-1)),badge:ready?hits:missing,tone:ready?'good':'calm',loud:ready,
      left:ready?`Next ${many>1?many+' red matches':'red match'}: ${hits}`:`${missing} more red matches`,
      tip:`${ready?many>1?`Your next ${many} red matches each deal`:'Your next red match deals':`Every ${need===3?'3rd':'4th'} red match deals`} ${frenzyPower()} times damage.`};
  }
  if(classKey==='arcanist')return {id:'triple',art:'triple',name:'Triple Cast',badge:tripleTurns?`×${castTimes()}`:castWait()-manaFullTurns,
    tone:tripleTurns?'good':'calm',loud:tripleTurns>0,
    left:tripleTurns?`Cards ×${castTimes()}: ${turnsText(tripleTurns)}`:`Full mana: ${turnsText(castWait()-manaFullTurns)} more`,
    tip:`Hold full mana for ${turnsText(castWait())}. For the next ${castTurns()} turns every card plays ${castTimes()} times for the price of one. Cards you aim at the board play once.`};
  if(classKey==='wildcard'){
    const range=getSwapRange(),need=reachCombo();
    return {id:'reach',art:'reach',name:'Long Reach',badge:range>1?range:`×${need}`,tone:range>1?'good':'calm',loud:range>1,
      left:range>1?`Swap ${range} squares away`:`At combo ${need}`,tip:`At combo ${need} or higher you can swap gems from further away. Each wild gem in a group of 4 or more adds ${WILD_COMBO} combo.`};
  }
  if(classKey==='merchant')return {id:'purse',art:'gold',name:'Deep Pockets',badge:comboFee(),tone:resting||comboBlocked()?'calm':'good',left:`${comboFee()} gold: +1 combo`,
    tip:`Buy up to ${COMBO_LIMIT} combo each turn. Each point costs ${FEE_GROWS} more gold until the fight ends. Each yellow gem deals ${MERCHANT_HIT} damage, more with a combo.`};
  if(classKey==='sentinel'){
    const hit=skillsTaken.has('s_briar')?6:3;
    return {id:'briar',art:'shield',name:'Living Shield',badge:hit,tone:'calm',left:`Green gems: ${hit} damage`,
      tip:`Each green gem deals ${hit} damage. Healing past full health becomes shield. A stone you break deals ${STONE_HIT} damage and heals ${STONE_HEAL} for each row it is down: ${STONE_HIT*ROWS} and ${STONE_HEAL*ROWS} on the last row.`};
  }
  const hit=blueHit();
  return {id:'smite',art:'mana',name:'Holy Light',badge:hit,tone:'calm',left:`Blue gems: ${hit} damage`,tip:`Each blue gem deals ${hit} damage.`};
}

// These cards work on the enemy, so they stand beside the enemy.
const ON_FOE=['venom','marked','hex','radiance'];
function cardState(id){
  const {value,turns,ready}=lasting[id],info=CARDS[id];
  const [until,does]=info.waiting?.(value)||[];
  const left=until||(turns?turnsText(turns):id==='bomb_walk'&&!ready?'next turn':'until used');
  return {id,art:info.art||id,icon:info.icon,name:info.name,badge:turns||'',left,tone:'good',tip:does||info.text(value)};
}

function heroStates(){
  const list=[heroHabit()];
  if(playerPoison>0)list.push({id:'poison',art:'poison',name:'Poisoned',badge:playerPoison,left:`-${playerPoison} health a turn`,tone:'bad',loud:true,
    tip:`You lose ${playerPoison} health after every enemy turn.`});
  if(vengeful&&homeHas('ch_avenge'))list.push({id:'avenge',art:'ch_avenge',name:'Avenger',badge:'+50%',left:'next blue match',tone:'good',loud:true,tip:'Your next blue group deals 50% more damage.'});
  if(classKey==='arcanist'&&mixTalent()){
    const talent=SKILL_TREES.arcanist.flat().find(({id})=>id===mixTalent()),done=mixed.has('done');
    list.push({id:'mix',art:talent.id,icon:talent.icon,name:talent.name,badge:done?'✓':mixed.size?'1/2':'',tone:done?'calm':'good',
      left:done?'next turn':mixed.has('R')?'clear blue':mixed.has('B')?'clear red':'clear red and blue',tip:talent.desc});
  }
  if(manaDrainTurns>0)list.push({id:'drained',art:'drained',name:'No Mana',badge:manaDrainTurns,left:turnsText(manaDrainTurns),tone:'bad',loud:true,
    tip:'Blue gems give you no mana.'});
  for(const item of activeElixirs())
    list.push({id:item.id,item:item.id,art:item.art||item.id,icon:item.icon,name:item.name,badge:item.color==='N'?'3':'×2',left:'next match',tone:'good',tip:item.desc()});
  if(spellChainBonus)list.push({id:'chain',art:'triple',name:'Grimoire',badge:'+3',left:'next match',tone:'good',tip:'Your next match gives 3 extra mana.'});
  if(consumableBonuses.goldBoost)list.push({id:'greed',art:'gold',name:'Greed',badge:'+50%',left:'this fight',tone:'good',tip:'Gems give 50% more gold.'});
  if(consumableBonuses.xpBoost)list.push({id:'tome',art:'xp',name:'Knowledge',badge:'+50%',left:'this fight',tone:'good',tip:'Gems give 50% more XP.'});
  if(bashCharge)list.push({id:'charge',art:'shield_bash',name:'Charged Bash',badge:'+'+bashCharge,left:'next Shield Bash',tone:'good',
    tip:`Your next Shield Bash hits with ${bashCharge} more, and more with a combo.`});
  for(const id in lasting)if(!ON_FOE.includes(id))list.push(cardState(id));
  return list.filter(Boolean);
}

// The enemy's own line from status() is only words. This picks its drawing: the
// first row with a word that is in the line.
const STATUS_ART=[
  ['faded',/fade/i],
  ['frozen',/avalanche|frost/i],
  ['charging',/charg|taking aim|raised|reared|gone off|goes off/i],
  ['rising',/tide/i],
  ['burning',/burn|lava|coal|boiling/i],
  ['cracked',/full damage|more damage|cracked|broken|stumbl|dazed|spoiled|shaken|cooled/i],
  ['armored',/less damage|half|third|at most|shell|armor|soaks|takes \d+%/i],
  ['strong',/attack \+|harder|next hit \+|double attack|anger/i],
  ['healing',/heal|\+\d+ hp/i],
  ['stuck',/web|vine|root|anchor/i],
  ['sack',/gold|sack|swallowed|holds|buried/i],
  ['countdown',/turn/i],
  ['swarm',/pack|swarm|masks|spores/i],
];
const statusArt=line=>(STATUS_ART.find(([,words])=>words.test(line))?.[0]||'watching');
// The drawing takes the place of an emoji at the start of the line.
const withoutSign=line=>line.replace(/^(\p{Extended_Pictographic}|\uFE0F|\u200D|\s)+/u,'');

function foeStates(){
  const list=[],line=enemy.status?.();
  if(line)list.push({id:'status',art:statusArt(line),name:withoutSign(line),tone:'foe',loud:true,tip:foeTip(enemy)});
  if(enemy.colossus){
    const turns=Math.max(1,enemy.healThreshold-enemy.colossusNoHitTurns);
    list.push({id:'heals',art:'healing',name:`Heals in ${turnsText(turns)}`,left:'Match 4 to stop it',tone:'foe',loud:true,
      tip:'A group of 4 or more starts the count again.'});
  }
  if(enemy.berserkTriggered)list.push({id:'berserk',art:'angry',name:'Berserk',badge:`+${attackPart(enemy.berserkBonus)}`,left:`+${attackPart(enemy.berserkBonus)} attack`,tone:'foe',
    tip:'It hits harder and more often for the rest of the fight.'});
  const venom=poisonStacks*2+(lasting.venom?.value||0)*4;
  if(venom)list.push({id:'poison',art:'poison',name:'Poisoned',badge:venom,left:`-${venom} health a turn`,tone:'good',
    tip:`The enemy loses ${venom} health every turn.${lasting.venom?` Venom: ${turnsText(lasting.venom.turns)} left.`:''}`});
  if(enemy.weakenTurns>0)list.push({id:'weak',art:'weak',name:'Weakened',badge:enemy.weakenTurns,left:turnsText(enemy.weakenTurns),tone:'good',
    tip:'The enemy hits 40% weaker.'});
  // The same count as the track above the board, for as long as a wait is still ahead.
  if(Math.min(enemy.waiting||0,turnsToAttack()-1)>0)list.push({id:'waiting',art:'waiting',name:'Waiting',badge:movesUntilAttack(),left:`attacks in ${movesUntilAttack()} moves`,tone:'good',
    tip:'It waits longer than usual before its next attack.'});
  if(lasting.marked)list.push(cardState('marked'));
  return list;
}

// ── DRAWING ──────────────────────────────────────────
const FEW_STATES=3;   // up to this many, every effect shows its words
function stateTile(){
  const tile=document.createElement('div');
  tile.tabIndex=0;   // so a keyboard and a controller can reach it
  tile.setAttribute('role','img');
  tile.innerHTML='<i></i><b></b><span><strong></strong><small></small></span>';
  return tile;
}
// Tiles are kept and changed in place, so the highlight of a controller stays where
// it is and only a new effect plays its entrance.
function drawStates(tray,list){
  const old=new Map([...tray.children].map(tile=>[tile.dataset.state,tile]));
  tray.classList.toggle('many',list.length>FEW_STATES);
  const tiles=list.map(state=>{
    const tile=old.get(state.id)||stateTile();
    const look=JSON.stringify(state);
    if(tile.dataset.look===look)return tile;
    const wasCalm=tile.dataset.tone==='calm';
    tile.dataset.look=look;
    tile.dataset.state=state.id;
    tile.dataset.tone=state.tone;
    if(state.item)tile.dataset.item=state.item;
    tile.dataset.tip=`${state.name}|${[state.left&&state.left[0].toUpperCase()+state.left.slice(1)+'.',state.tip].filter(Boolean).join(' ')}`;
    tile.setAttribute('aria-label',tile.dataset.tip.replace('|','. '));
    const [face,badge,words]=tile.children;
    face.innerHTML=painted(state.art,state.icon);
    if(state.heat!==undefined){
      tile.dataset.heat=state.heat;
      feedFrenzyFire(tile,state.heat);
    }
    badge.textContent=state.badge??'';
    words.firstChild.textContent=state.name;
    words.lastChild.textContent=state.left||'';
    // The entrance plays for a new effect, and when a calm one starts to work.
    tile.className='state'+(state.loud?' loud':'')+(!old.has(state.id)||wasCalm&&state.tone!=='calm'?' arrives':'');
    return tile;
  });
  if(tiles.length===tray.children.length&&tiles.every((tile,index)=>tile===tray.children[index]))return;
  for(const tile of tray.querySelectorAll('.state'))if(!tiles.includes(tile))tile.remove();
  tiles.forEach((tile,index)=>{if(tray.children[index]!==tile)tray.insertBefore(tile,tray.children[index]||null);});
}
function renderStates(){
  const mine=heroStates();
  drawStates(document.getElementById('hero-states'),mine);
  drawStates(document.getElementById('foe-states'),foeStates());
  // Red gems glow while the next red match hits three times as hard.
  document.getElementById('board').toggleAttribute('data-frenzy',mine.some(state=>state.id==='frenzy'&&state.loud));
}
