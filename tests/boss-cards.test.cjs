'use strict';
// Boss drops with the real rules, from the win to the card pool.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const FILES=['seed','daily','data','map','upgrades','state','cards','aim','earned-cards','boss-cards','matching','bag','worlds','worlds/world-1','worlds/world-2','worlds/world-3','worlds/world-4','worlds/world-5','worlds/world-6','worlds/world-7','worlds/world-8',
  'career','saves','rewards','run','enemies',
  'board-generation','board-input','cascade-show','bombs','match-resolution','gem-effects','enemy-turn','board-powers','ui-helpers'];

function game(raw=null){
  const noop=()=>{};
  const element=()=>({style:{},dataset:{},classList:{add:noop,remove:noop,toggle:noop},children:[],append:noop,prepend:noop,appendChild:noop,remove:noop});
  const context=vm.createContext({...require('./no-homes.cjs'),
    document:{getElementById:element,createElement:element,querySelectorAll:()=>[],body:element()},
    localStorage:{getItem:()=>raw,setItem:(key,value)=>{raw=value;}},setTimeout:noop,clearTimeout:noop,structuredClone,console,ART:{}
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of FILES)run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`
    var noop=()=>{},checkLevelUp=noop,ended=[];
    renderBoard=renderAll=updateUI=updateBPUI=updateComboBadge=setTurn=floatTxt=playSound=cardEffect=announceHero=noop;
    sleep=async()=>{};checkForDeadBoard=()=>false;finishRun=(...result)=>ended.push(result);
    classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
    world=1;var luck=0;Math.random=()=>luck;
    player={hp:60,maxHp:100,mp:30,maxMp:30,xp:0,xpNext:9999,level:1,gold:20};
    enemy={name:'Rat',hp:900,maxHp:900,eShield:0,atk:10,turns:9,timer:9,turnsAlive:0,weakenTurns:0};
    board=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));
    randGem=()=>'N';
    var lost=()=>900-enemy.hp;
    var use=(id,target)=>{const card=newCard(id);hand.push(card);return playCard(card,target);};
  `);
  return {run,stored:()=>raw};
}

test('every boss of every world has cards, and every boss card has a boss and can be offered',()=>{
  const {run}=game();
  assert.equal(run('Object.values(WORLDS).map((_,i)=>bossForWorld(i+1)).filter(boss=>!bossCards(boss.id).length).map(boss=>boss.id).join()'),'');
  assert.equal(run(`Object.values(CARDS).filter(card=>card.boss).filter(card=>!foeById(card.boss)?.isBoss||![1,2,3].includes(card.rarity)
    ||card.v.length!==MAX_RANK||[1,2,3,4].some(rank=>cardText(newCard(card.id,rank)).length<10)).map(card=>card.id).join()`),'');
});

test('a boss card joins the pool only after it dropped, for every hero, and is saved',()=>{
  const {run,stored}=game();
  assert.equal(run('deckPool().some(id=>CARDS[id].boss)'),false);
  run('winWorld()');
  const found=run('ended[0][3].id');
  assert.equal(run(`CARDS['${found}'].boss`),'dragon');
  assert.equal(run('deckPool().filter(id=>CARDS[id].boss).join()'),found);
  const later=game(stored());
  later.run("classKey='templar';gcMeta=loadMeta()");
  assert.equal(later.run('deckPool().filter(id=>CARDS[id].boss).join()'),found);
});

test('a boss drops each of its cards once, then nothing',()=>{
  const {run}=game();
  run('for(let i=0;i<9;i++)winWorld()');
  assert.equal(run("[...profile.bossCards].sort().join()"),run("bossCards('dragon').map(card=>card.id).sort().join()"));
  assert.equal(run('ended.filter(result=>result[3]).length'),run("bossCards('dragon').length"));
});

test('bad luck and daily runs drop nothing',()=>{
  const {run}=game();
  run('luck=BOSS_CARD_CHANCE;winWorld()');
  assert.equal(run('ended[0][3]'),null);
  run("luck=0;daily='2026-12-26';winWorld()");
  assert.equal(run('ended[1][3]'),null);
  run("profile.bossCards=['dragon_breath']");
  assert.equal(run('deckPool().some(id=>CARDS[id].boss)'),false,'the daily pool is the same for everyone');
});

test('the drop does not follow the run code',()=>{
  const {run}=game();
  run("runSeed='7KQ3XC';luck=.99");
  for(let i=0;i<30;i++)run(`openDice('prize ${i}');winWorld()`);
  assert.equal(run('profile.bossCards'),undefined);
  assert.equal(run('dice.place'),'prize 29','the dice of the run are back afterwards');
});

test('a boss keeps its cards when it moves to another world',()=>{
  const {run}=game();
  run('WORLDS[1]=WORLDS[4];winWorld()');
  assert.equal(run('CARDS[ended[0][3].id].boss'),'briar_wyrm');
});

test('Dragon Breath burns one row or column but leaves shard gems',async()=>{
  const {run}=game();
  run("var after;settleAfterPower=async()=>{after=board.map(row=>[...row]);};board[4][2]='D';board[4][3]='S'");
  await run("use('dragon_breath',{r:4,c:4,choice:'row'})");
  assert.equal(run("after[4].filter(gem=>gem!==null).join()"),'D');
  assert.equal(run('after.flat().filter(gem=>gem===null).length'),11);
  assert.equal(run('lost()'),100);
});

test('the other boss cards do what they say',async()=>{
  const {run}=game();
  run('settleAfterPower=async()=>{}');
  await run("use('golden_scales')");
  assert.equal(run('[pShield,player.gold].join()'),'40,20');
  await run("pShield=0;player.mp=20;use('crashing_tide')");
  assert.equal(run('[player.mp,lost()].join()'),'0,160');
  await run("pShield=0;player.mp=30;enemy.hp=900;use('coral_armor')");
  assert.equal(run('pShield'),run("Math.round(2*board.flat().filter(gem=>gem==='B').length)"));
  await run("pShield=0;player.mp=30;board[0][0]=board[5][5]=board[9][1]='S';use('stone_throne')");
  assert.equal(run("[pShield,board.flat().includes('S')].join()"),'24,false');
  assert.equal(run("player.mp=30;cardBlocked(newCard('stone_throne'))"),'No stones on the board');
  await run("player.mp=30;use('kings_wrath')");
  assert.equal(run('lost()'),115);
  await run("player.mp=30;enemy.hp=900;enemy.turnsAlive=6;use('kings_wrath')");
  assert.equal(run('lost()'),230);
  await run("player.mp=30;use('wyrm_fang')");
  assert.equal(run('poisonStacks'),0);
  await run("player.mp=30;lastClear={G:3};use('wyrm_fang')");
  assert.equal(run('poisonStacks'),10);
  await run("pShield=0;player.mp=30;board=board.map(row=>row.map(()=>'R'));use('bramble_cage')");
  assert.equal(run("[pShield,board.flat().filter(gem=>gem==='G').length].join()"),'30,6');
});
