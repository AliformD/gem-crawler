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
// Where the plots of a part of the village are. A phone held upright needs a tall board.
const BOARD_LAYOUTS={
  wide:{w:1200,h:600,lots:{hall:[600,268],scriptorium:[340,192],lodge:[880,204],market:[606,412],farm:[186,330],prospector:[1040,318],smithy:[930,460],tannery:[316,494],infirmary:[404,350],yard:[700,526]}},
  tall:{w:760,h:1080,lots:{hall:[380,320],scriptorium:[160,250],lodge:[606,290],market:[380,520],farm:[160,480],prospector:[612,510],smithy:[606,752],tannery:[160,720],infirmary:[384,690],yard:[380,950]}}
};
function lotAt(plot,layout){
  const [district,lot]=plot.includes('-')?plot.split('-'):['village',plot],[x,y]=layout.lots[lot];
  return [['hillside','terrace'].includes(district)?layout.w-x:x,y];
}
const boardShape=()=>matchMedia('(max-width:700px)').matches?'tall':'wide';

// ── PLACING PICTURES ─────────────────────────────────
// Left, top, width and height around the point a building stands on, in board
// pixels. They match the box in tools/paint_village.py.
const BUILDING_BOX=[-130,-180,260,250];
const across=(value,whole)=>(value/whole*100).toFixed(2)+'%';
function pictureAt(name,[left,top,width,height],x,y,layout,scale=1,inside=''){
  return `<i class="paint paint-${name}" style="left:${across(x+left*scale,layout.w)};top:${across(y+top*scale,layout.h)};width:${across(width*scale,layout.w)};height:${across(height*scale,layout.h)}">${inside}</i>`;
}
// Smoke, fire and the mill's sails move, so they are laid over the painting.
const partAt=(kind,x,y)=>`<b class="${kind}" style="left:${across(x-BUILDING_BOX[0],BUILDING_BOX[2])};top:${across(y-BUILDING_BOX[1],BUILDING_BOX[3])}"></b>`;
const MOVING_PARTS={
  farm:level=>level>2?partAt('sails',-48,-102):level>1?partAt('sails',-54,-62):'',
  lodge:level=>level>2?partAt('smoke',-1,-160)+partAt('smoke',36,-168):level>1?partAt('smoke',66,-134):partAt('smoke',34,-104),
  smithy:level=>level>1?partAt('smoke',-34,-132)+partAt('smoke',14,-138)+partAt('forge',-62,-12):partAt('smoke',44,-128)+partAt('forge',-46,0),
  infirmary:level=>level>1?partAt('smoke',19,-150):partAt('smoke',30,-107),
  furnace:level=>level>2?partAt('smoke',-24,-157)+partAt('smoke',25,-164):level>1?partAt('smoke',-10,-135):partAt('smoke',4,-82)
};
// How many pictures a building has. Levels above that keep the last one.
const PICTURES={hall:5,farm:3,lodge:3,prospector:3,smithy:2,tannery:1,scriptorium:2,infirmary:2,yard:2,market:2,
  sawmill:3,stoneyard:3,pasture:3,watchtower:2,stables:2,crystal_spring:3,workshop:3,furnace:3,monument:5,
  home_warlord:3,home_sentinel:3,home_arcanist:3,home_merchant:3,home_wildcard:3,home_templar:3};
// The Great Hall changes on every second level.
const buildingLook=(kind,level)=>Math.min(kind==='hall'?Math.ceil(level/2):level,PICTURES[kind]||1);
function buildingArt(id,level,x,y,layout,scale){
  if(!level)return pictureAt('lot-1',BUILDING_BOX,x,y,layout,scale);
  const kind=kindOf(id),look=buildingLook(kind,level);
  return pictureAt(`${kind}-${look}`,BUILDING_BOX,x,y,layout,scale,MOVING_PARTS[kind]?.(look)||'');
}
// One part of the land or the village. All parts of a view stand under each other.
const areaHtml=({id,name,best,about},shape,inside)=>`<section class="area" data-area="${id}"><div class="ground ground-${shape}-${id}"></div><h3 class="area-name">${name}${best?`<small>${about}</small><span data-tip="Pays more here">${best.map(stockArt).join('')}</span>`:''}</h3>${inside}</section>`;
// What there is to do is put into the empty tokens by village-board.js.
function landArea(place,shape,region){
  const seen={};
  return areaHtml(region,shape,`<div class="places">${slotsOf(region).filter(slot=>slot<spotCount(place)).map(slot=>{
    // Two of the same land in one region never look the same.
    const land=place.lands[slot],turn=seen[land]=(seen[land]??place.seed)+1;
    return `<div class="place" data-slot="${slot}"><i class="paint paint-${land}-${turn%2+1}"></i><div class="token"></div></div>`;}).join('')}</div>`);
}
function villageArea(place,shape,working,district){
  const layout=BOARD_LAYOUTS[shape];
  const lots=district.plots.map(plot=>[plot,...lotAt(plot,layout)]).sort((a,b)=>a[2]-b[2]).map(([plot,x,y])=>{
    const id=Object.keys(place.plots).find(key=>place.plots[key]===plot),level=place.built[id]||0;
    const building=buildingArt(id,level,x,y,layout,1.08);
    // A new building gets its scaffold on the plot. A growing one stands inside a wider one.
    const scaffold=working[id]==='build'?pictureAt('scaffold-1',BUILDING_BOX,x,y,layout,level?1.28:1.08):'';
    return `<div class="lot${level?'':' empty'}">${level?scaffold+building:building+scaffold}</div>`;}).join('');
  return areaHtml(district,shape,`<div class="lots" data-shape="${shape}">${lots}<div class="token"></div></div>`);
}

// ── FACES ────────────────────────────────────────────
// Two sheets, 5 faces across: the first has 4 rows and the second 3.
const FACE_COLUMNS=5,FIRST_FACES=20;
function faceArt(worker){
  const face=worker.face||0,second=face>=FIRST_FACES,cell=second?face-FIRST_FACES:face,rows=second?3:4;
  return `<span class="face-art${second?' second':''}${worker.hurt?' hurt':''}" aria-hidden="true" style="background-position:${cell%FACE_COLUMNS/(FACE_COLUMNS-1)*100}% ${Math.floor(cell/FACE_COLUMNS)/(rows-1)*100}%"></span>`;
}
