'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const lessons=()=>{
  const run=game();
  run(`var waves=[];
    const reallyResolve=resolveMatches;
    resolveMatches=async(groups,depth)=>{
      if(groups.length)waves.push(groups.map(group=>group.color+group.cells.length).join('+'));
      return reallyResolve(groups,depth);
    };
    randGem=()=>{throw Error('A lesson ran out of waiting gems');};
    async function playBoard(name,luck){
      const {rows,above,swap}=LESSON_BOARDS[name];
      waves=[];
      board=rows.map(row=>[...row]);
      waitingGems=board[0].map((_,c)=>above.map(row=>row[c]));
      dice={place:name,luck:()=>luck,gems:()=>luck};
      movesLeft=3;combo=0;resolving=transitioning=false;enemy.hp=enemy.maxHp=99999;
      const clean=!findMatches().length;
      const problems=[];
      const error=console.error;
      console.error=(...words)=>problems.push(words.join(' '));
      await doSwap(...swap[0],...swap[1]);
      console.error=error;
      return JSON.stringify({clean,problems,waves:waves.join(' '),moves:movesLeft,legal:hasLegalSwap(1),left:board.flat().join('')});
    }`);
  return run;
};

test('every tutorial board clears exactly what the lesson says, whatever the luck', async () => {
  const run=lessons();
  for(const name of JSON.parse(run('JSON.stringify(Object.keys(LESSON_BOARDS))'))){
    const board=JSON.parse(run(`JSON.stringify(LESSON_BOARDS.${name})`));
    assert.ok(board.rows.length===12&&[...board.rows,...board.above].every(row=>/^[RGBYPNWSKD]{12}$/.test(row)),name);
    for(const luck of [0,.21,.41,.61,.81]){
      const {clean,problems,waves,moves,legal}=JSON.parse(await run(`playBoard('${name}',${luck})`));
      assert.deepEqual({clean,problems,waves,moves,legal},{clean:true,problems:[],waves:board.clears,moves:board.clears?2:3,legal:true},name);
    }
  }
});

test('the row clear stops at the stone, and the falling bomb takes the stone with it', async () => {
  const run=lessons();
  assert.deepEqual([...JSON.parse(await run("playBoard('white',0)")).left].filter(gem=>'SK'.includes(gem)),['S']);
  assert.deepEqual([...JSON.parse(await run("playBoard('bombs',0)")).left].filter(gem=>'SK'.includes(gem)),[]);
});

const fs=require('node:fs'),path=require('node:path');
const freeGame=()=>{
  const run=game();
  run('document.addEventListener=()=>{};var menuElement=id=>document.getElementById(id),campBox={};');
  run(fs.readFileSync(path.join(__dirname,'../src/hints.js'),'utf8'));
  run(`inTutorial=true;tutorial={step:{}};runSeed='tutorial';setTurn=restartHint=()=>{};lessonFight({hp:1000});
    const freeSteps=LESSONS.flatMap(({steps})=>steps).filter(({free})=>freeOnBoard({free}));
    async function playFree(step,limit,pick){
      Object.assign(tutorial,{step,from:{...runStats},won:false});
      step.before();
      if(!findHint())return 'no move at the start';
      for(let moves=0;moves<limit;moves++){
        if(step.calm)movesLeft=3;
        if(step.done())return 'done';
        const [from,to]=pick?.()??findHint();
        await doSwap(...from,...to);
        if(board.flat().includes(null))return 'a hole in the board';
      }
      return step.done()?'done':'not done';
    }`);
  return run;
};
test('every free board can be finished by following the help, and the enemy never acts on the calm ones',async()=>{
  const run=freeGame();
  const results=await run(`(async()=>{
    const out=[];
    for(const step of freeSteps.filter(({calm})=>calm)){
      const turns=enemy.turnsAlive,ended=await playFree(step,40,()=>step.help().cells);
      out.push(ended,enemy.turnsAlive-turns);
    }
    return JSON.stringify(out);
  })()`);
  assert.deepEqual(JSON.parse(results),Array(5).fill(['done',0]).flat());
});
test('the board with bombs starts with a move that sets one off',async()=>{
  const run=freeGame();
  assert.equal(await run(`(async()=>{
    const step=freeSteps.find(({help})=>help===showBomb);
    Object.assign(tutorial,{step,from:{...runStats}});
    step.before();
    await doSwap(...bombMove()[0],...bombMove()[1]);
    return sinceStart('bombs')>0;
  })()`),true);
});
test('an enemy that falls on a calm board gets up again, and a lost fight starts over',()=>{
  const run=freeGame();
  const [calm,lost]=JSON.parse(run(`{
    tutorial.step={calm:true};
    enemy.hp=0;transitioning=true;board[3][3]=null;
    enemyDefeated();
    const calm=[enemy.hp,transitioning,board.flat().includes(null),!!tutorial.won];
    tutorial.step={};
    ownFight();
    player.hp=0;transitioning=true;movesLeft=0;
    playerDied();
    JSON.stringify([calm,[player.hp>0,enemy.hp===enemy.maxHp,movesLeft,transitioning,tutorial.lost,hand.length]]);
  }`));
  assert.deepEqual(calm,[1000,false,false,false]);
  assert.deepEqual(lost,[true,true,3,false,true,2]);
});

test('every step of the tutorial has a text and a board that exists', () => {
  const steps=JSON.parse(game()(`JSON.stringify(LESSONS.map(({steps})=>steps.map(step=>({say:!!step.say,swap:!!step.swap,board:step.board??null}))))`));
  const boards=JSON.parse(game()('JSON.stringify(Object.keys(LESSON_BOARDS))'));
  for(const chapter of steps){
    let last=null;
    for(const {say,swap,board} of chapter){
      last=board??last;
      assert.ok(say&&(!board||boards.includes(board))&&(!swap||last));
    }
  }
});

test('the sample map is a whole world with a way to the boss from every square', () => {
  const nodes=JSON.parse(game()('JSON.stringify(lessonMap())'));
  assert.equal(nodes.at(-1).type,'boss');
  assert.equal(nodes.at(-1).layer,14);
  for(const node of nodes){
    assert.ok(node.type==='boss'||node.edges.length&&node.edges.every(id=>nodes[id].layer===node.layer+1&&Math.abs(nodes[id].slot-node.slot)<=(node.layer===13?2:1)));
    assert.ok(!node.layer||nodes.some(({edges})=>edges.includes(node.id)));
  }
  const here=nodes.find(node=>node.here),shop=here.edges.map(id=>nodes[id]).find(({type})=>type==='shop');
  assert.ok(shop.edges.some(id=>nodes[id].type==='rest'));
});

test('nothing in the tutorial is saved, and nothing is earned', () => {
  const run=game();
  assert.equal(run(`{
    let writes=0;
    localStorage.setItem=()=>{writes++;};
    profile=freshProfile();
    inTutorial=true;
    saveMeta();
    writes+unlockHero('templar')+profile.unlocked.length;
  }`),1);
});
