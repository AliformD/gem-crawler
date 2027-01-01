'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: MONUMENTS OF BEATEN BOSSES
// ═══════════════════════════════════════════════════════
// Each world boss gets one on the Village Green after its first defeat, in the order of the
// worlds. recordTrophy in state.js writes down when it was and who won.
// They stand in the corners, where no building ever is.
const TROPHY_SPOTS={
  wide:[[78,112],[1122,112],[166,108],[1034,108],[74,508],[1128,508],[142,578],[1058,578]],
  tall:[[76,920],[684,920],[166,920],[594,920],[76,1030],[684,1030],[166,1030],[594,1030]]
};
const whenText=at=>at?new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'Long ago';
// Every beaten boss. Wins from before the monuments have no date, and a hero only when it
// can't have been another one.
function trophies(){
  return Object.entries(WORLDS).flatMap(([number,{boss}],index)=>{
    if(!boss)return [];
    const winners=Object.keys(profile.heroes).filter(hero=>profile.heroes[hero].bestWorld>=number);
    const won=profile.trophies?.[boss.id]||(winners.length?{hero:winners.length===1?winners[0]:null}:null);
    return won?[{boss,index,...won}]:[];
  });
}
const trophyText=({hero,at})=>`${hero?`Beaten by the ${CLASSES[hero].name}`:'Beaten'}${at?'':' long ago'}`;
// The monuments stay out of the village until their painted sheet is there. Wins are written down anyway.
// "python tools/village_new_sheets.py cut trophies sheet.png" makes the sheet and turns this on.
let trophiesPainted=false;
const trophyFace=index=>`<i class="trophy-face" style="background-position:${index%4/3*100}% ${(index>>2)*100}%"></i>`;
function trophiesHtml(shape){
  if(!trophiesPainted)return '';
  const layout=BOARD_LAYOUTS[shape];
  return trophies().map(trophy=>{
    const {boss,index,fresh,at}=trophy,[x,y]=TROPHY_SPOTS[shape][index];
    return `<button type="button" class="trophy${fresh?' fresh':''}${campPick==='trophy:'+boss.id?' picked':''}" data-trophy="${boss.id}" style="${spotAt(x,y,layout)}" aria-label="Monument: ${boss.name}"
      data-tip="${boss.name}|${trophyText(trophy)}${at?' on '+whenText(at):''}">${trophyFace(index)}</button>`;}).join('');
}
function trophyInfo(id){
  const trophy=trophies().find(({boss})=>boss.id===id);
  if(!trophy)return '';
  const {boss,index,hero,at}=trophy;
  return `<div class="trophy-card">${trophyFace(index)}<h3>${boss.name}</h3><p>Boss of ${WORLDS[index+1].name}</p>
    <p class="trophy-won">${hero?art(hero):''} <b>${trophyText(trophy)}</b></p>${at?`<p>${whenText(at)}</p>`:''}</div>`;
}
