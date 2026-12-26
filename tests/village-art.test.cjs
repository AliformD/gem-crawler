'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

const css=read('styles/village.css');
const camp=read('src/camp.js');
const lands=eval(camp.match(/const LANDS=(\[.*?\])/)[1]),farLands=eval(camp.match(/const FAR_LANDS=(\[.*?\])/)[1]);
const levels=Object.fromEntries([...camp.matchAll(/^  (\w+):\{name:.*?levels:\[([\s\S]*?)\]\}/gm)].map(([,id,list])=>[id,list.match(/\{text:/g).length]));
const game=new Function('LANDS','BOARD_PLACES','buildingLevel','matchMedia',read('src/village-art.js')+';return {landBoard,villageBoard,faceArt}')(
  lands,lands.length+farLands.length,id=>levels[id],()=>({matches:false}));

test('every picture on every board is in the stylesheet and on disk',()=>{
  const used=new Set();
  const collect=html=>{for(const [,name] of html.matchAll(/((?:paint|ground)-[\w-]+)/g))used.add(name);};
  assert.equal(Object.keys(levels).length,10);
  for(const shape of ['wide','tall'])for(let level=0;level<=5;level++){
    const built=Object.fromEntries(Object.entries(levels).map(([id,most])=>[id,Math.min(level,most)]));
    const place={seed:level,lands:[...lands,...farLands],built};
    for(const far of [false,true])collect(game.landBoard(place,shape,far));
    collect(game.villageBoard(place,shape,{hall:'build'}));
  }
  assert.ok(used.size>30);
  for(const name of used){
    const file=css.match(new RegExp(`\\.${name}\\{background-image:url\\((.+?)\\)`))?.[1];
    assert.ok(file,name);
    assert.ok(fs.existsSync(path.join(root,'styles',file)),file);
  }
});

test('every good has its own picture on the sheet',()=>{
  const goods=[...Object.keys(eval('('+camp.match(/const GOODS=(\{.*?\})/)[1]+')')),'R','G','B','Y','P','gold','shards'];
  const spots=goods.map(key=>css.match(new RegExp(`\\[data-goods=${key}\\]\\{background-position:(.+?)\\}`))?.[1]);
  assert.ok(spots.every(Boolean));
  assert.equal(new Set(spots).size,goods.length);
});

test('a worker always keeps the same face and shows a bandage only while hurt',()=>{
  assert.equal(game.faceArt({look:42}),game.faceArt({look:42}));
  for(let look=0;look<200;look++)assert.notEqual(game.faceArt({look}),game.faceArt({look,hurt:2}));
});
