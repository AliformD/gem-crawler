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
    localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),
    addLog:noop,logLines:[],playSound:noop,toast:noop,announceHero:noop,art:()=>'',itemArt:()=>'',lastingNote:()=>''
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state','map','cards','gem-effects','matching','bag','worlds','worlds/world-1','camp-data','camp','gems','storage','workshop','career','saves','run'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
       player={hp:50,maxHp:100,mp:5,maxMp:30,gold:0,level:1};Math.random=()=>.99;runShardPay=1;
       camp().helper=true;camp().built.prospector=3;camp().food=99;store().gold=99;
       const gems=(...list)=>list.map(key=>camp().gems[key]).join();
       const add=(jewels,name='Mora')=>Object.assign(hire(camp(),{name,skills:jewels?{jewels}:{}}),{energy:9}).id;
       const steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};
       const put=type=>{const spot={key:type,type,slot:0,pay:spotPay(type),stay:9,crew:[],left:0};camp().spots=[spot];return spot;};`);
  return {run};
}

test('five gems make one of the next size, up to one rainbow gem from every giant',()=>{
  const {run}=fixture();
  run('camp().gems.R=12');
  assert.equal(run(`canCombine('R2')`),2);
  assert.equal(run(`combineGems('R2',3)`),false,'never more than there are gems for');
  assert.equal(run(`combineGems('R2',2)&&gems('R','R2')`),'2,2');
  run('camp().gems.R2=5');
  assert.equal(run(`combineGems('R3')&&gems('R2','R3')`),'0,1');
  assert.equal(run(`combineGems('rainbow')`),false,'the other colors are missing');
  run(`for(const color of 'GBYP')camp().gems[color+3]=1`);
  assert.equal(run(`combineGems('rainbow')&&gems('R3','G3','B3','Y3','P3','rainbow')`),'0,0,0,0,0,1');
  assert.equal(run(`combineGems('R')`),false,'a small gem is not made of anything');
});

test('the Jeweler learns each size with a new level',()=>{
  const {run}=fixture();
  run(`for(const key in GEMS)camp().gems[key]=9`);
  const can=()=>run(`['R2','R3','rainbow'].map(key=>canCombine(key)>0).join()`);
  for(const [level,expected] of [[0,'false,false,false'],[1,'true,false,false'],[2,'true,true,false'],[3,'true,true,true']]){
    run(`camp().built.prospector=${level}`);
    assert.equal(can(),expected);
  }
});

test('an older village keeps its small gems and learns the new ones',()=>{
  const {run}=fixture();
  run(`profile.camp.gems={R:4,G:0,B:7,Y:0,P:1};camp()`);
  assert.equal(run(`gems('R','B','P','R2','G3','rainbow')`),'4,7,1,0,0,0');
});

test('combined gems are worth more shards, whoever cuts them',()=>{
  const {run}=fixture();
  assert.ok(run('GIANT_SHARDS/GEM_WORTH[2]>BIG_SHARDS/(2*GEM_WORTH[1])'));
  run(`const id=add(0);camp().gems.B2=2;camp().gems.B3=1;startWork('prospector','cutB',id);steps(1)`);
  assert.equal(run('store().shards'),8);
  run(`workerById(id).energy=5;workerById(id).skills.jewels=3;startWork('prospector','grandB',id);steps(1)`);
  assert.equal(run('store().shards'),33);
  assert.equal(run(`gems('B2','B3')`),'0,0');
});

test('gems turn into elixirs, rare cards and the rainbow setting',()=>{
  const {run}=fixture();
  run(`const id=add(2);Object.assign(camp().gems,{G2:1,G3:1,rainbow:1});const make=order=>{workerById(id).energy=9;const ok=startWork('prospector',order,id);steps(3);return ok;};`);
  assert.equal(run(`make('elixirG')&&store().items.join()`),'emerald_elixir,emerald_elixir');
  assert.equal(run(`make('tradeG')&&madeList().filter(card=>!CARDS[card.id].starter).map(card=>CARDS[card.id].rarity).join()`),'3');
  assert.equal(run(`make('rainbow_card')&&madeList().some(card=>card.rank===3)`),true);
  run('for(const color of Object.keys(CAMP_COLORS))camp().gems[color+2]=4;store().gold=99');
  assert.equal(run(`make('rainbow_setting')`),true);
  assert.equal(run(`make('rainbow_setting')`),false,'one at a time');
  run('unpack(structuredClone(store()))');
  assert.equal(run('[metaAtk,boostHeal,metaMana,metaGold,metaXp].join()'),'1,1,1,1,1');
});

test('a crafter who saves half gets smaller gems back, but never from cut gems',()=>{
  const {run}=fixture();
  assert.equal(run('JSON.stringify(halfOf({R:8,ore:4}))'),'{"R":4,"ore":2}');
  assert.equal(run('JSON.stringify(halfOf({R2:1}))'),'{"R":2}');
  assert.equal(run('JSON.stringify(halfOf({R3:1}))'),'{"R2":2}');
  assert.equal(run('JSON.stringify(halfOf({rainbow:1}))'),'{"R3":1,"G3":1}');
  run(`const id=add(3);camp().gems.R3=1;Math.random=()=>0;startWork('prospector','grandR',id);steps(1)`);
  assert.equal(run(`gems('R2','R3')`),'0,0');
});

test('a giant vein takes four jewelers and pays in big and giant gems of one color',()=>{
  const {run}=fixture();
  run(`const vein=put('great_vein'),crew=['Mora','Bram','Tilly'].map(name=>add(1,name)),novice=add(0,'Osk')`);
  assert.equal(run('new Set(vein.pay.filter(gain=>gain.color).map(gain=>gain.color)).size'),1);
  assert.equal(run(`placeWorker(novice,'great_vein')`),false);
  assert.match(run(`placeProblem(workerById(novice),vein)`),/Everyone needs jewelcraft/);
  run(`for(const id of crew)placeWorker(id,'great_vein');steps(1)`);
  assert.equal(run('vein.left+vein.crew.length'),0,'three are not enough, so they come home');
  run(`for(const id of crew)placeWorker(id,'great_vein');workerById(novice).skills.jewels=1;workerById(novice).energy=9;placeWorker(novice,'great_vein')`);
  const color=run('vein.pay[0].color');
  assert.match(run('steps(6)'),/giant \w+ gems? and \d+ big \w+ gems?/);
  assert.ok(run(`gems('${color}3')`)>=3);
});

test('the rainbow cave needs five jewelers, one of them skilled, and pays a rainbow gem',()=>{
  const {run}=fixture();
  run(`const cave=put('rainbow_cave'),crew=['Mora','Bram','Tilly','Osk','Wren'].map(name=>add(1,name));camp().built.hall=5;for(const id of crew)placeWorker(id,'rainbow_cave')`);
  assert.equal(run('crewReady(cave)'),false);
  run(`workerById(crew[0]).skills.jewels=2;for(const id of crew)placeWorker(id,'rainbow_cave')`);
  assert.equal(run('crewReady(cave)'),true);
  assert.match(run('steps(7)'),/a rainbow gem and \d+ big/);
  assert.equal(run('camp().gems.rainbow'),1);
});
