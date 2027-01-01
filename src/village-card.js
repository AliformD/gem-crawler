'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: THE CARD FOR WHAT IS PICKED
// ═══════════════════════════════════════════════════════
let campAllHands=false;   // show every worker who could go, not only the best few
const FEW_HANDS=5;
const rewardText=({kind,amount,color,size},foe)=>({card:foe&&RARE_CARDS[foe]&&!hasPlan(RARE_CARDS[foe])?`the blueprint of ${CARDS[RARE_CARDS[foe]].name}`:'a card blueprint',ink:'Arcane Ink',worker:'a new worker',loot:'a rare item',herb:'a Healing Herb',rainbow:'a rainbow gem',gems:kind==='gems'&&gemText(amount,gemKey(color,size))}[kind]||`${amount} ${GOODS[kind]?.toLowerCase()||kind}`);

// ── WHO GOES ─────────────────────────────────────────
// Everybody who could do this, the best first. The most tired come first at the inn.
function handsFor(post){
  const {skill,stay,needs}=postRules(post),resting=post.order==='rest';
  const lacks=needs&&!meetsNeeds(post.crew.map(workerById),needs);
  const fit=worker=>resting?-worker.energy:(worker.skills[skill]||0)*10+worker.level+(workerMood(worker)==='free'?6:0)+worker.energy/20+
    (lacks&&meetsNeeds([worker],needs)?100:0)-(worker.skills[skill]?0:Object.keys(worker.skills).length);
  return camp().workers.filter(worker=>freeWorker(worker)&&!post.crew.includes(worker.id)&&!(resting&&postOf(worker.id))&&!placeProblem(worker,post)).sort((a,b)=>fit(b)-fit(a));
}
// The worker the player chose, or the best one for this when nobody is chosen or can't go.
function workerFor(post){
  const chosen=chosenWorker();
  return freeWorker(chosen)&&!placeProblem(chosen,post)?chosen:handsFor(post)[0]||null;
}
function whyNobody(post){
  const chosen=chosenWorker(),free=camp().workers.filter(freeWorker);
  if(freeWorker(chosen))return placeProblem(chosen,post);
  if(!free.length)return 'Every worker is busy';
  const reasons=free.map(worker=>placeProblem(worker,post));
  return reasons.find(reason=>!free.some(({name})=>reason.startsWith(name)))||(reasons.length>1?'Everyone is too tired':reasons[0]);
}
function goButton(post,data,label,problem=''){
  const worker=workerFor(post);
  return `<button type="button" class="go" ${data} ${worker?`data-by="${worker.id}"`:''} ${worker&&!problem?'':'disabled'}>${problem||(worker?`${label} ${worker.name}`:whyNobody(post))}</button>`;
}
const handHtml=(worker,data,note)=>`<button type="button" class="hand-pick" data-by="${worker.id}" ${data} data-mood="${workerMood(worker)}" aria-label="${worker.name}"><span class="worker-face">${faceArt(worker)}<b>${worker.level}</b></span><span>${worker.name}</span><small>${note}</small></button>`;
function handsHtml(post,data){
  const hands=handsFor(post),{skill}=postRules(post),shown=campAllHands?hands:hands.slice(0,FEW_HANDS);
  if(hands.length<2)return '';
  return `<div class="hands">${shown.map(worker=>handHtml(worker,data,worker.skills[skill]?pips(worker.skills[skill]):`${art('energy')}${worker.energy}`)).join('')}${
    hands.length>FEW_HANDS?`<button type="button" class="hand-pick more" data-hands>${campAllHands?'Less':`+${hands.length-FEW_HANDS}`}</button>`:''}</div>`;
}
function crewHtml(post){
  if(!post.crew.length)return '';
  return `<div class="hands crew">${post.crew.map(id=>{
    const worker=workerById(id),face=`<span class="worker-face">${faceArt(worker)}<b>${worker.level}</b></span><span>${worker.name}</span>`;
    return post.left&&!postRules(post).stay?`<span class="hand-pick" data-mood="work">${face}</span>`:`<button type="button" class="hand-pick" data-back="${id}" data-mood="${workerMood(worker)}" aria-label="Call ${worker.name} back">${face}<small>Call back</small></button>`;}).join('')}</div>`;
}

// ── FACTS ────────────────────────────────────────────
function planFacts(plan,rules,xp=0){
  return `<p class="facts">${rules.stay?'':`<span data-tip="Days until it is done">${art('time')} ${daysText(plan.rows)}</span>`}${rules.energy?`<span data-tip="Energy for each worker">${art('energy')} ${rules.energy}</span>`:''}${rules.food?`<span data-tip="Food for each worker">${stockArt('food')} ${rules.food}</span>`:''}${xp?`<span data-tip="XP for each worker">${painted('xp')} ${xp} XP</span>`:''}${plan.risk>=.005?`<span data-tip="Chance to get hurt">${art('hurt')} ${Math.round(plan.risk*100)}%</span>`:''}</p>`;
}
// What each rank of the right skill adds for one worker who stays in a building.
function keeperFacts(post,rules){
  const [{amount}]=rules.pay(post),more=rank=>Math.round(amount*SKILL_SHARE[rank]*10)/10;
  return `<p class="facts">${art('sk_'+rules.skill)} ${SKILLS[rules.skill].name} ${[1,2,3].map(rank=>`<span>${pips(rank)} +${more(rank)}</span>`).join(' ')} <span>${painted('xp')} ${HOME_XP} XP every ${daysText(SHIFT)}</span></p>`;
}
function skillFacts(rules){
  const needs=Object.entries(rules.needs||{}).filter(([skill,rank])=>skill!==rules.everyone||rank>1).map(([skill,rank])=>`<span class="need">${rules.everyone?'The first needs':rules.seats>1?'The first worker needs':'Needs'} ${art('sk_'+skill)} ${SKILLS[skill].name}${rank>1?` ${pips(rank,rank)}`:''}</span>`).join('');
  const everyone=rules.everyone?`<span class="need">Everyone needs ${art('sk_'+rules.everyone)} ${SKILLS[rules.everyone].name}</span>`:'';
  return `<p class="facts">${everyone}${needs||everyone?needs:(rules.skill?`<span>${art('sk_'+rules.skill)} ${SKILLS[rules.skill].name} helps</span>`:'')}${rules.need>1?`<span class="need">Needs ${rules.everyone||rules.needs?'':'any '}${rules.need} workers</span>`:''}</p>`;
}
// What each size of the group would bring, with the workers who would really go.
function teamHtml(post,rules){
  const team=post.crew.map(workerById),rows=[];
  for(let size=Math.max(rules.need,1);size<=rules.seats;size++){
    // Who may join can change with each worker who is there.
    while(team.length<size)team.push(handsFor({...post,crew:team.filter(({id})=>id).map(({id})=>id)})[0]||{skills:{},level:1});
    const {gains,rows:steps}=postPlan(post,team);
    rows.push(`<tr class="${size===post.crew.length?'now':''}"><th>${size} worker${size>1?'s':''}</th><td>${gains.map(gain=>rewardChip(gain)).join(' ')}</td><td>${art('time')} ${daysText(steps)}</td></tr>`);
  }
  return rows.length>1?`<table class="team-table"><tbody>${rows.join('')}</tbody></table>`:'';
}

// ── A SPOT IN THE WILDS ──────────────────────────────
function spotInfo(post){
  const rules=postRules(post),crew=post.crew.map(workerById),rarity=spotRarity(post);
  const next=post.left||crew.length>=rules.need?null:workerFor(post);
  const plan=post.plan||postPlan(post,next?[...crew,next]:crew),open=!post.left&&crew.length<rules.seats;
  const lacks=crew.length&&!post.left?crewLacks(post):'';
  return `<h3>${spotArt(post)} <span>${rules.name}<small><em class="rarity" data-rarity="${rarity}">${RARITY_NAMES[rarity]}</em>${post.crew.length?'':` <span class="gone-in${leaveTone(post)}">${clockSign} Gone in ${daysText(post.stay)}</span>`}</small></span></h3>
    <p class="pay">${plan.gains.map(gain=>`<span class="gain">${rewardChip(gain)} ${rewardText(gain,post.foe)}</span>`).join(' ')}</p>
    ${planFacts(plan,rules,jobXp(post))}${rules.tier&&!post.left?`<p class="facts"><span class="need">${art('hurt')} No reward if everyone gets hurt</span></p>`:''}${isDeadly(rules)&&!post.left?`<p class="facts"><span class="need">${painted('kills')} Each worker has a ${Math.round(DEATH_RISK*100)}% chance to die</span></p>`:''}${skillFacts(rules)}
    ${post.left?`<p class="now"><b>Back in ${daysText(post.left)}</b></p>`:teamHtml(post,rules)}${crewHtml(post)}
    ${lacks?`<p class="lacks">Can't leave yet: needs ${lacks}</p>`:crew.length&&!post.left?`<p class="now"><b>Ready to go. Back in ${daysText(plan.rows)}</b></p>`:''}
    ${open?goButton(post,`data-send="${post.key}"`,crew.length?'Add':'Send')+handsHtml(post,`data-send="${post.key}"`):''}
    ${!crew.length&&!post.leaving?`<button type="button" class="move" data-clear="${post.key}" ${canPay({gold:clearPrice(post)})?'':'disabled'}>Clear this spot ${priceTag({gold:clearPrice(post)})}</button>`:''}`;
}

// ── WORK IN A BUILDING ───────────────────────────────
const newWork=(at,order,extra={})=>({key:order==='build'?'build:'+at:at,at,order,crew:[],left:0,...extra});
function orderHtml(id,key){
  const order=ORDERS[id],post=newWork(key,id),rules=postRules(post),worker=workerFor(post);
  const item=order.item&&ITEMS[order.item],plan=postPlan(post,worker?[worker]:[]);
  const text=item?(batchOf(order)>1?`Makes ${batchOf(order)}. `:'')+item.desc():order.makes?materialText(order.makes[1],order.makes[0]):order.text||(order.gear?`+1 ${BOOST_TEXT[order.gear]} for every ${CAMP_COLORS[order.gear]} gem you clear.`:plan.gains.map(gain=>rewardText(gain)).join(', ')+(rules.crew?` more every ${everyDays()}`:''));
  return `<div class="order"><span class="order-art"${order.color?` data-gem="${order.color}"`:''}>${order.face||order.color?stockArt(order.face||order.color):stockArt(order.item||order.gear||order.makes?.[0]||(order.finish&&id)||({care:'infirmary',recruit:'worker'}[id]||GROWS[order.at]?.kind))}</span>
    <div><strong>${rules.name}</strong>${text?`<p>${text}</p>`:''}${planFacts(plan,rules,rules.crew?0:jobXp(post))}${rules.crew?keeperFacts(post,rules):rules.needs?skillFacts(rules):''}<p class="facts">${priceTag(order.cost?.(post))}</p></div>
    ${goButton(post,`data-order="${id}" data-key="${key}"`,rules.stay?'Send':'Start with',orderProblem(id,post))}</div>`;
}
const chooserHtml=()=>{
  const free=camp().workers.filter(freeWorker);
  return free.length>1?`<div class="hands choose">${free.map(worker=>`<button type="button" class="hand-pick${worker.id===campWorker?' chosen':''}" data-choose="${worker.id}" data-mood="${workerMood(worker)}" aria-pressed="${worker.id===campWorker}"><span class="worker-face">${faceArt(worker)}<b>${worker.level}</b></span><span>${worker.name}</span></button>`).join('')}</div>`:'';
};
// The skills somebody can learn, what they know already and how to forget it.
function trainingHtml(key){
  const site=camp().sites[key],post=site||newWork(key,'train');
  const worker=freeWorker(chosenWorker())?chosenWorker():camp().workers.find(freeWorker);
  if(!worker)return `<p class="facts">${priceTag(TRAIN_COST)}</p><p class="need">Every worker is busy</p>`;
  const known=skillList(worker),problem=orderProblem('train',post)||placeProblem(worker,{...post,skill:null});
  const button=(skill,rank,data,closed)=>`<button type="button" class="learn" ${data}="${skill}" data-key="${key}" data-by="${worker.id}" ${closed?'disabled':''}>${art('sk_'+skill)}<span>${SKILLS[skill].name}</span>${pips(rank)}</button>`;
  const full=known.length>=skillRoom(worker),next=full&&Object.keys(SKILLS).find(skill=>!worker.skills[skill]);
  const learn=Object.keys(SKILLS).map(skill=>button(skill,Math.min(TOP_RANK,(worker.skills[skill]||0)+1),'data-train',problem||skillProblem(worker,skill))).join('');
  const forget=newWork(key,'forget'),closed=orderProblem('forget',forget)||placeProblem(worker,forget);
  return `<div class="order"><span class="order-art">${art('yard')}</span><div><strong>Train ${worker.name}</strong><p>${known.length} of ${skillRoom(worker)} skills</p>${planFacts(postPlan(post,[worker]),postRules(post))}<p class="facts">${priceTag(TRAIN_COST)}</p></div></div>
    ${problem?`<p class="need">${problem}</p>`:next?`<p class="need">${skillProblem(worker,next)}</p>`:''}<div class="learn-grid">${learn}</div>
    ${known.length?`<div class="order"><span class="order-art">${art('burn')}</span><div><strong>Forget a skill</strong>${planFacts(postPlan(forget,[worker]),postRules(forget))}<p class="facts">${priceTag(FORGET_COST)}</p></div></div>
    <div class="learn-grid">${known.map(([skill,rank])=>button(skill,rank,'data-forget',closed)).join('')}</div>`:''}`;
}
function saleHtml(keys){
  return `<div class="sale">${keys.map(key=>{
    const gold=saleValue(key,inStock(key));
    return `<button type="button" data-sell="${key}" ${gold?'':'disabled'}>${stockArt(key)} Sell ${inStock(key)} <span>${stockArt('gold')} ${gold}</span></button>`;}).join('')}</div>`;
}

// ── THE INN ──────────────────────────────────────────
// Every bed is a place of its own: anyone may come or go at any time.
const restPost=(key='lodge')=>camp().sites[key]||newWork(key,'rest');
const inns=()=>Object.keys(camp().built).filter(key=>kindOf(key)==='lodge');
const freeBeds=key=>bedCount(key)-restPost(key).crew.length;
function toBed(id,key=inns().find(inn=>freeBeds(inn)>0)){
  return !!key&&startWork(key,'rest',id);
}
const weary=()=>camp().workers.filter(worker=>freeWorker(worker)&&['tired','low'].includes(workerMood(worker))).sort((a,b)=>a.energy-b.energy);
function restTired(){
  return weary().filter(({id})=>toBed(id)).length;
}
function bedsHtml(key){
  const post=restPost(key),beds=bedCount(key),tired=weary().length;
  const guests=post.crew.map(id=>{
    const worker=workerById(id),most=maxEnergy(worker);
    return `<button type="button" class="bed" data-back="${id}" aria-label="Wake ${worker.name}"><span class="worker-face">${faceArt(worker)}</span><strong>${worker.name}</strong>${energyHtml(worker,most)}<small>Wake up</small></button>`;});
  const empty=Math.max(0,beds-guests.length),next=workerFor(post);
  return `<p class="facts"><b>${guests.length} of ${beds} beds taken</b></p><div class="beds">${guests.join('')}${Array.from({length:empty},()=>`<button type="button" class="bed empty" ${next?`data-order="rest" data-key="${key}" data-by="${next.id}"`:'disabled'}><i class="seat"></i><small>Free bed</small></button>`).join('')}</div>
    ${empty?goButton(post,`data-order="rest" data-key="${key}"`,'Send')+handsHtml(post,`data-order="rest" data-key="${key}"`):''}
    ${empty&&tired>1?`<button type="button" class="move" data-rest="all">Send the ${Math.min(tired,empty)} most tired</button>`:''}`;
}

// ── PLOTS AND BUILDINGS ──────────────────────────────
// The key a new building of this kind would get, for everything that can still be built.
const unplaced=()=>Object.keys(BUILDINGS).filter(kind=>!BUILDINGS[kind].hero||isHeroUnlocked(BUILDINGS[kind].hero)).map(nextCopy).filter(key=>key&&!camp().plots[key]);
function plotInfo(plot){
  if(!plotOpen(plot))return `<h3>${art('lock')} Empty plot</h3><button type="button" class="go" data-open="${plot}" ${canPay(plotPrice())?'':'disabled'}>Clear the land ${priceTag(plotPrice())}</button>`;
  const post=key=>newWork(key,'build',{level:1}),keys=unplaced().sort((one,other)=>!!buildProblem(one)-!!buildProblem(other));
  if(!keys.length)return `<h3>${art('sk_building')} Empty plot</h3><p>Nothing more to build yet.</p>`;
  const worker=workerFor(post(keys[0])),rules=postRules(post(keys[0]));
  return `<h3>${art('sk_building')} Build here</h3>${planFacts(postPlan(post(keys[0]),worker?[worker]:[]),rules,jobXp(post(keys[0])))}${skillFacts(rules)}${chooserHtml()}`+keys.map(key=>{
    const kind=kindOf(key);
    return `<div class="order plan"><i class="plan-art paint-${kind}-1"></i><div><strong>${BUILDINGS[kind].name}</strong><p>${BUILDINGS[kind].levels[0].text}</p><p class="facts">${priceTag(buildPrice(key))}</p></div>
      ${goButton(post(key),`data-build="${key}" data-plot="${plot}"`,'Start with',buildProblem(key))}</div>`;}).join('');
}
// The next level of a building, before the work starts and while it goes on.
function constructionHtml(key,site){
  const post=site||newWork(key,'build',{level:buildingLevel(key)+1}),rules=postRules(post),crew=post.crew.map(workerById),worker=workerFor(post);
  const plan=post.plan||postPlan(post,crew.length?crew:worker?[worker]:[]),price=site?.paid||buildPrice(key);
  return `<div class="order build"><span class="order-art">${art('sk_building')}</span><div><strong>${site?'Under construction':post.level>1?'Improve':'Build'}</strong><p>${buildingOf(key).levels[post.level-1].text}</p>${site?`<p class="now"><b>${daysText(site.left||plan.rows)} left</b> · ${crew.map(({name})=>name).join(' and ')}</p>`:planFacts(plan,rules,jobXp(post))+skillFacts(rules)}<p class="facts">${site?'Paid ':''}${priceTag(price,!!site)}</p></div>
      ${site?site.left||crew.length>=rules.seats?'':goButton(site,`data-send="${site.key}"`,'Add'):goButton(post,`data-build="${key}"`,'Start with',buildProblem(key))}</div>`;
}
function siteHtml(site){
  const rules=postRules(site),plan=site.plan||postPlan(site,site.crew.map(workerById)),room=!site.left&&site.crew.length<rules.seats;
  const each=everyDays(),what=site.skill?`: ${SKILLS[site.skill].name}`:'';
  return `<p class="now"><b>${rules.name}${what}</b>${rules.stay?'':` · ${daysText(site.left||plan.rows)} left`}</p>${plan.gains.length?`<p class="pay">${plan.gains.map(gain=>`<span class="gain">${rewardChip(gain)} ${rewardText(gain)}</span>`).join(' ')}${rules.crew?` more every ${each}`:''}</p>`:''}${rules.crew?keeperFacts(site,rules):''}${crewHtml(site)}
    ${room?goButton(site,`data-send="${site.key}"`,'Add')+handsHtml(site,`data-send="${site.key}"`):''}`;
}
function lotInfo(key){
  const kind=kindOf(key),{name,levels,hero}=buildingOf(key),level=buildingLevel(key),site=camp().sites[key],building=buildSite(key);
  let html=`<h3>${art(kind)} ${name}</h3>${level?`<p>${levels[level-1].text}</p>`:''}`;
  if(growsNow(key))html+=`<p class="pay">${growsChip(key)} ${goodName(GROWS[kind].kind)} every ${everyDays()}</p>`;
  if(hero)html+=homeHtml(kind);
  if(building)html+=constructionHtml(key,building);
  if(level&&kind==='lodge')html+=bedsHtml(key);
  else if(site)html+=siteHtml(site);
  if(level&&!site&&kind!=='lodge')html+=chooserHtml();
  if(level&&kind==='prospector')html+=gemTable();
  const improve=levels[level]&&!building?constructionHtml(key):'';
  if(kind!=='yard'||site)html+=improve;
  if(level&&!site){
    if(kind==='yard')html+=trainingHtml(key)+improve;
    if(kind==='prospector')html+=gemOrders(key);
    else html+=Object.keys(ORDERS).filter(order=>ORDERS[order].at===kind&&!['rest','train','forget'].includes(order)&&!ORDERS[order].screen&&(ORDERS[order].level||1)<=level).map(order=>orderHtml(order,key)).join('');
  }
  if(level&&kind==='prospector')html+=gemColor==='rainbow'?'':saleHtml([gemColor]);
  if(level&&kind==='market')html+='<button type="button" class="open-trade" onclick="showTrade()">Trade with neighbors</button>';
  if(level&&kind==='market')html+=saleHtml(Object.keys(GOODS));
  if(level&&kind==='workshop')html+='<button type="button" class="open-workshop" data-workshop>Open the workshop</button>';
  if(kind!=='hall')html+=`<button type="button" class="move" data-move="${key}">Move this building</button>`;
  return html;
}
function drawCard(){
  const info=campPart('info'),spot=campView==='wilds'&&camp().spots.find(({key})=>key===campPick),plot=pickedPlot();
  if(campPick&&campView==='wilds'&&!spot)campPick=null;
  const html=spot?spotInfo(spot):campView!=='village'||campMoving?'':plot?plotInfo(plot):campPick?.startsWith('trophy:')?trophyInfo(campPick.slice(7)):campPick&&buildingOf(campPick)?lotInfo(campPick):'';
  const same=info.dataset.of===campPick,scrolled=info.scrollTop;
  info.hidden=!html;
  info.dataset.of=campPick;
  fill(info,html&&`<button type="button" class="close" data-close aria-label="Close">×</button>${html}`);
  info.scrollTop=same?scrolled:0;
  // Keep the card away from what it describes.
  const stage=campPart('board').getBoundingClientRect(),place=html&&pickedElement()?.getBoundingClientRect();
  if(place&&!same)info.classList.toggle('left',place.left+place.width/2>stage.left+stage.width/2);
}
