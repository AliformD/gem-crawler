'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: THE BOARD
// ═══════════════════════════════════════════════════════
// Workers are dragged onto a spot, or tapped first and then sent.
let campView='land',campWorker=null,campPick=null,campMoving=null;
const campBox=document.getElementById('camp-menu');
const campPart=id=>document.getElementById('camp-'+id);
const goodName=key=>key==='gold'?'gold':key in GEMS?GEMS[key].name+'s':(GOODS[key]||MATERIALS[key]).toLowerCase();
const PAINTED=['gold','shards','rainbow_setting'];
const stockArt=key=>key in GEMS||key in GOODS||PAINTED.includes(key)?`<i class="goods" data-goods="${key}"></i>`:painted(key);
const priceTag=(cost,paid)=>Object.entries(cost||{}).map(([key,amount])=>
  `<span class="price${paid||inStock(key)>=amount?'':' short'}" title="${goodName(key)}">${stockArt(key)}${amount}</span>`).join('');
const REWARD_ART={gold:'gold',shards:'shards',card:'blueprint',ink:'ink',worker:'worker',loot:'loot',herb:'herb'};
const chanceText=chance=>chance?Math.round(chance*100)+'%':'';
const rewardChip=({kind,amount,color,size,chance},raised)=>`<span class="chip${raised===true?' raised':''}">${stockArt(kind==='gems'?gemKey(color,size):REWARD_ART[kind]||kind)}${ONE_ONLY.includes(kind)?chanceText(chance):amount}</span>`;
const rewardText=({kind,amount,color,size},foe)=>({card:foe&&RARE_CARDS[foe]&&!hasPlan(RARE_CARDS[foe])?`the blueprint of ${CARDS[RARE_CARDS[foe]].name}`:'a card blueprint',ink:'Arcane Ink',worker:'a new worker',loot:'a rare item',herb:'a Healing Herb',rainbow:'a rainbow gem',gems:kind==='gems'&&gemText(amount,gemKey(color,size))}[kind]||`${amount} ${GOODS[kind]?.toLowerCase()||kind}`);
const rowsText=steps=>{const rows=mapRows(steps);return rows===1?'1 row':rows+' rows';};
const pips=(rank,top=TOP_RANK)=>`<i class="pips">${'●'.repeat(rank)}${'○'.repeat(top-rank)}</i>`;
const skillChip=(skill,rank)=>`<span class="skill" data-rank="${rank}" data-tip="${SKILLS[skill].name}|${RANK_NAMES[rank]}">${art('sk_'+skill)}${pips(rank)}</span>`;
const freeWorker=worker=>worker&&!worker.hurt&&!postOf(worker.id);
const chosenWorker=()=>camp().workers.find(worker=>worker.id===campWorker);

// ── WORKERS ──────────────────────────────────────────
function workerState(worker){
  if(worker.hurt)return `${art('hurt')} Hurt`;
  const post=postOf(worker.id);
  if(!post)return worker.energy?'Free':'Tired';
  const {name,stay}=postRules(post);
  return post.left?`${name} · ${rowsText(post.left)}`:stay?name:crewReady(post)?`${name} · leaving`:`${name} · waiting for help`;
}
function workerCard(worker){
  const chosen=worker.id===campWorker,post=postOf(worker.id),most=maxEnergy(worker);
  return `<div class="worker${chosen?' chosen':''}${worker.hurt?' hurt':post?' busy':''}" data-worker="${worker.id}">
    <button type="button" class="worker-main" data-choose="${worker.id}" aria-pressed="${chosen}">
      <span class="worker-face">${faceArt(worker)}<b>${worker.level}</b></span>
      <span class="worker-text"><strong>${worker.name}</strong>
        <span class="skills">${skillList(worker).map(([skill,rank])=>skillChip(skill,rank)).join('')}</span>
        <span class="energy" aria-label="Energy ${worker.energy} of ${most}">${Array.from({length:most},(_,i)=>`<i class="${i<worker.energy?'on':''}"></i>`).join('')}</span>
        <small>${workerState(worker)}</small></span></button>
    ${chosen?`<div class="worker-more">${worker.quirk?`<p><b>${QUIRKS[worker.quirk].name}.</b> ${QUIRKS[worker.quirk].desc}</p>`:''}
      ${post&&!post.left?`<button type="button" data-back="${worker.id}">Call back</button>`:!post&&camp().workers.length>1?`<button type="button" class="quiet" data-dismiss="${worker.id}">Dismiss</button>`:''}</div>`:''}</div>`;
}

// ── SPOTS ────────────────────────────────────────────
const pawn=worker=>`<span class="pawn" data-worker="${worker.id}" title="${worker.name}">${faceArt(worker)}</span>`;
function seatsHtml(post,rules){
  return `<span class="seats">${Array.from({length:rules.seats},(_,i)=>{
    const worker=post.crew[i]!==undefined&&workerById(post.crew[i]);
    return worker?pawn(worker):`<i class="seat${i<rules.need?'':' extra'}"></i>`;}).join('')}</span>`;
}
const spotArt=post=>post.foe?foeFace(foeOf(post)):painted(post.type);
const clockHtml=post=>post.left?`<span class="clock">${Array.from({length:post.rows},(_,i)=>`<i class="${i<post.rows-post.left?'done':''}"></i>`).join('')}</span>`:'';
const spotFit=(post,worker)=>!freeWorker(worker)?'':placeProblem(worker,post)?' blocked':worker.skills[postRules(post).skill]?' good':'';
const spotAt=(x,y,layout)=>`left:${x/layout.w*100}%;top:${y/layout.h*100}%`;
const LEAVES_SOON=2;
function spotHtml(post,layout){
  const rules=postRules(post),[x,y]=placeAt(post.slot,layout);
  const lock=rules.needs&&!post.left?`<span class="lock">${Object.entries(rules.needs).map(([skill,rank])=>art('sk_'+skill)+pips(rank,rank)).join('')}</span>`:'';
  // The reward grows with the workers standing here.
  const {gains}=post.plan||postPlan(post,post.crew.map(workerById));
  const chips=gains.map((gain,i)=>rewardChip(gain,gain.amount>post.pay[i].amount||gain.chance>post.pay[i].chance)).join('');
  const {risk}=post.plan||postPlan(post,post.crew.map(workerById));
  const danger=rules.tier&&!post.left?`<span class="chip danger">${art('hurt')}${Math.round(risk*100)}%</span>`:'';
  const soon=!post.crew.length&&post.stay<=LEAVES_SOON?`<span class="soon">${art('time')}${mapRows(post.stay)}</span>`:'';
  return `<button type="button" class="spot${post.rare?' rare':''}${rules.tier?' fight':''}${post.left?' away':''}${spotFit(post,chosenWorker())}${campPick===post.key?' picked':''}" data-post="${post.key}" data-land="${camp().lands[post.slot]}"${rules.tier?` data-tier="${rules.tier}"`:''} style="${spotAt(x,y,layout)}" aria-label="${rules.name}">
    <span class="medal">${spotArt(post)}${lock}${soon}${danger}</span><strong>${rules.name}</strong>
    <span class="chips">${chips}</span>${seatsHtml(post,rules)}${clockHtml(post)}</button>`;
}
// An empty plot is picked as "plot:" and its name.
const pickedPlot=()=>campPick?.startsWith('plot:')?campPick.slice(5):null;
const unplaced=()=>Object.keys(BUILDINGS).filter(kind=>!BUILDINGS[kind].hero||isHeroUnlocked(BUILDINGS[kind].hero)).map(nextCopy).filter(Boolean);
const canBuild=id=>buildPrice(id)&&!buildProblem(id);
const growsChip=id=>`<span class="chip">${stockArt(GROWS[kindOf(id)].kind)}+${growsNow(id)}</span>`;
function plotHtml(plot,layout){
  const [x,y]=lotAt(plot,layout),id=buildingOn(plot),target=campMoving&&id!==campMoving&&plot!=='hall';
  if(id)return lotHtml(id,x,y,layout,target);
  const key='plot:'+plot,closed=!plotOpen(plot),ready=!closed&&unplaced().some(canBuild);
  return `<button type="button" class="lot-label empty${target?' target':''}${campPick===key?' picked':''}${ready&&!campMoving?' ready':''}" data-post="${key}" style="${spotAt(x,y+16,layout)}">
    <strong>${closed?`${stockArt('gold')} ${plotPrice(plot)}`:campMoving?'Move here':'Build'}</strong></button>`;
}
function lotHtml(id,x,y,layout,target){
  const site=buildSite(id)||camp().sites[id],level=buildingLevel(id);
  const rules=site&&postRules(site);
  return `<button type="button" class="lot-label${level?'':' empty'}${target?' target':''}${campMoving===id||campPick===id?' picked':''}${!campMoving&&!site&&canBuild(id)?' ready':''}" data-post="${id}" style="${spotAt(x,y+16,layout)}" aria-label="${buildingOf(id).name}">
    <strong>${buildingOf(id).name}${level>1?` <em>${ROMAN[level]}</em>`:''}</strong>
    ${growsNow(id)?growsChip(id):''}${site?seatsHtml(site,rules)+clockHtml(site):''}</button>`;
}

// ── THE CARD FOR WHAT IS PICKED ──────────────────────
function sendButton(worker,problem,data,label){
  return `<button type="button" class="go" ${data} ${worker&&!problem?'':'disabled'}>${worker?problem||`${label} ${worker.name}`:'Pick a worker'}</button>`;
}
function planFacts(plan,rules){
  return `<p class="facts"><span title="Rows">${art('time')} ${rowsText(plan.rows)}</span><span title="Energy">${art('energy')} ${rules.energy}</span>${plan.risk>=.005?`<span title="Chance to get hurt">${art('hurt')} ${Math.round(plan.risk*100)}%</span>`:''}${rules.food?`<span title="Food for each worker">${art('food')} ${rules.food}</span>`:''}</p>`;
}
function skillFacts(rules){
  const needs=Object.entries(rules.needs||{}).filter(([skill,rank])=>skill!==rules.everyone||rank>1).map(([skill,rank])=>`<span class="need">${rules.everyone?'One needs':'Needs'} ${art('sk_'+skill)} ${SKILLS[skill].name}${rank>1?` ${pips(rank,rank)}`:''}</span>`).join('');
  const everyone=rules.everyone?`<span class="need">Everyone needs ${art('sk_'+rules.everyone)} ${SKILLS[rules.everyone].name}</span>`:'';
  return `<p class="facts">${everyone}${needs||everyone?needs:(rules.skill?`<span>${art('sk_'+rules.skill)} ${SKILLS[rules.skill].name} helps</span>`:'')}${rules.need>1?`<span class="need">${art('worker')} At least ${rules.need}</span>`:''}</p>`;
}
function spotInfo(post){
  const rules=postRules(post),worker=freeWorker(chosenWorker())?chosenWorker():null;
  const crew=post.crew.map(workerById);
  const plan=post.plan||postPlan(post,worker&&!placeProblem(worker,post)?[...crew,worker]:crew);
  return `<h3>${spotArt(post)} ${rules.name}</h3><p class="pay">${plan.gains.map(gain=>`<span class="gain">${rewardChip(gain)} ${rewardText(gain,post.foe)}</span>`).join(' ')}</p>
    ${planFacts(plan,rules)}${rules.tier&&!post.left?`<p class="facts"><span class="need">${art('hurt')} No reward if everyone gets hurt</span></p>`:''}${plan.team?`<p class="facts"><span class="team">${art('worker')} +${plan.team}% for working together</span></p>`:''}${skillFacts(rules)}
    ${post.left?`<p>${crew.map(({name})=>name).join(' and ')} will be back in ${rowsText(post.left)}.</p>`:(post.crew.length?'':`<p class="facts"><span>${RARITY_NAMES[rules.rarity]}</span><span>${art('time')} Gone in ${rowsText(post.stay)}</span></p>${post.leaving?'':`<button type="button" class="quiet" data-swap="${post.key}" ${canPay({gold:clearPrice(post)})?'':'disabled'}>Clear this place ${priceTag({gold:clearPrice(post)})}</button>`}`)+sendButton(worker,worker&&placeProblem(worker,post),`data-send="${post.key}"`,'Send')}`;
}
function orderHtml(id,worker,at=ORDERS[id].at){
  const order=ORDERS[id],rules=postRules({order:id,key:at,crew:[]});
  const item=order.item&&ITEMS[order.item];
  const post={key:at,at,order:id,crew:[],left:0};
  const plan=postPlan(post,worker?[worker]:[]);
  const text=item?item.desc():order.makes?materialText(order.makes[1],order.makes[0]):order.text||(order.gear?`+1 ${BOOST_TEXT[order.gear]} for every ${CAMP_COLORS[order.gear]} gem you clear.`:plan.gains.map(rewardText).join(', '));
  const problem=orderProblem(id,post)||(worker?placeProblem(worker,post):'');
  return `<div class="order"><span class="order-art"${order.color?` data-gem="${order.color}"`:''}>${order.face||order.color?stockArt(order.face||order.color):stockArt(order.item||order.gear||order.makes?.[0]||(order.finish&&id)||({rest:'energy',care:'infirmary'}[id]||GROWS[order.at]?.kind||'worker'))}</span>
    <div><strong>${rules.name}</strong>${text?`<p>${text}</p>`:''}${order.stay?'':planFacts(plan,rules)}${rules.needs?skillFacts(rules):''}<p class="facts">${priceTag(order.cost?.())}</p></div>
    ${sendButton(worker,problem,`data-order="${id}" data-at="${at}"`,order.stay?'Send':'Start with')}</div>`;
}
function trainingHtml(worker){
  if(!worker)return `<p class="facts">${priceTag(TRAIN_COST)}</p>${sendButton(null)}`;
  const problem=orderProblem('train')||placeProblem(worker,{key:'yard',order:'train',crew:[],left:0});
  const pick=skill=>`<button type="button" class="learn" data-train="${skill}" ${problem||skillProblem(worker,skill)?'disabled':''}>${art('sk_'+skill)}<span>${SKILLS[skill].name}</span>${pips(Math.min(TOP_RANK,(worker.skills[skill]||0)+1))}</button>`;
  return `<p class="facts"><span>${art('time')} ${rowsText(postRules({key:'yard',order:'train'}).rows)}</span><span>${art('energy')} ${ORDERS.train.energy}</span>${priceTag(TRAIN_COST)}</p>
    ${problem?`<p class="need">${problem}</p>`:''}
    <div class="learn-grid">${Object.keys(SKILLS).map(pick).join('')}</div>
    <p class="facts">Forget a skill ${priceTag(FORGET_COST)}</p>
    <div class="learn-grid">${skillList(worker).map(([skill,rank])=>`<button type="button" class="learn" data-forget="${skill}">${art('sk_'+skill)}<span>${SKILLS[skill].name}</span>${pips(rank)}</button>`).join('')}</div>`;
}
function saleHtml(keys){
  return `<div class="sale">${keys.map(key=>{
    const gold=saleValue(key,inStock(key));
    return `<button type="button" data-sell="${key}" ${gold?'':'disabled'}>${stockArt(key)} Sell ${inStock(key)} <span>${stockArt('gold')} ${gold}</span></button>`;}).join('')}</div>`;
}
// Everything that can still be built, for the plot that was picked.
function plotInfo(plot){
  if(!plotOpen(plot))return `<h3>${art('sk_building')} Empty plot</h3><p class="facts">${priceTag({gold:plotPrice(plot)})}</p><button type="button" class="go" data-clear="${plot}" ${canPay({gold:plotPrice(plot)})?'':'disabled'}>Clear this plot</button>`;
  const worker=freeWorker(chosenWorker())?chosenWorker():null;
  const post=id=>({key:'build:'+id,at:id,order:'build',level:1,crew:[],left:0});
  const [any]=unplaced();
  if(!any)return `<h3>${art('sk_building')} Empty plot</h3>`;
  const rules=postRules(post(any));
  return `<h3>${art('sk_building')} Build here</h3>${planFacts(postPlan(post(any),worker?[worker]:[]),rules)}${skillFacts(rules)}`+unplaced().sort((one,other)=>!!buildProblem(one)-!!buildProblem(other)).map(id=>{
    const price=buildPrice(id),problem=buildProblem(id)||(worker&&placeProblem(worker,post(id)));
    return `<div class="order plan"><i class="plan-art paint-${kindOf(id)}-1"></i><div><strong>${buildingOf(id).name}</strong><p>${buildingOf(id).levels[0].text}</p><p class="facts">${priceTag(price)}</p></div>
      ${sendButton(worker,problem,`data-build="${id}" data-plot="${plot}"`,'Start with')}</div>`;}).join('');
}
// The next level of a building, before the work starts and while it goes on.
function constructionHtml(post,plan,price,paid,button=''){
  const rules=postRules(post);
  return `<div class="order build"><span class="order-art">${art('sk_building')}</span><div><strong>${post.level>1?'Improve':'Build'}</strong><p>${buildingOf(post.at).levels[post.level-1].text}</p>${planFacts(plan,rules)}${skillFacts(rules)}<p class="facts">${paid?'Paid ':''}${priceTag(price,paid)}</p></div>
      ${button}</div>`;
}
function lotInfo(id){
  const kind=kindOf(id),{name,levels,hero}=buildingOf(id),level=buildingLevel(id),site=camp().sites[id],growing=buildSite(id);
  const worker=freeWorker(chosenWorker())?chosenWorker():null;
  let html=`<h3>${art(kind)} ${name}</h3>${level?`<p>${levels[level-1].text}</p>`:''}`;
  if(growsNow(id))html+=`<p class="pay">${growsChip(id)} ${goodName(GROWS[kind].kind)} every ${rowsPerStep()===1?'row':rowsPerStep()+' rows'}</p>`;
  if(hero)html+=homeHtml(id);
  const workHtml=post=>{
    const rules=postRules(post),building=post.order==='build',names=post.crew.map(crewId=>workerById(crewId).name).join(' and ');
    const plan=post.plan||postPlan(post,post.crew.map(workerById));
    return (building?constructionHtml(post,plan,post.paid||buildPrice(id),true):'')
      +`<p class="now"><b>${building?'Under construction':rules.name}</b> · ${names}${post.left||building?` · ${rowsText(post.left||plan.rows)} left`:''}</p>`
      +(rules.crew?`<p class="pay">${plan.gains.map(gain=>rewardChip(gain)).join('')} ${goodName(GROWS[kind].kind)} more</p>`:'')
      +(!post.left&&post.crew.length<rules.seats?sendButton(worker,worker&&placeProblem(worker,post),`data-send="${post.key}"`,'Add'):'');
  };
  if(growing)html+=workHtml(growing);
  if(site)html+=workHtml(site);
  if(level&&kind==='prospector')html+=gemTable();
  const next=levels[level];
  if(next&&!growing){
    const price=buildPrice(id),post={key:'build:'+id,at:id,order:'build',level:level+1,crew:[],left:0};
    const problem=buildProblem(id)||(worker&&placeProblem(worker,post));
    html+=constructionHtml(post,postPlan(post,worker?[worker]:[]),price,false,sendButton(worker,problem,`data-build="${id}"`,'Start with'));
  }
  if(level&&!site){
    if(kind==='yard')html+=trainingHtml(worker);
    else if(kind==='prospector')html+=gemOrders(worker);
    else html+=Object.keys(ORDERS).filter(order=>ORDERS[order].at===kind&&!ORDERS[order].screen&&(ORDERS[order].level||1)<=level).map(order=>orderHtml(order,worker,id)).join('');
  }
  if(level&&kind==='prospector')html+=gemColor==='rainbow'?'':saleHtml([gemColor]);
  if(level&&kind==='market')html+=saleHtml(Object.keys(GOODS));
  if(level&&kind==='market')html+='<button type="button" class="open-trade" onclick="showTrade()">Trade with neighbors</button>';
  if(level&&kind==='workshop')html+='<button type="button" class="open-workshop" data-workshop>Open the workshop</button>';
  if(kind!=='hall')html+=`<button type="button" class="move" data-move="${id}">Move this building</button>`;
  return html;
}

// ── DRAWING THE SCREEN ───────────────────────────────
let drawnBoard='';
const openViews=()=>[...openRegions(camp()),...DISTRICTS.filter(({hall})=>hall<=buildingLevel('hall'))];
// Buttons for the parts of the land or the village. The number says where something is free.
function regionTabs(parts){
  const open=openViews(),place=camp();
  if(parts===DISTRICTS&&open.filter(part=>parts.includes(part)).length<2)return '';
  return parts.map(part=>{
    const {id,name,plots}=part;
    if(!open.includes(part)){
      const level=part.hall;
      return `<button type="button" disabled>${art('lock')} ${name} <small>Great Hall ${ROMAN[level]}</small></button>`;
    }
    const free=plots?0:place.spots.filter(spot=>regionAt(spot.slot)===part&&!spot.crew.length).length;
    return `<button type="button" role="tab" data-view="${id}" aria-selected="${id===campView}">${name}${free?` <b>${free}</b>`:''}</button>`;
  }).join('');
}
function renderCamp(){
  const place=camp(),name=boardShape(),layout=BOARD_LAYOUTS[name];
  if(!chosenWorker())campWorker=place.workers.find(freeWorker)?.id??null;
  const shown=[...Object.keys(GOODS),...Object.keys(CAMP_COLORS),...bigGems().filter(inStock)];
  campPart('stock').innerHTML=shown.map(key=>
    `<span class="${inStock(key)?'':'none'}" data-tip="${goodName(key)[0].toUpperCase()+goodName(key).slice(1)}">${stockArt(key)}<b>${inStock(key)}</b></span>`).join('');
  const stored=thingsIn(store()).length;
  campPart('store').innerHTML=`${art('backpack')} Storage${stored?` <b>${stored}</b>`:''}`;
  if(!openViews().some(({id})=>id===campView))campView='land';
  const region=REGIONS.find(({id})=>id===campView),district=DISTRICTS.find(({id})=>id===campView);
  const here=region?place.spots.filter(spot=>regionAt(spot.slot)===region):[];
  for(const button of campBox.querySelectorAll('.camp-tabs [data-view]'))button.setAttribute('aria-selected',String((button.dataset.view==='village')===!!district));
  campPart('regions').innerHTML=regionTabs(region?REGIONS:DISTRICTS);
  const working=Object.fromEntries(Object.values(place.sites).filter(site=>site.order==='build').map(site=>[site.at,site.order]));
  // The painting only changes with the land or the buildings.
  const board=campPart('board'),look=JSON.stringify([campView,name,place.seed,place.lands,place.built,place.plots,working]);
  if(look!==drawnBoard){
    drawnBoard=look;
    board.dataset.shape=name;
    board.dataset.region=campView;
    campPart('art').innerHTML=region?landBoard(place,name,region):villageBoard(place,name,working,district);
  }
  const [vx,vy]=layout.village;
  campPart('spots').innerHTML=region
    ?`<button type="button" class="to-village" data-view="village" style="${spotAt(vx,vy,layout)}" aria-label="Open the village"><strong>Village</strong></button>`+here.map(post=>spotHtml(post,layout)).join('')
    :district.plots.map(plot=>plotHtml(plot,layout)).join('')+(campMoving?`<p class="moving">Where should the ${buildingOf(campMoving).name} go? <button type="button" data-stay>Cancel</button></p>`:'');
  const post=here.find(spot=>spot.key===campPick);
  const plot=pickedPlot();
  const info=post?spotInfo(post):region||campMoving?'':plot?plotInfo(plot):campPick&&place.plots[campPick]?lotInfo(campPick):'';
  campPart('info').hidden=!info;
  // Keep the card away from what it describes.
  const pickPlot=plot||place.plots[campPick],[pickX]=post?placeAt(post.slot,layout):pickPlot?lotAt(pickPlot,layout):[0];
  campPart('info').classList.toggle('left',pickX>layout.w/2);
  campPart('info').innerHTML=info&&`<button type="button" class="close" data-close aria-label="Close">×</button>${info}`;
  campPart('crew').innerHTML=`<h3>Workers <small>${place.workers.length} / ${workerRoom()}</small></h3><div class="crew-list">${place.workers.map(workerCard).join('')}</div>`;
  campPart('news').innerHTML=campNews.map(line=>`<li>${line}</li>`).join('');
}
function showCamp(){
  campPick=campMoving=null;
  renderCamp();
  if(!campBox.open)campBox.showModal();
}
function closeCamp(){
  campBox.close();
  campNews=[];
  hideTip();
  if(document.getElementById('screen-map').classList.contains('active'))renderMap();
}
// A run in progress is not touched by the village, so only the save is written.
function campChanged(sound){
  if(sound)playSound(sound);
  saveMeta();
  checkAchievements();
  renderCamp();
}

// ── CLICKS ───────────────────────────────────────────
campBox.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  hideTip();
  const {clear,swap,forget,at,view,choose,back,dismiss,post,send,order,build,train,sell,close,plot,move,stay,workshop,talent}=button.dataset;
  if(workshop!==undefined){playSound('click');showWorkshop();return;}
  const worker=chosenWorker();
  let done=true,sound='guard';
  if(view){campView=view;campPick=null;if(!DISTRICTS.some(({id})=>id===view))campMoving=null;campNews=[];sound='click';}
  else if(choose){campWorker=campWorker===Number(choose)&&!campPick?null:Number(choose);sound='click';}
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
  else if(post){campPick=campPick===post?null:post;sound='click';}
  else if(talent)done=pickHomeTalent(talent);
  else if(back){done=takeBack(Number(back));sound='click';}
  else if(dismiss){
    const leaving=workerById(Number(dismiss));
    ask(`Send ${leaving.name} away?`,'Send away').then(yes=>{if(yes)campChanged(dismissWorker(leaving.id)&&'click');});
    return;
  }
  else if(send)done=placeWorker(worker.id,send);
  else if(build)done=startBuilding(build,worker.id,plot);
  else if(clear){done=openPlot(clear);sound='gold';}
  else if(swap){done=clearSpot(swap);sound='gold';}
  else if(order)done=startWork(at||ORDERS[order].at,order,worker.id);
  else if(train)done=startTraining(worker.id,train);
  else if(forget)done=forgetSkill(worker.id,forget);
  else if(sell){done=sellStock(sell,inStock(sell));sound='gold';}
  else return;
  if(done&&(send||build||order||train||forget)){
    campWorker=camp().workers.find(freeWorker)?.id??campWorker;
    if(send||plot)campPick=null;
  }
  campChanged(done&&sound);
};
campBox.addEventListener('cancel',event=>{event.preventDefault();if(campPick||campMoving){campPick=campMoving=null;renderCamp();}else closeCamp();});

// ── DRAGGING ─────────────────────────────────────────
let campDrag=null;
function dropWorker(id,target){
  const key=target?.dataset.post;
  if(!key){
    // Dropped away from the board: a worker who has not left comes home.
    return postOf(id)&&takeBack(id);
  }
  const site=postByKey(key);
  if(site)return placeWorker(id,key);
  // A building without work: start the only thing it can do, or show the choices.
  campWorker=id;
  campPick=key;
  if(pickedPlot())return false;
  const kind=kindOf(key),simple=kind==='lodge'?'rest':GROWS[kind]&&Object.keys(ORDERS).find(id=>ORDERS[id].at===kind);
  if(!buildingLevel(key))return startBuilding(key,id);
  return simple?startWork(key,simple,id):false;
}
function moveDrag(event){
  if(!campDrag||event.pointerId!==campDrag.pointer)return;
  const {startX,startY}=campDrag;
  if(!campDrag.ghost){
    if(Math.hypot(event.clientX-startX,event.clientY-startY)<8)return;
    const worker=workerById(campDrag.id);
    campWorker=worker.id;
    campDrag.ghost=document.createElement('div');
    campDrag.ghost.className='pawn drag-pawn';
    campDrag.ghost.innerHTML=faceArt(worker);
    campBox.append(campDrag.ghost);
    campBox.classList.add('dragging');
    for(const spot of campBox.querySelectorAll('[data-post]')){
      const post=postByKey(spot.dataset.post);
      spot.classList.remove('good','blocked');
      if(post)spot.classList.add(placeProblem(worker,post)?'blocked':worker.skills[postRules(post).skill]?'good':'open');
    }
    hideTip();
  }
  campDrag.ghost.style.transform=`translate(${event.clientX}px,${event.clientY}px) translate(-50%,-70%)`;
  const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('#camp-spots [data-post]');
  if(target!==campDrag.target){
    campDrag.target?.classList.remove('over');
    target?.classList.add('over');
    campDrag.target=target;
  }
}
function endDrag(event){
  if(!campDrag||event.pointerId!==campDrag.pointer)return;
  const {id,ghost,target}=campDrag;
  campDrag=null;
  if(!ghost)return;
  ghost.remove();
  campBox.classList.remove('dragging');
  const done=event.type==='pointerup'&&dropWorker(id,target);
  if(done)campPick=null;
  campChanged(done?'guard':'');
  // The click that follows a drag must not also press what is under it.
  campBox.addEventListener('click',stop=>{stop.stopPropagation();stop.preventDefault();},{capture:true,once:true});
  setTimeout(()=>campBox.dispatchEvent(new Event('click')),0);
}
campBox.addEventListener('pointerdown',event=>{
  const holder=event.target.closest('[data-worker]');
  if(!holder||event.button||event.target.closest('.worker-more'))return;
  const worker=workerById(Number(holder.dataset.worker));
  if(!worker||worker.hurt||postOf(worker.id)?.left)return;
  campDrag={id:worker.id,pointer:event.pointerId,startX:event.clientX,startY:event.clientY};
});
campBox.addEventListener('dragstart',event=>event.preventDefault());
document.addEventListener('pointermove',moveDrag);
document.addEventListener('pointerup',endDrag);
document.addEventListener('pointercancel',endDrag);
matchMedia('(max-width:700px)').addEventListener('change',()=>{if(campBox.open)renderCamp();});
