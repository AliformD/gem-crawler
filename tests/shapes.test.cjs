const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

async function wave(rows, relics=[], talents=[]){
  const noop=()=>{};
  const ctx=vm.createContext({...require('./no-homes.cjs'),...require('./data-fixture.cjs'),
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    LONG_COMBO:9,comboGrew(){},noteCleared(){},canMoveBomb:()=>false,lastClear:{},useBombMove(){},comboSaved:()=>false,PACE:2,delayRest:()=>4,ownGems:()=>0,drawForColor(){},lasting:{},enemy:{hp:500,colossusNoHitTurns:3},gcMeta:{shards:0},earnShards:n=>{ctx.gcMeta.shards+=n;return n;},classKey:'merchant',classData:{color:'Y'},
    player:{gold:0},metaGold:0,metaAtk:0,goldBank:0,goldDelays:0,consumableBonuses:{},
    spellChainBonus:false,combo:0,comboTimer:null,score:0,bpCharges:{},skillsTaken:new Set(['m_treasure','w_critmass',...talents]),
    relics,transitioning:false,document:{getElementById:()=>({children:[]})},
    watchForStuck:noop,sleep:noop,setTimeout:noop,clearTimeout:noop,updateComboBadge:noop,
    showShape:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,saveMeta:noop,updateShardUI:noop,updateUI:noop,
    checkEggsAtBottom:noop,detonateBombClusters:noop,bombPairs:()=>[],randGem:()=>'S',renderBoard:noop,
    sounds:[],playSound:name=>ctx.sounds.push(name)
  });
  for(const file of ['seed','cascade-show','matching','match-resolution','gem-effects']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  ctx.rolls=0;
  vm.runInContext("Math.random=()=>{ rolls++; return 0.9; }",ctx);
  await ctx.resolveMatches(ctx.findMatchGroups());
  return ctx;
}

test('adjacent triples of different colors do not make a T',async()=>{
  const ctx=await wave(['RRR','YYY']);
  assert.equal(ctx.gcMeta.shards,0);
  assert.equal(ctx.enemy.hp,500-18-9);   // reds, then the Merchant's yellow gems
  assert.equal(ctx.player.gold,3);
  assert.equal(ctx.combo,1);
  assert.equal(ctx.enemy.colossusNoHitTurns,3);
});

test('diagonally touching triples do not combine into a long chain',async()=>{
  const ctx=await wave(['YYYSSS','SSSYYY']);
  assert.equal(ctx.player.gold,2*3);
  assert.equal(ctx.goldBank,0);
  assert.deepEqual(ctx.sounds,['match','gold']);
});

test('independent plus and long chain each score once within one wave',async()=>{
  const ctx=await wave(['SRSSSSSSSS','RRRSSSSSSS','SRSSYYYYYY']);
  assert.equal(ctx.gcMeta.shards,7);
  assert.equal(ctx.enemy.hp,500-Math.round(5*6*1.5*2.5*1.875)-Math.round(6*3*1.6*1.875)); // Critical Mass, plus shape, combo
  assert.equal(ctx.player.gold,6*1.5+15); // Merchant multiplier cap plus Treasure Hunter
  assert.equal(ctx.combo,2.75);
  assert.equal(ctx.enemy.colossusNoHitTurns,0);
});

test('separate white triples cannot sweep rows',async()=>{
  const ctx=await wave(['NNNY','SSSS','NNNY']);
  assert.equal(ctx.player.gold,0);
});

test('Contagion rolls once per wild, even when two colors share it',async()=>{
  assert.equal((await wave(['RWR'],[],['wc_contagion'])).rolls,1);
  const shared=await wave(['RRWYY'],[],['wc_contagion']);
  assert.equal(shared.rolls,1);
  assert.equal(shared.combo,1);
});

test('Cascade only boosts qualifying attack groups',async()=>{
  const ctx=await wave(['RRRR','SSSS','RRRS'],[{id:'cascade'}]);
  assert.equal(ctx.enemy.hp,500-Math.round(24*1.3*1.5*1.13)-Math.round(18*1.13));
});

test('Contagion converts only adjacent ordinary gems, preserving hazards',()=>{
  const ctx=vm.createContext({...require('./no-homes.cjs'),...require('./data-fixture.cjs'),board:[['B','K','P'],['S',null,'D'],['G','Y','R']],addLog(){}});
  for(const file of ['seed','cascade-show','matching','gem-effects'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  vm.runInContext('Math.random=()=>0;spreadContagion(1,1)',ctx);
  assert.deepEqual(ctx.board,[['B','K','P'],['S',null,'D'],['G','R','R']]);
});
