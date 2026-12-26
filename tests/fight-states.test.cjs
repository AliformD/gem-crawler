const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');
const ids=(run,side)=>[...run(`${side}States().map(state=>state.id)`)];

test('Frenzy counts down and lights up for the match that deals triple damage', async () => {
  const run=game();
  const frenzy=()=>run('heroStates().find(state=>state.id==="frenzy")');
  run('frenzyCount=0;frenzyReady=false');
  assert.equal(frenzy().badge,4);
  assert.equal(frenzy().tone,'calm');
  run('frenzyCount=3');
  assert.equal(frenzy().loud,true);
  const before=run('totals().damage');
  await run("clear('R')");
  assert.equal(run('totals().damage')-before,3*18);
  assert.equal(frenzy().tone,'calm');
  run('frenzyReady=true');   // what Bloodrage does
  assert.equal(frenzy().badge,'×3');
});

test('poison, weaken and cards stand beside the one they work on', () => {
  const run=game();
  run("playerPoison=2;poisonStacks=3;enemy.weakenTurns=2;for(const id of ['ember_aura','venom','marked'])lasting[id]={value:4,turns:3,cards:[]}");
  assert.deepEqual(ids(run,'hero'),['frenzy','poison','ember_aura']);
  assert.deepEqual(ids(run,'foe'),['poison','weak','marked']);
  assert.equal(run("foeStates()[0].badge"),3*2+4*4);
});

test('every hero, lasting card and enemy line has a drawing and words', () => {
  const run=game();
  assert.deepEqual([...run(`(()=>{
    const bad=[];
    const check=(label,list)=>{for(const state of list)if(!state.name||!painted(state.art)||!state.tip&&state.id!=='status')bad.push(label+' '+state.id);};
    for(const [id,card] of Object.entries(CARDS))if(card.kind==='lasting')lasting[id]={value:card.v[0],turns:2,cards:[]};
    for(const hero of Object.keys(CLASSES)){classKey=hero;classData=CLASSES[hero];check(hero,heroStates());}
    for(const world of Object.values(WORLDS))for(const foe of [...world.basic,...world.strong,world.boss].filter(Boolean)){
      spawnEnemy(foe.isBoss?'boss':'basic',0,foe.id);
      enemy.onStart?.();
      check(foe.id,foeStates());
    }
    return bad;
  })()`)],[]);
});
