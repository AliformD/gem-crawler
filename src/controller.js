'use strict';
// ═══════════════════════════════════════════════════════
//  CONTROLLER
// ═══════════════════════════════════════════════════════
// The browser has no "button pressed" event for a controller, so this reads it
// once per frame while one is connected. The D-pad or left stick moves a
// highlight, which is the page's normal keyboard focus, and A clicks it.
// The other buttons can be changed by the player, see controller-keys.js.
const PAD={up:12,down:13,west:14,east:15};
const ARROWS={up:'ArrowUp',down:'ArrowDown',west:'ArrowLeft',east:'ArrowRight'};
const REPEAT_WAIT=360,REPEAT_EVERY=95;   // milliseconds, while a direction is held
const SCREEN_WAIT=300;                   // a new screen ignores buttons this long
const page=document.documentElement;

let padOn=false;            // true while the controller was used last
let padRunning=false;
let padHeld=new Set();      // buttons that were down in the previous frame
let padWay='',padNextMove=0;
let padScreen='',padReadyAt=0;
let padSpot=null;           // what was highlighted last, to find it again
let padTipTimer=null;

// ── WHICH SCREEN IS OPEN ─────────────────────────────
const isShown=element=>element.checkVisibility({visibilityProperty:true})&&element.getBoundingClientRect().width>0;
function padLayer(){
  const open=[...document.querySelectorAll('dialog[open]')];
  if(open.length>1)return document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('dialog')||open.at(-1);
  return open[0]||dialogs.find(dialog=>dialog.style.display==='flex')||
    document.querySelector('.color-picker')||document.querySelector('.screen.active');
}
const onBoard=()=>document.activeElement===boardElement;
const fightLayer=layer=>layer?.id==='screen-game';

// Everything the highlight can stand on.
function padTargets(layer){
  const info=campBox.contains(layer)&&!campPart('info').hidden?campPart('info').getBoundingClientRect():null;
  return [...layer.querySelectorAll('button,select,input,[tabindex="0"]')].filter(element=>{
    if(element.disabled||element.id==='vol-slider'||!isShown(element))return false;
    if(element.tabIndex<0&&!element.matches('.map-node,.still'))return false;
    if(element.parentElement.closest('.cc,button'))return false;
    if(inTutorial&&element!==boardElement&&!tutorialAllows(element))return false;
    if(!info||!element.closest('#camp-spots'))return true;
    const box=element.getBoundingClientRect();   // the open card covers some places
    return box.right<info.left||box.left>info.right||box.bottom<info.top||box.top>info.bottom;
  });
}
const middle=box=>({x:box.left+box.width/2,y:box.top+box.height/2});
function boxOf(element){
  if(element!==boardElement)return element.getBoundingClientRect();
  // Leaving the board starts at its edge, beside the chosen gem.
  const board=element.getBoundingClientRect();
  const cell=document.getElementById(`cell-${cursorRow}-${cursorCol}`)?.getBoundingClientRect()||board;
  const side=padWay==='up'||padWay==='down'?cell:board,level=padWay==='up'||padWay==='down'?board:cell;
  return new DOMRect(side.left,level.top,side.width,level.height);
}

// ── THE HIGHLIGHT ────────────────────────────────────
// Screens are often drawn again after a click, which replaces their buttons.
const padName=element=>{
  const {tip,look,...data}=element.dataset;
  return element.tagName+element.id+(Object.keys(data).length?JSON.stringify(data):element.textContent);
};
function highlight(element){
  if(!element)return;
  if(element!==boardElement)element.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  element.focus({preventScroll:true});
  rememberSpot(element);
  clearTimeout(padTipTimer);
  // Scrolling hides tips, so wait until it is over.
  if(element.matches('[data-tip]'))padTipTimer=setTimeout(()=>{
    if(padOn&&document.activeElement===element)showTip(element);
  },120);
}
function rememberSpot(element){
  padSpot={layer:padLayer(),name:padName(element),...middle(element.getBoundingClientRect())};
}
const nearest=(list,{x,y})=>list.map(element=>{
  const spot=middle(element.getBoundingClientRect());
  return {element,far:Math.hypot(spot.x-x,spot.y-y)};
}).sort((a,b)=>a.far-b.far)[0]?.element;

function firstTarget(layer,targets){
  if(fightLayer(layer))return boardElement;
  if(padSpot?.layer===layer){
    const same=targets.filter(element=>padName(element)===padSpot.name);
    return nearest(same.length?same:targets,padSpot);
  }
  const wanted={'screen-map':'.map-node.open','screen-title':'#continue-run,#open-play,#new-run,.cc','camp-menu':'#camp-spots button','overlay':'.reward-card:enabled,.skill-card'}[layer.id];
  return targets.find(element=>wanted&&element.matches(wanted))||targets[0];
}
// Puts the highlight back whenever the page lost it.
function keepHighlight(layer){
  const now=document.activeElement;
  if(now&&now!==document.body&&layer.contains(now)&&isShown(now)&&!now.disabled&&now.tagName!=='DIALOG')return;
  highlight(firstTarget(layer,padTargets(layer)));
}

// ── MOVING ───────────────────────────────────────────
// Looks for the closest target in one direction. Targets off to the side count
// as further away, so the highlight prefers a straight line.
function targetToward(way,from,targets){
  const a=boxOf(from),flat=way==='west'||way==='east',sign=way==='up'||way==='west'?-1:1;
  const [near,far,start,end]=flat?['left','right','top','bottom']:['top','bottom','left','right'];
  let best=null,bestScore=Infinity;
  for(const element of targets){
    if(element===from||from.contains(element))continue;
    const b=element.getBoundingClientRect();
    const forward=((b[near]+b[far])-(a[near]+a[far]))/2*sign;
    const gap=sign>0?b[near]-a[far]:a[near]-b[far];
    if(forward<4||gap<-Math.min(a[far]-a[near],b[far]-b[near])/2)continue;
    const aside=Math.max(0,b[start]-a[end],a[start]-b[end]);
    if(flat&&aside>Math.max(0,gap)*2+40)continue;
    const drift=Math.abs((b[start]+b[end])-(a[start]+a[end]))/2;
    const score=Math.max(0,gap)+aside*2.5+drift*.25;
    if(score<bestScore){bestScore=score;best=element;}
  }
  return best;
}
function changeValue(element,way){
  const step=way==='east'?1:way==='west'?-1:0;
  if(!step)return false;
  if(element.type==='range'){
    const before=element.value;
    element.value=Number(before)+step*5;
    if(element.value===before)return false;
    element.dispatchEvent(new Event('input',{bubbles:true}));
    return true;
  }
  return element.tagName==='SELECT'&&pickOption(element,step,false);
}
function pickOption(select,step,wrap){
  const {options}=select;
  let index=select.selectedIndex;
  for(let tries=0;tries<options.length;tries++){
    index+=step;
    if(wrap)index=(index+options.length)%options.length;
    if(!options[index])return false;
    if(!options[index].disabled)break;
  }
  if(index===select.selectedIndex)return false;
  select.selectedIndex=index;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}
function movePad(way,held){
  const layer=padLayer(),now=document.activeElement;
  hideTip();
  if(onBoard()&&fightLayer(layer)){
    const row=cursorRow+(way==='down')-(way==='up'),col=cursorCol+(way==='east')-(way==='west');
    if(board[row]?.[col]!==undefined){
      boardElement.dispatchEvent(new KeyboardEvent('keydown',{key:ARROWS[way],bubbles:true,cancelable:true}));
      return;
    }
    if(held)return;   // holding a direction stops at the edge of the board
  }
  if(changeValue(now,way))return;
  const next=targetToward(way,now,padTargets(layer));
  if(next)highlight(next);
  else if(way==='up'||way==='down')scrollerFor(now,layer)?.scrollBy({top:way==='up'?-90:90});
}
function scrollerFor(element,layer){
  const canScroll=box=>box.scrollHeight>box.clientHeight+2&&/auto|scroll/.test(getComputedStyle(box).overflowY);
  for(let box=element;box&&box!==document.body;box=box.parentElement)if(canScroll(box))return box;
  return [layer,...layer.querySelectorAll('div,ul')].find(canScroll)||document.scrollingElement;
}

// ── BUTTONS ──────────────────────────────────────────
function pressPick(){
  const now=document.activeElement;
  hideTip();
  if(onBoard()){
    boardElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    return;
  }
  rememberSpot(now);
  if(now.tagName==='SELECT'){pickOption(now,1,true);return;}
  const village=now.matches('#camp-spots [data-post],#camp-crew [data-choose]');
  now.click();
  // A card or power that needs a place on the board leads there.
  if(baState.mode&&fightLayer(padLayer())){highlight(boardElement);return;}
  // In the village, picking a place or a worker leads to the Send button.
  if(village&&campBox.open&&!campPart('info').hidden){
    const card=campPart('info');
    highlight(card.querySelector('.go:enabled,.learn:enabled')||card.querySelector('.hand-pick')||card.querySelector('[data-close]'));
  }
}
// What B would do right now, or nothing.
function backAction(layer=padLayer()){
  if(layer.matches('.color-picker'))return closeColorPicker;
  if(layer===gameMenu&&!menuElement('confirm-leave').hidden)return ()=>showLeavePrompt(false);
  if(layer.tagName==='DIALOG')return ()=>{
    // The same event Escape sends. Some dialogs handle it themselves.
    if(layer.dispatchEvent(new Event('cancel',{cancelable:true})))layer.close();
  };
  if(layer===titleScreen)return canTitleBack()?titleBack:null;
  if(layer.id==='meta-overlay')return ()=>{layer.style.display='none';};
  if(layer.id==='overlay')return ['deck','world','pack'].includes(overlayMode)?()=>menuElement('ov-btn').click():null;
  if(peeking)return endPeek;
  if(!fightLayer(layer))return null;
  if(movingPanels)return stopMoving;
  if(baState.mode==='aim')return cancelAim;
  if(baState.mode)return ()=>{setPowerTarget(null);renderBoard();updateBPUI();};
  if(selected)return ()=>{selected=null;renderBoard();updateUI();};
  return onBoard()?null:()=>highlight(boardElement);
}
// The panels of a fight can stand anywhere, so they are found by their own names.
const FIGHT_AREAS=['.board','#hand','[data-panel-id=powers]',':is([data-panel-id=enemy],[data-panel-id=hero],[data-panel-id=relics])'];
// Tabs on most screens. In a fight: the board, the hand and the powers.
function padStops(layer){
  const targets=padTargets(layer);
  if(!fightLayer(layer)){
    const tabs=targets.filter(element=>element.matches('[role=tab]')),areas=tabs.filter(element=>element.closest('#camp-regions'));
    return areas.length?areas:tabs;
  }
  return [boardElement,...FIGHT_AREAS.slice(1).map(area=>targets.find(element=>element.closest(area)))].filter(Boolean);
}
function switchStop(step){
  const layer=padLayer(),stops=padStops(layer);
  if(stops.length<2)return;
  const fight=fightLayer(layer),area=element=>FIGHT_AREAS.findIndex(name=>element.closest(name));
  const here=stops.findIndex(stop=>fight?area(stop)===area(document.activeElement):stop.getAttribute('aria-selected')==='true');
  const next=stops[(Math.max(0,here)+step+stops.length)%stops.length];
  highlight(next);
  if(!fight)next.click();
}
// Y explains the gem under the highlight, or steps through what a button holds.
function padTips(){
  if(onBoard())return [document.getElementById(`cell-${cursorRow}-${cursorCol}`)].filter(Boolean);
  const now=document.activeElement;
  return now?[now,...now.querySelectorAll('[data-tip]')].filter(element=>element.matches('[data-tip]')):[];
}
let shownTip=null;
function pressInfo(){
  const tips=padTips(),next=tipBox.hidden?0:tips.indexOf(shownTip)+1;
  hideTip();
  shownTip=tips[next];
  if(shownTip)showTip(shownTip);
}
function pressMenu(){
  if(gameMenu.open)closeGameMenu();
  else if(!document.querySelector('dialog[open]'))openGameMenu();
}
function pressPad(button){
  const action=actionFor('pad',button);
  if(!action||inTutorial&&pressInTutorial(action.id))return;
  action.run();
}

// ── THE BUTTON GUIDE ─────────────────────────────────
const guide=document.createElement('div');
guide.id='pad-guide';
guide.setAttribute('aria-hidden','true');
guide.popover='manual';   // a popover also shows above an open dialog
document.body.append(guide);
let padId='';
function drawGuide(layer){
  const now=document.activeElement,keys=[],fight=fightLayer(layer);
  const add=(key,text)=>keys.push(`<span><kbd>${key}</kbd>${text}</span>`);
  const show=(id,text)=>add(padButton(id),text);
  if(now.matches('select,[type=range]'))add('◀ ▶','Change');
  if(!now.matches('[type=range]'))show('pick',onBoard()&&selected?'Swap':'Pick');
  if(backAction(layer))show('back',fight&&(selected||baState.mode)?'Cancel':'Back');
  if(padTips().length)show('info','Info');
  if(fight){
    if(!onBoard())show('board','Board');
    if(!now.closest('#hand')&&hand.length)show('cards','Cards');
    if(!now.closest('#bp-list'))show('powers','Powers');
  }else if(padStops(layer).length>1)add(`${padButton('left')} ${padButton('right')}`,layer===campBox&&campView!=='people'?'Areas':'Tabs');
  if(layer===campBox){
    show('swap',campView==='village'?'Wilds':'Village');
    if(campView!=='people')show('people','Workers');
    show('storage','Storage');
    if(!campPart('trade').hidden)show('trade','Trade');
  }
  if(!openBoxes().length&&!fight){
    const atTitle=layer===titleScreen;
    if(canOpen('village'))show('village','Village');
    if(canOpen('upgrades'))show('upgrades','Upgrades');
    if(atTitle)show('code','Run code');
    show(atTitle?'settings':'menu',atTitle?'Settings':'Menu');
  }else if(fight||layer===gameMenu)show('menu',fight?'Menu':'Close');
  const html=keys.join('');
  if(guide.innerHTML!==html)guide.innerHTML=html;
}
function setPadOn(on){
  if(padOn===on)return;
  padOn=on;
  page.classList.toggle('controller',on);
  padScreen='';
  if(!on){
    clearTimeout(padTipTimer);
    if(guide.matches(':popover-open'))guide.hidePopover();
  }
}

// ── READING THE CONTROLLER ───────────────────────────
function readPads(){
  let pads=[];
  try{pads=[...navigator.getGamepads()].filter(pad=>pad?.connected);}
  catch{/* A page inside another page may not be allowed to. */}
  const down=new Set();
  let x=0,y=0,scroll=0;
  for(const pad of pads){
    pad.buttons.forEach((button,index)=>{if(button.pressed)down.add(index);});
    const [sideways=0,upDown=0,,look=0]=pad.axes;
    if(Math.hypot(sideways,upDown)>Math.hypot(x,y)){x=sideways;y=upDown;}
    if(pad.mapping==='standard'&&Math.abs(look)>Math.abs(scroll))scroll=look;
    if(down.size||Math.hypot(x,y)>.5)padId=pad.id;
  }
  // A held stick may come back a little without letting go.
  const reach=padWay?.4:.6;
  const way=['up','down','west','east'].find(name=>down.has(PAD[name]))||
    (Math.max(Math.abs(x),Math.abs(y))<reach?'':Math.abs(x)>Math.abs(y)?(x>0?'east':'west'):(y>0?'down':'up'));
  return {found:pads.length>0,down,way,scroll:Math.abs(scroll)>.25?scroll:0};
}
function padFrame(time){
  const {found,down,way,scroll}=readPads();
  if(!found){
    padRunning=false;
    padHeld=new Set();
    padWay='';
    setPadOn(false);
    return;
  }
  requestAnimationFrame(padFrame);
  const pressed=[...down].filter(button=>!padHeld.has(button));
  const turned=way!==padWay;
  padHeld=down;
  padWay=way;
  if(!document.hasFocus())return;
  if(pressed.length||way&&turned||scroll){
    restartHint();
    unlockSound();
    startMusic();
    if(!padOn){
      // The first press after a mouse or keyboard only shows the highlight.
      setPadOn(true);
      padNextMove=time+REPEAT_WAIT;
      const layer=padLayer();
      if(layer)keepHighlight(layer);
      pressed.forEach(catchButton);
      return;
    }
  }
  if(!padOn)return;
  let layer=padLayer();
  if(!layer)return;
  const screen=layer.id+layer.className+(layer.id==='overlay'?overlayMode:'')+(layer===titleScreen?layer.dataset.page:'');
  if(screen!==padScreen){
    // Someone still pressing A at the end of a fight must not take a reward.
    padScreen=screen;
    padReadyAt=time+SCREEN_WAIT;
    hideTip();
    if(guide.matches(':popover-open'))guide.hidePopover();
    guide.showPopover();
  }
  keepHighlight(layer);
  if(time>=padReadyAt)for(const button of pressed)if(!catchButton(button))pressPad(button);
  if(listening){guide.innerHTML='';return;}
  if(way&&(turned||time>=padNextMove)){
    movePad(way,!turned);
    padNextMove=time+(turned?REPEAT_WAIT:REPEAT_EVERY);
  }
  layer=padLayer();
  if(!layer)return;
  if(scroll)scrollerFor(document.activeElement,layer)?.scrollBy({top:scroll*16,behavior:'instant'});
  keepHighlight(layer);
  drawGuide(layer);
}
function startPads(){
  if(padRunning)return;
  padRunning=true;
  requestAnimationFrame(padFrame);
}
addEventListener('gamepadconnected',startPads);
if(readPads().found)startPads();

// A real mouse move, touch or key hands control back. Events made by this file are not trusted.
for(const type of ['pointerdown','pointermove','keydown'])document.addEventListener(type,event=>{
  if(event.isTrusted&&(type!=='pointermove'||event.movementX||event.movementY))setPadOn(false);
},true);
