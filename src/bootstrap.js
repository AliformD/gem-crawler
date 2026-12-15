'use strict';
updateShardUI();
const motion=document.getElementById('motion');
motion.checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
function applyMotion(){
  document.documentElement.classList.toggle('reduce-motion',motion.checked);
}
motion.onchange=applyMotion;
applyMotion();

// Keep focus on the persistent board while its tiles are rebuilt.
const boardElement=document.getElementById('board');
let cursorRow=0,cursorCol=0;
const sizePicker=document.getElementById('size');
function resizeBoard(){
  COLS=ROWS=Number(sizePicker.value);
  cursorRow=cursorCol=0;
  document.documentElement.style.setProperty('--columns',COLS);
}
sizePicker.onchange=resizeBoard;
resizeBoard();
const tileNames={R:'Attack',G:'Heal',Y:'Gold',B:'Mana',P:'Experience',N:'White',W:'Wild',S:'Stone',K:'Bomb',D:'Shard'};
function announceTile(){
  const tile=board[cursorRow]?.[cursorCol];
  const cell=document.getElementById(`cell-${cursorRow}-${cursorCol}`);
  if(!cell)return;
  boardElement.querySelector('.cursor')?.classList.remove('cursor');
  cell.classList.add('cursor');
  const name=tile?.special==='egg'?`Egg, ${tile.counter}`:tileNames[tile]||'Empty';
  boardElement.setAttribute('aria-label',`${name}, row ${cursorRow+1}, column ${cursorCol+1}. Arrow keys move, Enter selects.`);
}
boardElement.onfocus=announceTile;
boardElement.onkeydown=event=>{
  const delta={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[event.key];
  if(delta){
    cursorRow=Math.max(0,Math.min(ROWS-1,cursorRow+delta[0]));
    cursorCol=Math.max(0,Math.min(COLS-1,cursorCol+delta[1]));
  }else if(event.key==='Enter'||event.key===' '){
    if(!event.repeat)clickGem(cursorRow,cursorCol);
  }else return;
  event.preventDefault();
  announceTile();
};
new MutationObserver(()=>{
  if(document.activeElement===boardElement)announceTile();
}).observe(boardElement,{childList:true});

document.addEventListener('keydown',event=>{
  if(!['Enter',' '].includes(event.key)||!event.target.matches('[role=button]'))return;
  event.preventDefault();
  if(!event.repeat)event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
});

// Only the visible dialog can receive focus during shop, skill and reward choices.
const dialogs=['overlay','meta-overlay'].map(id=>document.getElementById(id));
function syncDialogs(){
  const active=dialogs.find(dialog=>dialog.style.display==='flex');
  for(const screen of document.querySelectorAll('.screen'))screen.inert=!!active;
  if(!active)return;
  for(const card of active.querySelectorAll('.reward-card,.skill-card')){
    if(!card.onclick)continue;
    card.tabIndex=0;
    card.setAttribute('role','button');
  }
  if(!active.contains(document.activeElement)){
    active.querySelector('[tabindex="0"],button:not([style*="display: none"])')?.focus({preventScroll:true});
  }
}
const observer=new MutationObserver(syncDialogs);
for(const dialog of dialogs){
  observer.observe(dialog,{attributes:true,attributeFilter:['style']});
  for(const grid of dialog.querySelectorAll('#ov-grid,#ov-skill,#meta-grid')){
    observer.observe(grid,{childList:true});
  }
}
