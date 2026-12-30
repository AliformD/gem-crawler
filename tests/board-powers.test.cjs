const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(){
  const noop=()=>{};
  const bpCharges={extend:5,recolor:5,smash:4,inject:7};
  const ctx=vm.createContext({...require('./no-homes.cjs'),stoneLeaves:()=>null,stonesBroken(){},isStone:()=>false,checkEnemyDead(){},
    board:[['R','R','B'],['B','G','R']],ROWS:2,COLS:3,
    bpCharges,bpUnlocked:new Set(Object.keys(bpCharges)),baState:{mode:null,extSrc:null},
    canMoveBomb:()=>false,HERO_GEMS:require('./data-fixture.cjs').HERO_GEMS,
    BP_DATA:Object.fromEntries(Object.entries(bpCharges).map(([id,threshold])=>[id,{threshold}])),
    selected:null,resolving:false,transitioning:false,movesLeft:3,enemy:{},classKey:'warlord',
    cardEffect:noop,playSound:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,updateUI:noop,shakeGem:noop,renderBoard:noop,updateBPUI:noop,checkForDeadBoard:noop,
    shuffle:items=>[...items],GEM_ICONS:{},fillBoard:noop,getSwapRange:()=>1,swaps:[],
    setTurn:noop,settleBoard:async()=>{ctx.settled++;},settled:0,renderAll:noop,endGemBoosts:noop
  });
  for(const file of ['seed','matching','board-input','board-powers']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),ctx);
  }
  ctx.doSwap=(...args)=>ctx.swaps.push(args);
  return ctx;
}

test('Smash on a board without stones can be cancelled and ordinary swaps resume',()=>{
  const ctx=fixture();
  ctx.activateBP('smash');
  ctx.clickGem(0,2);
  assert.equal(ctx.bpCharges.smash,4);
  ctx.activateBP('smash');
  ctx.clickGem(0,2);
  ctx.clickGem(1,2);
  assert.deepEqual(ctx.swaps,[[0,2,1,2]]);
});

for(const mode of ['extend','inject','recolor']){
  test(mode+' leaves hazards intact and charges untouched until a valid target',()=>{
    const ctx=fixture();
    ctx.board[0]=['K','S',{special:'egg',counter:3}];
    const before=structuredClone(ctx.board);
    const charge=ctx.bpCharges[mode];
    ctx.activateBP(mode);
    for(let c=0;c<3;c++)ctx.clickGem(0,c);
    assert.deepEqual(ctx.board,before);
    assert.equal(ctx.baState.extSrc,null);
    if(mode==='extend'){
      ctx.clickGem(1,0);
      for(let c=0;c<3;c++)ctx.clickGem(0,c);
      assert.equal(ctx.swaps.length,0);
    }
    assert.equal(ctx.bpCharges[mode],charge);
    ctx.clickGem(1,1);
    if(mode!=='extend'){
      assert.equal(ctx.bpCharges[mode],charge);
      ctx.paintPicked('P');
      assert.equal(ctx.board[1][1],'P');
    }
    if(mode==='extend')assert.deepEqual(ctx.swaps,[[1,0,1,1]]);
    assert.equal(ctx.bpCharges[mode],0);
    assert.equal(ctx.baState.mode,null);
    assert.deepEqual(ctx.board[0],before[0]);
  });
}

test('Recolor paints the color the player picks and lets lines clear',()=>{
  const ctx=fixture();
  ctx.paintPicked('N');   // nothing is chosen yet
  ctx.activateBP('recolor');
  ctx.clickGem(0,2);
  ctx.paintPicked('B');   // already blue
  ctx.paintPicked('S');   // not a color
  assert.equal(ctx.bpCharges.recolor,5);
  ctx.clickGem(0,2);     // the same gem closes the picker
  assert.equal(ctx.baState.pick,null);
  ctx.paintPicked('R');
  assert.equal(ctx.board[0][2],'B');
  ctx.clickGem(0,2);
  ctx.paintPicked('R');
  assert.deepEqual(ctx.board[0],['R','R','R']);
  assert.equal(ctx.settled,1);
  assert.equal(ctx.bpCharges.recolor,0);
  assert.equal(ctx.baState.mode,null);
});

test('Inject paints the picked color around the gem but never hazards',()=>{
  // 3 gems, the chosen one first. A gem that has the color already does not count.
  for(const [row0,row1,painted0,painted1] of [
    [['K','S','B'],['B','G','R'],['K','S','P'],['P','P','R']],
    [['K','W','P'],['B','P','R'],['K','W','P'],['P','P','P']]
  ]){
    const ctx=fixture();
    ctx.board=[row0,row1];
    ctx.activateBP('inject');
    ctx.clickGem(1,1);
    ctx.paintPicked('P');
    assert.deepEqual(ctx.board,[painted0,painted1]);
    assert.equal(ctx.settled,1);
    assert.equal(ctx.bpCharges.inject,0);
  }
});

test('switching powers clears an extended swap source and charges only the used power',()=>{
  const ctx=fixture();
  ctx.board[1][0]='S';
  ctx.activateBP('extend');
  ctx.clickGem(0,1);
  ctx.activateBP('smash');
  ctx.clickGem(1,0);
  assert.equal(ctx.board[1][0],null);
  assert.equal(ctx.settled,1);
  assert.equal(ctx.baState.extSrc,null);
  assert.equal(ctx.bpCharges.extend,5);
  assert.equal(ctx.bpCharges.smash,0);
});

test('Smash marks only stone tiles and keeps the cancel button usable',()=>{
  const ctx=fixture();
  ctx.board[0]=['K','S',{special:'egg',counter:2}];
  ctx.board[1][1]='S';
  const element=()=>({
    children:[],dataset:{},style:{},classList:new Set(),
    appendChild(child){this.children.push(child);},
    setAttribute(key,value){this[key]=String(value);},
    set innerHTML(value){this.children=[];}
  });
  const grid=element(),smash=element();
  smash.classList.toggle=(name,on)=>on?smash.classList.add(name):smash.classList.delete(name);
  smash.classList.remove=name=>smash.classList.delete(name);
  ctx.document={
    createElement:element,
    getElementById:id=>({'board':grid,'bp-smash':smash}[id])
  };
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8'),ctx);
  ctx.renderAll=ctx.renderBoard; // this fixture has no combat HUD to redraw
  const targets=()=>grid.children.filter(cell=>cell.classList.has('smash-target'));
  ctx.activateBP('smash');
  assert.deepEqual(targets().map(cell=>cell.id),['cell-0-1','cell-1-1']);
  assert.match(targets()[0]['aria-label'],/stone/i);
  assert.equal(smash['aria-disabled'],'false');
  assert.equal(smash['aria-pressed'],'true');
  ctx.activateBP('smash');
  assert.equal(targets().length,0);
  assert.equal(smash['aria-pressed'],'false');
  assert.equal(ctx.bpCharges.smash,4);
  ctx.activateBP('smash');
  ctx.clickGem(1,1);
  assert.equal(targets().length,0);
  assert.equal(smash['aria-disabled'],'true');
});
