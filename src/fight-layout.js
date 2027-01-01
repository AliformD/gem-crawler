'use strict';
// ═══════════════════════════════════════════════════════
//  WHERE THE PANELS OF A FIGHT STAND
// ═══════════════════════════════════════════════════════
// Six panels stand left of the board, right of it or below it. The player picks a
// ready-made layout in Settings or drags the panels: pressing a panel's title three
// times also starts that. Phones and narrow windows always use the page's own order.
const FIGHT_LAYOUTS={
  big:{name:'Big board',left:['enemy','hero','relics'],right:['powers','cards','log'],below:[]},
  cards:{name:'Cards below the board',left:['enemy','hero','relics'],right:['powers','log'],below:['cards']},
  log:{name:'Battle log below the board',left:['enemy','hero','relics'],right:['cards','powers'],below:['log']},
};
const ZONES=['left','right','below'];
const PANELS={enemy:'Enemy',hero:'Hero',relics:'Relics',powers:'Board powers',cards:'Cards',log:'Battle log'};
// These two are tall, so they can't stand below the board.
const TALL_PANELS=['enemy','hero'];
const mayStand=(panel,zone)=>zone!=='below'||!TALL_PANELS.includes(panel);
const layoutText=layout=>ZONES.map(zone=>layout[zone].join(',')).join('/');

// Saved as text like "enemy,hero/powers,cards/log", or as the name of a ready-made one.
function readLayout(text){
  if(FIGHT_LAYOUTS[text])return FIGHT_LAYOUTS[text];
  const zones=String(text).split('/').map(part=>part.split(',').filter(Boolean)),all=zones.flat();
  const right=zones.length===ZONES.length&&all.length===Object.keys(PANELS).length&&Object.keys(PANELS).every(panel=>all.includes(panel))&&
    ZONES.every((zone,index)=>zones[index].every(panel=>mayStand(panel,zone)));
  return right?Object.fromEntries(ZONES.map((zone,index)=>[zone,zones[index]])):FIGHT_LAYOUTS.big;
}
// The name of a ready-made layout, or 'own'.
const layoutName=text=>{
  const now=layoutText(readLayout(text));
  return Object.keys(FIGHT_LAYOUTS).find(id=>layoutText(FIGHT_LAYOUTS[id])===now)||'own';
};
// The same layout with one panel put before `before`, or last.
function movedPanel(layout,panel,zone,before=null){
  if(!mayStand(panel,zone)||panel===before)return layout;
  const next=Object.fromEntries(ZONES.map(name=>[name,layout[name].filter(id=>id!==panel)]));
  const at=next[zone].indexOf(before);
  next[zone].splice(at<0?next[zone].length:at,0,panel);
  return next;
}

// ── PUTTING THEM IN PLACE ────────────────────────────
const fightScreen=document.getElementById('screen-game');
const zoneBoxes={left:fightScreen.querySelector('.left-col'),right:fightScreen.querySelector('.right-col'),below:document.getElementById('fight-below')};
const fightPanels=Object.fromEntries([...fightScreen.querySelectorAll('[data-panel-id]')].map(panel=>[panel.dataset.panelId,panel]));
const panelHome={left:['enemy','hero','relics'],below:['cards'],right:['powers','log']};   // the order phones use
const LAYOUT_WIDTH=1000;   // narrower windows keep the page's own order
const ROOMY_HEIGHT=840,BELOW_HEIGHT=150;   // from here on, words and pictures in wide columns grow
let layoutShown='';
const canMovePanels=()=>viewWidth()>=LAYOUT_WIDTH&&innerWidth>=LAYOUT_WIDTH;

// The tutorial needs the room right of the board for its own box, so it has one fixed layout.
function placePanels(){
  const wide=canMovePanels(),layout=!wide?panelHome:inTutorial?FIGHT_LAYOUTS.cards:readLayout(preferences.fightLayout),text=wide+layoutText(layout);
  if(!wide)stopMoving();
  fightScreen.classList.toggle('roomy',wide&&viewHeight()>=ROOMY_HEIGHT+(layout.below.length?BELOW_HEIGHT:0));
  if(text===layoutShown)return;
  layoutShown=text;
  for(const zone of ZONES)zoneBoxes[zone].append(...layout[zone].map(panel=>fightPanels[panel]));
  // Below is a strip across the whole screen. On a phone the cards stay right under the board.
  if(wide)fightScreen.append(zoneBoxes.below);
  else boardElement.after(zoneBoxes.below);
  fightScreen.classList.toggle('free-layout',wide);
  fightScreen.classList.toggle('has-below',layout.below.length>0);
}
function chooseLayout(text){
  preferences.fightLayout=text;
  savePreferences();
}

// ── MOVING THEM ──────────────────────────────────────
let movingPanels=false,panelDrag=null;
const moveBar=document.createElement('div');
moveBar.id='move-bar';
moveBar.className='frame';
moveBar.setAttribute('role','group');
moveBar.setAttribute('aria-label','Move the panels');
moveBar.hidden=true;
moveBar.innerHTML=`<strong>Drag the panels</strong>${Object.entries(FIGHT_LAYOUTS).map(([id,{name}])=>`<button type="button" class="btn" data-layout="${id}">${name}</button>`).join('')}<button type="button" class="btn main" data-layout="">Done</button>`;
fightScreen.append(moveBar);
const dropLine=document.createElement('div');
dropLine.className='drop-line';

function markLayout(){
  for(const button of moveBar.querySelectorAll('[data-layout]'))button.setAttribute('aria-pressed',String(button.dataset.layout===layoutName(preferences.fightLayout)));
}
function startMoving(){
  if(movingPanels||!canMovePanels()||inTutorial)return;
  movingPanels=true;
  fightScreen.classList.add('moving-panels');
  moveBar.hidden=false;
  for(const [id,panel] of Object.entries(fightPanels)){
    panel.tabIndex=0;
    panel.dataset.grip=PANELS[id];
  }
  hideTip();
  markLayout();
  moveBar.querySelector('.main').focus({preventScroll:true});
}
function stopMoving(){
  if(!movingPanels)return;
  endPanelDrag(null);
  movingPanels=false;
  fightScreen.classList.remove('moving-panels');
  moveBar.hidden=true;
  for(const panel of Object.values(fightPanels))panel.removeAttribute('tabindex');
}
moveBar.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.layout)chooseLayout(button.dataset.layout);
  else stopMoving();
  markLayout();
});

// Where a panel dropped at this point would go: the zone, and the panel it would stand before.
function dropSpot(panel,{clientX:x,clientY:y}){
  const board=boardElement.getBoundingClientRect(),strip=zoneBoxes.below.getBoundingClientRect();
  const low=y>Math.min(strip.top,innerHeight-60*uiScale);
  const zone=low?'below':x<board.left?'left':x>board.right?'right':y>board.bottom-board.height*.25?'below':'';
  if(!zone||!mayStand(panel,zone))return null;
  const others=readLayout(preferences.fightLayout)[zone].filter(id=>id!==panel);
  const before=others.find(id=>{
    const box=fightPanels[id].getBoundingClientRect();
    return zone==='below'?x<box.left+box.width/2:y<box.top+box.height/2;
  })??null;
  return {zone,before};
}
function movePanelDrag(event){
  if(!panelDrag||event.pointerId!==panelDrag.pointer)return;
  const {panel,start}=panelDrag,element=fightPanels[panel];
  const dx=event.clientX-start.clientX,dy=event.clientY-start.clientY;
  if(!panelDrag.moved&&Math.hypot(dx,dy)<8)return;
  panelDrag.moved=true;
  element.classList.add('dragged');
  element.style.transform=`translate(${dx/uiScale}px,${dy/uiScale}px)`;
  const spot=panelDrag.spot=dropSpot(panel,event);
  if(!spot){dropLine.remove();return;}
  dropLine.classList.toggle('upright',spot.zone==='below');
  zoneBoxes[spot.zone].insertBefore(dropLine,fightPanels[spot.before]??null);
}
function endPanelDrag(event){
  if(!panelDrag||event&&event.pointerId!==panelDrag.pointer)return;
  const {panel,spot,moved}=panelDrag,element=fightPanels[panel];
  panelDrag=null;
  element.classList.remove('dragged');
  element.style.transform='';
  dropLine.remove();
  if(event?.type!=='pointerup'||!moved||!spot)return;
  chooseLayout(layoutText(movedPanel(readLayout(preferences.fightLayout),panel,spot.zone,spot.before)));
  playSound('guard');
  markLayout();
}
fightScreen.addEventListener('pointerdown',event=>{
  const element=event.target.closest('[data-panel-id]');
  if(!movingPanels||!element||event.button||panelDrag)return;
  event.preventDefault();
  panelDrag={panel:element.dataset.panelId,pointer:event.pointerId,start:{clientX:event.clientX,clientY:event.clientY}};
});
document.addEventListener('pointermove',movePanelDrag);
document.addEventListener('pointerup',endPanelDrag);
document.addEventListener('pointercancel',endPanelDrag);
// While panels are moved, nothing else in the fight can be pressed.
fightScreen.addEventListener('click',event=>{
  if(event.detail===3&&event.target.closest('.card-title'))startMoving();
  if(movingPanels&&!event.target.closest('#move-bar,.top-bar')){event.stopPropagation();event.preventDefault();}
},true);
// Arrow keys move the chosen panel. Up and down change its place, left and right its side.
fightScreen.addEventListener('keydown',event=>{
  if(!movingPanels)return;
  const panel=document.activeElement?.dataset.panelId;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();stopMoving();return;}
  if(!panel||!event.key.startsWith('Arrow'))return;
  event.preventDefault();
  const layout=readLayout(preferences.fightLayout),zone=ZONES.find(name=>layout[name].includes(panel)),at=layout[zone].indexOf(panel);
  const flat=zone==='below',back=flat?'ArrowLeft':'ArrowUp',on=flat?'ArrowRight':'ArrowDown';
  let next=layout;
  if(event.key===back)next=at>0?movedPanel(layout,panel,zone,layout[zone][at-1]):flat?movedPanel(layout,panel,'left'):layout;
  else if(event.key===on)next=at<layout[zone].length-1?movedPanel(layout,panel,zone,layout[zone][at+2]):movedPanel(layout,panel,flat?'right':'below');
  else if(!flat)next=movedPanel(layout,panel,event.key==='ArrowLeft'?'left':'right');
  if(layoutText(next)===layoutText(layout))return;
  chooseLayout(layoutText(next));
  markLayout();
  fightPanels[panel].focus({preventScroll:true});
});
addEventListener('resize',placePanels);

// ── SETTINGS ─────────────────────────────────────────
function listLayouts(){
  const select=document.getElementById('set-layout'),now=layoutName(preferences.fightLayout);
  select.innerHTML=Object.entries(FIGHT_LAYOUTS).map(([id,{name}])=>`<option value="${id}">${name}</option>`).join('')+(now==='own'?'<option value="own">Your own</option>':'');
  select.value=now;
  select.closest('label').hidden=!canMovePanels();
  document.getElementById('move-panels').hidden=!canMovePanels()||!fightScreen.classList.contains('active')||inTutorial;
}
document.getElementById('set-layout').onchange=event=>{if(event.target.value!=='own')chooseLayout(event.target.value);};
document.getElementById('move-panels').onclick=()=>{closeGameMenu();startMoving();};
placePanels();
listLayouts();
