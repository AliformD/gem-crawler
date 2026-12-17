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
    playerDied() {}, enemyDefeated() {}, getSpells: () => [{id:'weaken',cost:12},{id:'fireball',cost:10},{id:'mend',cost:8}]
  });
  const run = code => vm.runInContext(code, ctx);
  for (const file of ['state','gem-effects','enemy-turn','spells']) {
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'), 'utf8'));
  }
  run(`
    enemy={hp:100,atk:10,turns:1,timer:1,turnsAlive:0,weakenTurns:0};
    player.mp=20;
    function match(color) {
      applyEffects({[color]:3},[{color,cells:[1,2,3]}],{},false);
    }
    ${setup}
  `);
  return {run,timers};
}

test('Spell Chain triggers once after a paid cast, even on a non-blue match', async () => {
  const {run} = combat("classKey='arcanist'; skillsTaken.add('a_chain')");
  await run("castSpell('weaken')");
  assert.equal(run("match('R'); player.mp"), 11);
  assert.equal(run("match('R'); player.mp"), 11);
  await run("castSpell('weaken')"); // insufficient mana
  assert.equal(run("match('R'); player.mp"), 11);
  assert.equal(run("player.mp=0; classData={}; match('B'); match('B'); player.mp"),18);
});

test('Weaken lasts through the second enemy turn', async () => {
  const {run} = combat('player.hp=100');
  await run("castSpell('weaken')");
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

test('Sentinel Thorn Armor and the relic each reflect 3 on unblocked damage', async () => {
  const {run} = combat("classKey='sentinel'; skillsTaken.add('s_thorn')");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),97);
  await run("relics=[{id:'thorn'}]; enemyTurn()");
  assert.equal(run('enemy.hp'),91);
  await run('pShield=10; enemyTurn()');
  assert.equal(run('enemy.hp'),86); // only the shield reflects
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

test('Overload applies once when casting any spell from full mana',async ()=>{
  const {run}=combat("classKey='arcanist'; skillsTaken.add('a_overload'); player.mp=player.maxMp=36; tripleReady=true");
  await run("castSpell('mend')");
  assert.equal(run('enemy.hp'),92);
  await run("castSpell('fireball')");
  assert.equal(run('enemy.hp'),72);
  await run("player.mp=36; castSpell('fireball')");
  assert.equal(run('enemy.hp'),44);
});

test('spells preserve the gem streak and only successful casts spend mana and moves',async()=>{
  const {run}=combat("combo=3;player.mp=0;movesLeft=2");
  await run("castSpell('weaken')");
  assert.equal(run('combo'),3);
  assert.equal(run('movesLeft'),2);
  await run("player.mp=20;castSpell('weaken')");
  assert.equal(run('combo'),3);
  assert.equal(run('movesLeft'),1);
  assert.equal(run('player.mp'),8);
  await run("castSpell('mend')");
  assert.equal(run('combo'),3);
  assert.equal(run('player.mp'),0);
  assert.equal(run('enemy.turnsAlive'),1);
  assert.equal(run('movesLeft'),3);
});

test('Brand and Conduit use the live combo and discounted mana actually paid',async()=>{
  const {run}=combat(`classKey='arcanist';combo=2;
    skillsTaken=new Set(['brand','conduit','a_discount']);`);
  await run("castSpell('fireball')");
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
  assert.equal(run('enemy.hp'),81);
  run("manaDrainTurns=1;match('B')");
  assert.equal(run('pShield'),4);
  assert.equal(run('enemy.hp'),78);
});

test('signature talents use the class gem and still trigger once per wave',()=>{
  const {run}=combat(`classKey='sentinel';classData={color:'G'};
    skillsTaken=new Set(['attune','nova']);player.mp=0;
    const group={color:'G',cells:[1,2,3]};
    applyEffects({G:6},[group,group],{},false);`);
  assert.equal(run('player.mp'),3);
  assert.equal(run('enemy.hp'),52);
  run("match('N')");
  assert.equal(run('player.mp'),3);
  assert.equal(run('enemy.hp'),52);
});
