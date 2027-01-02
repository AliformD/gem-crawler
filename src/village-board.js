'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: THE SCREEN
// ═══════════════════════════════════════════════════════
// Three pages: the village, the wilds around it and everybody who lives there. One part of
// the village or of the wilds fills the board. "All areas" shows them side by side. The card for what is picked is in village-card.js, the workers in village-crew.js.
const PAGES={village:'Village',wilds:'Wilds',people:'Workers'};
let campView='wilds';                              // village, wilds or people
const campArea={village:'village',wilds:'land'};   // the part shown on each page
let campWorker=null;    // the worker the player chose, or null
let campPick=null;      // key of the spot or building that is picked, "plot:" and a name for an empty plot
let campMoving=null,campFind='';
let campWhy='';         // why the last dragged worker was turned away
const campBox=document.getElementById('camp-menu');
const campPart=id=>document.getElementById('camp-'+id);
const goodName=key=>key==='gold'?'gold':key in GEMS?GEMS[key].name+'s':(GOODS[key]||MATERIALS[key]).toLowerCase();
const upperFirst=text=>text[0].toUpperCase()+text.slice(1);
const PAINTED=['gold','shards','rainbow_setting'];
const stockArt=key=>key in GEMS||key in GOODS||PAINTED.includes(key)?`<i class="goods" data-goods="${key}"></i>`:painted(key);
const priceTag=(cost,paid)=>Object.entries(cost||{}).map(([key,amount])=>
  `<span class="price${paid||inStock(key)>=amount?'':' short'}" title="${goodName(key)}">${stockArt(key)}${amount}</span>`).join('');
const REWARD_ART={gold:'gold',shards:'shards',card:'blueprint',ink:'ink',worker:'worker',loot:'loot',herb:'herb'};
const chanceText=chance=>chance?Math.round(chance*100)+'%':'';
const rewardChip=({kind,amount,color,size,chance},raised)=>`<span class="chip${raised===true?' raised':''}">${stockArt(kind==='gems'?gemKey(color,size):REWARD_ART[kind]||kind)}${ONE_ONLY.includes(kind)?chanceText(chance):amount}</span>`;
// One row of the map is one day for the player.
const daysText=steps=>{const days=mapRows(steps);return days===1?'1 day':days+' days';};
const everyDays=()=>rowsPerStep()===1?'day':rowsPerStep()+' days';
const pips=(rank,top=TOP_RANK)=>`<i class="pips">${'●'.repeat(rank)}${'○'.repeat(top-rank)}</i>`;
// Somebody in bed can go to work at any time.
const freeWorker=worker=>worker&&!worker.hurt&&(!postOf(worker.id)||postOf(worker.id).order==='rest');
// The player may also pick somebody on a spot who has not left yet, and send them elsewhere.
const canSend=worker=>freeWorker(worker)||!!worker&&!worker.hurt&&!!postOf(worker.id)?.type&&!postOf(worker.id).left;
const chosenWorker=()=>camp().workers.find(worker=>worker.id===campWorker);

// ── SPOTS ────────────────────────────────────────────
// Days until a spot is gone: bronze, then orange, then red.
const LEAVES_SOON=5,LEAVES_NOW=2;
const clockSign=`<svg class="art" viewBox="0 0 512 512" aria-hidden="true"><path d="${ICON_SHAPES[ART.time]}"/></svg>`;
const leaveTone=(post,days=mapRows(post.stay))=>days<=LEAVES_NOW?' last':days<=LEAVES_SOON?' soon':'';
const pawn=worker=>`<span class="pawn" data-worker="${worker.id}" title="${worker.name}">${faceArt(worker)}</span>`;
function seatsHtml(post,rules){
  return `<span class="seats">${Array.from({length:Math.max(rules.seats,post.crew.length)},(_,i)=>{
    const worker=post.crew[i]!==undefined&&workerById(post.crew[i]);
    return worker?pawn(worker):`<i class="seat${i<rules.need?'':' extra'}"></i>`;}).join('')}</span>`;
}
const spotArt=post=>post.foe?foeFace(foeOf(post)):painted(post.type);
// How long the work takes, as soon as the group is complete, and how far it is once they left.
function clockHtml(post){
  if(!post.crew.length||postRules(post).stay||!post.left&&!crewReady(post))return '';
  const days=daysText(post.left||postPlan(post,post.crew.map(workerById)).rows);
  return `<span class="clock">${clockSign}<b>${days}${post.left?' left':''}</b>${post.left?`<span class="clock-bar">${Array.from({length:post.rows},(_,i)=>`<i class="${i<post.rows-post.left?'done':''}"></i>`).join('')}</span>`:''}</span>`;
}
const spotFit=(post,worker)=>!canSend(worker)?'':placeProblem(worker,post)?' blocked':worker.skills[postRules(post).skill]?' good':'';
const spotAt=(x,y,layout)=>`left:${x/layout.w*100}%;top:${y/layout.h*100}%`;
// Spots found since the village was last closed. Their numbers only go up.
let campSeen=0;
const isNew=post=>!post.crew.length&&Number(post.key.slice(4))>=campSeen;
function spotHtml(post){
  const rules=postRules(post),rarity=spotRarity(post);
  const lock=rules.needs&&!post.left?`<span class="lock">${Object.entries(rules.needs).map(([skill,rank])=>art('sk_'+skill)+pips(rank,rank)).join('')}</span>`:'';
  // The reward grows with the workers standing here.
  const {gains,risk}=post.plan||postPlan(post,post.crew.map(workerById));
  const chips=gains.map((gain,i)=>rewardChip(gain,gain.amount>post.pay[i].amount||gain.chance>post.pay[i].chance)).join('');
  const danger=rules.tier&&!post.left?`<span class="chip danger">${isDeadly(rules)?painted('kills'):''}${art('hurt')}${Math.round(risk*100)}%</span>`:'';
  const stays=post.crew.length?'':`<span class="stays${leaveTone(post)}">${clockSign}${mapRows(post.stay)}</span>`;
  const lacks=post.crew.length&&!post.left?crewLacks(post):'';
  return `<button type="button" class="spot${rules.tier?' fight':''}${post.left?' away':''}${spotFit(post,chosenWorker())}${campPick===post.key?' picked':''}" data-post="${post.key}" data-rarity="${rarity}" data-land="${camp().lands[post.slot]}" aria-label="${rules.name}, ${RARITY_NAMES[rarity].toLowerCase()}">
    <span class="medal">${spotArt(post)}${lock}${stays}${danger}</span>${rarity||campFind||post.leaving||isNew(post)?`<span class="tags">${campFind?`<em class="where">${regionAt(post.slot).name}</em>`:''}${post.leaving?'<em class="gone">Leaving</em>':isNew(post)?'<em class="new">New</em>':''}${rarity?`<em class="rarity">${RARITY_NAMES[rarity]}</em>`:''}</span>`:''}<strong>${rules.name}</strong>
    <span class="chips">${chips}</span>${seatsHtml(post,rules)}${lacks?`<span class="lacks">Needs ${lacks}</span>`:''}${clockHtml(post)}</button>`;
}

// ── PLOTS AND BUILDINGS ──────────────────────────────
const pickedPlot=()=>campPick?.startsWith('plot:')?campPick.slice(5):null;
const canBuild=key=>buildPrice(key)&&!buildProblem(key);
const growsChip=key=>`<span class="chip">${stockArt(GROWS[kindOf(key)].kind)}+${growsNow(key)}</span>`;
function plotHtml(plot,layout){
  const [x,y]=lotAt(plot,layout),id=buildingOn(plot),target=campMoving&&id!==campMoving&&plot!=='hall';
  if(id)return lotHtml(id,x,y,layout,target);
  const key='plot:'+plot,open=plotOpen(plot),ready=open?unplaced().some(canBuild):canPay(plotPrice());
  return `<button type="button" class="lot-label empty${target?' target':''}${campPick===key?' picked':''}${ready&&!campMoving?' ready':''}" data-post="${key}" style="${spotAt(x,y+16,layout)}">
    <strong>${campMoving?'Move here':open?'Build':`${priceTag(plotPrice())}`}</strong></button>`;
}
function lotHtml(id,x,y,layout,target){
  const site=camp().sites[id],building=buildSite(id),level=buildingLevel(id),kind=kindOf(id);
  const beds=kind==='lodge'&&level?`<span class="chip">${art('energy')}${restPost(id).crew.length} / ${bedCount(id)}</span>`:'';
  const work=beds+[beds?null:site,building].filter(Boolean).map(post=>seatsHtml(post,postRules(post))+clockHtml(post)).join('');
  return `<button type="button" class="lot-label${level?'':' empty'}${target?' target':''}${campMoving===id||campPick===id?' picked':''}${!campMoving&&!building&&canBuild(id)?' ready':''}" data-post="${id}" style="${spotAt(x,y+16,layout)}" aria-label="${BUILDINGS[kind].name}">
    <strong>${BUILDINGS[kind].name}${level>1?` <em>${ROMAN[level]}</em>`:''}</strong>
    ${growsNow(id)?growsChip(id):''}${work}</button>`;
}

// ── FINDING A SPOT ───────────────────────────────────
// Shows only the spots that bring one thing, from all of the wilds at once.
const FINDS={
  food:['Food','food'],wood:['Wood','wood'],stone:['Stone','stone'],ore:['Iron ore','ore'],hides:['Hides','hides'],gems:['Gems','R'],
  gold:['Gold','gold'],shards:['Shards','shards'],special:['Cards, ink and other finds','blueprint'],fight:['Fights','sk_fighting'],rare:['Rare','star']
};
function findMatch(post,find){
  if(find==='fight')return !!JOB_TYPES[post.type].tier;
  if(find==='rare')return spotRarity(post)>1;
  const kinds=post.pay.map(({kind})=>kind);
  if(find==='special')return kinds.some(kind=>ONE_ONLY.includes(kind)&&kind!=='rainbow');
  return kinds.includes(find)||find==='gems'&&kinds.includes('rainbow');
}
function findHtml(){
  if(campView!=='wilds')return '';
  const open=camp().spots.filter(post=>!post.crew.length);
  return `<button type="button" class="find-all" data-find="" aria-pressed="${!campFind}">All</button>`+Object.entries(FINDS).map(([id,[name,face]])=>{
    const found=open.filter(post=>findMatch(post,id)).length;
    return `<button type="button" data-find="${id}" aria-pressed="${campFind===id}" aria-label="${name}: ${found}" data-tip="${name}" ${found||campFind===id?'':'disabled'}>${stockArt(face)}<b>${found}</b></button>`;}).join('');
}

// ── DRAWING THE SCREEN ───────────────────────────────
const pageParts=()=>campView==='village'?DISTRICTS:campView==='wilds'?REGIONS:[];
const partOpen=part=>part.hall<=buildingLevel('hall');
const openParts=()=>pageParts().filter(partOpen);
// The parts on the board now: one, or all of them.
const seesAll=()=>preferences.allAreas&&openParts().length>1;
function shownParts(){
  const open=openParts();
  if(seesAll()||campFind&&campView==='wilds')return open;
  return [open.find(({id})=>id===campArea[campView])||open[0]];
}
// Changes a part of the page only when it looks different, so nothing flickers.
function fill(element,html){
  if(element.drawn===html)return;
  element.drawn=html;
  element.innerHTML=html;
}
// Buttons that open a part. The number says how many spots are open there.
function areaTabs(){
  const parts=pageParts(),place=camp();
  if(openParts().length<2)return '';
  return parts.map((part,index)=>{
    const {id,name,plots,hall}=part;
    if(!partOpen(part))return `<button type="button" disabled>${art('lock')} ${name} <small>Great Hall ${ROMAN[hall]}</small></button>`;
    const spots=plots?[]:place.spots.filter(spot=>regionAt(spot.slot)===part&&!spot.crew.length);
    const best=Math.max(0,...spots.map(spotRarity));
    return `<button type="button" role="tab" data-area="${id}" aria-selected="${!seesAll()&&id===shownParts()[0].id}"><kbd>${index+1}</kbd>${name}${spots.length?` <b data-rarity="${best}">${spots.length}</b>`:''}</button>`;
  }).join('')+`<button type="button" role="tab" data-area="all" aria-selected="${seesAll()}"><kbd>0</kbd><i class="grid-sign" aria-hidden="true"></i>All areas</button>`;
}
function stockHtml(){
  const shown=[...Object.keys(GOODS),...Object.keys(CAMP_COLORS),...bigGems().filter(inStock)];
  const {made,eaten}=foodPlan(),change=Math.round((made-eaten)*10)/10;
  const trend=change?`<small class="${change<0?'less':'more'}">${change>0?'+':'−'}${Math.abs(change)}</small>`:'';
  const tip=key=>upperFirst(goodName(key))+(key==='food'?`|+${made} and −${eaten} every ${everyDays()}`:'');
  return shown.map(key=>`<span class="${inStock(key)?'':'none'}" data-tip="${tip(key)}">${stockArt(key)}<b>${inStock(key)}</b>${key==='food'?trend:''}</span>`).join('')+
    `<span data-tip="Gold in storage">${stockArt('gold')}<b>${store().gold}</b></span>`;
}
let drawnBoard='';
function drawBoard(place,shape){
  const working=Object.fromEntries(Object.keys(place.plots).filter(buildSite).map(key=>[key,'build'])),village=campView==='village';
  const parts=shownParts(),spots=campPart('spots');
  // The paintings only change with the land or the buildings.
  const look=JSON.stringify([campView,shape,place.seed,parts.map(({id})=>id),...(village?[place.built,place.plots,working]:[place.lands,spotCount(place)])]);
  if(look!==drawnBoard){
    drawnBoard=look;
    spots.innerHTML=parts.map(part=>village?villageArea(place,shape,working,part):landArea(place,shape,part)).join('');
  }
  spots.classList.toggle('finding',!village&&!!campFind);
  if(village){
    const layout=BOARD_LAYOUTS[shape];
    for(const part of parts)fill(spots.querySelector(`[data-area=${part.id}] .token`),part.plots.map(plot=>plotHtml(plot,layout)).join('')+(part.id==='village'?trophiesHtml(shape):''));
    fitAreas();
    return;
  }
  for(const element of spots.querySelectorAll('.place')){
    const post=place.spots.find(spot=>spot.slot===Number(element.dataset.slot));
    const shown=post&&(!campFind||findMatch(post,campFind));
    element.classList.toggle('none',!shown);
    fill(element.firstElementChild.nextElementSibling,shown?spotHtml(post):'');
  }
  for(const area of spots.children)area.classList.toggle('none',!!campFind&&!area.querySelector('.place:not(.none)'));
  fitAreas();
}
// ── FILLING THE BOARD ────────────────────────────────
// Finds the columns that make everything as big as it fits. What would get too small to
// read keeps a readable size, and the board scrolls.
const SPOT_SIZE=[250,204],AREA_HEAD=44,AREA_WIDTH=700,SMALLEST={village:.6,wilds:.85};
// The size of one part in a box, and how many spots stand beside each other in it.
function sizeIn(area,width,height){
  if(campView==='village'){
    const {w,h}=BOARD_LAYOUTS[boardShape()];
    return {size:Math.min(width/w,height/h)};
  }
  const count=Math.max(1,area.querySelectorAll('.place:not(.none)').length),most=Math.max(1.15,Math.min(2.8,width/1000));
  let best={size:0};
  for(let columns=1;columns<=count;columns++){
    const size=Math.min(most,width/columns/SPOT_SIZE[0],(height-AREA_HEAD)/Math.ceil(count/columns)/SPOT_SIZE[1]);
    // Of two that fit as well, the one that spreads the spots more evenly.
    const uneven=Math.abs(Math.log(width/columns/(height/Math.ceil(count/columns))/1.25));
    if(size>best.size+.01||size>best.size-.01&&uneven<best.uneven)best={size,columns,uneven};
  }
  return best;
}
function fitAreas(){
  const board=campPart('board'),spots=campPart('spots'),areas=[...spots.children],shape=boardShape(),finding=spots.classList.contains('finding');
  const {clientWidth:wide,clientHeight:high}=board;
  spots.style.cssText='';
  if(finding||!wide)return;
  const small=SMALLEST[campView],inside=columns=>[wide/columns,high/Math.ceil(areas.length/columns)];
  let columns=1,best=0;
  const mostBeside=Math.max(1,Math.min(areas.length,Math.floor(wide/AREA_WIDTH)));
  if(shape==='wide')for(let tried=1;tried<=mostBeside;tried++){
    const size=Math.min(...areas.map(area=>sizeIn(area,...inside(tried)).size));
    if(size>best){best=size;columns=tried;}
  }
  const fits=best>=small;
  if(!fits&&shape==='wide')columns=mostBeside;
  const [width,height]=inside(columns);
  // The last part takes the room that is left beside it.
  const last=(columns-areas.length%columns)%columns+1;
  spots.style.gridTemplateColumns=`repeat(${columns},minmax(0,1fr))`;
  spots.style.minHeight=high+'px';   // rows without a height of their own share what is left
  if(fits||areas.length===1)spots.style.gridAutoRows=`minmax(${Math.floor(height)}px,auto)`;
  for(const area of areas){
    const across=area===areas.at(-1)?last:1,{size,columns:beside}=sizeIn(area,width*across,height),layout=BOARD_LAYOUTS[shape];
    area.style.gridColumn=`span ${across}`;
    if(campView==='village'){
      const drawn=shape==='tall'||size<small?width:size*layout.w;
      area.style.setProperty('--wide',Math.floor(drawn)+'px');
      area.style.setProperty('--unit',drawn/(shape==='tall'?620:layout.w)+'px');
    }else{
      const readable=shape==='wide'&&size>=small;
      area.style.setProperty('--size',readable?size:1);
      area.style.setProperty('--beside',readable?beside:shape==='tall'?2:Math.max(1,Math.floor((width-20)/SPOT_SIZE[0])));
    }
  }
}
addEventListener('resize',()=>{if(campBox.open&&campView!=='people')fitAreas();});
function renderCamp(){
  const place=camp(),shape=boardShape(),board=campPart('board');
  // Drawing again replaces buttons. Whoever uses the keyboard stays where they were.
  const now=document.activeElement,name=campBox.contains(now)&&now!==campBox?padName(now):'';
  campBox.dataset.page=campView;
  for(const button of campBox.querySelectorAll('.camp-tabs [data-view]')){
    const {view}=button.dataset;
    button.setAttribute('aria-selected',String(view===campView));
    fill(button,`<span>${PAGES[view]}</span>${view===campView||campView==='people'&&view!==campBefore?'':keyHint(view==='people'?'people':'swap')}`);
  }
  fill(campPart('stock'),stockHtml());
  const stored=thingsIn(store()).length;
  fill(campPart('store'),`${art('chest')} <span>Storage</span>${stored?` <b>${stored}</b>`:''}${keyHint('storage')}`);
  fill(campPart('close'),`${art('leave')} <span>Leave</span>${keyHint('village')}`);
  const trade=campPart('trade'),deals=typeof tradeNews==='function'?tradeNews():0;
  trade.hidden=typeof showTrade!=='function'||!buildingLevel('market');
  fill(trade,`${stockArt('gold')} <span>Trade</span>${deals?` <b>${deals}</b>`:''}${keyHint('trade')}`);
  const big=campPart('order'),order=typeof orderNow==='function'?orderNow():null;
  big.hidden=!order;
  if(order)fill(big,`${art('order')} <span>Order</span> <b class="${orderFull(order)?'':'waits'}">${orderFull(order)?'!':mapRows(order.left)}</b>`);
  fill(campPart('regions'),areaTabs());
  fill(campPart('find'),findHtml());
  board.hidden=campView==='people';
  campPart('people').hidden=!board.hidden;
  if(!board.hidden)drawBoard(place,shape);
  else fill(campPart('people'),peopleHtml());
  drawCard();
  drawCrew();
  campPart('moving').hidden=!campMoving;
  if(campMoving)fill(campPart('moving'),`Where should the ${buildingOf(campMoving).name} go? <button type="button" data-stay>Cancel</button>`);
  const lines=campWhy?[campWhy]:campNews;
  fill(campPart('news'),lines.length?`<button type="button" class="close" data-news aria-label="Close">×</button><ul>${lines.map(line=>`<li>${line}</li>`).join('')}</ul>`:'');
  if(name&&!campBox.contains(document.activeElement))[...campBox.querySelectorAll('button,select')].find(element=>padName(element)===name&&!element.disabled)?.focus({preventScroll:true});
}
function showCamp(){
  campPick=campMoving=campWorker=null;
  campFind=campWhy='';
  campSheet=false;
  campSeen=camp().seen??camp().nextSpot;
  if(!campBox.open){campBox.showModal();campBox.focus();}
  renderCamp();
  showTop();
}
function closeCamp(){
  const home=sendShortHome();
  campBox.close();
  if(home.length)toast(art('camp'),'Village',home.join(' '));
  campNews=[];
  hideTip();
  if(document.getElementById('screen-map').classList.contains('active'))renderMap();
}
campBox.addEventListener('close',()=>{
  if(!profile.camp)return;
  profile.camp.seen=profile.camp.nextSpot;
  saveMeta();
});
// A run in progress is not touched by the village, so only the save is written.
function campChanged(sound){
  if(sound)playSound(sound);
  saveMeta();
  checkAchievements();
  renderCamp();
}

// ── GOING AROUND ─────────────────────────────────────
let campBefore='wilds';   // the page before the workers
function openPage(view){
  if(!campBox.open)return;
  if(view==='back')view=campBefore;
  if(view==='swap')view=campView==='people'?campBefore:campView==='village'?'wilds':'village';
  if(view!=='people')campBefore=view;
  campView=view;
  campPick=null;
  campSheet=false;
  if(view!=='village')campMoving=null;
  campNews=[];
  renderCamp();
  showTop();
}
function showTop(){
  campPart('board').scrollTop=0;
  // On a phone the names of the areas slide sideways.
  const names=campPart('regions'),now=names.querySelector('[aria-selected=true]');
  if(now)names.scrollLeft=now.offsetLeft-names.offsetLeft-(names.clientWidth-now.offsetWidth)/2;
}
function openAreaNumber(number){
  const part=pageParts()[number-1];
  if(number===0?openParts().length>1:part&&partOpen(part))openArea(number?part.id:'all');
}
// Shows one part, or all of them. The game remembers which way the player likes.
function openArea(id){
  if(preferences.allAreas!==(id==='all')){
    preferences.allAreas=id==='all';
    savePreferences();
  }
  if(id!=='all')campArea[campView]=id;
  campFind='';
  campPick=null;
  renderCamp();
  showTop();
}
// Goes to where a worker is.
function showPost(post){
  const plot=camp().plots[post.key];
  openPage(plot?'village':'wilds');
  campFind='';
  campPick=post.key;
  campArea[campView]=(plot?districtOf(plot):regionAt(post.slot)).id;
  renderCamp();
  showPicked();
}
const pickedElement=()=>[...campPart('spots').querySelectorAll('[data-post]')].find(element=>element.dataset.post===campPick);
// On a phone the card takes the lower half, so what is picked moves up.
function showPicked(){
  const element=pickedElement();
  (element?.closest('.place')||element)?.scrollIntoView({block:boardShape()==='tall'?'start':'nearest'});
}

// ── CLICKS ───────────────────────────────────────────
campBox.onclick=event=>{
  const button=event.target.closest('button');
  if(!button){
    // A press on the land closes the card.
    if(campPick&&event.target.closest('#camp-board')){campPick=null;renderCamp();}
    return;
  }
  if(button.disabled)return;
  hideTip();
  const why=campWhy;
  campWhy='';
  const {view,area,find,choose,by,back,dismiss,post,send,order,build,train,sell,close,plot,move,stay,workshop,talent,news,goto,rest,clear,open,hands,group,sheet,key,forget,trophy,mourn}=button.dataset;
  if(view){openPage(view);playSound('click');return;}
  if(area){openArea(area);playSound('click');return;}
  if(workshop!==undefined){playSound('click');showWorkshop();return;}
  if(goto){playSound('click');showPost(postOf(Number(goto)));return;}
  const worker=by?workerById(Number(by)):chosenWorker();
  let done=true,sound='guard';
  if(find!==undefined){campFind=campFind===find?'':find;campPick=null;sound='click';}
  else if(news!==undefined){if(!why)campNews=[];sound='click';}
  else if(mourn!==undefined){for(const lost of camp().fallen)lost.mourned=true;sound='click';}
  else if(trophy){campPick=campPick==='trophy:'+trophy?null:'trophy:'+trophy;if(profile.trophies?.[trophy])delete profile.trophies[trophy].fresh;sound='click';}
  else if(hands!==undefined){campAllHands=!campAllHands;sound='click';}
  else if(group){crewClosed[group]=!crewClosed[group];sound='click';}
  else if(sheet!==undefined){campSheet=false;if(campView==='people')campWorker=null;sound='click';}
  else if(choose){
    const id=Number(choose);
    campWorker=campWorker===id&&campView!=='people'?null:id;
    campSheet=campView==='people';
    sound='click';
  }
  else if(close!==undefined){campPick=null;sound='click';}
  else if(move){campMoving=move;campPick=null;campNews=[];sound='click';}
  else if(stay!==undefined){campMoving=null;sound='click';}
  else if(post&&campMoving){
    // Pressing the building itself again leaves it where it is.
    const target=post.startsWith('plot:')?post.slice(5):camp().plots[post];
    if(post==='hall')return;
    done=moveBuilding(campMoving,target);
    campMoving=null;
  }
  else if(post){campPick=campPick===post?null:post;campAllHands=false;sound='click';}
  else if(talent)done=pickHomeTalent(talent);
  else if(back){done=takeBack(Number(back));sound='click';}
  else if(dismiss){
    const leaving=workerById(Number(dismiss));
    ask(`Send ${leaving.name} away?`,'Send away').then(yes=>{if(yes){campSheet=false;campChanged(dismissWorker(leaving.id)&&'click');}});
    return;
  }
  else if(rest==='all')done=restTired()>0;
  else if(rest)done=toBed(Number(rest));
  else if(clear)done=clearSpot(clear);
  else if(open)done=openPlot(open);
  else if(send)done=placeWorker(worker.id,send);
  else if(build)done=startBuilding(build,worker.id,plot);
  else if(order)done=order==='rest'?toBed(worker.id,key):startWork(key||ORDERS[order].at,order,worker.id);
  else if(train)done=startTraining(worker.id,train,key);
  else if(forget)done=forgetSkill(worker.id,forget,key);
  else if(sell){done=sellStock(sell,inStock(sell));sound='gold';}
  else return;
  if(done&&(send||build||order||train||forget)){
    campWorker=null;
    // The card stays while more workers fit in.
    const site=send&&postByKey(send);
    if(plot||site&&site.crew.length>=postRules(site).seats)campPick=null;
  }
  campChanged(done&&sound);
  if(post&&campPick)showPicked();
  if(find!==undefined)campPart('board').scrollTop=0;
};
campBox.addEventListener('change',event=>{
  const {sort,skill}=event.target.dataset;
  if(sort!==undefined)peopleSort=event.target.value;
  else if(skill!==undefined)peopleSkill=event.target.value;
  else return;
  renderCamp();
});
campBox.addEventListener('cancel',event=>{
  event.preventDefault();
  if(campPick||campMoving||campSheet){campPick=campMoving=null;campSheet=false;renderCamp();}
  else closeCamp();
});

// ── DRAGGING ─────────────────────────────────────────
let campDrag=null;
function dropWorker(id,target){
  const key=target?.dataset.post;
  if(!key){
    // Dropped away from the board: a worker who has not left comes home.
    return postOf(id)&&takeBack(id);
  }
  if(inns().includes(key))return toBed(id,key);
  const site=postByKey(key);
  if(site){
    const why=!site.crew.includes(id)&&placeProblem(workerById(id),site);
    if(why)campWhy=`${postRules(site).name}: ${why}.`;
    return placeWorker(id,key);
  }
  // A building without work: start the only thing it can do, or show the choices.
  campWorker=id;
  campPick=key;
  if(pickedPlot())return false;
  const kind=kindOf(key),simple=GROWS[kind]&&Object.keys(ORDERS).find(order=>ORDERS[order].at===kind);
  if(!buildingLevel(key))return startBuilding(key,id);
  return simple?startWork(key,simple,id):false;
}
const EDGE=70;   // this close to the edge of the board it scrolls along
function scrollDrag(){
  if(!campDrag?.ghost)return;
  const board=campPart('board'),{top,bottom,left,right}=board.getBoundingClientRect(),{x,y}=campDrag;
  if(x>left&&x<right&&y>top&&y<bottom)board.scrollTop+=y<top+EDGE?-12:y>bottom-EDGE?12:0;
  requestAnimationFrame(scrollDrag);
}
// Shows where the dragged worker can go.
function markDrag(worker){
  for(const spot of campBox.querySelectorAll('[data-post]')){
    const post=postByKey(spot.dataset.post);
    spot.classList.remove('good','blocked');
    if(post)spot.classList.add(placeProblem(worker,post)?'blocked':worker.skills[postRules(post).skill]?'good':'open');
  }
}
// Holding a worker over the name of another area opens it.
const TAB_WAIT=350;
function dragOverTab(tab){
  if(tab===campDrag.tab)return;
  clearTimeout(campDrag.wait);
  campDrag.tab=tab;
  if(tab?.getAttribute('aria-selected')==='false')campDrag.wait=setTimeout(()=>{
    if(!campDrag)return;
    openArea(tab.dataset.area);
    markDrag(workerById(campDrag.id));
    campDrag.tab=null;
  },TAB_WAIT);
}
function moveDrag(event){
  if(!campDrag||event.pointerId!==campDrag.pointer)return;
  const {startX,startY}=campDrag;
  campDrag.x=event.clientX;
  campDrag.y=event.clientY;
  if(!campDrag.ghost){
    if(Math.hypot(event.clientX-startX,event.clientY-startY)<8)return;
    const worker=workerById(campDrag.id);
    campDrag.ghost=document.createElement('div');
    campDrag.ghost.className='pawn drag-pawn';
    campDrag.ghost.innerHTML=faceArt(worker);
    campBox.append(campDrag.ghost);
    campBox.classList.add('dragging');
    markDrag(worker);
    hideTip();
    scrollDrag();
  }
  const spot=pointOnPage(event);
  campDrag.ghost.style.transform=`translate(${spot.x}px,${spot.y}px) translate(-50%,-70%)`;
  const under=document.elementFromPoint(event.clientX,event.clientY),target=under?.closest('#camp-spots [data-post]');
  dragOverTab(under?.closest('#camp-regions [data-area]'));
  if(target!==campDrag.target){
    campDrag.target?.classList.remove('over');
    target?.classList.add('over');
    campDrag.target=target;
  }
}
function endDrag(event){
  if(!campDrag||event.pointerId!==campDrag.pointer)return;
  const {id,ghost,target,wait}=campDrag;
  clearTimeout(wait);
  campDrag=null;
  if(!ghost)return;
  campWhy='';
  ghost.remove();
  campBox.classList.remove('dragging');
  const picked=campPick,done=event.type==='pointerup'&&dropWorker(id,target);
  if(done){campPick=campPick===picked?picked:null;campWorker=null;}
  // The highlights of the drag were put on by hand, so the spots are drawn again.
  for(const element of campPart('spots').querySelectorAll('.token'))element.drawn=null;
  campChanged(done?'guard':'');
  // The click that follows a drag must not also press what is under it.
  campBox.addEventListener('click',stop=>{stop.stopPropagation();stop.preventDefault();},{capture:true,once:true});
  setTimeout(()=>campBox.dispatchEvent(new Event('click')),0);
}
campBox.addEventListener('pointerdown',event=>{
  const holder=event.target.closest('[data-worker]');
  if(!holder||event.button)return;
  const worker=workerById(Number(holder.dataset.worker));
  if(!worker||worker.hurt||postOf(worker.id)?.left)return;
  campDrag={id:worker.id,pointer:event.pointerId,startX:event.clientX,startY:event.clientY};
});
campBox.addEventListener('dragstart',event=>event.preventDefault());
document.addEventListener('pointermove',moveDrag);
document.addEventListener('pointerup',endDrag);
document.addEventListener('pointercancel',endDrag);
matchMedia('(max-width:700px)').addEventListener('change',()=>{if(campBox.open)renderCamp();});
