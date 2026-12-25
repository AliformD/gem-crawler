const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(rows){
  const noop=()=>{};
  const ctx=vm.createContext({
    ROWS:rows.length,COLS:rows[0].length,
    board:rows.map(row=>[...row].map(tile=>tile==='.'?null:tile)),
    document:{getElementById:()=>({children:[]})},
    transitioning:false,playSound:noop,addLog:noop,floatTxt:noop,sleep:noop,randGem:()=>'B'
  });
  for(const name of ['matching','bombs','enemy-turn']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx);
  }
  return ctx;
}

test('bomb gravity triggers a cascade and adopts a falling wild, excluding the new top row',async()=>{
  const ctx=fixture(['RWR','KKG']);
  const moved=ctx.dropGems(),wilds=new Set();
  await ctx.detonateBombClusters(moved,wilds);
  ctx.fillBoard();
  assert.deepEqual(ctx.board,[['B','B','B'],['R','R','R']]);
  assert.deepEqual([...wilds],['1,1']);
  assert.equal(ctx.findTriggeredMatches(moved).length,3);
});

test('a second fall moves adopted wild credit and discards destroyed coordinates',async()=>{
  const ctx=fixture(['RWR','...','KKG']);
  const moved=ctx.dropGems(),wilds=new Set(['1,1']);
  ctx.adoptWildColorInPlace(1,1);
  await ctx.detonateBombClusters(moved,wilds);
  ctx.fillBoard();
  assert.deepEqual([...wilds],['2,1']);
  assert.deepEqual([...moved].sort(),['2,0','2,1','2,2']);
  assert.equal(ctx.findTriggeredMatches(moved).length,3);
});

test('bombs that fell then exploded leave no provenance on refills',async()=>{
  const ctx=fixture(['KKG','...']);
  const moved=ctx.dropGems();
  await ctx.detonateBombClusters(moved,new Set());
  ctx.fillBoard();
  assert.equal(ctx.findTriggeredMatches(moved).length,0);
});

test('an egg reaching bottom after a bomb attacks once and loses its movement credit',async()=>{
  const ctx=fixture(['GRR','KKG']);
  ctx.board[0][0]={special:'egg'};
  ctx.player={hp:10,mp:8};
  ctx.enemy={atk:3};
  ctx.transitioning=false;
  ctx.flashPlayerHit=()=>{};
  const moved=ctx.dropGems();
  await ctx.detonateBombClusters(moved,new Set());
  assert.equal(ctx.player.hp,7);
  assert.equal(ctx.player.mp,4);
  assert.equal(moved.has('1,0'),false);
});
