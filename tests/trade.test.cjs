'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function fixture(hall=9,market=1){
  const noop=()=>{};
  const element=()=>({style:{},dataset:{},classList:{contains:()=>false},addEventListener:noop,append:noop});
  const context=vm.createContext({...require('./no-homes.cjs'),ART:{},structuredClone,
    document:{getElementById:element,createElement:element},localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),toasts:[],
    addLog:noop,logLines:[],playSound:noop,toast:noop,announceHero:noop,art:()=>'',itemArt:()=>'',lastingNote:()=>''});
  const run=code=>vm.runInContext(code,context);
  const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const wanted=/^(seed|daily|data|upgrades|state|map|cards|gem-effects|matching|bag|worlds|worlds\/world-\d|camp|camp-data|gems|storage|workshop|trade|career|saves|run)$/;
  for(const [,file] of index.matchAll(/src="src\/([\w/-]+)\.js/g))if(wanted.test(file))
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  // A fixed row of numbers in place of luck.
  run(`let luck=7;Math.random=()=>(luck=luck*16807%2147483647)/2147483647;
    camp().built.hall=${hall};camp().built.market=${market};store().gold=1000;
    for(const key of TRADE_GOODS)addStock(key,200-inStock(key));
    const level=(town,key,value)=>{tradeState().towns[town].stock[key]=value;};
    const wealth=()=>store().gold+TRADE_GOODS.reduce((sum,key)=>sum+inStock(key)*WORTH[key],0);`);
  return run;
}

test('a neighbor opens with the Market and one more for every two levels of the Great Hall',()=>{
  assert.equal(fixture(1,0)('openNeighbors().length'),0);
  assert.equal([1,2,3,4,5,6,7,8,9,10].map(hall=>fixture(hall)('openNeighbors().length')).join(),'1,1,2,2,3,3,4,4,5,5');
});

test('a full barn is cheap and an empty one is dear',()=>{
  const run=fixture();
  run(`level('millbrook','wood',1.9);level('stonehollow','wood',.1)`);
  assert.ok(run(`buyRate('millbrook','wood')<1`),'a bargain');
  assert.ok(run(`sellRate('stonehollow','wood')>1`),'they pay more than usual');
  run(`level('millbrook','wood',1)`);
  assert.ok(run(`buyRate('millbrook','wood')>1.15&&sellRate('millbrook','wood')<.85`),'a normal day costs more than gathering');
});

test('every piece moves the price',()=>{
  const run=fixture();
  assert.ok(run(`loadPrice('millbrook','food',20,false)>2*loadPrice('millbrook','food',10,false)`));
  assert.ok(run(`loadPrice('millbrook','food',20,true)<2*loadPrice('millbrook','food',10,true)`));
});

test('goods can be swapped for goods, and gold fills the gap',()=>{
  const run=fixture();
  run(`level('stonehollow','wood',.6);level('stonehollow','stone',1.35);var before=wealth()`);
  const {gold}=run(`dealValue('stonehollow',{wood:-10,stone:10})`);
  assert.equal(run(`makeDeal('stonehollow',{wood:-10,stone:10})`),true);
  assert.equal(run('[inStock("wood"),inStock("stone"),store().gold].join()'),`190,210,${1000+gold}`);
  assert.ok(run(`stockLevel('stonehollow','wood')>.6&&stockLevel('stonehollow','stone')<1.35`));
});

test('nothing is traded that one side does not have',()=>{
  const run=fixture(1);
  const refused=(deal,why)=>{const before=run('JSON.stringify([camp(),store()])');
    assert.match(run(`dealProblem('millbrook',${deal})`),why);assert.equal(run(`makeDeal('millbrook',${deal})`),false);
    assert.equal(run('JSON.stringify([camp(),store()])'),before);};
  run('tradeState()');
  refused('{}',/Pick/);
  refused('{wood:1.5}',/Pick/);
  refused('{shards:1}',/Pick/);
  refused('{wood:canBuy("millbrook","wood")+1}',/no more wood/);
  run('camp().hides=3');
  refused('{hides:-4}',/Not enough hides/);
  refused('{food:-200}',/no room/);
  run('store().gold=2');
  refused('{wood:20}',/Not enough gold/);
  assert.match(run(`dealProblem('emberfall',{wood:1})`),/closed/);
});

test('buying and selling back always loses, in any size and in small steps',()=>{
  for(const market of [1,2]){
    const run=fixture(9,market);
    assert.equal(run(`(()=>{for(const id in NEIGHBORS)for(const key of TRADE_GOODS)for(const start of [0,.3,1,1.7,2])for(const size of [1,3,10]){
      level(id,key,start);
      const gold=store().gold,many=Math.min(size,canBuy(id,key));
      if(many){makeDeal(id,{[key]:many});for(let i=0;i<many;i++)makeDeal(id,{[key]:-1});
        if(store().gold>=gold||inStock(key)!==200)return [id,key,start,size].join();}
      store().gold=1000;
    }return 'ok';})()`),'ok');
  }
});

test('the quick sale never pays more than any neighbor asks',()=>{
  for(const market of [1,2]){
    const run=fixture(9,market);
    run('camp().built.prospector=1');
    assert.equal(run(`TRADE_GOODS.filter(key=>{level('millbrook',key,MOST_STOCK);return saleValue(key,100)/100>loadPrice('millbrook',key,1,false);}).join()`),'');
  }
});

test('time brings the stock back and prices stay within bounds',()=>{
  const run=fixture();
  run(`tradeState();level('millbrook','food',0);const seen=[];for(let i=0;i<3000;i++){tradeStep(camp());for(const id in NEIGHBORS)for(const key of TRADE_GOODS)seen.push(stockLevel(id,key));}`);
  assert.ok(run('seen.every(value=>value>=0&&value<=MOST_STOCK)'));
  const mean=run(`(()=>{let sum=0;for(let i=0;i<2000;i++){tradeStep(camp());sum+=stockLevel('millbrook','food');}return sum/2000;})()`);
  assert.ok(mean>1.1&&mean<1.6,String(mean));
});

test('a trader without workers earns less than one worker does',()=>{
  const run=fixture(9,2);
  const perStep=run(`(()=>{
    for(const key of TRADE_GOODS)addStock(key,-inStock(key));store().gold=100000;
    const towns=openNeighbors();
    for(let i=0;i<2000;i++){tradeStep(camp());for(const key of TRADE_GOODS)for(;;){
      const from=towns.filter(id=>canBuy(id,key)).sort((a,b)=>buyRate(a,key)-buyRate(b,key))[0];
      const to=towns.filter(id=>stockLevel(id,key)<1.98).sort((a,b)=>sellRate(b,key)-sellRate(a,key))[0];
      if(!from||!to||buyRate(from,key)>=sellRate(to,key))break;
      const paid=loadPrice(from,key,1,false),got=loadPrice(to,key,1,true),part=1/normalStock(key);
      store().gold+=got-paid;tradeState().towns[from].stock[key]-=part;tradeState().towns[to].stock[key]+=part;}}
    return (store().gold-100000)/2000;})()`);
  assert.ok(perStep<4,String(perStep));
});

test('an older village and a save file keep or gain the neighbors',()=>{
  const run=fixture();
  run('delete camp().trade;campStep()');
  assert.equal(run('Object.keys(camp().trade.towns).length'),5);
  run(`makeDeal('millbrook',{food:5});var saved=JSON.stringify(profile.camp);profile.camp=JSON.parse(saved)`);
  assert.equal(run('tradeState();JSON.stringify(profile.camp)===saved'),true);
});
