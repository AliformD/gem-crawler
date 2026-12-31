'use strict';
// The village tools of dev mode.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {game}=require('./fight-fixture.cjs');

const village=()=>{
  const run=game();
  run(fs.readFileSync(path.join(__dirname,'../src/dev-village.js'),'utf8'));
  run('profile.camp=null');
  return run;
};
// No two buildings on one plot, nobody in two places, no seat too many, nothing above its top level.
const sound=`(()=>{
  const place=camp(),plots=Object.values(place.plots),crews=allPosts(place).flatMap(post=>post.crew);
  return new Set(plots).size===plots.length&&plots.every(plotOpen)&&Object.keys(place.built).every(key=>place.plots[key])
    &&new Set(crews).size===crews.length&&allPosts(place).every(post=>post.crew.length<=postRules(post).seats)
    &&Object.keys(place.built).every(key=>place.built[key]<=buildingOf(key).levels.length&&Math.max(1,...buildingOf(key).levels.slice(0,place.built[key]).map(level=>level.hall||1))<=place.built.hall);
})()`;

test('one press gives a new save a small village at work, with people to spare',()=>{
  const run=village();
  run('advanceVillage()');
  assert.equal(run('JSON.stringify(camp().built)'),'{"hall":2,"farm":2,"sawmill":1,"stoneyard":1,"lodge":1}');
  assert.equal(run('[camp().workers.length,camp().workers.filter(({id})=>postOf(id)).length].join()'),'10,6');
  assert.equal(run(sound),true);
  // It goes on like any other village.
  const wood=run('camp().wood');
  run('for(let i=0;i<5;i++)campStep()');
  assert.ok(run('camp().wood')>wood);
});

test('every press goes one Great Hall further, up to the last one',()=>{
  const run=village();
  for(const hall of [2,3,4,5,6,7,8,9,10,10]){
    run('advanceVillage()');
    assert.equal(run(`buildingLevel('hall')`),hall);
    assert.equal(run('camp().workers.length'),hall*5);
    assert.equal(run(sound),true,`Great Hall ${hall}`);
  }
  // Everything in the plan was allowed at its time.
  assert.equal(run(`DEV_STAGES.flat().filter((key,at,all)=>all.filter(other=>other===key).length>buildingLevel(key)).join()`),'');
});

test('building work under way is not counted twice, and the run keeps its luck',()=>{
  const run=village();
  run(`Object.assign(camp(),{wood:500,stone:500});startBuilding('farm',1);`);
  assert.equal(run(`!!buildSite('farm')`),true);
  const luck=run('JSON.stringify(dice)');
  run('advanceVillage();for(let i=0;i<20;i++)campStep()');
  assert.equal(run(`[buildSite('farm'),buildingLevel('farm')].join()`),',2');
  assert.equal(run('JSON.stringify(dice)'),luck);
  assert.equal(run(sound),true);
});
