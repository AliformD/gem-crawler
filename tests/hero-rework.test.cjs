// The hero cards, passives and board powers as Angel asked for them on Dec 29, 2026.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

// Plays one card and returns the game.
async function played(hero,id,setup='',target){
  const run=game(hero);
  run(`player.hp=100;player.maxHp=300;player.mp=60;player.maxMp=100;combo=0;drawPile=[newCard('mend'),newCard('focus')];discardPile=[];hand=[newCard('${id}')];${setup}`);
  await run(`playCard(hand[0]${target?`,${JSON.stringify(target)}`:''})`);
  return run;
}
const cost=(run,id)=>run(`cardCost(newCard('${id}'))`);

test('every level gives 15 health',()=>{
  const run=game();
  run('player.maxHp=100;player.xpNext=1;player.xp=1;checkLevelUp();player.level=11;player.xp=player.xpNext;checkLevelUp()');
  assert.equal(run('player.maxHp'),130);
});

// ── Templar ──
test('Smite waits for blue, then hurts and heals the same, both with the combo',async()=>{
  const early=await played('templar','smite','lastClear={R:3}');
  assert.equal(early('hand.length'),1);
  const run=await played('templar','smite','lastClear={B:3}');
  assert.equal(run('totals().damage+":"+player.hp'),'25:125');
  const more=await played('templar','smite','lastClear={B:3};combo=4');
  assert.equal(more('totals().damage+":"+player.hp'),'40:140');
});
test('Holy Water costs 3, heals 12 and cures poison',async()=>{
  const run=await played('templar','holy_water','playerPoison=5');
  assert.equal(run('player.hp+":"+player.mp+":"+playerPoison'),'112:57:0');
});
test('Devote adds the share of mana that is full to all damage, for 2 turns',async()=>{
  const run=await played('templar','devote','player.mp=69;lastClear={B:3}');
  assert.equal(run('player.mp'),50);
  run('dealEnemyDmg(100)');
  assert.equal(run('totals().damage'),150);
  run('startPlayerTurn()');
  assert.equal(run('!!lasting.devote'),true);
  run('startPlayerTurn()');
  assert.equal(run('!!lasting.devote'),false);
});
test('Templar talents and Radiance',()=>{
  const run=game('templar');
  assert.equal(cost(run,'radiance'),35);
  run("player.hp=100;applyBlueGems({B:3},1);skillsTaken=new Set(['t_blueatkbonus','t_grace']);applyBlueGems({B:3},1)");
  assert.equal(run('totals().damage+":"+player.hp'),18+27+':105');
});

// ── Sentinel ──
test('Raise Shield and Frost Ward go over the maximum, and hits bring it back',async()=>{
  for(const [hero,id,amount] of [['sentinel','raise_shield',20],['arcanist','frost_ward',50]]){
    const run=await played(hero,id,'pShield=maxShield;lastClear={N:3}');
    assert.equal(run('pShield-maxShield'),amount);
    assert.equal(run('shieldLimit()===pShield'),true);
    run('talentShield(10)');
    assert.equal(run('pShield-maxShield'),amount);     // other shield does not add to it
    run('pShield=maxShield-5;talentShield(10)');
    assert.equal(run('pShield===maxShield&&shieldLimit()===maxShield'),true);
  }
});
test('Second Wind heals more when nearly dead, and what is spare becomes shield',async()=>{
  assert.equal((await played('sentinel','second_wind'))('player.hp'),130);
  assert.equal((await played('sentinel','second_wind','player.hp=45'))('player.hp'),45+Math.round(30*1.15));
  const full=await played('sentinel','second_wind','player.hp=290;pShield=0');
  assert.equal(full('player.hp+":"+pShield'),'300:20');
});
test('Living Stone turns 2 stones and up to 4 gems around each green, but no wild gems or bombs',async()=>{
  const run=game('sentinel');
  run(`settleAfterPower=async()=>{};board=Array.from({length:ROWS},()=>Array(COLS).fill('G'));
    [['R','W','K'],['B','S','Y'],['P','N','R']].forEach((row,r)=>row.forEach((gem,c)=>{board[r+4][c+4]=gem;}));
    player.mp=9;hand=[newCard('living_stone')]`);
  await run('playCard(hand[0])');
  const square=run('squareAround(5,5).map(([r,c])=>board[r][c]).join("")');
  assert.equal(square[4],'G');
  assert.equal(square[1]+square[2],'WK');
  assert.equal([...square].filter(gem=>gem==='G').length,5);
});

// ── Arcanist ──
test('Mana Weave gives a third of all mana after 4 blue or red gems',async()=>{
  for(const [clear,mana] of [["{B:3,R:3}",60],["{B:4}",88],["{R:4}",88]]){
    assert.equal((await played('arcanist','mana_weave',`lastClear=${clear}`))('player.mp'),mana);
  }
});
test('Arcane Bolt costs 20, draws a card and gains twice as much from the combo',async()=>{
  const run=await played('arcanist','arcane_bolt','combo=2');
  assert.equal(run('totals().damage+":"+hand.length+":"+player.mp'),'48:1:40');
});
test('full mana for 2 turns gives 2 turns in which every card plays 3 times for one price',async()=>{
  const run=game('arcanist');
  run('player.mp=player.maxMp=60;startPlayerTurn()');
  assert.equal(run('tripleTurns'),0);
  run('startPlayerTurn()');
  assert.equal(run('tripleTurns'),2);
  run("enemy.timer=2;hand=[newCard('mend'),newCard('time_slip')];drawPile=[];discardPile=[];player.hp=100");
  await run('playCard(hand[0])');
  assert.equal(run('player.hp+":"+player.mp'),'142:52');
  await run('playCard(hand[0])');
  assert.equal(run('enemy.timer+":"+player.mp'),'8:28');    // all three waits count
  run('player.mp=0;startPlayerTurn()');
  assert.equal(run('tripleTurns'),1);
  run('startPlayerTurn()');
  assert.equal(run('tripleTurns'),0);
});

// ── Wildcard ──
test('Wild Touch draws a card for every 3 combo, up to 5',async()=>{
  for(const [combo,cards] of [[2,0],[7,2],[30,5]]){
    const run=game('wildcard');
    run(`combo=${combo};player.mp=30;drawPile=Array.from({length:9},()=>newCard('mend'));hand=[newCard('wild_touch')]`);
    await run('playCard(hand[0])');
    assert.equal(run('hand.length'),cards);
  }
});
test('Shuffle Up turns the stones and bombs in its square wild and touches nothing else',async()=>{
  const run=game('wildcard');
  run(`settleAfterPower=async()=>{};board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYPN'[(r*2+c)%6]));
    board[5][5]='S';board[5][6]='K';board[0][0]='S';board[4][4]={special:'egg',counter:3};
    before=board.map(row=>row.slice());player.mp=9;hand=[newCard('shuffle_up')]`.replace('before=','globalThis.before='));
  await run('playCard(hand[0],{r:5,c:5,choice:0})');
  const square='blockCells(5,5,4)';
  assert.equal(run(`${square}.length`),16);
  assert.equal(run(`${square}.filter(([r,c])=>board[r][c]==='W').length`),2);
  assert.equal(run(`${square}.some(([r,c])=>board[r][c]==='S'||board[r][c]==='K')`),false);
  assert.equal(run('board[4][4].special'),'egg');
  assert.equal(run(`board.every((row,r)=>row.every((gem,c)=>gem===before[r][c]||${square}.some(([y,x])=>y===r&&x===c)))`),true);
});
test('Double Down needs a wild gem in the last clear',async()=>{
  assert.equal((await played('wildcard','double_down','combo=3;lastClear={R:4}'))('combo'),3);
  assert.equal((await played('wildcard','double_down','combo=3;lastClear={R:4,W:1}'))('combo+":"+hand.length'),'5:1');
});
test('Lucky Shot gains three times as much from the combo, and the reach starts at combo 3',()=>{
  const run=game('wildcard');
  run('combo=10');
  assert.equal(run("cardDamage(24,newCard('lucky_shot'))"),Math.round(24*5.5));
  assert.deepEqual([2,3].map(combo=>run(`combo=${combo};getSwapRange()`)),[1,2]);
});

// ── Merchant ──
test('Bribe costs 8 gold and rests for 2 turns',async()=>{
  const run=await played('merchant','bribe',"player.gold=30;enemy.timer=2;hand.push(newCard('bribe'))");
  assert.equal(run('player.gold+":"+player.mp+":"+enemy.timer'),'22:44:4');
  assert.notEqual(run('cardBlocked(hand[0])'),'');
  run('startPlayerTurn()');
  assert.notEqual(run('cardBlocked(hand[0])'),'');
  run('startPlayerTurn()');
  assert.equal(run('cardBlocked(hand[0])'),'');
});
test('Appraise turns one gem yellow for each combo point, up to 20',()=>{
  const run=game('merchant');
  assert.deepEqual([0,4.5,50].map(combo=>run(`combo=${combo};appraised(1)`)),[0,4,20]);
});
test('Greedy Business pays while it is held, and heals when it is played',async()=>{
  const run=game('merchant');
  run("combo=0;player.hp=100;player.maxHp=300;player.mp=player.gold=0;player.maxMp=50;hand=[newCard('greedy_business')];startPlayerTurn()");
  assert.equal(run('[player.gold,player.hp,player.mp,player.xp].join()'),'4,103,2,1');
  run('player.gold=15;combo=4');
  await run('playCard(hand[0])');
  assert.equal(run('[player.gold,player.hp,player.mp].join()'),`0,${103+Math.round(35*1.6)},0`);
});
test('Nepotism adds combo for the gold that is left whenever gold is spent',async()=>{
  const run=await played('merchant','nepotism','player.gold=59');
  assert.equal(run('combo'),0);
  run('buyCard()');                       // 9 gold
  assert.equal(run('player.gold+":"+combo'),'50:5');
  run('startPlayerTurn();startPlayerTurn();startPlayerTurn()');
  assert.equal(run('!!lasting.nepotism'),false);
});
test('Color Purge shows its color first, and only the Merchant can pay for another one',async()=>{
  for(const hero of ['merchant','warlord']){
    const run=game(hero);
    run("bpUnlocked.add('delete');lay('RRBRR','YGYGY');player.gold=60;hand=[];activateBP('delete')");
    assert.equal(run('purgeColors()[0].join()'),'R,4');
    assert.equal(run('board.flat().includes("R")'),true);
    await run('purgeBoard()');
    assert.equal(run('board.flat().includes("R")'),false);
    assert.equal(run('player.gold'),60);
    run("lay('RRBRR','YGYGY');startPlayerTurn();startPlayerTurn();startPlayerTurn();activateBP('delete')");
    assert.equal(run('baState.mode'),null);
    run("startPlayerTurn();activateBP('delete')");
    assert.equal(run('baState.mode'),hero==='merchant'?'delete':null);
    await run('purgeBoard()');
    assert.equal(run('player.gold'),hero==='merchant'?10:60);
  }
});

// ── Warlord ──
test('Heavy Strikes hits and makes every red match stronger for 2 turns',async()=>{
  const run=await played('warlord','heavy_strike');
  assert.equal(run('totals().damage'),12);
  await run("clear('R')");
  assert.equal(run('totals().damage'),12+18+35);
  run('startPlayerTurn();startPlayerTurn();enemy.hp=enemy.maxHp');
  await run("clear('R')");
  assert.equal(run('totals().damage'),18);
});
test('costs and conditions are data, and words for screen readers',()=>{
  const run=game();
  assert.equal(run("cardExtras(newCard('savage_swing')).map(({words})=>words).join(' ')"),'Costs 12 health.');
  assert.equal(run("cardExtras(newCard('mana_weave')).map(({words})=>words).join(' ')"),'Play it after clearing 4 blue or red gems.');
  assert.equal(run("cardExtras(newCard('double_down')).map(({words})=>words).join(' ')"),'Play it after clearing a wild gem.');
  assert.equal(run("cardExtras(newCard('bribe')).map(({words})=>words).join(' ')"),'Costs 8 gold.');
  assert.equal(cost(run,'war_cry')+run("cardText(newCard('war_cry'))"),'12Turn 5 random gems red.');
});

// ── Board powers ──
test('Detonate sets off a random bomb for 15 charges, and waits when there is none',async()=>{
  const run=game();
  run("bpUnlocked.add('detonate');bpCharges.detonate=15;lay('RGB','GBR');activateBP('detonate')");
  assert.equal(run('bpCharges.detonate'),15);
  run("lay('RGB','GKR')");
  await run("activateBP('detonate')");
  assert.equal(run('bpCharges.detonate+":"+board.flat().includes("K")+":"+resolving'),'0:false:false');
});
test('Gravity pulls a gem down 4 spaces, less above a stone, and costs no move',async()=>{
  const run=game();
  run("bpUnlocked.add('gravity');bpCharges.gravity=15;settleAfterPower=async()=>{};lay('R','B','G','Y','P','N')");
  run("activateBP('gravity');clickGem(ROWS-1,0)");
  assert.equal(run('bpCharges.gravity'),15);                // the last row can't fall
  await run('handleBPTarget(ROWS-6,0)');
  assert.equal(run('board.slice(-6).map(row=>row[0]).join("")'),'BGYPRN');
  assert.equal(run('bpCharges.gravity+":"+movesLeft'),'0:3');
  run("lay('R','B','S','Y')");
  assert.equal(run('pullPath(ROWS-4,0).length'),2);
});

test('a run saved with the old hero cards gets the new ones, and their ink is kept',()=>{
  const run=game('merchant');
  assert.equal(run("['golden_streak','mend','side_deal','blood_price','blessing','mend'].map(cardNow).join()"),
    'nepotism,mend,greedy_business,savage_swing,devote,mend');
  run("gcMeta.ranks={golden_streak:2,side_deal:3};gcMeta.ink={golden_streak:3};setupDeck()");
  assert.equal(run("classCards.find(({id})=>id==='nepotism').rank+':'+classCards.find(({id})=>id==='nepotism').ink"),'2:3');
  assert.equal(run("classCards.find(({id})=>id==='greedy_business').rank"),3);
});
