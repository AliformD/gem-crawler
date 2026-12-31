'use strict';
// Cards that hit several times, and everything that works once for each hit.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const FILES=['seed','daily','data','map','upgrades','state','cards','aim','draw-cards','earned-cards','bag','career','saves','rewards','run','enemies','board-generation',
  'board-input','cascade-show','bombs','matching','match-resolution','gem-effects','enemy-turn','board-powers','ui-helpers'];

// No two neighbors match, and nothing can be matched by accident.
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

function fixture(setup=''){
  const noop=()=>{};
  const element=()=>({style:{},dataset:{},classList:{add:noop,remove:noop,toggle:noop,contains:()=>true},children:[],append:noop,prepend:noop,appendChild:noop,remove:noop});
  const context=vm.createContext({...require('./no-homes.cjs'),
    document:{getElementById:element,createElement:element,querySelectorAll:()=>[],body:element()},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,
    applyBoosts:noop,plateShield:()=>0,toasts:[],toast(icon,name,text){context.toasts.push(text);},QUIET
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of FILES)run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run(`
    var noop=()=>{},checkLevelUp=noop,campBoost={},campRow=-1;
    renderBoard=renderAll=renderHand=setHandHint=updateUI=updateBPUI=updateComboBadge=setTurn=watchForStuck=floatTxt=showShape=shakeGem=playSound=cardEffect=announceHero=updateShardUI=flashPlayerHit=noop;
    gameDelay=noop;sleep=async()=>{};art=itemArt=()=>'';checkAchievements=noop;checkForDeadBoard=()=>false;
    classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();setupDeck();
    player={hp:60,maxHp:100,mp:30,maxMp:30,xp:0,xpNext:9999,level:1,gold:20};
    enemy={name:'Rat',hp:900,maxHp:900,eShield:0,atk:10,turns:9,timer:9,turnsAlive:0,weakenTurns:0};
    board=QUIET.map(row=>[...row]);
    // New gems never make a line by themselves.
    var plainGem=randGem,step=0;randGem=()=>'NW'[0]&&['S','N'][step++%2];
    function deal1(id,rank=1){const card=newCard(id,rank);hand.push(card);return card;}
    var lost=()=>900-enemy.hp;
    ${setup}
  `);
  return run;
}

const play=(run,id,rank=1)=>run(`player.mp=player.maxMp=90;playCard(deal1('${id}',${rank}))`);

test('the second dagger already has the combo of the first',async()=>{
  const run=fixture('combo=0;');
  await play(run,'daggers');
  assert.equal(run('combo'),1);
  assert.equal(run('lost()'),36+run('Math.round(36*(1+.5*CARD_BOOST))'));
});

test('Knife Storm hits 2 to 5 times and stops when the enemy is beaten',async()=>{
  const seen=new Set(),many=fixture('');
  for(let i=0;i<60;i++){
    many('combo=0;enemy.hp=900;cardsPlayedThisTurn=0;playsThisTurn={};discardPile=[]');
    await play(many,'knife_storm');
    seen.add(many('combo*2'));
  }
  assert.deepEqual([...seen].sort(),[2,3,4,5]);
  const run=fixture('combo=0;enemy.hp=20;enemyDefeated=checkEnemyDead=()=>{};');
  await play(run,'knife_storm');
  assert.equal(run('combo'),.5);
});

test('talents and relics pay for every hit',async()=>{
  const run=fixture(`combo=0;pShield=0;maxShield=60;skillsTaken.add('w_drinker');for(const id of ['coin_knife','spiked_glove','old_dummy'])relics.push({id});`);
  await play(run,'daggers');
  assert.equal(run('[player.hp-60,player.gold-20,pShield,player.xp].join()'),run('[2*TALENT.drinker,2*HIT_PAY.gold,2*HIT_PAY.shield,2*HIT_PAY.xp].join()'));
  const templar=fixture(`skillsTaken.add('t_fervor');`);
  await play(templar,'daggers');
  assert.equal(templar('player.mp'),templar("90-cardCost(newCard('daggers'))+2*TALENT.fervor"));
});

test('Whetstone adds to every hit, and grows and costs more with Strength',async()=>{
  const run=fixture(`combo=0;`);
  await play(run,'whetstone');
  await play(run,'fireball');
  assert.equal(run('lost()'),100);
  assert.ok(run(`(()=>{const card=newCard('whetstone'),before=[sharper(20),cardCost(card)];metaAtk=10;return sharper(20)>before[0]&&cardCost(card)>before[1];})()`));
});

test('Battle Rhythm draws a card every 9 hits, or every 6 at rank 4',async()=>{
  for(const [rank,hits] of [[1,9],[4,6]]){
    const run=fixture(`enemy.hp=enemy.maxHp=99999;`);
    await play(run,'battle_rhythm',rank);
    run(`hand=[];drawPile=[newCard('mend'),newCard('focus'),newCard('mend')]`);
    run(`for(let i=1;i<${hits};i++)cardHit(1)`);
    assert.equal(run('hand.length'),0);
    run('cardHit(1)');
    assert.equal(run('hand.length'),1);
    assert.equal(run('CARDS.battle_rhythm.can()'),false);
  }
});

test('cards that count something hit once for each of it',async()=>{
  const run=fixture(`combo=0;relics.push({id:'coin_knife'});board[11][0]=board[11][1]='S';hand=[newCard('mend'),newCard('focus')];`);
  await play(run,'masterwork');
  assert.equal(run('player.gold'),23);
  assert.equal(run('lost()'),150);
});
