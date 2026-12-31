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
// A step with nothing to swap or press has a Next button. `button` gives it another name.
let tutorial=null;   // {kept, chapter, step, moving, box, quit} while it is open

const findAll=target=>!target?[]:typeof target==='function'?[target()].flat().filter(Boolean):[...document.querySelectorAll(target)];
const stepCells=()=>{
  const {step,board:name}=tutorial;
  return step?.swap?LESSON_BOARDS[name].swap:step?.lit??[];
};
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
  profile=freshProfile();
  daily='';
  runSeed='tutorial';
  world=1;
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
    Object.assign(tutorial,{step,finish,moving:false,clicked:false,placed:null});
    step.before?.();
    if(step.board)layLesson(step.board);
    if(step.swap){
      [cursorRow,cursorCol]=LESSON_BOARDS[tutorial.board].swap[0];
      tutorial.partners=swapPartners();
    }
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

function writeCoach(){
  const {box,step,chapter}=tutorial;
  const text=typeof step.say==='function'?step.say():step.say;
  const waits=step.swap||step.press;
  const steps=chapter.steps.filter(item=>item===step||!item.when||item.when());
  box.innerHTML=`<header><strong>${chapter.name}</strong><button type="button" class="leave">Quit</button></header>
    <progress max="${steps.length}" value="${steps.indexOf(step)+1}" aria-label="Progress"></progress>
    <div class="say" role="status">${text}</div>
    ${waits?'':`<button type="button" class="next">${step.button??'Next'}</button>`}`;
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
  const {step,moving}=tutorial,cells=moving?[]:stepCells();
  boardElement.classList.toggle('lesson',cells.length>0);
  // The gems that will clear stay bright, so the player sees what the swap completes.
  const partners=new Set(step.swap&&!moving?tutorial.partners:[]);
  for(const gem of boardElement.querySelectorAll('.gem'))gem.classList.toggle('partner',partners.has(gem.id));
  const wanted=new Set(moving?[]:[...findAll(step.press??step.show),...cells.map(([r,c])=>menuElement(`cell-${r}-${c}`))]);
  for(const element of document.querySelectorAll('.coached'))if(!wanted.has(element))element.classList.remove('coached');
  for(const element of wanted)element?.classList.add('coached');
}
// What the box must not cover.
function stepArea(){
  const spots=[...findAll(tutorial.step.press??tutorial.step.show),...tutorial.step.swap||tutorial.step.lit?[boardElement]:[]].filter(isShown);
  if(!spots.length)return null;
  const boxes=spots.map(element=>element.getBoundingClientRect());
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
  let area=stepArea()??(fight?boardElement.getBoundingClientRect():null);
  const wide=innerWidth>=900;
  const {offsetWidth:width,offsetHeight:height}=box;
  if(area){
    // Bring the spot into view, on a phone above the box.
    const room=innerHeight-(wide?0:height+COACH_GAP*2),tall=area.bottom-area.top;
    const goal=Math.max(wide?COACH_GAP:70,(room-tall)/2);
    const fixed=area.first?.closest('#map-look,.up-bar');   // a panel at the bottom of the screen stays where it is
    if(!fixed&&(area.top<goal&&area.top<70||area.bottom>room-COACH_GAP)){
      scrollBox(area.first??boardElement).scrollBy({top:area.top-goal,behavior:'instant'});
      area=stepArea()??boardElement.getBoundingClientRect();
    }
  }
  const middle=(low,high,size,limit)=>Math.max(COACH_GAP,Math.min((low+high-size)/2,limit-size-COACH_GAP));
  const at=area??{left:innerWidth/2,right:innerWidth/2,top:innerHeight/2,bottom:innerHeight/2};
  const across=middle(at.left,at.right,width,innerWidth),down=middle(at.top,at.bottom,height,innerHeight);
  const low={left:across,top:innerHeight-height-COACH_GAP},high={left:across,top:COACH_GAP};
  const places=!area?[{left:across,top:down}]:wide?[{left:Math.min(area.right+COACH_GAP*2,innerWidth-width-COACH_GAP),top:down},
    {left:Math.max(COACH_GAP,area.left-width-COACH_GAP*2),top:down},low,high]:[low,high];
  // In a fight there is a free place beside the board, over the battle log.
  if(fight&&wide){
    const side=boardElement.getBoundingClientRect();
    places.unshift({left:Math.min(side.right+COACH_GAP*2,innerWidth-width-COACH_GAP),top:middle(side.top,side.bottom,height,innerHeight)});
  }
  const covers=({left,top},spot)=>!spot?0:Math.max(0,Math.min(left+width,spot.right)-Math.max(left,spot.left))*Math.max(0,Math.min(top+height,spot.bottom)-Math.max(top,spot.top));
  const hides=place=>covers(place,area)*10+(fight&&wide?covers(place,boardElement.getBoundingClientRect()):0);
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
  markStep();
  const layer=padLayer(),place=`${layer.id} ${innerWidth} ${innerHeight} ${menuElement('map-look').hidden}`;
  if(tutorial.placed!==place){
    placeCoach(layer);
    tutorial.placed=place;
    const next=box.querySelector('.next');
    if(next)next.focus({preventScroll:true});
    else if(padOn)highlight(findAll(step.press)[0]??boardElement);
    else if(step.swap)boardElement.focus({preventScroll:true});
  }
  if(!tutorial.clicked||isTutorialBusy()||step.swap&&!tutorial.moving||step.done&&!step.done())return;
  endStep();
}

// ── ONLY THE NEXT STEP CAN BE CLICKED ────────────────
function tutorialAllows(element){
  if(!element?.closest)return false;
  if(element.closest('#coach,#ask-menu,#mute,#vol-slider'))return true;
  if(!tutorial.finish||tutorial.moving||resolving)return false;
  const gem=element.closest('#board .gem');
  if(gem)return !!tutorial.step.swap&&stepCells().some(([r,c])=>gem.id===`cell-${r}-${c}`);
  return findAll(tutorial.step.press).some(target=>target.contains(element));
}
const stopEvent=event=>{event.preventDefault();event.stopImmediatePropagation();};
function guardClick(event){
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
  playSound('defeat');
  tutorial.won=true;
  resolving=false;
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
