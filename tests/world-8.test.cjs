// The special rules of the enemies in World 8.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));
// No line of three anywhere.
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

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
    startGame('warlord',8);board=structuredClone(QUIET);
    spawnEnemy('basic',0,'${id}');Object.assign(enemy,{hp:1000,maxHp:1000,atk:100,timer:99});
    player.hp=player.maxHp=500;player.mp=player.maxMp=40;pShield=0;movesLeft=3;resolving=transitioning=false;
    enemy.onStart?.();`);
  return run;
}
const json=(run,code)=>JSON.parse(run(`JSON.stringify(${code})`));

test('World 8 brings its own boss and enough enemies of both kinds',()=>{
  const run=fight('star_tick');
  assert.equal(run("bossForWorld(8).id"),'hollow_star');
  assert.ok(run("WORLDS[8].basic.length>=4&&WORLDS[8].strong.length>=4"));
  assert.equal(run("foesFor(8,'basic').length+foesFor(8,'strong').length"),run('WORLDS[8].basic.length+WORLDS[8].strong.length'));
});

test('Star Tick drinks mana unless a group of 4 shook it off',async()=>{
  const run=fight('star_tick');
  await run('enemyTurn()');
  assert.equal(run('player.mp'),34);
  run('enemy.onClear({groups:[{cells:[1,2,3]}]})');
  assert.notEqual(run('enemy.loose'),true);
  run('enemy.onClear({groups:[{cells:[1,2,3,4]}]})');
  await run('enemyTurn()');
  assert.equal(run('player.mp'),34);
  await run('enemyTurn()');
  assert.equal(run('player.mp'),28);
});

test('Glass Drifter takes full damage only after a combo',async()=>{
  const run=fight('glass_drifter');
  run('dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),940);
  run('combo=2;enemy.onClear({});dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),840);
  await run('enemyTurn()');
  run('dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),780);
});

test('spores hurt every turn, spread slowly and stay below their limit',async()=>{
  const run=fight('moss_pilot');
  const spores=()=>run("board.flat().filter(tile=>String(tile).endsWith('^')).length");
  assert.equal(spores(),2);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),495);
  assert.equal(spores(),4);
  for(let turn=0;turn<8;turn++)await run('enemyTurn()');
  assert.equal(spores(),run('SPORE_LIMIT'));
});

test('Pebblekin hits harder for each floating rock',()=>{
  const run=fight('pebblekin');
  assert.equal(Math.round(run('enemy.attack(100)')),120);
  run('for(let turn=0;turn<9;turn++)enemy.onTurn()');
  assert.equal(run("countTiles('drift_rock')"),run('ROCK_LIMIT'));
});

test('Hush feeds on the color you cleared most',async()=>{
  const run=fight('hush');
  run('enemy.onClear({tally:{B:5,R:3}})');
  await run('enemyTurn()');
  assert.equal(run('enemy.feedsOn'),'B');
  await run('enemyTurn()');
  assert.equal(run('enemy.feedsOn'),'');
});

test('Rust Swarm grows until a group of 5 scatters it',()=>{
  const run=fight('rust_swarm');
  run('enemy.onTurn();enemy.onTurn()');
  assert.equal(Math.round(run('enemy.attack(100)')),124);
  run('enemy.onClear({groups:[{cells:[1,2,3,4,5]}]})');
  assert.equal(run('enemy.attack(100)'),100);
});

test('Star Strider slides four rows and never makes a line',async()=>{
  const run=fight('star_strider');
  await run('enemyTurn()');
  assert.deepEqual(json(run,'board'),QUIET);
  await run('enemyTurn()');
  const after=json(run,'board');
  assert.equal(after.filter((row,r)=>row.join()!==QUIET[r].join()).length,4);
  assert.deepEqual(after.map(row=>[...row].sort().join()),QUIET.map(row=>[...row].sort().join()));
  assert.equal(run('findMatches().length'),0);
});

test('pods hatch after three turns unless they are broken',async()=>{
  const run=fight('brood_lantern');
  assert.equal(run("countTiles('star_pod')"),2);
  await run('enemyTurn()');
  await run('enemyTurn()');
  assert.equal(run('player.hp'),500);
  assert.match(run('enemy.status()'),/this turn/);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),440);
  assert.equal(run("countTiles('star_pod')"),2,'only the younger pods are left');
  assert.equal(run('findMatches().length'),0);
});

test('Echo Twin fades every third turn',async()=>{
  const run=fight('echo_twin');
  const taken=()=>run('(()=>{const hp=enemy.hp;dealEnemyDmg(100);return hp-enemy.hp;})()');
  const seen=[taken()];
  for(let turn=0;turn<4;turn++){await run('enemyTurn()');seen.push(taken());}
  assert.deepEqual(seen,[100,100,50,100,100]);
});

test('Void Collector gives a stolen card back after enough damage',async()=>{
  const run=fight('void_collector');
  run("hand=[newCard('fireball')];drawPile=[]");
  await run('enemyTurn()');
  assert.equal(run('hand.length'),0);
  assert.match(run('enemy.status()'),/Fireball: deal 120 damage/);
  run('enemy.hp-=60;enemy.onMove()');
  assert.equal(run('hand.length'),0);
  run('enemy.hp-=60;enemy.onMove()');
  assert.equal(run('hand[0].id'),'fireball');
});

test('the black hole grows, warns, bursts and starts over',async()=>{
  const run=fight('hollow_star');
  const size=()=>run('holeSquares().length');
  assert.equal(size(),2);
  await run('enemyTurn()');
  assert.equal(size(),5);
  for(let turn=0;turn<3;turn++)await run('enemyTurn()');
  assert.match(run('enemy.status()'),/bursts this turn/);
  assert.equal(run('player.hp'),500);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),380);
  assert.equal(size(),2);
});

test('the black hole never takes a stone or bomb',()=>{
  const run=fight('hollow_star');
  run("squares={};board=board.map((row,r)=>row.map((gem,c)=>(r+c)%2?gem:c%2?'S':'K'));growHole(5)");
  assert.ok(run("holeSquares().length>0&&holeSquares().every(([r,c])=>!['S','K'].includes(board[r][c]))"));
});

test('clearing the squares of the black hole closes it, and the star takes more damage',()=>{
  const run=fight('hollow_star');
  assert.ok(run('holeSquares().every(([r,c])=>isHeld(r,c))'));
  run('dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),900);
  run('clearPieces(holeSquares());dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),750);
});

test('Pocket Star swallows one color and Twin Stars copies a column to both sides',async()=>{
  const run=fight('star_tick');
  run("settleAfterPower=async()=>{};hand=[newCard('pocket_star')]");
  const greens=QUIET.flat().filter(gem=>gem==='G').length;
  await run("playCard(hand[0],{r:0,c:QUIET[0].indexOf('G'),choice:0})");
  assert.equal(run('board.flat().filter(gem=>gem===null).length'),greens);
  assert.equal(run('enemy.hp'),1000-run(`cardDamage(4*${greens})`));
  run("board=structuredClone(QUIET);player.mp=40;hand=[newCard('twin_stars')]");
  await run('playCard(hand[0],{r:11,c:0,choice:0})');
  for(const r of [10,11])assert.deepEqual(json(run,`board[${r}].slice(0,3)`),Array(3).fill(QUIET[r][1]));
  assert.deepEqual(json(run,'board[9]'),QUIET[9]);
});
