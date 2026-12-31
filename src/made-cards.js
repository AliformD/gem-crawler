'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS THAT ONLY THE CARD WORKSHOP MAKES
// ═══════════════════════════════════════════════════════
// Shops, rewards and packs never have these. `plan` is the village building that
// brings the blueprint, and the level it needs. The other fields are the same as in
// cards.js. Masterwork Blade, Gem Heart and War Council belong to this group too.
const MOST_ARMS=12;   // workers that can answer Call to Arms
const clearedColors=()=>Object.values(lastClear).filter(amount=>amount>0).length;
const armsReady=()=>Math.min(MOST_ARMS,profile.camp?.workers.length||0);
const cardsMade=()=>Object.keys(madeCards().cards).length;
const PRIDE_CARDS=30;     // cards that count for Collector's Pride
const prideCards=()=>Math.min(PRIDE_CARDS,cardsMade());
const lastUsed=()=>discardPile.findLastIndex(({id})=>id!=='second_draft');

const MADE_CARDS={
  harvest_feast:{plan:['farm',1],rarity:1,icon:'🍲',name:'Harvest Feast',cost:[12,17,22,27],v:[13,20,27,36],kind:'heal',
    can:()=>clearedColors()>0,why:'Clear some gems first',
    text:v=>`Heal ${boosted(v)} health for each color you just cleared. Now: ${boosted(v*clearedColors())}.`,
    play:v=>heal(v*clearedColors())},
  warm_hearth:{plan:['lodge',1],rarity:2,icon:'🔥',name:'Warm Hearth',cost:[7,10,13,15],v:[2,3,4,5],kind:'lasting',turns:v=>v,
    text:()=>'Draw a card at the start of each turn.'},
  hide_drum:{plan:['tannery',1],rarity:2,icon:'🥁',name:'War Drum',cost:[12,17,22,27],v:[12,17,24,31],kind:'lasting',turns:3,
    text:v=>`Every other card you play gives ${v} shield.`},
  field_surgery:{plan:['infirmary',1],rarity:2,icon:'🧵',name:'Field Surgery',cost:[9,12,14,16],v:[45,60,75,90],kind:'heal',
    can:()=>player.hp<player.maxHp,why:'You are at full health',
    text:v=>`Heal ${v}% of your missing health. Now: ${missingShare(v)}.`,play:v=>talentHeal(missingShare(v))},
  sparring:{plan:['yard',1],rarity:2,icon:'🥊',name:'Sparring',cost:[14,20,26,31],v:[70,100,140,180],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage for this card and each card you played before it this turn.`,
    play:v=>dealTimes(cardsPlayedThisTurn,v)},
  trade_route:{plan:['market',1],rarity:2,icon:'🛒',name:'Trade Route',cost:[5,4,9,8],v:[1,1,2,2],kind:'trick',
    can:()=>hand.length>1,why:'You have no other card',
    text:v=>`Put your other cards in the used pile. Draw as many, plus ${v}.`,
    play:v=>{const count=hand.length;discardPile.push(...hand.splice(0));drawCards(count+v);}},
  call_to_arms:{plan:['hall',3],rarity:2,icon:'📯',name:'Call to Arms',cost:[14,20,26,31],v:[14,20,28,36],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage for each worker in your village, up to ${MOST_ARMS}. Now: ${cardDamage(v*armsReady())}.`,
    play:v=>deal(v*armsReady())},
  rune_blade:{plan:['smithy',2],rarity:3,icon:'🗡️',name:'Rune Blade',cost:[15,22,29,35],v:[85,130,180,230],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage, and the same again for each lasting card in play. Now: ${cardDamage(v)*(1+Object.keys(lasting).length)}.`,
    play:v=>dealTimes(1+Object.keys(lasting).length,v)},
  gem_cutter:{plan:['prospector',2],rarity:3,icon:'💎',name:'Gem Cutter',cost:[9,13,16,19],v:[2,3,4,5],kind:'board',
    aim:{hint:'Pick a gem to copy.',fits:isColored,why:'Pick a colored gem.',area:cutCells,choices:LINE_CHOICES},
    text:v=>`Pick a gem. The ${v} gems nearest to it in the row or column take its color.`,
    play:async(v,card,{r,c,choice})=>{
      const color=baseGem(board[r][c]),cells=cutCells(r,c,v,choice).slice(1);
      for(const [y,x] of cells)board[y][x]=repaint(board[y][x],color);
      await showChange(cells);
      await settleAfterPower();
    }},
  second_draft:{plan:['scriptorium',2],rarity:3,icon:'📝',name:'Second Draft',cost:[9,9,8,7],v:[1,1,1,1],kind:'trick',
    can:()=>lastUsed()>=0,why:'No used cards yet',
    text:()=>'Take the last card you used back into your hand.',
    play:()=>{const [card]=discardPile.splice(lastUsed(),1);hand.push({...card,fresh:true});}},
  collectors_pride:{plan:['workshop',3],rarity:3,icon:'🏆',name:"Collector's Pride",cost:[15,22,29,35],v:[7,11,15,20],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage for each different card you own in the village, up to ${PRIDE_CARDS}. Now: ${cardDamage(v*prideCards())}.`,
    play:v=>deal(v*prideCards())}
};
const missingShare=v=>Math.round((player.maxHp-player.hp)*v/100);
// The picked gem first, then the nearest ones of other colors on its line, up to a stone or bomb.
function cutCells(r,c,v,choice){
  if(!choice)return [...cutCells(r,c,v,'row'),...cutCells(r,c,v,'column')];
  const far=([y,x])=>Math.abs(y-r)+Math.abs(x-c);
  const color=baseGem(board[r][c]);
  return slideCells(r,c,v,choice).filter(([y,x])=>board[y][x]!=='D'&&(!far([y,x])||baseGem(board[y][x])!==color)).sort((a,b)=>far(a)-far(b)).slice(0,v+1);
}
for(const [id,card] of Object.entries(MADE_CARDS))CARDS[id]={craft:true,...card,id};
