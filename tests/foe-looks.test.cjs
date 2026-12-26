// Every piece an enemy puts on the board has to show itself, see docs/worlds.md.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {game}=require('./fight-fixture.cjs');
const source=fs.readFileSync(path.join(__dirname,'../src/effects/foe-effects.js'),'utf8');

test('every mark, cover and tile says what it is and who put it there',()=>{
  const pieces=JSON.parse(game()(`JSON.stringify(Object.entries({...GEM_MARKS,...COVERS,...TILES}).map(([id,{tip,look={}}])=>({
    id,tip,color:look.color,says:typeof look.says==='function'?look.says(2):look.says,quiet:look.quiet||look.from,enter:look.enter})))`));
  assert.ok(pieces.length>20);
  for(const {id,tip,color,says,quiet,enter} of pieces){
    assert.match(tip||'',/^<b>.+<\/b>.+/,`${id} needs a tip`);
    assert.match(color||'',/^#/,`${id} needs a color`);
    assert.ok(says||quiet,`${id} needs a few words`);
    if(enter)assert.match(source,new RegExp(`\\n    ${enter}:\\[`),`${id}: no entrance called ${enter}`);
  }
});

test('pictures never use the luck of a run or change the board',()=>{
  assert.doesNotMatch(source.replace(/\/\/.*/g,''),/\b(chance|gemChance|shuffle|pickOne|randomCells|randGem)\(|board\[[^=\n]*\]=[^=]/);
});
