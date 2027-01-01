'use strict';
// ═══════════════════════════════════════════════════════
//  SHORTCUTS AND CHANGING BUTTONS
// ═══════════════════════════════════════════════════════
// Each action has one controller button (a number the browser gives it) and
// maybe one keyboard key. `where` says when it works: always, on the menus and
// map, or in a fight. A menu action and a fight action may share a button.
const ACTIONS=[
  {id:'pick',name:'Pick',where:'always',pad:0,run:pressPick},
  {id:'back',name:'Back',where:'always',pad:1,run:()=>{hideTip();backAction()?.();}},
  {id:'info',name:'Info',where:'always',pad:3,key:'i',run:pressInfo},
  {id:'left',name:'Previous tab or area',where:'always',pad:4,key:'q',run:()=>switchStop(-1)},
  {id:'right',name:'Next tab or area',where:'always',pad:5,key:'e',run:()=>switchStop(1)},
  {id:'menu',name:'Menu',where:'always',pad:9,run:pressMenu},
  {id:'settings',name:'Settings',where:'always',pad:8,key:'o',run:()=>openShortcut('settings')},
  {id:'village',name:'Village',where:'menus',pad:2,key:'v',run:()=>openShortcut('village')},
  {id:'upgrades',name:'Upgrades (title screen)',where:'menus',pad:6,key:'u',run:()=>openShortcut('upgrades')},
  {id:'code',name:'Run code',where:'menus',pad:7,key:'r',run:()=>openShortcut('code')},
  {id:'binder',name:'Card Binder',where:'menus',pad:11,key:'b',run:()=>openShortcut('binder')},
  {id:'swap',name:'Village or Wilds',where:'camp',pad:7,key:'w',run:()=>inCamp(()=>openPage('swap'))},
  {id:'people',name:'Workers',where:'camp',pad:6,key:'c',run:()=>inCamp(()=>openPage(campView==='people'?'back':'people'))},
  {id:'storage',name:'Storage',where:'camp',pad:10,key:'s',run:()=>inCamp(showStore,storeMenu)},
  {id:'trade',name:'Trade',where:'camp',pad:11,key:'t',run:()=>{if(!campPart('trade').hidden)inCamp(showTrade,menuElement('trade-menu'));}},
  {id:'board',name:'Go to the board',where:'fight',pad:6,key:'1',run:()=>jumpTo('board')},
  {id:'cards',name:'Go to your cards',where:'fight',pad:2,key:'2',run:()=>jumpTo('cards')},
  {id:'powers',name:'Go to the board powers',where:'fight',pad:7,key:'3',run:()=>jumpTo('powers')},
  {id:'find',name:'Highlight this kind of gem',where:'fight',pad:10,key:'f',run:()=>toggleFinding()}
];
const GROUPS={always:'Everywhere',menus:'Menus and map',camp:'In the village',fight:'In a fight'};
const BUTTONS_KEY='gc_buttons';
const LAST_BUTTON=11;                       // after these come the D-pad and the brand button
const FIXED_KEYS=['Enter',' ','Tab','Escape','Shift','Control','Alt','AltGraph','Meta','CapsLock','Dead','Process','Unidentified'];
const canBeKey=key=>!FIXED_KEYS.includes(key)&&!key.startsWith('Arrow');

// Two actions that can't share a button.
const meet=(one,other)=>one.where===other.where||one.where==='always'||other.where==='always';
const startButtons=()=>Object.fromEntries(ACTIONS.map(({id,pad,key})=>[id,{pad,key}]));
let bindings=startButtons();
try{
  const saved=JSON.parse(localStorage.getItem(BUTTONS_KEY)||'{}');
  for(const {id,key} of ACTIONS){
    if(Number.isInteger(saved[id]?.pad)&&saved[id].pad>=0&&saved[id].pad<=LAST_BUTTON)bindings[id].pad=saved[id].pad;
    if(key&&typeof saved[id]?.key==='string'&&canBeKey(saved[id].key))bindings[id].key=saved[id].key;
  }
  // An action added after the player chose buttons must not take one of theirs.
  for(const action of ACTIONS)if(Object.keys(saved).length&&!saved[action.id])for(const [kind,free] of
    [['pad',[...Array(LAST_BUTTON+1).keys()]],['key',action.key?[...'fghjklmnxyzabcdeiopqrstuvw']:[]]]){
    const taken=value=>ACTIONS.some(other=>other!==action&&meet(action,other)&&bindings[other.id][kind]===value);
    if(taken(bindings[action.id][kind]))bindings[action.id][kind]=free.find(value=>!taken(value))??bindings[action.id][kind];
  }
}catch{/* Use the starting buttons. */}
function saveButtons(){
  try{localStorage.setItem(BUTTONS_KEY,JSON.stringify(bindings));}
  catch{/* They still work until the game is closed. */}
}

// If the button is taken, the two actions trade, so nothing is ever left without one.
function bind(id,kind,value){
  const action=ACTIONS.find(item=>item.id===id),old=bindings[id][kind];
  if(value===old)return;
  for(const other of ACTIONS)if(other.id!==id&&meet(action,other)&&bindings[other.id][kind]===value){
    bindings[other.id][kind]=old;
    // The old button may now clash with a third action. Give that one the new button.
    for(const third of ACTIONS)if(third.id!==id&&third.id!==other.id&&meet(other,third)&&bindings[third.id][kind]===old)
      bindings[third.id][kind]=value;
  }
  bindings[id][kind]=value;
  saveButtons();
}
// The village has actions of its own, also while a window it opened stands over it.
const campOnTop=()=>campBox.open&&!packing&&openBoxes().every(box=>['camp-menu','store-menu','trade-menu','order-menu'].includes(box.id));
function actionFor(kind,value){
  const places=fightLayer(padLayer())?['fight','always']:campOnTop()?['camp','always','menus']:['always','menus'];
  return places.map(place=>ACTIONS.find(({id,where})=>bindings[id][kind]===value&&where===place)).find(Boolean);
}
// Closes what stands over the village first. The key that opened a window closes it.
function inCamp(show,window){
  const above=openBoxes().filter(box=>box!==campBox);
  for(const box of above)box.close();
  if(!above.includes(window))show();
}
const keyHint=id=>`<kbd class="key-hint">${escapeText(bindings[id].key.toUpperCase())}</kbd>`;

// ── SHORTCUTS ────────────────────────────────────────
const shortcutBox={village:'camp-menu',upgrades:'meta-overlay',settings:'game-menu',code:'code-menu',binder:'binder-menu'};
const LEAVABLE=['camp-menu','meta-overlay','game-menu','code-menu','career-menu','saves-menu','daily-menu','binder-menu'];
const isActive=id=>menuElement(id).classList.contains('active');
function openBoxes(){
  const meta=menuElement('meta-overlay');
  return [...document.querySelectorAll('dialog[open]'),...(meta.tagName!=='DIALOG'&&meta.style.display==='flex'?[meta]:[])];
}
function canOpen(id){
  if(id==='settings')return true;
  const atTitle=isActive('screen-title'),free=menuElement('overlay').style.display!=='flex'&&!peeking;
  if(id==='code')return !atTitle||free;   // during a run the menu shows its code
  return free&&(atTitle||(id==='village'||id==='binder')&&isActive('screen-map'));
}
// Opens a screen from anywhere, or closes it when it is already open.
function openShortcut(id){
  const open=openBoxes(),box=open[0];
  if(!canOpen(id)||open.length>1||box&&!LEAVABLE.includes(box.id))return;
  const inMenu=id==='settings'||id==='code'&&!isActive('screen-title');
  const target=inMenu?'game-menu':shortcutBox[id];
  const tab=id==='settings'?'settings':'build';
  const sameTab=!inMenu||!gameMenu.querySelector(`[data-panel=${tab}]`).hidden;
  hideTip();
  if(box?.id===target&&!sameTab){showMenuTab(tab);return;}
  if(box){
    if(box===gameMenu)closeGameMenu();
    else if(box===campBox)closeCamp();
    else if(box.tagName==='DIALOG')box.close();
    else box.style.display='none';
    if(box.id===target)return;
  }
  if(inMenu){openGameMenu();showMenuTab(tab);}
  else ({village:showCamp,upgrades:showMetaScreen,code:showCodeMenu,binder:showBinder})[id]();
}
function jumpTo(area){
  const targets=padTargets(padLayer());
  const inside=(...places)=>places.map(place=>targets.find(element=>element.closest(place))).find(Boolean);
  highlight(area==='board'?boardElement:area==='cards'?inside('#hand'):inside('#bp-list','#bag'));
}
// The suggested move takes the highlight along. A browser can't move a real mouse.
function snapToHint([row,col]){
  if(!fightLayer(padLayer())||!padOn&&!onBoard())return;
  cursorRow=row;
  cursorCol=col;
  if(onBoard())announceTile();
  else highlight(boardElement);
  padReadyAt=performance.now()+SCREEN_WAIT;   // a press meant for the old place does nothing
}

document.addEventListener('keydown',event=>{
  if(event.repeat||event.defaultPrevented||event.ctrlKey||event.altKey||event.metaKey)return;
  if(event.target.matches?.('textarea,input:not([type=range],[type=checkbox])'))return;
  const action=actionFor('key',keyName(event));
  if(!action&&campOnTop()&&!openBoxes().some(box=>box!==campBox)&&/^[0-9]$/.test(event.key))openAreaNumber(Number(event.key));
  if(!action)return;
  event.preventDefault();   // so the key is not typed into the screen it opens
  action.run();
});
const keyName=({key})=>key.length===1?key.toLowerCase():key;

// ── NAMES OF THE BUTTONS ─────────────────────────────
const PAD_NAMES={
  xbox:['A','B','X','Y','LB','RB','LT','RT','View','☰','L3','R3'],
  sony:['✕','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3'],
  nintendo:['B','A','Y','X','L','R','ZL','ZR','−','+','L3','R3']
};
function padButton(id){
  const brand=/054c|sony|playstation|dualsense|dualshock/i.test(padId)?'sony':/057e|nintendo|joy-con/i.test(padId)?'nintendo':'xbox';
  return PAD_NAMES[brand][bindings[id].pad];
}

// ── THE SCREEN TO CHANGE THEM ────────────────────────
const keysMenu=menuElement('keys-menu');
let listening=null;   // {id,kind} while waiting for a new button or key
function drawButtons(){
  const slot=(id,kind,text)=>{
    const waiting=listening?.id===id&&listening.kind===kind;
    return `<button type="button" data-bind="${id}" data-kind="${kind}" class="${waiting?'waiting':''}" aria-label="${ACTIONS.find(item=>item.id===id).name}, ${kind==='pad'?'controller':'keyboard'}: ${escapeText(text)}">${waiting?'Press…':escapeText(text)}</button>`;
  };
  const fixed={pick:'Enter',back:'Esc',menu:'Esc'};
  menuElement('keys-list').innerHTML=Object.entries(GROUPS).map(([where,title])=>
    `<div class="keys-head"><h3>${title}</h3><span>Controller</span><span>Keyboard</span></div>`+
    ACTIONS.filter(action=>action.where===where).map(({id,name})=>`<div class="keys-row"><span>${name}</span>${slot(id,'pad',padButton(id))}${
      fixed[id]?`<kbd>${fixed[id]}</kbd>`:slot(id,'key',bindings[id].key.length===1?bindings[id].key.toUpperCase():bindings[id].key)}</div>`).join('')).join('');
  menuElement('keys-news').textContent=!listening?'':listening.kind==='key'?'Press a key. Esc cancels.':
    padRunning?'Press a controller button. Esc cancels.':'Connect a controller and press a button on it. Esc cancels.';
}
function listenFor(next){
  const last=next||listening;
  listening=next;
  drawButtons();
  if(last)keysMenu.querySelector(`[data-bind="${last.id}"][data-kind="${last.kind}"]`)?.focus();
}
// Called by the controller for every new press. True means the press is used up.
function catchButton(button){
  if(!listening)return false;
  if(listening.kind==='pad'&&button<=LAST_BUTTON)bind(listening.id,'pad',button);
  else if(listening.kind==='pad')return true;   // the D-pad always moves
  listenFor(null);
  return true;
}
function showButtons(){
  listening=null;
  drawButtons();
  keysMenu.showModal();
}
keysMenu.onclick=event=>{
  const {bind:id,kind}=event.target.closest('button')?.dataset??{};
  if(id)listenFor({id,kind});
  else if(listening)listenFor(null);
};
menuElement('keys-reset').onclick=()=>{bindings=startButtons();saveButtons();drawButtons();};
keysMenu.addEventListener('cancel',event=>{
  if(!listening)return;
  event.preventDefault();
  listenFor(null);
});
// Runs before every other key handler, so the new key does nothing else.
addEventListener('keydown',event=>{
  if(!listening||!event.isTrusted)return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(event.key==='Escape')listenFor(null);
  else if(listening.kind==='key'&&canBeKey(event.key)&&!event.repeat){
    bind(listening.id,'key',keyName(event));
    listenFor(null);
  }
},true);
