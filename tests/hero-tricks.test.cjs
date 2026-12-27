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
  assert.equal(run('combo'),9);
});

test('gold pays for missing mana and buys cards, for the Merchant only',async()=>{
  const run=game('merchant');
  run("player.mp=3;player.gold=9;movesLeft=3;hand=[newCard('mend')];drawPile=[newCard('focus'),newCard('focus')]");
  assert.equal(run('cardBlocked(hand[0])'),'Needs 15 gold or more mana');
  run('player.gold=46');
  await run('playCard(hand[0])');
  assert.equal(run('player.mp+":"+player.gold'),'0:31');
  run('buyCard();buyCard();buyCard()');
  assert.equal(run('hand.length+":"+player.gold'),'2:5');   // 10, then 16 gold
  const other=game('templar');
  other("player.mp=3;player.gold=99;hand=[newCard('mend')];drawPile=[newCard('focus')];buyCard()");
  assert.equal(other('cardBlocked(hand[0])+hand.length'),'Not enough mana1');
});

test('Shield Bash adds the whole shield, and each rank hits harder and gains more from the combo',async()=>{
  const run=game('sentinel');
  const hit=async(rank,combo)=>{
    run(`enemy.hp=enemy.maxHp;pShield=30;player.mp=30;movesLeft=3;resolving=false;combo=${combo};hand=[newCard('shield_bash',${rank})]`);
    await run('playCard(hand[0])');
    return run('totals().damage');
  };
  assert.deepEqual([await hit(1,0),await hit(2,0),await hit(3,0),await hit(4,0)],[40,70,130,220]);
  assert.deepEqual([await hit(1,4),await hit(4,4)],[10*1.6+30,448]);
});

test('every hero card gets better with every rank, and says so',()=>{
  const run=game();
  const same=run(`Object.values(CARDS).filter(card=>card.hero).flatMap(({id})=>[2,3,4].filter(rank=>{
    const look=n=>{const card=newCard(id,n);return cardText(card)+cardCost(card)+'/'+cardTurns(card);};
    return look(rank)===look(rank-1);
  }).map(rank=>id+rank)).join()`);
  assert.equal(same,'');
});

test('a delay of 2 turns moves the attack by 2 and works once every two attacks',async()=>{
  const run=game('arcanist');
  run("enemy.timer=2;player.mp=60;movesLeft=3;hand=[newCard('time_slip',4),newCard('time_slip',4)];drawPile=[newCard('mend')]");
  await run('playCard(hand[0])');
  assert.equal(run('enemy.timer'),6);
  await run('playCard(hand[0])');
  assert.equal(run('enemy.timer+":"+hand.length'),'6:1');
});

test('Frost Ward also weakens the enemy from rank 3',()=>{
  const run=game('arcanist');
  for(const [rank,turns] of [[2,0],[3,2],[4,3]]){
    run(`enemy.weakenTurns=0;CARDS.frost_ward.play(42,newCard('frost_ward',${rank}))`);
    assert.equal(run('enemy.weakenTurns'),turns);
  }
});
