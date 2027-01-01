// The special rules of the enemies in World 3.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

// A fight against one foe of World 3 with round numbers, that will not strike on its own.
function fight(id){
  const noop=()=>{};
  const element=()=>({style:{setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},appendChild:noop,append:noop,
    remove:noop,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],querySelector:()=>null});
  const context=vm.createContext({...require('./no-homes.cjs'),QUIET,
    document:{getElementById:element,createElement:element,body:element(),addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,Date});
  const run=code=>vm.runInContext(code,context);
  for(const file of rules)run(read(file));
  run(`renderAll=renderBoard=renderMap=renderHand=buildBPList=updateUI=updateBPUI=updateShardUI=flashPlayerHit=showShape=floatTxt=watchForStuck=updateComboBadge=
      playSound=cardEffect=restartHint=playClearEffects=matchEffect=shakeGem=checkAchievements=addLog=()=>{};
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};lessDamage=Math.round;randGem=()=>'S';
    startGame('warlord',1);world=3;spawnEnemy('elite',0,'${id}');
    Object.assign(enemy,{hp:1000,maxHp:1000,atk:100,timer:99,eShield:0});
    player.hp=player.maxHp=1000;player.mp=player.maxMp=30;pShield=0;movesLeft=3;resolving=transitioning=false;
    board=structuredClone(QUIET);`);
  return run;
}
const strike=run=>run('enemy.timer=1;enemyTurn()');
const cover=(run,kind)=>run(`Object.values(squares).filter(square=>square.kind==='${kind}').length`);
const row=(r,n)=>`Array.from({length:${n}},(_,c)=>[${r},c])`;

test('World 3 brings its own foes only, with a rare card for each new strong one',()=>{
  const run=fight('fish');
  assert.equal(run("foesFor(3,'basic').length+':'+foesFor(3,'strong').length+':'+bossForWorld(3).id"),'8:6:tide_queen');
  assert.ok(run("foesFor(3,'strong').every(foe=>CARDS[RARE_CARDS[foe.id]]?.from===foe.id)"));
});

test('the tide rises, strengthens the queen and is pushed back by a big clear under water',async()=>{
  const run=fight('tide_queen');
  await run('enemyTurn()');
  await run('enemyTurn()');
  assert.equal(run('enemy.tide'),2);
  assert.equal(cover(run,'sea_tide'),24);
  assert.equal(Math.round(run('enemy.attack(100)')),116);
  const clear=(r,n)=>run(`enemy.onClear({groups:[{color:'R',cells:${row(r,n)}}]})`);
  clear(11,3);clear(5,6);
  assert.equal(run('enemy.tide'),2);
  clear(10,4);
  assert.equal(run('enemy.tide'),1);
  assert.equal(cover(run,'sea_tide'),12);
});
test('at five rows the great wave hits, takes the mana and drains away',async()=>{
  const run=fight('tide_queen');
  for(let turn=0;turn<5;turn++)await run('enemyTurn()');
  assert.equal(run('[enemy.tide,player.mp,player.hp].join()'),'0,0,940');
  assert.equal(cover(run,'sea_tide'),0);
});
test('water stays when gems under it are cleared',async()=>{
  const run=fight('tide_queen');
  await run('enemyTurn()');
  run(`clearPieces(${row(11,3)})`);
  assert.equal(cover(run,'sea_tide'),12);
});

test('Shore Crab moves one row and never lines anything up',async()=>{
  const run=fight('shore_crab');
  await run('enemyTurn()');
  assert.equal(run('JSON.stringify(board)===JSON.stringify(QUIET)'),true);
  await run('enemyTurn()');
  assert.equal(run('board.filter((line,r)=>line.join()!==QUIET[r].join()).length'),1);
  assert.equal(run('findMatches().length'),0);
});
test('Pufferfish pricks only for red threes while puffed up',async()=>{
  const run=fight('pufferfish');
  const clear=(color,n)=>run(`enemy.onClear({groups:[{color:'${color}',cells:${row(0,n)}}]})`);
  clear('R',3);
  assert.equal(run('player.hp'),1000);
  await run('enemyTurn()');
  clear('R',4);clear('G',3);
  assert.equal(run('player.hp'),1000);
  clear('R',3);
  assert.equal(run('player.hp'),990);
});
test('Moon Jelly leaves up to nine stingers, and clearing one poisons',async()=>{
  const run=fight('moon_jelly');
  for(let turn=0;turn<5;turn++)await run('enemyTurn()');
  assert.equal(run("board.flat().filter(tile=>tile.endsWith('%')).length"),9);
  run(`playerPoison=0;enemy.onClear({marks:{'%':2}})`);
  assert.equal(run('playerPoison'),2);
});
test('Old Turtle takes a third of the damage in its shell',async()=>{
  const run=fight('old_turtle');
  await run('enemyTurn()');
  run('dealEnemyDmg(30)');
  assert.equal(run('enemy.hp'),970);
  await run('enemyTurn()');
  run('dealEnemyDmg(30)');
  assert.equal(run('enemy.hp'),960);
});
test('Piranhas bite weaker when hurt and the shark harder when you are',async()=>{
  let run=fight('piranhas');
  run('enemy.hp=500');
  await strike(run);
  assert.equal(run('player.hp'),965);
  run=fight('reef_shark');
  await strike(run);
  assert.equal(run('player.hp'),950);
  run('player.hp=400');
  await strike(run);
  assert.equal(run('player.hp'),330);
});

test('ink covers a block of gems and washes off with a clear',async()=>{
  const run=fight('ink_octopus');
  await run('enemyTurn()');
  assert.equal(cover(run,'sea_ink'),9);
  run("clearPieces([Object.keys(squares)[0].split(',').map(Number)])");
  assert.equal(cover(run,'sea_ink'),8);
});
test('charged squares strengthen the eel until they are cleared',async()=>{
  const run=fight('storm_eel');
  run('enemy.chargeRow()');
  assert.equal(cover(run,'sea_spark'),12);
  run("clearPieces(Object.keys(squares).slice(0,2).map(key=>key.split(',').map(Number)))");
  await strike(run);
  assert.equal(run('player.hp'),935);
  assert.equal(cover(run,'sea_spark'),12,'the next row is charged at once');
});
test('Mantis Shrimp breaks a third of the shield just before its punch',async()=>{
  const run=fight('mantis_shrimp');
  run('pShield=40');
  await run('enemyTurn()');
  assert.equal(run('pShield'),40);
  await strike(run);
  assert.equal(run('player.hp'),1000-(50-26));
});
test('Siren turns gems blue without making matches, then heals for the blue ones',async()=>{
  const run=fight('siren');
  run('enemy.hp=500;enemy.turnsAlive=1');
  const before=run("board.flat().filter(tile=>tile==='B').length");
  await run('enemyTurn()');
  const after=run("board.flat().filter(tile=>tile==='B').length");
  assert.ok(after>before&&after<=before+4);
  assert.equal(run('findMatches().length'),0);
  assert.equal(run('enemy.hp'),500+2*after);
});
