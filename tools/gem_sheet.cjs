'use strict';
// Paints styles/gems.webp, the one picture with all ten gems. The browser only has to copy
// a picture then, instead of drawing hundreds of little shapes for every gem that moves.
// Run it again after changing styles/stone-cuts.svg or the shard gem below:
//   node tools/gem_sheet.cjs            (needs Playwright with Chromium)
// A painted shard gem can replace the drawn one: node tools/gem_sheet.cjs shard.png
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const CELL=200;   // gems are up to about 130 real pixels wide on a 4K screen
const uri=(file,type)=>`data:${type};base64,${fs.readFileSync(file).toString('base64')}`;

// The purple shards of the top bar inside a clear prism.
const shards=uri(path.join(root,'styles/fight/powers.webp'),'image/webp');
const prism=`<svg viewBox="0 0 100 100" width="${CELL}" height="${CELL}"><defs>
  <linearGradient id="rim" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".2" stop-color="#ffb3ec"/><stop offset=".42" stop-color="#fff3b8"/><stop offset=".6" stop-color="#a9ffe0"/><stop offset=".8" stop-color="#9fc8ff"/><stop offset="1" stop-color="#e6b0ff"/></linearGradient>
  <radialGradient id="deep" cy=".55" r=".62"><stop stop-color="#7d5bb5"/><stop offset=".6" stop-color="#3a2466"/><stop offset="1" stop-color="#120726"/></radialGradient>
  <linearGradient id="glass" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset=".3" stop-color="#fff" stop-opacity=".06"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#d9c6ff" stop-opacity=".45"/></linearGradient></defs>
  <polygon points="50,2 92,24 92,76 50,98 8,76 8,24" fill="url(#deep)"/>
  <svg x="11" y="9" width="78" height="82" viewBox="436 286 134 128" overflow="hidden"><image href="${shards}" width="864" height="576" style="filter:brightness(1.3) saturate(1.15)"/></svg>
  <polygon points="50,2 92,24 76,31 50,17 24,31 8,24" fill="#fff" opacity=".5"/>
  <polygon points="8,24 24,31 24,69 8,76" fill="#ffd6f4" opacity=".34"/>
  <polygon points="92,24 76,31 76,69 92,76" fill="#b9e4ff" opacity=".2"/>
  <polygon points="8,76 24,69 50,83 76,69 92,76 50,98" fill="#cfa8ff" opacity=".26"/>
  <polygon points="24,31 50,17 76,31 76,69 50,83 24,69" fill="url(#glass)" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>
  <path d="M50,2V17M92,24 76,31M92,76 76,69M50,98V83M8,76 24,69M8,24 24,31" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>
  <polygon points="50,2 92,24 92,76 50,98 8,76 8,24" fill="none" stroke="url(#rim)" stroke-width="4" stroke-linejoin="round"/></svg>`;

(async()=>{
  const painted=process.argv[2];
  const shard=painted?`<img src="${uri(path.resolve(painted),'image/png')}" width="${CELL}" height="${CELL}">`:prism;
  const cuts=fs.readFileSync(path.join(root,'styles/stone-cuts.svg'),'utf8').replace('<svg',`<svg width="${CELL*10}" height="${CELL}"`);
  const browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:CELL*10,height:CELL}});
  // The last place of the drawn sheet held the old shard gem.
  await page.setContent(`<body style="margin:0"><div style="width:${CELL*9}px;overflow:hidden">${cuts}</div><div style="position:absolute;left:${CELL*9}px;top:0">${shard}</div>`);
  await page.waitForTimeout(300);
  const png=await page.screenshot({omitBackground:true});
  const webp=await page.evaluate(async data=>{
    const img=new Image();img.src=data;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
    canvas.getContext('2d').drawImage(img,0,0);
    return canvas.toDataURL('image/webp',.95);
  },'data:image/png;base64,'+png.toString('base64'));
  fs.writeFileSync(path.join(root,'styles/gems.webp'),Buffer.from(webp.split(',')[1],'base64'));
  await browser.close();
})();
