const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

function fixture(rows,combo=0){
  const noop=()=>{};
  const game=vm.createContext({
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    UNLOCK_COMBO:25,combo,comboTimer:null,bpCharges:{},relics:[],gcMeta:{shards:0},
    transitioning:false,document:{getElementById:()=>({children:[]})},
    watchForStuck:noop,updateComboBadge:noop,addLog:noop,showShape:noop,
    earnShards:n=>n,updateShardUI:noop,renderBoard:noop,checkEggsAtBottom:noop,
    clearTimeout:noop,randGem:()=>'S',floatTxt:noop,
    timers:[],setTimeout:(_,ms)=>game.timers.push(ms),
    effects:[],applyEffects:()=>game.effects.push(game.combo),
    events:[],
    playSound:(id,depth,groups)=>game.events.push([id,depth,groups?.length]),
    playClearEffects:(groups,depth)=>game.events.push(['fx',depth,groups.length]),
    sleep:ms=>game.events.push(['wait',ms])
  });
  for(const name of ['matching','bombs','match-resolution']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),game);
  }
  return game;
}

test('four reds unlock the following green triple, with synchronized cues per wave',async()=>{
  const game=fixture(['SSGGS','RRRRG']);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[1,2]);
  assert.equal(game.combo,2);
  assert.deepEqual(game.events,[
    ['match',0,1],['fx',0,1],['wait',350],['wait',260],
    ['match',1,1],['fx',1,1],['wait',350],['wait',260]
  ]);
  assert.deepEqual(game.timers,[]);
});

test('each connected cascade clear advances the streak independently',async()=>{
  const game=fixture(['SGGBBS','GRRRRB'],2);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[3,5]);
});

test('a triple breaks a prior streak before scoring, including its gravity triple',async()=>{
  const game=fixture(['SGGS','RRRG'],3);
  await game.resolveMatches(game.findMatchGroups());
  assert.deepEqual(game.effects,[0,0]);
  assert.equal(game.combo,0);
});

test('a plus is a single connected clear even where runs intersect',async()=>{
  const game=fixture(['SRS','RRR','SRS']);
  await game.resolveMatches(game.findMatchGroups());
  assert.equal(game.combo,1);
  assert.deepEqual(game.timers,[]);
});

test('a killing clear cannot start a delayed blast that outlives the encounter',async()=>{
  const game=fixture(['KKSS','RRRR']);
  game.applyEffects=()=>{game.transitioning=true;};
  await game.resolveMatches(game.findMatchGroups());
  assert.equal(game.events.some(([id])=>id==='bomb'),false);
});
