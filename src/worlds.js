'use strict';
// ═══════════════════════════════════════════════════════
//  WORLDS
// ═══════════════════════════════════════════════════════
// Every world lives in its own file in src/worlds/. docs/worlds.md explains the parts.
const WORLDS={};

function addWorld(number,{cards={},icons={},marks={},covers={},tiles={},...region}){
  const basic=region.basic.map(foe=>({type:'Basic',...foe}));
  const strong=region.strong.map(foe=>({type:'Strong',...foe}));
  const boss=region.boss&&{type:'BOSS',...region.boss,isBoss:true};
  WORLDS[number]={...region,basic,strong,boss};
  for(const [id,card] of Object.entries(cards))CARDS[id]={id,...card};
  Object.assign(ART,icons);
  Object.assign(GEM_MARKS,marks);
  Object.assign(COVERS,covers);
  Object.assign(TILES,tiles);
  for(const foe of [...basic,...strong,...(boss?[boss]:[])]){
    if(foe.loot)FAVORITE_LOOT[foe.id]=foe.loot;
    if(foe.card)RARE_CARDS[foe.id]=foe.card;
  }
}

const allFoes=()=>Object.values(WORLDS).flatMap(({basic,strong,boss})=>[...basic,...strong,...(boss?[boss]:[])]);
const foeById=id=>allFoes().find(foe=>foe.id===id);

const COLOR_NAMES={R:'red',B:'blue',G:'green',Y:'yellow',P:'purple',N:'white'};

// A part of the full health of the current enemy, for rules that heal or hurt by a share.
const share=part=>Math.round(enemy.maxHp*part);
