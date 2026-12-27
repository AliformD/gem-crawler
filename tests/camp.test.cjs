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
       camp().helper=true;
       mapData={nodes:Array.from({length:12},(_,i)=>({id:i,layer:i,type:'basic'}))};profile.run={shardsSince:0};`);
  return {run,context};
}

// Puts one spot on the board and a worker with the given skills in the village.
const board=`const put=(type,pay,extra={})=>{const spot={key:type,type,slot:0,pay,stay:9,crew:[],left:0,...extra};camp().spots=[spot];return spot;};
  const add=(skills={},more={})=>Object.assign(hire(camp(),{name:'Mora',skills}),more).id;
  const steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};`;

test('a new village has one worker, a hall and eight places, with wood, stone and food among them',()=>{
  const {run}=fixture();
  assert.equal(run('[camp().workers.length,Object.keys(camp().built).join(),usedSlots(camp()).size].join()'),'1,hall,8');
  assert.equal(run('spotCount(camp())'),8);
  assert.ok(run('Object.values(BASICS).filter(types=>camp().spots.some(spot=>types.includes(spot.type))).length')>=2);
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
  assert.match(run('steps(2)'),/Pip is back with 5 wood/);
  assert.equal(run(`camp().spots.some(spot=>spot.key==='forest')`),false,'the spot is gone');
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
  assert.equal(run(`placeWorker(1,'den')`),true,'a fighter can still join');
  assert.equal(run('camp().food'),17,'the trip takes food along');
  run('steps(1)');
  assert.equal(run(`postByKey('den').left`),0,'one worker waits for help');
  run(`placeWorker(2,'den');steps(1)`);
  assert.equal(run(`postByKey('den').left`),4);
  assert.match(run('runShardPay=1;Math.random=()=>.99;steps(4)'),/Pip and Mora won against Monster Den and brought \d+ shards/);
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
  run(board+`put('quarry',[{kind:'stone',amount:6}]);camp().stone=0;placeWorker(1,'quarry');steps(2);Math.random=()=>0;steps(1);Math.random=()=>.5`);
  assert.equal(run('[camp().stone,workerById(1).hurt].join()'),'3,4');
  run(`put('forest',[])`);
  assert.equal(run(`placeWorker(1,'forest')`),false);
  run(`camp().built.infirmary=1;add({healing:1});startWork('infirmary','care',2);steps(1)`);
  assert.equal(run('workerById(1).hurt'),0);
});

test('a building needs goods and a builder, and refunds both before work starts',()=>{
  const {run}=fixture();
  run(board+`camp().wood=60;camp().stone=60`);
  assert.equal(run(`startBuilding('hall',1)`),true);
  assert.equal(run('[camp().wood,camp().stone].join()'),'10,20');
  run('takeBack(1)');
  assert.equal(run('[camp().wood,camp().stone,camp().sites.hall===undefined].join()'),'60,60,true');
  run(`startBuilding('hall',1);steps(3)`);
  assert.equal(run('[workerRoom(),spotCount(camp()),freePlots().length].join()'),'6,20,19');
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
  run(board+`const spot=put('forest',[{kind:'wood',amount:4}],{slot:0});camp().lands=REGIONS.flatMap(region=>region.lands);placeWorker(1,'forest');steps(1)`);
  const lands=run('camp().lands.slice().sort().join()');
  run('workerById(1).energy=0;campNewRun()');
  assert.equal(run(`postByKey('forest').crew.length+camp().lands[0]`),'1forest');
  assert.equal(run('camp().lands.slice().sort().join()'),lands,'the same kinds of land, in new places');
  assert.equal(run('REGIONS.every(({lands,from})=>camp().lands.slice(from,from+lands.length).sort().join()===lands.slice().sort().join())'),true);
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

test('a group brings more, is back sooner and is safer than the same people apart',()=>{
  const {run}=fixture();
  run(board+`const id=add({wood:1}),third=add();const plan=ids=>postPlan(put('forest',[{kind:'wood',amount:10}]),ids.map(workerById))`);
  assert.equal(run('[plan([1]).gains[0].amount,plan([1]).rows].join()'),'13,3');
  assert.equal(run('[plan([1,id]).gains[0].amount,plan([1,id]).rows,plan([1,id]).team].join()'),'26,2,true');
  assert.equal(run('[plan([1,id,third]).gains[0].amount,plan([1,id,third]).rows,plan([1,id,third]).team].join()'),'35,1,false');
  assert.ok(run('plan([1,id]).risk<plan([1]).risk'));
  // Each kind of gathering: two people together never do worse for their time than two alone.
  const worse=run(`Object.keys(JOB_TYPES).filter(type=>!JOB_TYPES[type].tier&&(JOB_TYPES[type].need||1)<2&&JOB_TYPES[type].seats>1).filter(type=>{
    const spot=put(type,[{kind:'wood',amount:10}]),one=postPlan(spot,[workerById(third)]),two=postPlan(spot,[workerById(third),workerById(third)]);
    return two.gains[0].amount/two.rows<=2*one.gains[0].amount/one.rows;}).join()`);
  assert.equal(worse,'');
});

test('a rare place waits for three workers and pays much more',()=>{
  const {run}=fixture();
  run(board+`const a=add(),b=add();put('berries',[{kind:'food',amount:9}],{rare:true});camp().food=0;placeWorker(1,'berries');placeWorker(a,'berries');steps(1)`);
  assert.equal(run(`postByKey('berries').left`),0);
  assert.equal(run(`placeWorker(b,'berries')`),true);
  assert.match(run('Math.random=()=>.99;steps(2)'),/back with \d+ food/);
});

test('each Great Hall opens more of the land, also in an older village',()=>{
  const {run}=fixture();
  run(board+`add();add();camp().lands=REGIONS.slice(0,2).flatMap(region=>region.lands);camp()`);
  assert.equal(run('camp().lands.length'),36);
  assert.equal(run('[1,2,3,4,5].map(hall=>{camp().built.hall=hall;return spotCount(camp());}).join()'),'8,20,28,36,36');
  run('camp()');
  assert.equal(run('REGIONS.every(region=>camp().spots.some(spot=>regionAt(spot.slot)===region))'),true);
  assert.equal(run('BOARD_PLACES'),36);
});

test('wild places come and go, but two basic goods are always within reach',()=>{
  const {run}=fixture();
  const seen=JSON.parse(run(board+`(()=>{
    let seed=5;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    delete profile.camp;camp().helper=true;
    const without={wood:0,stone:0,food:0};let fewest=3,open=0;
    for(let i=0;i<400;i++){
      campStep();
      const ready=Object.keys(BASICS).filter(kind=>camp().spots.some(spot=>BASICS[kind].includes(spot.type)&&!spot.rare));
      fewest=Math.min(fewest,ready.length);open+=camp().spots.length;
      for(const kind in without)without[kind]+=!ready.includes(kind);
    }
    return JSON.stringify({without,fewest,open:open/400});})()`));
  assert.equal(seen.fewest,2);
  for(const kind in seen.without)assert.ok(seen.without[kind]>10,kind+' is sometimes missing');
  assert.ok(seen.open>4.5&&seen.open<7.5,'some places are empty: '+seen.open);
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

test('fights are now and then, mostly with regular enemies',()=>{
  const {run}=fixture();
  const seen=JSON.parse(run(board+`(()=>{let seed=3;Math.random=()=>(seed=(seed*48271)%2147483647)/2147483647;
    camp().built.hall=5;const tiers=[0,0,0,0,0],known=new Set();let most=0;
    for(let i=0;i<1500;i++){campStep();most=Math.max(most,camp().spots.filter(spot=>JOB_TYPES[spot.type].tier).length);
      for(const spot of camp().spots)if(!known.has(spot.key)){known.add(spot.key);tiers[JOB_TYPES[spot.type].tier||0]++;}}
    return JSON.stringify({tiers,most});})()`));
  const fights=seen.tiers.slice(1).reduce((a,b)=>a+b),share=tier=>seen.tiers[tier]/fights;
  assert.ok(Math.abs(share(1)-.55)<.06&&Math.abs(share(2)-.3)<.06&&share(3)<share(2)&&share(4)<share(3),seen.tiers.join());
  assert.ok(fights/(fights+seen.tiers[0])<.12);
  assert.ok(seen.most<=3);
  assert.equal(run(`Object.values(WILD_FOES).every(lands=>['forest','hills','water','plains','ruins'].every(land=>lands[land].every(foeById)))`),true);
});

test('fishing needs a fisher, and some work needs a skill from everyone',()=>{
  const {run}=fixture();
  run(board+`const f=add({fishing:1});workerById(1).energy=9;workerById(f).energy=9`);
  assert.equal(run(`placeProblem(workerById(1),put('lake',[]))===''`),true,'a helper may join a fisher');
  run('camp().workers.pop()');
  assert.equal(run(`placeProblem(workerById(1),put('lake',[]))`),'Needs fishing');
  run(`JOB_TYPES.lake.everyone='fishing';add({fishing:1})`);
  assert.equal(run(`placeProblem(workerById(1),put('lake',[]))`),'Everyone needs fishing');
});

test('an older village keeps its workers on the road and loses its always open places',()=>{
  const {run}=fixture();
  run(board+`const near=REGIONS[0].lands;camp().built.hall=3;profile.camp.lands=near.slice();delete profile.camp.known;
    profile.camp.spots=near.map((land,slot)=>({key:'old'+slot,type:['forest','hunt','quarry','iron','lake','meadow','caravan_job','ruins'][slot],slot,pay:[{kind:'wood',amount:4}],stay:5,crew:slot?[]:[1],left:slot?0:2,...(slot%5?{}:{steady:true,stay:undefined})}));camp()`);
  assert.equal(run('postOf(1).key'),'old0');
  assert.equal(run('camp().spots.some(spot=>spot.steady||!(spot.stay>0))'),false);
  assert.ok(run('camp().spots.length')>20);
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

test('an old world needs more rows for each step of village time',()=>{
  const {run}=fixture();
  run(board+`const rows=count=>{while(count--){currentNodeId=(currentNodeId??-1)+1;campArrive();}};
    const visit=(best,number)=>{gcMeta.bestWorld=best;world=number;currentNodeId=null;campRow=-1;};
    const send=()=>{put('forest',[{kind:'wood',amount:4}]);workerById(1).energy=5;placeWorker(1,'forest');camp().wood=0;};`);
  run('visit(0,1);send();rows(3)');
  assert.equal(run('camp().wood'),5,'the first world is not slower');
  run('visit(2,3);send();rows(3)');
  assert.equal(run('camp().wood'),5,'the newest world is not slower');
  run('visit(2,1);send()');
  assert.equal(run('mapRows(3)'),9);
  run('rows(8)');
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
  assert.equal(run(`[postByKey('forest').left,camp().passed].join()`),'2,0');
});

test('buildings make a little of their good without a worker, and the land pays more',()=>{
  const {run}=fixture();
  run(board+`Object.assign(camp(),{food:0,wood:0,stone:0,hides:0});workerById(1).skills={};put('forest',[]);runShardPay=1;store().shards=0`);
  run(`Object.assign(camp().built,{farm:1,sawmill:2,stoneyard:3,pasture:1,crystal_spring:2});steps(3)`);
  assert.equal(run('[camp().food,camp().wood,camp().stone,camp().hides,store().shards].join()'),'3,6,9,3,6');
  // Every level makes at least as much as the one before, and a trip into the wild beats work at home.
  assert.equal(run(`Object.entries(GROWS).every(([id,{amounts}])=>amounts.length===BUILDINGS[id].levels.length+1&&amounts.every((amount,i)=>!i||amount>amounts[i-1]))`),true);
  const rate=run(`const worker=workerById(1),at=(post,amount)=>amount/postPlan(post,[worker]).rows;
    const home=postPlan({key:'farm',order:'farm',crew:[]},[worker]);const meadow=JOB_TYPES.meadow;
    ({home:home.gains[0].amount/home.rows,wild:(meadow.pay[0][1]+meadow.pay[0][2])/2/meadow.rows})`);
  assert.ok(rate.wild>1.5*rate.home);
});

test('a bigger group finishes a building sooner, and some steps need a bigger hall',()=>{
  const {run}=fixture();
  run(board+`const b=add({building:2});Object.assign(camp(),{wood:900,stone:900,ore:90,hides:90,food:90});camp().built.farm=2`);
  assert.equal(run(`buildProblem('farm')`),'Needs Great Hall II');
  assert.equal(run(`startBuilding('farm',1)`),false);
  assert.equal(run(`buildPrice('farm').hall`),undefined);
  run(`camp().built.hall=3`);
  const rows=ids=>run(`postPlan({key:'hall',order:'build',level:4,crew:[]},[${ids}].map(workerById)).rows`);
  assert.ok(rows('1')>rows('b')&&rows('b')>rows('1,b'));
});

test('buildings go where the player wants and can trade places',()=>{
  const {run}=fixture();
  run(board+`add();Object.assign(camp(),{wood:190,stone:190});for(const w of camp().workers)w.energy=9`);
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
  run(board+`Object.assign(camp(),{wood:190,stone:190});camp().built.yard=1;camp().built.farm=2;startBuilding('smithy',1);delete camp().plots;profile.camp=JSON.parse(JSON.stringify(profile.camp))`);
  assert.equal(run('Object.entries(camp().plots).map(pair=>pair.join(":")).sort().join()'),'farm:farm,hall:hall,smithy:smithy,yard:yard');
});
