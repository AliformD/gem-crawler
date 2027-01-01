// The rules of the enemies in World 7, played with the real scripts.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));
const QUIET=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));

// 1000 health and 100 attack, on a board where nothing matches by itself.
function fight(id){
  const noop=()=>{};
  const element=()=>({style:{setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},appendChild:noop,append:noop,
    remove:noop,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],querySelector:()=>null});
  const context=vm.createContext({...require('./no-homes.cjs'),QUIET,document:{getElementById:element,createElement:element,body:element(),addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,Date});
  const run=code=>vm.runInContext(code,context);
  for(const file of rules)run(read(file));
  run(`renderAll=renderBoard=renderMap=renderHand=buildBPList=updateUI=updateBPUI=updateShardUI=flashPlayerHit=showShape=floatTxt=watchForStuck=updateComboBadge=
      playSound=cardEffect=restartHint=playClearEffects=matchEffect=shakeGem=checkAchievements=addLog=()=>{};
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};lessDamage=Math.round;randGem=()=>'S';
    startGame('warlord',7);spawnEnemy('strong',0,'${id}');
    Object.assign(enemy,{hp:1000,maxHp:1000,atk:100});
    player.hp=player.maxHp=1000;pShield=0;squares={};movesLeft=3;combo=0;resolving=transitioning=false;
    board=structuredClone(QUIET);
    // Swapping the first two rows of column 0 clears three gems of one color.
    var line=(color,length=3)=>{const other=color==='Y'?'B':'Y';for(let c=0;c<length;c++)board[0][c]=color;board[0][0]=other;board[1][0]=color;if(board[1][1]===other)board[1][1]='P';if(board[0][length]===color)board[0][length]='P';};
    var tiles=kind=>board.flat().filter(tile=>tile?.special===kind).length;`);
  return run;
}

test('World 7 has a boss and enough enemies of its own',()=>{
  const run=fight('zombie');
  assert.equal(run('bossForWorld(7).id'),'vampire');
  assert.ok(run('WORLDS[7].basic.length>=4&&WORLDS[7].strong.length>=4'));
  assert.equal(run("Object.values(CARDS).filter(card=>card.boss==='vampire'&&[1,2,3].includes(card.rarity)).length"),2);
  assert.ok(run("WORLDS[7].strong.every(foe=>CARDS[foe.card]?.from===foe.id&&!deckPool().includes(foe.card))"));
});

test('the zombie gets up once, unless the combo is 2 or more',()=>{
  let run=fight('zombie');
  run('enemy.hp=0;checkEnemyDead()');
  assert.equal(run('transitioning+":"+enemy.hp'),'false:350');
  run('enemy.hp=0;checkEnemyDead()');
  assert.equal(run('transitioning'),true);
  run=fight('zombie');
  run('combo=2;enemy.hp=0;checkEnemyDead()');
  assert.equal(run('transitioning'),true);
});

test('the mummy wraps gems, and clearing one hurts it but never beats it',()=>{
  const run=fight('mummy');
  run('enemy.turnsAlive=1;enemy.onTurn()');
  assert.equal(run('Object.keys(squares).length'),3);
  assert.equal(run('Object.keys(squares).every(key=>isHeld(...key.split(",").map(Number)))'),true);
  run('for(let i=0;i<9;i++)enemy.onTurn()');
  assert.equal(run('Object.keys(squares).length'),9);
  run('clearPieces([Object.keys(squares)[0].split(",").map(Number)])');
  assert.equal(run('enemy.hp'),970);
  run('enemy.hp=5;clearPieces([Object.keys(squares)[0].split(",").map(Number)])');
  assert.equal(run('enemy.hp'),1);
});

test('the ghost takes half damage every other turn',()=>{
  const run=fight('ghost');
  run('dealEnemyDmg(100);enemy.turnsAlive=1;dealEnemyDmg(100)');
  assert.equal(run('enemy.hp'),850);
});

test('white gems burn the young vampire',async()=>{
  const run=fight('young_vampire');
  await run("line('N');doSwap(0,0,1,0)");
  assert.equal(run('enemy.hp'),964);
});

test('the crows take charge from board powers, never below zero',()=>{
  const run=fight('scarecrow');
  run('for(const id of Object.keys(bpCharges))bpCharges[id]=1;bpCharges.smash=5;enemy.turnsAlive=1;enemy.onTurn()');
  assert.equal(run('bpCharges.smash'),5);
  run('enemy.turnsAlive=2;enemy.onTurn()');
  assert.equal(run('bpCharges.smash+":"+bpCharges.recolor'),'2:0');
});

test('the giant doubles a charged attack, and a big blue group stops it',async()=>{
  const run=fight('stitched_giant');
  run('for(let i=0;i<3;i++)enemy.onTurn()');
  assert.equal(run('enemy.attack(100)'),200);
  await run("line('B',3);doSwap(0,0,1,0)");
  assert.equal(run('enemy.charge'),3);
  run('board=structuredClone(QUIET);movesLeft=3');
  await run("line('B',4);doSwap(0,0,1,0)");
  assert.equal(run('enemy.charge'),0);
  run('enemy.charge=3;enemy.onAttack(0)');
  assert.equal(run('enemy.charge'),0);
});

test('the werewolf changes after each attack, so the number on screen is right',async()=>{
  const run=fight('werewolf');
  run('dealEnemyDmg(100);enemy.timer=1');
  assert.equal(run('enemy.hp'),900);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),967);
  run('dealEnemyDmg(100);enemy.timer=1');
  assert.equal(run('enemy.hp'),770);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),899);
});

test('the pumpkin goes off after three turns unless it is broken',()=>{
  const run=fight('headless_rider');
  run('enemy.turnsAlive=1;enemy.onTurn()');
  assert.equal(run("tiles('manor_pumpkin')+':'+enemy.fuse"),'1:3');
  run('enemy.onTurn();enemy.onTurn()');
  assert.equal(run('player.hp'),1000);
  run('enemy.onTurn()');
  assert.equal(run("player.hp+':'+tiles('manor_pumpkin')"),'940:0');
});

test('masks make the phantom stronger and lift when a gem beside them clears',async()=>{
  const run=fight('phantom');
  run("for(const row of board)row.forEach((tile,c)=>{if(typeof tile==='string'&&tile.charAt(1)==='?')row[c]=withoutMark(tile);})");
  run('enemy.onAttack()');
  assert.equal(run("markedWith('?').length"),3);
  run('enemy.onAttack()');
  assert.equal(run("markedWith('?').length"),6);
  assert.equal(Math.round(run('enemy.attack(100)')),136);
  run("board=structuredClone(QUIET);board[1][2]+='?';board[9][9]+='?'");
  await run("line('G');doSwap(0,0,1,0)");
  assert.equal(run("markedWith('?').length"),1);
});

test('the mirror punishes the same color twice in a row, and only for moves',async()=>{
  const run=fight('haunted_mirror');
  await run("line('R');doSwap(0,0,1,0)");
  assert.equal(run('enemy.shown+player.hp'),'R1000');
  await run("board=structuredClone(QUIET);line('R');doSwap(0,0,1,0)");
  assert.equal(run('player.hp'),980);
  await run("board=structuredClone(QUIET);board[0]=['R','R','R','G','B','P','Y','R','B','G','P','Y'];resolveMatches(findMatchGroups(),1)");
  assert.equal(run('player.hp'),980);
});

test('the Vampire Lord rises once for each coffin, and breaking them ends it',async()=>{
  const run=fight('vampire');
  run('enemy.onStart()');
  assert.equal(run("tiles('manor_coffin')"),3);
  run('enemy.hp=0;checkEnemyDead()');
  assert.equal(run("transitioning+':'+enemy.hp+':'+tiles('manor_coffin')"),'false:200:2');
  run('enemy.turnsAlive=8;enemy.onTurn();enemy.turnsAlive=16;enemy.onTurn()');
  assert.equal(run("tiles('manor_coffin')"),3,'never more than three');
  run("board=structuredClone(QUIET);line('Y');board[1][1]={special:'manor_coffin',type:'P',counter:1};enemy.hp=900");
  await run('doSwap(0,0,1,0)');
  assert.equal(run("enemy.hp+':'+tiles('manor_coffin')"),'860:0');
  run('enemy.hp=0;checkEnemyDead()');
  assert.equal(run('transitioning'),true);
});

test('the new cards do what they say',async()=>{
  const run=fight('zombie');
  const use=(id,target)=>run(`player.mp=player.maxMp=99;hand=[newCard('${id}')];playCard(hand[0]${target?','+target:''})`);
  await use('coffin_rest');
  run('player.hp=499');
  await use('coffin_rest');
  assert.equal(run('player.hp'),569);
  await use('storm_heart');
  assert.equal(run('enemy.hp'),910);
  run('lastClear={B:3}');
  await use('storm_heart');
  assert.equal(run('enemy.hp'),730);
  await use('moon_howl');
  assert.equal(run('movesLeft+":"+combo'),'4:1');
  run('combo=0;enemy.hp=1000;board=board.map(row=>row.map(()=>"R"));board[0][0]=board[5][5]="P";for(let c=1;c<9;c++)board[7][c]="p"');
  await use('night_swarm');
  assert.equal(run('enemy.hp'),940);
  await use('final_act');
  assert.equal(run('enemy.weakenTurns'),2);
  await use('mirror_image');
  assert.equal(run('pShield'),60);
  run("board=structuredClone(QUIET);board[4][4]={special:'manor_coffin',type:'P',counter:3};enemy.hp=1000;settleAfterPower=async()=>{}");
  await use('grave_lantern','{r:4,c:4}');
  assert.equal(run('board.flat().filter(tile=>tile===null).length+":"+enemy.hp'),'8:905');
});
