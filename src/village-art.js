'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: DRAWINGS
// ═══════════════════════════════════════════════════════
// Every picture is cut by tools/village_sheets.py or tools/village_new_sheets.py and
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
// Two layouts, because a phone held upright needs a tall board. land and far hold
// the places of a region, lots the plots of a district.
const BOARD_LAYOUTS={
  wide:{w:1200,h:700,village:[600,372],zoom:.5,land:[[196,170],[470,132],[760,138],[1016,196],[1036,470],[768,598],[420,602],[164,452]],
    far:[[230,190],[600,140],[970,190],[230,520],[970,520],[600,580]],
    lots:{hall:[600,300],scriptorium:[340,210],lodge:[880,226],market:[606,470],farm:[196,372],prospector:[1040,350],smithy:[940,520],tannery:[330,566],infirmary:[410,400],yard:[694,604]}},
  tall:{w:760,h:1080,village:[380,548],zoom:.5,land:[[170,180],[566,160],[142,410],[620,400],[128,690],[630,680],[210,930],[560,940]],
    far:[[190,220],[570,220],[190,560],[570,560],[190,880],[570,880]],
    lots:{hall:[380,320],scriptorium:[160,250],lodge:[606,290],market:[380,520],farm:[160,480],prospector:[612,510],smithy:[606,752],tannery:[160,720],infirmary:[384,690],yard:[380,950]}}
};
// Where a place or a plot is on the board. Some boards use a layout turned around.
function placeAt(slot,layout){
  const region=regionAt(slot),[x,y]=layout[region.places][slot-region.from];
  return [region.mirror?layout.w-x:x,y];
}
function lotAt(plot,layout){
  const [district,lot]=plot.includes('-')?plot.split('-'):['village',plot],[x,y]=layout.lots[lot];
  return [district==='hillside'?layout.w-x:x,y];
}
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
  farm:level=>level>2?partAt('sails',-48,-102):level>1?partAt('sails',-54,-62):'',
  lodge:level=>level>1?partAt('smoke',66,-134):partAt('smoke',34,-104),
  smithy:level=>level>1?partAt('smoke',-34,-132)+partAt('smoke',14,-138)+partAt('forge',-62,-12):partAt('smoke',44,-128)+partAt('forge',-46,0),
  infirmary:()=>partAt('smoke',30,-107)
};
// How many pictures a building has. Levels above that keep the last one.
const PICTURES={hall:5,farm:3,lodge:2,prospector:3,smithy:2,tannery:1,scriptorium:2,infirmary:1,yard:1,market:1,
  sawmill:3,stoneyard:3,pasture:3,watchtower:2,stables:2,crystal_spring:3,workshop:3,
  home_warlord:3,home_sentinel:3,home_arcanist:3,home_merchant:3,home_wildcard:3,home_templar:3};
// The Great Hall changes on every second level.
const buildingLook=(kind,level)=>Math.min(kind==='hall'?Math.ceil(level/2):level,PICTURES[kind]||1);
function buildingArt(id,level,x,y,layout,scale){
  if(!level)return pictureAt('lot-1',BUILDING_BOX,x,y,layout,scale);
  const kind=kindOf(id),look=buildingLook(kind,level);
  return pictureAt(`${kind}-${look}`,BUILDING_BOX,x,y,layout,scale,MOVING_PARTS[kind]?.(look)||'');
}
const groundArt=(name,region,inside)=>`<div class="board-art"><div class="ground ground-${name}-${region}"></div>${inside}</div>`;

// The village seen from the wilds, with every building that stands.
function villageMini(place,layout){
  const [vx,vy]=layout.village,zoom=layout.zoom;
  const plots={hall:[0,0],scriptorium:[-150,-80],lodge:[150,-74],farm:[-220,40],prospector:[216,36],infirmary:[-120,90],market:[8,112],smithy:[140,120],tannery:[-210,150],yard:[40,-150]};
  return Object.keys(place.built).map(id=>[id,plots[place.plots[id]]]).filter(([,at])=>at).sort((a,b)=>a[1][1]-b[1][1])
    .map(([id,[x,y]])=>buildingArt(id,place.built[id],vx+x*zoom,vy+22+y*zoom,layout,zoom)).join('');
}
function landBoard(place,name,region){
  const layout=BOARD_LAYOUTS[name],seen={};
  const lands=slotsOf(region).filter(slot=>slot<spotCount(place)).map(slot=>{
    // Two of the same land on one board never look the same.
    const land=place.lands[slot],turn=seen[land]=(seen[land]??place.seed)+1;
    const [x,y]=placeAt(slot,layout);
    return {x,y,look:`${land}-${turn%2+1}`};
  }).sort((a,b)=>a.y-b.y).map(({x,y,look})=>pictureAt(look,LAND_BOX,x,y,layout)).join('');
  return groundArt(name,region.id,`<div class="lands">${lands}</div>${villageMini(place,layout)}`);
}
function villageBoard(place,name,working,district){
  const layout=BOARD_LAYOUTS[name];
  const lots=district.plots.map(plot=>[plot,...lotAt(plot,layout)]).sort((a,b)=>a[2]-b[2]).map(([plot,x,y])=>{
    const id=Object.keys(place.plots).find(key=>place.plots[key]===plot),level=place.built[id]||0;
    const building=buildingArt(id,level,x,y,layout,1.08);
    // A new building gets its scaffold on the plot, a growing one behind it, so it stays in view.
    const scaffold=working[id]==='build'?pictureAt('scaffold-1',BUILDING_BOX,x+(level?18:0),y-(level?34:0),layout,1.08):'';
    return `<div class="lot${level?'':' empty'}">${level?scaffold+building:building+scaffold}</div>`;}).join('');
  return groundArt(name,district.id,lots);
}

// ── FACES ────────────────────────────────────────────
// The first names have a painted face each, in the order of WORKER_NAMES, 5 cells across.
const FACE_COLUMNS=5,FACE_ROWS=4;
function faceArt(worker){
  const known=WORKER_NAMES.indexOf(worker.name),cell=known<0?worker.look%FACES:known%FACES;
  return `<span class="face-art${worker.hurt?' hurt':''}" aria-hidden="true" style="background-position:${cell%FACE_COLUMNS/(FACE_COLUMNS-1)*100}% ${Math.floor(cell/FACE_COLUMNS)/(FACE_ROWS-1)*100}%"></span>`;
}
