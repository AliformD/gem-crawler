'use strict';
// ═══════════════════════════════════════════════════════
//  TUTORIAL: HOW IT RUNS
// ═══════════════════════════════════════════════════════
// The tutorial plays on the real screens with the real rules, but with a save of its
// own that is thrown away, so nothing in here can change the player's game.
// What it says is in tutorial-lessons.js, and the boards are in tutorial-boards.js.
//
// A step is one text and what the player has to do. It can have:
//   say     the text, or a function that returns it
//   board   the board to put on the screen first, from LESSON_BOARDS
//   swap    true: the player makes the swap of that board
//   press   what to click, as a selector or a function that finds it
//   show    what to point at while there is nothing to click
//   lit     squares to point at, as [row, column]
//   before  runs when the step begins
//   done    must be true before the step ends
//
// In a free step the player chooses what to do. The box offers "Show me" for who is stuck.
//   free    what may be used, as a selector or a function that gets the element
//   done    when the step is over
//   have,of how far the player is, and how far to go
//   calm    true: the enemy waits, so there is time to try things
//   help    what "Show me" points at: {cells} on the board or {find}, see findAll
//   keep    what the box must not cover. Without it, that is the board
// A step with nothing to swap or press has a Next button. `button` gives it another name.
let tutorial=null;   // {kept, chapter, step, moving, box, quit} while it is open

const findAll=target=>!target?[]:typeof target==='function'?[target()].flat().filter(Boolean):[...document.querySelectorAll(target)];
const stepCells=()=>{
  const {step,board:name}=tutorial;
  return step?.swap?LESSON_BOARDS[name].swap:step?.lit??[];
};
const freeOnBoard=step=>typeof step.free==='string'&&step.free.includes('#board');
// How often something happened since the step began.
const sinceStart=stat=>(runStats[stat]||0)-(tutorial.from[stat]||0);
const isTutorialBusy=()=>resolving||tutorial.moving&&transitioning&&!tutorial.won;

// ── OPEN AND CLOSE ───────────────────────────────────
function showTutorialMenu(){
  const done=profile.lessons??[],list=menuElement('tutorial-list');
  list.replaceChildren(...LESSONS.map(({id,name,about},index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML=`<b>${index+1}</b><span><strong>${name}</strong><small>${about}</small></span><i>${done.includes(id)?'✓':''}</i>`;
    if(done.includes(id))button.setAttribute('aria-label',`${name}, done`);
    button.onclick=()=>{
      menuElement('tutorial-menu').close();
      startTutorial(index);
    };
    return button;
  }));
  menuElement('tutorial-menu').showModal();
  // Start where the player stopped.
  (list.children[LESSONS.findIndex(({id})=>!done.includes(id))]??list.firstChild).focus();
}

async function startTutorial(first=0){
  const box=document.createElement('section');
  box.id='coach';
  box.setAttribute('aria-label','Tutorial');
  const mine=tutorial={kept:{profile,classKey},box};
  inTutorial=true;
  placePanels();
  profile=freshProfile();
  daily='';
  runSeed='tutorial';
  world=1;
  mapData=null;   // a run the player left is not part of a lesson
  for(const [type,guard] of TUTORIAL_GUARDS)addEventListener(type,guard,true);
  titleScreen.classList.remove('active');
  requestAnimationFrame(watchTutorial);
  for(let index=first;index<LESSONS.length;index++){
    const chapter=LESSONS[index];
    tutorial.chapter=chapter;
    chapter.start();
    for(const step of chapter.steps){
      if(step.when&&!step.when())continue;
      await playStep(step);
      if(tutorial!==mine)return;
    }
    keepLesson(chapter.id);
  }
  leaveTutorial(true);
}
// A finished chapter is written to the player's own save right away.
function keepLesson(id){
  const practice=profile;
  profile=tutorial.kept.profile;
  inTutorial=false;
  if(!profile.lessons?.includes(id))profile.lessons=[...profile.lessons??[],id];
  saveMeta();
  inTutorial=true;
  profile=practice;
}
function leaveTutorial(finished=false){
  const {kept,box}=tutorial;
  for(const [type,guard] of TUTORIAL_GUARDS)removeEventListener(type,guard,true);
  for(const step of [...pendingSteps])cancelStep(step);
  clearTimeout(stuckTimer);
  box.remove();
  unmark();
  tutorial=null;
  resolving=transitioning=false;
  waitingGems=null;
  selected=null;
  mapData=enemy=null;
  if(campBox.open)closeCamp();
  profile=kept.profile;
  classKey=kept.classKey;
  gcMeta=loadMeta();
  inTutorial=false;
  placePanels();
  overlayMode='';
  menuElement('overlay').style.display='none';
  for(const id of ['screen-game','screen-map'])menuElement(id).classList.remove('active');
  hideTip();
  returnToTitle(finished?'heroes':'play');
  syncDialogs();
  scrollTo(0,0);
  if(!finished)menuElement('open-tutorial').focus({preventScroll:true});
}
async function askToLeave(){
  if(menuElement('ask-menu').open||!await ask('Quit the tutorial?','Quit')||!tutorial)return;
  leaveTutorial();
}

// ── ONE STEP ─────────────────────────────────────────
function playStep(step){
  return new Promise(finish=>{
    unmark();
    Object.assign(tutorial,{step,finish,moving:false,clicked:false,placed:null,help:null,acted:false,from:{...runStats}});
    step.before?.();
    if(step.board)layLesson(step.board);
    if(step.swap){
      [cursorRow,cursorCol]=LESSON_BOARDS[tutorial.board].swap[0];
      tutorial.partners=swapPartners();
    }else if(step.free)[cursorRow,cursorCol]=[ROWS/2,COLS/2];
    writeCoach();
  });
}
function endStep(){
  const {finish}=tutorial;
  tutorial.finish=null;
  finish?.();
}
function layLesson(name){
  const {rows,above,shiny}=LESSON_BOARDS[name];
  tutorial.board=name;
  board=rows.map(row=>[...row]);
  if(shiny)board[shiny[0]][shiny[1]]+=SHINE;
  waitingGems=board[0].map((_,c)=>above.map(row=>row[c]));
  openDice(`lesson ${name}`);
  squares={};
  selected=null;
  movesLeft=tutorial.step?.moves??3;
  renderAll();
  setTurn('your');
  boardElement.classList.add('dealt');
  setTimeout(()=>boardElement.classList.remove('dealt'),500);
}

// A board for a free step. Only the `kinds` of gems named here are on it and fall in later.
const FALLING=60;   // gems that wait above each column
function layFree(kinds,ready=()=>true){
  openDice(`lesson free ${kinds}`);
  const gem=()=>pickOne([...kinds],gemChance),bare=()=>pickOne([...'RGBYP'],gemChance);
  squares={};
  selected=null;
  waitingGems=null;
  for(let tries=0;tries<60;tries++){
    board=Array.from({length:ROWS},()=>Array.from({length:COLS},gem));
    for(let stale=findMatches();stale.length;stale=findMatches())for(const [r,c] of stale)board[r][c]=bare();
    if(hasLegalSwap(1)&&ready())break;
  }
  waitingGems=board[0].map(()=>Array.from({length:FALLING},gem));
  combo=0;
  movesLeft=3;
  enemy.hp=enemy.maxHp;
  updateComboBadge();
  renderAll();
  setTurn('your');
}

const stepText=({say})=>typeof say==='function'?say():say;
const tallyHtml=({have,of})=>{
  const now=Math.min(of,Math.floor(have()));
  return `<span aria-label="${now} of ${of}">${'●'.repeat(now)}${'○'.repeat(of-now)}</span>`;
};
// In a free step the text and the count change while the player is busy.
function updateCoach(){
  const {box,step}=tutorial,parts={'.say':stepText(step),...(step.of?{'.tally':tallyHtml(step)}:{})};
  for(const [part,html] of Object.entries(parts)){
    const element=box.querySelector(part);
    if(element.drawn===html)continue;
    element.drawn=html;
    element.innerHTML=html;
  }
}
function showHelp(){
  tutorial.help=tutorial.step.help();
}

function writeCoach(){
  const {box,step,chapter}=tutorial;
  const text=stepText(step);
  const waits=step.swap||step.press||step.free;
  const steps=chapter.steps.filter(item=>item===step||!item.when||item.when());
  box.innerHTML=`<header><strong>${chapter.name}</strong><button type="button" class="leave">Quit</button></header>
    <progress max="${steps.length}" value="${steps.indexOf(step)+1}" aria-label="Progress"></progress>
    <div class="say" role="status">${text}</div>
    ${step.free?`<div class="try">${step.of?'<div class="tally" role="status"></div>':''}<button type="button" class="help">Show me</button></div>`:''}
    ${waits?'':`<button type="button" class="next">${step.button??'Next'}</button>`}`;
  box.classList.toggle('free',!!step.free);
  if(step.free){
    box.querySelector('.help').onclick=showHelp;
    updateCoach();
  }
  box.querySelector('.leave').onclick=askToLeave;
  const next=box.querySelector('.next');
  if(next)next.onclick=endStep;
}

// ── POINTING ─────────────────────────────────────────
function unmark(){
  for(const element of document.querySelectorAll('.coached'))element.classList.remove('coached');
  for(const gem of boardElement.querySelectorAll('.partner'))gem.classList.remove('partner');
  boardElement.classList.remove('lesson');
}
// The other gems of the shape a swap makes, or the ones the board itself points out.
function swapPartners(){
  const {swap,look}=LESSON_BOARDS[tutorial.board];
  const trade=()=>{const [[a,b],[c,d]]=swap;[board[a][b],board[c][d]]=[board[c][d],board[a][b]];};
  trade();
  const cells=look??uniqueCells(findTriggeredGroups(new Set(swap.map(String))));
  trade();
  return cells.map(([r,c])=>`cell-${r}-${c}`);
}
function markStep(){
  const {step,moving,help}=tutorial,cells=moving?[]:help?.cells??stepCells();
  boardElement.classList.toggle('lesson',cells.length>0&&!step.free);
  // The gems that will clear stay bright, so the player sees what the swap completes.
  const partners=new Set(step.swap&&!moving?tutorial.partners:[]);
  for(const gem of boardElement.querySelectorAll('.gem'))gem.classList.toggle('partner',partners.has(gem.id));
  const wanted=new Set(moving?[]:[...findAll(help?.find??step.press??step.show),...cells.map(([r,c])=>menuElement(`cell-${r}-${c}`))]);
  for(const element of document.querySelectorAll('.coached'))if(!wanted.has(element))element.classList.remove('coached');
  for(const element of wanted)element?.classList.add('coached');
}
// What the box must not cover.
function stepArea(){
  const {step}=tutorial;
  const spots=[...findAll(step.press??step.show??step.keep),...step.swap||step.lit||step.free&&!step.keep?[boardElement]:[]].filter(isShown);
  if(!spots.length)return null;
  const boxes=spots.map(element=>boxOnPage(element));
  const left=Math.min(...boxes.map(box=>box.left)),top=Math.min(...boxes.map(box=>box.top));
  return {first:spots[0],left,top,right:Math.max(...boxes.map(box=>box.right)),bottom:Math.max(...boxes.map(box=>box.bottom))};
}
const COACH_GAP=14;
function scrollBox(element){
  for(let box=element.parentElement;box&&box!==document.body;box=box.parentElement)
    if(box.scrollHeight>box.clientHeight+2&&/auto|scroll/.test(getComputedStyle(box).overflowY))return box;
  return document.scrollingElement;
}
function placeCoach(layer){
  const {box}=tutorial;
  if(box.parentElement!==layer)layer.append(box);
  const fight=fightLayer(layer);
  let area=stepArea()??(fight?boxOnPage(boardElement):null);
  const wide=viewWidth()>=900;
  const {offsetWidth:width,offsetHeight:height}=box;
  if(area){
    // Bring the spot into view, on a phone above the box.
    const room=viewHeight()-(wide?0:height+COACH_GAP*2),tall=area.bottom-area.top;
    const goal=Math.max(wide?COACH_GAP:70,(room-tall)/2);
    const fixed=area.first?.closest('#map-look,.up-bar');   // a panel at the bottom of the screen stays where it is
    const whole=tutorial.step.free&&tall>viewHeight();   // it can't be shown at once, so the player scrolls
    if(!fixed&&!whole&&(area.top<goal&&area.top<70||area.bottom>room-COACH_GAP)){
      const scroller=scrollBox(area.first??boardElement);   // only the page itself scrolls in screen pixels
      scroller.scrollBy({top:(area.top-goal)*(scroller===document.scrollingElement?uiScale:1),behavior:'instant'});
      area=stepArea()??boxOnPage(boardElement);
    }
  }
  const middle=(low,high,size,limit)=>Math.max(COACH_GAP,Math.min((low+high-size)/2,limit-size-COACH_GAP));
  const at=area??{left:viewWidth()/2,right:viewWidth()/2,top:viewHeight()/2,bottom:viewHeight()/2};
  const across=middle(at.left,at.right,width,viewWidth()),down=middle(at.top,at.bottom,height,viewHeight());
  const low={left:across,top:viewHeight()-height-COACH_GAP},high={left:across,top:COACH_GAP};
  const places=!area?[{left:across,top:down}]:wide?[{left:Math.min(area.right+COACH_GAP*2,viewWidth()-width-COACH_GAP),top:down},
    {left:Math.max(COACH_GAP,area.left-width-COACH_GAP*2),top:down},low,high]:[low,high];
  // In a fight there is a free place beside the board, over the battle log.
  if(fight&&wide){
    const side=boxOnPage(boardElement);
    places.unshift({left:Math.min(side.right+COACH_GAP*2,viewWidth()-width-COACH_GAP),top:middle(side.top,side.bottom,height,viewHeight())});
  }
  const covers=({left,top},spot)=>!spot?0:Math.max(0,Math.min(left+width,spot.right)-Math.max(left,spot.left))*Math.max(0,Math.min(top+height,spot.bottom)-Math.max(top,spot.top));
  // In a free step each part counts alone, so the box may stand in a gap between them.
  const parts=tutorial.step.free?findAll(tutorial.step.keep).filter(isShown).map(part=>boxOnPage(part)):[];
  if(parts.length&&wide){
    const right=viewWidth()-width-COACH_GAP;
    places.push({left:right,top:down},{left:right,top:low.top},{left:COACH_GAP,top:low.top});
  }
  const hides=place=>(parts.length?parts.reduce((sum,part)=>sum+covers(place,part),0):covers(place,area))*10+(fight&&wide?covers(place,boxOnPage(boardElement)):0);
  const best=places.reduce((one,other)=>hides(other)<hides(one)?other:one);
  box.style.left=best.left+'px';
  box.style.top=best.top+'px';
}

// Runs before every picture the browser draws. The board and the hand are drawn again
// and again, so the marks have to be put back each time.
function watchTutorial(){
  if(!tutorial)return;
  requestAnimationFrame(watchTutorial);
  if(menuElement('ask-menu').open||!tutorial.finish)return;
  const {step,box}=tutorial;
  if(tutorial.clicked&&step.swap&&resolving)tutorial.moving=true;
  box.classList.toggle('busy',tutorial.moving);
  if(step.free){
    if(resolving){
      tutorial.help=null;
      tutorial.acted=true;
    }else if(step.calm)movesLeft=3;
    updateCoach();
  }
  box.classList.toggle('slim',!!step.free&&tutorial.acted);
  markStep();
  const layer=padLayer(),place=`${layer.id} ${innerWidth} ${innerHeight} ${menuElement('map-look').hidden} ${menuElement('camp-info').hidden} ${box.classList.contains('slim')} ${findAll(step.keep)[0]?.id}`;
  if(tutorial.placed!==place){
    placeCoach(layer);
    tutorial.placed=place;
    const next=box.querySelector('.next');
    if(next)next.focus({preventScroll:true});
    else if(padOn)highlight(findAll(step.press)[0]??(step.keep?findAll(step.keep).flatMap(part=>part.matches('button')?[part]:[...part.querySelectorAll('button')]).find(isShown):null)??boardElement);
    else if(step.swap||freeOnBoard(step)&&!tutorial.acted)boardElement.focus({preventScroll:true});
  }
  if(step.free){
    if(!isTutorialBusy()&&!(transitioning&&!tutorial.won)&&step.done())endStep();
    return;
  }
  if(!tutorial.clicked||isTutorialBusy()||step.swap&&!tutorial.moving||step.done&&!step.done())return;
  endStep();
}

// ── ONLY THE NEXT STEP CAN BE CLICKED ────────────────
function tutorialAllows(element){
  if(!element?.closest)return false;
  if(element.closest('#coach,#ask-menu,#mute,#vol-slider'))return true;
  if(!tutorial.finish||tutorial.moving||resolving)return false;
  const {free}=tutorial.step;
  if(free)return typeof free==='function'?free(element):!!element.closest(free);
  const gem=element.closest('#board .gem');
  if(gem)return !!tutorial.step.swap&&stepCells().some(([r,c])=>gem.id===`cell-${r}-${c}`);
  return findAll(tutorial.step.press).some(target=>target.contains(element));
}
const stopEvent=event=>{event.preventDefault();event.stopImmediatePropagation();};
function guardClick(event){
  if(event.target===campBox&&!event.isTrusted)return;   // the end of a drag in the village
  if(tutorial.finish&&tutorial.step.look?.(event))return;
  if(!tutorialAllows(event.target)){
    stopEvent(event);
    tutorial.box.classList.remove('nudge');
    void tutorial.box.offsetWidth;
    tutorial.box.classList.add('nudge');
  }else if(!event.target.closest('#coach,#ask-menu,.sound-dial'))tutorial.clicked=true;
}
// The village lets the player drag workers, which starts before the click.
function guardPress(event){
  if(event.target.closest?.('#camp-menu')&&!tutorialAllows(event.target))event.stopImmediatePropagation();
}
function guardKey(event){
  if(menuElement('ask-menu').open)return;
  if(event.key==='Escape'){
    stopEvent(event);
    if(!event.repeat)askToLeave();
    return;
  }
  if(event.key==='Tab'||event.key.startsWith('Arrow'))return;
  if(!['Enter',' '].includes(event.key)){event.stopImmediatePropagation();return;}
  const target=event.target===boardElement?menuElement(`cell-${cursorRow}-${cursorCol}`):event.target;
  if(!tutorialAllows(target))stopEvent(event);
  else if(target.closest('#board'))tutorial.clicked=true;
}
const TUTORIAL_GUARDS=[['click',guardClick],['pointerdown',guardPress],['keydown',guardKey]];

// The controller buttons that still work. Back and Menu ask if the player wants to leave.
function pressInTutorial(id){
  if(menuElement('ask-menu').open)return false;
  if(['back','menu'].includes(id))askToLeave();
  return !['pick','info'].includes(id);
}

// ── A FIGHT AND A MAP THAT ARE ALWAYS THE SAME ───────
function freshHeroForLesson(){
  resetRun('warlord');
  for(const id of ['screen-map','screen-title'])menuElement(id).classList.remove('active');
  menuElement('overlay').style.display='none';
  if(campBox.open)campBox.close();
  player={hp:80,maxHp:125,mp:4,maxMp:CLASSES.warlord.mp,xp:0,xpNext:100,level:1,gold:0};
  runStartShards=gcMeta.shards;
  runStartXP=0;
  runShardPay=1;
  shardChange=0;
  campRow=BOSS_ROW;   // the village stands still
  tutorial.won=false;
  mapData={nodes:lessonMap()};
  currentNodeId=mapData.nodes.find(node=>node.here).id;
}
function lessonFight({hp,atk=24,cards=[],deck:pile=[]}){
  freshHeroForLesson();
  menuElement('screen-game').classList.add('active');
  floor=1;
  spawnEnemy('basic',0,'goblin');
  Object.assign(enemy,{hp,maxHp:hp,atk,bolder:0,tip:'No special tricks.'});
  board=LESSON_BOARDS.three.rows.map(row=>[...row]);
  startFightPerks();
  startFightCards();
  hand=cards.map(id=>newCard(id));
  drawPile=pile.map(id=>newCard(id));
  buildBPList();
  renderAll();
}
// Called when the enemy of the last lesson is beaten.
function lessonWon(){
  if(tutorial.step.calm){   // there is more to try, so it gets up again
    enemy.hp=enemy.maxHp;
    resolving=transitioning=false;
    dropGems();
    fillBoard();
    renderAll();
    setTurn('your');
    return;
  }
  playSound('defeat');
  tutorial.won=true;
  resolving=false;
}
// The fight the player plays alone. Here everything is as in a real one.
function ownFight(){
  lessonFight({hp:OWN_FIGHT.hp,atk:OWN_FIGHT.atk,cards:['fireball','war_cry'],deck:['heavy_strike','mend','iron_wall','focus']});
  player.mp=10;
  movesLeft=3;
  waitingGems=null;
  openDice('lesson own fight');
  buildBoard();
  renderAll();
  setTurn('your');
}
// Called when the hero falls in it.
function lessonLost(){
  ownFight();
  tutorial.lost=true;
  tutorial.acted=false;
  tutorial.help=null;
}
// Each square is 'column type exits', and * marks the road the hero came along.
function lessonMap(){
  const nodes=[],foes={basic:0,elite:0};
  LESSON_MAP.forEach((row,layer)=>{
    for(const part of row.split(', ')){
      const [slot,kind,exits]=part.split(' '),type=kind.replace('*','');
      nodes.push({id:nodes.length,layer,slot:Number(slot),type,exits,edges:[],completed:kind.endsWith('*')});
    }
  });
  for(const node of nodes){
    if(node.exits)node.edges=[...node.exits].map(slot=>nodes.find(next=>next.layer===node.layer+1&&next.slot===Number(slot)).id);
    const pool=node.type==='basic'?WORLDS[1].basic:node.type==='elite'?WORLDS[1].strong:null;
    node.foe=node.type==='boss'?WORLDS[1].boss:pool?.[foes[node.type]++%pool.length];
    if(node.foe)node.enemyId=node.foe.id;
  }
  nodes.filter(node=>node.completed).at(-1).here=true;
  return nodes;
}
const lessonNode=type=>mapData.nodes.find(node=>node.type===type&&reachableNodes().includes(node));
