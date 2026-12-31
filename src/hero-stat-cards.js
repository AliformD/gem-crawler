'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS BUILT ON A HERO'S OWN UPGRADES
// ═══════════════════════════════════════════════════════
// `only` names the one hero who can find the card. `plan` is the level of that hero's
// home that brings the blueprint. The other fields are the same as in cards.js.
const maxHealthPart=v=>Math.round(player.maxHp*v/100);
const wildsOnBoard=()=>board.flat().filter(gem=>baseGem(gem)==='W').length;

Object.assign(CARDS,{
  titan_slam:{only:'sentinel',plan:['home_sentinel',1],rarity:2,icon:'🦣',name:'Titan Slam',cost:[18,26,34,41],v:[55,80,110,140],kind:'attack',
    text:v=>`Deal ${v}% of your maximum health as damage. Now: ${cardDamage(maxHealthPart(v))}.`,play:v=>deal(maxHealthPart(v))},
  great_heart:{only:'sentinel',plan:['home_sentinel',2],rarity:2,icon:'💞',name:'Great Heart',cost:[16,23,30,37],v:[18,27,36,45],kind:'heal',
    text:v=>`Heal ${v}% of your maximum health. Now: ${boosted(maxHealthPart(v))}.`,play:v=>heal(maxHealthPart(v))},
  shield_crush:{only:'sentinel',plan:['home_sentinel',3],rarity:2,icon:'🔨',name:'Shield Crush',cost:[13,20,27,33],v:[3,4,5,6],kind:'attack',
    text:v=>`Lose your whole shield. Deal ${v} damage for each point. Now: ${cardDamage(v*pShield)}.`,
    can:()=>pShield>0,why:'You have no shield',play:v=>{const lost=pShield;pShield=0;deal(v*lost);}},
  blood_feast:{only:'warlord',plan:['home_warlord',1],rarity:2,icon:'🍷',name:'Blood Feast',cost:[12,17,21,25],v:[4,6,8,10],kind:'lasting',turns:2,
    text:v=>`Each red gem heals ${v} more health.`},
  mind_burst:{only:'arcanist',plan:['home_arcanist',1],rarity:2,icon:'🧠',name:'Mind Burst',cost:[16,23,30,37],v:[120,185,250,325],kind:'attack',
    text:v=>`Deal ${v}% of your maximum mana as damage. Now: ${cardDamage(player.maxMp*v/100)}.`,play:v=>deal(player.maxMp*v/100)},
  polishing_cloth:{only:'merchant',art:'polish',plan:['home_merchant',1],rarity:2,icon:'✨',name:'Polishing Cloth',cost:[8,12,15,18],v:[8,12,16,20],kind:'board',
    text:v=>`Make ${v} random gems shiny. Shiny gems count double.`,
    play:v=>{
      const cells=looseGems(gem=>!isShiny(gem)).slice(0,v);
      for(const [r,c] of cells)board[r][c]+=SHINE;
      cardEffect('paint',{cells,color:'Y'});
      renderBoard();
    }},
  wild_harvest:{only:'wildcard',plan:['home_wildcard',1],rarity:2,icon:'🌾',name:'Wild Harvest',cost:[14,20,26,32],v:[25,37,50,65],kind:'attack',
    text:v=>`Deal ${v} damage for each wild gem on the board. Now: ${cardDamage(v*wildsOnBoard())}.`,
    can:()=>wildsOnBoard()>0,why:'No wild gems',play:v=>deal(v*wildsOnBoard())},
  holy_burst:{only:'templar',plan:['home_templar',1],rarity:2,icon:'🌟',name:'Holy Burst',cost:[10,15,19,23],v:[140,215,280,350],kind:'attack',
    text:v=>`Deal ${v}% of the health you healed this turn as damage. Now: ${cardDamage(turnHeal*v/100)}.`,
    can:()=>turnHeal>0,why:'Heal first',play:v=>deal(turnHeal*v/100)}
});
for(const [id,card] of Object.entries(CARDS))card.id=id;
