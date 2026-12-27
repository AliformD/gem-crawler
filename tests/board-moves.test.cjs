const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(rows){
  const ctx=vm.createContext({...require('./no-homes.cjs'),classKey:'warlord',stonesBroken(){},isStone:()=>false,checkEnemyDead(){},
    ROWS:rows.length,COLS:rows[0].length,
    board:rows.map(row=>[...row].map(tile=>tile==='E'?{special:'egg'}:tile)),
  });
  for(const name of ['seed','matching','board-generation']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx);
  }
  return ctx;
}

test('a diagonal swap can be the only legal move',()=>{
  const ctx=fixture(['RRB','SRS']);
  assert.equal(ctx.hasLegalSwap(1),true);
});
test('wild and shard swaps use the actual swap range and leave the board unchanged',()=>{
  for(const tile of ['R','W']){
    const ctx=fixture(['RRD','SSS','SS'+tile]);
    const snapshot=structuredClone(ctx.board);
    assert.equal(ctx.hasLegalSwap(1),false);
    assert.equal(ctx.hasLegalSwap(2),true);
    assert.deepEqual(ctx.board,snapshot);
  }
});
test('immovable objects cannot complete a swap on a dead board',()=>{
  for(const tile of ['S','K','E']){
    const ctx=fixture(['RR'+tile,'SSR']);
    assert.equal(ctx.hasLegalSwap(1),false);
  }
});

test('a stuck board is reshuffled once it settles, keeping its stones',()=>{
  const ctx=fixture(['RRD','SSS','SSR']);
  const logs=[];
  Object.assign(ctx,{resolving:true,transitioning:false,range:1,selected:null,
    getSwapRange:()=>ctx.range,renderBoard(){},buildBoard(){},floatTxt(){},addLog:text=>logs.push(text),updateUI(){}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/ui-helpers.js'),'utf8')
    +';floatTxt=addLog=text=>{logs.push(text)};updateUI=()=>{}',Object.assign(ctx,{logs}));
  assert.equal(ctx.checkForDeadBoard(),false);
  ctx.resolving=false;
  ctx.range=2;
  assert.equal(ctx.checkForDeadBoard(),false);
  assert.equal(logs.length,0);

  // Five loose gems with a legal swap available in some orders.
  ctx.board=['RRB','GGB','SSR'].map(row=>[...row]);
  ctx.board[0]=['R','B','G'];ctx.board[1]=['G','R','B'];ctx.board[2]=['S','S','R'];
  ctx.range=0;
  ctx.hasLegalSwap=()=>ctx.board[0][0]==='B';
  const before=ctx.board.flat().sort().join('');
  assert.equal(ctx.checkForDeadBoard(),true);
  assert.equal(ctx.board.flat().sort().join(''),before);
  assert.deepEqual(ctx.board[2].slice(0,2),['S','S']);
  assert.match(logs.join(),/reshuffled/i);
  assert.equal(ctx.checkForDeadBoard(),false);
});

test('Wild Reroll refreshes the board once and preserves fixed hazards',()=>{
  const ctx=fixture(['RRR','SKE']);
  Object.assign(ctx,{baState:{},selected:null,skillsTaken:new Set(['wc_reroll']),rerollAvail:true,
    resolving:false,transitioning:false,renderBoard(){},buildBPList(){},checkForDeadBoard(){},
    randGem:()=>'B'});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/board-powers.js'),'utf8'),ctx);
  ctx.rerollBoard();
  assert.equal(ctx.board[0].join(''),'BBB');
  assert.deepEqual(ctx.board[1],['S','K',{special:'egg'}]);
  ctx.randGem=()=>'G';
  ctx.rerollBoard();
  assert.equal(ctx.board[0].join(''),'BBB');
});
