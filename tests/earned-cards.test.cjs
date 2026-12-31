'use strict';
// Plays the achievement cards with the real rules, on boards made for each one.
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

test('every earned card names a real achievement, and no achievement gives two',()=>{
  const run=fixture();
  const goals=run('allAchievements().map(item=>item.id).join()').split(',');
  const earns=run('Object.values(EARNED_CARDS).map(card=>card.earn).join()').split(',');
  assert.equal(new Set(earns).size,earns.length);
  for(const id of earns)assert.ok(goals.includes(id),id);
  assert.ok(run(`Object.values(CARDS).filter(card=>card.earn).every(card=>card.v.length===MAX_RANK&&CARD_PRICE[card.rarity]
    &&[1,2,3,4].every(rank=>cardText(newCard(card.id,rank)).length>10&&cardCost(newCard(card.id,rank))>=0))`));
});

test('an achievement card never turns up until it was made',()=>{
  const run=fixture();
  assert.equal(run('deckPool().some(id=>CARDS[id].earn)'),false);
  run('profile.career={stats:{},done:["wins1"]}');
  assert.equal(run('deckPool().some(id=>CARDS[id].earn)'),false,'the achievement only gives the blueprint');
  run('profile.made.cards.drawn_bow=1');
  assert.equal(run('deckPool().filter(id=>CARDS[id].earn).join()'),'drawn_bow');
  // A save from before the Card Workshop keeps what it had.
  run('delete profile.made;profile.career.done=allAchievements().map(item=>item.id)');
  assert.equal(run('deckPool().filter(id=>CARDS[id].earn).length'),run('Object.keys(EARNED_CARDS).length'));
});

test('Bomb Runner waits a turn, then swaps one bomb only when the gem matches',async()=>{
  const run=fixture(`board[5].splice(4,4,'N','N','K','N');`);
  await run("playCard(deal1('bomb_walk'))");
  assert.equal(run('canMoveBomb()'),false);
  run('clickGem(5,6)');
  assert.equal(run('selected'),null,'not this turn');
  run('startPlayerTurn()');
  // Down: the gem below does not complete anything, so the bomb stays.
  await run('clickGem(5,6);selected=null;doSwap(5,6,6,6)');
  assert.equal(run('board[5][6]'),'K');
  assert.equal(run('movesLeft'),3);
  assert.equal(run('canMoveBomb()'),true);
  // Right: the white gem joins the other two.
  await run('doSwap(5,6,5,7)');
  assert.equal(run('movesLeft'),2);
  assert.equal(run('canMoveBomb()'),false);
  assert.equal(run('[...drawPile,...discardPile].map(card=>card.id).join()'),'bomb_walk');
  assert.ok(run("board.flat().includes('K')"));
});

test('a bomb only moves one step, even for a hero with a longer reach',async()=>{
  const run=fixture(`classKey='wildcard';combo=3;board[5][5]='K';lasting.bomb_walk={value:1,turns:0,cards:[],ready:true};var swaps=[];doSwap=(...at)=>swaps.push(at.join());`);
  run('clickGem(5,5);clickGem(5,7)');
  assert.equal(run('swaps.length'),0);
  run('clickGem(5,5);clickGem(5,6)');
  assert.equal(run('swaps.join("|")'),'5,5,5,6');
});

test('an aimed card is free until a place is picked',async()=>{
  const run=fixture(`board[3][3]='K';`);
  run("var fuse=deal1('light_fuse');playCard(fuse)");
  assert.equal(run('baState.mode'),'aim');
  assert.equal(run('player.mp'),30);
  run('clickGem(0,0)');
  assert.equal(run('baState.mode'),'aim','that is not a bomb');
  run('playCard(fuse)');
  assert.equal(run('baState.mode'),null);
  assert.equal(run('hand.length'),1);
  run('playCard(fuse)');
  await run('aimAt(3,3)');
  assert.equal(run('player.mp'),18);
  assert.equal(run('lost()'),60);
  assert.equal(run("board.flat().includes('K')"),false);
  assert.equal(run("cardBlocked(newCard('light_fuse'))"),'No bombs on the board');
});

test('Turntable turns the whole square, stones and bombs too',async()=>{
  for(const [quarters,expected] of [[1,'YSG,PRB,KGR'],[2,'RBG,GRS,KPY'],[3,'RGK,BRP,GSY']]){
    const run=fixture(`var after;settleAfterPower=async()=>{after=board.slice(0,3).map(row=>row.slice(0,3).join('')).join();};
      board[0].splice(0,3,'Y','P','K');board[1].splice(0,3,'S','R','G');board[2].splice(0,3,'G','B','R');`);
    run("playCard(deal1('turntable'))");
    run('aimAt(0,0)');
    await run(`playAimed({r:0,c:0,choice:${quarters}})`);
    const square=[['Y','P','K'],['S','R','G'],['G','B','R']];
    const turn=rows=>rows[0].map((_,c)=>rows.map(row=>row[c]).reverse());
    let want=square;
    for(let i=0;i<quarters;i++)want=turn(want);
    assert.equal(run('after'),want.map(row=>row.join('')).join(),String(quarters));
  }
});

test('Stir and Dust Devil keep the same gems, leave stones alone and find a match when there is one',async()=>{
  for(const [id,target] of [['stir',"{r:4,c:4,choice:'row'}"],['stir',"{r:4,c:4,choice:'column'}"],['dust_devil','{r:4,c:4}']]){
    const run=fixture(`var after,found;settleAfterPower=async()=>{after=board.map(row=>[...row]);found=findMatches().length;};
      board[4][5]='S';var before=board.map(row=>[...row]);`);
    await run(`playCard(deal1('${id}'),${target})`);
    assert.equal(run('after[4][5]'),'S');
    assert.equal(run('after.flat().sort().join()'),run('before.flat().sort().join()'));
    if(id==='stir')assert.ok(run('found')>0,'three of a color were there to line up');
  }
});

test('Magnet slides one color together and stops at stones',async()=>{
  const run=fixture(`var after;settleAfterPower=async()=>{after=board[4].join('');};
    board[4]=[...'RSRYGRBPYRGB'];`);
  await run("playCard(deal1('magnet_pull'),{r:4,c:5,choice:'row'})");
  assert.equal(run('after'),'RSYGRRRBPYGB');
});

test('Lodestone puts the nearest gems of one color in a line',async()=>{
  const run=fixture(`var group;settleAfterPower=async()=>{group=findMatchGroups().find(({color})=>color===picked);};var picked=board[5][5];`);
  await run("playCard(deal1('lodestone'),{r:5,c:5})");
  assert.ok(run('group.cells.length')>=4);
});

test('Brittle Stone breaks stones beside a clear, but no others',async()=>{
  const run=fixture(`board[11].splice(0,5,'N','N','R','N','S');board[10][2]='N';board[11][8]='S';`);
  await run("playCard(deal1('brittle'))");
  await run('doSwap(10,2,11,2)');
  assert.equal(run('lost()'),32);
  assert.equal(run('board[11][8]'),'S');
});

test('a color that was just cleared makes its card better, until the next move',async()=>{
  const run=fixture();
  assert.equal(run("cardPrimed(newCard('follow_up'))"),false);
  await run("playCard(deal1('follow_up'))");
  assert.equal(run('lost()'),50);
  run('noteCleared({R:3})');
  assert.equal(run("cardPrimed(newCard('follow_up'))"),true);
  await run("playCard(deal1('follow_up'))");
  assert.equal(run('lost()'),150);
  run("noteCleared({G:3});enemy.hp=900;board[11].splice(0,4,'N','N','R','S');board[10][2]='N'");
  await run('doSwap(10,2,11,2)');
  assert.equal(run("justCleared('R')||justCleared('G')"),false);
  assert.equal(run("justCleared('N')"),true);
  await run("player.mp=30;playCard(deal1('snap_freeze'))");
  assert.equal(run('enemy.delayed'),1);
});

test('held cards grow each turn, stop at four, and start over once played',async()=>{
  const run=fixture("var bow=deal1('drawn_bow'),siege=deal1('siege_shot');");
  assert.equal(run('cardCost(siege)'),29);
  run('startPlayerTurn();startPlayerTurn()');
  assert.equal(run('cardCost(siege)'),21);
  assert.match(run('cardText(bow)'),/Deal 111 damage/);
  run('for(let i=0;i<5;i++)startPlayerTurn()');
  assert.equal(run('cardCost(siege)'),13);
  assert.equal(run('cardPrimed(bow)'),true);
  await run('playCard(bow)');
  assert.equal(run('lost()'),55+4*28);
  assert.equal(run('[...discardPile,...drawPile].find(({id})=>id==="drawn_bow").held'),undefined);
});

test('growing cards count gems for the whole run, and the save keeps the count',()=>{
  const run=fixture("deck=[newCard('hungry_blade'),newCard('sleeping_book')];mapData={nodes:[]};");
  assert.match(run("cardText(deck[0])"),/Deal 53 damage.*150.*\(0\/40\)/);
  assert.equal(run('cardBlocked(deck[1])'),'Still asleep');
  run('noteCleared({R:39,P:40})');
  assert.equal(run('cardBlocked(deck[1])'),'');
  run('saveRun()');
  assert.equal(run('profile.run.cardGrowth.hungry_blade'),39);
  run('noteCleared({R:3})');
  assert.equal(run('cardText(deck[0])'),'Deal 150 damage.');
  run("deck=[];cardGrowth={};noteCleared({R:50})");
  assert.equal(run('Object.keys(cardGrowth).length'),0,'only cards you own grow');
});

test('Encore repeats one instant card for free and skips aimed cards',async()=>{
  const run=fixture("board[3][3]='K';");
  await run("playCard(deal1('encore'))");
  await run("playCard(deal1('light_fuse'),{r:3,c:3})");
  assert.ok(run('!!lasting.encore'));
  run('enemy.hp=900;player.mp=30');
  await run("playCard(deal1('fireball'))");
  assert.equal(run('lost()'),160);
  assert.equal(run('player.mp'),20);
  assert.equal(run('!!lasting.encore'),false);
  // The second half of a repeated card can't take health that is not there.
  await run("player.mp=30;playCard(deal1('encore'))");
  await run("player.hp=20;player.mp=0;playCard(deal1('blood_ink'))");
  assert.equal(run('player.hp'),5);
});

test('cards that trade one thing for another take exactly what they say',async()=>{
  const run=fixture('pShield=50;');
  await run("playCard(deal1('shield_throw'))");
  assert.equal(run('[pShield,lost()].join()'),'10,160');
  await run("enemy.hp=900;playCard(deal1('golden_cannon'))");
  assert.equal(run('player.gold'),5);
  assert.equal(run('lost()'),150);
  await run("player.mp=20;player.hp=50;playCard(deal1('soul_bread'))");
  assert.equal(run('[player.mp,player.hp].join()'),'0,100');
  await run("player.mp=10;playCard(deal1('sleepless'))");
  assert.equal(run('[player.hp,player.xp].join()'),'85,12');
  await run("player.mp=30;enemy.hp=900;poisonStacks=10;playCard(deal1('fester'))");
  assert.equal(run('[poisonStacks,lost()].join()'),'20,40','doubled, and it hurts right away');
  await run("playCard(deal1('care_package'))");
  assert.equal(run('bag.length'),1);
});

test('Puppet Strings turns two attacks around, poison and all',async()=>{
  const run=fixture("enemy.timer=1;enemy.poisonPlayer=true;enemy.poisonAmt=2;lasting.puppet_strings={value:100,turns:0,cards:[]};");
  await run('enemyTurn()');
  assert.equal(run('[player.hp,playerPoison,lost()].join()'),'60,0,5');
  assert.equal(run('!!lasting.puppet_strings'),true);
  await run('enemy.timer=1;enemyTurn()');
  assert.equal(run('player.hp+":"+!!lasting.puppet_strings'),'60:false');
  await run('enemy.timer=1;enemyTurn()');
  assert.ok(run('player.hp')<60);
});

test('season cards add their gem, and Marked Target adds damage',()=>{
  const run=fixture('var share=()=>{let hits=0;for(let i=0;i<20000;i++)if(plainGem()==="R")hits++;return hits/20000;};var before=share();');
  run("keepInPlay(newCard('red_moon'),15)");
  assert.ok(run('share()-before')>.08);
  run("lasting={};keepInPlay(newCard('marked'),20);dealEnemyDmg(10)");
  assert.equal(run('lost()'),12);
});

test('a card that draws takes back the used cards when the deck is empty',async()=>{
  for(const [used,hand] of [['mend','mend'],['mend,focus','focus,mend']]){
    const run=fixture(`lastClear={G:3};hand=[];drawPile=[];discardPile='${used}'.split(',').map(id=>newCard(id));`);
    await run("playCard(deal1('green_gift'))");
    assert.equal(run('hand.map(({id})=>id).sort().join()'),hand);
  }
});
test('two cards that draw each other rest after a few plays, until the next turn',async()=>{
  const run=fixture("player.mp=player.maxMp=99;lastClear={B:3};hand=[];drawPile=[newCard('blue_insight')];deal1('blue_insight');");
  let plays=0;
  while(run('hand.length')&&plays<20){await run('playCard(hand[0])');plays++;}
  assert.ok(plays<6,'they never go around forever');
  run('drawForTurn()');
  assert.equal(run('hand.length'),1);
});
test('Old Tricks brings back used cards but does not draw another Old Tricks',async()=>{
  const run=fixture("drawPile=[];discardPile=[newCard('mend'),newCard('old_tricks')];");
  await run("playCard(deal1('old_tricks'))");
  assert.equal(run("hand.map(card=>card.id).join()"),'mend');
  assert.equal(run("[...drawPile,...discardPile].every(card=>card.id==='old_tricks')&&drawPile.length+discardPile.length"),2);
});

test('a color card draws two cards, but only right after three gems of its color',async()=>{
  const cards={red_rally:'R',green_gift:'G',blue_insight:'B',golden_deal:'Y',violet_vision:'P',white_flurry:'N'};
  for(const [id,color] of Object.entries(cards)){
    const run=fixture(`drawPile=['a','b','c'].map(()=>newCard('mend'));hand=[];var card=deal1('${id}');`);
    run(`lastClear={${color}:2}`);
    await run('playCard(card)');
    assert.equal(run('hand.length+":"+player.mp'),'1:30',`${id} waits for its color and costs nothing`);
    run(`lastClear={${color}:3}`);
    await run('playCard(card)');
    assert.equal(run('hand.length+":"+discardPile.length'),'2:1',id);
    assert.ok(run('player.mp')<=30,id);
  }
});

test('Chain Reaction needs a combo and Big Haul needs a big move',async()=>{
  const run=fixture("drawPile=Array.from({length:9},()=>newCard('mend'));hand=[];var chain=deal1('chain_reaction'),haul=deal1('big_haul');combo=2;lastClear={R:6,B:5};");
  await run('playCard(chain)');
  await run('playCard(haul)');
  assert.equal(run('hand.length'),2,'neither is ready');
  run('combo=3');
  await run('playCard(chain)');
  assert.equal(run('hand.length'),3);
  run('lastClear={R:6,B:6}');
  await run('playCard(haul)');
  assert.equal(run('hand.length'),5);
});

test('every new draw card can turn up for any hero',()=>{
  const run=fixture();
  for(const hero of run('Object.keys(CLASSES).join()').split(',')){
    run(`classKey='${hero}';classData=CLASSES['${hero}']`);
    assert.ok(run('Object.keys(DRAW_CARDS).every(id=>deckPool().includes(id))'),hero);
  }
});
