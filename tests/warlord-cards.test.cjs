const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

async function paid(setup=''){
  const run=game();
  run(`player.hp=100;player.maxHp=300;player.mp=20;hand=[newCard('blood_price')];${setup}`);
  await run('playCard(hand[0])');
  return run;
}

test('Blood Price hurts both sides, then the next red match heals half its damage',async()=>{
  const run=await paid();
  assert.equal(run('player.hp+":"+totals().damage'),'95:18');
  await run("clear('B')");
  assert.equal(run('player.hp'),95);         // it waits for red
  await run("clear('R')");
  assert.equal(run('player.hp'),95+9);       // 3 gems at 6 damage
  await run("clear('R')");
  assert.equal(run('player.hp'),95+9);       // only once
  assert.equal(run("[...drawPile,...discardPile].some(card=>card.id==='blood_price')"),true);
});

test('it never gives back more than its limit',async()=>{
  const run=await paid('metaAtk=94');
  await run("clear('R')");                   // 300 damage
  assert.equal(run('player.hp'),95+27);
});

test('a red match that is blocked completely does not use it up',async()=>{
  const run=await paid();
  run("enemy.mageShield=true;enemy.mageShieldOpen=false;enemy.mageShieldColor='B'");
  await run("clear('R')");
  assert.equal(run('player.hp'),95);
  assert.equal(run('!!lasting.blood_price'),true);
});

test('its place beside the hero says what it waits for',async()=>{
  const run=await paid();
  const state=run("heroStates().find(({id})=>id==='blood_price')");
  assert.equal(state.left,'next red match');
  assert.equal(state.tip,'Heals half its damage, up to 27.');
});

test('Battle Trance needs 4 red gems just cleared, draws a card and calls red for one turn',async()=>{
  const run=game();
  run("player.mp=20;hand=[newCard('battle_trance')];drawPile=[newCard('mend')];discardPile=[];movesLeft=3;lastClear={R:3}");
  assert.equal(run('cardPrimed(hand[0])'),false);
  await run('playCard(hand[0])');
  assert.equal(run('hand[0].id+":"+player.mp'),'battle_trance:20');
  run('lastClear={R:4}');
  assert.equal(run('cardPrimed(hand[0])'),true);
  await run('playCard(hand[0])');
  assert.equal(run('hand.map(card=>card.id).join()'),'mend');
  assert.equal(run('lasting.battle_trance.calls+lasting.battle_trance.value'),'R30');
  run('startPlayerTurn()');
  assert.equal(run('!!lasting.battle_trance'),false);
});

test('Battle Guard is for everyone, and the card in its place keeps the ink spent on it',()=>{
  const run=game('templar');
  assert.equal(run("deckPool().includes('battle_guard')&&!deckPool().includes('battle_trance')"),true);
  run("loadMeta('warlord').ranks={battle_guard:3};startGame('warlord',1)");
  assert.equal(run("classCards.map(card=>card.id+card.rank).join()"),'heavy_strike1,war_cry1,blood_price1,battle_trance3');
});
