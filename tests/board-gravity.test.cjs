const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(rows){
  const noop=()=>{};
  const ctx=vm.createContext({...require('./no-homes.cjs'),classKey:'warlord',stonesBroken(){},isStone:()=>false,checkEnemyDead(){},
    ROWS:rows.length,COLS:rows[0].length,
    board:rows.map(row=>[...row].map(tile=>tile==='.'?null:tile)),
    document:{getElementById:()=>({children:[]})},
    transitioning:false,playSound:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,floatTxt:noop,sleep:noop,randGem:()=>'B'
  });
  for(const name of ['seed','cascade-show','matching','bombs','enemy-turn']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx);
  }
  return ctx;
}

test('gems and a wild that fall after a bomb still line up',async()=>{
  const ctx=fixture(['RWR','KKG']);
  await ctx.detonateBombClusters(ctx.dropGems());
  ctx.fillBoard();
  assert.deepEqual(ctx.board[1],['R','W','R']);
  assert.equal(ctx.findMatchGroups().find(g=>g.color==='R').cells.length,3);
});

test('an egg reaching bottom after a bomb attacks once and loses its movement credit',async()=>{
  const ctx=fixture(['GRR','KKG']);
  ctx.board[0][0]={special:'egg'};
  ctx.player={hp:10,mp:8};
  ctx.enemy={atk:3};
  ctx.transitioning=false;
  ctx.flashPlayerHit=()=>{};
  const moved=ctx.dropGems();
  await ctx.detonateBombClusters(moved);
  assert.equal(ctx.player.hp,7);
  assert.equal(ctx.player.mp,4);
  assert.equal(moved.has('1,0'),false);
});
