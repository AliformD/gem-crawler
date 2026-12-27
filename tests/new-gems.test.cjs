const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
const source=read('seed.js')+read('matching.js')+read('board-generation.js');

// Draws many new gems for one hero and counts each kind.
function draw(color,{stones=0,wildRate=.04,hits=8,count=60000}={}){
  let seed=7;
  const math=Object.create(Math);
  math.random=()=>{
    seed=(seed+0x6d2b79f5)>>>0;
    let t=Math.imul(seed^(seed>>>15),1|seed);
    t=(t+Math.imul(t^(t>>>7),61|t))^t;
    return ((t^(t>>>14))>>>0)/4294967296;
  };
  const cells=Array.from({length:144},(_,i)=>i<stones?'S':'R');
  const board=Array.from({length:12},(_,r)=>cells.slice(r*12,r*12+12));
  const ctx=vm.createContext({...require('./no-homes.cjs'),Math:math,board,ROWS:12,COLS:12,classData:{color,wildRate},
    skillsTaken:new Set(),lasting:{},enemy:{},playerHitsThisFight:hits});
  vm.runInContext(source,ctx);
  const seen={};
  for(let i=0;i<count;i++){const gem=ctx.randGem().charAt(0);seen[gem]=(seen[gem]||0)+1;}
  return seen;
}

test('each hero sees their own color a little more often',()=>{
  for(const own of ['R','B','G','Y','P']){
    const seen=draw(own);
    const others=['R','B','G','Y','P'].filter(color=>color!==own);
    const usual=others.reduce((sum,color)=>sum+seen[color],0)/others.length;
    const more=seen[own]/usual-1;
    assert.ok(more>.08&&more<.22,`${own} came ${Math.round(more*100)}% more often`);
  }
});

test('the Wildcard sees more wild gems and no favorite color',()=>{
  const plain=draw('R',{count:200000}),wild=draw('W',{count:200000});
  const more=wild.W/plain.W-1;
  assert.ok(more>.05&&more<.25,`wild gems came ${Math.round(more*100)}% more often`);
  const counts=['R','B','G','Y','P'].map(color=>wild[color]);
  assert.ok(Math.max(...counts)/Math.min(...counts)<1.05);
});

test('fewer stones fall as they pile up, and none at the limit',()=>{
  const clear=draw('R').S,half=draw('R',{stones:5}).S;
  assert.ok(half>clear*.4&&half<clear*.6);
  assert.equal(draw('R',{stones:10}).S,undefined);
  assert.equal(draw('R',{stones:30}).S,undefined);
});

test('about 2 in 100 colored gems are shiny, and never stones, bombs or shard gems',()=>{
  let seed=11;
  const math=Object.create(Math);
  math.random=()=>(seed=seed*48271%2147483647)/2147483647;
  const ctx=vm.createContext({...require('./no-homes.cjs'),Math:math,board:[['R']],ROWS:1,COLS:1,classData:{color:'R',wildRate:.04},
    skillsTaken:new Set(),lasting:{},enemy:{},playerHitsThisFight:0});
  vm.runInContext(source,ctx);
  const gems=Array.from({length:100000},()=>ctx.randGem());
  const shiny=gems.filter(gem=>gem.endsWith('+'));
  assert.ok(shiny.length>1700&&shiny.length<2100,`${shiny.length} of 100000`);
  assert.deepEqual([...new Set(shiny)].sort(),['B+','G+','N+','P+','R+','W+','Y+']);
});
