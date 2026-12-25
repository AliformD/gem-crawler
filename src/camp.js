'use strict';
// ═══════════════════════════════════════════════════════
//  COMMAND TABLE
// ═══════════════════════════════════════════════════════
// Workers go out on jobs while the hero climbs the map. One row on the map is
// one step of time. The camp belongs to the save, so losing a run keeps it.
const CAMP_COLORS={R:'red',G:'green',B:'blue',Y:'yellow',P:'purple'};
const WORKER_NAMES=['Pip','Mora','Bram','Tilly','Osk','Wren','Dag','Fenna','Rook','Isla','Gus','Nell'];
const WORKER_TRAITS={
  wood:{name:'Woodcutter',art:'wood',desc:'Brings back 50% more wood.'},
  stone:{name:'Mason',art:'stone',desc:'Brings back 50% more stone.'},
  gems:{name:'Gem finder',art:'gem_vein',desc:'Brings back 50% more gems and shards.'},
  gold:{name:'Trader',art:'gold',desc:'Brings back 50% more gold.'},
  fast:{name:'Scout',art:'footprints',desc:'Every job takes 1 row less.'},
  safe:{name:'Veteran',art:'battle_guard',desc:'Gets hurt half as often.'}
};
const WORKER_TOP=5;
const JOBS_PER_LEVEL=3;
const HURT_ROWS=4;
const JOB_TYPES={
  forest:{name:'Old Forest',rows:2,risk:.06,weight:22,pay:{wood:[4,6]}},
  quarry:{name:'Quarry',rows:2,risk:.1,weight:22,pay:{stone:[4,6]}},
  gem_vein:{name:'Gem Vein',rows:3,risk:.12,weight:26,pay:{gems:[5,7]}},
  old_mine:{name:'Old Mine',rows:4,risk:.2,weight:10,pay:{shards:[6,10]}},
  caravan_job:{name:'Trade Caravan',rows:3,risk:.08,weight:12,pay:{gold:[14,22]}},
  ruins:{name:'Ancient Ruins',rows:5,risk:.2,weight:7,pay:{card:[1,1]}},
  vault:{name:'Sealed Vault',rows:5,risk:.25,weight:6,pay:{ink:[1,1]}},
  village:{name:'Lonely Village',rows:5,risk:.05,weight:4,pay:{worker:[1,1]}}
};
// One entry per level. The hall is there from the start.
const BUILDINGS={
  hall:{name:'Great Hall',start:1,levels:[
    {text:'Room for 2 workers and 3 jobs to choose from.'},
    {text:'Room for 4 workers and 4 jobs to choose from.',wood:12,stone:8},
    {text:'Room for 6 workers and 5 jobs to choose from.',wood:26,stone:24}]},
  prospector:{name:'Gem Workshop',levels:[
    {text:'Turn colored gems into a boost for this run, or sell them.',wood:6,stone:4},
    {text:'Boost colors, sell gems, and cut gems into permanent shards.',wood:16,stone:16}]},
  scriptorium:{name:'Card Workshop',levels:[
    {text:'Make cards that exist nowhere else, and Arcane Ink.',wood:10,stone:12},
    {text:'Cards made here start at rank 2.',wood:20,stone:22}]},
  lodge:{name:'Lodge',levels:[{text:'Workers learn twice as fast and bring back 15% more.',wood:16,stone:8}]},
  infirmary:{name:'Infirmary',levels:[{text:'Hurt workers heal twice as fast and get hurt less often.',wood:10,stone:8}]},
  market:{name:'Market Stall',levels:[{text:'Sell wood and stone here. Workers for hire show up in shops more often.',wood:12,stone:10}]}
};
const RECIPES={
  masterwork:{card:true,cost:{R:8,wood:4}},
  gem_heart:{card:true,cost:{G:7,B:7}},
  war_council:{card:true,cost:{P:7,Y:7}},
  ink:{cost:{B:6,P:6}},
  tonic:{cost:{G:5}}
};
const BOOST_LIMIT=2;
const BOOST_PRICE=8;             // times the level being bought
const BOOST_TEXT={R:'damage',G:'health',B:'mana',Y:'gold',P:'XP'};
const SHARD_PRICE=8,SHARDS_CUT=6;
const SALE={gems:3,wood:2,stone:2};

let campBoost={};     // color boosts of the current run
let campRow=-1;       // the last map row that already moved time forward
let campNews=[];

function freshCamp(){
  return {workers:[{name:WORKER_NAMES[0],trait:'wood',level:1,done:0,hurt:0,job:null}],
    wood:0,stone:0,gems:{R:0,G:0,B:0,Y:0,P:0},built:{hall:1},jobs:[]};
}
function camp(){
  const place=profile.camp??=freshCamp();
  fillJobs(place);
  return place;
}
const buildingLevel=id=>profile.camp?.built[id]||0;
const workerRoom=()=>buildingLevel('hall')*2;
const jobCount=()=>buildingLevel('hall')+2;
const campRunning=()=>!!mapData&&!!profile.run;
const between=([low,high])=>low+Math.floor(Math.random()*(high-low+1));

function newJob(taken=[]){
  const choices=Object.entries(JOB_TYPES).filter(([id])=>!taken.includes(id)||id==='gem_vein')
    .map(([id,job])=>[id,job.weight]);
  const type=pickWeighted(choices);
  const [kind,range]=Object.entries(JOB_TYPES[type].pay)[0];
  const job={type,kind,amount:between(range)};
  if(kind==='gems')job.color=pickOne(Object.keys(CAMP_COLORS));
  return job;
}
function fillJobs(place){
  while(place.jobs.length<jobCount())place.jobs.push(newJob(place.jobs.map(job=>job.type)));
}
function newWorker(){
  const used=camp().workers.map(worker=>worker.name);
  return {name:pickOne(WORKER_NAMES.filter(name=>!used.includes(name))),trait:pickOne(Object.keys(WORKER_TRAITS)),level:1,done:0,hurt:0,job:null};
}

// What this worker would do with this job.
function jobPlan(worker,job){
  const {rows,risk}=JOB_TYPES[job.type];
  const suits={wood:['wood'],stone:['stone'],gems:['gems','shards'],gold:['gold']}[worker.trait]?.includes(job.kind);
  const single=['card','ink','worker'].includes(job.kind);
  const share=1+(suits?.5:0)+(worker.level-1)*.1+(buildingLevel('lodge')?.15:0);
  return {
    amount:single?1:Math.round(job.amount*share),
    rows:Math.max(1,rows-(worker.trait==='fast'?1:0)),
    risk:Math.round(100*risk*(worker.trait==='safe'?.5:1)*(1-(worker.level-1)*.12)*(buildingLevel('infirmary')?.7:1))/100
  };
}
function sendWorker(index,jobIndex){
  const place=camp();
  const worker=place.workers[index],job=place.jobs[jobIndex];
  if(!worker||!job||worker.job||worker.hurt)return false;
  place.jobs.splice(jobIndex,1);
  const plan=jobPlan(worker,job);
  worker.job={...job,...plan,left:plan.rows};
  return true;
}

function payJob(worker,{kind,amount,color}){
  const place=camp();
  if(kind==='wood'||kind==='stone'){place[kind]+=amount;return `${amount} ${kind}`;}
  if(kind==='gems'){place.gems[color]+=amount;return `${amount} ${CAMP_COLORS[color]} gems`;}
  if(kind==='gold'){player.gold+=amount;return `${amount} gold`;}
  if(kind==='shards')return `${earnShards(amount)} shards`;
  if(kind==='ink')return takeItem('ink');
  if(kind==='card'){
    const [card]=randomCards(1,[2,2,3]);
    deck.push(card);
    return `the card ${CARDS[card.id].name}`;
  }
  if(place.workers.length>=workerRoom()){
    place.wood+=8;
    return '8 wood. A stranger wanted to join, but the Great Hall is full';
  }
  const recruit=newWorker();
  place.workers.push(recruit);
  return `${recruit.name}, a new worker (${WORKER_TRAITS[recruit.trait].name})`;
}

// One step on the map. Returns what the workers have to report.
function campStep(){
  const place=camp();
  const news=[];
  for(const worker of place.workers.slice()){
    if(worker.hurt){
      worker.hurt=Math.max(0,worker.hurt-(buildingLevel('infirmary')?2:1));
      if(!worker.hurt)news.push(`${worker.name} is healthy again.`);
      continue;
    }
    if(!worker.job||--worker.job.left>0)continue;
    const job=worker.job;
    worker.job=null;
    const hurt=Math.random()<job.risk;
    if(hurt){
      worker.hurt=HURT_ROWS;
      job.amount=Math.floor(job.amount/2);
    }
    const found=job.amount?payJob(worker,job):'nothing';
    news.push(`${worker.name} is back with ${found}.${hurt?` ${worker.name} got hurt and needs rest.`:''}`);
    count('jobs');
    worker.done+=buildingLevel('lodge')?2:1;
    if(worker.done>=JOBS_PER_LEVEL&&worker.level<WORKER_TOP){
      worker.done-=JOBS_PER_LEVEL;
      worker.level++;
      news.push(`${worker.name} is now level ${worker.level}.`);
    }
  }
  // Free jobs move on now and then, so a bad set never stays long.
  place.jobs=place.jobs.filter(()=>Math.random()>=.22);
  fillJobs(place);
  best('bestCrew',place.workers.length);
  return news;
}
// Called whenever the map opens. A reload never moves time twice.
function campArrive(){
  if(currentNodeId===null)return;
  const row=mapData.nodes[currentNodeId].layer;
  if(row<=campRow)return;
  campRow=row;
  const news=campStep();
  if(!news.length)return;
  campNews=news;
  for(const line of news)addLog('⛺ '+line,'sys');
  toast(art('camp'),'Command Table',news.join(' '));
}

// ── SPENDING ─────────────────────────────────────────
const inStock=key=>key in CAMP_COLORS?camp().gems[key]:camp()[key];
const canPay=cost=>Object.entries(cost).every(([key,amount])=>inStock(key)>=amount);
function pay(cost){
  for(const [key,amount] of Object.entries(cost)){
    if(key in CAMP_COLORS)camp().gems[key]-=amount;
    else camp()[key]-=amount;
  }
}
const buildPrice=id=>{
  const next=BUILDINGS[id].levels[buildingLevel(id)];
  return next&&{wood:next.wood||0,stone:next.stone||0};
};
function build(id){
  const price=buildPrice(id);
  if(!price||!canPay(price))return false;
  pay(price);
  camp().built[id]=buildingLevel(id)+1;
  count('built');
  best('bestCamp',Object.keys(camp().built).length);
  fillJobs(camp());
  return true;
}

// A boost adds 1 per gem of its color, just like a permanent upgrade does.
function applyBoosts(){
  const upgrade=id=>gcMeta.upg[id]||0;
  metaAtk=upgrade('atk')+(campBoost.R||0);
  metaMana=upgrade('mana')+(campBoost.B||0);
  metaGold=upgrade('gold')+(campBoost.Y||0);
  metaXp=upgrade('xp')+(campBoost.P||0);
  boostHeal=campBoost.G||0;
}
const boostPrice=color=>BOOST_PRICE*((campBoost[color]||0)+1);
function boostColor(color){
  const price=boostPrice(color);
  if(!buildingLevel('prospector')||!campRunning()||(campBoost[color]||0)>=BOOST_LIMIT||!canPay({[color]:price}))return false;
  pay({[color]:price});
  campBoost[color]=(campBoost[color]||0)+1;
  applyBoosts();
  return true;
}
function cutShards(color){
  if(buildingLevel('prospector')<2||!campRunning()||!canPay({[color]:SHARD_PRICE}))return 0;
  pay({[color]:SHARD_PRICE});
  return earnShards(SHARDS_CUT);
}
function sellStock(key,amount){
  const kind=key in CAMP_COLORS?'gems':key;
  if(!buildingLevel(kind==='gems'?'prospector':'market')||!campRunning()||!canPay({[key]:amount}))return 0;
  pay({[key]:amount});
  player.gold+=amount*SALE[kind];
  return amount*SALE[kind];
}
function makeRecipe(id){
  const {card,cost}=RECIPES[id];
  if(!buildingLevel('scriptorium')||!campRunning()||!canPay(cost)||(!card&&bag.length>=BAG_SIZE))return false;
  pay(cost);
  if(card)deck.push(newCard(id,buildingLevel('scriptorium')));
  else takeItem(id);
  count('crafted');
  return true;
}

// ── THE SCREEN ───────────────────────────────────────
let campTab='jobs',campWorker=0;
const campBox=document.getElementById('camp-menu');
const stockArt=key=>key in CAMP_COLORS?`<i class="camp-gem" data-gem="${key}"></i>`:art(key);
const priceTag=cost=>Object.entries(cost).filter(([,amount])=>amount).map(([key,amount])=>
  `<span class="price${inStock(key)>=amount?'':' short'}">${stockArt(key)} ${amount}</span>`).join('');
const JOB_REWARD={wood:'wood',stone:'stone',gems:'gem_vein',gold:'gold',shards:'shards',card:'deck',ink:'ink',worker:'worker'};
function rewardText({kind,color},amount){
  if(kind==='gems')return `${amount} ${CAMP_COLORS[color]} gems`;
  return {card:'A good card',ink:'1 Arcane Ink',worker:'A new worker'}[kind]||`${amount} ${kind}`;
}

function workerCard(worker,index){
  const trait=WORKER_TRAITS[worker.trait];
  const state=worker.hurt?`Hurt. Rests for ${worker.hurt} row${worker.hurt===1?'':'s'}`:
    worker.job?`${JOB_TYPES[worker.job.type].name}<span class="job-steps">${Array.from({length:worker.job.rows},(_,i)=>`<i class="${i<worker.job.rows-worker.job.left?'done':''}"></i>`).join('')}</span>`:'Ready to go';
  return `<button type="button" class="worker${index===campWorker?' chosen':''}${worker.hurt?' hurt':worker.job?' busy':''}" data-worker="${index}" ${worker.hurt||worker.job?'disabled':''}>
    <span class="worker-face">${art(worker.hurt?'hurt':'worker')}</span>
    <span><strong>${worker.name}</strong> <small>Level ${worker.level}</small><br><em>${trait.name}: ${trait.desc}</em><br>${state}</span></button>`;
}
function jobCard(job,index,worker){
  const plan=worker?jobPlan(worker,job):{amount:job.amount,rows:JOB_TYPES[job.type].rows,risk:JOB_TYPES[job.type].risk};
  return `<div class="job" data-kind="${job.kind}"${job.color?` data-gem="${job.color}"`:''}>
    <span class="job-art">${art(job.type)}</span>
    <div><strong>${JOB_TYPES[job.type].name}</strong>
      <p class="job-pay">${job.color?stockArt(job.color):art(JOB_REWARD[job.kind])} ${rewardText(job,plan.amount)}</p>
      <p>${art('time')} ${plan.rows} row${plan.rows===1?'':'s'} · ${art('hurt')} ${Math.round(plan.risk*100)}% to get hurt</p></div>
    <button type="button" data-send="${index}" ${worker?'':'disabled'}>${worker?`Send ${worker.name}`:'No one is free'}</button></div>`;
}
function jobsHtml(place){
  const free=place.workers.map((worker,index)=>index).filter(index=>!place.workers[index].job&&!place.workers[index].hurt);
  if(!free.includes(campWorker))campWorker=free[0]??-1;
  return `<h3>Workers <small>${place.workers.length} of ${workerRoom()}</small></h3>
    <div class="worker-list">${place.workers.map(workerCard).join('')}</div>
    <h3>Jobs <small>One row on the map is one step of time</small></h3>
    <div class="job-list">${place.jobs.map((job,index)=>jobCard(job,index,place.workers[campWorker])).join('')}</div>`;
}
function buildingsHtml(){
  return `<div class="build-grid">${Object.entries(BUILDINGS).map(([id,{name,levels}])=>{
    const level=buildingLevel(id),next=levels[level];
    return `<div class="build-card house" data-tone="${level?'relic':''}"><span>${art(id)}</span><div>
      <strong>${name}${levels.length>1&&level?` · level ${level}`:''}</strong>
      ${level?`<p>${levels[level-1].text}</p>`:''}
      ${next?`<p class="next">${level?'Next: ':''}${next.text}</p><button type="button" data-build="${id}" ${canPay(buildPrice(id))?'':'disabled'}>${level?'Improve':'Build'} ${priceTag(buildPrice(id))}</button>`:'<small>Finished</small>'}
    </div></div>`;}).join('')}</div>`;
}
function workshopHtml(place){
  const running=campRunning();
  const off=running?'':'<p class="camp-note">You can use these during a run.</p>';
  let html=off;
  if(buildingLevel('prospector')){
    html+=`<h3>Gem Workshop</h3><div class="gem-bench">${Object.keys(CAMP_COLORS).map(color=>{
      const level=campBoost[color]||0,price=boostPrice(color);
      return `<div data-gem="${color}">${stockArt(color)}<strong>${place.gems[color]} ${CAMP_COLORS[color]}</strong>
        <button type="button" data-boost="${color}" ${running&&level<BOOST_LIMIT&&place.gems[color]>=price?'':'disabled'}>${level>=BOOST_LIMIT?`Boosted to +${level}`:`+1 ${BOOST_TEXT[color]} per gem this run · ${price}`}</button>
        ${buildingLevel('prospector')>1?`<button type="button" data-cut="${color}" ${running&&place.gems[color]>=SHARD_PRICE?'':'disabled'}>Cut ${SHARD_PRICE} into ${SHARDS_CUT} shards</button>`:''}
        <button type="button" data-sell="${color}" ${running&&place.gems[color]?'':'disabled'}>Sell all for ${place.gems[color]*SALE.gems} gold</button></div>`;}).join('')}</div>`;
  }
  if(buildingLevel('scriptorium')){
    html+=`<h3>Card Workshop</h3><div class="build-grid">${Object.entries(RECIPES).map(([id,{card,cost}])=>{
      const item=card?CARDS[id]:ITEMS[id];
      const made=card&&newCard(id,buildingLevel('scriptorium'));
      return `<div class="build-card" data-tone="${card?'':'power'}"><span>${itemArt(item)}</span><div><strong>${item.name}</strong>
        <p>${card?cardText(made)+lastingNote(made):item.desc()}</p>
        <button type="button" data-make="${id}" ${running&&canPay(cost)&&(card||bag.length<BAG_SIZE)?'':'disabled'}>Make ${priceTag(cost)}</button></div></div>`;}).join('')}</div>`;
  }
  if(buildingLevel('market')){
    html+=`<h3>Market Stall</h3><div class="gem-bench">${['wood','stone'].map(kind=>`<div>${stockArt(kind)}<strong>${place[kind]} ${kind}</strong>
      <button type="button" data-sell="${kind}" ${running&&place[kind]?'':'disabled'}>Sell all for ${place[kind]*SALE[kind]} gold</button></div>`).join('')}</div>`;
  }
  return html===off?'<p class="camp-note">Build a workshop first. The Gem Workshop costs 6 wood and 4 stone.</p>':html;
}

function renderCamp(){
  const place=camp();
  document.getElementById('camp-stock').innerHTML=['wood','stone',...Object.keys(CAMP_COLORS)].map(key=>
    `<span data-tip="${key in CAMP_COLORS?`${CAMP_COLORS[key]} gems|From gem veins. The Gem Workshop uses them.`:`${key}|Used for buildings.`}">${stockArt(key)} ${inStock(key)}</span>`).join('');
  document.getElementById('camp-news').innerHTML=campNews.map(line=>`<li>${line}</li>`).join('');
  for(const button of campBox.querySelectorAll('[data-camp]'))button.setAttribute('aria-selected',String(button.dataset.camp===campTab));
  document.getElementById('camp-body').innerHTML={jobs:()=>jobsHtml(place),build:buildingsHtml,work:()=>workshopHtml(place)}[campTab]();
}
function showCamp(){
  renderCamp();
  if(!campBox.open)campBox.showModal();
}
function closeCamp(){
  campBox.close();
  campNews=[];
  if(document.getElementById('screen-map').classList.contains('active'))renderMap();
}
campBox.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const {camp:tab,worker,send,build:house,boost,cut,sell,make}=button.dataset;
  let sound='click';
  if(tab)campTab=tab;
  else if(worker)campWorker=Number(worker);
  else if(send)sendWorker(campWorker,Number(send));
  else if(house){if(build(house))sound='guard';}
  else if(boost){if(boostColor(boost))sound='spell';}
  else if(cut){if(cutShards(cut))sound='gold';}
  else if(sell){if(sellStock(sell,inStock(sell)))sound='gold';}
  else if(make){if(makeRecipe(make))sound='spell';}
  else return;
  if(sound!=='click')playSound(sound);
  hideTip();
  // Gold, cards and boosts belong to the run, so both are saved together.
  if(campRunning())saveRun();
  else saveMeta();
  checkAchievements();
  renderCamp();
};
campBox.addEventListener('cancel',event=>{event.preventDefault();closeCamp();});
