// The special rules of the foes, the boss and the cards of World 6.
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

// A real fight in World 6 on a quiet board, with round numbers.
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
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};lessDamage=Math.round;
    startGame('warlord',1);world=6;spawnEnemy('basic',0,'${id}');
    Object.assign(enemy,{hp:1000,maxHp:1000,atk:100});
    player.hp=player.maxHp=1000;pShield=0;squares={};movesLeft=3;resolving=transitioning=false;combo=0;
    board=structuredClone(QUIET);enemy.onStart?.();
    const group=(size,color='B')=>({groups:[{color,cells:Array.from({length:size},(_,i)=>[0,i])}],tally:{[color]:size},cells:[],marks:{}});`);
  return run;
}

test('World 6 has its own boss and enough foes to borrow none',()=>{
  const run=fight('tyrant');
  assert.equal(run("bossForWorld(6).id"),'tyrant');
  for(const kind of ['basic','strong'])assert.ok(run(`foesFor(6,'${kind}').length>=5&&foesFor(6,'${kind}').every(foe=>WORLDS[6]['${kind}'].includes(foe))`));
  assert.ok(run("WORLDS[6].strong.every(foe=>CARDS[foe.card]&&ITEMS[foe.loot])"));
});

test('Razor Raptor gathers a pack, and a group of 5 scares one away',async()=>{
  const run=fight('razor_raptor');
  await run('enemyTurn()');
  assert.equal(run('enemy.pack'),0);
  await run('enemyTurn()');
  assert.equal(run('enemy.pack+":"+player.hp'),'1:890');
  for(let turn=0;turn<10;turn++)await run('player.hp=1000;enemyTurn()');
  assert.equal(run('enemy.pack'),3);
  run('enemy.onClear(group(4))');
  assert.equal(run('enemy.pack'),3);
  run('enemy.onClear(group(5))');
  assert.equal(run('enemy.pack'),2);
});

test('Dome Basher loses speed for each big group and gets it back after a hit',async()=>{
  const run=fight('dome_basher');
  run('enemy.timer=1');
  assert.equal(run('Math.round(enemy.attack(100))'),140);
  run('for(let i=0;i<9;i++)enemy.onClear(group(4));enemy.onClear(group(3))');
  assert.equal(run('Math.round(enemy.attack(100))'),60);
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+enemy.dazed'),'970:0');
});

test('Fern Longneck eats green gems and heals, and goes hungry without them',async()=>{
  const run=fight('fern_longneck');
  run("enemy.hp=500;enemy.timer=9;const green=()=>board.flat().filter(gem=>gem==='G').length;const before=green()");
  await run('enemyTurn()');
  assert.equal(run('before-green()'),3);
  assert.equal(run('enemy.hp'),545);
  assert.equal(run('findMatches().length'),0,'eating never makes a line');
  run("board=board.map(row=>row.map(gem=>gem==='G'?'S':gem))");
  await run('enemyTurn()');
  assert.equal(run('enemy.hp'),545);
});

test('Crested Spitter poisons for each venom gem left, then spits again',async()=>{
  const run=fight('crested_spitter');
  assert.equal(run('venomGems().length'),2);
  run("const [r,c]=venomGems()[0];board[r][c]=board[r][c].charAt(0);enemy.timer=1");
  await run('enemyTurn()');
  assert.equal(run('playerPoison'),1);
  assert.equal(run('venomGems().length'),2);
  assert.ok(run("board.flat().every(gem=>gem.length<=2)"));
});

test('Cliff Swooper drops a card on the used pile every second time it hurts you',async()=>{
  const run=fight('cliff_swooper');
  run("hand=[newCard('heavy_strike')];drawPile=[];discardPile=[];enemy.timer=1;pShield=500;drawForTurn=()=>{}");
  await run('enemyTurn()');
  assert.equal(run('hand.length'),1);
  run('pShield=0');
  await run('enemyTurn()');
  assert.equal(run('hand.length'),1);
  await run('enemyTurn()');
  assert.equal(run('hand.length+":"+discardPile.length'),'0:1');
  run('enemy.timer=1');
  await run('enemyTurn()');
});

test('Spikeplate stabs once per move, and only when the move clears 3 gems',()=>{
  const run=fight('spikeplate');
  run('enemy.onClear(group(3));enemy.onClear(group(3))');
  assert.equal(run('player.hp'),993);
  run('enemy.onMove();enemy.onClear(group(4));enemy.onClear(group(3))');
  assert.equal(run('player.hp'),993);
});

test('Clubtail grows armor every turn unless a group of 5 cracked it',async()=>{
  const run=fight('clubtail');
  assert.equal(run('enemy.eShield+":"+enemy.maxEShield'),'80:80');
  run('enemy.eShield=0;enemy.timer=99');
  await run('enemyTurn()');
  assert.equal(run('enemy.eShield'),30);
  run('enemy.onClear(group(5))');
  await run('enemyTurn()');
  assert.equal(run('enemy.eShield'),30);
  await run('enemyTurn()');
  await run('enemyTurn()');
  assert.equal(run('enemy.eShield'),80);
});

test('Threehorn charges on every second attack until a big combo stops it',async()=>{
  const run=fight('threehorn');
  const hit=async()=>{run('player.hp=1000;enemy.timer=1');await run('enemyTurn()');return run('1000-player.hp');};
  assert.deepEqual([await hit(),await hit(),await hit(),await hit()],[50,85,50,85]);
  await hit();
  run('combo=3;enemy.onClear(group(4))');
  assert.equal(run('enemy.charging'),true);
  run('combo=4;enemy.onClear(group(4))');
  assert.deepEqual([await hit(),await hit()],[50,85],'a broken charge is a plain attack, then it charges again');
});

test('Scytheclaw cuts a third of the combo when it hurts you',async()=>{
  const run=fight('scytheclaw');
  run('combo=5.25;enemy.timer=1;pShield=500');
  await run('enemyTurn()');
  assert.equal(run('combo'),5.25);
  run('enemy.timer=1;pShield=0');
  await run('enemyTurn()');
  assert.equal(run('combo'),3);
});

test('Riverjaw hits harder for each quarter of health it lost',()=>{
  const run=fight('riverjaw');
  const at=hp=>run(`enemy.hp=${hp};Math.round(enemy.attack(100))`);
  assert.deepEqual([at(1000),at(751),at(750),at(500),at(250),at(1)],[100,100,120,140,160,160]);
});

test('Old Tyrant stomps on what is left of its shadow, between its bites',async()=>{
  const run=fight('tyrant');
  assert.equal(run('footprintSquares().length'),10);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),1000-60-50);
  assert.equal(run("board.flat().filter(gem=>gem==='S').length"),3);
  assert.equal(run('footprintSquares().length+enemy.status()'),'0');
  await run('enemyTurn()');
  assert.equal(run('player.hp'),1000-60-100);
  assert.equal(run('footprintSquares().length'),10);
});

test('Old Tyrant trips when 3 squares or fewer are left, and roars once at half health',async()=>{
  const run=fight('tyrant');
  run('clearPieces(footprintSquares().slice(0,7).map(key=>key.split(",").map(Number)));enemy.hp=500');
  assert.equal(run('footprintSquares().length'),3);
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+enemy.timer+":"+enemy.atk'),'1000:2:115');
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+enemy.atk'),'942:115');
});

test('the boss cards break armor and crush stones, but leave bombs and shard gems',async()=>{
  const run=fight('clubtail');
  run("player.mp=player.maxMp=50;hand=[newCard('crushing_jaws')]");
  await run('playCard(hand[0])');
  assert.equal(run('enemy.eShield+":"+(1000-enemy.hp)'),'0:125');
  run(`enemy.hp=1000;board=structuredClone(QUIET);board[5][5]='S';board[4][4]='K';board[6][6]='D';settleAfterPower=async()=>{};
    hand=[newCard('thunder_step')]`);
  await run("playCard(hand[0],{r:5,c:5,choice:0})");
  assert.equal(run('1000-enemy.hp'),70+35);
  assert.equal(run("board[4][4]+board[6][6]+board.flat().filter(gem=>gem===null).length"),'KD7');
});
