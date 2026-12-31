'use strict';
// ═══════════════════════════════════════════════════════
//  DEV MODE: A VILLAGE THAT IS ALREADY UNDER WAY
// ═══════════════════════════════════════════════════════
// What a village usually builds while its Great Hall is at level 1, 2, 3 and so on. A
// name that comes back is one more level. The bot in tools/village-bot.cjs builds in the
// same order, so a village made here looks like one that was played.
const DEV_STAGES=[
  'farm farm sawmill stoneyard lodge',
  'sawmill stoneyard prospector scriptorium pasture lodge',
  'farm farm#2 farm#2 sawmill sawmill#2 stoneyard market workshop pasture smithy infirmary',
  'farm#2 sawmill#2 stoneyard#2 tannery watchtower stables lodge workshop prospector pasture',
  'lodge#2 lodge#2 scriptorium sawmill sawmill#2 stoneyard stoneyard#2 farm farm#2 crystal_spring pasture#2 infirmary',
  'farm#3 farm#3 farm#3 sawmill#2 stoneyard#2 prospector workshop pasture pasture#2 lodge smithy',
  'watchtower stables lodge#2 farm#3 crystal_spring market yard',
  'farm farm#2 farm#3 sawmill stoneyard lodge lodge#2',
  'sawmill#2 stoneyard#2 pasture pasture#2 crystal_spring yard',
  'pasture#2 lodge#2'
].map(stage=>stage.split(' '));

const canRaise=key=>buildingLevel(key)<buildingOf(key).levels.length&&hallFor(key)<=buildingLevel('hall');
// One level more, without the work and the price. A plot is opened when none is free.
function raiseBuilding(key){
  const place=camp();
  if(!canRaise(key))return false;
  if(!place.plots[key]){
    const plot=homePlot(key)||plotsInReach().find(plot=>plot!=='hall'&&!buildingOn(plot));
    if(!plot)return false;
    if(!plotOpen(plot))place.cleared.push(plot);
    place.plots[key]=plot;
  }
  delete place.sites['build:'+key];   // the builders go home, or it would grow twice
  finishBuilding(key);
  return true;
}

// Everything that belongs to the Great Hall's level, and then the next level of the hall.
function advanceVillage(){
  const place=camp(),hall=buildingLevel('hall');
  const wanted=DEV_STAGES.slice(0,hall).flat();
  for(const key of new Set(wanted)){
    const level=wanted.filter(other=>other===key).length;
    while(buildingLevel(key)<level&&raiseBuilding(key));
  }
  raiseBuilding('hall');
  const now=buildingLevel('hall');
  for(const [good,amount] of Object.entries({food:30,wood:40,stone:40,hides:5}))place[good]=Math.max(place[good],amount*now);
  store().gold=Math.max(store().gold,10*now);
  fillWorkers();
}

// New people until the Great Hall is full, and somebody in every seat of the farms and
// yards. The best one for each kind of work goes first and the rest stay free.
function fillWorkers(){
  const place=camp();
  while(place.workers.length<workerRoom())hire(place,freely(newWorker));
  place.helper=true;
  for(const key of Object.keys(place.built)){
    const [id,order]=Object.entries(ORDERS).find(([,order])=>order.crew&&order.at===kindOf(key))||[];
    if(!id)continue;
    const free=place.workers.filter(worker=>!worker.hurt&&!postOf(worker.id))
      .sort((a,b)=>(b.skills[order.skill]||0)-(a.skills[order.skill]||0));
    while(free.length&&(place.sites[key]?.crew.length||0)<KEEPERS[buildingLevel(key)])
      if(!startWork(key,id,free.shift().id))break;
  }
}

function devSupplies(){
  const place=camp();
  for(const good in GOODS)place[good]+=300;
  store().gold+=300;
  for(const key in GEMS)place.gems[key]+=[20,6,3,1][GEMS[key].size-1];
  for(const key in MATERIALS)place[key]+=10;
}

// ── THE PART ABOUT THE VILLAGE IN THE DEV TOOLS ──────
let devBuildings=false;   // is the list of buildings open?
function devVillage(redraw){
  const place=camp(),crew=place.workers;
  const title=document.createElement('h3');
  title.textContent='Village';
  const now=document.createElement('p');
  now.textContent=`Great Hall ${ROMAN[buildingLevel('hall')]} · ${crew.length} of ${workerRoom()} workers · ${crew.filter(({id})=>postOf(id)).length} at work`;
  const forward=devButton('⛺ Move the village forward',()=>{advanceVillage();redraw();},'main');
  const list=document.createElement('details');
  list.innerHTML='<summary>Upgrade one building</summary>';
  list.open=devBuildings;
  list.ontoggle=()=>{devBuildings=list.open;};
  for(const kind of Object.keys(BUILDINGS)){
    const keys=copyKeys(kind),built=keys.filter(buildingLevel);
    const next=keys.find(key=>!buildingLevel(key));
    const shown=[...built,...(next&&(!built.length||hallFor(next)<=buildingLevel('hall'))?[next]:[])];
    for(const key of shown){
      const row=document.createElement('div'),label=document.createElement('span'),level=document.createElement('b');
      const name=buildingOf(key).name+(key===kind?'':' '+key.split('#')[1]);
      row.className='dev-step';
      label.textContent=name;
      level.textContent=buildingLevel(key);
      const plus=devButton('+',()=>{raiseBuilding(key);redraw();});
      plus.setAttribute('aria-label',`Upgrade ${name}`);
      plus.disabled=!canRaise(key);
      if(plus.disabled)label.textContent+=buildingLevel(key)<buildingOf(key).levels.length?` · needs Great Hall ${ROMAN[hallFor(key)]}`:' · highest level';
      row.append(label,level,plus);
      list.append(row);
    }
  }
  return [title,now,forward,
    devButton('👷 Fill all worker spots',()=>{fillWorkers();redraw();}),
    devButton('📦 Add village supplies',()=>{devSupplies();redraw();}),
    list,
    devButton('🔄 Start the village over',()=>{profile.camp=null;redraw();})];
}
