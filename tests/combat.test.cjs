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
    flashPlayerHit: noop, playSound: noop, floatTxt: noop, renderAll: noop,
    playerDied() {}, enemyDefeated() {}, getSpells: () => [{id:'weaken',cost:12}]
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
