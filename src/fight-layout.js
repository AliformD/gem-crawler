'use strict';
// ═══════════════════════════════════════════════════════
//  WHERE THE PANELS OF A FIGHT STAND
// ═══════════════════════════════════════════════════════
// Six panels stand left of the board, right of it or below it, like widgets on a phone.
// Every panel has a big and a small version, and two small ones fit side by side. The
// player picks a ready-made layout in Settings or moves the panels: pressing a panel's
// title three times also starts that. The corners of the board change its size, and
// everything else fills what is left. Phones and narrow windows use the page's own order.
//
// A layout has a list of rows for each zone. A row holds one or two panels, and a small
// panel has ".s" behind its name: {left:[['enemy.s','hero.s'],['relics']],right:…,below:…}
// Saved as text it is "enemy.s+hero.s,relics/powers,log/cards".
const ZONES=['left','right','below'];
const PANELS={enemy:'Enemy',hero:'Hero',relics:'Relics',powers:'Board powers',cards:'Cards',log:'Battle log'};
const panelId=part=>part.split('.')[0];
const isSmall=part=>part.endsWith('.s');
const partsOf=text=>Object.fromEntries(text.split('/').map((zone,index)=>[ZONES[index],zone.split(',').filter(Boolean).map(row=>row.split('+'))]));
const FIGHT_LAYOUTS={
  big:{name:'Big board',...partsOf('enemy,hero,relics/powers,cards,log/')},
  cards:{name:'Cards below',...partsOf('enemy,hero/log/relics.s,cards,powers.s')},
  log:{name:'Battle log below',...partsOf('enemy,hero/cards/log,powers.s,relics.s')},
  small:{name:'Small panels',...partsOf('enemy.s,hero.s/powers.s,relics.s,log.s/cards')},
};
// The lessons talk about the cards below the board and need the room over the battle log.
const LESSON_LAYOUT=partsOf('enemy,hero,relics/powers,log/cards');
const layoutText=layout=>ZONES.map(zone=>layout[zone].map(row=>row.join('+')).join(',')).join('/');

function readLayout(text){
  if(Object.hasOwn(FIGHT_LAYOUTS,text))return FIGHT_LAYOUTS[text];
  const zones=String(text).split('/');
  if(zones.length!==ZONES.length)return FIGHT_LAYOUTS.big;
  const layout=partsOf(String(text)),all=ZONES.flatMap(zone=>layout[zone].flat());
  const right=all.length===Object.keys(PANELS).length&&Object.keys(PANELS).every(id=>all.includes(id)||all.includes(id+'.s'))&&
    ZONES.every(zone=>layout[zone].every(row=>row.length===1||zone!=='below'&&row.length===2&&row.every(isSmall)));
  return right?layout:FIGHT_LAYOUTS.big;
}
// The name of a ready-made layout, or 'own'.
const layoutName=text=>{
  const now=layoutText(readLayout(text));
  return Object.keys(FIGHT_LAYOUTS).find(id=>layoutText(FIGHT_LAYOUTS[id])===now)||'own';
};
function findPanel(layout,panel){
  for(const zone of ZONES){
    const row=layout[zone].findIndex(parts=>parts.some(part=>panelId(part)===panel));
    if(row>=0)return {zone,row,part:layout[zone][row].find(part=>panelId(part)===panel)};
  }
}
// A column beside the board is narrow when everything in it is small and nothing stands
// side by side. Relics don't count, because they are hidden until there is one.
const isNarrow=rows=>rows.length>0&&rows.every(row=>row.length===1&&(isSmall(row[0])||row[0]==='relics'));

// The same layout with one panel somewhere else. `before` is the panel it stands in front of,
// or null for last. `beside` is a panel it shares a row with instead, `after` says on which side.
function movedPanel(layout,panel,zone,before=null,beside=null,after=true){
  if(panel===before||panel===beside)return layout;
  const old=findPanel(layout,panel).part;
  const next=Object.fromEntries(ZONES.map(name=>[name,layout[name].flatMap(row=>{
    if(!row.some(part=>panelId(part)===panel))return [[...row]];
    // Whoever stood beside it gets the whole row.
    return row.length===2?[[panelId(row.find(part=>panelId(part)!==panel))]]:[];
  })]));
  const rows=next[zone],at=id=>rows.findIndex(row=>row.some(part=>panelId(part)===id));
  const partner=beside?rows[at(beside)]:null;
  if(partner?.length===1&&zone!=='below'){
    const pair=[panelId(partner[0])+'.s',panel+'.s'];
    partner.splice(0,1,...after?pair:pair.reverse());
    // The column is wide now, so nothing stays half empty.
    next[zone]=rows.map(row=>row.length===1?[panelId(row[0])]:row);
    return next;
  }
  const small=zone==='below'||!rows.length?isSmall(old):isNarrow(rows);
  rows.splice(before&&at(before)>=0?at(before):rows.length,0,[panel+(small?'.s':'')]);
  return next;
}
// Big becomes small and small becomes big. Two that share a row get one each.
function resizedPanel(layout,panel){
  const next=Object.fromEntries(ZONES.map(name=>[name,layout[name].map(row=>[...row])]));
  const {zone,row,part}=findPanel(layout,panel);
  const parts=next[zone][row];
  next[zone].splice(row,1,...parts.length===2?parts.map(id=>[panelId(id)]):[[isSmall(part)?panel:panel+'.s']]);
  return next;
}

// ── HOW BIG EVERYTHING IS ────────────────────────────
// All in page pixels. The board gets the player's share of the biggest size that fits, in
// fixed steps, so the panels always line up. The columns share the width that is left, and
// the strip below takes the height that is left.
const BOARD_SIZES=[50,60,70,80,90,100];
const COLUMN={gap:16,narrow:[204,270],big:[232,540],pair:[420,540]};   // the least and the most width
const BARS_TALL=226;      // everything above and around the gems: the top bar, the turn bar, frames and gaps
const BOARD_FRAME=46,GEM_GAP=3,GEM_LEAST=26,GEM_MOST=120;
const STRIP={cards:190,enemy:262,hero:262,other:170};   // the least height of the strip below, by what is in it
function columnRoom(rows){
  if(!rows.length)return [0,0];
  if(isNarrow(rows))return COLUMN.narrow;
  return rows.some(row=>row.length===2||isSmall(row[0]))?COLUMN.pair:COLUMN.big;
}
function fitFight(width,height,layout,share=100,columns=12,rows=12){
  const sides=['left','right'].map(zone=>columnRoom(layout[zone])),used=sides.filter(([least])=>least).length;
  const strip=layout.below.length?Math.max(...layout.below.map(([part])=>STRIP[panelId(part)]??STRIP.other)):0;
  const free=width-32-COLUMN.gap*used-BOARD_FRAME;
  const most=Math.min(GEM_MOST,(height-BARS_TALL-(strip&&strip+10))/rows-GEM_GAP,(free-sides[0][0]-sides[1][0])/columns-GEM_GAP);
  const gem=Math.floor(Math.max(GEM_LEAST,Math.max(GEM_LEAST,most)*share/100)*10)/10;
  const board=(gem+GEM_GAP)*columns-GEM_GAP+BOARD_FRAME;
  const room=free+BOARD_FRAME-board,need=sides[0][0]+sides[1][0];
  // In a very narrow window the columns give way, so nothing leaves the screen.
  if(room<need)return {gem,board:Math.round(board),left:Math.floor(sides[0][0]*room/need),right:Math.floor(sides[1][0]*room/need),strip};
  const spare=room-need;
  // Each side grows by half of what is free. What one can't use goes to the other.
  const grow=sides.map(([least,top])=>Math.min(top-least,spare/2));
  const [left,right]=sides.map(([least,top],side)=>Math.floor(least+Math.min(top-least,spare-grow[1-side])));
  return {gem,board:Math.round(board),left,right,strip};
}
// The sizes that really differ in this window, smallest first. The others would hit the least gem size.
function boardSteps(width,height,layout,columns,rows){
  const gem=share=>fitFight(width,height,layout,share,columns,rows).gem;
  return BOARD_SIZES.filter((share,index)=>share===100||gem(share)<gem(BOARD_SIZES[index+1]));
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
const layoutNow=()=>inTutorial?LESSON_LAYOUT:readLayout(preferences.fightLayout);
const stepsNow=()=>boardSteps(viewWidth(),viewHeight(),layoutNow(),COLS,ROWS);
const boardShare=()=>inTutorial?100:stepsNow().reduce((best,size)=>Math.abs(size-preferences.boardSize)<Math.abs(best-preferences.boardSize)?size:best);

function boxFor(className,...children){
  const box=document.createElement('div');
  box.className=className;
  box.append(...children);
  return box;
}
function placePanels(){
  const wide=canMovePanels(),layout=wide?layoutNow():null,text=layout?layoutText(layout):'phone';
  if(!wide)stopMoving();
  fightScreen.classList.toggle('roomy',wide&&viewHeight()>=ROOMY_HEIGHT+(layout.below.length?BELOW_HEIGHT:0));
  const fit=wide&&fitFight(viewWidth(),viewHeight(),layout,boardShare(),COLS,ROWS);
  for(const [name,value] of Object.entries({gs:fit.gem,'board-wide':fit.board,left:fit.left,right:fit.right,strip:fit.strip})){
    if(wide)fightScreen.style.setProperty('--'+name,value+'px');
    else fightScreen.style.removeProperty('--'+name);
  }
  if(text!==layoutShown){
    layoutShown=text;
    for(const zone of ZONES)zoneBoxes[zone].replaceChildren(...wide
      ?layout[zone].map(row=>boxFor('panel-row',...row.map(part=>boxFor('slot'+(isSmall(part)?' small':''),fightPanels[panelId(part)]))))
      :panelHome[zone].map(panel=>fightPanels[panel]));
    for(const zone of ['left','right'])zoneBoxes[zone].hidden=wide&&!layout[zone].length;
    // Below is a strip across the whole screen. On a phone the cards stay right under the board.
    if(wide)fightScreen.append(zoneBoxes.below);
    else boardElement.after(zoneBoxes.below);
    fightScreen.classList.toggle('free-layout',wide);
    fightScreen.classList.toggle('has-below',wide&&layout.below.length>0);
  }
  fitPanels();
}
// When the panels are too tall together, everything in them moves closer.
// It always measures from the same start, so the same panels always get the same result.
function fitPanels(){
  const row=fightPanels.cards.querySelector('.hand-row'),before=row.style.zoom;
  fightScreen.classList.remove('tight');
  row.style.zoom='';
  if(layoutShown!=='phone'&&fightScreen.offsetHeight>viewHeight()+1)fightScreen.classList.add('tight');
  sizeHand();
  if(row.style.zoom!==before&&classData&&enemy)renderHand();   // other words fit on it now
}
function chooseLayout(text){
  preferences.fightLayout=text;
  savePreferences();
}

// The cards grow with the room their panel has. `zoom` also enlarges the words on them.
const HAND_SIZES={least:1,tight:.8,most:2.1,row:150,card:108,piles:74};
function sizeHand(){
  const panel=fightPanels.cards,row=panel.querySelector('.hand-row'),slot=panel.parentElement;
  let zoom=1;
  if(layoutShown!=='phone'&&slot.clientWidth){
    const {row:tall,card,piles,most}=HAND_SIZES,least=fightScreen.classList.contains('tight')?HAND_SIZES.tight:HAND_SIZES.least,below=zoneBoxes.below.contains(panel),small=slot.classList.contains('small');
    const wide=(slot.clientWidth-30)/(piles+(below?94*(small?3:5):card*(small?1:3)));
    // Beside the board two rows of cards must fit next to the other panels of the column.
    const column=slot.closest('.left-col,.right-col');
    const others=column?[...column.querySelectorAll('[data-panel-id]')].filter(other=>other!==panel&&!slot.parentElement.contains(other)).reduce((sum,other)=>sum+(other===fightPanels.log?170:other.offsetHeight+12),0):0;
    const high=below?(slot.clientHeight-(least<1?40:54))/tall:((column?.clientHeight??0)-others-70)/(tall*2);
    zoom=Math.max(least,Math.min(most,wide,high));
  }
  row.style.zoom=zoom===1?'':Math.floor(zoom*20)/20;
}
// Cards, relics and effects come and go during a fight.
const panelWatch=new ResizeObserver(()=>{if(layoutShown!=='phone')fitPanels();});
for(const part of [zoneBoxes.below,fightScreen.querySelector('.main-area')])panelWatch.observe(part);

// ── MOVING THEM ──────────────────────────────────────
let movingPanels=false,panelDrag=null;
const moveBar=document.createElement('div');
moveBar.id='move-bar';
moveBar.className='frame';
moveBar.setAttribute('role','group');
moveBar.setAttribute('aria-label','Move the panels');
moveBar.hidden=true;
moveBar.innerHTML=`<strong>Drag the panels, or a corner of the board</strong>${Object.entries(FIGHT_LAYOUTS).map(([id,{name}])=>`<button type="button" class="btn" data-layout="${id}">${name}</button>`).join('')}<span class="board-size" role="group" aria-label="Size of the board">Board <button type="button" class="btn" data-step="-1" aria-label="Smaller board">−</button><output></output><button type="button" class="btn" data-step="1" aria-label="Bigger board">+</button></span><button type="button" class="btn main" data-layout="">Done</button>`;
fightScreen.append(moveBar);
const dropLine=document.createElement('div');
dropLine.className='drop-line';
for(const [id,panel] of Object.entries(fightPanels)){
  const button=document.createElement('button');
  button.type='button';
  button.className='btn panel-size';
  button.dataset.resize=id;
  panel.append(button);
}

function markLayout(){
  for(const button of moveBar.querySelectorAll('[data-layout]'))button.setAttribute('aria-pressed',String(button.dataset.layout===layoutName(preferences.fightLayout)));
  const layout=layoutNow(),share=boardShare();
  for(const [id,panel] of Object.entries(fightPanels)){
    const small=isSmall(findPanel(layout,id).part),button=panel.querySelector('.panel-size');
    button.textContent=small?'Make big':'Make small';
    button.setAttribute('aria-label',`${PANELS[id]}: ${button.textContent.toLowerCase()}`);
  }
  moveBar.querySelector('output').value=share+'%';
  for(const button of moveBar.querySelectorAll('[data-step]'))button.disabled=!nextBoard(button);
}
function changeLayout(layout){
  if(layoutText(layout)===layoutText(layoutNow()))return;
  chooseLayout(layoutText(layout));
  markLayout();
}
const nextBoard=button=>{const steps=stepsNow();return steps[steps.indexOf(boardShare())+Number(button.dataset.step)];};
function chooseBoard(share){
  if(share===preferences.boardSize||!BOARD_SIZES.includes(share))return;
  preferences.boardSize=share;
  savePreferences();
  markLayout();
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
  if(button.dataset.step)chooseBoard(nextBoard(button));
  else if(button.dataset.layout)chooseLayout(button.dataset.layout);
  else stopMoving();
  markLayout();
});

// Where a panel dropped at this point would go: the zone, and the panel it would stand before or beside.
const BESIDE=.3;   // the outer part of a panel that means "next to this one"
function dropSpot(panel,{clientX:x,clientY:y}){
  const board=boardElement.getBoundingClientRect(),strip=zoneBoxes.below.getBoundingClientRect();
  const low=y>Math.min(strip.top,innerHeight-60*uiScale);
  const zone=low?'below':x<board.left?'left':x>board.right?'right':y>board.bottom-board.height*.25?'below':'';
  if(!zone)return null;
  const rows=layoutNow()[zone].map(row=>row.map(panelId).filter(id=>id!==panel)).filter(row=>row.length);
  for(const row of rows){
    const box=fightPanels[row[0]].parentElement.parentElement.getBoundingClientRect();
    if(zone==='below'){
      if(x<box.left+box.width/2)return {zone,before:row[0]};
      continue;
    }
    if(y>box.bottom)continue;
    const across=(x-box.left)/box.width;
    if(row.length===1&&y>box.top&&(across<BESIDE||across>1-BESIDE))return {zone,before:null,beside:row[0],after:across>.5};
    if(y<box.top+box.height/2)return {zone,before:row[0]};
  }
  return {zone,before:null};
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
  const rowOf=id=>fightPanels[id].closest('.panel-row');
  if(spot.beside)rowOf(spot.beside)[spot.after?'append':'prepend'](dropLine);
  else zoneBoxes[spot.zone].insertBefore(dropLine,spot.before?rowOf(spot.before):null);
}
function endPanelDrag(event){
  if(!panelDrag||event&&event.pointerId!==panelDrag.pointer)return;
  const {panel,spot,moved}=panelDrag,element=fightPanels[panel];
  panelDrag=null;
  element.classList.remove('dragged');
  element.style.transform='';
  dropLine.remove();
  if(event?.type!=='pointerup'||!moved||!spot)return;
  changeLayout(movedPanel(layoutNow(),panel,spot.zone,spot.before,spot.beside,spot.after));
  playSound('guard');
}
fightScreen.addEventListener('pointerdown',event=>{
  const element=event.target.closest('[data-panel-id]');
  if(!movingPanels||!element||event.button||panelDrag||event.target.closest('.panel-size'))return;
  event.preventDefault();
  panelDrag={panel:element.dataset.panelId,pointer:event.pointerId,start:{clientX:event.clientX,clientY:event.clientY}};
});
document.addEventListener('pointermove',movePanelDrag);
document.addEventListener('pointerup',endPanelDrag);
document.addEventListener('pointercancel',endPanelDrag);
// While panels are moved, nothing else in the fight can be pressed.
fightScreen.addEventListener('click',event=>{
  if(event.detail===3&&event.target.closest('.card-title'))startMoving();
  if(!movingPanels||event.target.closest('#move-bar,.top-bar'))return;
  event.stopPropagation();
  event.preventDefault();
  const panel=event.target.closest('.panel-size')?.dataset.resize;
  if(!panel)return;
  changeLayout(resizedPanel(layoutNow(),panel));
  fightPanels[panel].querySelector('.panel-size').focus({preventScroll:true});
},true);
// Arrow keys move the chosen panel. Up and down change its place, left and right its side.
fightScreen.addEventListener('keydown',event=>{
  if(!movingPanels)return;
  const panel=document.activeElement?.dataset.panelId;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();stopMoving();return;}
  if(!panel||!event.key.startsWith('Arrow'))return;
  event.preventDefault();
  const layout=layoutNow(),{zone,row}=findPanel(layout,panel),flat=zone==='below';
  const neighbor=step=>layout[zone][row+step]?.map(panelId)[0]??null;
  let next=layout;
  if(event.key===(flat?'ArrowLeft':'ArrowUp'))next=row>0?movedPanel(layout,panel,zone,neighbor(-1)):flat?movedPanel(layout,panel,'left'):layout;
  else if(event.key===(flat?'ArrowRight':'ArrowDown'))next=row<layout[zone].length-1?movedPanel(layout,panel,zone,neighbor(2)):movedPanel(layout,panel,flat?'right':'below');
  else if(!flat)next=movedPanel(layout,panel,event.key==='ArrowLeft'?'left':'right');
  changeLayout(next);
  fightPanels[panel].focus({preventScroll:true});
});

// ── THE SIZE OF THE BOARD ────────────────────────────
// The four corners of the frame can be dragged at any time. The board jumps from step to step.
const corners=document.createElement('div');
corners.id='board-corners';
corners.innerHTML=['tl','tr','bl','br'].map(corner=>`<i data-corner="${corner}" data-tip="Board size|Drag to make the board bigger or smaller."></i>`).join('');
boardElement.after(corners);
let cornerDrag=null;
corners.addEventListener('pointerdown',event=>{
  const corner=event.target.dataset.corner;
  if(!corner||event.button||cornerDrag||inTutorial||!canMovePanels()||resolving||transitioning)return;
  event.preventDefault();
  hideTip();
  event.target.setPointerCapture(event.pointerId);
  const {left,right,top,bottom}=boardElement.getBoundingClientRect();
  const layout=layoutNow();
  cornerDrag={pointer:event.pointerId,x:event.clientX,y:event.clientY,wide:right-left,
    across:corner.endsWith('r')?1:-1,down:corner.startsWith('b')?1:-1,
    sizes:stepsNow().map(share=>[share,fitFight(viewWidth(),viewHeight(),layout,share,COLS,ROWS).board*uiScale])};
  fightScreen.classList.add('sizing-board');
});
corners.addEventListener('pointermove',event=>{
  if(event.pointerId!==cornerDrag?.pointer)return;
  const {x,y,wide,across,down,sizes}=cornerDrag;
  // The board stays in the middle, so a corner moves half as far to the side as the board grows.
  const byWidth=(event.clientX-x)*across*2,byHeight=(event.clientY-y)*down;
  const goal=wide+(Math.abs(byWidth)>Math.abs(byHeight)?byWidth:byHeight);
  chooseBoard(sizes.reduce((best,size)=>Math.abs(size[1]-goal)<Math.abs(best[1]-goal)?size:best)[0]);
});
function endCorner(event){
  if(event.pointerId!==cornerDrag?.pointer)return;
  cornerDrag=null;
  fightScreen.classList.remove('sizing-board');
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])corners.addEventListener(type,endCorner);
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
