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
  for(const choice of [50,100,150])assert.equal(scale(390,844,choice),1);
});
test('a chosen size never leaves too little room',()=>{
  assert.equal(scale(3823,2123,50),1.18);
  const most=scale(3823,2123,150);
  assert.ok(most>2.36&&2123/most>=659&&3823/most>=1059,String(most));
  assert.equal(scale(1366,768,150),1.16);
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
  const own='hero.s+enemy.s/powers,cards/log,relics.s';
  assert.equal(ask("layoutText(readLayout('hero,enemy/powers,cards/log,relics'))"),'hero,enemy/powers,cards/log,relics');   // saved before panels had sizes
  assert.equal(ask(`layoutText(readLayout('${own}'))`),own);
  assert.equal(ask(`layoutName('${own}')`),'own');
  for(const broken of ['','x','enemy/hero/cards','enemy,enemy,hero/relics,powers/cards,log','hero+enemy/powers,cards,relics/log','hero/powers,cards,relics/enemy.s+log.s'])assert.equal(ask(`layoutName('${broken}')`),'big',broken);
  for(const id of ['big','cards','log','small'])assert.equal(ask(`layoutName(layoutText(FIGHT_LAYOUTS.${id}))`),id);
});
const move=(from,...to)=>ask(`layoutText(movedPanel(readLayout('${from}'),${to.map(part=>JSON.stringify(part)).join()}))`);
const BIG='enemy,hero,relics/powers,cards,log/';
test('moving a panel keeps all six',()=>{
  assert.equal(move(BIG,'log','below'),'enemy,hero,relics/powers,cards/log');
  assert.equal(move(BIG,'log','left','hero'),'enemy,log,hero,relics/powers,cards/');
  assert.equal(move(BIG,'enemy','below'),'hero,relics/powers,cards,log/enemy');
});
test('two panels share a row as small ones, and the one left behind gets it all',()=>{
  const pair=move(BIG,'hero','left',null,'enemy',true);
  assert.equal(pair,'enemy.s+hero.s,relics/powers,cards,log/');
  assert.equal(move(BIG,'hero','left',null,'enemy',false),'hero.s+enemy.s,relics/powers,cards,log/');
  assert.equal(move(pair,'hero','right'),'enemy,relics/powers,cards,log,hero/');
  assert.equal(move(pair,'log','left',null,'enemy'),'enemy.s+hero.s,relics,log/powers,cards/','a full row takes no third');
});
test('a panel changes between big and small',()=>{
  const turn=(from,panel)=>ask(`layoutText(resizedPanel(readLayout('${from}'),'${panel}'))`);
  assert.equal(turn(BIG,'hero'),'enemy,hero.s,relics/powers,cards,log/');
  assert.equal(turn('enemy,hero.s,relics/powers,cards,log/','hero'),BIG);
  assert.equal(turn('enemy.s+hero.s,relics/powers,cards,log/','hero'),BIG);
});
test('board, columns and strip fit the window at every size of the board',()=>{
  const layouts=['big','cards','log','small',"enemy.s+hero.s,relics/powers.s,log.s/cards","enemy.s,hero.s,relics/powers,cards,log/"];
  for(const [width,height] of [[1620,900],[1366,768],[1920,950],[3240,1800],[1060,660]])for(const layout of layouts){
    const steps=ask(`boardSteps(${width},${height},readLayout('${layout}'),12,12)`);
    assert.equal(steps.at(-1),100);
    let before=0;
    for(const share of steps){
      const {gem,board,left,right,strip}=ask(`fitFight(${width},${height},readLayout('${layout}'),${share},12,12)`),about=`${layout} ${share}% in ${width} by ${height}`;
      assert.ok(gem>before,about);
      before=gem;
      assert.ok(board+left+right+32+32<=width+1,`${about} is too wide`);
      if(gem>26)assert.ok(180+board+strip<=height+1,`${about} is too tall`);
    }
  }
});
