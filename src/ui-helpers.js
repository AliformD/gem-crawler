'use strict';
// ═══════════════════════════════════════════════════════
//  UI HELPERS
// ═══════════════════════════════════════════════════════
function checkForDeadBoard(){
  if(resolving||transitioning||hasLegalSwap(getSwapRange()))return false;
  reshuffleBoard();
  return true;
}

// A stuck board is bad luck, not a mistake, so mix the loose gems for free.
// Stones, bombs and eggs stay put unless mixing alone cannot open a move.
function reshuffleBoard(){
  mixBoard();
  addLog('🔄 No swaps left. The board was reshuffled for free.','sys');
  floatTxt('Reshuffled!','#4a9eff');
}

function mixBoard(){
  const range=getSwapRange();
  let mixed=false;
  const ready=()=>mixed&&!findMatches().length&&hasLegalSwap(range);
  const places=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{
    if(typeof gem==='string'&&gem!=='S'&&gem!=='K'&&!isHeld(r,c))places.push([r,c]);
  }));
  for(let tries=0;tries<60&&!ready();tries++){
    const gems=shuffle(places.map(([r,c])=>board[r][c]));
    places.forEach(([r,c],i)=>{board[r][c]=gems[i];});
    mixed=true;
  }
  if(!ready())squares={};   // too many held gems may leave no move at all
  for(let tries=0;tries<20&&!ready();tries++)buildBoard();
  selected=null;
  renderBoard();
}

function setTurn(t){
  if(t==='your')checkForDeadBoard();
  const b=document.getElementById('turn-badge');
  b.className='turn-badge '+t;
  b.textContent=t==='your'?'YOUR TURN':t==='enemy'?'ENEMY TURN':'GEMS FALLING';
  if(enemy&&t!=='your')document.getElementById('turn-note').textContent='';
  if(enemy&&t==='your')updateUI();
  watchForStuck();
}
function updateComboBadge(){
  const badge=document.getElementById('combo-disp');
  const value=document.getElementById('combo-value');
  const text='×'+comboBonus();
  const label=combo?'Combo '+combo:'Combo';
  const name=document.getElementById('combo-label');
  if(name.textContent===label)return;
  name.textContent=label;
  value.textContent=text;
  badge.classList.toggle('on',combo>0);
  badge.classList.toggle('blazing',combo>=5);
  badge.querySelectorAll('i').forEach((pip,i)=>pip.classList.toggle('lit',i<combo));
  badge.classList.remove('bump');
  if(combo){
    void badge.offsetWidth;
    badge.classList.add('bump');
  }
}
let shapeTimer;
function showShape(name){
  const b=document.getElementById('shape-banner');
  b.textContent='✦ '+name+' ✦';
  b.classList.add('on');
  clearTimeout(shapeTimer);
  shapeTimer=setTimeout(()=>b.classList.remove('on'),1250);
}
const logLines=[];   // the whole run, for the dev mode export
function saveLog(){
  const facts=[`Gem Crawler battle log`,`${classData.name}, world ${world}, row ${floor}, level ${player.level}`,
    `Health ${player.hp}/${player.maxHp}, mana ${player.mp}/${player.maxMp}, gold ${player.gold}, score ${score}`,
    `Talents: ${learnedTalents().map(item=>item.name).join(', ')||'none'}`,
    `Relics: ${relics.map(item=>item.name).join(', ')||'none'}`,
    `Cards: ${[...classCards,...deck].map(card=>`${CARDS[card.id].name} ${card.rank}`).join(', ')}`,
    enemy?`Enemy: ${enemy.name} ${enemy.hp}/${enemy.maxHp}, attack ${attackPart(enemy.atk)}`:'',''];
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([[...facts,...logLines].join('\n')],{type:'text/plain'}));
  link.download=`gem-crawler-log-row-${floor}.txt`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function addLog(msg,cls=''){
  logLines.push(msg);
  if(logLines.length>20000)logLines.shift();
  const box=document.getElementById('log-box');
  const l=document.createElement('div');l.className='ll'+(cls?' '+cls:'');l.textContent=msg;
  box.prepend(l);while(box.children.length>120)box.lastChild.remove();
}
function flashPlayerHit(dmg){
  // Screen vignette + shake (existing)
  const v=document.getElementById('hit-vignette');v.classList.remove('flash');void v.offsetWidth;v.classList.add('flash');
  const g=document.getElementById('screen-game');
  if(preferences.shake){g.classList.remove('screen-shake');void g.offsetWidth;g.classList.add('screen-shake');setTimeout(()=>g.classList.remove('screen-shake'),500);}
  const bar=document.getElementById('p-hp-bar');bar.classList.add('hp-flash');setTimeout(()=>bar.classList.remove('hp-flash'),550);
  // Big damage number centred on screen
  const el=document.createElement('div');
  el.className='big-dmg-number'+(dmg<player.maxHp*.12?' small':'');
  el.textContent='-'+dmg+' HP';
  document.body.appendChild(el);
  setTimeout(()=>el.remove(),1700);
  // Enemy lunge animation
  const eArt=document.getElementById('e-art');
  if(eArt){eArt.classList.remove('enemy-lunging');void eArt.offsetWidth;eArt.classList.add('enemy-lunging');setTimeout(()=>eArt.classList.remove('enemy-lunging'),500);}
  playSound('hit');
}
function flashEnemy(){
  const e=document.getElementById('e-art');e.style.filter='drop-shadow(0 0 22px rgba(255,50,50,.95))';
  setTimeout(()=>e.style.filter='',350);
}
function floatTxt(txt,color='#f5c842'){
  const el=document.createElement('div');el.className='float-txt';el.textContent=txt;el.style.color=color;
  el.style.left=(20+Math.random()*60)+'%';el.style.top='35%';document.body.appendChild(el);
  setTimeout(()=>el.remove(),1300);
}
function shakeGem(r,c){
  const el=document.getElementById('board').children[r*COLS+c];
  if(el){el.style.animation='none';void el.offsetWidth;el.style.animation='';}
}
function shuffle(a){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(chance()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function sleep(ms){return new Promise(resolve=>gameDelay(resolve,ms));}

// ── EMERGENCY UNLOCK ─────────────────────────────────
// Shows an "Unstick" button if resolving is true for > 4 seconds
// Clicking it force-resets all locks so the player can continue
let stuckTimer=null;
function watchForStuck(){
  // Reset the timer every time this is called (called each cascade step and setTurn).
  // A big board cascade can take 8+ seconds legitimately — only fire after 12s of silence.
  clearTimeout(stuckTimer);
  if(resolving||transitioning){
    stuckTimer=setTimeout(()=>{
      // Double-check we are still actually stuck before showing the button
      if(resolving||transitioning){
        const btn=document.getElementById('unlock-btn');
        if(btn)btn.style.display='inline-block';
      }
    },12000);
  } else {
    clearTimeout(stuckTimer);
    const btn=document.getElementById('unlock-btn');
    if(btn)btn.style.display='none';
  }
}
function emergencyUnlock(){
  resolving=false;transitioning=false;
  if(movesLeft<=0)movesLeft=3;
  baState={mode:null,extSrc:null};
  selected=null;
  dropGems();fillBoard();
  renderAll();setTurn('your');
  const btn=document.getElementById('unlock-btn');if(btn)btn.style.display='none';
  addLog('\u26a0\ufe0f Emergency unlock used.','sys');
}
