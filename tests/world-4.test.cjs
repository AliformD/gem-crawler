// The rules of the foes in World 4: vines, roots, mushrooms, flowers and more.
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
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};randGem=()=>'S';
    startGame('warlord',1);world=4;spawnEnemy('basic',0,'${id}');
    Object.assign(enemy,{hp:1000,maxHp:1000,atk:10,timer:9});
    player.hp=player.maxHp=100;pShield=0;squares={};movesLeft=3;combo=0;resolving=transitioning=false;
    board=structuredClone(QUIET);enemy.onStart?.();
    var grown=kind=>Object.keys(squares).filter(key=>squares[key].kind===kind);
    var clearSquare=key=>clearPieces([key.split(',').map(Number)]);`);
  return run;
}

test('World 4 has its own foes and borrows none',()=>{
  const run=fight('marsh_wisp');
  assert.equal(run("foesFor(4,'basic').length+':'+foesFor(4,'strong').length"),'8:5');
  assert.equal(run("foesFor(4,'strong').every(foe=>CARDS[RARE_CARDS[foe.id]].from===foe.id&&ITEMS[FAVORITE_LOOT[foe.id]])"),true);
  assert.equal(run("allFoes().filter(foe=>WORLDS[4].basic.concat(WORLDS[4].strong,WORLDS[4].boss).includes(foe)).every(foe=>foe.portrait||hasOwnPicture(foe))"),true);
});

test('the wisp light moves each turn and burns the wisp when it is caught',async()=>{
  const run=fight('marsh_wisp');
  assert.equal(run("grown('wisp_light').length"),1);
  await run('enemyTurn()');
  assert.equal(run("grown('wisp_light').length"),1);
  run("clearSquare(grown('wisp_light')[0])");
  assert.equal(run('enemy.hp'),880);
});

test('the sprite ties down two more gems a turn, up to ten',async()=>{
  const run=fight('briar_sprite');
  assert.equal(run("grown('vine').length"),4);
  assert.ok(run("grown('vine').every(key=>isHeld(...key.split(',').map(Number)))"));
  for(let turn=0;turn<6;turn++)await run('enemyTurn()');
  assert.equal(run("grown('vine').length"),10);
  run("clearSquare(grown('vine')[0])");
  assert.equal(run("grown('vine').length+':'+enemy.hp"),'9:1000');
});

test('a mushroom left alone for three turns poisons you, and a picked one does not',async()=>{
  const left=fight('puffcap'),picked=fight('puffcap');
  picked("clearSquare(grown('spore_1')[0])");
  for(const run of [left,picked])for(let turn=0;turn<3;turn++)await run('enemyTurn()');
  assert.equal(left('playerPoison'),1);
  assert.equal(picked('playerPoison'),0);
});

test('a group of four spoils the aim of the archer until its next shot',()=>{
  const run=fight('elven_archer');
  assert.equal(run('Math.round(enemy.attack(100))'),135);
  run('enemy.onClear({groups:[{cells:[1,2,3]}]})');
  assert.equal(run('enemy.aiming'),true);
  run('enemy.onClear({groups:[{cells:[1,2,3,4]}]})');
  assert.equal(run('enemy.attack(100)'),100);
  run('enemy.onAttack(100)');
  assert.equal(run('enemy.aiming'),true);
});

test('the stag charges its row, unless three gems of the row are cleared first',async()=>{
  const run=fight('old_stag');
  assert.equal(run("grown('stag_path').length"),12);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),100);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),97);
  assert.equal(run('findMatchGroups().length'),0);
  run('enemy.onClear({cells:[0,1,2].map(c=>[enemy.path,c])})');
  assert.equal(run("enemy.hp+':'+grown('stag_path').length"),'900:0');
  await run('enemyTurn();');
  await run('enemyTurn();');
  assert.equal(run('player.hp'),97);
  assert.equal(run("grown('stag_path').length"),12);
});

test('the oak heals for every root until they are cut',async()=>{
  const run=fight('walking_oak');
  run('enemy.hp=500');
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),521);
  run("grown('oak_root').forEach(clearSquare)");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),521);
  assert.equal(run("grown('oak_root').length"),2);
});

test('the druid changes shape every two turns, and the number on screen is the real hit',async()=>{
  const run=fight('grove_druid');
  const names=[];
  run('enemy.timer=enemy.turns');
  for(let turn=0;turn<7;turn++){
    names.push(run('druidShape(enemy.turnsAlive).name'));
    const promised=run('attackPart(enemy.attack(enemy.atk))'),due=run('turnsToAttack()===1');
    run('player.hp=100');
    await run('enemyTurn()');
    assert.equal(run('100-player.hp'),due?promised:0);
  }
  assert.deepEqual(names,['Bear','Elf','Elf','Wolf','Wolf','Bear','Bear']);
  assert.equal(run('enemy.turnsAlive=1;enemy.hurt(100)+enemy.status().length*0'),140);
});

test('lit gems of one color feed the next hit of the weaver',()=>{
  const run=fight('star_weaver');
  run("pickOne=()=>'R';enemy.weave()"); // the small test board does not hold every color
  assert.equal(run("board.flat().filter(tile=>tile.charAt(1)==='&').length"),9);
  assert.equal(run("new Set(board.flat().filter(tile=>tile.charAt(1)==='&')).size"),1);
  run("enemy.weave()");
  assert.ok(run("board.flat().filter(tile=>tile.length>1).length")<=9);
  run("enemy.onClear({marks:{'&':3}})");
  assert.equal(run('Math.round(enemy.attack(100))'),148);
  run('enemy.onAttack(5)');
  assert.equal(run('enemy.attack(100)'),100);
});

test('a flower heals whoever gets to it first',async()=>{
  const run=fight('dryad');
  run("player.hp=50;enemy.hp=500;clearSquare(grown('flower_1')[0])");
  assert.equal(run('player.hp'),55);
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),500);
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),530);
});

test('the drake takes half damage until the combo reaches 2',()=>{
  const run=fight('fae_drake');
  run('dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),950);
  run('combo=2;dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),850);
});

test('the vines of the wyrm spread side by side, squeeze at twelve and hurt it when cut',async()=>{
  const run=fight('briar_wyrm');
  assert.equal(run("grown('vine').length"),5);
  await run('enemyTurn()');
  assert.equal(run("grown('vine').length+':'+player.hp"),'7:100');
  run("clearSquare(grown('vine')[0])");
  assert.equal(run('enemy.hp'),986);
  run('enemy.hp=400');
  await run('enemyTurn()');
  assert.equal(run("grown('vine').length"),10);
  await run('enemyTurn()');
  assert.equal(run("grown('vine').length+':'+player.hp"),'14:98');
  for(let turn=0;turn<9;turn++)await run('player.hp=100;playerPoison=0;enemyTurn()');
  assert.equal(run("grown('vine').length"),24);
});
