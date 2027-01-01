'use strict';
// ═══════════════════════════════════════════════════════
//  FIND GEMS
// ═══════════════════════════════════════════════════════
// Lights up every gem of one kind and calms the rest of the board. Three ways:
//   - rest the mouse on a gem for 4 seconds
//   - press and hold a gem for 2 seconds on a touch screen
//   - the "Highlight this kind of gem" key or button, see controller-keys.js
// It ends with the next move, when the mouse leaves the board, or with the key.
const REST_WAIT=4000;
const PRESS_WAIT=2000;
let finding=null;          // the kind that is lit, such as 'R' or 'egg'
let foundBoard='';         // the board when it was lit
let findSpot=null;         // [row, column] under the mouse or finger
let findTimer=null;
let findByArrows=false;    // the arrow keys or the D-pad chose the gem last
let heldToFind=false;      // letting go of a long press must not pick the gem

// Ink and masks hide a color, so these gems never tell what is under them.
const HIDING=['sea_ink','masked'];
function findKind(r,c){
  const tile=board[r]?.[c];
  if(!tile)return null;
  return [squares[`${r},${c}`]?.kind,markOf(tile)?.id].find(id=>HIDING.includes(id))||
    (typeof tile==='object'?tile.special:baseGem(tile));
}
const boardKinds=()=>board.map((row,r)=>row.map((tile,c)=>findKind(r,c)).join()).join();
const canFind=()=>fightScreen.classList.contains('active')&&menuElement('overlay').style.display!=='flex'&&
  !document.querySelector('dialog[open],#board .color-picker')&&!resolving&&!transitioning&&!movingPanels&&!inTutorial;

function showFound(){
  // Hidden while gems move. A swap that is undone brings it back, a real move ends it.
  const lit=finding&&!resolving&&!transitioning;
  if(lit&&boardKinds()!==foundBoard){stopFinding();return;}
  boardElement.classList.toggle('finding',!!lit);
  if(!lit)return;
  for(const gem of boardElement.querySelectorAll(':scope>.gem[id]'))
    gem.toggleAttribute('data-found',findKind(gem.dataset.r,gem.dataset.c)===finding);
}
function startFinding(r,c){
  const kind=findKind(r,c);
  if(!kind||!canFind())return false;
  finding=kind;
  foundBoard=boardKinds();
  hideTip();   // the tip would cover some of the gems
  showFound();
  return true;
}
function stopFinding(){
  finding=null;
  boardElement.classList.remove('finding');
}
// For the key and the controller: on, over to another kind, or off.
function toggleFinding(){
  clearTimeout(findTimer);
  const spot=findByArrows||!findSpot?[cursorRow,cursorCol]:findSpot;
  if(finding&&(finding===findKind(...spot)||!findSpot&&!findByArrows))stopFinding();
  else startFinding(...spot);
}

function restOn(spot){
  clearTimeout(findTimer);
  findSpot=spot;
  if(spot)findTimer=setTimeout(rested,REST_WAIT,findKind(...spot));
}
function rested(kind){
  // The gem changed or is still moving, or a swap is half done: start the wait again.
  if(!canFind()||selected||findKind(...findSpot)!==kind)restOn(findSpot);
  else if(finding!==kind)startFinding(...findSpot);
}

const spotOf=event=>{
  const gem=event.target.closest?.('#board>.gem[data-r]');
  return gem&&[Number(gem.dataset.r),Number(gem.dataset.c)];
};
boardElement.addEventListener('pointerover',event=>{
  const spot=spotOf(event);
  // The board is drawn again after a click, which is not a new gem under the mouse.
  if(event.pointerType!=='touch'&&spot&&spot.join()!==findSpot?.join())restOn(spot);
});
boardElement.addEventListener('pointermove',event=>{
  if(event.isTrusted)findByArrows=false;
});
boardElement.addEventListener('pointerleave',event=>{
  if(event.pointerType==='touch')return;   // a lifted finger
  restOn(null);
  stopFinding();
});
boardElement.addEventListener('keydown',event=>{
  if(event.key.startsWith('Arrow'))findByArrows=true;
});
boardElement.addEventListener('pointerdown',event=>{
  heldToFind=false;
  if(event.pointerType!=='touch')return;
  const spot=spotOf(event);
  restOn(null);
  findByArrows=false;
  if(!event.isPrimary||!spot)return;
  findTimer=setTimeout(()=>{
    if(finding&&finding===findKind(...spot))stopFinding();
    else if(!startFinding(...spot))return;
    heldToFind=true;
  },PRESS_WAIT);
});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,event=>{
  if(event.pointerType==='touch')clearTimeout(findTimer);
});
boardElement.addEventListener('contextmenu',event=>{
  if(event.pointerType==='touch')event.preventDefault();   // a long press opens no browser menu
});
document.addEventListener('click',event=>{
  if(heldToFind&&boardElement.contains(event.target)){
    event.preventDefault();
    event.stopPropagation();
  }else if(event.isTrusted&&!boardElement.contains(event.target))stopFinding();
  heldToFind=false;
},true);
// Every step draws the board again with new elements.
new MutationObserver(()=>{if(finding)showFound();}).observe(boardElement,{childList:true});
