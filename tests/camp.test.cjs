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
  const context=vm.createContext({
    document:{getElementById:id=>elements[id]??=element(),createElement:element},structuredClone,
    localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),toasts:[],
    addLog:noop,logLines:[],playSound:noop,toast:(icon,title,text)=>context.toasts.push(text),announceHero:noop,art:()=>'',itemArt:()=>'',lastingNote:()=>''
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['data','state','map','cards','gem-effects','bag','camp','career','saves','run'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
       player={hp:50,maxHp:100,mp:5,maxMp:30,gold:0,level:1};Math.random=()=>.5;
       mapData={nodes:Array.from({length:8},(_,i)=>({id:i,layer:i,type:'basic'}))};profile.run={shardsSince:0};`);
  return {run,context};
}

test('a new camp has one worker, a hall and three jobs',()=>{
  const {run}=fixture();
  assert.equal(run('[camp().workers.length,Object.keys(camp().built).join(),camp().jobs.length].join()'),'1,hall,3');
});

test('a job pays when its rows have passed, and a reload never moves time twice',()=>{
  const {run,context}=fixture();
  run(`camp().jobs[0]={type:'forest',kind:'wood',amount:4};sendWorker(0,0)`);
  assert.equal(run('camp().jobs.length'),3,'a new job takes its place');
  assert.equal(run('sendWorker(0,0)'),false,'a busy worker stays on the job');
  run('currentNodeId=0;campArrive();campArrive()');
  assert.equal(run('camp().wood'),0);
  run('currentNodeId=1;campArrive()');
  assert.equal(run('camp().wood'),6,'a woodcutter brings back half again as much');
  assert.equal(run('camp().workers[0].job'),null);
  assert.match(context.toasts.join(),/Pip is back with 6 wood/);
});

test('a hurt worker brings back half, rests, and comes back',()=>{
  const {run}=fixture();
  run(`camp().jobs[0]={type:'quarry',kind:'stone',amount:6};sendWorker(0,0);Math.random=()=>0;campStep();Math.random=()=>0;campStep()`);
  assert.equal(run('camp().stone'),3);
  assert.equal(run('camp().workers[0].hurt'),4);
  assert.equal(run('sendWorker(0,0)'),false);
  run('Math.random=()=>.5;for(let i=0;i<4;i++)campStep()');
  assert.equal(run('sendWorker(0,0)'),true);
});

test('buildings cost wood and stone, and the camp outlives the run',()=>{
  const {run}=fixture();
  assert.equal(run(`build('prospector')`),false);
  run(`camp().wood=20;camp().stone=20;build('prospector');build('hall')`);
  assert.equal(run('[camp().wood,camp().stone,workerRoom(),camp().jobs.length].join()'),'2,8,4,4');
  run(`resetRun('warlord')`);
  assert.equal(run(`buildingLevel('prospector')`),1);
});

test('gems need the workshop, and a boost lasts for one run',()=>{
  const {run}=fixture();
  run('camp().gems.R=30;gcMeta.upg.atk=2');
  assert.equal(run(`boostColor('R')`),false);
  run(`camp().built.prospector=1;applyBoosts();boostColor('R');boostColor('R')`);
  assert.equal(run('[metaAtk,camp().gems.R].join()'),'4,6');
  assert.equal(run(`camp().gems.R=99;boostColor('R')`),false,'two boosts are the most');
  assert.equal(run(`cutShards('R')`),0,'shards need the second level');
  run(`runShardPay=1;camp().built.prospector=2`);
  assert.equal(run(`cutShards('R')`),6);
  assert.equal(run(`sellStock('R',10)`),30);
  run(`resetRun('warlord')`);
  assert.equal(run('metaAtk'),2);
});

test('handmade cards only come from the workshop',()=>{
  const {run}=fixture();
  assert.ok(run('Object.keys(RECIPES).filter(id=>RECIPES[id].card).every(id=>!DECK_POOL.includes(id)&&CARDS[id].craft)'));
  run(`camp().built.scriptorium=2;camp().gems.G=12;camp().gems.B=12;makeRecipe('gem_heart');makeRecipe('tonic')`);
  assert.equal(run('[deck[0].id,deck[0].rank,bag.join()].join()'),'gem_heart,2,tonic');
  assert.equal(run(`makeRecipe('gem_heart')`),false,'not enough gems');
});

test('a stranger pays wood when there is no room',()=>{
  const {run}=fixture();
  run(`payJob(camp().workers[0],{kind:'worker',amount:1})`);
  assert.equal(run('camp().workers.length'),2);
  run(`payJob(camp().workers[0],{kind:'worker',amount:1})`);
  assert.equal(run('[camp().workers.length,camp().wood].join()'),'2,8');
});
