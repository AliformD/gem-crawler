'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function fixture(){
  const noop=()=>{};
  const element=()=>({style:{},dataset:{},classList:{contains:()=>false},addEventListener:noop,append:noop});
  const elements={};
  const context=vm.createContext({...require('./no-homes.cjs'),ART:{},
    document:{getElementById:id=>elements[id]??=element(),createElement:element},structuredClone,
    localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),toasts:[],
    addLog:noop,logLines:[],playSound:noop,toast:(icon,title,text)=>context.toasts.push(text),announceHero:noop,art:()=>'',itemArt:()=>'',lastingNote:()=>''
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state','map','cards','gem-effects','matching','bag','worlds','worlds/world-1','worlds/world-2','worlds/world-3','worlds/world-4','worlds/world-5','worlds/world-6','worlds/world-7','worlds/world-8','camp-data','camp','gems','storage','workshop','career','saves','run'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
       player={hp:50,maxHp:100,mp:5,maxMp:30,gold:0,level:1};Math.random=()=>.5;
       camp().helper=true;Object.assign(camp().workers[0],{name:'Pip',face:0});
       mapData={nodes:Array.from({length:12},(_,i)=>({id:i,layer:i,type:'basic'}))};profile.run={shardsSince:0};`);
  return {run,context};
}

// Puts one spot on the board and a worker with the given skills in the village.
const board=`const put=(type,pay,extra={})=>{const spot={key:type,type,slot:0,pay,stay:9,crew:[],left:0,...extra};camp().spots=[spot];return spot;};
  const add=(skills={},more={})=>Object.assign(hire(camp(),{name:'Mora',skills}),more).id;
  const steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};`;

test('a new village has one worker, a hall and places to go, always with food among them',()=>{
  const {run}=fixture();
  assert.equal(run('[camp().workers.length,Object.keys(camp().built).join(),spotCount(camp())].join()'),'1,hall,8');
  assert.ok(run('usedSlots(camp()).size')>=5);
  assert.ok(run('camp().spots.some(spot=>BASICS.food.includes(spot.type))'));
});

test('a job costs energy and food, both come back until time moves, and skill brings more',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);Object.assign(camp(),{wood:0,food:5});workerById(1).skills={wood:1}`);
  const energy=run('workerById(1).energy');
  assert.equal(run(`placeWorker(1,'forest')`),true);
  assert.equal(run('[workerById(1).energy,camp().food].join()'),`${energy-1},4`);
  assert.equal(run('takeBack(1)&&[workerById(1).energy,camp().food].join()'),`${energy},5`);
  run(`placeWorker(1,'forest');steps(1)`);
  assert.equal(run('takeBack(1)'),false,'a worker on the road stays on the road');
  assert.match(run('steps(2)'),/Pip is back with 5 wood/);
  assert.equal(run(`camp().spots.some(spot=>spot.key==='forest')`),false,'the spot is gone');
  // Without food nobody can work, except to gather food. A long job takes two meals.
  run(`camp().food=0;put('forest',[])`);
  assert.equal(run('placeProblem(workerById(1),camp().spots[0])'),'Not enough food');
  assert.equal(run(`['berries','hives','meadow'].every(type=>!placeProblem(workerById(1),put(type,[])))`),true);
  assert.equal(run(`[postRules(put('forest',[])).food,postRules(put('iron',[])).food].join()`),'1,2');
});

test('a reload never moves time twice',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');currentNodeId=0;campArrive();campArrive()`);
  assert.equal(run(`postByKey('forest').left`),2);
});

test('a spot can need a skill, a rank or a second pair of hands',()=>{
  const {run}=fixture();
  run(board+`camp().food=20;put('den',[{kind:'shards',amount:10}])`);
  assert.equal(run(`placeWorker(1,'den')`),false,'nobody can fight');
  run(`add({fighting:2})`);
  assert.equal(run(`placeWorker(1,'den')`),false,'the fighter goes first');
  assert.equal(run(`placeProblem(workerById(1),postByKey('den'))`),'First send a worker with fighting rank 2');
  assert.equal(run(`placeWorker(2,'den')`),true);
  assert.equal(run('camp().food'),18,'two meals for a long trip');
  assert.equal(run(`crewLacks(postByKey('den'))+workerMood(workerById(2))`),'1 more workerwait');
  assert.match(run('steps(1)'),/Mora came home. Epic .*needs 1 more worker|Mora came home. Monster Den needs 1 more worker/);
  assert.equal(run(`[postByKey('den').left,postByKey('den').crew.length,camp().food].join()`),'0,0,20','nobody waits at a place that can not start');
  run(`placeWorker(2,'den');placeWorker(1,'den')`);
  assert.equal(run(`workerMood(workerById(1))`),'work');
  // Without the fighter the others can't stay either.
  run('takeBack(2)');
  assert.equal(run(`crewLacks(postByKey('den'))`),'a worker with fighting rank 2');
  assert.equal(run(`sendShortHome().length+','+postByKey('den').crew.length`),'1,0');
  run(`placeWorker(2,'den');placeWorker(1,'den');steps(1)`);
  assert.equal(run(`postByKey('den').left`),4);
  assert.match(run('runShardPay=1;Math.random=()=>.99;steps(4)'),/Mora and Pip won against Monster Den and brought \d+ shards/);
});

test('shards from village work follow the runs in which the work was done',()=>{
  const {run}=fixture();
  const start=`mine=put('old_mine',[{kind:'shards',amount:16}],{crew:[1,2]});store().shards=gcMeta.shards=0;runShardPay=.0625;`;
  run(board+'let mine;add({mining:1});Math.random=()=>.99;camp().food=50;'+start+'steps(1)');
  const rows=run('mine.rows'),gain=run("mine.plan.gains.find(gain=>gain.kind==='shards').amount");
  assert.ok(rows>1);
  // The last row happens in a run that pays in full.
  run(`steps(${rows-2});runShardPay=1;steps(1)`);
  assert.equal(run('Math.floor(store().shards)'),Math.floor(gain*(1+(rows-1)*.0625/run('shardPay(1)'))/rows));
  assert.equal(run('gcMeta.shards'),0,'the hero gets them when they are packed');
  // Work from an older save has no record, so it counts at the current rate.
  run(start+`camp().food=50;for(const w of camp().workers){w.energy=9;w.hurt=0;}steps(1);delete mine.worth;runShardPay=1;steps(${rows-1})`);
  assert.equal(run('store().shards'),gain);
});

test('the village finds as many shards in the first worlds as anywhere',()=>{
  const {run}=fixture();
  assert.deepEqual([...run('[1,2,3,6].map(number=>{world=number;runShardPay=shardPay(number);return villagePay();})')],[1,1,1,1]);
});

test('an idle tired worker eats to recover, and is slower without food',()=>{
  const {run}=fixture();
  run(board+`camp().food=1;workerById(1).energy=0;put('forest',[]);steps(1)`);
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'1,0');
  run('steps(4)');
  assert.equal(run('workerById(1).energy'),3,'one for every two steps');
  run('camp().food=9;workerById(1).energy=maxEnergy(workerById(1));steps(3)');
  assert.equal(run('camp().food'),9,'a rested worker eats nothing');
});

test('the inn takes anyone while a bed is free, costs no food, and guests can leave early',()=>{
  const {run}=fixture();
  run(board+`camp().built.lodge=1;camp().plots.lodge='lodge';put('forest',[]);const ids=[1,add(),add(),add()];for(const id of ids)workerById(id).energy=0;camp().food=0`);
  assert.equal(run(`startWork('lodge','rest',1)&&startWork('lodge','rest',ids[1])&&placeWorker(ids[2],'lodge')`),true,'one bed for each');
  assert.equal(run(`placeProblem(workerById(ids[3]),postByKey('lodge'))`),'No free bed');
  run('steps(1)');
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'2,0');
  assert.equal(run('takeBack(ids[1])&&placeWorker(ids[3],"lodge")'),true,'a bed is free again');
  run('steps(3)');
  assert.equal(run('postOf(1)===undefined&&workerById(1).energy===maxEnergy(workerById(1))'),true,'a rested guest leaves');
  assert.equal(run('[1,2,3,4,5].map(level=>{camp().built.lodge=level;return bedCount();}).join()'),'3,5,7,9,11');
  assert.equal(run(`BUILDINGS.lodge.levels.every(({text},i)=>{camp().built.lodge=i+1;return text.startsWith(bedCount()+' beds')&&text.includes('recover '+REST_ENERGY[i+1]+' energy');})`),true);
  // More beds can be built while guests sleep.
  run(`camp().built.lodge=1;Object.assign(camp(),{wood:99,stone:99,hides:99,food:9});store().gold=99;const b=add();workerById(1).energy=1;startWork('lodge','rest',1);startBuilding('lodge',b)`);
  assert.equal(run(`[!!buildSite('lodge'),camp().sites.lodge.crew.length>0].join()`),'true,true');
});

test('a village without food, energy or an inn always gets going again',()=>{
  const {run}=fixture();
  assert.equal(run(board+`(()=>{let seed=11;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    delete profile.camp;camp().helper=true;const w=workerById(1);w.quirk=null;w.skills={};w.energy=0;camp().food=0;
    let most=0;
    for(let i=0;i<40;i++){
      if(freeW(w))for(const spot of camp().spots)if(BASICS.food.includes(spot.type)&&placeWorker(1,spot.key))break;
      campStep();most=Math.max(most,camp().food);}
    return most;
    function freeW(w){return !w.hurt&&!postOf(w.id);}})()`)>=10,true);
});

test('a hurt worker brings back half, cannot work and heals sooner with a healer',()=>{
  const {run}=fixture();
  run(board+`put('quarry',[{kind:'stone',amount:6}]);camp().stone=0;placeWorker(1,'quarry');steps(2);Math.random=()=>0;steps(1);Math.random=()=>.5`);
  assert.equal(run('[camp().stone,workerById(1).hurt].join()'),'3,4');
  run(`put('forest',[])`);
  assert.equal(run(`placeWorker(1,'forest')`),false);
  run(`camp().built.infirmary=1;add({healing:1});startWork('infirmary','care',2);steps(1)`);
  assert.equal(run('workerById(1).hurt'),0);
});

test('a building needs goods and a builder, and refunds both before work starts',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp(),{wood:60,stone:60,food:9})`);
  const {wood,stone}=JSON.parse(run(`JSON.stringify(buildPrice('hall'))`));
  assert.equal(run(`startBuilding('hall',1)`),true);
  assert.equal(run('[camp().wood,camp().stone,camp().food].join()'),`${60-wood},${60-stone},8`);
  run('takeBack(1)');
  assert.equal(run(`[camp().wood,camp().stone,camp().food,buildSite('hall')===undefined].join()`),'60,60,9,true');
  run(`startBuilding('hall',1);steps(3)`);
  assert.equal(run('[workerRoom(),spotCount(camp()),plotsInReach().length].join()'),'10,14,20');
  run(`resetRun('warlord')`);
  assert.equal(run(`buildingLevel('hall')`),2,'the village outlives the run');
});

test('gold is part of the price of later levels',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp(),{wood:99,stone:99,food:9});camp().built.farm=1;camp().plots.farm='farm'`);
  assert.equal(run(`buildProblem('farm')`),'Not enough goods');
  run(`store().gold=10;startBuilding('farm',1)`);
  assert.equal(run('store().gold'),4);
  assert.equal(run('takeBack(1)&&store().gold'),10);
});

test('the hall grows to level 10 with 5 more workers each time, and has a name for all of them',()=>{
  const {run}=fixture();
  assert.equal(run('BUILDINGS.hall.levels.length'),10);
  assert.equal(run('BUILDINGS.hall.levels.every(({text},i)=>{camp().built.hall=i+1;return text.startsWith(`Room for ${workerRoom()} workers`)&&workerRoom()===5*(i+1);})'),true);
  assert.equal(run('BUILDINGS.hall.levels.slice(1).every((level,i)=>["wood","stone"].every(key=>level[key]>(BUILDINGS.hall.levels[i][key]||0)))'),true);
  run('while(camp().workers.length<workerRoom())hire(camp(),newWorker())');
  assert.equal(run('new Set(camp().workers.map(worker=>worker.name)).size'),50);
  assert.equal(run('Object.keys(BUILDINGS).every(kind=>BUILDINGS[kind].levels.length<=BUILD_ROWS.length-1)'),true);
});

test('a worker at the Great Hall finds somebody new, while there is room',()=>{
  const {run}=fixture();
  run(board+`camp().food=11`);
  assert.equal(run(`startWork('hall','recruit',1)`),false,'the food must also feed the one who goes');
  run('camp().food=30');
  assert.equal(run(`startWork('hall','recruit',1)`),true);
  assert.equal(run('camp().food'),18);
  assert.match(run('steps(4)'),/who wants to join/);
  assert.equal(run('camp().workers.length'),2);
  run('add();add();add();camp().food=99;workerById(1).energy=5');
  assert.equal(run(`orderProblem('recruit')`),'The Great Hall is full');
});

test('gear is paid for once, waits in the storage and has a limit',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp().built,{prospector:1,smithy:1,tannery:1});camp().gems.R=30;camp().ore=20;camp().hides=19;camp().food=99;store().gold=99;const make=(at,id)=>{const ok=startWork(at,id,1);steps(3);workerById(1).energy=7;return ok;}`);
  assert.equal(run(`make('prospector','boostR')`),true);
  assert.equal(run('[metaAtk,storedGear("R"),camp().gems.R].join()'),'0,1,22');
  run(`make('prospector','boostR')`);
  assert.equal(run(`make('prospector','boostR')`),false,'two at most');
  run(`make('smithy','plate');make('tannery','coat')`);
  run('unpack(structuredClone(store()))');
  assert.equal(run('[metaAtk,plateShield(),player.maxHp,store().gear.length].join()'),'2,8,110,0');
  run(`resetRun('warlord')`);
  assert.equal(run('[metaAtk,plateShield()].join()'),'0,0');
});

test('a level gives room for skills, and a skill can be forgotten for a price',()=>{
  const {run}=fixture();
  run(board+`camp().built.yard=1;Object.assign(camp(),{food:90,wood:90,stone:90});store().gold=50;const w=workerById(1);w.skills={wood:1}`);
  assert.equal(run('[1,2,3,5,7,10].map(level=>skillRoom({level})).join()'),'1,1,2,3,4,4');
  assert.equal(run(`startTraining(1,'healing')`),false,'no room at level 1');
  assert.match(run(`skillProblem(w,'healing')`),/at level 3/);
  run('w.level=3');
  assert.equal(run(`startTraining(1,'healing')`),true);
  run('steps(6)');
  assert.equal(run('Object.keys(w.skills).join()+w.done'),'wood,healing0','training teaches a skill and gives no experience');
  run('w.energy=5;const gold=store().gold');
  assert.equal(run(`forgetSkill(1,'wood')`),true);
  assert.equal(run('gold-store().gold===FORGET_COST.gold'),true);
  run('steps(2)');
  assert.equal(run('Object.keys(w.skills).join()'),'healing');
  // A better yard teaches three together, all the same skill.
  run(`camp().built.yard=2;w.energy=5;const a=add();startTraining(1,'mining')`);
  assert.equal(run(`[startTraining(a,'fishing'),startTraining(a,'mining'),postByKey('yard').crew.length].join()`),'false,true,2');
});

test('levels take many jobs, the wilds teach most, and each level makes a worker better',()=>{
  const {run}=fixture();
  run(board);
  const xp=type=>run(`jobXp(put('${type}',[]))`);
  assert.ok(xp('forest')>run(`jobXp({key:'farm',at:'farm',order:'farm',crew:[],left:0})`));
  assert.ok(xp('granite')>xp('forest')&&xp('den')>xp('foe')&&xp('foe')>xp('berries'));
  assert.equal(run(`['train','forget','rest','care'].map(order=>jobXp({key:'yard',at:'yard',order,crew:[],left:0})).join()`),'0,0,0,0');
  assert.ok(run('xpNeeded(workerById(1))')>=4*xp('forest'));
  // The wilds teach over four times as much in the same time as a place in the village.
  assert.ok(xp('forest')/run('JOB_TYPES.forest.rows')>4*run('HOME_XP/SHIFT'));
  run(`workerById(1).done=xpNeeded(workerById(1))-1;put('forest',[]);const before=handWorth(workerById(1));placeWorker(1,'forest')`);
  assert.match(run('steps(3)'),/Pip is now level 2/);
  assert.equal(run('workerById(1).done'),xp('forest')-1,'what is left over counts');
  assert.ok(run('handWorth(workerById(1))-before')>.09);
  run('workerById(1).level=10');
  assert.equal(run('xpNeeded(workerById(1))'),0);
});

test('workers can be dismissed, but never the last one or one at work',()=>{
  const {run}=fixture();
  run(board);
  assert.equal(run('dismissWorker(1)'),false);
  run(`add();put('forest',[]);placeWorker(1,'forest')`);
  assert.equal(run('dismissWorker(1)'),false);
  assert.equal(run('dismissWorker(2)&&camp().workers.length'),1);
});

test('a new run keeps the land and the places on it, and everyone is rested a little',()=>{
  const {run}=fixture();
  run(board+`const spot=put('forest',[{kind:'wood',amount:4}],{slot:0});camp().lands=REGIONS.flatMap(region=>region.lands);placeWorker(1,'forest');steps(1)`);
  const lands=run('camp().lands.slice().sort().join()');
  run(`put('quarry',[],{slot:2});workerById(1).energy=0;campNewRun()`);
  assert.equal(run('camp().spots.length+camp().lands.slice().sort().join()'),1+lands);
  assert.equal(run('workerById(1).energy'),3);
});

test('a camp from the first version moves over',()=>{
  const {run}=fixture();
  run(`profile.camp={workers:[{name:'Pip',trait:'stone',level:3,done:1,hurt:0,job:{type:'forest',kind:'wood',amount:6,left:1}},{name:'Bram',trait:'fast',level:1,done:0,hurt:2,job:null}],
    wood:5,stone:7,gems:{R:3,G:0,B:0,Y:0,P:0},built:{hall:2,prospector:1},jobs:[]}`);
  assert.equal(run('[camp().wood,camp().stone,camp().gems.R,camp().built.hall].join()'),'15,7,3,3');
  assert.equal(run('camp().workers.map(worker=>worker.name+JSON.stringify(worker.skills)+worker.hurt).join()'),'Pip{"mining":2}0,Bram{"scouting":1}2');
});

test('a village survives a save and a resumed run',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');steps(1);campBoost={R:1,coat:1};profile=JSON.parse(JSON.stringify(profile))`);
  assert.equal(run(`postByKey('forest').crew.join()+postByKey('forest').left`),'12');
  run('steps(2)');
  assert.equal(run('postOf(1)'),undefined);
});

test('the first finished job brings one second worker, and only once',()=>{
  const {run}=fixture();
  run(board+`delete camp().helper;put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest')`);
  assert.match(run('Math.random=()=>.99;steps(3)'),/wants to stay/);
  assert.equal(run('camp().workers.length'),2);
  assert.equal(run('dismissWorker(2)'),true);
  run(`workerById(1).energy=7;put('forest',[]);placeWorker(1,'forest');steps(3)`);
  assert.equal(run('camp().workers.length'),1);
});

test('every friend makes the others better, in the same time and with less danger',()=>{
  const {run}=fixture();
  run(board+`const ids=[add(),add(),add()];const plan=(crew,type='forest')=>postPlan(put(type,[{kind:'wood',amount:10}]),crew.map(workerById))`);
  assert.equal(run('[1,2,3].map(size=>plan(ids.slice(0,size)).gains[0].amount).join()'),'10,23,39');
  assert.equal(run('[1,2,3].map(size=>plan(ids.slice(0,size)).rows).join()'),'3,3,3');
  assert.equal(run('[1,2,3].map(size=>plan(ids.slice(0,size)).team).join()'),'0,15,30');
  assert.ok(run('plan(ids).risk<plan([ids[0]]).risk'));
  // The pay of a place for a pair is meant for the pair.
  assert.equal(run(`plan(ids.slice(0,2),'giant_tree').gains[0].amount`),10);
});

test('places pay a fair wage: rare ones, big groups and asked skills more, two goods only for a group',()=>{
  const {run}=fixture();
  run(board+`camp().built.hall=5;const rate=type=>{const job={need:1,...JOB_TYPES[type]};
    return spotPay(type).reduce((sum,{kind,amount})=>sum+amount*GOOD_WORTH[kind]/(REGIONS[0].best.includes(kind)?BEST_PAY:1)/(kind==='gold'?GOLD_PLACE_PAY:1),0)/job.need/job.rows;}`);
  // Gold places hand out less than the fair wage, because gold buys anything.
  assert.ok(run('GOLD_PLACE_PAY<1'));
  const plain=JSON.parse(run(`JSON.stringify(Object.entries(JOB_TYPES).filter(([,job])=>job.goods&&!job.pay&&!job.tier).map(([id,job])=>[id,rate(id),job.rarity||0,job.need||1,Object.keys(job.goods).length,!!job.needs]))`));
  assert.ok(plain.length>12);
  for(const [id,wage,rarity,need,goods,needs] of plain){
    const fair=6*(1+.15*(need-1))*[1,1.15,1.45][rarity]*(needs?1.25:1);
    assert.ok(Math.abs(wage/fair-1)<.3,`${id} pays ${wage.toFixed(1)}, fair is ${fair.toFixed(1)}`);
    if(goods>1)assert.ok(need>=3&&rarity>=2,id+' gives two goods too easily');
  }
  assert.equal(run(`Object.values(JOB_TYPES).filter(job=>!job.tier&&!job.rarity&&job.seats>2).map(job=>job.name).join()`),'Iron Seam,Gem Vein');
  // A rich place beats a new building by far, and still keeps up with a level 3 one.
  const each=(level,size)=>run(`(()=>{camp().built.sawmill=${level};return ORDERS.saw.pay({at:'sawmill'})[0].amount*teamBonus(${size});})()`);
  const rich=run(`(()=>{let sum=0;for(let i=0;i<200;i++)sum+=spotPay('forest',{rich:true})[0].amount;return sum/200/9;})()`);
  assert.ok(rich>1.4*each(1,2)&&rich>each(3,2)&&rich<each(5,3)*1.1,`a rich forest pays ${rich} wood for each worker and step`);
  // A rich place has two goods and needs three.
  assert.equal(run(`const rich=makeSpot('forest',0,{rich:true});[rich.pay.map(({kind})=>kind).join('+'),postRules(rich).need,spotRarity(rich),postRules(rich).name].join()`),'wood+hides,3,2,Rich Old Forest');
});

test('every region is good for something, and far ones hurt more',()=>{
  const {run}=fixture();
  run(board);
  const pay=(type,region)=>run(`spotPay('${type}',{region:REGIONS[${region}]})[0].amount`);
  assert.ok(pay('quarry',3)>pay('quarry',4)&&pay('meadow',2)>pay('meadow',3)&&pay('shrine',4)>pay('shrine',1));
  assert.equal(run('REGIONS.every((region,i)=>!i||region.danger>REGIONS[i-1].danger&&region.pay>REGIONS[i-1].pay)'),true);
});

test('a rich place waits for three workers',()=>{
  const {run}=fixture();
  run(board+`const a=add(),b=add();put('berries',[{kind:'food',amount:9}],{rare:true});camp().food=0;placeWorker(1,'berries');placeWorker(a,'berries');steps(1)`);
  assert.equal(run(`postByKey('berries').crew.length`),0,'two are not enough, so they come home');
  assert.equal(run(`[1,a,b].every(id=>placeWorker(id,'berries'))`),true,'any three workers will do');
  assert.match(run('Math.random=()=>.99;steps(2)'),/back with \d+ food/);
});

test('each Great Hall opens more of the land',()=>{
  const {run}=fixture();
  run(board);
  assert.equal(run('[1,2,3,4,5,10].map(hall=>{camp().built.hall=hall;return spotCount(camp());}).join()'),'8,14,22,28,36,36');
  assert.equal(run('BOARD_PLACES'),36);
  assert.equal(run('REGIONS.every(region=>regionHall(region)===region.hall)'),true);
});

test('an old village keeps all it had open, its buildings, its workers and the groups on the road',()=>{
  const {run}=fixture();
  const old=JSON.parse(run(board+`(()=>{add({mining:2});add();const place=camp();
    Object.assign(place,{v:2,built:{hall:3,farm:2,lodge:1,yard:1},plots:{hall:'hall',farm:'square-farm',lodge:'lodge',yard:'hillside-yard'},food:0,known:28,
      sites:{farm:{key:'farm',order:'build',level:3,crew:[2],left:2,rows:3,plan:{gains:[],rows:3,risk:0},paid:{wood:1}},lodge:{key:'lodge',order:'rest',crew:[3],left:0}}});
    delete place.cleared;
    place.spots=[{key:'a',type:'forest',slot:20,pay:[],stay:3,crew:[1],left:1,rows:3,plan:{gains:[{kind:'wood',amount:7}],rows:3,risk:0}},{key:'b',type:'quarry',slot:2,pay:[],stay:3,crew:[],left:0}];
    place.wood=0;return JSON.stringify(place);})()`));
  run(`profile.camp=${JSON.stringify(old)}`);
  assert.equal(run('[camp().v,camp().built.hall,camp().built.farm,workerRoom(),spotCount(camp())].join()'),'3,4,2,20,28');
  assert.equal(run(`['square-farm','lodge','hillside-yard'].every(plot=>openPlots().includes(plot))`),true);
  assert.equal(run(`[buildSite('farm').at,camp().sites.farm===undefined,camp().sites.lodge.crew.join()].join()`),'farm,true,3');
  assert.ok(run('camp().food')>=6);
  assert.equal(run('postByKey("b")'),undefined);
  assert.match(run('steps(1)'),/back with 7 wood/);
  assert.match(run('steps(1)'),/finished the Farm/);
  assert.equal(run(`[camp().built.farm,camp().plots.farm].join()`),'3,square-farm');
  run('profile.camp=JSON.parse(JSON.stringify(profile.camp));camp()');
  assert.equal(run('camp().built.hall'),4,'only once');
});

test('places wait most of a run or longer, their number follows the crew, and there is always food',()=>{
  const {run}=fixture();
  const seen=JSON.parse(run(board+`(()=>{
    let seed=5;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    delete profile.camp;camp().helper=true;
    const measure=()=>{let noFood=0,noBasic=0,open=0,short=99;for(let i=0;i<300;i++){campStep();
      const ready=kind=>camp().spots.some(spot=>BASICS[kind].includes(spot.type)&&!spot.rare);
      noFood+=!ready('food');noBasic+=!ready('wood')&&!ready('stone');open+=camp().spots.length/300;short=Math.min(short,...camp().spots.map(spot=>spot.most));}
      return {noFood,noBasic,open,short};};
    const small=measure();camp().built.hall=8;while(camp().workers.length<40)add();
    return JSON.stringify({small,big:measure()});})()`));
  for(const {noFood,noBasic,short} of Object.values(seen))assert.deepEqual([noFood,noBasic,short>=12],[0,0,true]);
  assert.ok(seen.small.open<6&&seen.big.open>17,JSON.stringify(seen));
});

test('gold clears a place, and another one shows up there on the next step',()=>{
  const {run}=fixture();
  run(board+`put('quarry',[]);camp().lands[0]='hills';store().gold=5`);
  assert.equal(run(`clearSpot('quarry')`),false,'too expensive');
  run('store().gold=10');
  assert.equal(run(`clearSpot('quarry')`),true);
  assert.equal(run(`[store().gold,clearSpot('quarry'),placeWorker(1,'quarry')].join()`),'4,false,false');
  run('steps(1)');
  assert.equal(run(`[postByKey('quarry')===undefined,camp().spots.some(spot=>spot.slot===0)].join()`),'true,true');
  run(`put('quarry',[],{crew:[1]});store().gold=50`);
  assert.equal(run(`clearSpot('quarry')`),false,'somebody works there');
});

test('no two places share a slot, and a region never shows the same place twice',()=>{
  const {run}=fixture();
  assert.equal(run(board+`(()=>{let seed=9;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    camp().built.hall=4;for(let i=0;i<4;i++)add();
    for(let i=0;i<150;i++){campStep();const spots=camp().spots;
      if(usedSlots(camp()).size!==spots.length)return 'slot';
      const plain=spots.filter(spot=>!JOB_TYPES[spot.type].tier).map(spot=>regionAt(spot.slot).id+spot.type);
      if(new Set(plain).size!==plain.length)return 'twice';}
    return 'fine';})()`),'fine');
});

test('fights are now and then, and a small village only meets regular enemies',()=>{
  const {run}=fixture();
  const count=hall=>JSON.parse(run(`(()=>{let seed=3;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    delete profile.camp;camp().helper=true;camp().built.hall=${hall};while(camp().workers.length<workerRoom())add();const tiers=[0,0,0,0,0],known=new Set();let most=0;
    for(let i=0;i<3000;i++){campStep();most=Math.max(most,camp().spots.filter(spot=>JOB_TYPES[spot.type].tier).length);
      for(const spot of camp().spots)if(!known.has(spot.key)){known.add(spot.key);tiers[JOB_TYPES[spot.type].tier||0]++;}}
    return JSON.stringify({tiers,most});})()`));
  run(board);
  const early=count(1),middle=count(4),late=count(7);
  assert.ok(early.tiers[1]>0&&!early.tiers[2]&&!early.tiers[3]&&!early.tiers[4],early.tiers.join());
  assert.ok(middle.tiers[2]>0&&!middle.tiers[3]&&!middle.tiers[4],middle.tiers.join());
  const [,one,two,three,four]=late.tiers;
  assert.ok(one>three&&two>three&&three>four&&four>0,late.tiers.join());
  assert.ok((one+two+three+four)/late.tiers.reduce((a,b)=>a+b)<.15);
  assert.ok(late.most<=3);
  assert.equal(run(`Object.values(WILD_FOES).every(lands=>['forest','hills','water','plains','ruins'].every(land=>lands[land].every(foeById)))`),true);
});

test('an enemy in the wilds can leave its own card until its blueprint is known',()=>{
  const {run}=fixture();
  run(board+`camp().lands[0]='forest';pickWeighted=list=>list[0][0];const kinds=()=>newFight(camp(),0).pay.filter(({kind})=>kind==='card').map(({chance})=>chance).join();
    WILD_FOES.foe.forest=['goblin']`);
  assert.equal(run('kinds()'),'0.05');
  run(`madeCards().plans.push('ambush')`);
  assert.equal(run('kinds()'),'');
});

test('fishing needs a fisher, and some work needs a skill from everyone',()=>{
  const {run}=fixture();
  run(board+`const f=add({fishing:1});workerById(1).energy=9;workerById(f).energy=9`);
  assert.equal(run(`placeProblem(workerById(1),put('lake',[]))`),'First send a worker with fishing');
  assert.equal(run(`placeProblem(workerById(1),put('lake',[],{crew:[f]}))`),'','a helper may join a fisher');
  run('camp().workers.pop()');
  run(`JOB_TYPES.lake.everyone='fishing';add({fishing:1})`);
  assert.equal(run(`placeProblem(workerById(1),put('lake',[]))`),'Everyone needs fishing');
});



test('fights need a fighter, hurt far more often than gathering, and teach more',()=>{
  const {run}=fixture();
  run(board+`const f=add({fighting:2});camp().food=20;const risk=(type,extra)=>postPlan(put(type,[],extra),[workerById(f)]).risk;`);
  const [gather,foe,rare,epic]=JSON.parse(run(`JSON.stringify([Math.max(...Object.entries(JOB_TYPES).filter(([,job])=>!job.tier).map(([id])=>risk(id))),risk('foe',{foe:'slime'}),risk('rare_foe',{foe:'goblin'}),risk('den',{foe:'vampire'})])`));
  assert.ok(gather*2<foe&&foe<rare&&rare<epic);
  assert.equal(run(`placeWorker(1,put('foe',[],{foe:'slime'}).key)`),false,'a fighter goes first');
  run(`put('foe',[{kind:'gold',amount:6},{kind:'loot',amount:1,chance:.1}],{foe:'slime'});placeWorker(f,'foe');Math.random=()=>.99`);
  assert.match(run('steps(2)'),/^Mora won against Green Slime and brought \d+ gold\.$/,'nothing rare on a bad roll');
  assert.equal(run('workerById(f).done'),4);
});

test('a fight where everyone gets hurt pays nothing',()=>{
  const {run}=fixture();
  run(board+`const f=add({fighting:1});camp().food=20;put('rare_foe',[{kind:'gold',amount:20},{kind:'loot',amount:1,chance:.5}],{foe:'goblin'});placeWorker(f,'rare_foe');Math.random=()=>0`);
  assert.match(run('steps(4)'),/Mora lost the fight: Rare Goblin Scout\. Mora got hurt/);
  assert.equal(run('[store().gold,store().items.length,workerById(f).hurt>0].join()'),'0,0,true');
});

test('a beaten rare enemy can drop its own card',()=>{
  const {run}=fixture();
  assert.equal(run(`payOut({kind:'card',amount:1},0,foeById('goblin'));[hasPlan('ambush'),madeRank('ambush')].join()`),'true,0');
});

test('a village without a fighter finds one next',()=>{
  const {run}=fixture();
  assert.equal(run('newWorker().skills.fighting>0'),true);
});

test('any old world needs two rows for each step of village time',()=>{
  const {run}=fixture();
  run(board+`const rows=count=>{while(count--){currentNodeId=(currentNodeId??-1)+1;campArrive();}};
    const visit=(best,number)=>{gcMeta.bestWorld=best;world=number;currentNodeId=null;campRow=-1;};
    const send=()=>{put('forest',[{kind:'wood',amount:4}]);workerById(1).energy=5;placeWorker(1,'forest');camp().wood=0;camp().food=9;};`);
  run('visit(0,1);send();rows(3)');
  assert.equal(run('camp().wood'),4,'the first world is not slower');
  run('visit(2,3);send();rows(3)');
  assert.equal(run('camp().wood'),4,'the newest world is not slower');
  run('visit(2,1);send()');
  assert.equal(run('mapRows(3)'),6);
  run('rows(5)');
  assert.equal(run('[camp().wood,mapRows(1)].join()'),'0,1');
  run('rows(1)');
  assert.equal(run('camp().wood'),4);
  assert.deepEqual([...run('[1,4,7,8].map(number=>{gcMeta.bestWorld=7;world=number;return rowsPerStep();})')],[2,2,2,1]);
});

test('rows left over from an old world count in the next run, but give no free steps',()=>{
  const {run}=fixture();
  run(board+`gcMeta.bestWorld=4;world=1;put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');
    passRow();resetRun('warlord');`);
  assert.equal(run('camp().passed'),1);
  run(`mapData={nodes:[]};world=5;passRow()`);
  assert.equal(run(`[postByKey('forest').left,camp().passed].join()`),'2,0');
});

test('buildings make a little of their good without a worker, and a keeper adds to it',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp(),{food:0,wood:0,stone:0,hides:0});workerById(1).skills={};put('forest',[]);runShardPay=1;store().shards=0`);
  run(`Object.assign(camp().built,{farm:1,sawmill:2,stoneyard:3,pasture:1,crystal_spring:2,'farm#2':1});steps(3)`);
  assert.equal(run('[camp().food,camp().wood,camp().stone,camp().hides,store().shards].join()'),'6,4,6,1,6','two farms, and parts of a good wait');
  assert.equal(run(`Object.entries(GROWS).every(([id,{amounts}])=>amounts.length===BUILDINGS[id].levels.length+1&&amounts.every((amount,i)=>!i||amount>amounts[i-1]))`),true);
  // A keeper works until called back, without energy, for a meal in every shift.
  run(`camp().wood=0;camp().food=20;const energy=workerById(1).energy`);
  assert.equal(run(`startWork('sawmill','saw',1)`),true);
  run('steps(6)');
  assert.equal(run('camp().wood'),9+19,'3.3 more on each step at level 2');
  assert.equal(run('camp().food'),20+12-2);
  assert.equal(run('[workerById(1).energy===energy,workerById(1).done,takeBack(1)].join()'),'true,2,true');
  // Without food a keeper stops, but not on a farm.
  run(`delete camp().built.farm;delete camp().built['farm#2'];camp().food=0;startWork('sawmill','saw',1);steps(3);camp().wood=0;steps(3)`);
  assert.equal(run('camp().wood'),4,'only what grows by itself');
  run(`takeBack(1);camp().built.farm=1;startWork('farm','farm',1);steps(6)`);
  assert.equal(run('camp().food'),6+18);
  // Each worker brings what a common place in the wilds pays, and more with the right skill.
  assert.equal(run(`['farm','saw','hew','herd'].every(id=>ORDERS[id].pay({at:'farm'})[0].amount===perStep(GROWS[ORDERS[id].at].kind))`),true);
  // Two fit from the first level, and each brings 15% more with a friend.
  run(`add();add()`);
  assert.equal(run(`[startWork('farm','farm',2),startWork('farm','farm',3),camp().sites.farm.crew.length].join()`),'true,false,2');
  assert.equal(run(`postPlan(camp().sites.farm,camp().sites.farm.crew.map(id=>({...workerById(id),skills:{},level:1}))).gains[0].amount`),6.9);
  assert.equal(run(`[0,1,2,3].map(rank=>postPlan({key:'sawmill',at:'farm',order:'saw',crew:[]},[{level:1,skills:rank?{wood:rank}:{}}]).gains[0].amount).join()`),'3,4,5,6');
  assert.equal(run(`[0,1,2,3].map(rank=>postPlan({key:'x',type:'forest',pay:[{kind:'wood',amount:9}],crew:[]},[{level:1,skills:rank?{wood:rank}:{}}]).gains[0].amount/3).join()`),'3,4,5,6');
  // One worker always brings more than the building makes by itself.
  assert.ok(run(`Object.values(ORDERS).filter(order=>order.crew).every(({at})=>GROWS[at].amounts.every(amount=>amount<=perStep(GROWS[at].kind)))`));
});

test('a bigger group finishes a building sooner, and some steps need a bigger hall',()=>{
  const {run}=fixture();
  run(board+`const b=add({building:2});Object.assign(camp(),{wood:900,stone:900,ore:90,hides:90,food:90});store().gold=900;camp().built.farm=2`);
  assert.equal(run(`buildProblem('farm')`),'Needs Great Hall II');
  assert.equal(run(`startBuilding('farm',1)`),false);
  assert.equal(run(`buildPrice('farm').hall`),undefined);
  run(`camp().built.hall=3`);
  const rows=ids=>run(`postPlan({key:'build:hall',at:'hall',order:'build',level:4,crew:[]},[${ids}].map(workerById)).rows`);
  assert.ok(rows('1')>rows('b')&&rows('b')>rows('1,b'));
});

test('a bigger hall allows a second farm, with its own plot, level and farmer',()=>{
  const {run}=fixture();
  run(board+`const b=add();Object.assign(camp(),{wood:900,stone:900,food:90});store().gold=900;camp().built.farm=1;camp().plots.farm='farm'`);
  assert.equal(run(`nextCopy('farm')`),null);
  assert.equal(run(`[buildProblem('farm#2'),startBuilding('farm#2',1),startBuilding('market#2',1)].join()`),'Needs Great Hall III,false,false');
  run('camp().built.hall=3');
  assert.equal(run(`nextCopy('farm')`),'farm#2');
  assert.equal(run(`startBuilding('farm#2',1)`),true);
  run('steps(3)');
  assert.equal(run(`[buildingLevel('farm#2'),buildingLevel('farm'),nextCopy('farm'),nextCopy('market')].join()`),'1,1,,market');
  assert.equal(run(`startWork('farm','farm',1)&&startWork('farm#2','farm',b)`),true);
  assert.equal(run(`[camp().sites.farm.crew.join(),camp().sites['farm#2'].crew.join()].join()`),`1,${run('b')}`);
  assert.equal(run(`Object.entries(COPIES).every(([kind,halls])=>kind in BUILDINGS&&halls.every((hall,at)=>hall<=10&&hall>(halls[at-1]||0)))`),true);
});

test('a plot costs a little gold, more each time, and only where the hall reaches',()=>{
  const {run}=fixture();
  run(board+'store().gold=20;Object.assign(camp(),{wood:20,stone:20})');
  assert.equal(run(`[plotOpen('farm'),plotOpen('market'),openPlot('hillside-farm'),openPlot('farm')].join()`),'true,false,false,false');
  assert.equal(run(`startBuilding('market',1,'market')`),false);
  assert.equal(run(`[openPlot('market'),store().gold,Object.values(plotPrice()).join('/'),openPlot('yard'),openPlot('smithy'),store().gold].join()`),'true,16,6/11/11,true,false,10');
  assert.equal(run(`freePlots().includes('yard')`),true);
});

test('buildings go where the player wants and can trade places',()=>{
  const {run}=fixture();
  run(board+`add();Object.assign(camp(),{wood:190,stone:190,food:90});for(const plot of LOTS)if(!plotOpen(plot))camp().cleared.push(plot);for(const w of camp().workers)w.energy=9`);
  assert.equal(run(`startBuilding('market',1,'farm')`),true);
  assert.equal(run(`[buildingOn('farm'),freePlots().includes('farm'),freePlots().includes('market')].join()`),'market,false,true');
  assert.equal(run(`startBuilding('farm',2,'farm')`),false,'the plot is taken');
  assert.equal(run(`startBuilding('farm',2,'hall')`),false);
  run('takeBack(1)');
  assert.equal(run(`[camp().plots.market===undefined,camp().wood,freePlots().length].join()`),'true,190,9','calling the builder back frees the plot');
  run(`startBuilding('market',1,'farm');steps(2);workerById(1).energy=9;startBuilding('farm',1)`);
  assert.equal(run(`[buildingLevel('market'),camp().plots.market].join()`),'1,farm');
  const farm=run('camp().plots.farm');
  assert.notEqual(farm,'farm','without a choice it takes a free plot');
  assert.equal(run(`moveBuilding('market',camp().plots.farm)`),true,'also while the other one is being built');
  assert.equal(run('[camp().plots.market,camp().plots.farm].join()'),farm+',farm');
  assert.equal(run(`moveBuilding('market','yard')&&camp().plots.market`),'yard');
  assert.equal(run(`[moveBuilding('market','hall'),moveBuilding('hall','lodge'),moveBuilding('market','yard'),moveBuilding('smithy','lodge')].join()`),'false,false,false,false');
});

test('an older village keeps its buildings where they stood',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp(),{wood:190,stone:190});camp().built.yard=1;camp().built.farm=2;camp().sites.smithy={key:'smithy',order:'build',level:1,crew:[1],left:0,paid:{}};profile.camp.v=2;delete profile.camp.plots;profile.camp=JSON.parse(JSON.stringify(profile.camp))`);
  assert.equal(run('Object.entries(camp().plots).map(pair=>pair.join(":")).sort().join()'),'farm:farm,hall:hall,smithy:smithy,yard:yard');
});

test('tired workers find a free bed on their own, the most tired first, and can go to work from there',()=>{
  const {run}=fixture();
  run(board+`camp().built.lodge=1;camp().plots.lodge='lodge';camp().spots=[];const ids=[1,add(),add(),add(),add()];
    ids.forEach((id,at)=>{workerById(id).energy=at;workerById(id).quirk=null;});workerById(ids[4]).energy=5;camp().food=9;steps(1)`);
  assert.equal(run(`ids.map(id=>postOf(id)?.order||'home').join()`),'rest,rest,rest,home,home');
  assert.equal(run('ids.map(id=>workerById(id).energy).join()'),'2,3,4,4,5','guests gain 2, the one at home ate for 1');
  assert.equal(run('camp().food'),8);
  run(`put('forest',[{kind:'wood',amount:4}])`);
  assert.equal(run(`placeWorker(1,'forest')&&postOf(1).key+postByKey('lodge').crew.length`),'forest2');
  // Somebody hurt stays at home and heals without being told.
  run(`workerById(ids[1]).hurt=2;steps(2)`);
  assert.equal(run('workerById(ids[1]).hurt'),0);
});

test('moving a worker to another place before leaving costs nothing',()=>{
  const {run}=fixture();
  run(board+`camp().food=1;workerById(1).energy=1;workerById(1).quirk=null;put('forest',[]);camp().spots.push({key:'q',type:'quarry',slot:2,pay:[],stay:9,crew:[],left:0},{key:'i',type:'iron',slot:3,pay:[],stay:9,crew:[],left:0});placeWorker(1,'forest')`);
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'0,0');
  assert.equal(run(`placeWorker(1,'q')&&postOf(1).key`),'q','the last energy and the last meal go along');
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'0,0');
  assert.equal(run(`placeProblem(workerById(1),postByKey('i'))`).includes('too tired'),true,'a harder place still needs more');
  run('takeBack(1)');
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'1,1');
  run(`Object.assign(camp(),{wood:99,stone:99});placeWorker(1,'q');workerById(1).energy+=1;camp().built.farm=0;delete camp().built.farm`);
  assert.equal(run(`startBuilding('farm',1)`),true,'building counts what comes back too');
});

test('only an epic fight can kill, the dead are remembered, and somebody always lives on',()=>{
  const {run}=fixture();
  assert.equal(run(`Object.keys(JOB_TYPES).filter(type=>isDeadly(postRules({type,slot:0}))).join()`),'den');
  const go=run;
  go(board+`const ids=[1,add({fighting:3}),add({fighting:3})];camp().food=50;camp().spots=[];workerById(1).skills={fighting:3};for(const id of ids)workerById(id).energy=9;
    const den=put('den',[{kind:'shards',amount:9}],{foe:'vampire'});for(const id of ids)placeWorker(id,'den');runShardPay=1;steps(1);Math.random=()=>0;fillSpots=()=>{};
    const news=steps(4);`);
  assert.equal(go('camp().workers.length'),1,'even on the worst day one comes home');
  assert.equal(go('camp().fallen.length'),2);
  assert.match(go('news'),/^Pip died in the fight against the Vampire Lord\./);
  assert.equal(go(`camp().fallen.every(({at,told,mourned,foe})=>at&&!told&&!mourned&&foe==='Vampire Lord')`),true);
  assert.equal(go(`newName(camp(),'men')!=='Pip'`),true);
});

test('names and faces are mixed, but always fit together',()=>{
  const {run}=fixture();
  run(`{let seed=7;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;}camp().built.hall=10;while(camp().workers.length<50)hire(camp(),newWorker())`);
  assert.equal(run(`camp().workers.every(({name,face})=>WORKER_NAMES[faceKind(face)].includes(name))`),true);
  assert.equal(run(`new Set(camp().workers.map(({name})=>name)).size`),50);
  assert.ok(run(`Math.max(...camp().workers.map(({face})=>camp().workers.filter(other=>other.face===face).length))`)<=3);
  // Older workers keep their face, unless it did not fit the name.
  run(`camp().workers=[{id:1,name:'Mora',skills:{},level:1,energy:3,done:0,hurt:0,look:4},{id:2,name:'Bodo',skills:{},level:1,energy:3,done:0,hurt:0,look:6},{id:3,name:'Bodo',skills:{},level:1,energy:3,done:0,hurt:0,look:7}]`);
  assert.equal(run('camp().workers.map(({face})=>face).slice(0,2).join()'),'1,6');
  assert.equal(run('faceKind(camp().workers[2].face)'),'men');
});

test('the first win over a boss is written down once, with the hero and the time',()=>{
  const {run}=fixture();
  run(`var bossForWorld=number=>WORLDS[number].boss;daily='';recordBossWin(1)`);
  const first=run('JSON.stringify(profile.trophies)');
  assert.equal(run(`profile.trophies.dragon?.hero||Object.values(profile.trophies)[0].hero`),'warlord');
  run(`classKey='sentinel';gcMeta=loadMeta('sentinel');recordBossWin(1)`);
  assert.equal(run('JSON.stringify(profile.trophies)'),first);
  run(`daily='2027-01-01';recordBossWin(2)`);
  assert.equal(run('Object.keys(profile.trophies).length'),1);
});
