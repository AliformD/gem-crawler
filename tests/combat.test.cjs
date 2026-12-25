const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function combat(setup) {
  const noop = () => {};
  const timers = [];
  const ctx = vm.createContext({
    localStorage: {getItem: () => null}, document: {getElementById: () => null},
    stuckTimer: null, clearTimeout, setTimeout: fn => timers.push(fn.name),
    sleep: noop, watchForStuck: noop, addLog: noop, updateUI: noop, setTurn: noop,
    flashEnemy: noop, flashPlayerHit: noop, playSound: noop, floatTxt: noop, renderAll: noop,
    playerDied() {}, enemyDefeated() {},
    announceHero: noop, updateComboBadge: noop, cardEffect: noop, checkLevelUp: noop, setupDeck: noop,
    shuffle: items => [...items], pickOne: items => items[0]
  });
  const run = code => vm.runInContext(code, ctx);
  for (const file of ['state','gem-effects','enemy-turn','cards']) {
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'), 'utf8'));
  }
  run(`
    enemy={hp:100,maxHp:100,atk:10,turns:1,timer:1,turnsAlive:0,weakenTurns:0};
    player.mp=20;
    async function cast(id){await playCard({id,up:false});}
    function match(color) {
      applyEffects({[color]:3},[{color,cells:[1,2,3]}],{},false);
    }
    ${setup}
  `);
  return {run,timers};
}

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
  assert.equal(run('enemy.hp'),72);
  await run("player.mp=36; cast('fireball')");
  assert.equal(run('enemy.hp'),44);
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

test('hero cards work once a turn and drawn cards cycle through the deck',async()=>{
  const {run}=combat("classKey='warlord';player.mp=player.maxMp=90;enemy.hp=900");
  run(`classCards=[{id:'heavy_strike',up:false}];deck=['fireball','mend','daggers','venom'].map(id=>({id,up:false}));startFightCards();`);
  assert.equal(run('hand.length'),3);
  await run('playCard(classCards[0])');
  assert.equal(run('enemy.hp'),900-17);
  await run('playCard(classCards[0])');
  assert.equal(run('enemy.hp'),900-17);
  await run('playCard(hand[0])');
  assert.equal(run('hand.length+discardPile.length+drawPile.length'),4);
  run('startPlayerTurn()');
  assert.equal(run('hand.length'),3);
  assert.equal(run('classCards[0].used'),false);
  await run('playCard(hand[0])');
  run('startPlayerTurn()');
  assert.equal(run('hand.length'),3);   // the used cards were shuffled back in
  assert.equal(run('hand.length+discardPile.length+drawPile.length'),4);
  assert.equal(run('deck.length'),4);
});

test('lasting cards stay in play and a delay counts once per attack',async()=>{
  const {run}=combat("player.mp=player.maxMp=60;player.hp=50;enemy.timer=2;enemy.turns=2;hand=[{id:'regrowth',up:false}]");
  await run('playCard(hand[0])');
  assert.equal(run('hand.length+discardPile.length'),0);
  run('startPlayerTurn()');
  assert.equal(run('player.hp'),54);
  await run("cast('time_slip')");
  await run("cast('time_slip')");
  assert.equal(run('enemy.timer'),3);
  await run('enemyTurn();enemyTurn();enemyTurn()');
  assert.equal(run('enemy.delayed'),false);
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
  assert.equal(run('enemy.hp'),78);
  run("manaDrainTurns=1;match('B')");
  assert.equal(run('pShield'),4);
  assert.equal(run('enemy.hp'),72);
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
