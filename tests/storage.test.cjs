'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

// The real rules without the screens. `saved` is what the browser remembers.
function game(saved={}){
  const noop=()=>{};
  const element=()=>({style:{},dataset:{},classList:{contains:()=>false,add:noop,remove:noop},addEventListener:noop,append:noop});
  const elements={};
  const context=vm.createContext({...require('./no-homes.cjs'),ART:{},
    document:{getElementById:id=>elements[id]??=element(),createElement:element},structuredClone,
    localStorage:{getItem:key=>saved[key]??null,setItem:(key,value)=>{saved[key]=value;}},
    shuffle:items=>items.slice(),pickOne:items=>items[0],addLog:noop,logLines:[],playSound:noop,toast:noop,announceHero:noop,
    art:()=>'',itemArt:()=>'',lastingNote:()=>''
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state','map','cards','aim','boss-cards','made-cards','gem-effects','matching','bag','worlds','worlds/world-1','worlds/world-2','worlds/world-3','worlds/world-4','worlds/world-5','worlds/world-6','worlds/world-7','worlds/world-8','camp-data','camp','gems','storage','workshop','career','saves','run','enemies'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run('renderMap=()=>{};showRelics=()=>{}');
  return run;
}
const FULL=`profile.store={shards:30,gold:150,items:['tonic','ink','tonic'],cards:[],gear:['R','coat','plate']};profile.made.cards={masterwork:2};`;
const inRun='[player.gold,bag.join(" "),deck.filter(card=>!CARDS[card.id].starter).map(card=>card.id+card.rank).join(" "),metaAtk,plateShield(),gcMeta.shards].join()';

test('village rewards wait in the storage and leave the hero and the run alone',()=>{
  const run=game();
  run(`startGame('warlord',1)`);
  const before=run(inRun);
  run(`const ink=payOut({kind:'ink',amount:1});payOut({kind:'loot',amount:1});payOut({kind:'gold',amount:20});payOut({kind:'shards',amount:9},0,null,.5);payOut({kind:'card',amount:1})`);
  assert.equal(run(inRun),before);
  assert.equal(run('[store().shards,store().gold,store().items.length,madeCards().plans.length,ink].join()'),'4.5,20,2,1,Arcane Ink');
  assert.equal(run('runStats.shards'),4,'only whole shards count');
  run(`payOut({kind:'shards',amount:1},0,null,.5)`);
  assert.equal(run('[store().shards,runStats.shards].join()'),'5,5','halves add up');
});

test('a run gets what was packed and the storage keeps the rest',()=>{
  const run=game();
  run(FULL+`startGame('warlord',1,'7KQ3XC','',{shards:30,gold:100,items:['tonic'],cards:[{id:'masterwork',rank:2}],gear:['R','coat','plate']})`);
  assert.equal(run(inRun),'100,tonic,masterwork2,1,8,30');
  assert.equal(run('player.hp===player.maxHp&&player.maxHp===CLASSES.warlord.hp+10'),true);
  assert.equal(run('JSON.stringify(store())'),JSON.stringify({shards:0,gold:50,items:['ink','tonic'],cards:[],gear:[]}));
  assert.equal(run('gcMeta.shards-runStartShards'),0,'brought shards were not earned in this run');
});

test('a new run without a pack brings only the simple cards, and so does a daily run',()=>{
  const run=game();
  run(FULL+`startGame('warlord',1)`);
  assert.equal(run(inRun),'0,,,0,0,0');
  run(`{const {hero,world,seed,day}=dailyPlan('2026-12-26');startGame(hero,world,seed,day,structuredClone(store()));}`);
  assert.equal(run('[player.gold,bag.length,deck.filter(card=>!CARDS[card.id].starter).length,Object.keys(campBoost).length].join()'),'0,0,0,0');
  assert.equal(run('store().items.length'),3);
});

test('a run can bring only so much, and never what is not there',()=>{
  const run=game();
  run(`profile.store={...freshStore(),gold:500,items:Array(14).fill('herb'),cards:[]};profile.made.cards={masterwork:1,gem_heart:1,fireball:2};
    const left=packable(),pack=freshStore();
    for(const {kind,key,amount} of thingsIn(left))for(let i=0;i<amount;i++)moveThing(left,pack,kind,key,packRoom(pack,kind))`);
  assert.equal(run('[pack.gold,pack.items.length,pack.cards.length].join()'),'500,6,4');
  assert.equal(run('[left.gold,left.items.length,left.cards.length].join()'),'0,8,2');
  assert.equal(run(`moveThing(left,pack,'items','herb',packRoom(pack,'items'))`),false);
  assert.equal(run(`moveThing(pack,left,'items','herb')&&pack.items.length`),5);
  run(`startGame('warlord',1,'7KQ3XC','',{...freshStore(),gold:900,items:['goblet','herb'],gear:['R']})`);
  assert.equal(run('[player.gold,bag.join(),metaAtk,store().gold,store().items.length].join()'),'500,herb,0,0,13');
});

test('a saved run keeps what it brought, and nothing is handed out twice',()=>{
  const saved={};
  const run=game(saved);
  run(FULL+`startGame('warlord',1,'7KQ3XC','',structuredClone(store()))`);
  const state=run(inRun);
  const later=game(saved);
  later('resumeRun()');
  assert.equal(later(inRun),state);
  assert.equal(later('[store().gold,store().items.length,store().shards].join()'),'0,0,0');
});

test('a save from before the storage opens, with its run and village as they were',()=>{
  const saved={};
  const run=game(saved);
  run(`startGame('warlord',1);bag=['tonic'];campBoost={R:2};player.gold=33;saveRun()`);
  const old=JSON.parse(saved.gc_classes_v1);
  delete old.store;
  saved.gc_classes_v1=JSON.stringify(old);
  const later=game(saved);
  later('resumeRun()');
  assert.equal(later('[player.gold,bag.join(),metaAtk,thingsIn(store()).length].join()'),'33,tonic,2,0');
});

test('between runs shards can go to any open hero, but not during a run',()=>{
  const saved={};
  const run=game(saved);
  run(`unlockHero('sentinel');profile.store={...freshStore(),shards:12.5}`);
  assert.equal(run(`sendShards('templar')`),0,'a locked hero gets nothing');
  assert.equal(run(`startGame('warlord',1);sendShards('warlord')`),0);
  assert.equal(run(`forgetRun();sendShards('sentinel')`),12);
  assert.equal(run(`sendShards('sentinel')`),0,'only once');
  assert.equal(game(saved)(`[loadMeta('sentinel').shards,store().shards].join()`),'12,0.5');
});

test('sold goods turn into gold in the storage',()=>{
  const run=game();
  run('camp().built.market=1;camp().wood=10');
  assert.equal(run(`sellStock('wood',10)`),10);
  assert.equal(run('[store().gold,camp().wood].join()'),'10,0');
  // A better Market pays more, but never what gathering is worth.
  assert.ok(run(`camp().built.market=2;saleValue('wood',10)`)>10&&run('Object.keys(GOODS).every(key=>saleValue(key,100)<GOOD_WORTH[key]*100)'));
});

test('things that are the same are shown together',()=>{
  const run=game();
  run(FULL);
  assert.equal(run(`thingsIn(packable()).map(({key,amount})=>key+':'+amount).join()`),'shards:30,gold:150,tonic:2,ink:1,R:1,coat:1,plate:1,masterwork 2:1,fireball 1:1,mend 1:1,iron_wall 1:1,focus 1:1');
});
