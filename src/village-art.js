'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: DRAWINGS
// ═══════════════════════════════════════════════════════
// Every picture is painted by tools/paint_village.py and tools/paint_faces.py and
// lives in styles/village. The code here only decides what stands where.
function seededRandom(seed){
  let state=seed||1;
  return ()=>{
    state=Math.imul(state^state>>>15,1|state);
    state^=state+Math.imul(state^state>>>7,61|state);
    return ((state^state>>>14)>>>0)/4294967296;
  };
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

// ── PLACING PICTURES ─────────────────────────────────
// Left, top, width and height around the point a picture stands on, in board
// pixels. They match the boxes in tools/paint_village.py.
const LAND_BOX=[-170,-190,340,300],BUILDING_BOX=[-130,-180,260,250];
const across=(value,whole)=>(value/whole*100).toFixed(2)+'%';
function pictureAt(name,[left,top,width,height],x,y,layout,scale=1,inside=''){
  return `<i class="paint paint-${name}" style="left:${across(x+left*scale,layout.w)};top:${across(y+top*scale,layout.h)};width:${across(width*scale,layout.w)};height:${across(height*scale,layout.h)}">${inside}</i>`;
}
// Smoke, fire and the mill's sails move, so they are laid over the painting.
const partAt=(kind,x,y)=>`<b class="${kind}" style="left:${across(x-BUILDING_BOX[0],BUILDING_BOX[2])};top:${across(y-BUILDING_BOX[1],BUILDING_BOX[3])}"></b>`;
const MOVING_PARTS={
  farm:level=>level>1?partAt('sails',-54,-62):'',
  lodge:level=>level>1?partAt('smoke',66,-134):partAt('smoke',34,-104),
  smithy:()=>partAt('smoke',44,-128)+partAt('forge',-46,0),
  infirmary:()=>partAt('smoke',30,-107)
};
const buildingArt=(id,level,x,y,layout,scale)=>pictureAt(level?`${id}-${level}`:'lot-1',BUILDING_BOX,x,y,layout,scale,level?MOVING_PARTS[id]?.(level):'');
const groundArt=(name,region,inside)=>`<div class="board-art ground-${name}-${region}">${inside}</div>`;

// The village seen from the wilds, with every building that stands.
function villageMini(place,layout){
  const [vx,vy]=layout.village,zoom=layout.zoom;
  const spots={hall:[0,0],scriptorium:[-150,-80],lodge:[150,-74],farm:[-220,40],prospector:[216,36],infirmary:[-120,90],market:[8,112],smithy:[140,120],tannery:[-210,150],yard:[40,-150]};
  return Object.entries(spots).filter(([id])=>place.built[id]).sort((a,b)=>a[1][1]-b[1][1])
    .map(([id,[x,y]])=>buildingArt(id,place.built[id],vx+x*zoom,vy+22+y*zoom,layout,zoom)).join('');
}
// The near land holds the first places of a layout, the Far Wilds the rest.
const regionSlots=far=>[...Array(BOARD_PLACES).keys()].filter(slot=>(slot>=LANDS.length)===far);
function landBoard(place,name,far=false){
  const layout=BOARD_LAYOUTS[name],seen={};
  const lands=regionSlots(far).map(slot=>{
    // Two of the same land on one board never look the same.
    const land=place.lands[slot],turn=seen[land]=(seen[land]??place.seed)+1;
    const [x,y]=layout.places[slot];
    return {x,y,look:`${land}-${turn%2+1}`};
  }).sort((a,b)=>a.y-b.y).map(({x,y,look})=>pictureAt(look,LAND_BOX,x,y,layout)).join('');
  return groundArt(name,far?'far':'land',`<div class="lands">${lands}</div>${villageMini(place,layout)}`);
}
function villageBoard(place,name,working){
  const layout=BOARD_LAYOUTS[name];
  const lots=Object.entries(layout.lots).sort((a,b)=>a[1][1]-b[1][1]).map(([id,[x,y]])=>
    `<div class="lot${place.built[id]?'':' empty'}" data-lot="${id}">${buildingArt(id,buildingLevel(id),x,y,layout,1.08)}${working[id]==='build'?pictureAt('scaffold-1',BUILDING_BOX,x,y,layout,1.08):''}</div>`).join('');
  return groundArt(name,'village',lots);
}

// ── FACES ────────────────────────────────────────────
// One sheet of layers, 8 cells across. Each entry is the first cell of its kind.
const FACE_SHEET={head:0,coat:6,hair:14,beard:38,cap:44,straw:52,bandage:53},FACE_COLUMNS=8,FACE_ROWS=7;
const SKINS=6,HAIR_COLORS=6,COATS=8;
const HAIR_STYLES=['long','short','wild','','bun'],HAIR_ROWS=['long','short','wild','bun'];
function faceArt(worker){
  const random=seededRandom(worker.look);
  const pick=count=>Math.floor(random()*count);
  const skin=pick(SKINS),color=pick(HAIR_COLORS),coat=pick(COATS),style=HAIR_STYLES[pick(5)],beard=random()<.35,hat=pick(5);
  const layers=[FACE_SHEET.coat+coat,FACE_SHEET.head+skin];
  if(style)layers.push(FACE_SHEET.hair+HAIR_ROWS.indexOf(style)*HAIR_COLORS+color);
  if(beard)layers.push(FACE_SHEET.beard+color);
  if(worker.hurt)layers.push(FACE_SHEET.bandage);
  else if(hat===2)layers.push(FACE_SHEET.cap+coat);
  else if(hat===3)layers.push(FACE_SHEET.straw);
  return `<span class="face-art" aria-hidden="true">${layers.map(cell=>`<i style="background-position:${cell%FACE_COLUMNS/(FACE_COLUMNS-1)*100}% ${Math.floor(cell/FACE_COLUMNS)/(FACE_ROWS-1)*100}%"></i>`).join('')}</span>`;
}
