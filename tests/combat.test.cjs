const test = require('node:test');
const assert = require('node:assert/strict');
const {combat}=require('./combat-fixture.cjs');

test('Spell Chain triggers once after a paid cast, even on a non-blue match', async () => {
  const {run} = combat("classKey='arcanist'; skillsTaken.add('a_chain')");
  await run("cast('hex')");
  assert.equal(run("match('R'); player.mp"), 11);
  assert.equal(run("match('R'); player.mp"), 11);
  await run("cast('hex')"); // insufficient mana
  assert.equal(run("match('R'); player.mp"), 11);
  assert.equal(run("player.mp=0; classData={}; match('B'); match('B'); player.mp"),18);
});

test('Weaken lasts through the second enemy turn', async () => {
  const {run} = combat('player.hp=100');
  await run("cast('hex')");
  for(const hp of [94,88,78]){
    await run('enemyTurn()');
    assert.equal(run('player.hp'),hp);
  }
});

test('Gold Armor requires payment and protects one hit', async () => {
  const {run} = combat("classKey='merchant'; goldArmorAvail=true; player.gold=4; player.hp=100");
  await run('enemyTurn()');
  assert.equal(run('player.gold'),4);
  assert.equal(run('player.hp'),90);
  await run('player.gold=10; enemyTurn()');
  assert.equal(run('player.gold'),5);
  assert.equal(run('player.hp'),90);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),80);
});

for(const [label,setup,result] of [
  ['Sentinel reflection',"classKey='sentinel'; pShield=10; enemy.hp=5",'enemyDefeated'],
  ['thorn reflection',"relics=[{id:'thorn'}]; enemy.hp=3",'enemyDefeated'],
  ['simultaneous lethal thorn and attack',"relics=[{id:'thorn'}]; enemy.hp=3; player.hp=5",'playerDied'],
  ['lethal poison','playerPoison=2; player.hp=1; enemy.timer=2','playerDied'],
  ['lethal attack','player.hp=1','playerDied']
]){
  test(label+' locks input before exactly one scheduled outcome',async () => {
    const {run,timers} = combat(setup);
    await run('enemyTurn()');
    assert.equal(run('transitioning'),true);
    run('checkEnemyDead()');
    assert.deepEqual(timers,[result]);
  });
}

test('bottom eggs cannot damage the player after a winning match',()=>{
  const {run,timers}=combat("enemy.hp=0; const ROWS=1,COLS=1; board=[[{special:'egg'}]]; player.hp=1");
  run('checkEnemyDead(); checkEggsAtBottom()');
  assert.equal(run('player.hp'),1);
  assert.deepEqual(timers,['enemyDefeated']);
});

test('lethal egg escape removes the landing from cascade candidates and locks input',()=>{
  const {run,timers}=combat("const ROWS=1,COLS=1; board=[[{special:'egg'}]]; player.hp=1");
  assert.equal(run("const moved=new Set(['0,0']); checkEggsAtBottom(moved); moved.size"),0);
  assert.equal(run('transitioning'),true);
  assert.deepEqual(timers,['playerDied']);
});

test('Sentinel Thorn Armor and the relic each reflect on unblocked damage', async () => {
  const {run} = combat("classKey='sentinel'; skillsTaken.add('s_thorn')");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),85);
  await run("relics=[{id:'thorn'}]; enemyTurn()");
  assert.equal(run('enemy.hp'),67);
  await run('pShield=10; enemyTurn()');
  assert.equal(run('enemy.hp'),57); // only the shield reflects
});

test('Mana Barrier counts actual mana banked and carries the remainder across matches',()=>{
  const {run}=combat("classKey='templar'; classData={}; skillsTaken.add('t_barrier'); player.mp=0; player.maxMp=30");
  assert.equal(run("match('B'); match('B'); pShield"),1);
  assert.equal(run("manaDrainTurns=1; match('B'); manaDrainTurns=0; match('B'); pShield"),1);
  assert.equal(run("match('B'); match('B'); pShield"),2);
  assert.equal(run('player.barrierMana'),0);
  assert.equal(run('player.mp=0; maxShield=3; applyBlueGems({B:10}); pShield'),3);
});

test('Sharp Eye gives two extra gold per gem before the merchant delay calculation',()=>{
  const {run}=combat("classKey='merchant'; skillsTaken.add('m_goldbonus')");
  assert.equal(run('applyYellowGems({Y:4},1); player.gold'),12);
  assert.equal(run('enemy.timer'),2);
});

test('Overload applies once when playing a card from full mana, even for a triple cast',async ()=>{
  const {run}=combat("classKey='arcanist'; skillsTaken.add('a_overload'); player.mp=player.maxMp=36; tripleReady=true");
  await run("cast('mend')");
  assert.equal(run('enemy.hp'),92);
  assert.equal(run('player.mp'),12);
  await run("cast('fireball')");
  assert.equal(run('enemy.hp'),77);
  await run("player.mp=36; cast('fireball')");
  assert.equal(run('enemy.hp'),54);
});

test('cards spend mana, never a move, and leave the combo alone',async()=>{
  const {run}=combat("combo=3;player.mp=0;movesLeft=2");
  await run("cast('hex')");
  assert.equal(run('player.mp'),0);
  await run("player.mp=20;cast('hex')");
  assert.equal(run('player.mp'),8);
  assert.equal(run('enemy.weakenTurns'),2);
  assert.equal(run('combo'),3);
  assert.equal(run('movesLeft'),2);
  assert.equal(run('enemy.turnsAlive'),0);
});

const cards=(...ids)=>`[${ids.map(id=>`newCard('${id}')`)}]`;

test('hits draw cards, and the used pile returns only when every card was used',async()=>{
  const {run}=combat("player.mp=player.maxMp=90;player.hp=player.maxHp=200;enemy.hp=900");
  run(`classCards=${cards('heavy_strike','battle_guard')};deck=${cards('fireball','mend')};startFightCards()`);
  assert.equal(run('hand.length'),2);
  await run('playCard(hand[0])');
  await run('playCard(hand[0])');
  assert.equal(run('hand.length'),0);
  run('startPlayerTurn()');
  assert.equal(run('hand.length'),0);        // a new turn alone draws nothing
  await run('enemyTurn()');
  await run('enemyTurn()');
  assert.equal(run('hand.length'),2);
  await run('enemyTurn()');                  // the deck is empty and two cards are unused
  assert.equal(run('hand.length+":"+drawPile.length+":"+discardPile.length'),'2:0:2');
  await run('playCard(hand[0])');
  assert.equal(run('drawPile.length'),0);
  await run('playCard(hand[0])');            // the last one brings all four back
  assert.equal(run('hand.length+":"+drawPile.length+":"+discardPile.length'),'0:4:0');
});

test('bosses, talents and a relic deal more cards',async()=>{
  const {run}=combat("enemy.isBoss=true;player.hp=99");
  run(`deck=${cards('fireball','mend','daggers','focus','pickaxe','anchor','venom','hex')};startFightCards()`);
  assert.equal(run('hand.length'),4);
  run("skillsTaken.add('quick_hands');relics=[{id:'sleeve'}];startFightCards()");
  assert.equal(run('hand.length'),6);
  await run('hand=[];enemyTurn()');
  assert.equal(run('hand.length'),2);
  run("skillsTaken=new Set(['omen']);startFightCards();combo=4.75;addCombo(.25)");
  assert.equal(run('hand.length'),5);
});

test('attack, heal and shield cards grow with the combo and with their rank',async()=>{
  const {run}=combat("player.mp=player.maxMp=90;enemy.hp=900;combo=4");
  await run("cast('fireball')");
  assert.equal(run('enemy.hp'),900-24);      // 15 at x1.6
  await run("(async()=>{const card=newCard('fireball',4);hand.push(card);await playCard(card)})()");
  assert.equal(run('enemy.hp'),900-24-50);   // 31 at x1.6
  await run("cast('iron_wall')");
  assert.equal(run('pShield'),21);
});

test('every card has four ranks and a clear type',()=>{
  const {run}=combat('');
  assert.equal(run("Object.values(CARDS).every(card=>card.v.length===4&&(card.kind==='lasting'?card.turns!==undefined:!!card.play))"),true);
  assert.equal(run("Object.values(CARDS).filter(card=>card.hero==='warlord').length"),4);
});

test('lasting cards run out, and a delay counts once per attack',async()=>{
  const {run}=combat("player.mp=player.maxMp=60;player.hp=50;enemy.timer=2;enemy.turns=2");
  await run("cast('regrowth')");
  assert.equal(run('discardPile.length'),0);
  for(const hp of [56,62,68,74]){
    run('startPlayerTurn()');
    assert.equal(run('player.hp'),hp);
  }
  assert.equal(run('Object.keys(lasting).length'),0);
  assert.equal(run('drawPile.length'),1);    // it was the only card, so it became the deck
  await run("cast('time_slip')");
  await run("cast('time_slip')");
  assert.equal(run('enemy.timer'),3);
  await run('enemyTurn();enemyTurn();enemyTurn()');
  assert.equal(run('enemy.delayed'),false);
});

test('Anchor saves a combo once and Last Stand saves a life once',async()=>{
  const {run}=combat("player.mp=player.maxMp=60;player.hp=5;combo=3");
  await run("cast('anchor')");
  assert.equal(run('comboSaved()+":"+comboSaved()'),'true:false');
  await run("cast('last_stand')");
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+transitioning'),'1:false');
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+transitioning'),'0:true');
});

test('long combos keep growing, but far more slowly',()=>{
  const {run}=combat('');
  const bonus=combo=>run(`combo=${combo};comboBonus()`);
  assert.deepEqual([0,1,2,5,9].map(bonus),[1,1,1.5,3,5]);
  assert.equal(bonus(19),5.5);
});

test('Brand and Conduit use the live combo and discounted mana actually paid',async()=>{
  const {run}=combat(`classKey='arcanist';combo=2;
    skillsTaken=new Set(['brand','conduit','a_discount']);`);
  await run("cast('fireball')");
  assert.equal(run('player.mp'),12);
  assert.equal(run('enemy.hp'),54);
  assert.equal(run('combo'),2);
});

test('Tidal Wall and Discharge use only real overflow and respect mana drain',()=>{
  const {run}=combat(`classKey='templar';classData={color:'B',manaRate:1};
    skillsTaken=new Set(['reservoir','t_discharge']);
    player.mp=24;player.maxMp=25;match('B');`);
  assert.equal(run('player.mp'),25);
  assert.equal(run('pShield'),4);
  assert.equal(run('enemy.hp'),100-16-17); // overflow, then the blue gems themselves
  run("manaDrainTurns=1;match('B')");
  assert.equal(run('pShield'),4);
  assert.equal(run('enemy.hp'),100-16-17-17);
});

test('signature talents use the class gem and still trigger once per wave',()=>{
  const {run}=combat(`classKey='sentinel';classData={color:'G'};
    skillsTaken=new Set(['attune','nova']);player.mp=0;
    const group={color:'G',cells:[1,2,3]};
    applyEffects({G:6},[group,group],{},false);`);
  assert.equal(run('player.mp'),3);
  assert.equal(run('enemy.hp'),34);
  run("match('N')");
  assert.equal(run('player.mp'),3);
  assert.equal(run('enemy.hp'),34);
});
