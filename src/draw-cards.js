'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS THAT DRAW MORE CARDS
// ═══════════════════════════════════════════════════════
// Any hero can find them. Each needs something the last move did, so they are worth
// holding until that color or combo comes along. They glow while they are ready.
// The other fields are the same as in cards.js.
const DRAW_GEMS=3;         // gems of the color to clear first
const HAUL_GEMS=12;        // gems of any color for Big Haul
const LONG_CHAIN=3;        // combo for Chain Reaction
const clearedInAll=()=>Object.values(lastClear).reduce((sum,amount)=>sum+amount,0);

// `extra` is what the card gives besides the 2 cards, and `more` the words for it.
const colorDraw=(color,name,more,extra,info)=>({rarity:1,kind:'trick',glows:true,needs:{color,gems:DRAW_GEMS},
  text:(v,card)=>{const gift=more(v,card);return `Draw 2 cards. ${gift[0].toUpperCase()+gift.slice(1)}.`;},
  can:()=>(lastClear[color]||0)>=DRAW_GEMS,why:`Clear ${DRAW_GEMS} ${name} gems first`,
  play:(v,card)=>{drawCards(2);extra(v,card);},...info});

const DRAW_CARDS={
  red_rally:colorDraw('R','red',v=>`deal ${cardDamage(v)} damage`,v=>deal(v),
    {icon:'🥁',name:'Red Rally',cost:4,v:[5,7,9,12]}),
  green_gift:colorDraw('G','green',v=>`heal ${boosted(v)} health`,v=>heal(v),
    {icon:'🎁',name:'Green Gift',cost:4,v:[5,7,9,12]}),
  blue_insight:colorDraw('B','blue',v=>`gain ${v} mana`,v=>talentMana(v),
    {icon:'💡',name:'Blue Insight',cost:3,v:[2,3,4,5]}),
  golden_deal:colorDraw('Y','yellow',v=>`gain ${v} gold`,v=>{player.gold+=v;},
    {icon:'🤝',name:'Golden Deal',cost:3,v:[3,4,5,7]}),
  violet_vision:colorDraw('P','purple',v=>`gain ${v} XP`,v=>{player.xp+=v;recordClassXP(v);checkLevelUp();},
    {icon:'🔮',name:'Violet Vision',cost:3,v:[3,4,5,7]}),
  white_flurry:colorDraw('N','white',v=>`gain ${boosted(v)} shield`,v=>guard(v),
    {icon:'❄️',name:'White Flurry',cost:3,v:[6,8,10,13]}),
  chain_reaction:{rarity:2,icon:'⛓️',name:'Chain Reaction',cost:[5,4,5,4],v:[2,2,3,3],kind:'trick',glows:true,
    can:()=>combo>=LONG_CHAIN,why:`Needs a combo of ${LONG_CHAIN}`,
    text:v=>`Draw ${v} cards.`,needs:{combo:LONG_CHAIN},play:v=>drawCards(v)},
  big_haul:{rarity:2,icon:'🧺',name:'Big Haul',cost:[5,3,6,4],v:[3,3,4,4],kind:'trick',glows:true,
    can:()=>clearedInAll()>=HAUL_GEMS,why:`Clear ${HAUL_GEMS} gems with one move first`,
    text:v=>`Draw ${v} cards.`,needs:{gems:HAUL_GEMS},play:v=>drawCards(v)}
};
for(const [id,card] of Object.entries(DRAW_CARDS))CARDS[id]={...card,id};
