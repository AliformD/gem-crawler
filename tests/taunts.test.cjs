// Every enemy talks, and only at moments that can happen to it. See docs/taunts.md.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {game}=require('./fight-fixture.cjs');
const run=game();
const read=code=>JSON.parse(run(`JSON.stringify(${code})`));
const taunts=read('TAUNTS'),moments=read('TAUNT_MOMENTS'),after=read('AFTER_FIGHT');
const foes=read('allFoes().map(({id,name,isBoss})=>({id,name,isBoss}))');

test('every enemy has at least five lines for the fight, last words and a gloat',()=>{
  assert.deepEqual(Object.keys(taunts).sort(),foes.map(({id})=>id).sort());
  for(const {id,isBoss} of foes){
    const said=taunts[id];
    const inFight=Object.entries(said).filter(([moment])=>!after.includes(moment)).flatMap(([,lines])=>lines);
    assert.ok(inFight.length>=(isBoss?10:5),`${id} has ${inFight.length} lines`);
    for(const moment of ['start','hurt','low',...after,...(isBoss?['again']:[])])assert.ok(said[moment]?.length,`${id} has nothing for ${moment}`);
    for(const moment of Object.keys(said))assert.ok(moments[moment],`${id}: no moment called ${moment}`);
  }
});

test('no two enemies share a line, and every line fits its bubble',()=>{
  const lines=Object.entries(taunts).flatMap(([id,said])=>Object.values(said).flat().map(line=>({id,line})));
  const seen=new Map();
  for(const {id,line} of lines){
    assert.ok(!seen.has(line.toLowerCase()),`${id} and ${seen.get(line.toLowerCase())} both say: ${line}`);
    seen.set(line.toLowerCase(),id);
    assert.ok(line.length<=70,`${id}, ${line.length} letters: ${line}`);
    assert.doesNotMatch(line,/[—–<>]/,line);
  }
});

test('an enemy says all its lines before it repeats one, without the luck of a run',()=>{
  for(const file of ['src/taunts.js','src/effects/talk-effects.js'])
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),/\b(chance|shuffle|pickOne|randomCells)\(/);
  const {length}=taunts.dragon.start;
  const said=read(`Array.from({length:${length}},()=>pickTaunt({id:'dragon'},'start',Math.random()))`);
  assert.equal(new Set(said).size,length);
  assert.ok(run("pickTaunt({id:'dragon'},'start',.5)"));
  assert.equal(run("pickTaunt({id:'slime'},'rise',.5)"),'');
});
