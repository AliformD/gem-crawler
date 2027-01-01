'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=file=>fs.readFileSync(`${__dirname}/../${file}`,'utf8');
const size=vm.createContext({});
vm.runInContext(read('src/screen-size.js'),size);
const scale=(...window)=>vm.runInContext(`scaleFor(${window})`,size);

test('a big screen enlarges the page, a laptop and a phone do not',()=>{
  assert.equal(scale(3823,2123),2.36);
  assert.equal(scale(2549,1415),1.57);      // the same monitor when Windows itself is set to 150%
  assert.equal(scale(1366,768),1);
  for(const choice of [80,100,150])assert.equal(scale(390,844,choice),1);
});
test('a chosen size never leaves too little room',()=>{
  assert.ok(scale(3823,2123,80)<scale(3823,2123));
  const most=scale(3823,2123,150);
  assert.ok(most>2.36&&2123/most>=749&&3823/most>=1179,String(most));
  assert.equal(scale(1366,768,150),1.02);
});
test('styles measure the window in page pixels',()=>{
  // Plain vw or vh would grow twice on a big screen. Write calc(50vw/var(--ui)).
  for(const file of fs.readdirSync(`${__dirname}/../styles`).filter(name=>name.endsWith('.css'))){
    const rules=read('styles/'+file).replace(/\/\*[^]*?\*\//g,'').replace(/@media[^{]*\{/g,'');
    assert.deepEqual([...rules.matchAll(/(?<![\w.#-])[\d.]+(?:vw|vh|dvh|svh|lvh|vmin|vmax)\b(?!\/var\(--ui\))[^;}]*/g)].map(match=>match[0]),[],file);
  }
});

// The part of fight-layout.js that needs no page.
const layouts=vm.createContext({});
vm.runInContext(read('src/fight-layout.js').split('// ── PUTTING THEM IN PLACE')[0],layouts);
const ask=code=>vm.runInContext(code,layouts);
test('a saved layout is read back, and a broken one becomes the usual one',()=>{
  const own='hero,enemy/powers,cards/log,relics';
  assert.equal(ask(`layoutText(readLayout('${own}'))`),own);
  assert.equal(ask(`layoutName('${own}')`),'own');
  for(const broken of ['','x','enemy/hero/cards','enemy,enemy,hero/relics,powers/cards,log','hero/powers,cards,relics/enemy,log'])assert.equal(ask(`layoutName('${broken}')`),'big',broken);
  for(const id of ['big','cards','log'])assert.equal(ask(`layoutName(layoutText(FIGHT_LAYOUTS.${id}))`),id);
});
test('moving a panel keeps all six, and tall ones stay beside the board',()=>{
  assert.equal(ask("layoutText(movedPanel(FIGHT_LAYOUTS.big,'log','below'))"),'enemy,hero,relics/powers,cards/log');
  assert.equal(ask("layoutText(movedPanel(FIGHT_LAYOUTS.big,'log','left','hero'))"),'enemy,log,hero,relics/powers,cards/');
  assert.equal(ask("movedPanel(FIGHT_LAYOUTS.big,'enemy','below')===FIGHT_LAYOUTS.big"),true);
});
