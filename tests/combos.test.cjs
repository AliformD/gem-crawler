const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(rows,combo=0){
  const noop=()=>{};
  const game=vm.createContext({...require('./no-homes.cjs'),classKey:'warlord',stonesBroken(){},isStone:()=>false,checkEnemyDead(){},enemy:{},
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    comboGrew(){},noteCleared(){},canMoveBomb:()=>false,lastClear:{},useBombMove(){},comboSaved:()=>false,ownGems:()=>0,drawForColor(){},breaksRow:({color,cells})=>color==='N'&&cells.length>=4,endGemBoosts(){},lasting:{},combo,comboTimer:null,bpCharges:{},relics:[],gcMeta:{shards:0},
    transitioning:false,document:{getElementById:()=>({children:[]})},
    watchForStuck:noop,updateComboBadge:noop,addLog:noop,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,showShape:noop,
    earnShards:n=>n,updateShardUI:noop,renderBoard:noop,checkEggsAtBottom:noop,
    clearTimeout:noop,randGem:()=>'S',floatTxt:noop,
    timers:[],setTimeout:(_,ms)=>game.timers.push(ms),
    effects:[],applyEffects:()=>game.effects.push(game.combo),
    events:[],
    playSound:(id,depth,groups)=>game.events.push([id,depth,groups?.length]),
    playClearEffects:(groups,depth)=>game.events.push(['fx',depth,groups.length]),
    sleep:ms=>game.events.push(['wait',ms])
  });
  for(const name of ['seed','cascade-show','matching','bombs','match-resolution']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),game);
  }
  return game;
}

test('four reds unlock the following green triple, with synchronized cues per wave',async()=>{
  const game=fixture(['SSGGS','RRRRG']);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[1,1.25]);
  assert.equal(game.combo,1.25);
  assert.deepEqual(game.events,[
    ['match',0,1],['fx',0,1],['wait',350],['wait',260],
    ['match',1,1],['fx',1,1],['wait',350],['wait',260]
  ]);
  assert.deepEqual(game.timers,[]);
});

test('every falling group of three adds a quarter',async()=>{
  const game=fixture(['SGGBBS','GRRRRB'],2);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[3,3.5]);
});

test('a moved triple ends the old combo, and what falls after it starts a new one',async()=>{
  const game=fixture(['SGGS','RRRG'],3);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[0,.25]);
  assert.equal(game.combo,.25);
});

test('a plus is a single connected clear even where runs intersect',async()=>{
  const game=fixture(['SRS','RRR','SRS']);
  await game.resolveMatches(game.findMatchGroups());
  assert.equal(game.combo,1.25);
  assert.deepEqual(game.timers,[]);
});

test('a killing clear cannot start a delayed blast that outlives the encounter',async()=>{
  const game=fixture(['KKSS','RRRR']);
  game.applyEffects=()=>{game.transitioning=true;};
  await game.resolveMatches(game.findMatchGroups());
  assert.equal(game.events.some(([id])=>id==='bomb'),false);
});

test('bigger groups are worth more, and cards can start a combo',async()=>{
  const worth=async(row,depth)=>{
    const game=fixture([row]);
    await game.resolveMatches(game.findMatchGroups(),depth);
    return game.combo;
  };
  assert.equal(await worth('RRR',0),0);      // moved
  assert.equal(await worth('RRR',1),.25);    // fell, or a card set it off
  assert.equal(await worth('RRRR',1),1);
  assert.equal(await worth('RRRRR',1),1.25);
  assert.equal(await worth('RRRRRRRR',1),2);
});
