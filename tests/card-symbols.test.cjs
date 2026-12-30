'use strict';

// Cards are written in words and shown as symbols. Every card must survive that.
const assert=require('node:assert/strict');
const test=require('node:test');
const {game}=require('./fight-fixture.cjs');

const plain=html=>html.replace(/<i [^>]*data-sym="(\w+)".*?<\/i>/gs,'[$1]').replace(/<i [^>]*gem-sign any.*?<\/i>/gs,'[any]')
  .replace(/<i class="turns-into.*?<\/i>/g,'>').replace(/<i [^>]*?(next)?" data-t="(\w)".*?<\/i>/gs,(_,next,color)=>`[${next?'next ':''}${color}]`)
  .replace(/<\/span>(?=<span class="line)/g,' | ').replace(/<.*?>/g,'');

test('words become symbols',()=>{
  const run=game();
  const cases={
    'Deal 25 damage. Heal 25 health.':'25[damage] | +25[health]',
    'Draw a card. Gain 8 mana.':'+1[card] | +8[mana]',
    'Turn up to 5 stones into green gems.':'up to 5[S] > [G]',
    'Turn 5 random gems wild.':'5[any] > [W]',
    'The enemy hits 40% weaker for 2 turns.':'[foe] −40% for 2[turn]',
    'The enemy waits 1 more turn.':'[foe] +1[turn]',
    'Next red match heals 5 health.':'[next R] +5[health]',
    'Deal 12 damage, or 24 if you just cleared red gems.':'12[damage], or 24 after [R]',
    'Lose 12 health. Add 2 to your combo.':'−12[health] | +2[combo]'
  };
  for(const [words,signs] of Object.entries(cases))assert.equal(plain(run(`symbols(${JSON.stringify(words)})`)),signs,words);
});

test('every card shows symbols and keeps its words',()=>{
  const run=game();
  const broken=run(`Object.keys(CARDS).filter(id=>[1,2,3,4].some(rank=>{
    const card=newCard(id,rank),face=cardSymbols(card);
    return !face||/[{}]|undefined|NaN/.test(face+extraCorner(card)+cardWords(card))||!cardWords(card).includes(cardText(card));
  })).join()`);
  assert.equal(broken,'');
});

test('the top right corner shows what a card takes besides mana',()=>{
  const run=game();
  assert.match(run("extraCorner(newCard('coin_toss'))"),/data-sym="gold".*<b>4<\/b>/);
  assert.match(run("extraCorner(newCard('red_rally'))"),/data-t="R".*<b>3<\/b>/);
  assert.match(run("cardWords(newCard('red_rally'))"),/^Play after clearing 3 red gems\. Draw 2 cards\./);
  assert.match(run("extraCorner(newCard('chain_reaction'))"),/data-sym="combo".*<b>3<\/b>/);
  assert.equal(run("extraCorner(newCard('fireball'))"),'');
});

test('every card, hero, map stop and coin has its own painted picture',()=>{
  const run=game();
  const missing=run(`JSON.stringify([...Object.entries(CARDS).map(([id,card])=>card.art||id),...Object.keys(CLASSES),...Object.keys(NODE_LOOKS),...Object.keys(SYMBOLS).map(id=>'sign_'+id)]
    .filter(id=>!Object.values(ICON_SHEETS).some(ids=>ids.includes(id))))`);
  assert.equal(missing,'[]');
});

test('every card has a painted frame',()=>{
  const run=game(),fs=require('node:fs'),path=require('node:path'),styles=path.join(__dirname,'../styles');
  const css=fs.readFileSync(path.join(styles,'cards.css'),'utf8');
  for(const frame of new Set(JSON.parse(run('JSON.stringify(Object.values(CARDS).map(cardFrame))')))){
    const files=css.match(new RegExp(`\\[data-frame=${frame}\\]\\{(.*)\\}`))?.[1].match(/cards\/[\w-]+\.webp/g);
    assert.equal(files?.length,3,`${frame} has no frame, strip or crest`);
    for(const file of files)assert.ok(fs.existsSync(path.join(styles,file)),file);
  }
});
