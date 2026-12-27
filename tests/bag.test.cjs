'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function fixture(){
  const noop=()=>{};
  const element=()=>({style:{display:'none'},dataset:{},classList:{contains:()=>true},append:noop,appendChild:noop});
  const elements={};
  const context=vm.createContext({...require('./no-homes.cjs'),
    document:{getElementById:id=>elements[id]??=element(),createElement:element},
    localStorage:{getItem:()=>null,setItem:noop},shuffle:items=>items.slice(),
    addLog:noop,campBoost:{},campRow:-1,campNews:[],applyBoosts:noop,campArrive:noop,campNewRun:noop,plateShield:()=>0,camp:()=>({workers:[]}),buildingLevel:()=>0,workerRoom:()=>0,playSound:noop,toast:noop,announceHero:noop,art:()=>'',itemArt:()=>'',updateUI:noop,updateComboBadge:noop
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state','map','cards','gem-effects','bag','career','saves','rewards','stops','run'])
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
       player={hp:50,maxHp:100,mp:5,maxMp:30,gold:0,level:1};enemy={hp:100,maxHp:100,name:'Rat'};`);
  return run;
}

test('a herb heals 4 to 6, is used up and costs no move',()=>{
  const run=fixture();
  for(const [roll,health] of [[0,54],[.99,56]]){
    run(`Math.random=()=>${roll};player.hp=50;bag=['herb'];movesLeft=3;applyItem('herb')`);
    assert.equal(run('player.hp'),health);
    assert.equal(run('bag.length'),0);
    assert.equal(run('movesLeft'),3);
  }
});

test('spark dust adds .25 to the combo and grows with the hero',()=>{
  const run=fixture();
  for(const [level,gain] of [[1,.25],[6,.5],[12,.75]]){
    run(`player.level=${level};combo=2;bag=['spark_dust'];applyItem('spark_dust')`);
    assert.equal(run('combo'),2+gain);
  }
});

test('items stay in the bag when they cannot do anything',()=>{
  const run=fixture();
  run(`player.hp=100;bag=['herb','tooth','ink','spark_dust']`);
  assert.ok(run(`['herb','tooth','ink'].every(id=>!applyItem(id))`));
  run(`enemy=null`);
  assert.equal(run(`applyItem('spark_dust')`),false);
  assert.equal(run('bag.length'),4);
});

test('an item that does not fit is sold',()=>{
  const run=fixture();
  assert.match(run(`bag=Array(BAG_SIZE).fill('tooth');takeItem('idol')`),/sold for 20 gold/);
  assert.equal(run('[bag.length,player.gold].join()'),'10,20');
});

test('strong enemies always drop an item, and their own rare card now and then',()=>{
  const run=fixture();
  const strong=JSON.parse(run('JSON.stringify(Object.keys(RARE_CARDS))'));
  for(const id of strong){
    assert.ok(run(`ITEMS[rollLoot({id:'${id}'},true).item]&&CARDS[RARE_CARDS['${id}']].from`),id);
    assert.equal(run(`Math.random=()=>.01;rollLoot({id:'${id}'},true).card`),run(`RARE_CARDS['${id}']`));
    run('Math.random=()=>.5');
  }
  assert.equal(run(`rollLoot({id:'bat'},true).card`),null);
  assert.equal(run(`Math.random=()=>.9;rollLoot({id:'slime'},false).item`),null);
  assert.ok(run('deckPool().every(id=>!CARDS[id].from)'),'shops never sell these');
});

test('hero cards keep their rank for the next run, other cards do not',()=>{
  const run=fixture();
  run(`bag=Array(6).fill('ink');deck.push(newCard('mend'));bag.length=1;addInk(deck[0]);bag=Array(5).fill('ink');addInk(classCards[0]);addInk(classCards[0]);`);
  assert.equal(run('[deck[0].rank,classCards[0].rank,bag.length].join()'),'2,3,0');
  run('setupDeck()');
  assert.equal(run('[deck.length,classCards[0].rank,classCards[1].rank].join()'),'0,3,1');
});

test('ranks of a hero card take 1, 4 and 10 ink, paid over as many runs as it takes',()=>{
  const run=fixture();
  const pay=ink=>run(`bag=Array(${ink}).fill('ink');addInk(classCards[0])`);
  const state=()=>run('[classCards[0].rank,classCards[0].ink,bag.length].join()');
  assert.equal(pay(3),true);
  assert.equal(state(),'2,0,2');          // only what the rank needs
  assert.equal(pay(3),false);
  assert.equal(state(),'2,3,0');
  run('setupDeck()');                     // the next run
  assert.equal(state(),'2,3,0');
  assert.equal(pay(1),true);
  assert.equal(pay(10),true);
  assert.equal(state(),'4,0,0');
  run('setupDeck()');
  assert.equal(state(),'4,0,0');
});

test('a shop has five different offers with one on sale',()=>{
  const run=fixture();
  run('Math.random=(()=>{let n=1;return()=>(n=(n*48271)%2147483647)/2147483647})()');
  const kinds=new Set();
  for(let visit=0;visit<60;visit++){
    const stock=JSON.parse(run('JSON.stringify(shopStock())'));
    assert.equal(stock.length,5);
    assert.equal(stock.filter(item=>item.tag?.includes('On sale')).length,1);
    assert.ok(stock.every(item=>item.cost>0));
    for(const item of stock)kinds.add(item.card?'card':item.tone);
  }
  assert.ok(kinds.size>=5,'visits differ: '+[...kinds]);
});
