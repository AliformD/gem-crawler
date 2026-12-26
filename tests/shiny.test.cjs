// Shiny gems pay twice, and keep their shine whatever happens to them.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

// Clears a line of three with `shiny` shiny gems in it and returns what it paid.
const LINE=`async color=>{
  const other=color==='R'?'B':'R';
  lay('..'+color,color+color+other);
  if(shineAt)board[ROWS-1][0]+='+';
  const before=totals();
  await doSwap(ROWS-2,2,ROWS-1,2);
  const after=totals();
  return Object.fromEntries(Object.keys(after).map(key=>[key,after[key]-before[key]]));
}`;
async function paid(run,color,shiny){
  run(`globalThis.shineAt=${shiny}`);
  return run(`(${LINE})('${color}')`);
}

for(const [color,gain] of [['R','damage'],['B','mana'],['G','health'],['Y','gold'],['P','xp']]){
  test(`one shiny ${color} in a line of three pays for four`,async()=>{
    const run=game();
    const plain=(await paid(run,color,false))[gain],shiny=(await paid(run,color,true))[gain];
    assert.ok(plain>0);
    assert.equal(shiny*3,plain*4);
  });
}

test('a shiny gem does not make a line count as a group of four',async()=>{
  const run=game();
  await paid(run,'R',true);
  assert.equal(run('combo'),0);
});

test('a shiny white gem lets three whites clear the row',async()=>{
  for(const [gem,left] of [['N',9],['N+',0]]){
    const run=game();
    run(`lay('..N','NNR');board[ROWS-1]=['${gem}','N','R',...Array(COLS-3).fill('G')];
      board[ROWS-1].forEach((tile,c)=>{if(c>2&&c%2)board[ROWS-1][c]='B';});`);
    let cleared;
    run('globalThis.keep=settleBoard;settleBoard=async()=>{}');
    await run('doSwap(ROWS-2,2,ROWS-1,2)');
    cleared=run('board[ROWS-1].filter(Boolean).length');
    assert.equal(cleared,left);
  }
});

test('a shiny gem swept by a white row pays twice',async()=>{
  const sweep=async tile=>{
    const run=game();
    run(`lay('...N','NNNR');board[ROWS-1][5]='${tile}';board[ROWS-1][4]='B';settleBoard=async()=>{}`);
    const before=run('player.hp');
    await run('doSwap(ROWS-2,3,ROWS-1,3)');
    return run('player.hp')-before;
  };
  const plain=await sweep('G');
  assert.ok(plain>0);
  assert.equal(await sweep('G+'),plain*2);
});

test('a shiny wild gem pays twice for the color it joins',async()=>{
  const damage=async wild=>{
    const run=game();
    run(`lay('..R','RRB');board[ROWS-1][0]='${wild}'`);
    await run('doSwap(ROWS-2,2,ROWS-1,2)');
    return run('totals().damage');
  };
  assert.equal(await damage('W+')*3,await damage('W')*4);
});

test('an elixir and a shiny gem multiply',async()=>{
  const run=game();
  const plain=(await paid(run,'R',false)).damage;
  run("boostGems('R')");
  assert.equal((await paid(run,'R',true)).damage*3,plain*8);
});

test('a shiny Blood Gem hits for two and costs the price of one',async()=>{
  const hit=async tile=>{
    const run=game();
    run(`player.hp=500;lay('..R','RRB');board[ROWS-1][0]='${tile}'`);
    await run('doSwap(ROWS-2,2,ROWS-1,2)');
    return [run('totals().damage'),500-run('player.hp')];
  };
  const [plain,price]=await hit('r'),[shiny,same]=await hit('r+');
  assert.equal(shiny*5,plain*8);   // 1+1+3 against 1+1+6
  assert.equal(same,price);
});

test('marks, paint and recolors keep the shine',()=>{
  const run=game();
  assert.equal(run("addMark('R+','*')"),'R*+');
  assert.equal(run("withoutMark('R*+')"),'R+');
  assert.equal(run("withoutMark('r*')"),'r');
  assert.equal(run("repaint('R*+','B')"),'B+');
  assert.equal(run("markOf('R*+').id"),'burning');
  assert.equal(run("markOf('R+')"),undefined);
  assert.deepEqual([...run("['R','R+','r+','R*','R*+','W','S'].map(isPlain)")],[true,true,false,false,false,false,false]);
  run("lay('RGB','BRG');board[ROWS-1][0]='B+';markGems('*',99)");
  assert.equal(run('board[ROWS-1][0]'),'B*+');
  run("lay('RGB','BRG');board[ROWS-1][0]='B+';settleAfterPower=async()=>{};paintGems('Y',99)");
  assert.equal(run('board[ROWS-1][0]'),'Y+');
});

test('a fresh board with shiny gems has no finished lines',()=>{
  const run=game();
  for(let i=0;i<60;i++)assert.equal(run("randGem=()=>['R+','R','B','G+','G'][Math.floor(Math.random()*5)];buildBoard();findMatches().length"),0);
});
