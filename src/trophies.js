'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: MONUMENTS OF BEATEN BOSSES
// ═══════════════════════════════════════════════════════
// Each world boss gets one on the Village Green after its first defeat, in the order of the
// worlds. recordTrophy in state.js writes down when it was and who won.
// They stand in the corners, where no building ever is.
const TROPHY_SPOTS={
  wide:[[78,112],[1122,112],[142,106],[1058,106],[74,508],[1128,508],[126,572],[1074,572]],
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
// A marble pillar with a wooden board. The head of the boss hangs on the board.
const PILLAR=`<svg viewBox="0 0 80 130" aria-hidden="true"><ellipse cx="40" cy="122" rx="38" ry="7" fill="#0007"/>
  <path d="M10 112h60v10H10z" fill="#8f8aa0" stroke="#1d1826" stroke-width="2"/><path d="M16 103h48v9H16z" fill="#c9c4d4" stroke="#1d1826" stroke-width="2"/>
  <path d="M22 62h36v41H22z" fill="#dcd8e4" stroke="#1d1826" stroke-width="2"/><path d="M28 64v38M35 64v38M45 64v38M52 64v38" stroke="#8f8aa0" stroke-width="2.5"/><path d="M24 90q9-8 14-3t18-9" fill="none" stroke="#a59fb5" stroke-width="1.5"/>
  <path d="M40 2l33 12v28q0 21-33 34Q7 63 7 42V14z" fill="#6b4023" stroke="#1d1108" stroke-width="2.5"/><path d="M40 7l28 10v25q0 17-28 29Q12 59 12 42V17z" fill="none" stroke="#c79a52" stroke-width="2"/>
  <path d="M19 15v38M61 15v38" stroke="#4a2a15" stroke-width="1.5"/></svg>`;
function trophiesHtml(shape){
  const layout=BOARD_LAYOUTS[shape];
  return trophies().map(trophy=>{
    const {boss,index,fresh,at}=trophy,[x,y]=TROPHY_SPOTS[shape][index];
    return `<button type="button" class="trophy${fresh?' fresh':''}${campPick==='trophy:'+boss.id?' picked':''}" data-trophy="${boss.id}" style="${spotAt(x,y,layout)}" aria-label="Monument: ${boss.name}"
      data-tip="${boss.name}|${trophyText(trophy)}${at?' on '+whenText(at):''}">${PILLAR}${foeFace(boss)}</button>`;}).join('');
}
function trophyInfo(id){
  const trophy=trophies().find(({boss})=>boss.id===id);
  if(!trophy)return '';
  const {boss,index,hero,at}=trophy;
  return `<div class="trophy-card">${foeFace(boss)}<h3>${boss.name}</h3><p>Boss of ${WORLDS[index+1].name}</p>
    <p class="trophy-won">${hero?art(hero):''} <b>${trophyText(trophy)}</b></p>${at?`<p>${whenText(at)}</p>`:''}</div>`;
}
