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
  const {run}=combat("enemy.steals=6;enemy.bolder=.12;enemy.drinks=true;enemy.hp=50;enemy.turns=enemy.timer=2;player.gold=4;player.hp=100");
  await run('enemyTurn()');
  assert.equal(run('player.gold'),0);
  assert.equal(run('enemy.stolen'),4);
  assert.equal(run('enemy.atk'),12);
  assert.equal(run('enemy.hp'),55);
});

test('Blood Gems triple their share of the damage and take health, shield first',()=>{
  const {run}=combat("enemy.hp=900;player.hp=20;pShield=4;classKey='warlord'");
  run("applyEffects({R:4},[{color:'R',cells:[1,2,3,4],charged:2}],{},true,[],2)");
  assert.equal(run('enemy.hp'),900-48);      // 24 damage, half of it tripled
  assert.equal(run('pShield+":"+player.hp'),'0:18');
  run("applyEffects({R:5},[{color:'R',cells:[1,2,3,4,5],charged:5}],{},true,[],9)");
  assert.equal(run('player.hp'),1);          // they never finish the hero off
});
test('each hero has a gem of their own that adds something new',()=>{
  const {run}=combat("enemy.hp=900;player.mp=5;player.gold=0");
  const hit=hero=>run(`classKey='${hero}';enemy.hp=900;applyHeroGems(3,1);900-enemy.hp`);
  assert.equal(hit('sentinel'),30);
  assert.equal(run('pShield'),12);
  assert.equal(hit('arcanist'),33);          // 10 each, and 1 for every 5 mana held
  assert.equal(run('player.mp'),5);
  run('player.mp=40');
  assert.equal(hit('arcanist'),54);
  assert.equal(hit('merchant'),24);
  assert.equal(run('player.gold'),9);
  assert.equal(hit('wildcard'),24);
  assert.equal(run('combo'),1.5);
  assert.equal(hit('templar'),36);
});
