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
  const context=vm.createContext({ART:{},
    document:{getElementById:id=>elements[id]??=element(),createElement:element},structuredClone,
    localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),toasts:[],
    addLog:noop,logLines:[],playSound:noop,toast:(icon,title,text)=>context.toasts.push(text),announceHero:noop,art:()=>'',itemArt:()=>'',lastingNote:()=>''
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','state','map','cards','gem-effects','matching','bag','worlds','worlds/world-1','worlds/world-2','worlds/world-3','worlds/world-4','worlds/world-5','worlds/world-6','worlds/world-7','worlds/world-8','camp','gems','storage','workshop','career','saves','run'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
       player={hp:50,maxHp:100,mp:5,maxMp:30,gold:0,level:1};Math.random=()=>.5;
       camp().helper=true;
       mapData={nodes:Array.from({length:8},(_,i)=>({id:i,layer:i,type:'basic'}))};profile.run={shardsSince:0};`);
  return {run,context};
}

// Puts one spot on the board and a worker with the given skills in the village.
const board=`const put=(type,pay,extra={})=>{const spot={key:type,type,slot:0,pay,stay:9,crew:[],left:0,...extra};camp().spots=[spot];return spot;};
  const add=(skills={},more={})=>Object.assign(hire(camp(),{name:'Mora',skills}),more).id;
  const steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};`;

test('a new village has one worker, a hall and five places, with wood, stone and food among them',()=>{
  const {run}=fixture();
  assert.equal(run('[camp().workers.length,Object.keys(camp().built).join(),camp().spots.length].join()'),'1,hall,5');
  assert.equal(run('camp().spots.filter(spot=>spot.steady).map(spot=>spot.pay[0].kind).sort().join()'),'food,stone,wood');
});

test('a worker costs energy, can be called back until time moves, and brings back more with skill',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);camp().wood=0`);
  const energy=run('workerById(1).energy');
  assert.equal(run(`placeWorker(1,'forest')`),true);
  assert.equal(run('workerById(1).energy'),energy-1);
  assert.equal(run('takeBack(1)&&workerById(1).energy'),energy);
  run(`placeWorker(1,'forest');steps(1)`);
  assert.equal(run('takeBack(1)'),false,'a worker on the road stays on the road');
  assert.match(run('steps(1)'),/Pip is back with 5 wood/);
  assert.equal(run(`camp().spots.some(spot=>spot.key==='forest')`),false,'the spot is gone');
});

test('a reload never moves time twice',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');currentNodeId=0;campArrive();campArrive()`);
  assert.equal(run(`postByKey('forest').left`),1);
});

test('a spot can need a skill, a rank or a second pair of hands',()=>{
  const {run}=fixture();
  run(board+`camp().food=20;put('den',[{kind:'shards',amount:10}])`);
  assert.equal(run(`placeWorker(1,'den')`),false,'nobody can fight');
  run(`add({fighting:2})`);
  assert.equal(run(`placeWorker(1,'den')`),true,'a fighter can still join');
  assert.equal(run('camp().food'),17,'the trip takes food along');
  run('steps(1)');
  assert.equal(run(`postByKey('den').left`),0,'one worker waits for help');
  run(`placeWorker(2,'den');steps(1)`);
  assert.equal(run(`postByKey('den').left`),3);
  assert.match(run('runShardPay=1;Math.random=()=>.99;steps(3)'),/Pip and Mora won against Monster Den and brought \d+ shards/);
});

test('shards from village work follow the runs in which the work was done',()=>{
  const {run}=fixture();
  const start=`mine=put('old_mine',[{kind:'shards',amount:16}],{crew:[1,2]});store().shards=gcMeta.shards=0;runShardPay=.0625;`;
  run(board+'let mine;add({mining:1});Math.random=()=>.99;camp().food=50;'+start+'steps(1)');
  const rows=run('mine.rows'),gain=run("mine.plan.gains.find(gain=>gain.kind==='shards').amount");
  assert.ok(rows>1);
  // The last row happens in a run that pays in full.
  run(`steps(${rows-2});runShardPay=1;steps(1)`);
  assert.equal(run('Math.floor(store().shards)'),Math.floor(gain*(1+(rows-1)*.0625)/rows));
  assert.equal(run('gcMeta.shards'),0,'the hero gets them when they are packed');
  // Work from an older save has no record, so it counts at the current rate.
  run(start+`camp().food=50;for(const w of camp().workers){w.energy=9;w.hurt=0;}steps(1);delete mine.worth;runShardPay=1;steps(${rows-1})`);
  assert.equal(run('store().shards'),gain);
});

test('tired workers eat to recover, and rest faster at the inn',()=>{
  const {run}=fixture();
  run(board+`camp().food=1;workerById(1).energy=0;put('forest',[]);steps(1)`);
  assert.equal(run('[workerById(1).energy,camp().food].join()'),'2,0');
  run('steps(1)');
  assert.equal(run('workerById(1).energy'),3,'slower without food');
  run(`camp().built.lodge=1;workerById(1).energy=0;startWork('lodge','rest',1);steps(1)`);
  assert.equal(run('workerById(1).energy'),2);
  run('camp().food=9;steps(2)');
  assert.equal(run('postOf(1)===undefined&&workerById(1).energy===maxEnergy(workerById(1))'),true,'a rested guest leaves');
});

test('a hurt worker brings back half, cannot work and heals sooner with a healer',()=>{
  const {run}=fixture();
  run(board+`put('quarry',[{kind:'stone',amount:6}]);camp().stone=0;placeWorker(1,'quarry');steps(1);Math.random=()=>0;steps(1)`);
  assert.equal(run('[camp().stone,workerById(1).hurt].join()'),'3,4');
  run(`put('forest',[])`);
  assert.equal(run(`placeWorker(1,'forest')`),false);
  run(`camp().built.infirmary=1;add({healing:1});startWork('infirmary','care',2);steps(1)`);
  assert.equal(run('workerById(1).hurt'),0);
});

test('a building needs goods and a builder, and refunds both before work starts',()=>{
  const {run}=fixture();
  run(board+`camp().wood=20;camp().stone=20`);
  assert.equal(run(`startBuilding('hall',1)`),true);
  assert.equal(run('[camp().wood,camp().stone].join()'),'8,12');
  run('takeBack(1)');
  assert.equal(run('[camp().wood,camp().stone,camp().sites.hall===undefined].join()'),'20,20,true');
  run(`startBuilding('hall',1);steps(3)`);
  assert.equal(run('[workerRoom(),usedSlots(camp()).size].join()'),'5,7');
  run(`resetRun('warlord')`);
  assert.equal(run(`buildingLevel('hall')`),2,'the village outlives the run');
});

test('gear is paid for once, waits in the storage and has a limit',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp().built,{prospector:1,smithy:1,tannery:1});camp().gems.R=30;camp().ore=20;camp().hides=9;const make=(at,id)=>{const ok=startWork(at,id,1);steps(3);workerById(1).energy=7;return ok;}`);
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

test('training teaches a skill slowly, and a fourth skill replaces one',()=>{
  const {run}=fixture();
  run(board+`camp().built.yard=1;Object.assign(camp(),{food:50,wood:50,stone:50});workerById(1).skills={wood:1,farming:1,charm:1}`);
  assert.equal(run(`startTraining(1,'healing')`),false,'something has to go');
  assert.equal(run(`startTraining(1,'healing','charm')`),true);
  run('steps(6)');
  assert.equal(run('Object.keys(workerById(1).skills).join()'),'wood,farming,healing');
});

test('workers can be dismissed, but never the last one or one at work',()=>{
  const {run}=fixture();
  run(board);
  assert.equal(run('dismissWorker(1)'),false);
  run(`add();put('forest',[]);placeWorker(1,'forest')`);
  assert.equal(run('dismissWorker(1)'),false);
  assert.equal(run('dismissWorker(2)&&camp().workers.length'),1);
});

test('a new run brings new land but keeps the places where someone works',()=>{
  const {run}=fixture();
  run(board+`const spot=put('forest',[{kind:'wood',amount:4}],{slot:0});camp().lands=LANDS.slice();placeWorker(1,'forest');steps(1)`);
  const lands=run('camp().lands.slice().sort().join()');
  run('workerById(1).energy=0;campNewRun()');
  assert.equal(run(`postByKey('forest').crew.length+camp().lands[0]`),'1forest');
  assert.equal(run('camp().lands.slice().sort().join()'),lands,'the same kinds of land, in new places');
  assert.equal(run('workerById(1).energy'),3);
});

test('a camp from the first version moves over',()=>{
  const {run}=fixture();
  run(`profile.camp={workers:[{name:'Pip',trait:'stone',level:3,done:1,hurt:0,job:{type:'forest',kind:'wood',amount:6,left:1}},{name:'Bram',trait:'fast',level:1,done:0,hurt:2,job:null}],
    wood:5,stone:7,gems:{R:3,G:0,B:0,Y:0,P:0},built:{hall:2,prospector:1},jobs:[]}`);
  assert.equal(run('[camp().wood,camp().stone,camp().gems.R,camp().built.hall].join()'),'15,7,3,2');
  assert.equal(run('camp().workers.map(worker=>worker.name+JSON.stringify(worker.skills)+worker.hurt).join()'),'Pip{"mining":2}0,Bram{"scouting":1}2');
});

test('a village survives a save and a resumed run',()=>{
  const {run}=fixture();
  run(board+`put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');steps(1);campBoost={R:1,coat:1};profile=JSON.parse(JSON.stringify(profile))`);
  assert.equal(run(`postByKey('forest').crew.join()+postByKey('forest').left`),'11');
  run('steps(1)');
  assert.equal(run('postOf(1)'),undefined);
});

test('the first finished job brings one second worker, and only once',()=>{
  const {run}=fixture();
  run(board+`delete camp().helper;put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest')`);
  assert.match(run('Math.random=()=>.99;steps(2)'),/wants to stay/);
  assert.equal(run('camp().workers.length'),2);
  assert.equal(run('dismissWorker(2)'),true);
  run(`workerById(1).energy=7;put('forest',[]);placeWorker(1,'forest');steps(2)`);
  assert.equal(run('camp().workers.length'),1);
});

test('more hands mean less danger, and a team that knows the work earns more',()=>{
  const {run}=fixture();
  run(board+`const id=add({wood:1});const plan=ids=>postPlan(put('forest',[{kind:'wood',amount:10}]),ids.map(workerById))`);
  assert.equal(run('plan([1]).gains[0].amount'),13);
  assert.equal(run('plan([1,id]).gains[0].amount'),17);
  assert.equal(run('plan([1,id]).team'),true);
  assert.ok(run('plan([1,id]).risk<plan([1]).risk'));
});

test('a rare place waits for three workers and pays much more',()=>{
  const {run}=fixture();
  run(board+`const a=add(),b=add();put('berries',[{kind:'food',amount:9}],{rare:true});camp().food=0;placeWorker(1,'berries');placeWorker(a,'berries');steps(1)`);
  assert.equal(run(`postByKey('berries').left`),0);
  assert.equal(run(`placeWorker(b,'berries')`),true);
  assert.match(run('Math.random=()=>.99;steps(1)'),/back with \d+ food/);
});

test('a bigger Great Hall opens the Far Wilds, also in an older village',()=>{
  const {run}=fixture();
  run(board+`add();add();camp().lands=LANDS.slice();camp().built.hall=4;camp()`);
  assert.equal(run('camp().lands.length'),14);
  assert.equal(run('camp().spots.filter(spot=>spot.slot>=LANDS.length).length'),4);
  run('camp().built.hall=5');
  assert.equal(run('camp().spots.filter(spot=>spot.slot>=LANDS.length).length'),6);
  run('campNewRun()');
  assert.equal(run('camp().lands.slice(8).sort().join()'),run('FAR_LANDS.slice().sort().join()'));
});

test('wood, stone and food can be gathered again while a group is still away',()=>{
  const {run}=fixture();
  run(board+`camp().food=20;camp().built.hall=3;for(let i=0;i<4;i++)add();
    const open=type=>camp().spots.filter(spot=>spot.type===type&&spot.steady&&!spot.left);`);
  for(const id of [1,2,3]){
    assert.equal(run(`placeWorker(${id},open('forest')[0].key)`),true,'worker '+id);
    run('steps(1)');
    assert.equal(run('STEADY_JOBS.map(type=>open(type).length).join()'),'1,1,1');
  }
  assert.equal(run(`new Set(camp().spots.filter(spot=>spot.type==='forest').map(spot=>spot.slot)).size`),1,'all from the same place');
  assert.equal(run('steps(30);STEADY_JOBS.map(type=>open(type).length).join()'),'1,1,1','they never go away');
});

test('everything else moves on, and shares no slot with a steady place',()=>{
  const {run}=fixture();
  run(board+`camp().built.hall=3;for(let i=0;i<4;i++)add();camp();`);
  run('const old=camp().spots.filter(spot=>!spot.steady).map(spot=>spot.key);steps(7)');
  assert.equal(run('camp().spots.some(spot=>old.includes(spot.key))'),false);
  assert.equal(run('usedSlots(camp()).size===camp().spots.length&&camp().spots.length'),8);
});

test('an older village gets its steady places without losing workers on the road',()=>{
  const {run}=fixture();
  run(board+`camp().built.hall=3;camp().lands=LANDS.slice();
    camp().spots=LANDS.map((land,slot)=>({key:'old'+slot,type:['forest','hunt','quarry','iron','lake','meadow','caravan_job','ruins'][slot],slot,pay:[{kind:'wood',amount:4}],stay:5,crew:slot?[]:[1],left:slot?0:2}));camp()`);
  assert.equal(run('camp().spots.filter(spot=>spot.steady).map(spot=>spot.type).sort().join()'),'forest,meadow,quarry');
  assert.equal(run('postOf(1).key'),'old0');
});

test('fights need a fighter, hurt far more often than gathering, and teach more',()=>{
  const {run}=fixture();
  run(board+`const f=add({fighting:2});camp().food=20;const risk=(type,extra)=>postPlan(put(type,[],extra),[workerById(f)]).risk;`);
  const [gather,foe,rare,epic]=JSON.parse(run(`JSON.stringify([Math.max(...Object.entries(JOB_TYPES).filter(([,job])=>!job.tier).map(([id])=>risk(id))),risk('foe',{foe:'slime'}),risk('rare_foe',{foe:'goblin'}),risk('den',{foe:'vampire'})])`));
  assert.ok(gather*2<foe&&foe<rare&&rare<epic);
  assert.equal(run(`placeWorker(1,put('foe',[],{foe:'slime'}).key)`),true,'a fighter may still join');
  run(`takeBack(1);put('foe',[{kind:'gold',amount:6},{kind:'loot',amount:1,chance:.1}],{foe:'slime'});placeWorker(f,'foe');Math.random=()=>.99`);
  assert.match(run('steps(2)'),/^Mora won against Green Slime and brought \d+ gold\.$/,'nothing rare on a bad roll');
  assert.equal(run('workerById(f).done'),2);
});

test('a fight where everyone gets hurt pays nothing',()=>{
  const {run}=fixture();
  run(board+`const f=add({fighting:1});camp().food=20;put('rare_foe',[{kind:'gold',amount:20},{kind:'loot',amount:1,chance:.5}],{foe:'goblin'});placeWorker(f,'rare_foe');Math.random=()=>0`);
  assert.match(run('steps(3)'),/Mora lost the fight: Rare Goblin Scout\. Mora got hurt/);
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

test('an old world needs more rows for each step of village time',()=>{
  const {run}=fixture();
  run(board+`const rows=count=>{while(count--){currentNodeId=(currentNodeId??-1)+1;campArrive();}};
    const visit=(best,number)=>{gcMeta.bestWorld=best;world=number;currentNodeId=null;campRow=-1;};
    const send=()=>{put('forest',[{kind:'wood',amount:4}]);workerById(1).energy=5;placeWorker(1,'forest');camp().wood=0;};`);
  run('visit(0,1);send();rows(2)');
  assert.equal(run('camp().wood'),5,'the first world is not slower');
  run('visit(2,3);send();rows(2)');
  assert.equal(run('camp().wood'),5,'the newest world is not slower');
  run('visit(2,1);send()');
  assert.equal(run('mapRows(2)'),6);
  run('rows(5)');
  assert.equal(run('[camp().wood,mapRows(1)].join()'),'0,1');
  run('rows(1)');
  assert.equal(run('camp().wood'),5);
});

test('rows left over from an old world count in the next run, but give no free steps',()=>{
  const {run}=fixture();
  run(board+`gcMeta.bestWorld=4;world=1;put('forest',[{kind:'wood',amount:4}]);placeWorker(1,'forest');
    for(let i=0;i<4;i++)passRow();resetRun('warlord');`);
  assert.equal(run('camp().passed'),4);
  run(`mapData={nodes:[]};world=5;passRow()`);
  assert.equal(run(`[postByKey('forest').left,camp().passed].join()`),'1,0');
});

test('a farm feeds the village without a worker and beats the free places with one',()=>{
  const {run}=fixture();
  run(board+`camp().food=0;workerById(1).skills={};steps(3)`);
  assert.equal(run('camp().food'),0);
  run(`camp().built.farm=1;steps(3)`);
  assert.equal(run('camp().food'),3);
  run(`camp().built.farm=2;steps(3)`);
  assert.equal(run('camp().food'),9);
  // Food per trip on average, for one worker without the skill.
  const trip=run(`const worker=workerById(1),farmTrip=level=>{camp().built.farm=level;
      return postPlan({key:'farm',order:'farm',crew:[]},[worker]).gains[0].amount;};
    const landTrip=id=>JOB_TYPES[id].pay[0].slice(1).reduce((a,b)=>a+b)/2;
    ({one:farmTrip(1),two:farmTrip(2),wheat:landTrip('meadow'),lake:landTrip('lake')})`);
  assert.ok(trip.one>trip.wheat&&trip.one+2>trip.lake,'level 1 with what grows in two steps');
  assert.ok(trip.two>trip.lake,'level 2 even on its own');
});

test('buildings go where the player wants and can trade places',()=>{
  const {run}=fixture();
  run(board+`add();Object.assign(camp(),{wood:90,stone:90});for(const w of camp().workers)w.energy=9`);
  assert.equal(run(`startBuilding('market',1,'farm')`),true);
  assert.equal(run(`[buildingOn('farm'),freePlots().includes('farm'),freePlots().includes('market')].join()`),'market,false,true');
  assert.equal(run(`startBuilding('farm',2,'farm')`),false,'the plot is taken');
  assert.equal(run(`startBuilding('farm',2,'hall')`),false);
  run('takeBack(1)');
  assert.equal(run(`[camp().plots.market===undefined,camp().wood,freePlots().length].join()`),'true,90,10','calling the builder back frees the plot');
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
  run(board+`Object.assign(camp(),{wood:90,stone:90});camp().built.yard=1;camp().built.farm=2;startBuilding('smithy',1);delete camp().plots;profile.camp=JSON.parse(JSON.stringify(profile.camp))`);
  assert.equal(run('Object.entries(camp().plots).map(pair=>pair.join(":")).sort().join()'),'farm:farm,hall:hall,smithy:smithy,yard:yard');
});
