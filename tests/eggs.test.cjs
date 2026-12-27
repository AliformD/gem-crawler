const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function dragonFight(movesLeft,hp){
  const noop=()=>{};
  const pending=[];
  const ctx=vm.createContext({...require('./no-homes.cjs'),stonesBroken(){},isStone:()=>false,checkEnemyDead(){},
    ROWS:3,COLS:3,board:[['R','R','B'],['G','Y','R'],Array.from({length:3},()=>({special:'egg'}))],
    lasting:{},lastClear:{},player:{hp},enemy:{id:'dragon',atk:1},movesLeft,classKey:'warlord',
    transitioning:false,resolving:false,selected:null,baState:{mode:null},
    renderBoard:noop,sleep:noop,resolveMatches:noop,endGemBoosts:noop,flashPlayerHit:noop,
    addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,floatTxt:noop,updateUI:noop,renderAll:noop,stuckTimer:null,clearTimeout:noop,
    setTimeout:fn=>pending.push(fn),playerDied:()=>ctx.deaths++,deaths:0,
    setTurn:turn=>ctx.turn=turn,enemyActions:0
  });
  for(const file of ['seed','matching','enemy-turn','board-input']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  ctx.startPlayerTurn=()=>{ctx.movesLeft=3;};
  ctx.enemyTurn=()=>ctx.enemyActions++;
  return {ctx,pending};
}

for(const moves of [1,2]){
  test(`lethal egg cluster ends play with ${moves} move(s) before swap`,async()=>{
    const {ctx,pending}=dragonFight(moves,1);
    await ctx.doSwap(0,2,1,2);
    assert.equal(ctx.player.hp,0);
    assert.equal(ctx.enemyActions,0);
    assert.equal(ctx.movesLeft,moves-1);
    assert.equal(ctx.turn,'chain');
    ctx.clickGem(1,0);
    assert.equal(ctx.selected,null);
    assert.equal(pending.length,1);
    pending[0]();
    assert.equal(ctx.deaths,1);
  });
}
test('surviving an egg cluster on the last move still triggers the enemy turn',async()=>{
  const {ctx,pending}=dragonFight(1,4);
  await ctx.doSwap(0,2,1,2);
  assert.equal(ctx.player.hp,3);
  assert.equal(ctx.enemyActions,1);
  assert.equal(ctx.turn,'your');
  assert.equal(pending.length,0);
});
