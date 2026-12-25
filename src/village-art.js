'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: DRAWINGS
// ═══════════════════════════════════════════════════════
// Everything here returns SVG text. A building stands on (0,0), about 150 wide
// and up to 170 high, so the same drawing works large and small.
function seededRandom(seed){
  let state=seed||1;
  return ()=>{
    state=Math.imul(state^state>>>15,1|state);
    state^=state+Math.imul(state^state>>>7,61|state);
    return ((state^state>>>14)>>>0)/4294967296;
  };
}
const shape=(d,fill,extra='')=>`<path d="${d}" fill="${fill}" ${extra}/>`;
const box=(x,y,w,h,fill,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const dot=(x,y,r,fill,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const oval=(x,y,rx,ry,fill,extra='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const at=(x,y,art,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const INK='stroke="#2c1d17" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';

// ── BUILDING PARTS ───────────────────────────────────
const windowArt=(x,y,w=13,h=16)=>box(x,y,w,h,'#ffd774',`rx="2" ${INK}`)+shape(`M${x+w/2} ${y}v${h}M${x} ${y+h/2}h${w}`,'none','stroke="#5a3b22" stroke-width="2"');
const doorArt=(x,y,w=18,h=30,color='#6b4023')=>shape(`M${x} ${y}v${-h+w/2}a${w/2} ${w/2} 0 0 1 ${w} 0v${h-w/2}z`,color,INK)+dot(x+w-5,y-h/2+3,1.8,'#f3c55e');
const flagArt=(x,y,color,h=30)=>shape(`M${x} ${y}v${-h}`,'none',INK)+`<path class="flag" d="M${x} ${y-h}q9 -5 17 0t9 0v13q-8 4 -15 0t-11 0z" fill="${color}" ${INK}/>`;
const smokeArt=(x,y)=>`<g class="smoke">${dot(x,y,5,'#ffffff77')}${dot(x+4,y-11,7,'#ffffff55')}${dot(x-1,y-25,9,'#ffffff33')}</g>`;
const beam=d=>shape(d,'none','stroke="#6d4427" stroke-width="4.5" stroke-linecap="round"');
// A house seen from the corner: the front with its gable, then the long side.
function houseArt({x=0,y=0,w=54,h=42,peak=34,side=62,wall='#e9d5a9',shade='#c9ae7d',roof='#b4543a',dark='#8f3d2b',timber=true}){
  const rows=[.33,.66].map(t=>`M${x+w/2+(w/2+4)*t} ${y-h-peak+(peak+5)*t}h${side}`).join('');
  return shape(`M${x} ${y}v${-h}l${w/2} ${-peak}l${w/2} ${peak}v${h}z`,wall,INK)
    +box(x+w,y-h,side,h,shade,INK)
    +(timber?beam(`M${x+4} ${y-h}h${w-8}M${x+w/2} ${y-h-peak+12}v${peak-14}M${x+w+side/2} ${y-h+7}v${h-9}`):'')
    +shape(`M${x+w/2} ${y-h-peak-4}h${side}l${w/2+5} ${peak+9}h${-side}z`,roof,INK)
    +shape(rows,'none',`stroke="${dark}" stroke-width="2.5"`)
    +shape(`M${x-6} ${y-h+6}l${w/2+6} ${-peak-10}l${w/2+5} ${peak+9}`,'none',`stroke="${dark}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`);
}
function towerArt(x,y,w,h,wall,shade,roof,dark){
  return box(x,y-h,w,h,wall,INK)+box(x+w*.62,y-h,w*.38,h,shade)+box(x,y-h,w,h,'none',INK)
    +shape(`M${x-6} ${y-h}l${w/2+6} ${-w*1.15}l${w/2+6} ${w*1.15}z`,roof,INK)
    +shape(`M${x+w/2} ${y-h-w*1.15}l${w/2+6} ${w*1.15}h${-w*.4}z`,dark);
}
const chimneyArt=(x,y,h=26,w=14)=>box(x,y-h,w,h,'#8d8078',INK)+box(x-2,y-h-4,w+4,6,'#6f635d',INK);
const crateArt=(x,y,s=16)=>box(x,y-s,s,s,'#b98445',INK)+shape(`M${x} ${y-s}l${s} ${s}`,'none','stroke="#7d5327" stroke-width="2.5"');
const barrelArt=(x,y)=>shape(`M${x} ${y}q-4 -10 0 -20h14q4 10 0 20z`,'#a26a36',INK)+shape(`M${x-1} ${y-6}h16M${x-1} ${y-14}h16`,'none','stroke="#4d4440" stroke-width="2.5"');
const fenceArt=(x,y,count,gap=14)=>Array.from({length:count},(_,i)=>box(x+i*gap,y-15,5,15,'#a9743f',INK)).join('')+shape(`M${x} ${y-9}h${(count-1)*gap+5}`,'none','stroke="#8a5a2c" stroke-width="3.5"');
const crystalArt=(x,y,s,color,light)=>shape(`M${x} ${y}l${-s*.35} ${-s*.75}l${s*.35} ${-s*.5}l${s*.35} ${s*.5}z`,color,INK)+shape(`M${x} ${y}l${-s*.35} ${-s*.75}l${s*.35} ${-s*.5}z`,light);

// ── THE BUILDINGS ────────────────────────────────────
const BUILDING_ART={
  hall:level=>
    (level>3?flagArt(30,-118,'#f0b52e',26):'')+(level>4?flagArt(-58,-92,'#4ec8e8',26):'')
    +(level>2?towerArt(-86,-4,30,88,'#cfc6b8','#a89d8d','#3f6fae','#2d5083')+flagArt(-71,-126,'#f0b52e',22):'')
    +houseArt({x:-58,w:62,h:50,peak:42,side:76,wall:level>1?'#d8cfbf':'#e6cf9e',shade:level>1?'#b3a894':'#c5a873',roof:'#3f6fae',dark:'#2d5083',timber:level<2})
    +doorArt(-38,0,24,38)+windowArt(-33,-66,14,16)+windowArt(18,-38)+windowArt(52,-38)
    +(level>1?towerArt(58,2,32,78,'#cfc6b8','#a89d8d','#3f6fae','#2d5083')+windowArt(67,-58)+flagArt(74,-112,'#e8475a',24):flagArt(-27,-94,'#e8475a',26)),
  farm:level=>
    `<g>${[0,1,2].map(i=>shape(`M${-84+i*8} ${-2+i*9}h${66}`,'none','stroke="#7a5230" stroke-width="7" stroke-linecap="round"')+shape(Array.from({length:7},(_,j)=>`M${-80+i*8+j*10} ${-3+i*9}v-13m-4 4l4 4l4 -4`).join(''),'none','stroke="#eec14c" stroke-width="3" stroke-linecap="round"')).join('')}</g>`
    +houseArt({x:-8,y:-6,w:48,h:36,peak:30,side:44,wall:'#c24a3b',shade:'#983529',roof:'#8d7a66',dark:'#6c5c4c',timber:false})
    +shape('M6 -6v-26h20v26z','#7d2c22',INK)+shape('M6 -32l20 26M26 -32l-20 26','none','stroke="#f3e3c4" stroke-width="2.5"')+dot(16,-52,6,'#5c1f18',INK)
    +fenceArt(-88,28,6)
    +(level>1?shape('M-62 -10l6 -62h22l6 62z','#e6d8b8',INK)+shape('M-60 -70l15 -18l15 18z','#a5553c',INK)+`<g transform="translate(-45 -70)"><g class="mill">${[0,90,180,270].map(turn=>`<g transform="rotate(${turn})">${shape('M0 0v-42M0 -12h12v-29h-12','#f7edd2',INK)}</g>`).join('')}</g>${dot(0,0,4,'#6b4023',INK)}</g>`+doorArt(-52,-10,14,22):''),
  lodge:level=>
    chimneyArt(46,-66,30)+smokeArt(53,-104)
    +(level>1?houseArt({x:16,y:-12,w:40,h:58,peak:28,side:36,wall:'#e6c98f',shade:'#c0a066',roof:'#5d7f46',dark:'#455f34'})+windowArt(29,-58)+windowArt(66,-56):'')
    +houseArt({x:-56,w:56,h:40,peak:36,side:58,wall:'#f0d9a6',shade:'#cdb07a',roof:'#6c9150',dark:'#4f6d3a'})
    +doorArt(-38,0,20,32,'#8a4b28')+windowArt(8,-31,16,16)+windowArt(34,-31,16,16)+windowArt(-34,-57,12,12)
    +shape('M-60 -46h-20','none',INK)+box(-88,-42,22,20,'#8a5a2c',`rx="3" ${INK}`)+shape('M-82 -37h9v10h-9zM-73 -35q6 3 0 6','#f5c95f','stroke="#5a3b22" stroke-width="1.5"')
    +barrelArt(62,3)+barrelArt(78,6),
  prospector:level=>
    houseArt({x:-54,w:56,h:42,peak:36,side:60,wall:'#dccbe6',shade:'#b39fc4',roof:'#8347b5',dark:'#613089'})
    +doorArt(-36,0,20,32,'#5b3480')+windowArt(12,-32)+windowArt(38,-32)
    +crystalArt(-26,-52,20,'#4ec8e8','#b8f1ff')
    +crystalArt(74,4,34,'#a85df0','#d9b5ff')+crystalArt(90,6,22,'#e8475a','#ffb3bd')
    +(level>1?crystalArt(-70,6,42,'#33b86c','#a6f0c6')+crystalArt(-86,8,26,'#f0b52e','#ffe9ac')+`<g class="glint">${crystalArt(30,-76,40,'#3f93f0','#b9dcff')}</g>`:''),
  smithy:level=>
    chimneyArt(40,-52,52,22)+smokeArt(51,-114)+dot(51,-112,7,'#ff9a3d88')
    +houseArt({x:-54,w:56,h:40,peak:28,side:62,wall:'#9b9793',shade:'#75716e',roof:'#54515c',dark:'#3b3943',timber:false})
    +shape('M-44 0v-22a18 18 0 0 1 36 0v22z','#2b1a16',INK)+shape('M-38 0q4 -22 12 -12q4 -14 10 0q6 -4 4 12z','#ff8a2a')+shape('M-32 0q4 -12 8 -6q4 -6 6 6z','#ffe07a')
    +windowArt(16,-30,18,14)
    +shape('M54 6h22v-6l-5 -5v-5h12q8 0 10 -8h-40v7l5 6v5l-4 6z','#5b6270',INK)
    +(level>1?shape('M-78 6l6 -46M-68 6l-2 -46M-58 6l-12 -46','none','stroke="#b9c3d1" stroke-width="4" stroke-linecap="round"')+shape('M-80 -26h26','none','stroke="#8a5a2c" stroke-width="5"')+flagArt(-26,-64,'#ff8a2a',22):''),
  tannery:()=>
    houseArt({x:-20,w:48,h:38,peak:30,side:46,wall:'#d8b283',shade:'#b08a5c',roof:'#8c6239',dark:'#6a4726'})
    +doorArt(-6,0,20,30)+windowArt(40,-29)
    +shape('M-88 4v-52M-34 4v-52M-92 -46h62','none','stroke="#7a4c26" stroke-width="5" stroke-linecap="round"')
    +shape('M-82 -44q10 6 18 0l3 12l-5 6l3 14q-9 6 -17 0l3 -14l-6 -6z','#c98b52',INK)+shape('M-58 -44q8 5 16 0l3 12l-4 6l2 12q-8 5 -15 0l2 -12l-6 -6z','#e6c79a',INK)
    +barrelArt(80,5),
  scriptorium:level=>
    towerArt(20,0,40,96,'#e4dccb','#bdb29c','#2f7f8d','#215d68')
    +houseArt({x:-60,w:48,h:36,peak:32,side:42,wall:'#efe4cd',shade:'#cbbd9f',roof:'#3a97a6',dark:'#286d79'})
    +doorArt(-45,0,18,28,'#275f69')+windowArt(-2,-28)+windowArt(33,-80,14,20)+windowArt(33,-42,14,18)
    +(level>1?shape('M66 -2v-54h26v54z','#d9cfba',INK)+shape('M63 -56a16 16 0 0 1 32 0z','#e0b04c',INK)+shape('M80 -66l17 -17','none','stroke="#6d4427" stroke-width="7" stroke-linecap="round"'):'')
    +shape('M-84 4l12 -6l12 6v-12l-12 -6l-12 6z','#fff6df',INK)+shape('M-72 -2v-12','none',INK),
  infirmary:()=>
    chimneyArt(36,-58,24)
    +houseArt({x:-54,w:56,h:42,peak:34,side:58,wall:'#f7f0e2',shade:'#d8cdb9',roof:'#4aa58a',dark:'#347a66'})
    +doorArt(-36,0,20,32,'#347a66')+windowArt(12,-32)+windowArt(36,-32)
    +shape('M-26 -48c-11 -8 -8 -17 -2 -17q2 0 2 3q0 -3 2 -3c7 0 9 9 -2 17z','#e8475a',INK)
    +[0,1,2,3].map(i=>dot(66+i*9,2-i%2*5,6,'#4f9b4a',INK)+dot(66+i*9,-1-i%2*5,2.5,i%2?'#ffd2ec':'#ffe27a')).join(''),
  yard:()=>
    fenceArt(-74,-26,11)
    +houseArt({x:14,y:-10,w:38,h:32,peak:22,side:34,wall:'#d9b98a',shade:'#b4925f',roof:'#a8413a',dark:'#7d2c28'})+doorArt(25,-10,16,24)
    +[-58,-22].map(x=>shape(`M${x} 6v-44M${x-15} -28h30`,'none','stroke="#7a4c26" stroke-width="5" stroke-linecap="round"')+oval(x,-20,9,14,'#e2bd72',INK)+dot(x,-44,8,'#e9cb8b',INK)).join('')
    +dot(70,-6,17,'#f4ead3',INK)+dot(70,-6,11,'#d9483f')+dot(70,-6,5,'#f4ead3')
    +flagArt(-82,6,'#e8475a',54),
  market:()=>
    [[-76,'#e8475a'],[4,'#3f93f0']].map(([x,color],index)=>
      box(x+4,-26,60,24,'#b98445',INK)+shape(`M${x+4} -26v-26M${x+64} -26v-26`,'none',INK)
      +shape(`M${x-4} -44l8 -22h60l8 22z`,'#fff3da',INK)+[0,1,2].map(i=>shape(`M${x+6+i*24} -66h10l3 22h-15z`,color)).join('')
      +[0,1,2,3].map(i=>dot(x+14+i*14,-29,6,index?['#8fc05a','#f0b52e','#e87a3a','#8fc05a'][i]:['#e8475a','#a85df0','#33b86c','#f0b52e'][i],INK)).join('')).join('')
    +crateArt(76,4)+crateArt(82,-12,13)+barrelArt(-12,10)
};
// An empty lot shows stakes and rope. A lot at work shows scaffolding.
const lotArt=()=>oval(0,-6,74,20,'#8f6d44','opacity=".55"')+shape('M-58 -2v-20M58 -2v-20M-36 -20v-16M40 -20v-16M-58 -18L-36 -32L40 -32L58 -18Z','none','stroke="#ecd9ac" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="7 5"');
const scaffoldArt=()=>shape('M-60 2v-84M-6 2v-96M50 2v-84M-66 -28h124M-66 -62h124M-60 -28l54 -34M50 -28l-56 -34','none','stroke="#c99a5b" stroke-width="5" stroke-linecap="round"')+crateArt(-40,4)+crateArt(-22,6,13)+shape('M20 4l34 -8M18 -2l34 -8','none','stroke="#e2bd82" stroke-width="5" stroke-linecap="round"');
const buildingArt=(id,level)=>oval(4,0,96,17,'#1c2413','opacity=".34"')+(level?BUILDING_ART[id](level):lotArt());

// ── NATURE ───────────────────────────────────────────
const pineArt=(tone='#2f6b45')=>box(-3,-8,6,10,'#6b4023')+shape('M0 -58l17 26h-9l14 24h-44l14 -24h-9z',tone,INK)+shape('M0 -58l17 26h-9l14 24h-22z','#0002');
const treeArt=(tone='#5a9443')=>box(-4,-16,8,18,'#7a4c26',INK)+shape('M-22 -22q-8 -16 8 -22q4 -16 18 -10q16 0 14 14q10 10 -2 20q-20 8 -38 -2z',tone,INK)+oval(-6,-36,7,5,'#ffffff2e');
const peakArt=(h=90,w=74,tone='#8d8a94')=>shape(`M${-w} 0L0 ${-h}L${w} 0z`,tone,INK)+shape(`M0 ${-h}L${w} 0H${w*.12}l-8 ${-h*.4}z`,'#0000002e')+shape(`M0 ${-h}l${-w*.3} ${h*.3}l${w*.13} ${-h*.06}l${w*.1} ${h*.1}l${w*.13} ${-h*.1}l${w*.24} ${h*.06}z`,'#f7f8ff',INK);
const rockArt=()=>shape('M-20 0l4 -15l13 -8l15 5l8 18z','#a09ca6',INK)+shape('M12 -18l8 18h-14z','#0000002a');
const grassArt=()=>shape('M-7 0l-3 -9M0 0v-12M7 0l3 -9','none','stroke="#d3cf6e" stroke-width="3" stroke-linecap="round"');
const columnArt=h=>box(-8,-h,16,h,'#d6cdb8',INK)+shape(`M-3 ${-h+4}v${h-8}M3 ${-h+4}v${h-8}`,'none','stroke="#a39a84" stroke-width="2"')+box(-12,-6,24,7,'#c2b89f',INK)+(h>40?box(-12,-h-6,24,8,'#c2b89f',INK):shape(`M-8 ${-h}l5 -7l4 5l7 -4v6z`,'#c2b89f',INK));
const LAND_ART={
  forest:random=>oval(0,0,128,72,'#3f7a45','opacity=".55"')+scatter(random,13,112,58,22,()=>random()<.6?pineArt(random()<.5?'#2f6b45':'#3b7d4c'):treeArt(random()<.5?'#5a9443':'#79a94a')),
  hills:random=>oval(0,8,132,60,'#8b8560','opacity=".6"')+at(-62,-10,peakArt(86,60))+at(58,-14,peakArt(100,66,'#827f8d'))+at(0,-2,peakArt(66,54,'#9a96a0'))+scatter(random,6,104,44,34,rockArt),
  water:random=>shape('M-122 6q-6 -50 52 -58q34 -20 84 -8q70 0 104 40q22 44 -44 62q-60 24 -124 10q-62 -4 -72 -46z','#d9c88c',INK)+shape('M-108 6q-4 -40 48 -48q32 -16 76 -6q60 0 90 32q16 34 -38 50q-56 20 -112 8q-56 -4 -64 -36z','#3f93c9')
    +shape('M-60 -10q9 -7 18 0t18 0M20 -22q9 -7 18 0t18 0M-30 24q9 -7 18 0t18 0M34 18q9 -7 18 0t18 0','none','stroke="#bfe9ff" stroke-width="3.5" stroke-linecap="round" class="waves"')
    +at(-104,34,treeArt('#6fa84a'),.8)+at(112,-22,pineArt(),.8)+scatter(random,3,120,60,90,grassArt),
  plains:random=>oval(0,4,130,64,'#c5b554','opacity=".6"')+[-1,0,1].map(i=>shape(`M${-86+i*10} ${i*24-8}q80 -16 164 0`,'none','stroke="#dfc255" stroke-width="13" stroke-linecap="round"')+shape(`M${-82+i*10} ${i*24-10}q80 -16 156 0`,'none','stroke="#f5e08a" stroke-width="4" stroke-dasharray="3 7"')).join('')+scatter(random,8,120,58,40,grassArt)+at(-108,-22,treeArt('#79a94a'),.8),
  ruins:random=>oval(0,4,126,62,'#8d8a78','opacity=".6"')+at(-66,-20,columnArt(66))+at(-34,-30,columnArt(34))+at(62,-26,columnArt(70))+at(92,-6,columnArt(26))+shape('M44 -96h36v11h-36z','#c2b89f',INK)+scatter(random,5,108,46,44,rockArt)+at(-104,18,pineArt('#4b6b52'),.8)
};
// Draws from back to front and keeps the middle free for the spot itself.
function scatter(random,count,rx,ry,hole,draw){
  const items=[];
  for(let tries=0;items.length<count&&tries<90;tries++){
    const turn=random()*Math.PI*2,far=Math.sqrt(random());
    const x=Math.cos(turn)*rx*far,y=Math.sin(turn)*ry*far;
    if(Math.hypot(x,y*1.6)<hole+16||items.some(item=>Math.hypot(item.x-x,(item.y-y)*1.7)<24))continue;
    items.push({x,y});
  }
  return items.sort((a,b)=>a.y-b.y).map(({x,y})=>at(x.toFixed(1),(y+14).toFixed(1),draw(),(.75+random()*.3).toFixed(2))).join('');
}

// ── BOARDS ───────────────────────────────────────────
// Two layouts, because a phone held upright needs a tall board.
const BOARD_LAYOUTS={
  wide:{w:1200,h:700,village:[600,372],zoom:.5,places:[[196,170],[470,132],[760,138],[1016,196],[1036,470],[768,598],[420,602],[164,452],
    [230,190],[600,140],[970,190],[230,520],[970,520],[600,580]],
    lots:{hall:[600,300],scriptorium:[340,210],lodge:[880,226],market:[606,470],farm:[196,372],prospector:[1040,350],smithy:[940,520],tannery:[330,566],infirmary:[410,400],yard:[694,604]}},
  tall:{w:760,h:1080,village:[380,548],zoom:.5,places:[[170,180],[566,160],[142,410],[620,400],[128,690],[630,680],[210,930],[560,940],
    [190,220],[570,220],[190,560],[570,560],[190,880],[570,880]],
    lots:{hall:[380,320],scriptorium:[160,250],lodge:[606,290],market:[380,520],farm:[160,480],prospector:[612,510],smithy:[606,752],tannery:[160,720],infirmary:[384,690],yard:[380,950]}}
};
const boardShape=()=>matchMedia('(max-width:700px)').matches?'tall':'wide';
const SPOT_DEFS=`<defs><radialGradient id="land-light" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#a9c26a"/><stop offset=".65" stop-color="#7ea355"/><stop offset="1" stop-color="#577d45"/></radialGradient>
  <radialGradient id="land-edge" cx=".5" cy=".5" r=".72"><stop offset=".68" stop-color="#2a1a10" stop-opacity="0"/><stop offset="1" stop-color="#2a1a10" stop-opacity=".62"/></radialGradient></defs>`;
const boardFrame=({w,h},inside)=>`<svg class="board-art" viewBox="0 0 ${w} ${h}" aria-hidden="true">${SPOT_DEFS}${box(0,0,w,h,'url(#land-light)')}${inside}${box(0,0,w,h,'url(#land-edge)')}</svg>`;
const roadArt=(d,width=15)=>shape(d,'none',`stroke="#8d6b41" stroke-width="${width+5}" stroke-linecap="round" opacity=".55"`)+shape(d,'none',`stroke="#dcc08a" stroke-width="${width}" stroke-linecap="round"`);
function groundArt(random,{w,h},count){
  return Array.from({length:count},()=>{
    const x=(random()*w).toFixed(0),y=(random()*h).toFixed(0);
    return random()<.35?oval(x,y,40+random()*60,18+random()*20,random()<.5?'#6b954a':'#b3c878','opacity=".35"'):at(x,y,grassArt(),.8);
  }).join('');
}
function villageMini(place,zoom){
  const spots={hall:[0,0],scriptorium:[-150,-80],lodge:[150,-74],farm:[-220,40],prospector:[216,36],infirmary:[-120,90],market:[8,112],smithy:[140,120],tannery:[-210,150],yard:[40,-150]};
  return Object.entries(spots).filter(([id])=>place.built[id]).sort((a,b)=>a[1][1]-b[1][1]).map(([id,[x,y]])=>at(x*zoom,y*zoom,buildingArt(id,place.built[id]),zoom)).join('');
}
// The near land holds the first places of a layout, the Far Wilds the rest.
const regionSlots=far=>[...Array(BOARD_PLACES).keys()].filter(slot=>(slot>=LANDS.length)===far);
function landBoard(place,name,far=false){
  const layout=BOARD_LAYOUTS[name],random=seededRandom(place.seed+(far?1000:0));
  const [vx,vy]=layout.village;
  const slots=regionSlots(far);
  const roads=slots.map(slot=>layout.places[slot]).map(([x,y])=>{
    const bend=(random()-.5)*110;
    return roadArt(`M${vx} ${vy}Q${(x+vx)/2+bend} ${(y+vy)/2+bend*.6} ${x} ${y+16}`,11);
  }).join('');
  const lands=slots.map(slot=>({x:layout.places[slot][0],y:layout.places[slot][1],slot})).sort((a,b)=>a.y-b.y)
    .map(({x,y,slot})=>at(x,y,LAND_ART[place.lands[slot]](seededRandom(place.seed+slot*77+9)))).join('');
  return boardFrame(layout,groundArt(random,layout,46)+roads+oval(vx,vy+6,150,86,'#d3b67f')+oval(vx,vy+2,140,78,'#e2c892')+lands+at(vx,vy+22,villageMini(place,layout.zoom)));
}
function villageBoard(place,name,working){
  const layout=BOARD_LAYOUTS[name],random=seededRandom(4021);
  const [hx,hy]=layout.lots.hall;
  const roads=Object.entries(layout.lots).filter(([id])=>id!=='hall').map(([,[x,y]])=>roadArt(`M${hx} ${hy+14}Q${(hx+x)/2} ${Math.max(hy,y)-10} ${x} ${y+12}`,17)).join('');
  const edge=Array.from({length:name==='wide'?30:24},(_,i)=>{
    const top=i%2,x=random()*layout.w;
    return at(x.toFixed(0),(top?60+random()*34:layout.h+18+random()*14).toFixed(0),random()<.6?pineArt():treeArt(),1.1);
  }).join('');
  const lots=Object.entries(layout.lots).sort((a,b)=>a[1][1]-b[1][1])
    .map(([id,[x,y]])=>`<g class="lot${place.built[id]?'':' empty'}" data-lot="${id}">${at(x,y,buildingArt(id,buildingLevel(id))+(working[id]==='build'?scaffoldArt():''),1.12)}</g>`).join('');
  return boardFrame(layout,groundArt(random,layout,60)+roads+oval(hx,hy+34,130,44,'#e2c892')+edge+lots);
}

// ── FACES ────────────────────────────────────────────
const SKIN=['#f4cfa8','#e3ad7c','#c98a5a','#9a623c','#6f4429','#f7dcc0'];
const HAIR=['#2c2019','#5b3720','#8c5a2b','#c98a3a','#d9d3c8','#a63d22'];
const COATS=['#3f6fae','#a8413a','#4f7f45','#8347b5','#b9822f','#2f7f8d','#7a5a48','#5b6270'];
function faceArt(worker){
  const random=seededRandom(worker.look);
  const pick=list=>list[Math.floor(random()*list.length)];
  const skin=pick(SKIN),hair=pick(HAIR),coat=pick(COATS),style=Math.floor(random()*5),beard=random()<.35,hat=Math.floor(random()*5);
  const hairBack=[shape('M24 46q-4 -34 26 -34t26 34v22q-4 4 -9 0v-24h-34v24q-5 4 -9 0z',hair,INK),shape('M27 44q-3 -30 23 -30t23 30z',hair,INK),shape('M22 50q-8 -40 28 -40t28 40q4 22 -4 34q-24 6 -48 0q-8 -12 -4 -34z',hair,INK),'',shape('M27 42q-2 -28 23 -28t23 28z',hair,INK)+dot(50,10,9,hair,INK)][style];
  const fringe=['M31 38q8 -14 21 -13q14 0 17 13q-10 -7 -19 -7t-19 7z','M30 38q2 -16 20 -16t20 16q-6 -8 -12 -9l-4 5l-5 -5l-4 6l-4 -5q-6 2 -11 8z','M30 42q4 -18 20 -18t20 18q-14 -4 -20 -14q-4 10 -20 14z','','M31 37q6 -12 19 -12t19 12q-19 -8 -38 0z'][style];
  const hats=['','',shape('M24 34q2 -24 26 -24t26 24q-26 -9 -52 0z',coat,INK)+shape('M22 36q28 -11 56 0','none',`stroke="#2c1d17" stroke-width="5" stroke-linecap="round"`),
    shape('M10 34q40 -13 80 0q-40 9 -80 0z','#dcb765',INK)+shape('M30 31q2 -21 20 -21t20 21q-20 -6 -40 0z','#e9c97c',INK),''][hat];
  return `<svg class="face-art" viewBox="0 0 100 100" aria-hidden="true">${dot(50,50,50,'#d8c49a')}${shape('M8 100q4 -30 42 -30t42 30z',coat,INK)}${hairBack}
    ${box(42,62,16,16,skin,INK)}${shape('M42 72l8 9l8 -9','none',INK)}${shape('M30 42q0 -20 20 -20t20 20v10q-2 20 -20 20t-20 -20z',skin,INK)}${fringe?shape(fringe,hair):''}
    ${beard?shape('M30 50q2 26 20 28q18 -2 20 -28q-6 8 -12 7q-8 -4 -16 0q-6 1 -12 -7z',hair,INK):''}
    ${dot(42,46,2.8,'#231812')}${dot(58,46,2.8,'#231812')}${shape('M37 40q5 -3 9 0M54 40q4 -3 9 0','none','stroke="#2c1d17" stroke-width="2.4" stroke-linecap="round"')}${shape('M50 47v6h-3','none','stroke="#0005" stroke-width="2"')}
    ${shape(worker.hurt?'M44 63q6 -5 12 0':'M43 60q7 6 14 0','none','stroke="#7a2f28" stroke-width="2.6" stroke-linecap="round"')}${hats}
    ${worker.hurt?shape('M28 34l44 -7l1 9l-44 7z','#fff8ea',INK):''}</svg>`;
}
