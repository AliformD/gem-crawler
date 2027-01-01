// The rules of the foes in src/worlds/world-2.js.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

function fight(id,changes='{}'){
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
    startGame('warlord',2);spawnEnemy('basic',0,'${id}');
    Object.assign(enemy,{hp:900,maxHp:1000,atk:10,timer:9},${changes});
    player.hp=player.maxHp=100;player.mp=20;pShield=0;squares={};movesLeft=3;resolving=transitioning=false;
    board=structuredClone(QUIET);`);
  return run;
}
const LINE="board[0]=['Y','R*','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R*';board[1][1]='Y'";

test('a new fire waits a turn, then costs health until its gem is cleared',async()=>{
  const run=fight('phoenix');
  await run('enemyTurn()');
  assert.equal(run('burningGems().length+":"+player.hp'),'2:100');
  await run('enemyTurn()');
  assert.equal(run('burningGems().length+":"+player.hp'),'4:96');
  const other=fight('ember_newt');
  other(LINE);
  await other('doSwap(0,0,1,0)');
  assert.equal(other('burningGems().length'),0);
});
test('there is a limit to the burning gems on the board',async()=>{
  const run=fight('phoenix');
  run('player.hp=player.maxHp=9999');
  for(let turn=0;turn<9;turn++)await run('enemyTurn()');
  assert.equal(run('burningGems().length'),run('BURN_LIMIT'));
});
test('Lava Crab grows its shell back, but never past full',async()=>{
  const run=fight('lava_crab','{turns:2,timer:2,eShield:10}');
  await run('enemyTurn()');
  assert.equal(run('enemy.eShield'),23);
  await run('enemyTurn()');
  assert.equal(run('enemy.eShield'),25);
});
test('a gem lit by the Ember Newt turns into a bomb after two more turns, unless it is cleared',async()=>{
  const run=fight('ember_newt');
  const bombs=()=>run("board.flat().filter(tile=>tile==='K').length");
  await run('enemyTurn()');
  assert.equal(run('burningGems().length+":"+player.hp')+':'+bombs(),'1:100:0');
  await run('enemyTurn()');
  assert.equal(run('burningGems().length+":"+player.hp')+':'+bombs(),'2:98:0');
  await run('enemyTurn()');
  assert.equal(run('burningGems().length')+':'+bombs(),'2:1');
  run('player.hp=player.maxHp=9999');
  for(let turn=0;turn<12;turn++)await run('enemyTurn()');
  assert.equal(bombs(),run('BOMB_LIMIT'));
  const other=fight('ember_newt');
  other(LINE.replaceAll('*','-'));
  await other('doSwap(0,0,1,0)');
  assert.equal(other('burningGems().length'),0);
});
test('Cinder Finch rests a turn, then attacks twice, and lights nothing',async()=>{
  const run=fight('cinder_finch','{timer:4}');
  assert.equal(run('attackRate(enemy)'),'twice every 2 turns');
  const left=[];
  for(let turn=0;turn<4;turn++){await run('enemyTurn()');left.push(run('player.hp'));}
  assert.deepEqual(left,[100,90,90,80]);
  assert.equal(run('burningGems().length'),0);
});
test('Ash Iguana heals from fires and Cinder Imp sets one after each move',async()=>{
  const run=fight('ash_iguana');
  run("markGems('*',3)");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),960);
  const imp=fight('cinder_imp');
  imp(LINE.replaceAll('*',''));
  await imp('doSwap(0,0,1,0)');
  assert.equal(imp('burningGems().length'),1);
  imp('for(let n=0;n<9;n++)enemy.onMove()');
  assert.equal(imp('burningGems().length'),imp('IMP_FIRES'));
});
test('Hell Hound hits harder for each fire',()=>{
  const run=fight('hell_hound');
  run("markGems('*',5)");
  assert.equal(run('Math.round(enemy.attack(100))'),120);
});
test('Magma Golem cools fires into stone every second turn',async()=>{
  const run=fight('magma_golem');
  const stones=()=>run("board.flat().filter(tile=>tile==='S').length");
  await run('enemyTurn()');
  assert.equal(stones(),0);
  await run('enemyTurn()');
  assert.equal(stones()+':'+run('burningGems().length'),'3:3');
});
test('Phoenix rises once, and only while a gem burns',()=>{
  const run=fight('phoenix');
  assert.equal(run('enemy.hp=0;checkEnemyDead();transitioning'),true);
  run("transitioning=false;markGems('*',2);checkEnemyDead()");
  assert.equal(run('transitioning+":"+enemy.hp+":"+burningGems().length'),'false:350:0');
  assert.equal(run("markGems('*',2);enemy.hp=0;checkEnemyDead();transitioning"),true);
});
test('Flame Genie turns gems red, and red gems burn mana',async()=>{
  const run=fight('fire_genie');
  const reds=()=>run("board.flat().filter(tile=>baseGem(tile)==='R').length");
  const before=reds();
  await run('enemyTurn()');
  assert.ok(reds()>before&&reds()<=before+3);
  assert.equal(run('player.mp+":"+player.hp+":"+findMatches().length'),'20:100:0');
  run("board=structuredClone(QUIET);"+LINE.replaceAll('*',''));
  await run('doSwap(0,0,1,0)');
  assert.equal(run('player.mp'),11);
  run('enemy.onClear({tally:{R:9}})');
  assert.equal(run('player.mp'),0);
});
test('Forge Giant hits harder every second time, unless a group of 5 stops it',async()=>{
  const run=fight('forge_giant','{turns:2,timer:2}');
  await run('enemyTurn()');
  assert.equal(run('player.hp'),95);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),86);
  await run('enemyTurn()');
  assert.equal(run('enemy.heavy'),true);
  run('enemy.onClear({groups:[{cells:[1,2,3,4]}]})');
  assert.equal(run('enemy.heavy'),true);
  run('enemy.onClear({groups:[{cells:[1,2,3,4,5]}]})');
  assert.equal(run('enemy.heavy'),false);
});
test('lava rises from the bottom, cools where gems clear and erupts above row 5',async()=>{
  const run=fight('basalt_king');
  await run('enemyTurn()');
  assert.equal(run('lavaCells().every(([r])=>r===11)&&lavaCells().length===LAVA_FLOW'),true);
  assert.equal(run('player.hp'),100);
  run('clearPieces(lavaCells().slice(0,3))');
  assert.equal(run('lavaCells().length===LAVA_FLOW-3'),true);
  run("board.forEach((row,r)=>{if(r>6)coverSquares('lava',row.map((_,c)=>[r,c]));});player.hp=100");
  await run('enemyTurn()');
  assert.equal(run('lavaCells().length'),0);
  assert.equal(run("board.flat().filter(tile=>tile==='S').length"),4);
  assert.equal(run('player.hp'),100-20-6);
});
test('every rare card of this world can be played',async()=>{
  const run=fight('ember_newt','{hp:900}');
  for(const id of ['hound_bite','magma_plate','phoenix_plume','genie_favor','forge_hammer']){
    run(`player.mp=player.maxMp=60;player.hp=20;transitioning=resolving=false;movesLeft=3;hand=[newCard('${id}')]`);
    await run('playCard(hand[0])');
    assert.ok(run('player.mp')<60,id);
  }
  assert.ok(run('enemy.hp')<900);
});
