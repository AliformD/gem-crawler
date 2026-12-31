// How Strength, Attunement and mana costs grow together.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

test('Strength makes attack cards stronger and dearer, but not the other cards',()=>{
  const run=game();
  const now=()=>run("[cardCost(newCard('fireball')),cardDamage(100,newCard('fireball')),cardCost(newCard('mend')),boosted(40,newCard('mend'))].join()");
  run('combo=metaAtk=0');
  assert.equal(now(),'10,100,13,40');
  run('metaAtk=10');
  assert.equal(now(),'17,230,13,40');      // 2.3 times the damage for 1.65 times the mana
});
test('Attunement gives more mana per blue gem, and less with every level',()=>{
  const run=game();
  assert.equal(run('[0,1,2,3,4,5,6,7,9,15].map(blueBonus).join()'),'0,2,3,4,5,6,6,7,8,11');
  assert.equal(run("mostMana('warlord',{mana:3})"),20+3*4);
});
test('a card that costs more than all your mana says so',()=>{
  const run=game();
  run("classKey='warlord';player.mp=player.maxMp=20;metaAtk=20");
  assert.match(run("cardBlocked(newCard('fireball'))"),/more mana than you can hold/);
  run("classKey='merchant';player.gold=99");
  assert.equal(run("cardBlocked(newCard('fireball'))"),'');
});
