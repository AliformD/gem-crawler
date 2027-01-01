// The snow foes of World 5: ice, the avalanche and the smaller tricks.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));

// A quiet board: no line of three, and none one swap away unless a test makes it.
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

function fight(foe='{}'){
  const noop=()=>{};
  const element=()=>({style:{setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},appendChild:noop,append:noop,
    remove:noop,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],querySelector:()=>null});
  const context=vm.createContext({...require('./no-homes.cjs'),QUIET,log:[],
    document:{getElementById:element,createElement:element,body:element(),addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,Date});
  const run=code=>vm.runInContext(code,context);
  for(const file of rules)run(read(file));
  run(`renderAll=renderBoard=renderMap=renderHand=buildBPList=updateUI=updateBPUI=updateShardUI=flashPlayerHit=showShape=floatTxt=watchForStuck=updateComboBadge=
      playSound=cardEffect=restartHint=playClearEffects=matchEffect=shakeGem=checkAchievements=addLog=()=>{};
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};lessDamage=Math.round;randGem=()=>'S';
    startGame('warlord',1);spawnEnemy('basic',0,'slime');
    Object.assign(enemy,{hp:900,maxHp:900,atk:10,timer:9,feedsOn:''},${foe});
    player.hp=player.maxHp=100;pShield=0;squares={};movesLeft=3;resolving=transitioning=false;
    board=structuredClone(QUIET);`);
  return run;
}

const freezeAt=cells=>`squares={};coverSquares('ice',${JSON.stringify(cells)})`;
// A red line of three on row 0, one swap away.
const LINE=`board[0]=['Y','R','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R';board[1][1]='Y';`;
const meet=id=>{
  const run=fight();
  run(`world=5;spawnEnemy('basic',0,'${id}');Object.assign(enemy,{hp:900,maxHp:900,atk:10,timer:9});player.hp=player.maxHp=500;pShield=0;board=structuredClone(QUIET)`);
  return run;
};

test('World 5 fields only its own foes and boss, each with a rare card for the strong ones',()=>{
  const run=fight();
  assert.equal(run('bossForWorld(5).id'),'yeti');
  assert.equal(run("foesFor(5,'basic').length+foesFor(5,'strong').length"),13);
  assert.ok(run("WORLDS[5].strong.every(foe=>CARDS[foe.card].from===foe.id&&CARDS[foe.card].rarity===4)"));
  assert.ok(run("Object.values(CARDS).filter(card=>card.boss==='yeti').length>=2"));
});

test('ice holds a gem until something beside it clears, and never covers the whole board',async()=>{
  const run=meet('winter_wolf');
  run(`${LINE}${freezeAt([[1,2],[8,8]])}`);
  assert.equal(run('isHeld(1,2)&&!canSlide([1,2])'),true);
  await run('doSwap(0,0,1,0)');
  assert.equal(run('Object.keys(squares).join()'),'8,8');
  run('for(let n=0;n<30;n++)freezeRandom(4)');
  assert.equal(run('frozenSquares()'),14);
  assert.equal(run('Object.keys(squares).every(key=>isColored(board[key.split(",")[0]][key.split(",")[1]]))'),true);
});

test('the avalanche hits for each frozen gem, uses the shield first and clears the ice',async()=>{
  const run=meet('yeti');
  run('enemy.atk=100');
  for(let turn=0;turn<3;turn++)await run('enemy.onTurn()');
  assert.equal(run('frozenSquares()'),9);
  assert.equal(run('enemy.status()'),'Avalanche next turn: 99 damage');
  run('pShield=40');
  await run('enemy.onTurn()');
  assert.equal(run('player.hp+":"+pShield+":"+frozenSquares()'),'441:0:0');
  run('squares={};enemy.untilAvalanche=1');
  await run('enemy.onTurn()');
  assert.equal(run('player.hp'),441,'no ice, no damage');
  run('enemy.hp=400');
  await run('enemy.onTurn()');
  assert.equal(run('frozenSquares()'),5,'freezes more once it is half beaten');
});

test('an avalanche can end the run',async()=>{
  const run=meet('yeti');
  run('player.hp=5;enemy.atk=100;freezeRandom(9);enemy.untilAvalanche=1');
  await run('enemy.onTurn()');
  assert.equal(run('player.hp+":"+transitioning'),'0:true');
});

test('the penguin and the walrus shrug off damage only when they say so',()=>{
  const run=meet('penguin');
  assert.equal(run('dealEnemyDmg(40);enemy.hp'),860);
  assert.equal(run('enemy.onTurn();dealEnemyDmg(40);enemy.hp'),840);
  const other=meet('walrus');
  assert.equal(other('enemy.status()'),'Hits under 36 deal half');
  assert.equal(other('dealEnemyDmg(20);enemy.hp'),890);
  assert.equal(other('dealEnemyDmg(40);enemy.hp'),850);
});

test('the seal slides one whole row and never makes a match by itself',()=>{
  const run=meet('seal');
  for(let turn=0;turn<40;turn++){
    const before=JSON.parse(run('JSON.stringify(board)'));
    run('enemy.onTurn()');
    const after=JSON.parse(run('JSON.stringify(board)'));
    const moved=after.filter((row,r)=>row.join()!==before[r].join());
    assert.equal(moved.length,1);
    assert.equal(run('findMatches().length'),0);
    assert.deepEqual(after.flat().sort(),before.flat().sort());
  }
});

test('the owl turns gems white without finishing a line, and the fox picks your color',()=>{
  const run=meet('snowy_owl');
  run('for(let n=0;n<8;n++)enemy.onHit()');
  assert.equal(run('whiteGems()'),16);
  assert.equal(run('findMatches().length'),0);
  const other=meet('snow_fox');
  other('enemy.onTurn()');
  assert.equal(other('Object.keys(squares).map(key=>board[key.split(",")[0]][key.split(",")[1]]).join()'),'R,R');
});

test('the snowman grows each turn and melts to a red group of 4',()=>{
  const run=meet('snowman');
  run('for(let n=0;n<12;n++)enemy.onTurn()');
  assert.equal(Math.round(run('enemy.attack(100)')),180);
  run("enemy.onClear({groups:[{color:'R',cells:[1,2,3]}]})");
  assert.equal(run('enemy.snow'),8);
  run("enemy.onClear({groups:[{color:'R',cells:[1,2,3,4]}]})");
  assert.equal(run('enemy.attack(100)+enemy.status()'),'100');
});

test('the bear rears up after a hit, the mammoth rages when hurt and the golem breathes every third turn',async()=>{
  const bear=meet('polar_bear');
  bear('enemy.timer=2;enemy.turns=2;enemy.atk=20');
  await bear('enemyTurn()');
  await bear('enemyTurn()');
  assert.equal(bear('player.hp'),500-10-17);
  const mammoth=meet('mammoth');
  assert.equal(mammoth('enemy.hp=450;enemy.attack(100)'),130);
  const golem=meet('ice_golem');
  assert.deepEqual([1,2,3,4].map(()=>golem('enemy.onTurn();frozenSquares()')),[0,9,9,9]);
  // The next breath is random and may land on frozen gems, so clear the ice first.
  assert.equal(golem('squares={};enemy.onTurn();frozenSquares()'),9);
  // Two blocks side by side would be 18, but the board never holds more than 14.
  assert.equal(golem('squares={};freeze(blockCells(1,1,3));freeze(blockCells(8,8,3));frozenSquares()'),14);
});

test('every new card works in a fight',async()=>{
  const run=meet('snowman');
  for(const id of JSON.parse(run("JSON.stringify(Object.keys(CARDS).filter(id=>WORLDS[5].strong.some(foe=>foe.id===CARDS[id].from)||CARDS[id].boss==='yeti'))"))){
    run(`board=structuredClone(QUIET);board[5][5]=board[7][7]='S';board[3][3]='N';enemy.hp=900;player.hp=100;player.mp=player.maxMp=99;pShield=0`);
    assert.ok(run(`CARDS.${id}.text(CARDS.${id}.v[0]).length`)>10);
    await run(`CARDS.${id}.play(CARDS.${id}.v[0],newCard('${id}'))`);
    assert.ok(run('enemy.hp<900||player.hp>100||pShield>0||!board.flat().filter(tile=>tile==="S").length||whiteGems()>1'),id);
  }
});
