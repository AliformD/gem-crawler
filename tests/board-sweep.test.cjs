const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

async function sweep(...rows){
  const noop=()=>{};
  const ctx=vm.createContext({...require('./no-homes.cjs'),classKey:'warlord',stonesBroken(){},isStone:()=>false,checkEnemyDead(){},enemy:{},
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    document:{getElementById:()=>({children:[]})},watchForStuck:noop,sleep:noop,
    comboGrew(){},noteCleared(){},canMoveBomb:()=>false,lastClear:{},useBombMove(){},comboSaved:()=>false,ownGems:()=>0,drawForColor(){},breaksRow:({color,cells})=>color==='N'&&cells.length>=4,endGemBoosts(){},lasting:{},combo:0,comboTimer:null,setTimeout:noop,clearTimeout:noop,updateComboBadge:noop,
    showShape:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,relics:[],bpCharges:{},playSound:noop,
    applyEffects:(_,groups,swept)=>{ctx.swept={...swept};},
    checkEggsAtBottom:noop,detonateBombClusters:noop,bombPairs:()=>[],resolveBombs:cells=>{ctx.bombs=cells.length;},randGem:()=>'S',
    renderBoard:noop,transitioning:false
  });
  for(const file of ['seed','cascade-show','matching','match-resolution']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  await ctx.resolveMatches(ctx.findMatchGroups());
  return ctx.bombs?{...ctx.swept,bombs:ctx.bombs}:ctx.swept;
}

test('white sweep passes through a bomb and stops at stone',async()=>{
  assert.deepEqual(await sweep('RSYNNNNGKBR'),{Y:1,G:1,B:1,R:1,bombs:1});
});
test('two qualifying white segments sweep separately on the same row',async()=>{
  assert.deepEqual(await sweep('RNNNNSNNNNY'),{R:1,Y:1});
});
test('unrelated white triple does not sweep when another segment qualifies',async()=>{
  assert.deepEqual(await sweep('RNNNSNNNNY'),{Y:1});
});
test('vertical white match sweeps the connected segment on each row',async()=>{
  assert.deepEqual(await sweep('PSNY','PKNB','YSNR','GKNG'),{Y:1,P:1,B:1,R:1,G:2,bombs:2});
});
