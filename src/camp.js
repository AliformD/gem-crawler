'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: WORKERS, JOBS AND BUILDINGS
// ═══════════════════════════════════════════════════════
// Workers are placed on spots, on the land around the village or on its
// buildings. One row on the map is one step of time, or part of a step in an older
// world. The village belongs to the save, not to the run. This file holds the rules, and
// the lists and prices are in camp-data.js.
// The drawings are in village-art.js and the board itself is in village-board.js.
let campBoost={};     // the gear this run brought from the storage
let campRow=-1;       // the last map row that already moved time forward
let campNews=[];
// More that happens on every step of time. Other files add to it.
const villageClocks=[];

// ── THE VILLAGE ──────────────────────────────────────
// What it holds:
//   food, wood … gems   the goods. Gold is in the storage
//   built      level of each building. A second farm is farm#2, see COPIES
//   plots      the plot of each building, cleared: the plots that were bought
//   sites      work inside a building by its key, and construction by build: and the key
//   spots      places on the land, see makeSpot
//   workers    see hire
function freshCamp(){
  const place={v:3,food:8,wood:10,stone:8,ore:0,hides:0,paper:0,leaf:0,seal:0,gems:noGems(),
    built:{hall:1},plots:{hall:'hall'},cleared:[...FREE_PLOTS],workers:[],nextId:1,nextSpot:1,spots:[],sites:{},
    lands:REGIONS.flatMap(region=>shuffle(region.lands)),seed:Math.floor(Math.random()*1e6)};
  hire(place,{skills:{farming:1},quirk:'tireless'});
  return place;
}
// The first version of the camp had one trait per worker and a plain job list.
function updateCamp(old){
  const place={...freshCamp(),v:2,plots:undefined,workers:[],nextId:1,wood:old.wood+4,stone:old.stone,gems:{...noGems(),...old.gems},built:old.built};
  const skill={wood:'wood',stone:'mining',gems:'jewels',gold:'charm',fast:'scouting',safe:'fighting'};
  for(const worker of old.workers){
    hire(place,{name:worker.name,skills:{[skill[worker.trait]]:Math.min(TOP_RANK,Math.ceil(worker.level/2))},level:worker.level});
    place.workers.at(-1).hurt=worker.hurt;
    const job=worker.job;
    if(job?.kind==='gems')place.gems[job.color]+=job.amount;
    else if(job)place[job.kind==='stone'?'stone':'wood']+=job.kind==='wood'||job.kind==='stone'?job.amount:6;
  }
  return place;
}
function camp(){return freely(openCamp);}
function openCamp(){
  if(!profile.camp)profile.camp=freshCamp();
  else if(!profile.camp.v)profile.camp=updateCamp(profile.camp);
  // Older villages know fewer regions.
  for(const region of REGIONS)if(profile.camp.lands.length<=region.from)profile.camp.lands.push(...shuffle(region.lands));
  // Villages from before the free plots keep every building where it stood.
  if(!profile.camp.plots)profile.camp.plots=Object.fromEntries([...Object.keys(profile.camp.built),...Object.keys(profile.camp.sites)].map(id=>[id,id]));
  // Villages from before the big gems and the card materials do not know them.
  for(const key in GEMS)profile.camp.gems[key]??=0;
  for(const key in MATERIALS)profile.camp[key]??=0;
  finishOldCards(profile.camp);
  // The first Card Workshop had a plot of its own, which is gone.
  const plots=profile.camp.plots,moved=Object.keys(plots).find(id=>!districtOf(plots[id]));
  if(moved)plots[moved]=DISTRICTS.flatMap(district=>district.plots).find(plot=>!Object.values(plots).includes(plot));
  if(profile.camp.v===2)growCamp(profile.camp);
  for(const worker of profile.camp.workers)if(worker.face===undefined)keepFace(profile.camp,worker);
  openPlaces(profile.camp);
  return profile.camp;
}
// The village before the Great Hall could reach level 10. Nothing that was open closes:
// each old hall level becomes the one that opens the same land.
const OLD_HALLS=[0,1,3,4,5,6];
function growCamp(place){
  place.v=3;
  place.built.hall=OLD_HALLS[place.built.hall];
  // Buildings from before the plots cost gold paid for theirs.
  place.cleared=[...new Set([...FREE_PLOTS,...Object.values(place.plots)])].filter(plot=>plot!=='hall');
  const sites=Object.values(place.sites);
  place.sites={};
  for(const site of sites){
    site.at=site.key;
    if(site.order==='build'){
      site.key='build:'+site.at;
      if(site.at==='hall')site.level=place.built.hall+1;
    }
    if(site.forget){delete workerIn(place,site.crew[0])?.skills[site.forget];delete site.forget;}
    if(ORDERS[site.order]?.stay){site.left=0;delete site.plan;}
    place.sites[site.key]=site;
  }
  // Groups on the road finish their trip. The free places make room for new ones.
  place.spots=place.spots.filter(spot=>spot.left);
  const {lands}=freshCamp();
  for(const spot of place.spots)lands[spot.slot]=place.lands[spot.slot];
  place.lands=lands;
  const away=new Set([...place.spots,...Object.values(place.sites)].flatMap(post=>post.crew));
  for(const worker of place.workers)if(!away.has(worker.id))worker.energy=maxEnergy(worker);
  place.food=Math.max(place.food,2*place.workers.length);
  delete place.known;
}
const workerIn=(place,id)=>place.workers.find(worker=>worker.id===id);
// Before the Card Workshop three buildings made one card each. Work that was under way
// in an older save is done at once.
function finishOldCards(place){
  for(const site of Object.values(place.sites))if(['masterwork','gem_heart','war_council'].includes(site.order)){
    delete place.sites[site.key];
    storeCard(newCard(site.order));
  }
}
const buildingLevel=key=>profile.camp?.built[key]||0;
// The best one, when there are several of a kind.
const bestLevel=kind=>Math.max(0,...copyKeys(kind).map(buildingLevel));
const workerRoom=()=>5*buildingLevel('hall');
const openRegions=place=>REGIONS.filter(region=>region.hall<=place.built.hall);
const spotCount=place=>openRegions(place).reduce((sum,region)=>sum+region.lands.length,0);
const campRunning=()=>!!mapData&&!!profile.run&&!daily;
const between=(low,high)=>low+Math.floor(Math.random()*(high-low+1));

// ── WORKERS ──────────────────────────────────────────
function newWorker(charm=0){
  const place=camp();
  const skills={};
  const known=shuffle(Object.keys(SKILLS));
  // A village where nobody can fight finds a fighter next.
  if(!place.workers.some(worker=>worker.skills.fighting))known.sort((a,b)=>(b==='fighting')-(a==='fighting'));
  // A bigger village draws people who have worked before.
  const level=1+Math.floor(buildingLevel('hall')/3)+(chance()<.25+charm*.1?SKILL_LEVELS:0);
  const count=pickWeighted(Array.from({length:roomAt(level)},(_,index)=>[index+1,1/(index+1)]));
  for(const skill of known.slice(0,count))skills[skill]=chance()<.15+charm*.1?2:1;
  const kind=pickKind();
  return {name:newName(place,kind),face:newFace(place,kind),skills,quirk:chance()<.6?pickOne(Object.keys(QUIRKS)):null,level};
}
const pickKind=()=>chance()<.5?'men':'women';
const kindOfName=name=>Object.keys(WORKER_NAMES).find(kind=>WORKER_NAMES[kind].includes(name));
// Nobody is named after somebody who lives here or who died here.
function newName(place,kind){
  const used=new Set([...place.workers,...(place.fallen||[])].map(({name})=>name)),free=WORKER_NAMES[kind].filter(name=>!used.has(name));
  return pickOne(free.length?free:WORKER_NAMES[kind]);
}
// Any face of this kind, but one that the fewest people here have.
function newFace(place,kind){
  const faces=Array.from({length:FACES},(_,face)=>face).filter(face=>faceKind(face)===kind);
  const uses=face=>place.workers.filter(worker=>worker.face===face).length,least=Math.min(...faces.map(uses));
  const rare=faces.filter(face=>uses(face)===least);
  return pickOne(rare);
}
// Workers from before keep their face, unless it never fitted their name.
function keepFace(place,worker){
  const own=OLD_FACES.indexOf(worker.name),face=own<0?(worker.look||0)%OLD_FACES.length:own,kind=kindOfName(worker.name);
  worker.face=kind&&faceKind(face)!==kind?newFace(place,kind):face;
  delete worker.look;
}
function hire(place,{name,face,skills,quirk=null,level=1}){
  const kind=kindOfName(name)||(face===undefined?pickKind():faceKind(face));
  const worker={id:place.nextId++,name:name||newName(place,kind),face:face??newFace(place,kind),skills,quirk,level,done:0,hurt:0};
  worker.energy=maxEnergy(worker);
  place.workers.push(worker);
  best('bestCrew',place.workers.length);
  return worker;
}
// ── What a level brings ──
const maxEnergy=worker=>5+(worker.quirk==='tireless'?2:0)+Math.floor(worker.level/2);
const roomAt=level=>Math.min(MOST_SKILLS,1+Math.floor((level-1)/SKILL_LEVELS));
// How many skills a worker can hold. Somebody who already knew more keeps them.
const skillRoom=worker=>roomAt(worker.level);
const xpNeeded=worker=>worker.level<WORKER_TOP?XP_FIRST+XP_MORE*worker.level:0;
// What the next level adds, for the worker's page.
const levelGains=level=>({share:LEVEL_SHARE,energy:Math.floor(level/2)-Math.floor((level-1)/2),skills:roomAt(level)-roomAt(level-1)});
const workerById=id=>workerIn(camp(),id);
// How a worker is doing: hurt, rest, wait (for the rest of the group), work, tired, low or free.
function workerMood(worker){
  if(worker.hurt)return 'hurt';
  const post=postOf(worker.id);
  if(post)return post.order==='rest'?'rest':post.left||postRules(post).stay||crewReady(post)?'work':'wait';
  return worker.energy<1?'tired':worker.energy<=maxEnergy(worker)/3?'low':'free';
}
function dismissWorker(id){
  const place=camp();
  if(place.workers.length<2||(postOf(id)&&postOf(id).order!=='rest'))return false;
  takeBack(id);
  place.helper=true;
  place.workers=place.workers.filter(worker=>worker.id!==id);
  return true;
}
const skillList=worker=>Object.entries(worker.skills).sort((a,b)=>b[1]-a[1]);

// ── POSTS ────────────────────────────────────────────
// A post is a spot on the land or a building with work in it. Its crew can be
// taken back or sent elsewhere for free until time moves for the first time.
const allPosts=place=>[...place.spots,...Object.values(place.sites)];
const postOf=id=>allPosts(profile.camp).find(post=>post.crew.includes(id));
const postByKey=key=>allPosts(profile.camp).find(post=>post.key===key);
// The building a post belongs to. Construction has a key of its own, so that the inn
// can have guests while it gets more beds.
const placeOf=post=>post.at||post.key;
const buildSite=key=>camp().sites['build:'+key];
const bedCount=(key='lodge')=>buildingLevel(key)&&1+2*buildingLevel(key);
function postRules(post){
  if(post.type){
    const job={need:1,rarity:0,...JOB_TYPES[post.type]},foe=foeOf(post);
    job.risk*=post.slot===undefined?1:regionAt(post.slot).danger;
    job.food=job.goods?.food>=1?0:mealFor(job.rows);
    if(buildingLevel('stables')>1&&job.energy>1)job.energy--;
    if(foe)return {...job,name:FOE_TITLES[job.tier]+foe.name};
    return post.rare?{...job,name:'Rich '+job.name,need:Math.max(RICH.need,job.need),seats:RICH.seats,rarity:RICH.rarity}:job;
  }
  const at=placeOf(post);
  if(post.order==='build'){
    const rows=BUILD_ROWS[post.level];
    return {name:`Build: ${buildingOf(at).name}`,skill:'building',rows,energy:BUILD_ENERGY,food:mealFor(rows),seats:BUILD_SEATS,need:1,risk:0};
  }
  const order=ORDERS[post.order];
  const lesson=post.order==='train',better=lesson&&buildingLevel(at)>1;
  const seats=post.order==='rest'?bedCount(at):order.crew?KEEPERS[buildingLevel(at)]:better?3:1;
  const rows=better?order.rows-2:order.rows,rules={need:1,risk:0,...order,rows,...order.about?.(post),seats};
  return {...rules,food:order.stay?0:mealFor(rules.rows)};
}
// What each worker eats before a job.
const mealFor=rows=>MEALS[rows>=LONG_JOB?1:0];
const spotRarity=post=>postRules(post).rarity||0;
const ONE_ONLY=['card','ink','worker','loot','herb','rainbow'];
const bestRank=(crew,skill)=>Math.max(0,...crew.map(worker=>worker.skills[skill]||0));
const meetsNeeds=(crew,needs={})=>Object.entries(needs).every(([skill,rank])=>bestRank(crew,skill)>=rank);

// What one worker adds, where 1 is somebody new to the work.
const handWorth=(worker,skill)=>1+SKILL_SHARE[worker.skills[skill]||0]+(worker.level-1)*LEVEL_SHARE;
const teamBonus=size=>1+TEAM_PAY*Math.max(0,size-1);
const HELP_SPEED=.75,BUILDER_SPEED=.25;
// What this group would do at this post. Everyone brings back a share of their own,
// and a bigger share for each friend who comes along. Only construction goes faster.
function postPlan(post,crew){
  const rules=postRules(post);
  const wild=!!post.type,building=post.order==='build';
  const extra=Math.max(0,crew.length-rules.need);
  const hands=crew.map(worker=>handWorth(worker,rules.skill));
  // Seats that still have to be filled count as somebody new.
  while(hands.length<rules.need)hands.push(1);
  // The pay of a place is meant for its smallest group.
  const share=hands.reduce((sum,hand)=>sum+hand,0)/rules.need*teamBonus(hands.length)/teamBonus(rules.need);
  const team=(wild||rules.crew)&&crew.length>1?Math.round((teamBonus(crew.length)-1)*100):0;
  const speed=building?1+HELP_SPEED*extra+BUILDER_SPEED*crew.reduce((sum,worker)=>sum+(worker.skills.building||0),0):1;
  const long=wild&&rules.rows>=LONG_JOB;
  const saved=(long&&crew.some(worker=>worker.skills.scouting)?1:0)+(long&&buildingLevel('stables')?1:0)
    +(post.type==='village'||post.order==='recruit'?bestRank(crew,'charm'):0);
  // Friends watch each other's backs.
  const company=Math.max(.4,1-.3*Math.max(0,crew.length-1));
  const safer=(1-.2*bestRank(crew,'fighting'))*[1,.75,.6][bestLevel('infirmary')]*company;
  // A keeper brings in parts of a good, which add up. All others come home with whole ones.
  const whole=amount=>rules.crew?Math.round(amount*10)/10:Math.round(amount);
  const gains=(post.pay||rules.pay?.(post)||[]).map(gain=>({...gain,amount:ONE_ONLY.includes(gain.kind)?1:rules.flat?gain.amount:whole(gain.amount*share),
    ...(gain.chance?{chance:Math.min(1,gain.chance*share)}:{})}));
  return {gains,team,rows:Math.max(1,Math.round((rules.rows||1)/speed)-saved),risk:Math.min(.95,(rules.risk||0)*safer)};
}
// What each worker learns from a post. The wilds teach much more than the village.
function jobXp(post){
  const rules=postRules(post);
  if(rules.tier)return Math.round(rules.rows*FIGHT_XP[rules.tier]);
  if(post.type)return Math.round(rules.rows*WILD_XP*(1+rules.rarity/2));
  if(post.order==='build')return BUILD_XP;
  return ['rest','care','train','forget'].includes(post.order)?0:HOME_XP;
}
// Food made and eaten on each step, if everyone goes on like this.
function foodPlan(){
  const place=camp();
  let made=0,eaten=0;
  for(const key of Object.keys(place.built))if(GROWS[kindOf(key)]?.kind==='food')made+=growsNow(key);
  for(const post of allPosts(place)){
    const rules=postRules(post),crew=post.crew.map(workerById),kind=GROWS[kindOf(post.key)]?.kind;
    if(rules.crew){
      if(kind==='food')made+=crew.length?postPlan(post,crew).gains[0].amount:0;
      else eaten+=crew.length/SHIFT;
    }else if(!rules.stay&&crew.length){
      const rows=post.rows||postPlan(post,crew).rows;
      eaten+=rules.food*crew.length/rows;
      for(const gain of (post.plan||postPlan(post,crew)).gains)if(gain.kind==='food')made+=gain.amount/rows;
    }
  }
  eaten+=place.workers.filter(worker=>!worker.hurt&&worker.quirk!=='light'&&!postOf(worker.id)&&worker.energy<maxEnergy(worker)).length;
  const round=amount=>Math.round(amount*10)/10;
  return {made:round(made),eaten:round(eaten)};
}
// What a worker who has not left yet gets back when called away: energy and food.
function costBack(worker){
  const post=postOf(worker.id);
  return post&&!post.left?postRules(post):{energy:0,food:0};
}
// Why this worker can't go there, or an empty string.
function placeProblem(worker,post){
  const rules=postRules(post),back=costBack(worker);
  if(worker.hurt)return `${worker.name} is hurt`;
  if(postOf(worker.id)?.left)return `${worker.name} is away`;
  if(post.left)return 'Work has already started';
  if(post.leaving)return 'This place is going away';
  if(post.crew.length>=rules.seats&&!post.crew.includes(worker.id))return post.order==='rest'?'No free bed':'No free place';
  if(post.order==='rest'&&worker.energy>=maxEnergy(worker))return `${worker.name} is not tired`;
  if(post.order==='train'&&skillProblem(worker,post.skill))return skillProblem(worker,post.skill);
  if(rules.everyone&&!worker.skills[rules.everyone])return `Everyone needs ${SKILLS[rules.everyone].name.toLowerCase()}`;
  if(worker.energy+back.energy<rules.energy)return `${worker.name} is too tired`;
  if(!canPay({food:rules.food-back.food}))return 'Not enough food';
  // The skill comes first. Friends without it may join once somebody who has it is there.
  if(!meetsNeeds([...post.crew.map(workerById),worker],rules.needs))return `First send ${skilledWorker(rules.needs)}`;
  return '';
}
function placeWorker(id,key){
  const worker=workerById(id),post=postByKey(key);
  if(!worker||!post||post.crew.includes(id)||placeProblem(worker,post))return false;
  takeBack(id);
  const rules=postRules(post);
  worker.energy-=rules.energy;
  pay({food:rules.food});
  post.crew.push(id);
  return true;
}
function takeBack(id){
  const post=postOf(id);
  if(!post||post.left)return false;
  const rules=postRules(post),place=profile.camp;
  post.crew=post.crew.filter(other=>other!==id);
  workerById(id).energy+=rules.energy;
  addStock('food',rules.food);
  if(!post.crew.length&&!post.type){
    for(const [key,amount] of Object.entries(post.paid||{}))addStock(key,amount);
    delete place.sites[post.key];
    if(post.order==='build'&&!buildingLevel(post.at))delete place.plots[post.at];
  }
  return true;
}
const skilledWorker=needs=>{
  const [[skill,rank]]=Object.entries(needs);
  return `a worker with ${SKILLS[skill].name.toLowerCase()}${rank>1?` rank ${rank}`:''}`;
};
// What a group still needs before it can leave, or an empty string when it is ready.
function crewLacks(post){
  const rules=postRules(post),missing=rules.need-post.crew.length;
  if(!meetsNeeds(post.crew.map(workerById),rules.needs))return skilledWorker(rules.needs);
  return missing>0?`${missing} more worker${missing>1?'s':''}`:'';
}
const crewReady=post=>!crewLacks(post);
// Nobody stands at a place where nothing happens: groups that can't leave come home.
function sendShortHome(){
  const news=[];
  for(const post of allPosts(camp())){
    if(post.left||!post.crew.length||postRules(post).stay||crewReady(post))continue;
    const names=post.crew.map(id=>workerById(id).name).join(' and '),lacks=crewLacks(post);
    for(const id of [...post.crew])takeBack(id);
    news.push(`${names} came home. ${postRules(post).name} needs ${lacks}.`);
  }
  return news;
}

// ── WORK IN THE VILLAGE ──────────────────────────────
const gearLimit=order=>order.limit||(order.gear in CAMP_COLORS?BOOST_LIMIT:GEAR_LIMIT);
// The storage never holds more gear than one run can use.
function orderProblem(id,post={}){
  const order=ORDERS[id];
  if(buildingLevel(post.at||order.at)<(order.level||1))return 'Improve this building first';
  if(order.gear&&storedGear(order.gear)>=gearLimit(order))return `You already have ${gearLimit(order)}`;
  const reason=order.problem?.(post);
  if(reason)return reason;
  if(order.cost&&!canPay(order.cost(post)))return 'Not enough goods';
  return '';
}
// `at` is the key of the building.
function startWork(at,orderId,workerId,extra={}){
  const place=camp(),worker=workerById(workerId);
  const key=orderId==='build'?'build:'+at:at,site=place.sites[key];
  if(site)return site.order===orderId&&placeWorker(workerId,key);
  const post={key,at,order:orderId,crew:[],left:0,...extra};
  if(orderId!=='build'&&(ORDERS[orderId]?.at!==kindOf(at)||orderProblem(orderId,post)))return false;
  if(!worker||placeProblem(worker,post))return false;
  const cost=orderId==='build'?buildPrice(at):ORDERS[orderId].cost?.(post);
  // Goods for the work and a meal for the worker.
  if(!canPay({...cost,food:(cost?.food||0)+postRules(post).food-costBack(worker).food}))return false;
  takeBack(workerId);
  if(cost){pay(cost);post.paid=cost;}
  place.sites[key]=post;
  return placeWorker(workerId,key);
}
// ── PLOTS ────────────────────────────────────────────
// A building takes its plot when the work on it begins. districtOpen is up to the
// Great Hall, and then each plot is bought.
const buildingOn=plot=>Object.keys(camp().plots).find(id=>camp().plots[id]===plot);
const plotsInReach=()=>DISTRICTS.filter(district=>district.hall<=buildingLevel('hall')).flatMap(district=>district.plots);
const plotOpen=plot=>plot==='hall'||camp().cleared.includes(plot);
const openPlots=()=>plotsInReach().filter(plotOpen);
function plotPrice(){
  const bought=Math.max(0,camp().cleared.length-FREE_PLOTS.length);
  return Object.fromEntries(Object.entries(PLOT_PRICE).map(([key,[first,more]])=>[key,first+more*bought]));
}
function openPlot(plot){
  if(!plotsInReach().includes(plot)||plotOpen(plot)||!canPay(plotPrice()))return false;
  pay(plotPrice());
  camp().cleared.push(plot);
  return true;
}
const freePlots=()=>openPlots().filter(plot=>!buildingOn(plot));
const homePlot=id=>LOTS.includes(id)&&!buildingOn(id)?id:freePlots()[0];
// The key for one more building of a kind, or null when the village has all it may have.
const nextCopy=kind=>copyKeys(kind).find((key,index)=>!camp().plots[key]&&(COPIES[kind]?.[index]||1)<=buildingLevel('hall'))||null;
// The Great Hall level that the next step of a building needs.
function hallFor(key){
  const kind=kindOf(key),level=buildingLevel(key);
  return Math.max(BUILDINGS[kind].levels[level]?.hall||1,level?1:COPIES[kind]?.[copyKeys(kind).indexOf(key)]||1);
}
// Why the next step of a building can't begin yet, or an empty string.
function buildProblem(key){
  if(hallFor(key)>buildingLevel('hall'))return `Needs Great Hall ${ROMAN[hallFor(key)]}`;
  return canPay(buildPrice(key))?'':'Not enough goods';
}
const ROMAN=['','I','II','III','IV','V','VI','VII','VIII','IX','X'];
function startBuilding(key,workerId,plot=camp().plots[key]||homePlot(key)){
  if(!copyKeys(kindOf(key)).includes(key)||!buildPrice(key)||buildProblem(key)||!openPlots().includes(plot)||![undefined,key].includes(buildingOn(plot)))return false;
  if(!startWork(key,'build',workerId,{level:buildingLevel(key)+1}))return false;
  camp().plots[key]??=plot;
  return true;
}
// Two buildings trade places when the plot is taken.
function moveBuilding(id,plot){
  const {plots}=camp(),other=buildingOn(plot);
  if(!plots[id]||!openPlots().includes(plot)||[id,plot,other].includes('hall')||other===id)return false;
  if(other)plots[other]=plots[id];
  plots[id]=plot;
  return true;
}
// ── SKILLS ──
function skillProblem(worker,skill){
  const rank=worker.skills[skill]||0;
  if(rank>=TOP_RANK)return `${worker.name} is an expert already`;
  if(rank||skillList(worker).length<skillRoom(worker))return '';
  const level=Array.from({length:WORKER_TOP},(_,index)=>index+1).find(level=>roomAt(level)>skillList(worker).length);
  return level?`${worker.name} can learn one more at level ${level}`:`${worker.name} knows ${MOST_SKILLS} skills`;
}
function startTraining(workerId,skill,at='yard'){
  const worker=workerById(workerId),site=camp().sites[at];
  if(!worker||!SKILLS[skill]||skillProblem(worker,skill)||(site&&site.skill!==skill))return false;
  return startWork(at,'train',workerId,{skill});
}
function forgetSkill(workerId,skill,at='yard'){
  const worker=workerById(workerId);
  if(!worker?.skills[skill]||camp().sites[at])return false;
  return startWork(at,'forget',workerId,{skill});
}
const buildPrice=key=>{
  const next=buildingOf(key).levels[buildingLevel(key)];
  if(!next)return null;
  const {text,hall,...price}=next;
  return price;
};
function finishBuilding(key){
  const {built}=camp();
  built[key]=buildingLevel(key)+1;
  count('built');
  best('bestCamp',new Set(Object.keys(built).filter(id=>!buildingOf(id).hero).map(kindOf)).size);
  openPlaces(camp());
}

// ── GOODS ────────────────────────────────────────────
// Gold lies in the storage, everything else in the village.
const inStock=key=>key==='gold'?store().gold:key in GEMS?camp().gems[key]:camp()[key];
const canPay=cost=>Object.entries(cost).every(([key,amount])=>inStock(key)>=amount);
function addStock(key,amount){
  if(key==='gold')store().gold+=amount;
  else if(key in GEMS)camp().gems[key]+=amount;
  else camp()[key]+=amount;
}
function pay(cost){
  for(const [key,amount] of Object.entries(cost))addStock(key,-amount);
}
// Only small gems can be sold.
function sellStock(key,amount){
  const kind=key in CAMP_COLORS?'gems':key;
  if(!buildingLevel(kind==='gems'?'prospector':'market')||!amount||!canPay({[key]:amount}))return 0;
  pay({[key]:amount});
  const gold=saleValue(key,amount);
  store().gold+=gold;
  return gold;
}
const saleValue=(key,amount)=>Math.floor(amount*GOOD_WORTH[key in CAMP_COLORS?'gems':key]*SALE_SHARE[buildingLevel('market')]);
// Hands over what a job brought in and says what it was. Goods stay in the
// village and the rest goes to the storage.
function payOut({kind,amount,color,size,rarities,rank},charm=0,foe=null,shardRate=villagePay()){
  const place=camp();
  if(kind in GOODS){place[kind]+=amount;return `${amount} ${GOODS[kind].toLowerCase()}`;}
  if(kind==='gems'||kind==='rainbow'){
    const key=kind==='gems'?gemKey(color,size):kind;
    place.gems[key]+=amount;
    return kind==='gems'?gemText(amount,key):'a rainbow gem';
  }
  if(kind==='gold'){store().gold+=amount;return `${amount} gold`;}
  if(kind==='shards')return `${storeShards(amount*shardRate)} shards`;
  if(kind==='ink'||kind==='herb')return storeItem(kind);
  if(kind==='loot')return storeItem(foe?rollLoot(foe,true).item:pickWeighted(STRONG_LOOT));
  if(kind==='card'){
    if(!rarities)return findPlan(foe);
    // A gem trade at the Jeweler gives the card itself.
    const [card]=randomCards(1,rarities);
    if(rank)card.rank=rank;
    return storeCard(card);
  }
  if(place.workers.length>=workerRoom()){
    place.wood+=8;
    return '8 wood. A stranger wanted to join, but the Great Hall is full';
  }
  const recruit=hire(place,newWorker(charm));
  return `${recruit.name}, who wants to join`;
}

// ── TIME ─────────────────────────────────────────────
// A strong hero runs through an old world several times as fast. To make up for a part
// of that, any world before the newest asks for two map rows per step. A row that is
// left over counts in the next run.
const rowsPerStep=()=>campRunning()&&worldsBack(gcMeta,world)?2:1;
// How many map rows it takes until this many steps are done.
const mapRows=steps=>Math.max(1,steps*rowsPerStep()-(campRunning()?camp().passed||0:0));
function passRow(){
  const place=camp();
  place.passed=(place.passed||0)+1;
  if(place.passed<rowsPerStep())return sendShortHome();
  place.passed=0;
  return campStep();
}
function finishPost(post,news){
  const place=camp(),rules=postRules(post);
  const crew=post.crew.map(workerById);
  const {gains,risk}=post.plan;
  const names=crew.map(worker=>worker.name).join(' and ');
  if(post.type)place.spots.splice(place.spots.indexOf(post),1);
  else delete place.sites[post.key];
  const at=placeOf(post);
  // Somebody always stays alive to look after the village.
  const dead=isDeadly(rules)?crew.filter(()=>Math.random()<DEATH_RISK).slice(0,place.workers.length-1):[];
  const back=crew.filter(worker=>!dead.includes(worker));
  const hurt=back.filter(worker=>Math.random()<risk*(worker.quirk==='careful'?.5:1));
  for(const worker of dead)news.push(bury(worker,post));
  if(post.order==='build'){
    finishBuilding(at);
    news.push(`${names} finished the ${buildingOf(at).name}.`);
  }else if(post.order==='train')for(const worker of crew){
    worker.skills[post.skill]=Math.min(TOP_RANK,(worker.skills[post.skill]||0)+1);
    news.push(`${worker.name} is now ${RANK_NAMES[worker.skills[post.skill]].toLowerCase()} at ${SKILLS[post.skill].name.toLowerCase()}.`);
  }else if(post.order==='forget'){
    delete crew[0].skills[post.skill];
    news.push(`${names} forgot ${SKILLS[post.skill].name.toLowerCase()}.`);
  }else if(rules.gear){
    store().gear.push(rules.gear);
    news.push(`${names} finished: ${rules.name}.`);
  }else if(rules.finish){
    news.push(`${names} ${rules.finish(post)}.`);
  }else if(rules.makes){
    const [kind,amount]=rules.makes;
    addStock(kind,amount);
    news.push(`${names} made ${materialText(amount,kind)}.`);
  }else if(rules.item){
    for(let made=1;made<batchOf(rules);made++)storeItem(rules.item);
    const name=storeItem(rules.item);
    news.push(`${names} made ${batchOf(rules)>1?batchOf(rules)+' × ':''}${name}.`);
  }else if(rules.tier&&hurt.length===back.length){
    // Nobody was left standing to carry anything home.
    news.push(`${names} lost the fight: ${rules.name}.`);
  }else{
    const lucky=crew.some(worker=>worker.quirk==='lucky')&&Math.random()<.15;
    const found=gains.filter(gain=>!gain.chance||Math.random()<gain.chance).map(gain=>{
      let {amount}=gain;
      if(!ONE_ONLY.includes(gain.kind)){
        if(lucky)amount*=2;
        if(hurt.length===crew.length)amount=Math.floor(amount/2);
      }
      return payOut({...gain,amount},bestRank(crew,'charm'),foeOf(post),post.worth/post.rows);
    });
    news.push(`${names} ${rules.tier?`won against ${foeOf(post)?.name||rules.name} and brought`:`${crew.length>1?'are':'is'} back with`} ${found.join(' and ')}.${lucky?' Lucky!':''}`);
  }
  // A skilled crafter wastes less.
  if(post.paid&&!post.type&&!rules.pay&&!['build','train','forget'].includes(post.order)&&Math.random()<.25*bestRank(crew,rules.skill)){
    for(const [key,amount] of Object.entries(halfOf(post.paid)))addStock(key,amount);
    news.push('Half of the goods were left over.');
  }
  for(const worker of hurt){
    worker.hurt=HURT_ROWS;
    news.push(`${worker.name} got hurt.`);
  }
  // The first finished job brings a second pair of hands.
  if(!place.helper){
    place.helper=true;
    if(place.workers.length<2){
      const friend=hire(place,newWorker());
      news.push(`${friend.name} saw your village and wants to stay.`);
    }
  }
  if(!['build','train','forget'].includes(post.order))count(rules.finish||rules.makes||rules.item||rules.gear?'crafted':'jobs');
  for(const worker of back)learn(worker,rules.skill,news,jobXp(post));
}
// ── DEATH ──
const isDeadly=rules=>!!rules.tier&&rules.rarity===RARITY_NAMES.length-1;
// Takes a worker out of the village for good. `told` is false until the player has seen it on
// the map, and `mourned` until it was closed in the village.
function bury(worker,post){
  const place=profile.camp,foe=foeOf(post)?.name||postRules(post).name,region=regionAt(post.slot||0).name;
  place.workers=place.workers.filter(other=>other!==worker);
  place.fallen=[...(place.fallen||[]),{name:worker.name,face:worker.face,level:worker.level,skills:worker.skills,foe,region,at:Date.now(),told:false,mourned:false}].slice(-FALLEN_KEPT);
  return `${worker.name} died in the fight against the ${foe}.`;
}
const fallenText=({foe,region})=>`Killed by the ${foe} in the ${region}.`;
function learn(worker,skill,news,xp){
  if(worker.level>=WORKER_TOP)return;
  worker.done+=xp*(worker.quirk==='quick'?2:1);
  if(worker.done<xpNeeded(worker))return;
  worker.done-=xpNeeded(worker);
  worker.level++;
  // Doing what they are good at makes a worker better at it.
  const grows=worker.skills[skill]&&worker.skills[skill]<TOP_RANK&&worker.level%2===0;
  if(grows)worker.skills[skill]++;
  news.push(`${worker.name} is now level ${worker.level}${grows?` and ${RANK_NAMES[worker.skills[skill]].toLowerCase()} at ${SKILLS[skill].name.toLowerCase()}`:''}.`);
}
// Everybody at home who is not fully rested takes a free bed, the most tired first. They can be
// called out of it at any time.
function goToBed(place){
  const beds=copyKeys('lodge').filter(buildingLevel),left=worker=>worker.energy/maxEnergy(worker)+(worker.quirk==='light'?1:0);
  for(const worker of place.workers.filter(worker=>!worker.hurt&&worker.energy<maxEnergy(worker)&&!postOf(worker.id)).sort((a,b)=>left(a)-left(b)))
    if(!beds.some(key=>startWork(key,'rest',worker.id)))return;
}
const healSpeed=(worker,carer)=>(1+bestLevel('infirmary')+carer)*(worker.quirk==='hardy'?2:1);
const bestCarer=place=>Math.max(0,...copyKeys('infirmary').map(key=>place.sites[key]).filter(site=>site?.order==='care').map(site=>1+bestRank(site.crew.map(workerById),'healing')));
const healSteps=worker=>Math.ceil(worker.hurt/healSpeed(worker,bestCarer(camp())));
function recover(place,working,news){
  const carer=bestCarer(place);
  for(const worker of place.workers){
    if(working.has(worker.id))continue;
    if(worker.hurt){
      worker.hurt=Math.max(0,worker.hurt-healSpeed(worker,carer));
      if(!worker.hurt)news.push(`${worker.name} is healthy again.`);
      continue;
    }
    const post=postOf(worker.id);
    const room=maxEnergy(worker)-worker.energy;
    if(post&&post.order!=='rest')continue;
    // Guests of the inn eat nothing. At home a tired worker needs food, or twice the time.
    let gain=0;
    if(post)gain=REST_ENERGY[buildingLevel(placeOf(post))];
    else if(room>0){
      if(worker.quirk==='light')gain=2;
      else if(place.food>0){place.food--;gain=1;}
      else gain=(worker.hungry=!worker.hungry)?0:1;
    }
    worker.energy+=Math.min(room,gain);
    if(post&&worker.energy>=maxEnergy(worker))takeBack(worker.id);
  }
}
// Keepers bring in a little on every step. Once in a shift they eat and learn. Somebody
// without food waits for it.
function tend(post,news){
  const place=camp(),rules=postRules(post),{kind}=GROWS[kindOf(post.at)],crew=[];
  for(const id of post.crew){
    const worker=workerById(id);
    worker.shift=(worker.shift||0)+1;
    if(worker.shift>=SHIFT){
      if(kind!=='food'&&place.food<1){worker.shift--;continue;}
      if(kind!=='food')place.food--;
      worker.shift=0;
      learn(worker,rules.skill,news,HOME_XP);
    }
    crew.push(worker);
  }
  if(!crew.length)return;
  post.part=(post.part||0)+postPlan(post,crew).gains[0].amount;
  const amount=Math.floor(post.part+1e-6);
  post.part-=amount;
  place[kind]+=amount;
}
// One step of time. Returns what happened in the village.
function campStep(){
  const place=camp(),news=sendShortHome();
  const working=new Set();
  goToBed(place);
  for(const post of allPosts(place)){
    const rules=postRules(post);
    if(rules.crew){tend(post,news);continue;}
    if(rules.stay||!post.crew.length)continue;
    post.crew.forEach(id=>working.add(id));
    if(!post.left){
      post.plan=postPlan(post,post.crew.map(workerById));
      post.left=post.rows=post.plan.rows;
    }
    // Each row is worth what its run pays, so work done in an old world can't be
    // cashed in at full price in a newer one.
    post.worth=(post.worth??(post.rows-post.left)*villagePay())+villagePay();
    if(--post.left<=0)finishPost(post,news);
  }
  for(const key of Object.keys(place.built)){
    const grown=growsNow(key),{kind}=GROWS[kindOf(key)]||{};
    if(kind==='shards'&&grown)storeShards(grown*villagePay());
    else if(grown){
      // Parts of a good wait until they make a whole one.
      const parts=place.parts??={},sum=(parts[kind]||0)+grown;
      place[kind]+=Math.floor(sum);
      parts[kind]=sum%1;
    }
  }
  recover(place,working,news);
  goToBed(place);
  for(const tick of villageClocks)tick(place,news);
  // Free places move on in the end. One that was cleared makes room for another at once.
  const cleared=place.spots.filter(spot=>spot.leaving).map(spot=>spot.slot);
  place.spots=place.spots.filter(spot=>spot.crew.length||--spot.stay>0);
  for(const slot of cleared)addSpot(place,slot);
  fillSpots(place,FOUND);
  return news;
}

// ── THE LAND ─────────────────────────────────────────
// What a place pays its smallest group: a fair wage for the work, more for a rare
// place, a bigger group, a skill that is asked for and a region that is good for it.
function spotPay(type,{region=REGIONS[0],rich=false}={}){
  const job={need:1,rarity:0,goods:{},...JOB_TYPES[type]};
  const need=rich?Math.max(RICH.need,job.need):job.need,rarity=rich?RICH.rarity:job.rarity;
  const wage=WORK_GOLD*need*job.rows*teamBonus(need)*RARITY_PAY[rarity]*(job.needs&&!job.tier?NEEDS_PAY:1)*region.pay;
  let goods=Object.entries(job.goods);
  if(rich){
    const [[kind,share]]=goods,second=RICH.with[kind];
    if(second)goods=[[kind,share*RICH.share],[second,RICH.second]];
  }
  let color;   // all gems of one place have the same color
  const gem=(kind,size)=>kind==='gems'?{color:color??=pickOne(Object.keys(CAMP_COLORS)),...(size?{size}:{})}:{};
  return [...goods.map(([kind,share])=>{
    const amount=wage*share/GOOD_WORTH[kind]*(region.best.includes(kind)?BEST_PAY:1)*(kind==='gold'&&!job.tier?GOLD_PLACE_PAY:1);
    return {kind,amount:Math.max(1,Math.round(amount*(.88+Math.random()*.24))),...gem(kind)};
  }),...(job.pay||[]).map(([kind,low,high,chance,size])=>({kind,amount:between(low,high),...(chance?{chance}:{}),...gem(kind,size)}))];
}
// How well a place fits the village. One that nobody can do shows up less often.
const spotWeight=(job,skills)=>job.weight*(!job.needs||Object.keys(job.needs).some(skill=>skills.has(skill))?1:.4);
// stay is how many steps the place still waits, most how many it had at first.
function makeSpot(type,slot,{rich=false,...extra}={}){
  const stay=between(...STAY)+3*buildingLevel('watchtower');
  return {key:'spot'+profile.camp.nextSpot++,type,slot,pay:spotPay(type,{region:regionAt(slot),rich}),stay,most:stay,crew:[],left:0,...(rich?{rare:true}:{}),...extra};
}
function newFight(place,slot){
  const type=pickWeighted(FIGHTS.findLast(([hall])=>hall<=place.built.hall)[1]),{tier}=JOB_TYPES[type];
  if(type==='bandits')return makeSpot(type,slot);
  const spot=makeSpot(type,slot,{foe:pickOne(WILD_FOES[type][place.lands[slot]])});
  const card=RARE_CARDS[spot.foe];
  // A card that is known already makes room for a random blueprint, from strong enemies only.
  if(card&&!hasPlan(card))spot.pay.push({kind:'card',amount:1,chance:FOE_CARD[tier]});
  else if(tier>2)spot.pay.push({kind:'card',amount:1,chance:FOE_CARD[tier]/2});
  return spot;
}
function newSpot(place,slot){
  const region=regionAt(slot),land=place.lands[slot];
  if(place.spots.filter(spot=>JOB_TYPES[spot.type].tier).length<fightLimit(place)&&Math.random()<FIGHT_CHANCE)return newFight(place,slot);
  const skills=new Set(place.workers.flatMap(worker=>Object.keys(worker.skills)));
  // One region never shows the same place twice.
  const taken=place.spots.filter(spot=>regionAt(spot.slot)===region).map(spot=>spot.type);
  const known=Object.entries(JOB_TYPES).filter(([id,job])=>job.land===land&&!taken.includes(id)&&(job.need||1)<=place.workers.length+1);
  const weigh=jobs=>jobs.map(([id,job])=>[id,spotWeight(job,skills)]);
  const plain=known.filter(([,job])=>!job.event&&!job.rarity);
  const rich=plain.length&&place.workers.length>=RICH.need&&!place.spots.some(spot=>spot.rare&&regionAt(spot.slot)===region)&&Math.random()<region.rare;
  if(!known.length)return null;
  return makeSpot(pickWeighted(weigh(rich?plain:known)),slot,{rich});
}
function addSpot(place,slot){
  const spot=newSpot(place,slot);
  if(spot)place.spots.push(spot);
}
const usedSlots=place=>new Set(place.spots.map(spot=>spot.slot));
// How many places should be waiting for workers.
const waitingPlaces=place=>WAITING+Math.ceil(WAITING_EACH*place.workers.length)+[0,1,3][buildingLevel('watchtower')];
// Finds new places until enough of them wait. Each missing one shows up by chance.
function fillSpots(place,odds){
  const used=usedSlots(place),empty=shuffle(openRegions(place).flatMap(slotsOf).filter(slot=>!used.has(slot)));
  for(let missing=waitingPlaces(place)-place.spots.filter(spot=>!spot.left).length;missing>0&&empty.length;missing--)
    if(Math.random()<odds)addSpot(place,empty.pop());
  fillBasics(place);
}
// Keeps food within reach of any worker, and wood or stone.
function fillBasics(place){
  const open=kind=>place.spots.some(spot=>!spot.left&&!spot.rare&&!spot.leaving&&BASICS[kind].includes(spot.type));
  const wanted=[...(open('food')?[]:['food']),...(open('wood')||open('stone')?[]:[pickOne(['wood','stone'])])];
  for(const kind of wanted){
    const near=slotsOf(REGIONS[0]),at=slot=>place.spots.find(spot=>spot.slot===slot);
    const choices=near.map(slot=>[slot,BASICS[kind].find(type=>JOB_TYPES[type].land===place.lands[slot])]).filter(([,type])=>type);
    // An empty place first, then a common one without workers.
    const [slot,type]=choices.find(([slot])=>!at(slot))||choices.find(([slot])=>!at(slot).crew.length&&!spotRarity(at(slot)))||choices.find(([slot])=>!at(slot).crew.length)||[];
    if(!type)continue;
    place.spots=place.spots.filter(spot=>spot.slot!==slot);
    place.spots.push(makeSpot(type,slot));
  }
}
// Gold sends scouts to look for something else. The place is gone on the next step.
const clearPrice=()=>CLEAR_PRICE[0]+CLEAR_PRICE[1]*buildingLevel('hall');
function clearSpot(key){
  const spot=camp().spots.find(other=>other.key===key);
  if(!spot||spot.crew.length||spot.leaving||!canPay({gold:clearPrice()}))return false;
  pay({gold:clearPrice()});
  spot.leaving=true;
  spot.stay=1;
  return true;
}
// A bigger Great Hall opens more land, and all of it gets a first look.
function openPlaces(place){
  if(place.known===spotCount(place))return;
  place.known=spotCount(place);
  fillSpots(place,1);
}
// The land stays as it is from run to run. Everyone at home had time to rest.
function campNewRun(){
  for(const worker of camp().workers)if(!worker.hurt)worker.energy=Math.max(worker.energy,START_ENERGY);
}
// Called whenever the map opens. A reload never moves time twice.
function campArrive(){
  if(currentNodeId===null)return;
  const row=mapData.nodes[currentNodeId].layer;
  if(row<=campRow)return;
  campRow=row;
  const news=passRow();
  if(!news.length)return;
  campNews=news;
  for(const line of news)addLog('⛺ '+line,'sys');
  toast(art('camp'),'Village',news.join(' '));
}

// ── WHAT THE RUN GETS ────────────────────────────────
// A boost adds 1 per gem of its color, just like a permanent upgrade does.
function applyBoosts(){
  perks={...runUpgrades()};
  const every=campBoost.rainbow_setting||0;
  metaAtk=perk('atk')+(campBoost.R||0)+every;
  metaMana=blueBonus(perk('mana'))+(campBoost.B||0)+every;
  metaGold=perk('gold')+(campBoost.Y||0)+every;
  metaXp=perk('xp')+(campBoost.P||0)+every;
  boostHeal=(campBoost.G||0)+every;
}
const boostPrice=color=>BOOST_PRICE*(storedGear(color)+1);
const plateShield=()=>8*(campBoost.plate||0);
