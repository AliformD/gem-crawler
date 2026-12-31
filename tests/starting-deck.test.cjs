// The first deck: two hero cards and four simple ones, and what the first two bosses add.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');
const STARTERS='fireball,mend,iron_wall,focus';
const own=run=>run('classCards.map(card=>card.id).join()');
const extra=run=>run('deck.map(card=>card.id).join()');

test('every hero starts with two cards of its own and the same four simple cards',()=>{
  const run=game();
  for(const hero of ['warlord','sentinel','arcanist','merchant','wildcard','templar']){
    run(`startGame('${hero}',1)`);
    assert.equal(run('classCards.length'),2,hero);
    assert.equal(run("classCards.every(card=>CARDS[card.id].hero===classKey)"),true);
    assert.equal(extra(run),STARTERS);
    // A first run can pay for each card it holds.
    assert.equal(run('[...classCards,...deck].every(card=>cardCost(card)<=player.maxMp)'),true,hero);
  }
});
test('the bosses of World 1 and 2 bring the other two cards, for that hero alone',()=>{
  const run=game();
  assert.equal(run("cardOpenedBy('warlord',1).id+','+cardOpenedBy('warlord',2).id"),'savage_swing,battle_trance');
  run("loadMeta('warlord').bestWorld=1;startGame('warlord',1)");
  assert.equal(own(run),'heavy_strike,war_cry,savage_swing');
  run("loadMeta('warlord').bestWorld=2;startGame('warlord',1)");
  assert.equal(run('classCards.length'),4);
  run("startGame('sentinel',1)");
  assert.equal(run('classCards.length'),2);
});
test('a card that was already upgraded stays open',()=>{
  const run=game('templar');
  run("loadMeta('templar').ranks={radiance:3};loadMeta('templar').ink={holy_water:1};startGame('templar',1)");
  assert.equal(own(run),'smite,holy_water,devote,radiance');
});
test('a run has at least 6 cards, and 8 from World 5 on',()=>{
  const run=game();
  assert.deepEqual([1,2,4,5,8].map(world=>run(`deckLeast(${world})`)),[6,6,6,8,8]);
  run("loadMeta('warlord').bestWorld=4;startGame('warlord',4)");
  assert.equal(run('classCards.length+deck.length'),6);
  run("startGame('warlord',5)");
  assert.equal(run('classCards.length+deck.length'),8);
});
test('the simple cards are owned, keep their upgrades, and stay out of the rewards',()=>{
  const run=game();
  run("startGame('warlord',1);bag=['ink'];addInk(deck[0])");
  assert.equal(run("madeRank('fireball')"),2);
  run("startGame('sentinel',1)");
  assert.equal(run('deck[0].rank'),2,'for every hero');
  assert.equal(run('deckPool().some(id=>CARDS[id].starter)'),false);
});
test('no hero can be stuck: the cards that are always there make the biggest smallest deck',()=>{
  const run=game();
  for(const hero of ['warlord','merchant'])
    assert.ok(run(`loadMeta('${hero}').bestWorld=LATE_WORLD-1;heroCards('${hero}').length+STARTERS.length>=DECK_LATE&&STARTERS.length<=cardSlots()`));
});
