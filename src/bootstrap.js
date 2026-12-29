'use strict';
for(const item of document.querySelectorAll('[data-stop]'))item.innerHTML=art(item.dataset.stop)+' '+item.textContent;
updateClassCards();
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
document.documentElement.style.setProperty('--columns',COLS);
const tileNames={R:'Attack',G:'Heal',Y:'Gold',B:'Mana',P:'Experience',N:'White',W:'Wild',S:'Stone',K:'Bomb',D:'Shard'};
function announceTile(){
  const tile=board[cursorRow]?.[cursorCol];
  const cell=document.getElementById(`cell-${cursorRow}-${cursorCol}`);
  if(!cell)return;
  boardElement.querySelector('.cursor')?.classList.remove('cursor');
  cell.classList.add('cursor');
  if(showsReach())markAim(cursorRow,cursorCol);
  const name=tile?.special?[TILES[tile.special].name,tile.counter].filter(Boolean).join(', '):cell.classList.contains('smash-target')?'Smash Stone target':isCharged(tile)?BP_DATA[HERO_GEMS[classKey].power].name:tileNames[baseGem(tile)]||'Empty';
  boardElement.setAttribute('aria-label',`${isShiny(tile)?'Shiny ':''}${name}, row ${cursorRow+1}, column ${cursorCol+1}. Arrow keys move, Enter selects.`);
}
boardElement.onfocus=announceTile;
// A mouse lights up the tiles a card would touch before the click.
boardElement.addEventListener('pointerover',event=>{
  const gem=event.target.closest('.gem[data-r]');
  if(gem&&showsReach())markAim(Number(gem.dataset.r),Number(gem.dataset.c));
});
function closeColorPicker(){
  boardElement.focus({preventScroll:true});
  if(baState.ask)return cancelAim();
  if(baState.mode==='delete')setPowerTarget(null);
  baState.pick=null;
  renderBoard();
  updateBPUI();
}
boardElement.onkeydown=event=>{
  if(event.target.closest('.color-picker')){
    // Escape closes the picker, not the fight. Other keys work its buttons.
    if(event.key!=='Escape')return;
    event.preventDefault();event.stopPropagation();
    closeColorPicker();
    return;
  }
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
    active.querySelector('[tabindex="0"]:not(:disabled),button:not(.pause-button,:disabled,[style*="display: none"])')?.focus({preventScroll:true});
  }
}
const observer=new MutationObserver(syncDialogs);
for(const dialog of dialogs){
  observer.observe(dialog,{attributes:true,attributeFilter:['style']});
  for(const grid of dialog.querySelectorAll('#ov-grid,#ov-skill,#meta-grid')){
    observer.observe(grid,{childList:true});
  }
}

// Keep all art on the title screen. Opacity transitions preserve the framing
// while moving between cards, and a touch still selects with a single tap.
function setupCavePreviews(){
  const title=document.getElementById('screen-title');
  const layers=document.createElement('div');
  layers.className='cave-previews';
  layers.setAttribute('aria-hidden','true');
  title.prepend(layers);
  let hovered=null;
  let focused=null;

  function preview(layer){
    for(const child of layers.children)child.classList.toggle('visible',child===layer);
  }

  for(const [name,hero] of Object.entries(CLASSES)){
    const card=title.querySelector(`.cc[data-c="${hero.color}"]`);
    const layer=document.createElement('div');
    layer.dataset.cave=name;
    layers.append(layer);
    card.addEventListener('pointerenter',()=>{hovered=layer;preview(layer);});
    card.addEventListener('pointerleave',()=>{hovered=null;preview(focused);});
    card.addEventListener('focus',()=>{focused=layer;preview(layer);});
    card.addEventListener('blur',()=>{focused=null;preview(hovered);});
    card.addEventListener('click',()=>{
      hovered=focused=null;
      preview(null);
    });
  }
}
setupCavePreviews();
