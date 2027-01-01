// What the files in src/worlds/ can use: foe rules, gem marks, covers and special tiles.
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
    setTurn=()=>{};gameDelay=()=>{};sleep=async()=>{};randGem=()=>'S';
    startGame('warlord',1);spawnEnemy('basic',0,'slime');
    Object.assign(enemy,{hp:900,maxHp:900,atk:10,timer:9,feedsOn:''},${foe});
    player.hp=player.maxHp=100;pShield=0;squares={};movesLeft=3;resolving=transitioning=false;
    board=structuredClone(QUIET);`);
  return run;
}

test('all eight worlds are complete and every foe is one of a kind',()=>{
  const run=fight();
  assert.equal(run('Object.keys(WORLDS).length===LAST_WORLD&&DAILY_LEVEL.length===LAST_WORLD'),true);
  const ids=JSON.parse(run('JSON.stringify(allFoes().map(foe=>foe.id))'));
  assert.equal(new Set(ids).size,ids.length);
  for(let number=1;number<=8;number++){
    assert.ok(run(`WORLDS[${number}].name&&WORLDS[${number}].cave&&WORLDS[${number}].strength>0&&bossForWorld(${number}).isBoss`));
    assert.ok(run(`WORLDS[${number}].basic.length>=8&&WORLDS[${number}].strong.length>=5`),`World ${number} needs 8 normal and 5 stronger foes of its own`);
  }
  assert.ok(run('allFoes().every(foe=>foe.maxHp>0&&foe.atk>0&&foe.turns>0&&foe.gold>0&&foe.xp>0&&(foe.tip||NODE_MECHANIC_TIPS[foe.type]))'));
});

test('every foe outside the shared picture has its own, named in a world css file',()=>{
  const run=fight();
  const css=Array.from({length:8},(_,i)=>read(`styles/world-${i+1}.css`)).join('');
  for(const id of JSON.parse(run('JSON.stringify(allFoes().filter(hasOwnPicture).map(foe=>foe.id))'))){
    assert.ok(css.includes(`[data-enemy=${id}]{--face:url(foes/${id}.webp)}`),`${id} needs a line for its picture`);
    assert.ok(fs.existsSync(path.join(root,`styles/foes/${id}.webp`)),`styles/foes/${id}.webp is missing`);
  }
});

test('World 1 has no vampire or fish, and a moved foe is still found by a saved run',()=>{
  const run=fight();
  assert.equal(run("[...WORLDS[1].basic,...WORLDS[1].strong].some(foe=>foe.id==='vampire'||foe.id==='fish')"),false);
  assert.equal(run("bossForWorld(1).id"),'dragon');
  assert.equal(run("spawnEnemy('strong',5,'vampire');enemy.id"),'vampire');
});

test('foe rules run in a fight',async()=>{
  const run=fight(`{turns:2,timer:2,onTurn(){log.push('turn');},attack:damage=>damage*2,onHit(damage){log.push('hit '+damage);},
    onAttack(damage){log.push('attack '+damage);},hurt:damage=>damage/2,
    onClear({tally,cells}){log.push('clear '+tally.R+' '+cells.length);},onMove(){log.push('move');},
    onDeath(){if(this.rose)return false;this.rose=true;this.hp=50;return true;}}`);
  await run('enemyTurn()');
  assert.equal(run('log.join()'),'turn,hit 10,attack 10');
  assert.equal(run('player.hp'),90);
  assert.equal(run('dealEnemyDmg(40);enemy.hp'),880);
  await run(`log=[];board[0]=['Y','R','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R';board[1][1]='Y';doSwap(0,0,1,0)`);
  assert.equal(run('log.join()'),'clear 3 3,move');
  assert.equal(run('enemy.hp=0;checkEnemyDead();transitioning+":"+enemy.hp'),'false:50');
  assert.equal(run('enemy.hp=0;checkEnemyDead();transitioning'),true);
});

test('a marked gem matches as its color, falls with its mark and reports when it clears',async()=>{
  const run=fight(`{onClear({marks}){log.push(marks['*']);}}`);
  run(`GEM_MARKS['*']={id:'burning',cleared(r,c){log.push(r+','+c);}};board[0]=['Y','R*','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='r*';board[1][1]='Y'`);
  assert.equal(run("baseGem('r*')+isCharged('r*')+isCharged('R*')"),'Rtruefalse');
  await run('doSwap(0,0,1,0)');
  assert.deepEqual(JSON.parse(run('JSON.stringify(log)')).sort(),['0,0','0,1',2].sort());
  run("board[5][5]='G*';board[6][5]=null;dropGems()");
  assert.equal(run('board[6][5]'),'G*');
  assert.equal(run("markGems('*',4).length"),4);
});

test('a held gem cannot be moved or hinted, but still matches in place',async()=>{
  const run=fight();
  run(`COVERS.vine={held:true,cleared(r,c,square){log.push(square.count);}};
    board[0]=['Y','R','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R';board[1][1]='Y'`);
  run("coverSquares('vine',[[1,0]]);clickGem(1,0)");
  assert.equal(run('selected'),null);
  assert.equal(run('canSlide([1,0])'),false);
  assert.ok(!JSON.parse(run('JSON.stringify(findHint())')||'[]')?.some(([r,c])=>r===1&&c===0));
  run("squares={};coverSquares('vine',[[0,1]],2)");
  await run('doSwap(0,0,1,0)');
  assert.equal(run("squares['0,1'].count+':'+log.join()"),'1:1');
  assert.equal(run("clearPieces([[0,1]]);Object.keys(squares).length"),0);
});

test('a board locked by covers lets go of them, so there is always a move',()=>{
  const run=fight();
  run(`COVERS.vine={held:true};randGem=()=>pickOne(['R','B','G','Y','P']);
    coverSquares('vine',board.flatMap((row,r)=>row.map((_,c)=>[r,c])))`);
  assert.equal(run('checkForDeadBoard()'),true);
  assert.equal(run('Object.keys(squares).length===0&&hasLegalSwap(1)'),true);
});

test('special tiles crack beside a match or land on the last row',async()=>{
  const run=fight();
  run(`TILES.meteor={icon:'x',name:'Meteor',tip:'x',cracked(count){log.push('cracked '+count);},landed(c){log.push('landed '+c);}};
    board[0]=['Y','R','R','G','B','P','Y','R','B','G','P','Y'];board[1][0]='R';board[1][1]={special:'meteor',type:'R',counter:1}`);
  await run('doSwap(0,0,1,0)');
  assert.equal(run('log.join()'),'cracked 1');
  run("log=[];board[11][3]={special:'meteor',type:'R',counter:2};checkEggsAtBottom()");
  assert.equal(run('log.join()+board[11][3]'),'landed 3null');
});
