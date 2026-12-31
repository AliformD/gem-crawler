// Plays real swaps and powers against the board scripts, checking what clears.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

// '.' is a stone filler. New gems come from `refill`, then stones.
function fixture(rows,refill=''){
  const noop=()=>{},queue=[...refill];
  const game=vm.createContext({...require('./no-homes.cjs'),stoneLeaves:()=>null,stonesBroken(){},isStone:()=>false,checkEnemyDead(){},
    ROWS:rows.length,COLS:rows[0].length,
    board:rows.map(row=>[...row].map(tile=>tile==='.'?'S':tile)),
    comboGrew(){},noteCleared(){},canMoveBomb:()=>false,lastClear:{},useBombMove(){},comboSaved:()=>false,ownGems:()=>0,drawForColor(){},breaksRow:({color,cells})=>color==='N'&&cells.length>=4,endGemBoosts(){},lasting:{},cardEffect:noop,startPlayerTurn(){game.movesLeft=3;},combo:0,movesLeft:3,selected:null,resolving:false,transitioning:false,classKey:'warlord',
    enemy:{},player:{},relics:[],skillsTaken:new Set(),gcMeta:{shards:0},
    bpCharges:{smash:4},bpUnlocked:new Set(['smash','delete']),deletePurgeAvail:1,purgeRest:0,
    baState:{mode:null,extSrc:null},...require('./data-fixture.cjs'),GEM_ICONS:{},
    document:{getElementById:()=>({children:[]})},
    randGem:()=>queue.shift()??'S',getSwapRange:()=>1,waves:[],
    sleep:async()=>{},setTurn:noop,watchForStuck:noop,updateComboBadge:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,
    floatTxt:noop,showShape:noop,earnShards:n=>n,updateShardUI:noop,renderBoard:noop,renderAll:noop,
    updateBPUI:noop,playSound:noop,checkEggsAtBottom:noop,checkEggClusters:noop,checkForDeadBoard:noop,
    applyEffects:(_,groups)=>game.waves.push(groups.map(g=>[g.color,g.cells.length,g.shape?.name??null]))
  });
  for(const name of ['seed','cascade-show','matching','bombs','match-resolution','board-input','board-powers']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),game);
  }
  return game;
}
// Values made inside the game context need copying before a deep comparison.
const waves=game=>JSON.parse(JSON.stringify(game.waves));
const settled=()=>new Promise(resolve=>setImmediate(resolve));
const flip=rows=>[...rows[0]].map((_,c)=>rows.map(row=>row[c]).join(''));

test('a gem that joins a vertical line to a horizontal line clears both',async()=>{
  const game=fixture(['.G...','.G...','.G...','GB...','GGGG.']);
  await game.doSwap(3,0,3,1);
  assert.deepEqual(waves(game),[[['G',8,'T-SHAPE']]]);
  assert.equal(game.combo,2);
});

const shapes=[
  ['small H',['R.R','RBR','R.R','.R.'],[3,1,1,1],7,'H-SHAPE'],
  ['long H',['R...R','R...R','RRBRR','R...R','R...R','R.R.R'],[5,2,2,2],15,'H-SHAPE'],
  ['E',['RRR','R..','RBR','RR.','RRR'],[3,1,2,1],11,'E-SHAPE'],
  ['plus',['.R.','RBR','.R.','.R.'],[3,1,1,1],5,'PLUS SHAPE'],
  ['T',['RBR','.R.','.R.','.R.'],[3,1,0,1],5,'T-SHAPE'],
  ['U is not an H',['R.R','R.R','RBR','.R.'],[3,1,2,1],7,'L-SHAPE'],
  ['solid square is not an H',['RRR','RBR','RRR','.R.'],[3,1,1,1],9,'PLUS SHAPE']
];
for(const [name,rows,[r1,c1,r2,c2],size,shape] of shapes){
  test(`one swap completes a whole shape, upright and on its side: ${name}`,async()=>{
    const upright=fixture(rows),side=fixture(flip(rows));
    await upright.doSwap(r1,c1,r2,c2);
    await side.doSwap(c1,r1,c2,r2);
    assert.deepEqual(waves(upright)[0],[['R',size,shape]]);
    assert.deepEqual(waves(side)[0],[['R',size,shape]]);
  });
}

test('a separate line of the same color is not part of the swapped shape',async()=>{
  const game=fixture(['RBRR','.R..','....','RRR.']);
  await game.doSwap(1,1,0,1);
  assert.deepEqual(waves(game)[0],[['R',4,'4-MATCH']]);
});

test('a line made only of new gems clears after the refill',async()=>{
  const game=fixture(['RBR','.R.'],'GGG');
  await game.doSwap(1,1,0,1);
  assert.deepEqual(waves(game),[[['R',3,null]],[['G',3,null]]]);
});

test('a falling gem that joins an H clears all of it',async()=>{
  const game=fixture(['....','.R..','.B..','RYRB','RBR.','R.R.']);
  await game.doSwap(3,3,3,1);
  assert.deepEqual(waves(game),[[['B',3,null]],[['R',7,'H-SHAPE']]]);
});

test('a fallen wild matches new gems that land beside it',async()=>{
  const game=fixture(['...','...'],'BYPRR');
  game.board=[['W',null,null],[null,null,null]];
  await game.settleBoard(1);
  assert.deepEqual(waves(game),[[['R',3,null]]]);
});

test('a leftover shard gem that turns into the matched color joins the shape',async()=>{
  const game=fixture(['RRD','..R','..R']);
  vm.runInContext('Math.random=()=>0',game); // the shard gem becomes red
  await game.doSwap(1,2,0,2);
  assert.deepEqual(waves(game),[[['R',5,'L-SHAPE']]]);
});

test('Smash Stone and Purge clear what their falling gems complete, for no move',async()=>{
  for(const combo of [0,2]){
    const smash=fixture(['G..','SGG']);
    smash.combo=combo;
    smash.activateBP('smash');
    smash.clickGem(1,0);
    assert.equal(smash.resolving,true);
    await settled();
    assert.deepEqual(waves(smash),[[['G',3,null]]]);
    assert.equal(smash.combo,combo+.25);
    assert.equal(smash.movesLeft,3);
    assert.equal(smash.resolving,false);
  }
  const purge=fixture(['G..','RGG','RRR']);
  purge.activateBP('delete');
  assert.equal(purge.board[2][0],'R');       // it only shows what will go
  purge.purgeBoard();
  await settled();
  assert.deepEqual(waves(purge),[[['G',3,null]]]);
  assert.equal(purge.movesLeft,3);
});

test('no finished line is left behind, on every board size',async()=>{
  for(const size of [10,11,12,13]){
    const game=fixture(Array(size).fill('.'.repeat(size)));
    let seed=size;
    const random=n=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)%104729%n;
    game.randGem=()=>'RBGYPNRBGYPNRBGYPNWSK'[random(21)];
    game.board=game.board.map(row=>row.map(game.randGem));
    let played=0;
    for(let i=0;i<400;i++){
      const r=random(size-1),c=random(size-1);
      const before=game.waves.length;
      await game.doSwap(r,c,r+random(2),c+1);
      if(game.waves.length===before)continue;
      played++;
      assert.equal(game.findMatches().length,0);
    }
    assert.ok(played>10,`only ${played} swaps matched at ${size}`);
  }
});

test('charged gems match as their own color and are counted once',async()=>{
  const game=fixture(['rRrR','SSSS']);
  const seen=[];
  game.applyEffects=(tally,groups,swept,big,wild,charged)=>seen.push([{...tally},groups[0].charged,charged]);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(JSON.parse(JSON.stringify(seen)),[[{R:4},2,2]]);
  const prism=fixture(['RwB','RSB']);
  assert.equal(prism.findMatchGroups(1).length,0);
  assert.equal(fixture(['RwR']).findMatchGroups().length,1);
});

const booms=game=>{
  const heard=[];
  game.playSound=type=>heard.push(type);
  return ()=>heard.filter(type=>type==='bomb').length;
};
test('a new bomb that lands beside another one blows up in the same move',async()=>{
  const game=fixture(['RBRK','.R..'],'..K'),count=booms(game);
  await game.doSwap(1,1,0,1);
  assert.equal(count(),1);
  assert.ok(!game.board.flat().includes('K'));
  assert.equal(game.movesLeft,2);
});
test('a new bomb with no bomb beside it stays',async()=>{
  const game=fixture(['RBR.K','.R...'],'..K'),count=booms(game);
  await game.doSwap(1,1,0,1);
  assert.equal(count(),0);
  assert.equal(game.board.flat().filter(gem=>gem==='K').length,2);
});
test('a chain of two clears keeps its speed to the end',async()=>{
  const game=fixture(['RBR','.R.'],'GGG'),waits=[];
  game.sleep=async ms=>{waits.push(Math.round(ms));};
  await game.doSwap(1,1,0,1);
  assert.deepEqual(waits.slice(1),[350,260,350,260]);
});
test('only the third clear and later ones are slower, bombs always a little',async()=>{
  const game=fixture(['RBR','.R.'],'GGGBBBYYY'),waits=[];
  game.sleep=async ms=>{waits.push(Math.round(ms));};
  await game.doSwap(1,1,0,1);
  assert.equal(game.waves.length,4);
  // The swap, then a clear and a fall for every wave. The gems that make the third clear already fall slowly.
  assert.deepEqual(waits.slice(1),[350,260,350,371,500,371,500,371]);
  const bombs=fixture(['RBRK','.R..'],'..K'),fuse=[];
  bombs.sleep=async ms=>{fuse.push(Math.round(ms));};
  await bombs.doSwap(1,1,0,1);
  assert.deepEqual(fuse.slice(3,5),[650,525]);
});
