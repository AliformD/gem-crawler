const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

test('a stone the Sentinel breaks does more the lower it is, and nothing for others',()=>{
  const run=game('sentinel');
  run('combo=0;player.hp=100;player.maxHp=500;stonesBroken([[0,0]])');
  assert.equal(run('totals().damage+":"+player.hp'),'4:102');
  run('stonesBroken([[11,0]])');
  assert.equal(run('totals().damage+":"+player.hp'),'52:126');
  run('player.hp=490;pShield=0;stonesBroken([[11,0]])');
  assert.equal(run('player.hp+":"+pShield'),'500:14');   // the spare healing becomes shield
  const other=game('warlord');
  other('stonesBroken([[11,0]])');
  assert.equal(other('totals().damage'),0);
});

test('Smash Stone ends the fight when the stone was enough',()=>{
  const run=game('sentinel');
  run("board=Array.from({length:ROWS},()=>Array(COLS).fill('S'));enemy.hp=10;bpCharges.smash=9;resolving=false;activateBP('smash');clickGem(11,3)");
  assert.equal(run('enemy.hp+":"+transitioning'),'0:true');
});

test('wild gems in a group of 4 or more add combo for the Wildcard only',()=>{
  for(const [hero,big] of [['wildcard',2],['templar',1]]){
    const run=game(hero);
    run("lay('RRRW')");
    const worth=cells=>run(`comboWorth({cells:${JSON.stringify(cells)}})`);
    assert.equal(worth([[11,0],[11,1],[11,2],[11,3]]),big);
    assert.equal(worth([[11,1],[11,2],[11,3]]),.25);
  }
});

test('Golden Streak adds the yellow gems of the whole last move, up to its limit',async()=>{
  const run=game('merchant');
  run("player.mp=30;movesLeft=3;combo=1;hand=[newCard('golden_streak'),newCard('golden_streak')];drawPile=[newCard('mend')];lastClear={}");
  await run('playCard(hand[0])');
  assert.equal(run('combo+":"+hand.length'),'1:2');       // no yellow cleared yet
  run('noteCleared({R:3});noteCleared({Y:3});noteCleared({Y:1})');
  await run('playCard(hand[0])');
  assert.equal(run('combo'),5);
  run('noteCleared({Y:30})');
  await run('playCard(hand[0])');
  assert.equal(run('combo'),11);
});

test('gold pays for missing mana and buys cards, for the Merchant only',async()=>{
  const run=game('merchant');
  run("player.mp=3;player.gold=9;movesLeft=3;hand=[newCard('mend')];drawPile=[newCard('focus'),newCard('focus')]");
  assert.equal(run('cardBlocked(hand[0])'),'Needs 10 gold or more mana');
  run('player.gold=30');
  await run('playCard(hand[0])');
  assert.equal(run('player.mp+":"+player.gold'),'0:20');
  run('buyCard();buyCard();buyCard()');
  assert.equal(run('hand.length+":"+player.gold'),'2:5');   // 6, then 9 gold
  const other=game('templar');
  other("player.mp=3;player.gold=99;hand=[newCard('mend')];drawPile=[newCard('focus')];buyCard()");
  assert.equal(other('cardBlocked(hand[0])+hand.length'),'Not enough mana1');
});
