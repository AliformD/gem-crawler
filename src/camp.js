'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: WORKERS, JOBS AND BUILDINGS
// ═══════════════════════════════════════════════════════
// Workers are placed on spots, on the land around the village or on its
// buildings. One row on the map is one step of time, or part of a step in an older
// world. The village belongs to the save, not to the run. This file holds the rules.
// The drawings are in village-art.js and the board itself is in village-board.js.
const CAMP_COLORS={R:'red',G:'green',B:'blue',Y:'yellow',P:'purple'};
// Gems of one color come in three sizes. A color letter alone is a small gem, R2 is
// a big red one and R3 a giant one. What they are combined and spent on is in gems.js.
const GEM_SIZES=[1,2,3];
const gemKey=(color,size=1)=>size>1?color+size:color;
const GEMS={};
for(const size of GEM_SIZES)for(const [color,name] of Object.entries(CAMP_COLORS))
  GEMS[gemKey(color,size)]={color,size,name:['','big ','giant '][size-1]+name+' gem'};
GEMS.rainbow={size:4,name:'rainbow gem'};
const gemText=(amount,key)=>`${amount} ${GEMS[key].name}${amount===1?'':'s'}`;
const noGems=()=>Object.fromEntries(Object.keys(GEMS).map(key=>[key,0]));
const GOODS={food:'Food',wood:'Wood',stone:'Stone',ore:'Iron ore',hides:'Hides'};
// What cards are made of. The Scriptorium makes it and only the Card Workshop uses it.
const MATERIALS={paper:'Card paper',leaf:'Gold leaf',seal:'Rune seals'};
const materialText=(amount,key)=>`${amount} ${key==='seal'&&amount===1?'rune seal':MATERIALS[key].toLowerCase()}`;
const SKILLS={
  wood:{name:'Woodcutting'},farming:{name:'Farming'},fishing:{name:'Fishing'},hunting:{name:'Hunting'},
  mining:{name:'Mining'},building:{name:'Building'},smithing:{name:'Smithing'},leather:{name:'Leatherwork'},
  jewels:{name:'Jewelcraft'},scribing:{name:'Scribing'},healing:{name:'Healing'},charm:{name:'Charm'},
  scouting:{name:'Scouting'},fighting:{name:'Fighting'}
};
const RANK_NAMES=['','Novice','Skilled','Expert'];
const SKILL_SHARE=[0,.25,.5,1];     // extra yield for each rank
const TOP_RANK=3,MOST_SKILLS=3;
const QUIRKS={
  tireless:{name:'Tireless',desc:'2 more energy.'},
  careful:{name:'Careful',desc:'Gets hurt half as often.'},
  quick:{name:'Quick learner',desc:'Learns twice as fast.'},
  light:{name:'Light eater',desc:'Recovers without food.'},
  lucky:{name:'Lucky',desc:'Sometimes brings back double.'},
  hardy:{name:'Hardy',desc:'Heals twice as fast.'}
};
// Each name has its own face in styles/village/faces.webp, in this order.
const WORKER_NAMES=['Pip','Mora','Bram','Tilly','Osk','Wren','Dag','Fenna','Rook','Isla','Gus','Nell','Hob','Yara','Finn','Greta','Milo','Sunna','Tam','Edda'];
const WORKER_TOP=8;
const HURT_ROWS=4;
const START_ENERGY=3;

// ── SPOTS ON THE LAND ────────────────────────────────
// skill raises the yield. needs must be met by someone in the group.
// need is the smallest group, seats the biggest. A steady place is always open;
// the others come and go. A fight has a tier. `everyone` is a skill each worker needs,
// an event is never found in its rare version, and `waits` is how long it can stay open.
// pay: what, least, most, chance (0 when it is certain) and the size of gems.
const JOB_TYPES={
  forest:{name:'Old Forest',land:'forest',skill:'wood',steady:true,rows:2,energy:1,risk:.03,seats:2,weight:16,pay:[['wood',4,6]]},
  berries:{name:'Berry Grove',land:'forest',skill:'farming',rows:1,energy:1,risk:.01,seats:1,weight:9,pay:[['food',2,3]]},
  hunt:{name:'Deer Trail',land:'forest',skill:'hunting',rows:2,energy:2,risk:.06,seats:2,weight:12,pay:[['hides',4,6],['food',2,3]]},
  quarry:{name:'Quarry',land:'hills',skill:'mining',steady:true,rows:2,energy:1,risk:.05,seats:2,weight:16,pay:[['stone',4,6]]},
  iron:{name:'Iron Seam',land:'hills',skill:'mining',rows:3,energy:2,risk:.06,seats:2,weight:10,pay:[['ore',5,7]]},
  gem_vein:{name:'Gem Vein',land:'hills',skill:'jewels',rows:3,energy:2,risk:.06,seats:2,weight:16,pay:[['gems',8,11],['rainbow',1,1,.02]]},
  old_mine:{name:'Old Mine',land:'hills',skill:'mining',rows:4,energy:3,risk:.1,seats:3,need:2,food:2,weight:9,pay:[['shards',14,19]]},
  lake:{name:'Quiet Lake',land:'water',skill:'fishing',rows:2,energy:1,risk:.015,seats:2,weight:12,pay:[['food',7,10]]},
  wreck:{name:'Sunken Wreck',land:'water',skill:'fishing',needs:{fishing:1},rows:3,energy:2,risk:.075,seats:1,weight:6,pay:[['gold',26,36]]},
  meadow:{name:'Wild Wheat',land:'plains',skill:'farming',steady:true,rows:2,energy:1,risk:.015,seats:2,weight:12,pay:[['food',4,5]]},
  caravan_job:{name:'Trade Caravan',land:'plains',skill:'charm',rows:3,energy:1,risk:.04,seats:1,weight:11,pay:[['gold',18,26]]},
  village:{name:'Lonely Village',land:'plains',skill:'charm',rows:4,energy:2,food:3,risk:.025,seats:1,weight:6,pay:[['worker',1,1]]},
  ruins:{name:'Ancient Ruins',land:'ruins',skill:'scouting',needs:{scouting:1},rows:4,energy:3,food:2,risk:.1,seats:2,weight:10,pay:[['card',1,1]]},
  vault:{name:'Sealed Vault',land:'ruins',skill:'smithing',needs:{smithing:1},rows:4,energy:3,food:2,risk:.1,seats:2,weight:8,pay:[['ink',1,1]]},
  foe:{name:'Enemy',tier:1,skill:'fighting',needs:{fighting:1},rows:2,energy:2,risk:.35,seats:2,weight:12,pay:[['gold',5,9],['loot',1,1,.1]]},
  bandits:{name:'Bandit Camp',tier:2,land:'ruins',skill:'fighting',needs:{fighting:1},rows:3,energy:3,food:2,risk:.5,seats:3,need:2,weight:7,pay:[['gold',30,42],['ore',2,3]]},
  rare_foe:{name:'Rare Enemy',tier:2,skill:'fighting',needs:{fighting:1},rows:3,energy:3,food:1,risk:.5,seats:3,weight:5,pay:[['gold',14,22],['loot',1,1,.5],['card',1,1,.06]]},
  den:{name:'Monster Den',tier:3,skill:'fighting',needs:{fighting:2},rows:4,energy:4,food:3,risk:.7,seats:3,need:2,weight:4,pay:[['shards',10,14],['loot',1,1],['card',1,1,.2]]}
};
// Who can be found where. Stronger fights teach a worker more.
const WILD_FOES={
  foe:{forest:['slime','forest_troll'],plains:['slime','cave_rat'],ruins:['skel_war','cave_rat']},
  rare_foe:{forest:['goblin','orc'],hills:['bat','lizard'],water:['fish'],plains:['goblin','orc'],ruins:['guardian','mage','witch']},
  den:{hills:['colossus'],ruins:['vampire','petrifier']}
};
const FIGHT_LESSONS=[0,2,3,4];
const STEADY_JOBS=Object.keys(JOB_TYPES).filter(id=>JOB_TYPES[id].steady);
const foundOn=(id,land)=>WILD_FOES[id]?!!WILD_FOES[id][land]:JOB_TYPES[id].land===land;
const foeOf=post=>post.foe&&foeById(post.foe);
const LANDS=['forest','forest','hills','hills','water','plains','plains','ruins'];
// The Far Wilds open when the Great Hall grows. Their places follow the near ones.
const FAR_LANDS=['forest','hills','water','plains','ruins','ruins'];
const BOARD_PLACES=LANDS.length+FAR_LANDS.length;
// A rare place takes three workers and pays a bit more than three common ones.
const RARE_SEATS=3,RARE_PAY=3.5,RARE_CHANCE=.12,FAR_RARE_CHANCE=.3;

// ── BUILDINGS ────────────────────────────────────────
// One entry per level. The hall is there from the start.
const BUILDINGS={
  hall:{name:'Great Hall',levels:[
    {text:'Room for 3 workers.'},
    {text:'Room for 5 workers. More places appear on the land.',wood:12,stone:8},
    {text:'Room for 8 workers. More places appear on the land.',wood:26,stone:24},
    {text:'Room for 10 workers. The Far Wilds open.',wood:40,stone:36,ore:8},
    {text:'Room for 12 workers. The Far Wilds grow.',wood:60,stone:50,ore:20}]},
  farm:{name:'Farm',levels:[
    {text:'Food grows here, even without a farmer.',wood:8},
    {text:'More food grows. Room for a second farmer, and bigger harvests.',wood:16,stone:8}]},
  lodge:{name:'Hearth Inn',levels:[
    {text:'2 beds. Guests recover 3 energy per row.',wood:12,stone:4},
    {text:'4 beds. Guests recover 4 energy per row.',wood:22,stone:12}]},
  prospector:{name:'Jeweler',levels:[
    {text:'Set gems into your gear, sell them, or combine them into big gems.',wood:8,stone:5},
    {text:'Combine big gems into giant ones. Turn gems into shards and elixirs.',wood:16,stone:16},
    {text:'Make rainbow gems. Trade giant and rainbow gems for treasures.',wood:40,stone:40,ore:12,R2:1,G2:1,B2:1,Y2:1,P2:1}]},
  smithy:{name:'Smithy',levels:[
    {text:'Forge armor from iron ore.',wood:10,stone:12},
    {text:'Forge with less ore.',wood:16,stone:20,ore:8}]},
  tannery:{name:'Tannery',levels:[{text:'Turn hides into coats and useful bits.',wood:12,stone:6}]},
  scriptorium:{name:'Scriptorium',levels:[
    {text:'Make card paper and gold leaf, and brew Arcane Ink.',wood:10,stone:12},
    {text:'Make rune seals and draw new blueprints.',wood:20,stone:22}]},
  workshop:{name:'Card Workshop',levels:[
    {text:'Make bronze cards from blueprints. They are yours for good.',wood:24,stone:18},
    {text:'Make silver cards, and raise made cards to rank 2.',wood:36,stone:32,ore:10},
    {text:'Make gold and violet cards, and raise made cards to rank 3.',wood:60,stone:55,ore:24}]},
  infirmary:{name:'Healer\'s House',levels:[
    {text:'Workers get hurt less often and heal twice as fast. A healer speeds it up more.',wood:10,stone:8}]},
  yard:{name:'Training Yard',levels:[{text:'Teach a worker a new skill. It takes a lot of time and food.',wood:18,stone:14}]},
  market:{name:'Market',levels:[{text:'Sell goods for gold. More workers look for a job in shops.',wood:12,stone:10}]}
};
// Every plot is named after the building that stood there before players could
// choose, and the ground pictures lead a road to each. The hall never moves.
const PLOTS=Object.keys(BUILDINGS);
const FARM_GROWS=[0,1,2];        // food per step without any worker
const BUILD_ENERGY=2;
const BOOST_LIMIT=2,GEAR_LIMIT=2;
const BOOST_PRICE=8;             // times the level being bought
const BOOST_TEXT={R:'damage',G:'health',B:'mana',Y:'gold',P:'XP'};
const SALE={gems:3,wood:2,stone:2,food:2,ore:3,hides:3};
const TRAIN_COST={food:12,wood:10,stone:10};
// Work inside a building. `at` is the building and `level` the level it needs.
const ORDERS={
  farm:{at:'farm',name:'Work the fields',skill:'farming',rows:2,energy:1,pay:()=>[{kind:'food',amount:6+2*buildingLevel('farm')}]},
  rest:{at:'lodge',name:'Rest at the inn',stay:true,energy:0},
  care:{at:'infirmary',name:'Look after the hurt',skill:'healing',needs:{healing:1},stay:true,energy:0},
  tonic:{at:'infirmary',name:'Brew a Healing Tonic',skill:'healing',rows:1,energy:1,cost:()=>({food:2,G:4}),item:'tonic'},
  plate:{at:'smithy',name:'Battle Plate',text:'Start every fight with 8 shield.',skill:'smithing',rows:2,energy:2,cost:()=>({ore:buildingLevel('smithy')>1?3:5,wood:2}),gear:'plate'},
  coat:{at:'tannery',name:'Padded Coat',text:'10 more health.',skill:'leather',rows:2,energy:2,cost:()=>({hides:5}),gear:'coat'},
  smoke:{at:'tannery',name:'Pack a Smoke Bomb',skill:'leather',rows:1,energy:1,cost:()=>({hides:3}),item:'smoke'},
  paper:{at:'scriptorium',name:'Press Card Paper',skill:'scribing',rows:1,energy:1,cost:()=>({hides:3,wood:3}),makes:['paper',2]},
  leaf:{at:'scriptorium',name:'Beat Gold Leaf',skill:'scribing',rows:2,energy:2,cost:()=>({ore:4,Y:5}),makes:['leaf',2]},
  seal:{at:'scriptorium',level:2,name:'Pour a Rune Seal',skill:'scribing',needs:{scribing:1},rows:2,energy:2,cost:()=>({B2:1,P2:1,stone:6}),makes:['seal',1]},
  ink:{at:'scriptorium',name:'Brew Arcane Ink',skill:'scribing',rows:2,energy:2,cost:()=>({B:6,P:6}),item:'ink'},
  train:{at:'yard',name:'Training',rows:6,energy:4,cost:()=>TRAIN_COST}
};
for(const color of Object.keys(CAMP_COLORS)){
  ORDERS['boost'+color]={at:'prospector',name:`Set ${CAMP_COLORS[color]} gems`,skill:'jewels',rows:1,energy:1,color,
    cost:()=>({[color]:boostPrice(color)}),gear:color};
}

let campBoost={};     // the gear this run brought from the storage
let campRow=-1;       // the last map row that already moved time forward
let campNews=[];

// ── THE VILLAGE ──────────────────────────────────────
function freshCamp(){
  const place={v:2,food:4,wood:4,stone:2,ore:0,hides:0,paper:0,leaf:0,seal:0,gems:noGems(),
    built:{hall:1},workers:[],nextId:1,nextSpot:1,spots:[],sites:{},lands:[...shuffle(LANDS),...shuffle(FAR_LANDS)],seed:Math.floor(Math.random()*1e6)};
  hire(place,{name:WORKER_NAMES[0],skills:{wood:1,farming:1},quirk:'tireless'});
  return place;
}
// The first version of the camp had one trait per worker and a plain job list.
function updateCamp(old){
  const place={...freshCamp(),workers:[],nextId:1,wood:old.wood+4,stone:old.stone,gems:{...noGems(),...old.gems},built:old.built};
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
  else if(profile.camp.v!==2)profile.camp=updateCamp(profile.camp);
  // Villages saved before the Far Wilds only know the near land.
  if(profile.camp.lands.length<BOARD_PLACES)profile.camp.lands.push(...shuffle(FAR_LANDS));
  // Villages from before the big gems only know the small ones.
  for(const key in GEMS)profile.camp.gems[key]??=0;
  // Villages from before the free plots keep every building where it stood.
  if(!profile.camp.plots)profile.camp.plots=Object.fromEntries([...Object.keys(profile.camp.built),...Object.keys(profile.camp.sites)].map(id=>[id,id]));
  for(const key in MATERIALS)profile.camp[key]??=0;
  finishOldCards(profile.camp);
  fillSpots(profile.camp);
  return profile.camp;
}
// Before the Card Workshop three buildings made one card each. Work that was under way
// in an older save is done at once.
function finishOldCards(place){
  for(const site of Object.values(place.sites))if(['masterwork','gem_heart','war_council'].includes(site.order)){
    delete place.sites[site.key];
    storeCard(newCard(site.order));
  }
}
const buildingLevel=id=>profile.camp?.built[id]||0;
const workerRoom=()=>[0,3,5,8,10,12][buildingLevel('hall')];
const spotCount=place=>[0,5,7,8,12,14][place.built.hall];
const campRunning=()=>!!mapData&&!!profile.run&&!daily;
const between=(low,high)=>low+Math.floor(Math.random()*(high-low+1));

// ── WORKERS ──────────────────────────────────────────
function newWorker(charm=0){
  const place=camp();
  const used=place.workers.map(worker=>worker.name);
  const names=WORKER_NAMES.filter(name=>!used.includes(name));
  const skills={};
  const count=pickWeighted([[1,50-charm*10],[2,40],[3,10+charm*10]]);
  const known=shuffle(Object.keys(SKILLS));
  // A village where nobody can fight finds a fighter next.
  if(!place.workers.some(worker=>worker.skills.fighting))known.sort((a,b)=>(b==='fighting')-(a==='fighting'));
  for(const skill of known.slice(0,count))skills[skill]=chance()<.15+charm*.1?2:1;
  return {name:pickOne(names),skills,quirk:chance()<.6?pickOne(Object.keys(QUIRKS)):null,level:1};
}
// The look is only used to pick a face for a name that has none of its own.
function hire(place,{name,skills,quirk=null,level=1}){
  const worker={id:place.nextId++,name,skills,quirk,level,done:0,hurt:0,look:Math.floor(Math.random()*1e6)};
  worker.energy=maxEnergy(worker);
  place.workers.push(worker);
  best('bestCrew',place.workers.length);
  return worker;
}
const maxEnergy=worker=>5+(worker.quirk==='tireless'?2:0)+Math.floor(worker.level/3);
const workerById=id=>camp().workers.find(worker=>worker.id===id);
function dismissWorker(id){
  const place=camp();
  if(place.workers.length<2||postOf(id))return false;
  place.helper=true;
  place.workers=place.workers.filter(worker=>worker.id!==id);
  return true;
}
const skillList=worker=>Object.entries(worker.skills).sort((a,b)=>b[1]-a[1]);

// ── POSTS ────────────────────────────────────────────
// A post is a spot on the land or a building with work in it. Its crew can be
// taken back for free until time moves for the first time.
const allPosts=place=>[...place.spots,...Object.values(place.sites)];
const postOf=id=>allPosts(profile.camp).find(post=>post.crew.includes(id));
const postByKey=key=>allPosts(profile.camp).find(post=>post.key===key);
function postRules(post){
  if(post.type){
    const job={need:1,...JOB_TYPES[post.type]},foe=foeOf(post);
    if(foe)return {...job,name:['','','Rare ','Epic '][job.tier]+foe.name};
    return post.rare?{...job,name:'Rare '+job.name,need:RARE_SEATS,seats:RARE_SEATS}:job;
  }
  if(post.order==='build')return {name:`Build: ${BUILDINGS[post.key].name}`,skill:'building',rows:1+post.level,energy:BUILD_ENERGY,seats:2,need:1,risk:0};
  const order=ORDERS[post.order];
  const seats=post.order==='rest'?buildingLevel('lodge')*2:post.order==='farm'?buildingLevel('farm'):1;
  return {need:1,risk:0,...order,...order.about?.(post),seats};
}
const ONE_ONLY=['card','ink','worker','loot','rainbow'];
const bestRank=(crew,skill)=>Math.max(0,...crew.map(worker=>worker.skills[skill]||0));
const meetsNeeds=(crew,needs={})=>Object.entries(needs).every(([skill,rank])=>bestRank(crew,skill)>=rank);

// What this group would do at this post.
function postPlan(post,crew){
  const rules=postRules(post);
  const rank=bestRank(crew,rules.skill);
  const levels=crew.reduce((sum,worker)=>sum+worker.level-1,0)/(crew.length||1);
  const wild=!!post.type,gathering=wild||post.order==='farm';
  // Everyone knowing the work pays extra, more for each pair of hands.
  const team=gathering&&crew.length>1&&crew.every(worker=>worker.skills[rules.skill])?.2*(crew.length-1):0;
  const share=1+SKILL_SHARE[rank]+.2*Math.max(0,crew.length-rules.need)+team+levels*.05;
  const faster=wild?(crew.some(worker=>worker.skills.scouting)?1:0)+(post.type==='village'?rank:0):post.order==='build'?rank+Math.max(0,crew.length-1):0;
  // Friends watch each other's backs.
  const company=Math.max(.4,1-.3*Math.max(0,crew.length-1));
  const safer=(1-.2*bestRank(crew,'fighting'))*(buildingLevel('infirmary')?.75:1)*company;
  const gains=(post.pay||rules.pay?.()||[]).map(gain=>({...gain,amount:ONE_ONLY.includes(gain.kind)?1:Math.round(gain.amount*share),
    ...(gain.chance?{chance:Math.min(1,gain.chance*share)}:{})}));
  return {gains,team:team>0,rows:Math.max(1,(rules.rows||1)-faster),risk:(rules.risk||0)*safer};
}
// Why this worker can't go there, or an empty string.
function placeProblem(worker,post){
  const rules=postRules(post);
  if(worker.hurt)return `${worker.name} is hurt`;
  if(postOf(worker.id)?.left)return `${worker.name} is away`;
  if(post.left)return 'Work has already started';
  if(post.crew.length>=rules.seats&&!post.crew.includes(worker.id))return 'No free place';
  if(post.order==='rest'&&worker.energy>=maxEnergy(worker))return `${worker.name} is not tired`;
  if(rules.everyone&&!worker.skills[rules.everyone])return `${worker.name} needs ${SKILLS[rules.everyone].name.toLowerCase()}`;
  if(worker.energy<rules.energy)return `${worker.name} is too tired`;
  if(!post.crew.length&&!canPay(post.type?{food:rules.food||0}:{}))return 'Not enough food';
  // Someone without the skill may join only when a friend can still bring it.
  const crew=[...post.crew.map(workerById),worker];
  const helpers=crew.length<rules.seats?camp().workers:crew;
  if(!meetsNeeds(helpers,rules.needs)){
    const [[skill,rank]]=Object.entries(rules.needs);
    return `Needs ${SKILLS[skill].name.toLowerCase()}${rank>1?` rank ${rank}`:''}`;
  }
  return '';
}
function placeWorker(id,key){
  const worker=workerById(id),post=postByKey(key);
  if(!worker||!post||post.crew.includes(id)||placeProblem(worker,post))return false;
  takeBack(id);
  const rules=postRules(post);
  if(!post.crew.length&&rules.food&&post.type){
    post.paid={food:rules.food};
    pay(post.paid);
  }
  worker.energy-=rules.energy;
  post.crew.push(id);
  return true;
}
function takeBack(id){
  const post=postOf(id);
  if(!post||post.left)return false;
  post.crew=post.crew.filter(other=>other!==id);
  workerById(id).energy+=postRules(post).energy;
  if(!post.crew.length){
    for(const [key,amount] of Object.entries(post.paid||{}))addStock(key,amount);
    delete post.paid;
    if(!post.type){
      delete profile.camp.sites[post.key];
      if(!buildingLevel(post.key))delete profile.camp.plots[post.key];
    }
  }
  return true;
}
// Can the group leave on the next step?
const crewReady=post=>{
  const rules=postRules(post);
  return post.crew.length>=rules.need&&meetsNeeds(post.crew.map(workerById),rules.needs);
};

// ── WORK IN THE VILLAGE ──────────────────────────────
const gearLimit=order=>order.limit||(order.gear in CAMP_COLORS?BOOST_LIMIT:GEAR_LIMIT);
// The storage never holds more gear than one run can use.
function orderProblem(id,post={}){
  const order=ORDERS[id];
  if(buildingLevel(order.at)<(order.level||1))return 'Improve this building first';
  if(order.gear&&storedGear(order.gear)>=gearLimit(order))return `You already have ${gearLimit(order)}`;
  const reason=order.problem?.(post);
  if(reason)return reason;
  if(order.cost&&!canPay(order.cost(post)))return 'Not enough goods';
  return '';
}
function startWork(at,orderId,workerId,extra={}){
  const place=camp(),worker=workerById(workerId);
  const site=place.sites[at];
  if(site)return site.order===orderId&&placeWorker(workerId,at);
  const post={key:at,order:orderId,crew:[],left:0,...extra};
  if(orderId!=='build'&&(ORDERS[orderId]?.at!==at||orderProblem(orderId,post)))return false;
  if(!worker||placeProblem(worker,post))return false;
  const cost=orderId==='build'?buildPrice(at):ORDERS[orderId].cost?.(post);
  if(cost&&!canPay(cost))return false;
  takeBack(workerId);
  if(cost){pay(cost);post.paid=cost;}
  place.sites[at]=post;
  return placeWorker(workerId,at);
}
// ── PLOTS ────────────────────────────────────────────
// A building takes its plot when the work on it begins.
const buildingOn=plot=>Object.keys(camp().plots).find(id=>camp().plots[id]===plot);
const freePlots=()=>PLOTS.filter(plot=>!buildingOn(plot));
function startBuilding(at,workerId,plot=camp().plots[at]||(buildingOn(at)?freePlots()[0]:at)){
  if(!buildPrice(at)||![undefined,at].includes(buildingOn(plot)))return false;
  if(!startWork(at,'build',workerId,{level:buildingLevel(at)+1}))return false;
  camp().plots[at]??=plot;
  return true;
}
// Two buildings trade places when the plot is taken.
function moveBuilding(id,plot){
  const {plots}=camp(),other=buildingOn(plot);
  if(!plots[id]||!PLOTS.includes(plot)||[id,plot,other].includes('hall')||other===id)return false;
  if(other)plots[other]=plots[id];
  plots[id]=plot;
  return true;
}
function startTraining(workerId,skill,forget=null){
  const worker=workerById(workerId);
  if(!worker||(worker.skills[skill]||0)>=TOP_RANK)return false;
  const full=!worker.skills[skill]&&skillList(worker).length>=MOST_SKILLS;
  if(full&&!worker.skills[forget])return false;
  return startWork('yard','train',workerId,{skill,forget:full?forget:null});
}
const buildPrice=id=>{
  const next=BUILDINGS[id].levels[buildingLevel(id)];
  if(!next)return null;
  const {text,...price}=next;
  return price;
};
function finishBuilding(id){
  camp().built[id]=buildingLevel(id)+1;
  count('built');
  best('bestCamp',Object.keys(camp().built).length);
  fillSpots(camp());
}

// ── GOODS ────────────────────────────────────────────
const inStock=key=>key in GEMS?camp().gems[key]:camp()[key];
const canPay=cost=>Object.entries(cost).every(([key,amount])=>inStock(key)>=amount);
function addStock(key,amount){
  if(key in GEMS)camp().gems[key]+=amount;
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
  store().gold+=amount*SALE[kind];
  return amount*SALE[kind];
}
// Hands over what a job brought in and says what it was. Goods stay in the
// village and the rest goes to the storage.
function payOut({kind,amount,color,size,rarities,rank},charm=0,foe=null,shardRate=runShardPay){
  const place=camp();
  if(kind in GOODS){place[kind]+=amount;return `${amount} ${GOODS[kind].toLowerCase()}`;}
  if(kind==='gems'||kind==='rainbow'){
    const key=kind==='gems'?gemKey(color,size):kind;
    place.gems[key]+=amount;
    return kind==='gems'?gemText(amount,key):'a rainbow gem';
  }
  if(kind==='gold'){store().gold+=amount;return `${amount} gold`;}
  if(kind==='shards')return `${storeShards(amount*shardRate)} shards`;
  if(kind==='ink')return storeItem('ink');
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
// A strong hero runs through an old world two or three times as fast. So that this
// doesn't speed up the village, every world back from the newest asks for one more
// map row per step. Rows that are left over count in the next run.
const rowsPerStep=()=>1+(campRunning()?worldsBack(gcMeta,world):0);
// How many map rows it takes until this many steps are done.
const mapRows=steps=>Math.max(1,steps*rowsPerStep()-(campRunning()?camp().passed||0:0));
function passRow(){
  const place=camp();
  place.passed=(place.passed||0)+1;
  if(place.passed<rowsPerStep())return [];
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
  const hurt=crew.filter(worker=>Math.random()<risk*(worker.quirk==='careful'?.5:1));
  if(post.order==='build'){
    finishBuilding(post.key);
    news.push(`${names} finished the ${BUILDINGS[post.key].name}.`);
  }else if(post.order==='train'){
    const [worker]=crew;
    if(post.forget)delete worker.skills[post.forget];
    worker.skills[post.skill]=Math.min(TOP_RANK,(worker.skills[post.skill]||0)+1);
    news.push(`${worker.name} is now ${RANK_NAMES[worker.skills[post.skill]].toLowerCase()} at ${SKILLS[post.skill].name.toLowerCase()}.`);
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
    news.push(`${names} made ${storeItem(rules.item)}.`);
  }else if(rules.tier&&hurt.length===crew.length){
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
  if(post.paid&&!post.type&&!rules.pay&&!['build','train'].includes(post.order)&&Math.random()<.25*bestRank(crew,rules.skill)){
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
  if(!['build','train'].includes(post.order))count(rules.finish||rules.makes||rules.item||rules.gear?'crafted':'jobs');
  for(const worker of crew)learn(worker,rules.skill,news,FIGHT_LESSONS[rules.tier||0]||1);
}
function learn(worker,skill,news,lessons=1){
  worker.done+=lessons*(worker.quirk==='quick'?2:1);
  if(worker.level>=WORKER_TOP||worker.done<2+worker.level)return;
  worker.done=0;
  worker.level++;
  // Doing what they are good at makes a worker better at it.
  const grows=worker.skills[skill]&&worker.skills[skill]<TOP_RANK&&worker.level%2===0;
  if(grows)worker.skills[skill]++;
  news.push(`${worker.name} is now level ${worker.level}${grows?` and ${RANK_NAMES[worker.skills[skill]].toLowerCase()} at ${SKILLS[skill].name.toLowerCase()}`:''}.`);
}
function recover(place,working,news){
  const carer=place.sites.infirmary?.order==='care'?1+bestRank(place.sites.infirmary.crew.map(workerById),'healing'):0;
  for(const worker of place.workers){
    if(working.has(worker.id))continue;
    if(worker.hurt){
      const speed=(1+(buildingLevel('infirmary')?1:0)+carer)*(worker.quirk==='hardy'?2:1);
      worker.hurt=Math.max(0,worker.hurt-speed);
      if(!worker.hurt)news.push(`${worker.name} is healthy again.`);
      continue;
    }
    const post=postOf(worker.id);
    const room=maxEnergy(worker)-worker.energy;
    if(!room||(post&&post.order!=='rest'))continue;
    let gain=post?1+buildingLevel('lodge'):1;
    if(worker.quirk==='light')gain++;
    else if(place.food>0&&room>gain){place.food--;gain++;}
    worker.energy+=Math.min(room,gain);
    if(post&&worker.energy>=maxEnergy(worker)){
      takeBack(worker.id);
      news.push(`${worker.name} is well rested.`);
    }
  }
}
// One step of time. Returns what happened in the village.
function campStep(){
  const place=camp(),news=[];
  const working=new Set();
  for(const post of allPosts(place)){
    const rules=postRules(post);
    if(rules.stay||!post.crew.length||(!post.left&&!crewReady(post)))continue;
    post.crew.forEach(id=>working.add(id));
    if(!post.left){
      post.plan=postPlan(post,post.crew.map(workerById));
      post.left=post.rows=post.plan.rows;
    }
    // Each row is worth what its run pays, so work done in an old world can't be
    // cashed in at full price in a newer one.
    post.worth=(post.worth??(post.rows-post.left)*runShardPay)+runShardPay;
    if(--post.left<=0)finishPost(post,news);
  }
  place.food+=FARM_GROWS[buildingLevel('farm')];
  recover(place,working,news);
  // Free spots move on after a while, so the best rewards come and go.
  place.spots=place.spots.filter(spot=>spot.steady||spot.crew.length||--spot.stay>0);
  fillSpots(place);
  return news;
}

// ── THE LAND ─────────────────────────────────────────
function rollPay(type,times=1){
  let color;   // all gems of one place have the same color
  return JOB_TYPES[type].pay.map(([kind,low,high,chance,size])=>({kind,amount:ONE_ONLY.includes(kind)?1:Math.round(between(low,high)*times),
    ...(chance?{chance}:{}),...(kind==='gems'?{color:color??=pickOne(Object.keys(CAMP_COLORS)),...(size?{size}:{})}:{})}));
}
function newSpot(place,slot){
  const skills=new Set(place.workers.flatMap(worker=>Object.keys(worker.skills)));
  const moving=place.spots.filter(spot=>!spot.steady),taken=moving.map(spot=>spot.type);
  const onePiece=job=>job.tier||job.event||job.pay.some(([kind,,,chance])=>!chance&&ONE_ONLY.includes(kind));
  const pick=rare=>{
    const choices=Object.entries(JOB_TYPES)
      .filter(([id,job])=>foundOn(id,place.lands[slot])&&!taken.includes(id)&&(rare?!onePiece(job):!job.steady&&(job.need||1)<=place.workers.length))
      .map(([id,job])=>[id,job.weight*(!job.needs||Object.keys(job.needs).some(skill=>skills.has(skill))?1:.4)]);
    return choices.length?pickWeighted(choices):null;
  };
  let rare=place.workers.length>=RARE_SEATS&&!moving.some(spot=>spot.rare)&&Math.random()<(slot<LANDS.length?RARE_CHANCE:FAR_RARE_CHANCE);
  let type=pick(rare);
  if(!type&&rare){rare=false;type=pick(false);}
  if(!type)return null;
  const foes=WILD_FOES[type]?.[place.lands[slot]];
  return {key:'spot'+place.nextSpot++,type,slot,pay:rollPay(type,rare?RARE_PAY/(JOB_TYPES[type].need||1):1),stay:between(...(JOB_TYPES[type].waits||[3,6])),crew:[],left:0,
    ...(rare?{rare}:{}),...(foes?{foe:pickOne(foes)}:{})};
}
// Wood, stone and food can always be gathered. While one group is away, the
// next one can already leave from the same place.
function fillSteady(place){
  for(const type of STEADY_JOBS){
    const own=place.spots.filter(spot=>spot.type===type&&spot.steady);
    if(own.some(spot=>!spot.left))continue;
    const slots=[...LANDS.keys()].filter(slot=>place.lands[slot]===JOB_TYPES[type].land);
    const at=slot=>place.spots.filter(spot=>spot.slot===slot);
    // Older villages can have something else standing there.
    const slot=own[0]?.slot??slots.find(slot=>!at(slot).length)??slots.find(slot=>!at(slot).some(spot=>spot.crew.length||spot.steady));
    if(slot===undefined)continue;
    place.spots=place.spots.filter(spot=>spot.slot!==slot||spot.steady);
    place.spots.push({key:'spot'+place.nextSpot++,type,slot,pay:rollPay(type),steady:true,crew:[],left:0});
  }
}
const usedSlots=place=>new Set(place.spots.map(spot=>spot.slot));
function fillSpots(place){
  fillSteady(place);
  for(;;){
    const used=usedSlots(place);
    if(used.size>=spotCount(place))return;
    const open=shuffle([...Array(Math.max(LANDS.length,spotCount(place))).keys()].filter(slot=>!used.has(slot)));
    let spot=null;
    for(const slot of open)if(spot=newSpot(place,slot))break;
    if(!spot)return;
    place.spots.push(spot);
  }
}
// A new run finds new land. Places where someone works stay as they are.
function campNewRun(){
  const place=camp();
  place.spots=place.spots.filter(spot=>spot.crew.length);
  const kept=new Set(place.spots.map(spot=>spot.slot));
  // Near and far land are shuffled separately.
  const shuffled=(lands,from)=>{
    const rest=lands.slice();
    for(const slot of kept)if(slot>=from&&slot<from+lands.length)rest.splice(rest.indexOf(place.lands[slot]),1);
    const next=shuffle(rest);
    return lands.map((land,index)=>kept.has(from+index)?place.lands[from+index]:next.pop());
  };
  place.lands=[...shuffled(LANDS,0),...shuffled(FAR_LANDS,LANDS.length)];
  place.seed=Math.floor(Math.random()*1e6);
  for(const worker of place.workers)if(!worker.hurt)worker.energy=Math.max(worker.energy,START_ENERGY);
  fillSpots(place);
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
  const upgrade=id=>(runUpgrades()[id]||0)+(campBoost.rainbow_setting||0);
  metaAtk=upgrade('atk')+(campBoost.R||0);
  metaMana=upgrade('mana')+(campBoost.B||0);
  metaGold=upgrade('gold')+(campBoost.Y||0);
  metaXp=upgrade('xp')+(campBoost.P||0);
  boostHeal=(campBoost.G||0)+(campBoost.rainbow_setting||0);
}
const boostPrice=color=>BOOST_PRICE*(storedGear(color)+1);
const plateShield=()=>8*(campBoost.plate||0);
