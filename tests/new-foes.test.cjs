// The foes that brought every world to eight normal and five stronger ones.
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


// Starts a fight with round numbers on the quiet board.
async function meet(id,number,setup=''){
  const run=fight();
  run(`world=${number};spawnEnemy('basic',0,'${id}');Object.assign(enemy,{hp:1000,maxHp:1000,atk:100,timer:9});
    player.hp=player.maxHp=500;player.gold=0;hand=[];drawPile=[];discardPile=[];board=structuredClone(QUIET);squares={};${setup};enemy.onStart?.()`);
  return run;
}
const group=(color,count)=>`{color:'${color}',cells:Array(${count}).fill([0,0])}`;
const clear=(color,count,cells='[]')=>`enemy.onClear({tally:{${color}:${count}},groups:[${group(color,count)}],cells:${cells},marks:{}})`;
const strike='Math.round(enemy.attack(enemy.atk))';
const LINE=`board[0]=['Y','R','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R';board[1][1]='Y';`;

test('every second spider bite costs one move on the next turn only, and a blocked bite costs none',async()=>{
  const run=await meet('cave_spider',1);
  run('player.hp=player.maxHp=900;enemy.turns=enemy.timer=2');
  await run('enemyTurn()');
  run('startPlayerTurn()');
  assert.equal(run('movesLeft'),3);
  await run('enemyTurn()');
  run('startPlayerTurn()');
  assert.equal(run('movesLeft'),2);
  await run('enemyTurn()');
  run('startPlayerTurn()');
  assert.equal(run('movesLeft'),3);
  await run('pShield=999;enemyTurn()');
  run('startPlayerTurn()');
  assert.equal(run('movesLeft'),3);
});

test('a kobold trap hurts once when its gem is cleared',async()=>{
  const run=await meet('kobold',1);
  assert.equal(run('Object.keys(squares).length'),3);
  run(`squares={};${LINE}coverSquares('trap',[[0,1],[8,8]])`);
  await run('doSwap(0,0,1,0)');
  assert.equal(run('player.hp+":"+Object.keys(squares).join()'),'488:8,8');
  run('for(let n=0;n<9;n++)enemy.onTurn()');
  assert.equal(run('Object.keys(squares).length'),6);
});

test('the jelly cube soaks up one hit a turn',async()=>{
  const run=await meet('jelly_cube',1);
  assert.equal(run('dealEnemyDmg(40);dealEnemyDmg(40);enemy.hp'),950);
  assert.equal(run('enemy.onTurn();dealEnemyDmg(40);enemy.hp'),940);
});

test('the gnoll gets angrier with every move without red',async()=>{
  const run=await meet('gnoll',1);
  run(`${clear('B',3)};enemy.onMove();enemy.onMove()`);
  assert.equal(run(strike),124);
  run(`${clear('R',3)};enemy.onMove()`);
  assert.equal(run(strike),100);
});

test('ants never bite: each burning gem adds to the hit, and the fire spreads past the usual limit',async()=>{
  const run=await meet('fire_ants',2);
  run("board=structuredClone(QUIET);board[5][5]+='*';enemy.atk=6;enemy.turns=enemy.timer=2;player.hp=500");
  assert.equal(run('attackPart(enemy.attack(enemy.atk))'),3);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),497,'new fire does not hurt yet');
  assert.equal(run('burningGems().length'),2);
  assert.ok(run('burningGems().every(([r,c])=>Math.abs(r-5)+Math.abs(c-5)<=1)'));
  run('startPlayerTurn()');
  assert.equal(run('attackPart(enemy.attack(enemy.atk))'),6,'the number on screen counts it');
  run('for(let n=0;n<40;n++)spreadFire(3,ANT_FIRES)');
  assert.equal(run('burningGems().length'),run('ANT_FIRES'));
});

test('the monkey lights rocks, and a burning rock breaks when gems beside it clear',async()=>{
  const run=await meet('cinder_monkey',2);
  assert.equal(run('hotCoals().length'),0);
  run("board=structuredClone(QUIET);board[7][7]='S';enemy.onTurn()");
  assert.equal(run('hotCoals().join()'),'7,7','it takes a rock that is there');
  const health=run('player.hp');
  run('for(let n=0;n<9;n++)enemy.onTurn()');
  assert.equal(run('hotCoals().length'),run('COAL_LIMIT'));
  assert.ok(run('player.hp')<health);
  run(`board=structuredClone(QUIET);${LINE}board[1][1]={special:'hot_coal',type:'R',counter:1}`);
  await run('doSwap(0,0,1,0)');
  assert.equal(run('hotCoals().length'),0);
});

test('blue gems cool the toad until it attacks',async()=>{
  const run=await meet('steam_toad',2);
  run(clear('B',5));
  assert.equal(run(strike),60);
  run(clear('B',50));
  assert.equal(run(strike),40);
  assert.equal(run(`enemy.onAttack();${strike}`),100);
});

test('the anchor holds one column until three of its gems are cleared',async()=>{
  const run=await meet('rusty_diver',3);
  run('enemy.onTurn()');
  assert.equal(run('Object.keys(squares).length'),12);
  assert.equal(run('new Set(Object.keys(squares).map(key=>key.split(",")[1])).size'),1);
  assert.ok(run('Object.keys(squares).every(key=>isHeld(...key.split(",").map(Number)))'));
  run(`var column=Number(Object.keys(squares)[0].split(',')[1]);clearPieces([[0,column],[1,column]]);${clear('R',3)}`);
  assert.equal(run('Object.keys(squares).length'),12);
  run(`clearPieces([[2,column]]);${clear('R',3)}`);
  assert.equal(run('Object.keys(squares).length'),0);
});

test('yellow gems open the clam and its attack shuts it',async()=>{
  const run=await meet('giant_clam',3);
  assert.equal(run('dealEnemyDmg(100);enemy.hp'),950);
  assert.equal(run(`${clear('Y',5)};dealEnemyDmg(100);enemy.hp`),820);
  assert.equal(run('enemy.onAttack();dealEnemyDmg(100);enemy.hp'),770);
});

test('the swordfish attacks more often without a group of four',async()=>{
  const run=await meet('swordfish',3);
  const attacks=async big=>{
    let count=0;
    run('enemy.timer=enemy.turns;player.hp=player.maxHp=9999');
    for(let turn=0;turn<6;turn++){
      const before=run('player.hp');
      if(big)run(clear('R',4));
      await run('enemyTurn()');
      if(run('player.hp')<before)count++;
    }
    return count;
  };
  assert.equal(await attacks(true),4);
  assert.equal(await attacks(false),6);
});

test('the pixie trades two whole colors every second turn and makes no match',async()=>{
  const run=await meet('mischief_pixie',4);
  run("enemy.trade=['R','B'];board[3][3]='W';enemy.turnsAlive=1;enemy.onTurn()");
  assert.equal(run('board[0][0]'),'R');
  const count=color=>run(`board.flat().filter(tile=>tile==='${color}').length`);
  const [red,blue]=[count('R'),count('B')];
  run('enemy.turnsAlive=2;enemy.onTurn()');
  assert.deepEqual([count('R'),count('B')],[blue,red]);
  assert.equal(run('board[0][0]+findMatches().length'),'B0');
});

test('one hit takes at most a seventh of the beetle',async()=>{
  const run=await meet('bark_beetle',4);
  assert.equal(run('dealEnemyDmg(700);dealEnemyDmg(30);enemy.hp'),827);
});

test('the magpie hits harder for each card in hand',async()=>{
  const run=await meet('magpie',4);
  assert.equal(run(strike),100);
  assert.equal(run(`hand=randomCards(3);${strike}`),136);
});

test('the hare pays what is left in its sack, once',async()=>{
  const run=await meet('snow_hare',5);
  run('enemy.onTurn();enemy.onTurn();enemy.hp=0;checkEnemyDead();checkEnemyDead()');
  assert.equal(run('player.gold+":"+transitioning'),'24:true');
});

test('lemmings push columns down without making a match or losing a gem',async()=>{
  const run=await meet('lemmings',5);
  for(let turn=0;turn<30;turn++){
    const before=run('board.flat().sort().join("")');
    run('enemy.onTurn()');
    assert.equal(run('findMatches().length'),0);
    assert.equal(run('board.flat().sort().join("")'),before);
  }
  run('board=structuredClone(QUIET);var moved=dropColumn()');
  assert.equal(run('board[0][moved]===QUIET[11][moved]&&board[5][moved]===QUIET[4][moved]'),true);
});

test('a fully blocked charge dazes the ox until its next attack',async()=>{
  const run=await meet('musk_ox',5);
  await run('pShield=50;enemy.timer=2;enemyTurn()');
  assert.equal(run('dealEnemyDmg(100);enemy.hp'),850);
  await run('enemy.timer=2;enemyTurn()');
  assert.equal(run('dealEnemyDmg(100);enemy.hp'),750);
});

test('each cleared group scares some nippers away until your next turn',async()=>{
  const run=await meet('nippers',6);
  run(`${clear('R',3)};${clear('B',3)}`);
  assert.equal(run(strike),80);
  assert.equal(run(`enemy.onYourTurn();${strike}`),100);
});

test('breaking the nest makes its mother angry for good, and she builds another',async()=>{
  const run=await meet('nest_mother',6);
  const nests=()=>run("board.flat().filter(tile=>tile?.special==='dino_nest').length");
  assert.equal(nests(),1);
  run(`board=structuredClone(QUIET);${LINE}board[1][1]={special:'dino_nest',type:'Y',counter:1}`);
  await run('doSwap(0,0,1,0)');
  assert.equal(nests()+':'+run(strike),'0:125');
  run('enemy.onTurn()');
  assert.equal(nests(),1);
});

test('the sailback heals unless its color was cleared',async()=>{
  const run=await meet('sailback',6);
  run("enemy.hp=500;enemy.glow='R';enemy.onTurn()");
  assert.equal(run('enemy.hp'),580);
  assert.notEqual(run('enemy.glow'),'R');
  run(`enemy.glow='G';${clear('G',3)};enemy.onTurn()`);
  assert.equal(run('enemy.hp'),580);
});

test('the doll gives pain back, at most a third of a hit',async()=>{
  const run=await meet('spiteful_doll',7);
  run('dealEnemyDmg(150);enemy.onTurn()');
  assert.equal(run('player.hp'),485);
  run('dealEnemyDmg(600);enemy.onTurn();enemy.onTurn()');
  assert.equal(run('player.hp'),455);
});

test('three big groups break the gargoyle open',async()=>{
  const run=await meet('manor_gargoyle',7);
  assert.equal(run('dealEnemyDmg(100);enemy.hp'),955);
  run(`${clear('R',3)};${clear('R',4)};${clear('B',5)};${clear('G',4)}`);
  assert.equal(run('dealEnemyDmg(100);enemy.hp'),835);
});

test('buried cards make the digger stronger and all come back with a purple group',async()=>{
  const run=await meet('grave_digger',7);
  run('drawPile=randomCards(3);enemy.onTurn();enemy.onTurn()');
  assert.equal(run(`drawPile.length+':'+${strike}`),'1:116');
  run(clear('P',3));
  assert.equal(run(`drawPile.length+':'+${strike}`),'3:100');
});

test('the tumbler flips the board and what covers it, with no new match',async()=>{
  const run=await meet('zero_tumbler',8,"");
  run("coverSquares('ice',[[0,3]]);board[2][2]='S';enemy.turnsAlive=1;enemy.onTurn()");
  assert.equal(run('board[2][2]'),'S');
  run('enemy.turnsAlive=2;enemy.onTurn()');
  assert.equal(run('board[9][2]+Object.keys(squares).join()+findMatches().length'),'S11,30');
});

test('the probe learns from every card played until it attacks',async()=>{
  const run=await meet('scout_probe',8);
  run("player.mp=player.maxMp=99;hand=[newCard('daggers'),newCard('daggers')];movesLeft=3");
  await run('playCard(hand[0])');
  await run('playCard(hand[0])');
  assert.equal(run(strike),140);
  assert.equal(run(`enemy.onAttack();${strike}`),100);
});

test('the Hour Eater wins back half of its loss every third turn, unless its clock is stopped',async()=>{
  const run=await meet('hour_eater',8);
  run('dealEnemyDmg(400);enemy.onTurn();enemy.onTurn()');
  assert.equal(run('enemy.hp'),600);
  run('enemy.onTurn()');
  assert.equal(run('enemy.hp'),800);
  run(`dealEnemyDmg(200);${clear('R',5)};enemy.onTurn();enemy.onTurn();enemy.onTurn()`);
  assert.equal(run('enemy.hp'),600);
});
