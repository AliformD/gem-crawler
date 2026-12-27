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
const names=eval(camp.match(/const WORKER_NAMES=(\[.*?\])/)[1]);
const game=new Function('WORKER_NAMES','LANDS','BOARD_PLACES','matchMedia',read('src/village-art.js')+';return {landBoard,villageBoard,faceArt}')(
  names,lands,lands.length+farLands.length,()=>({matches:false}));

test('every picture on every board is in the stylesheet and on disk',()=>{
  const used=new Set();
  const collect=html=>{for(const [,name] of html.matchAll(/((?:paint|ground)-[\w-]+)/g))used.add(name);};
  assert.equal(Object.keys(levels).length,11);
  for(const shape of ['wide','tall'])for(let level=0;level<=5;level++){
    const built=Object.fromEntries(Object.entries(levels).map(([id,most])=>[id,Math.min(level,most)]));
    // The other buildings stand on each other's plots.
    const others=Object.keys(levels).slice(1),plots={hall:'hall',...Object.fromEntries(others.map((id,at)=>[id,others[(at+level)%others.length]]))};
    const place={seed:level,lands:[...lands,...farLands],built:level?built:{hall:1},plots:level?plots:{hall:'hall'}};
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

test('every name has its own face, and a hurt worker looks different',()=>{
  const faces=names.map(name=>game.faceArt({name,look:3}));
  assert.equal(new Set(faces).size,20);
  assert.equal(faces[0],game.faceArt({name:names[0],look:99}));
  for(const name of names)assert.notEqual(game.faceArt({name}),game.faceArt({name,hurt:2}));
  assert.ok(faces.includes(game.faceArt({name:'Somebody',look:999999})));
});
