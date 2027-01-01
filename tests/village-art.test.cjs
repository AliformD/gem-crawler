'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

const css=read('styles/village.css');
const camp=read('src/camp-data.js');
const vm=require('node:vm');
const game=vm.createContext({stockArt:key=>key,matchMedia:()=>({matches:false}),shuffle:list=>list,profile:{},ITEMS:{},document:{getElementById:()=>({addEventListener(){}})}});
for(const file of ['camp-data','camp','village-art'])vm.runInContext(read(`src/${file}.js`),game);
const run=code=>vm.runInContext(code,game);
const face=worker=>run(`faceArt(${JSON.stringify(worker)})`);

test('every picture on every board is in the stylesheet and on disk',()=>{
  const used=new Set();
  const collect=html=>{for(const [,name] of html.matchAll(/((?:paint|ground)-[\w-]+)/g))used.add(name);};
  for(const shape of ['wide','tall'])for(let level=1;level<=10;level++)collect(run(`(()=>{
    // The buildings take other plots every time.
    const ids=Object.keys(BUILDINGS).flatMap(copyKeys),plots=DISTRICTS.flatMap(district=>district.plots).slice(1);
    const place={seed:${level},lands:REGIONS.flatMap(region=>region.lands),built:Object.fromEntries(ids.map(id=>[id,Math.min(${level},buildingOf(id).levels.length)])),
      plots:Object.fromEntries(ids.map((id,at)=>[id,id==='hall'?'hall':plots[(at*5+${level})%plots.length]]))};
    place.built.hall=10;
    if(new Set(Object.values(place.plots)).size!==ids.length)throw Error('two buildings on one plot');
    return REGIONS.map(region=>landArea(place,'${shape}',region)).join('')+DISTRICTS.map(district=>villageArea(place,'${shape}',{hall:'build'},district)).join('');})()`));
  assert.ok(used.size>40);
  for(const name of used){
    const file=css.match(new RegExp(`\\.${name}\\{background-image:url\\((.+?)\\)`))?.[1];
    assert.ok(file,name);
    assert.ok(fs.existsSync(path.join(root,'styles',file)),file);
  }
});

test('every building has a picture, a drawing and a plot to stand on',()=>{
  assert.equal(run('Object.keys(BUILDINGS).filter(id=>!PICTURES[id]).join()'),'');
  const drawings=vm.createContext({});
  vm.runInContext(read('src/art.js'),drawings);
  const ids=JSON.parse(run('JSON.stringify([...Object.keys(BUILDINGS),...Object.keys(JOB_TYPES).filter(id=>!JOB_TYPES[id].tier||id==="bandits")])'));
  for(const id of ids)assert.ok(vm.runInContext('ART',drawings)[id],id);
  assert.ok(run('DISTRICTS.flatMap(district=>district.plots).length>=Object.keys(BUILDINGS).flatMap(copyKeys).length'));
  assert.equal(run(`['wide','tall'].every(shape=>DISTRICTS.every(({plots})=>plots.every(plot=>lotAt(plot,BOARD_LAYOUTS[shape]).every(Number.isFinite))))`),true);
});

test('every good has its own picture on the sheet',()=>{
  const goods=[...Object.keys(eval('('+camp.match(/const GOODS=(\{.*?\})/)[1]+')')),'R','G','B','Y','P','gold','shards'];
  const spots=goods.map(key=>css.match(new RegExp(`\\[data-goods=${key}\\]\\{background-position:(.+?)\\}`))?.[1]);
  assert.ok(spots.every(Boolean));
  assert.equal(new Set(spots).size,goods.length);
});

test('every face has a place of its own on a sheet, and a hurt worker looks different',()=>{
  const faces=Array.from({length:run('FACES')},(_,at)=>face({face:at}));
  assert.equal(new Set(faces).size,35);
  assert.equal(faces.filter(html=>html.includes('second')).length,15);
  for(let at=0;at<35;at++)assert.notEqual(faces[at],face({face:at,hurt:2}));
  for(const file of ['faces.webp','faces-2.webp'])assert.ok(fs.existsSync(path.join(root,'styles/village',file)));
  assert.equal(run('new Set(Object.values(WORKER_NAMES).flat()).size'),run('Object.values(WORKER_NAMES).flat().length'));
});

test('every wild place and every shard upgrade has a painted icon, each in one sheet only',()=>{
  const drawings=vm.createContext({});
  vm.runInContext(read('src/art.js')+read('src/upgrades.js'),drawings);
  const ask=code=>JSON.parse(vm.runInContext(`JSON.stringify(${code})`,drawings));
  const sheets=ask('ICON_SHEETS'),all=Object.values(sheets).flat();
  assert.equal(new Set(all).size,all.length);
  for(const list of Object.values(sheets))assert.equal(list.length,24);
  const places=JSON.parse(run('JSON.stringify(Object.keys(JOB_TYPES).filter(id=>!JOB_TYPES[id].tier))'));
  const upgrades=ask('[...SHARED_UPGRADES,...Object.values(UNIQUE_UPGRADES).flat()].map(item=>item.face||item.id)');
  for(const id of [...places,...upgrades,'paper','leaf','seal','blueprint','cardcase'])assert.ok(all.includes(id),id);
  for(const sheet of Object.keys(sheets)){
    const file=read('styles/fight-art.css').match(new RegExp(`data-sheet=${sheet}\\]\\{--sheet:url\\((.+?)\\)`))?.[1];
    assert.ok(file&&fs.existsSync(path.join(root,'styles',file)),sheet);
  }
});

test('every home talent, every card from a home or the Card Workshop and every piece of the trade stall is painted',()=>{
  const painted=[...read('src/art.js').match(/const ICON_SHEETS=\{[\s\S]*?\n\};/)[0].matchAll(/'([\w-]+)'/g)].map(([,id])=>id);
  const talents=[...read('src/hero-homes.js').matchAll(/\{id:'(\w+)',tier/g)].map(([,id])=>id);
  assert.equal(talents.length,30);
  const cards=[...read('src/made-cards.js').matchAll(/^  (\w+):\{plan:/gm),...read('src/hero-stat-cards.js').matchAll(/^  (\w+):\{only:/gm)].map(([,id])=>id);
  assert.ok(cards.length>=19);
  for(const id of [...talents,...cards.filter(id=>id!=='polishing_cloth')])assert.ok(painted.includes(id),id);
  const css=read('styles/trade.css'),files=[...css.matchAll(/url\(([\w/.-]+)\)/g)].map(([,file])=>file);
  for(const file of files)assert.ok(fs.existsSync(path.join(root,'styles',file)),file);
  for(const [,id] of read('src/trade.js').matchAll(/^  (\w+):\{name:'\w+',hall/gm))assert.ok(css.includes(`.town-${id}{`),id);
});
