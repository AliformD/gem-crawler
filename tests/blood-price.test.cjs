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
  assert.equal(run('player.hp+":"+totals().damage'),'91:13');
  await run("clear('B')");
  assert.equal(run('player.hp'),91);         // it waits for red
  await run("clear('R')");
  assert.equal(run('player.hp'),91+9);       // 3 gems at 6 damage
  await run("clear('R')");
  assert.equal(run('player.hp'),91+9);       // only once
  assert.equal(run("[...drawPile,...discardPile].some(card=>card.id==='blood_price')"),true);
});

test('it never gives back more than its limit',async()=>{
  const run=await paid('metaAtk=94');
  await run("clear('R')");                   // 300 damage
  assert.equal(run('player.hp'),91+26);
});

test('a red match that is blocked completely does not use it up',async()=>{
  const run=await paid();
  run("enemy.mageShield=true;enemy.mageShieldOpen=false;enemy.mageShieldColor='B'");
  await run("clear('R')");
  assert.equal(run('player.hp'),91);
  assert.equal(run('!!lasting.blood_price'),true);
});

test('its place beside the hero says what it waits for',async()=>{
  const run=await paid();
  const state=run("heroStates().find(({id})=>id==='blood_price')");
  assert.equal(state.left,'next red match');
  assert.equal(state.tip,'Heals half its damage, up to 26.');
});
