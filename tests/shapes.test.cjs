const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

async function wave(rows, adopted, relics=[]){
  const noop=()=>{};
  const ctx=vm.createContext({
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    enemy:{hp:500,colossusNoHitTurns:3},gcMeta:{shards:0},earnShards:n=>{ctx.gcMeta.shards+=n;return n;},classKey:'merchant',
    player:{gold:0},metaGold:0,metaAtk:0,goldBank:0,goldDelays:0,consumableBonuses:{},
    spellChainBonus:false,combo:0,comboTimer:null,score:0,bpCharges:{},skillsTaken:new Set(['m_treasure','w_critmass']),
    relics,transitioning:false,document:{getElementById:()=>({children:[]})},
    watchForStuck:noop,sleep:noop,setTimeout:noop,clearTimeout:noop,updateComboBadge:noop,
    showShape:noop,addLog:noop,saveMeta:noop,updateShardUI:noop,updateUI:noop,
    checkEggsAtBottom:noop,detonateBombClusters:noop,randGem:()=>'S',renderBoard:noop,
    sounds:[],playSound:name=>ctx.sounds.push(name)
  });
  for(const file of ['matching','match-resolution','gem-effects']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  ctx.rolls=0;
  if(adopted){
    ctx.skillsTaken.add("wc_contagion");
    vm.runInContext("Math.random=()=>{ rolls++; return 0.9; }",ctx);
  }
  await ctx.resolveMatches(ctx.findMatches(),0,adopted);
  return ctx;
}

test('adjacent triples of different colors do not make a T',async()=>{
  const ctx=await wave(['RRR','YYY']);
  assert.equal(ctx.gcMeta.shards,0);
  assert.equal(ctx.enemy.hp,500-18*1.5);
  assert.equal(ctx.player.gold,Math.round(3*1.5));
  assert.equal(ctx.combo,2);
  assert.equal(ctx.enemy.colossusNoHitTurns,3);
});

test('diagonally touching triples do not combine into a long chain',async()=>{
  const ctx=await wave(['YYYSSS','SSSYYY']);
  assert.equal(ctx.player.gold,2*Math.round(3*1.5));
  assert.equal(ctx.goldBank,0);
  assert.deepEqual(ctx.sounds,['match','gold']);
});

test('independent plus and long chain each score once within one wave',async()=>{
  const ctx=await wave(['SRSSSSSSSS','RRRSSSSSSS','SRSSYYYYYY']);
  assert.equal(ctx.gcMeta.shards,7);
  assert.equal(ctx.enemy.hp,500-150*1.5);
  assert.equal(ctx.player.gold,6*1.5+15); // Merchant multiplier cap plus Treasure Hunter
  assert.equal(ctx.combo,2);
  assert.equal(ctx.enemy.colossusNoHitTurns,0);
});

test('separate white triples cannot sweep rows',async()=>{
  const ctx=await wave(['NNNY','SSSS','NNNY']);
  assert.equal(ctx.player.gold,0);
});

test('Contagion rolls once per adopted wild',async()=>{
  const ctx=await wave(['RRR'],new Set(['0,1']));
  assert.equal(ctx.rolls,1);
});

test('Cascade only boosts qualifying attack groups',async()=>{
  const ctx=await wave(['RRRR','SSSS','RRRS'],null,[{id:'cascade'}]);
  assert.equal(ctx.enemy.hp,500-Math.round(24*1.3*1.5*1.5)-18*1.5);
});

test('Contagion converts only adjacent ordinary gems, preserving hazards',()=>{
  const ctx=vm.createContext({board:[['B','K','P'],['S',null,'D'],['G','Y','R']],addLog(){}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/gem-effects.js'),'utf8'),ctx);
  vm.runInContext('Math.random=()=>0;spreadContagion(1,1)',ctx);
  assert.deepEqual(ctx.board,[['B','K','P'],['S',null,'D'],['G','R','R']]);
});
