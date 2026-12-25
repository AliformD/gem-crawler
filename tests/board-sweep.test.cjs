const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

async function sweep(...rows){
  const noop=()=>{};
  const ctx=vm.createContext({
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    document:{getElementById:()=>({children:[]})},watchForStuck:noop,sleep:noop,
    UNLOCK_COMBO:25,combo:0,comboTimer:null,setTimeout:noop,clearTimeout:noop,updateComboBadge:noop,
    showShape:noop,addLog:noop,relics:[],bpCharges:{},playSound:noop,
    applyEffects:(_,groups,swept)=>{ctx.swept={...swept};},
    checkEggsAtBottom:noop,detonateBombClusters:noop,randGem:()=>'S',
    renderBoard:noop,transitioning:false
  });
  for(const file of ['matching','match-resolution']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  await ctx.resolveMatches(ctx.findMatchGroups());
  return ctx.swept;
}

test('white sweep reaches both sides of the match between stone and bomb',async()=>{
  assert.deepEqual(await sweep('RSYNNNNGKBR'),{Y:1,G:1});
});
test('two qualifying white segments sweep separately on the same row',async()=>{
  assert.deepEqual(await sweep('RNNNNKNNNNY'),{R:1,Y:1});
});
test('unrelated white triple does not sweep when another segment qualifies',async()=>{
  assert.deepEqual(await sweep('RNNNSNNNNY'),{Y:1});
});
test('vertical white match sweeps the connected segment on each row',async()=>{
  assert.deepEqual(await sweep('PSNY','PKNB','YSNR','GKNG'),{Y:1,B:1,R:1,G:1});
});
