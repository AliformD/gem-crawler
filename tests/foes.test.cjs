const {test}=require('node:test');
const assert=require('node:assert/strict');
const {combat}=require('./combat-fixture.cjs');

test('Green Slime heals when green gems are cleared',()=>{
  const {run}=combat("enemy.feedsOn='G';enemy.feedHeal=.01;enemy.hp=50;enemy.name='Slime'");
  run("match('G')");
  assert.equal(run('enemy.hp'),53);
  run("match('P')");
  assert.equal(run('enemy.hp'),53);
});
test('Skeleton Warrior only halves red groups of three',()=>{
  const {run}=combat("enemy.hardBones=true;classKey='templar'");
  run("match('R')");
  assert.equal(run('enemy.hp'),91);
  run("applyEffects({R:4},[{color:'R',cells:[1,2,3,4]}],{},true)");
  assert.equal(run('enemy.hp'),91-24);
});
test('Forest Troll heals each turn unless a big red group burned it',async()=>{
  const {run}=combat("enemy.regrow=.05;enemy.hp=50;enemy.timer=9;classKey='templar'");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),55);
  run("applyEffects({R:4},[{color:'R',cells:[1,2,3,4]}],{},true)");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),31);
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),36);
});
test('Cave Rat steals gold, Goblin grows bolder and Vampire drinks',async()=>{
  const {run}=combat("enemy.steals=6;enemy.bolder=.12;enemy.drinks=true;enemy.hp=50;player.gold=4;player.hp=100");
  await run('enemyTurn()');
  assert.equal(run('player.gold'),0);
  assert.equal(run('enemy.stolen'),4);
  assert.equal(run('enemy.atk'),12);
  assert.equal(run('enemy.hp'),60);
});
