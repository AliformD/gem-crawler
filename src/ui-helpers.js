'use strict';
// ═══════════════════════════════════════════════════════
//  UI HELPERS
// ═══════════════════════════════════════════════════════
function checkForDeadBoard(){
  if(resolving||transitioning||hasLegalSwap(getSwapRange()))return false;
  finishRun(false,'No Legal Swaps');
  return true;
}

function setTurn(t){
  if(t==='your'&&checkForDeadBoard())return;
  const b=document.getElementById('turn-badge');
  b.className='turn-badge '+t;
  b.textContent=t==='your'?'YOUR TURN':t==='enemy'?"ENEMY'S TURN":'RESOLVING...';
  watchForStuck();
}
function updateComboBadge(){
  const badge=document.getElementById('combo-disp');
  const value=document.getElementById('combo-value');
  const text='×'+combo;
  if(value.textContent===text)return;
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
function addLog(msg,cls=''){
  const box=document.getElementById('log-box');
  const l=document.createElement('div');l.className='ll'+(cls?' '+cls:'');l.textContent=msg;
  box.prepend(l);while(box.children.length>50)box.lastChild.remove();
}
function flashPlayerHit(dmg){
  // Screen vignette + shake (existing)
  const v=document.getElementById('hit-vignette');v.classList.remove('flash');void v.offsetWidth;v.classList.add('flash');
  const g=document.getElementById('screen-game');g.classList.remove('screen-shake');void g.offsetWidth;g.classList.add('screen-shake');setTimeout(()=>g.classList.remove('screen-shake'),500);
  const bar=document.getElementById('p-hp-bar');bar.classList.add('hp-flash');setTimeout(()=>bar.classList.remove('hp-flash'),550);
  // Big damage number centred on screen
  const el=document.createElement('div');
  el.className='big-dmg-number';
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
function shuffle(a){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function sleep(ms){return new Promise(resolve=>gameDelay(resolve,ms));}

// ── EMERGENCY UNLOCK ─────────────────────────────────
// Shows an "Unstick" button if resolving is true for > 4 seconds
// Clicking it force-resets all locks so the player can continue
let stuckTimer=null;
function watchForStuck(){
  // Reset the timer every time this is called (called each cascade step and setTurn).
  // A 13x13 board cascade can take 8+ seconds legitimately — only fire after 12s of silence.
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
