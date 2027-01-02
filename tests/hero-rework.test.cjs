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
test('Smite waits for blue, then hurts and heals half as much, both with the combo',async()=>{
  const early=await played('templar','smite','lastClear={R:3}');
  assert.equal(early('hand.length'),1);
  const run=await played('templar','smite','lastClear={B:3}');
  assert.equal(run('totals().damage+":"+player.hp'),'54:127');
  const more=await played('templar','smite','lastClear={B:3};combo=4');
  assert.equal(more('totals().damage+":"+player.hp'),'86:143');
});
test('Holy Water heals and cures poison',async()=>{
  const run=await played('templar','holy_water','playerPoison=5');
  assert.equal(run('player.hp+":"+player.mp+":"+playerPoison'),'138:50:0');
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
  assert.equal(cost(run,'radiance'),19);
  run("player.hp=100;applyBlueGems({B:3},1);skillsTaken=new Set(['t_blueatkbonus','t_grace']);applyBlueGems({B:3},1)");
  assert.equal(run('totals().damage+":"+player.hp'),18+27+':105');
});

// ── Sentinel ──
test('Raise Shield and Frost Ward go over the maximum, and hits bring it back',async()=>{
  for(const [hero,id,amount] of [['sentinel','raise_shield',34],['arcanist','frost_ward',48]]){
    const run=await played(hero,id,'pShield=maxShield;lastClear={N:3,G:1}');
    assert.equal(run('pShield-maxShield'),amount);
    assert.equal(run('shieldLimit()===pShield'),true);
    run('talentShield(10)');
    assert.equal(run('pShield-maxShield'),amount);     // other shield does not add to it
    run('pShield=maxShield-5;talentShield(10)');
    assert.equal(run('pShield===maxShield&&shieldLimit()===maxShield'),true);
  }
});
test('Second Wind heals more when nearly dead, and what is spare becomes shield',async()=>{
  assert.equal((await played('sentinel','second_wind'))('player.hp'),136);
  assert.equal((await played('sentinel','second_wind','player.hp=45'))('player.hp'),45+Math.round(36*1.15));
  const full=await played('sentinel','second_wind','player.hp=290;pShield=0');
  assert.equal(full('player.hp+":"+pShield'),'300:26');
});
test('Living Stone turns the lowest stone and up to 4 gems around each green, but no wild gems or bombs',async()=>{
  const run=game('sentinel');
  run(`settleAfterPower=async()=>{};board=Array.from({length:ROWS},()=>Array(COLS).fill('G'));
    [['R','W','K'],['B','S','Y'],['P','N','R']].forEach((row,r)=>row.forEach((gem,c)=>{board[r+4][c+4]=gem;}));
    board[0][0]=board[1][9]='S';
    player.mp=player.maxMp;lastClear={G:2};hand=[newCard('living_stone')]`);
  assert.equal(run('cardBlocked(hand[0])'),'Clear 3 green gems first');
  run('lastClear={G:3}');
  await run('playCard(hand[0])');
  assert.equal(run('board[0][0]+board[1][9]'),'SS');
  const square=run('squareAround(5,5).map(([r,c])=>board[r][c]).join("")');
  assert.equal(square[4],'G');
  assert.equal(square[1]+square[2],'WK');
  assert.equal([...square].filter(gem=>gem==='G').length,5);
});

test('Raise Shield waits for a green gem and Shield Bash for a shield',()=>{
  const run=game('sentinel');
  run("player.mp=60;pShield=0;lastClear={R:3};hand=[newCard('raise_shield'),newCard('shield_bash')]");
  assert.equal(run('cardBlocked(hand[0])+"/"+cardBlocked(hand[1])'),'Clear 1 green gem first/You have no shield');
  run('pShield=1;lastClear={G:1}');
  assert.equal(run('[cardBlocked(hand[0]),cardBlocked(hand[1])].some(Boolean)'),false);
});
test('a new Sentinel has enough maximum mana for every card of its own',()=>{
  const run=game('sentinel');
  assert.equal(run("Object.values(CARDS).filter(card=>card.hero==='sentinel').every(card=>[card.cost].flat()[0]<=CLASSES.sentinel.mp)"),true);
});

// ── Arcanist ──
test('Mana Weave gives a part of all mana after 4 blue or red gems',async()=>{
  for(const [clear,mana] of [["{B:3,R:3}",60],["{B:4}",81],["{R:4}",81]]){
    assert.equal((await played('arcanist','mana_weave',`lastClear=${clear}`))('player.mp'),mana);
  }
});
test('Arcane Bolt draws a card and gains twice as much from the combo',async()=>{
  const run=await played('arcanist','arcane_bolt','combo=2');
  assert.equal(run('totals().damage+":"+hand.length+":"+player.mp'),'160:1:43');
});
test('full mana for 2 turns gives 2 turns in which every card plays 3 times for one price',async()=>{
  const run=game('arcanist');
  run('player.mp=player.maxMp=60;startPlayerTurn()');
  assert.equal(run('tripleTurns'),0);
  run('startPlayerTurn()');
  assert.equal(run('tripleTurns'),2);
  run("enemy.timer=2;hand=[newCard('mend'),newCard('time_slip')];drawPile=[];discardPile=[];player.hp=100");
  await run('playCard(hand[0])');
  assert.equal(run('player.hp+":"+player.mp'),'220:47');
  await run('playCard(hand[0])');
  assert.equal(run('enemy.timer+":"+player.mp'),'8:32');    // all three waits count
  run('player.mp=0;startPlayerTurn()');
  assert.equal(run('tripleTurns'),1);
  run('startPlayerTurn()');
  assert.equal(run('tripleTurns'),0);
});

// ── Wildcard ──
test('Wild Touch draws a card for every 3 combo, up to 3',async()=>{
  for(const [combo,cards] of [[2,0],[7,2],[30,3]]){
    const run=game('wildcard');
    run(`settleAfterPower=async()=>{};combo=${combo};player.mp=30;drawPile=Array.from({length:9},()=>newCard('mend'));hand=[newCard('wild_touch')]`);
    await run('playCard(hand[0])');
    assert.equal(run('hand.length'),cards);
  }
});
test('Shuffle Up turns the stones and bombs in its square wild and touches nothing else',async()=>{
  const run=game('wildcard');
  run(`settleAfterPower=async()=>{};board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYPN'[(r*2+c)%6]));
    board[5][5]='S';board[5][6]='K';board[0][0]='S';board[4][4]={special:'egg',counter:3};
    before=board.map(row=>row.slice());player.mp=player.maxMp;hand=[newCard('shuffle_up')]`.replace('before=','globalThis.before='));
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
test('Bribe rests for 2 turns, gets dearer each time and shows when the attack comes',async()=>{
  const run=await played('merchant','bribe',"player.gold=60;enemy.timer=enemy.turns=2;movesLeft=3;hand.push(newCard('bribe'))");
  assert.equal(run('player.gold+":"+player.mp+":"+enemy.timer+":"+cardGold(hand[0])'),'50:48:4:20');
  assert.match(run('cardText(hand[0])'),/Now: attack in 6 moves, then in 9\.$/);
  const badge=()=>run("foeStates().find(({id})=>id==='waiting')?.badge");
  assert.equal(badge(),6);
  assert.notEqual(run('cardBlocked(hand[0])'),'');
  run('player.hp=999');
  await run('enemyTurn()');
  run('startPlayerTurn()');
  assert.equal(badge(),undefined);   // the extra turn is over
  assert.notEqual(run('cardBlocked(hand[0])'),'');
  run('startPlayerTurn()');
  assert.equal(run('cardBlocked(hand[0])'),'');
  run("enemy.timer=2;enemy.waiting=0;skillsTaken.add('m_golddelay2')");
  await run('playCard(hand[0])');
  assert.equal(run('player.gold+":"+bribePrice()'),'35:20');   // Bribery: 10, 15, 20
  assert.equal(badge(),6);           // it never counts bribes that are over
  run('startFightCards()');
  assert.equal(run('bribePrice()'),10);
});
test('big yellow groups no longer make the enemy wait',async()=>{
  const run=game('merchant');
  run('enemy.timer=2');
  await run("lay('..Y.','YY.Y');doSwap(ROWS-2,2,ROWS-1,2)");
  assert.equal(run('enemy.timer'),2);
});
test('Corner the Market is paid once, stays in the hand, grows to its limit and turns stones first',async()=>{
  const run=game('merchant');
  run("player.mp=20;player.gold=30;board=Array.from({length:ROWS},()=>Array(COLS).fill('P'));settleAfterPower=async()=>{};hand=[newCard('corner_market')]");
  await run("playCard(hand[0],{choice:'G'})");
  assert.equal(run('[player.gold,player.mp,hand.length,discardPile.length,cardCost(hand[0]),cardGold(hand[0]),marketGems(hand[0])].join()'),'15,10,1,0,0,0,4');
  run('var nextDay=()=>hand.forEach(card=>CARDS[card.id].inHand?.(card));nextDay()');
  assert.equal(run('cardText(hand[0])'),'Turn 8 random gems green. Next turn: 12. Stones change first.');
  run('nextDay();nextDay();nextDay();nextDay()');
  assert.equal(run('cardText(hand[0])'),'Turn 16 random gems green. Full. Stones change first.');
  run("board[0][0]=board[5][5]=board[11][11]='S'");
  await run('playCard(hand[0])');
  assert.equal(run("board.flat().filter(gem=>gem==='G').length+':'+board.flat().filter(gem=>gem==='S').length+':'+hand.length+':'+discardPile.length"),'16:0:0:1');
  assert.equal(run('discardPile[0].market'),undefined);
});
test('gold grows the market one step, once a turn',async()=>{
  const run=game('merchant');
  run("player.mp=20;player.gold=100;growMarket();hand=[newCard('corner_market')]");
  assert.equal(run('player.gold'),100);
  await run("playCard(hand[0],{choice:'N'})");
  run('growMarket();growMarket()');
  assert.equal(run('marketGems(hand[0])+":"+player.gold'),'8:70');
  run('startPlayerTurn();growMarket();growMarket()');
  assert.equal(run('marketGems(hand[0])+":"+player.gold'),'16:25');   // 12 by itself, then 45 gold
  run('startPlayerTurn();growMarket()');
  assert.equal(run('growBlocked()+player.gold'),'It is full25');
});
test('Buyout spends gold and combo for one hit, as much of it as the gold can pay',async()=>{
  const buy=async(combo,gold,mana)=>{
    const run=game('merchant');
    run(`player.mp=${mana};player.gold=${gold};combo=${combo};hand=[newCard('buyout')]`);
    const shown=run("+cardText(hand[0]).match(/Now: (\\d+)/)[1]");
    await run('playCard(hand[0])');
    assert.equal(run('enemy.maxHp-enemy.hp'),shown);
    return run('[combo,player.gold,player.mp,enemy.maxHp-enemy.hp].join()');
  };
  assert.equal(await buy(5,100,10),'0,25,5,375');
  assert.equal(await buy(5,50,10),'2,5,5,225');      // gold for 3 points only
  assert.equal(await buy(5,57,0),'2,2,0,225');       // 10 gold for the missing mana comes first
  assert.equal(await buy(0,100,10),'0,100,10,0');    // no combo, no Buyout
});
test('Greedy Business pays while it is held, and heals when it is played',async()=>{
  const run=game('merchant');
  run("combo=0;player.hp=100;player.maxHp=300;player.mp=player.gold=0;player.maxMp=50;hand=[newCard('greedy_business')];startPlayerTurn()");
  assert.equal(run('[player.gold,player.hp,player.mp,player.xp].join()'),'4,103,2,1');
  run('player.gold=15;player.mp=9;combo=4');
  await run('playCard(hand[0])');
  assert.equal(run('[player.gold,player.hp,player.mp].join()'),`0,${103+Math.round(35*1.6)},3`);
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
  assert.equal(run('totals().damage'),45);
  await run("clear('R')");
  assert.equal(run('totals().damage'),45+18+20);
  run('startPlayerTurn();startPlayerTurn();enemy.hp=enemy.maxHp');
  await run("clear('R')");
  assert.equal(run('totals().damage'),18);
});
test('costs and conditions are data, and words for screen readers',()=>{
  const run=game();
  assert.equal(run("cardRules(newCard('savage_swing'))"),'Costs 12 health.');
  assert.equal(run("cardRules(newCard('mana_weave'))"),'Play after clearing 4 blue or red gems.');
  assert.equal(run("cardRules(newCard('double_down'))"),'Play after clearing a wild gem.');
  assert.equal(run("cardRules(newCard('bribe'))"),'Costs 10 gold.');
  assert.equal(cost(run,'war_cry')+run("cardText(newCard('war_cry'))"),'10Turn 7 random gems red.');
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
test('Gravity slams a gem onto the one 4 below, which leaves the board, and costs no move',async()=>{
  const run=game();
  run("bpUnlocked.add('gravity');bpCharges.gravity=15;settleAfterPower=async()=>{};lay('R','B','G','Y','P','N')");
  run("activateBP('gravity');clickGem(ROWS-1,0)");
  assert.equal(run('bpCharges.gravity'),15);                // the last row can't fall
  await run('handleBPTarget(ROWS-6,0)');
  assert.equal(run('board.slice(-6).map(row=>row[0]||"-").join("")'),'-BGYRN');
  assert.equal(run('bpCharges.gravity+":"+movesLeft'),'0:3');
  run("lay('R','B','S','Y')");
  assert.equal(run('pullPath(ROWS-4,0).length'),2);
});
test('after Gravity the gems above drop by one and one new gem comes in',async()=>{
  const run=game();
  run("for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)board[r][c]='RBGYP'[(c+2*r)%5];bpUnlocked.add('gravity');bpCharges.gravity=15;randGem=()=>'S'");
  const before=run('board.map(row=>row[3]).join("")');
  run("activateBP('gravity')");
  await run('handleBPTarget(5,3)');
  assert.equal(run('board.map(row=>row[3]).join("")'),'S'+before.slice(0,5)+before.slice(6,9)+before[5]+before.slice(10));
});
test('a board power only takes its price, so saved charge pays for another use',async()=>{
  const run=game();
  run("bpUnlocked.add('detonate');bpCharges.detonate=40;settleAfterPower=async()=>{};lay('GKR')");
  await run("activateBP('detonate')");
  assert.equal(run('bpCharges.detonate+":"+powerUses("detonate")'),'25:1');
  run("lay('GKR')");
  await run("activateBP('detonate')");
  assert.equal(run('bpCharges.detonate+":"+powerUses("detonate")'),'10:0');
  run("lay('GKR')");
  await run("activateBP('detonate')");
  assert.equal(run('bpCharges.detonate+":"+board.flat().includes("K")'),'10:true');
});
test('two Bloodrages give two Frenzies in a row, and one behind a charged Frenzy is not lost',()=>{
  const run=game('warlord');
  run("enemy.hp=enemy.maxHp=99999;frenzyCount=0;frenzyReady=false;bpCharges.rage=2*BP_DATA.rage.threshold;activateBP('rage');activateBP('rage')");
  assert.equal(run('bpCharges.rage+":"+heroStates()[0].left'),'0:Next 2 red matches: ×3');
  const hit=()=>run("(()=>{const old=enemy.hp;applyRedGems({R:3},1);return old-enemy.hp;})()");
  const [first,second,third]=[hit(),hit(),hit()];
  assert.equal(first,second);
  assert.equal(first,3*third);
  run("bpCharges.rage=BP_DATA.rage.threshold;activateBP('rage')");
  assert.deepEqual([hit(),hit(),hit()],[first,first,third]);   // the 4th red match has its own
});

test('a run saved with the old hero cards gets the new ones, and their ink is kept',()=>{
  const run=game('merchant');
  assert.equal(run("['golden_streak','mend','side_deal','blood_price','blessing','mend'].map(cardNow).join()"),
    'buyout,mend,greedy_business,savage_swing,devote,mend');
  run("gcMeta.ranks={golden_streak:2,side_deal:3};gcMeta.ink={golden_streak:3};setupDeck()");
  assert.equal(run("classCards.find(({id})=>id==='buyout').rank+':'+classCards.find(({id})=>id==='buyout').ink"),'2:3');
  assert.equal(run("classCards.find(({id})=>id==='greedy_business').rank"),3);
});
