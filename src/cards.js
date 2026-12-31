'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS
// ═══════════════════════════════════════════════════════
// Every card costs mana and never a move.
//   Your deck holds the cards of your hero, which are never sold, plus any you bring or find.
//   A hero starts with two cards. `opens` on the other two is the world whose boss brings it.
//   Cards marked `starter` belong to every player from the start, the same four for all heroes.
//   You draw one card every enemy turn, whatever the enemy does, and one for each
//   move, card or power that clears 4 or more gems of your hero's color. A played
//   card goes to the used pile. The moment the deck runs out, the used pile is
//   shuffled and becomes the deck again. Cards in your hand stay there. A draw never
//   fails while there are used cards: with an empty deck they are shuffled in first.
//
// There are two types. Instant cards work once, right away. Lasting cards stay
// in play for some turns (`turns`, or 0 for "until something uses it up").
//
// `v` is the card's number at rank 1, 2, 3 and 4. `cost` may be a list too.
// `text` and `play` both receive the number for the card's rank.
const HAND_SIZE=2;           // cards you start a fight with
const HAND_LIMIT=5;
const BOSS_CARDS=2;          // extra cards at the start of a boss fight
const COLOR_DRAW=4;          // gems of the hero's color that draw a card
const FEW_USED=3;            // used cards to wait for when there was nothing to shuffle and nobody draws
const CARD_TIRED=3;          // times a card can be played in one turn before it rests until the next
const MAX_RANK=4;
const CARD_BOOST=.15;        // how much stronger one combo point makes a card
const HERO_BOOST=[.15,.2,.25,.3];   // the same for the hero's own four cards, by rank
const HERO_INK=[2,5,10];     // Arcane Ink for the next rank of a hero's own card
const MADE_INK=[1,2,4];      // the same for a card that was made in the village and brought along
const TRANCE_CARDS=[1,2,2,3];     // cards Battle Trance draws, by rank
const STRIKE_HIT=[45,70,100,130];  // what Heavy Strikes deals right away, by rank
// Corner the Market: gems stored after 0, 1, 2 and 3 steps. It grows one step every turn,
// and gold buys one more, once a turn. The price is for the first step and rises by itself.
const MARKET={gems:[4,8,12,16],step:15};
const BUYOUT_GOLD=15;        // gold Buyout takes for each point of combo
const BRIBE_GOLD=10,BRIBE_CHEAP=5;   // price of the first Bribe and what each one adds. Bribery adds less
const BRIBE_REST=2;         // turns before the next Bribe
const TOUCH_COMBO=3,TOUCH_MOST=3;   // Wild Touch draws a card for every 3 combo, up to 3
const WIND_BELOW=.3,WIND_MORE=.3;   // Second Wind heals up to 30% more below 30% health
// Greedy Business pays this every turn it stays in the hand, by rank.
const GREED={gold:[4,5,6,8],hp:[3,5,7,10],mana:[2,3,4,5],xp:[1,2,3,4]};
const CARD_PRICE=[0,20,32,48,64];   // by rarity
const CARD_SALE=[0,7,11,16,30];

// Attacks, healing and shields all grow with the combo you are holding.
// `comboPower` is for cards that live from the combo: 2 gains twice as much from each point, 0 nothing.
// `comboEach` gives a point the same worth at every rank.
const comboShare=card=>{
  const {hero,comboPower=1,comboEach}=card?CARDS[card.id]:{};
  return hero?comboEach??HERO_BOOST[card.rank-1]*comboPower:CARD_BOOST;
};
function cardBoost(card){
  return (1+comboShare(card)*(Math.min(combo,LONG_COMBO)+Math.max(0,combo-LONG_COMBO)/10))*cardPower();
}
const boosted=(amount,card)=>Math.round(amount*cardBoost(card));
const cardDamage=(amount,card)=>Math.round(amount*cardBoost(card)*strongCards(metaAtk));   // Strength helps cards too
const deal=(amount,card)=>cardHit(cardDamage(amount,card));
// Several hits, one after another. Each one counts for everything that works per hit.
const HIT_GAP=170;           // milliseconds between two of them, so that each shows its own number
const HIT_COMBO=.5;          // what a hit of Twin Daggers or Knife Storm adds to the combo
async function dealTimes(times,amount,card,combos=0){
  for(let hit=0;hit<times&&enemy.hp>0&&!transitioning;hit++){
    if(hit){updateUI();await sleep(HIT_GAP);}
    deal(amount,card);
    if(combos)addCombo(combos);
  }
}
const FLURRY=[2,5];          // least and most hits of Knife Storm
const flurryHits=()=>FLURRY[0]+Math.floor(chance()*(FLURRY[1]-FLURRY[0]+1));
const heal=(amount,card)=>healOver(boosted(amount,card));
const guard=(amount,card)=>talentShield(boosted(amount,card));
const guardOver=(amount,card)=>talentShield(boosted(amount,card),true);   // may go past the maximum shield
const byRank=(card,list)=>list[card.rank-1];   // a second number that grows with the rank
const RHYTHM=[9,8,7,6];     // hits that draw a card, by rank
const cardsText=count=>count>1?`${count} cards`:'a card';
const waits=turns=>`The enemy waits ${turns} more turn${turns>1?'s':''}`;
const waitText=turns=>`${waits(turns)} (${turns*3} moves). Once every ${delayRest()} attacks.`;

// ── WHAT A CARD ASKS FOR ─────────────────────────────
// Besides mana, a card can cost `gold` or `hp`, and `needs` says what the last move must
// have cleared: {color:'B',gems:3}, or {wild:true}. Two letters mean either color will do.
// The card shows these with symbols, so its `text` does not repeat them.
const needsMet=({color,gems,wild})=>wild?lastClear.W>0:[...color].some(one=>(lastClear[one]||0)>=gems);
function needsText({color,gems,wild}){
  if(wild)return 'a wild gem';
  if(!color)return `${gems} gems in one move`;
  return `${gems} ${[...color].map(one=>COLOR_NAMES[one]).join(' or ')} gem${gems>1?'s':''}`;
}
const afterClear=needs=>({needs,glows:true,can:()=>needsMet(needs),why:`Clear ${needsText(needs)} first`});
// Costs and conditions in words, for the line under the hand and for screen readers.
function cardRules(card){
  const {hp,needs}=CARDS[card.id],gold=shownGold(card);
  const costs=[gold&&`${gold} gold`,hp&&`${hp} health`].filter(Boolean);
  return [costs.length&&`Costs ${costs.join(' and ')}.`,needs&&(needs.combo?`Needs a combo of ${needs.combo}.`:`Play after clearing ${needsText(needs)}.`)].filter(Boolean).join(' ');
}


function looseGems(filter=()=>true){
  const places=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{
    if(typeof gem==='string'&&!['S','K','D'].includes(gem)&&filter(gem))places.push([r,c]);
  }));
  return shuffle(places);
}
// Squares that can turn into `color`: other gems, stones and bombs. Never one that has
// that color already, and wild and shard gems are too good to lose.
function paintable(color){
  const places=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{
    if(typeof gem==='string'&&![color,'W','D'].includes(baseGem(gem)))places.push([r,c]);
  }));
  return shuffle(places);
}
// Repaint some gems. Any line this makes clears right away.
const paintGems=(color,count)=>paintCells(paintable(color).slice(0,count),color);
async function paintCells(cells,color){
  const stones=cells.filter(isStone);
  for(const [r,c] of cells)board[r][c]=repaint(board[r][c],color);
  await showChange(cells);
  stonesBroken(stones);
  if(enemy.hp<=0)return;   // the card's own check ends the fight
  await settleAfterPower();
}
async function breakStones(count,into=null){
  const cells=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{if(gem==='S')cells.push([r,c]);}));
  const chosen=shuffle(cells).slice(0,count),leaves=into??stoneLeaves();
  for(const [r,c] of chosen)board[r][c]=leaves;
  await (leaves?showChange:showSpots)(chosen);
  cardEffect('smash',{cells:chosen});
  stonesBroken(chosen);
  if(enemy.hp<=0)return;   // the card's own check ends the fight
  await settleAfterPower();
}

// Living Stone: the lowest stones turn green, and so do some gems of any other color around each.
const BLOOM_GEMS=4,BLOOM_NEEDS={color:'G',gems:3};
const hasStones=()=>board.some(row=>row.includes('S'));
async function bloomStones(count){
  const stones=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{if(gem==='S')stones.push([r,c]);}));
  const chosen=shuffle(stones).sort(([a],[b])=>b-a).slice(0,count),painted=[];   // stones in the same row: any of them
  for(const [r,c] of chosen){
    board[r][c]='G';
    const near=squareAround(r,c).filter(([y,x])=>isColored(board[y][x])&&baseGem(board[y][x])!=='G');
    for(const [y,x] of shuffle(near).slice(0,BLOOM_GEMS)){
      board[y][x]=repaint(board[y][x],'G');
      painted.push([y,x]);
    }
  }
  await showChange([...chosen,...painted]);
  stonesBroken(chosen);
  if(enemy.hp<=0)return;   // the card's own check ends the fight
  await settleAfterPower();
}
// Shuffle Up: stones and bombs in the square turn wild before everything in it is mixed.
const SHUFFLE_SIZE=4;
async function shuffleSquare(cells,extra){
  const changed=cells.filter(([r,c])=>board[r][c]==='S'||board[r][c]==='K');
  const more=shuffle(cells.filter(([r,c])=>isColored(board[r][c]))).slice(0,extra);
  for(const [r,c] of changed)board[r][c]='W';
  for(const [r,c] of more)board[r][c]=repaint(board[r][c],'W');
  await showChange([...changed,...more]);
  return mixCells(cells);
}

const CARDS={
  // The jumps between ranks are large on purpose: these ranks last forever and cost a lot of ink.
  // ── Warlord ──
  // `v` is what each red match gets on top. The first hit is in STRIKE_HIT.
  heavy_strike:{hero:'warlord',icon:'🗡️',name:'Heavy Strikes',cost:[14,20,26,31],v:[20,30,40,50],kind:'lasting',turns:2,grows:true,comboPower:2,
    text:(v,card)=>`Deal ${cardDamage(byRank(card,STRIKE_HIT),card)} damage. Every red match deals ${v} more damage.`,
    waiting:v=>[,`Every red match deals ${v} more damage, and more with a combo.`],
    play:(v,card)=>deal(byRank(card,STRIKE_HIT),card)},
  war_cry:{hero:'warlord',icon:'📯',name:'War Cry',cost:[10,13,15,19],v:[7,10,13,16],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  savage_swing:{hero:'warlord',opens:1,was:['blood_price'],icon:'🩸',name:'Savage Swing',cost:[7,9,12,14],hp:12,v:[45,70,95,125],kind:'lasting',turns:0,grows:true,
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage. Next red match heals half its damage.`,
    waiting:()=>['next red match','Heals half its damage.'],
    can:()=>player.hp>CARDS.savage_swing.hp,why:'Not enough health',play:(v,card)=>deal(v,card)},
  battle_trance:{hero:'warlord',opens:2,was:['battle_guard'],icon:'🔴',name:'Battle Trance',cost:[9,12,13,16],v:[30,36,43,50],kind:'lasting',turns:1,calls:'R',
    ...afterClear({color:'R',gems:4}),
    text:(v,card)=>`Draw ${cardsText(byRank(card,TRANCE_CARDS))}. ${v}% more new gems are red this turn.`,
    waiting:v=>['this turn',`${v}% of new gems are red, on top of the usual ones.`],
    play:(v,card)=>{drawCards(byRank(card,TRANCE_CARDS));}},
  // ── Sentinel ──
  shield_bash:{hero:'sentinel',icon:'🔰',name:'Shield Bash',cost:[17,20,22,26],v:[20,45,75,110],kind:'attack',comboEach:.3,ready:()=>shieldFull(),
    can:()=>pShield>0,why:'You have no shield',
    // In the hand the card shows what this enemy would take. Elsewhere, such as in the binder, there is no enemy.
    text:(v,card)=>`Deal ${hand.includes(card)?Math.min(bashDamage(v,card),bashLimit()):bashDamage(v,card)} damage. Your shield adds to it, ${BASH_FULL} times as much when full.`,
    play:(v,card)=>{
      const damage=bashDamage(v,card);
      bashCharge=0;
      cardHit(damage,bashLimit());
    }},
  raise_shield:{hero:'sentinel',icon:'🛡️',name:'Raise Shield',cost:[12,15,19,23],v:[34,50,70,92],kind:'guard',...afterClear({color:'G',gems:1}),
    text:(v,card)=>`Gain ${boosted(v,card)} shield.`,play:(v,card)=>guardOver(v,card)},
  living_stone:{hero:'sentinel',opens:2,icon:'🌱',name:'Living Stone',cost:[12,17,22,27],v:[1,2,3,4],kind:'board',...afterClear(BLOOM_NEEDS),
    text:v=>`Turn ${v>1?`up to ${v} stones into green gems`:'1 stone into a green gem'}, and up to ${BLOOM_GEMS} gems around ${v>1?'each':'it'}. The lowest go first.`,
    can:()=>needsMet(BLOOM_NEEDS)&&hasStones(),why:()=>hasStones()?`Clear ${needsText(BLOOM_NEEDS)} first`:'No stones on the board',play:v=>bloomStones(v)},
  second_wind:{hero:'sentinel',opens:1,icon:'💚',name:'Second Wind',cost:[10,14,17,21],v:[36,50,62,78],kind:'heal',
    text:(v,card)=>`Heal ${boosted(windHeal(v),card)} health. Up to ${WIND_MORE*100}% more while below ${WIND_BELOW*100}% health.`,
    play:(v,card)=>heal(windHeal(v),card)},
  // ── Arcanist ──
  arcane_bolt:{hero:'arcanist',icon:'☄️',name:'Arcane Bolt',cost:[17,22,27,32],v:[100,135,165,195],kind:'attack',comboPower:2,
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage. Draw a card.`,play:(v,card)=>{deal(v,card);drawCards(1);}},
  mana_weave:{hero:'arcanist',icon:'🕸️',name:'Mana Weave',cost:7,v:[28,32,36,40],kind:'trick',...afterClear({color:'BR',gems:4}),
    text:v=>`Gain ${v}% mana. Now: ${manaPart(v)}.`,play:v=>talentMana(manaPart(v))},
  frost_ward:{hero:'arcanist',opens:1,icon:'❄️',name:'Frost Ward',cost:[12,15,20,25],v:[48,60,64,70],kind:'guard',...afterClear({color:'N',gems:3}),
    text:(v,card)=>`Gain ${boosted(v,card)} shield.${wardChill(card)?` The enemy hits 40% weaker for ${wardChill(card)} turn${wardChill(card)>1?'s':''}.`:''}`,
    play:(v,card)=>{guardOver(v,card);if(wardChill(card))weakenEnemy(wardChill(card));}},
  time_slip:{hero:'arcanist',opens:2,icon:'⏳',name:'Time Slip',cost:[15,12,21,18],v:[1,1,2,2],kind:'trick',
    text:waitText,can:()=>canDelay(),why:'Already delayed',play:v=>delayEnemy(v)},
  // ── Merchant ──
  buyout:{hero:'merchant',was:['nepotism','golden_streak','coin_toss'],icon:'💰',name:'Buyout',cost:[5,7,9,10],v:[75,115,160,215],kind:'attack',comboPower:0,
    pays:card=>buyoutPoints(card)*BUYOUT_GOLD,
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage per combo point. Spend your combo, ${BUYOUT_GOLD} gold per point. Now: ${cardDamage(v*buyoutPoints(card),card)}.`,
    can:card=>buyoutPoints(card)>0,why:`Needs a combo and ${BUYOUT_GOLD} gold for each point`,
    play:(v,card)=>{
      const points=affordable(player.gold);   // missing mana is already paid
      spendGold(points*BUYOUT_GOLD);
      deal(v*points,card);
      addCombo(-points);
    }},
  bribe:{hero:'merchant',icon:'🤝',name:'Bribe',cost:[12,10,9,7],v:[1,1,1,1],kind:'trick',gold:()=>bribePrice(),
    text:v=>`${waits(v)}. Draw a card. Once every ${BRIBE_REST} turns. Costs ${bribeStep()} more gold each time.${attackAfter(v)}`,can:()=>bribeRest<=0,why:`Once every ${BRIBE_REST} turns`,
    play:v=>{bribeRest=BRIBE_REST;bribes++;holdEnemy(v);drawCards(1);}},
  corner_market:{hero:'merchant',opens:2,was:['appraise'],icon:'📈',name:'Corner the Market',cost:[10,12,14,15],gold:15,v:[1,1.25,1.5,2],kind:'board',
    text:marketText,
    ask:{hint:'Which color do you store?',choices:card=>card.market?null:RECOLORS.map(color=>
      [`<span class="gem" data-t="${color}">${GEM_ICONS[color]}</span>`,tileNames[color],color])},
    inHand:marketDay,
    play:(v,card,target)=>{
      if(card.market)return sellMarket(card);
      card.market={color:target.choice,day:0};
    }},
  greedy_business:{hero:'merchant',opens:1,was:['side_deal'],icon:'🧴',name:'Greedy Business',cost:[6,8,9,11],gold:15,v:[35,43,52,60],kind:'heal',
    text:(v,card)=>`Heal ${boosted(v,card)} health. Each turn in your hand: gain ${byRank(card,GREED.gold)} gold, ${byRank(card,GREED.hp)} health, ${byRank(card,GREED.mana)} mana and ${greedXP(card)} XP.`,
    inHand:card=>{
      const xp=greedXP(card);
      player.gold+=byRank(card,GREED.gold);
      healOver(byRank(card,GREED.hp));
      talentMana(byRank(card,GREED.mana));
      player.xp+=xp;
      recordClassXP(xp);
      addLog(`🧴 Greedy Business pays ${byRank(card,GREED.gold)} gold, ${byRank(card,GREED.hp)} health, ${byRank(card,GREED.mana)} mana and ${xp} XP.`,'gold');
      checkLevelUp();
    },
    play:(v,card)=>heal(v,card)},
  // ── Wildcard ──
  wild_touch:{hero:'wildcard',icon:'🌀',name:'Wild Touch',cost:[14,17,20,26],v:[2,3,4,6],kind:'board',
    text:v=>`Turn ${v} random gems wild. Draw a card for every ${TOUCH_COMBO} combo, up to ${TOUCH_MOST}. Now: ${touchCards()}.`,
    play:v=>{drawCards(touchCards());return paintGems('W',v);}},
  shuffle_up:{hero:'wildcard',opens:2,icon:'🔄',name:'Shuffle Up',cost:[17,20,23,27],v:[0,1,2,4],kind:'board',
    aim:{hint:'Pick a square to mix.',area:(r,c)=>blockCells(r,c,SHUFFLE_SIZE),choices:[['🔄','Mix',0]]},
    text:v=>`Mix a ${SHUFFLE_SIZE}×${SHUFFLE_SIZE} square. Stones and bombs in it turn wild${v?`, and ${v} more gem${v>1?'s':''}`:''}.`,
    play:(v,card,{r,c})=>shuffleSquare(blockCells(r,c,SHUFFLE_SIZE),v)},
  lucky_shot:{hero:'wildcard',icon:'🎯',name:'Lucky Shot',cost:[12,16,20,25],v:[105,135,160,183],kind:'attack',comboPower:3,
    text:(v,card)=>`Deal ${cardDamage(luckyLow(v),card)} to ${cardDamage(v,card)} damage.`,
    play:(v,card)=>deal(luckyLow(v)+Math.floor(chance()*(v-luckyLow(v)+1)),card)},
  double_down:{hero:'wildcard',opens:1,icon:'🎲',name:'Double Down',cost:[8,9,11,14],v:[2,3,4,5],kind:'trick',...afterClear({wild:true}),
    text:v=>`Add ${v} to your combo. Draw a card.`,play:v=>{addCombo(v);drawCards(1);}},
  // ── Templar ──
  smite:{hero:'templar',icon:'⚡',name:'Smite',cost:[12,16,20,25],v:[54,72,88,105],kind:'attack',...afterClear({color:'B',gems:1}),
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage. Heal ${boosted(v/2,card)} health.`,
    play:(v,card)=>{deal(v,card);heal(v/2,card);}},
  holy_water:{hero:'templar',opens:1,icon:'🏺',name:'Holy Water',cost:[10,14,17,21],v:[38,52,66,80],kind:'heal',
    text:(v,card)=>`Heal ${boosted(v,card)} health and cure poison.`,play:(v,card)=>{heal(v,card);playerPoison=0;}},
  devote:{hero:'templar',was:['blessing'],icon:'🙏',name:'Devote',cost:[19,20,22,26],v:[1,1.2,1.4,1.7],kind:'lasting',turns:2,...afterClear({color:'B',gems:3}),
    text:v=>`Deal ${v}% more damage for each 1% of your mana that is full. Now: +${Math.round(devoted(v)*100)}%.`},
  radiance:{hero:'templar',opens:2,icon:'☀️',name:'Radiance',cost:[19,24,27,31],v:[2,3,4,5],kind:'lasting',turns:v=>v,
    text:()=>'The enemy hits 40% weaker.',play:v=>weakenEnemy(v)},

  // ── Instant cards anyone can find ──
  fireball:{starter:true,rarity:1,icon:'🔥',name:'Fireball',cost:[10,15,20,24],v:[80,130,170,225],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  daggers:{rarity:1,icon:'🔪',name:'Twin Daggers',cost:[12,17,22,27],v:[36,60,85,115],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage twice. Each hit adds ${HIT_COMBO} to your combo.`,play:v=>dealTimes(2,v,null,HIT_COMBO)},
  knife_storm:{rarity:2,icon:'🌪️',art:'daggers',name:'Knife Storm',cost:[14,20,26,31],v:[32,48,65,82],kind:'attack',
    text:v=>`Hit ${FLURRY[0]} to ${FLURRY[1]} times for ${cardDamage(v)} damage each. Each hit adds ${HIT_COMBO} to your combo.`,
    play:v=>dealTimes(flurryHits(),v,null,HIT_COMBO)},
  mend:{starter:true,rarity:1,icon:'✨',name:'Mend',cost:[13,19,25,30],v:[40,60,82,105],kind:'heal',
    text:v=>`Heal ${boosted(v)} health.`,play:v=>heal(v)},
  iron_wall:{starter:true,rarity:1,icon:'🧱',name:'Iron Wall',cost:[12,14,17,20],v:[36,45,55,70],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield.`,play:v=>guard(v)},
  focus:{starter:true,rarity:1,icon:'🧘',name:'Focus',cost:0,v:[10,13,17,22],kind:'trick',
    text:v=>`Gain ${v} mana.`,play:v=>talentMana(v)},
  red_dye:{rarity:1,icon:'🖌️',name:'Red Dye',cost:[8,10,12,15],v:[5,7,9,12],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  green_dye:{rarity:1,icon:'🌿',name:'Green Dye',cost:[6,9,10,13],v:[5,7,9,12],kind:'board',
    text:v=>`Turn ${v} random gems green.`,play:v=>paintGems('G',v)},
  blue_dye:{rarity:1,icon:'🫐',name:'Blue Dye',cost:[10,14,16,20],v:[5,7,9,12],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  royal_dye:{rarity:1,icon:'🍇',name:'Royal Dye',cost:[8,10,12,15],v:[5,7,9,12],kind:'board',
    text:v=>`Turn ${v} random gems purple.`,play:v=>paintGems('P',v)},
  pickaxe:{rarity:1,icon:'⛏️',name:'Pickaxe',cost:[8,11,14,17],v:[2,3,4,5],kind:'board',
    text:v=>`Break up to ${v} stones.`,play:v=>breakStones(v)},
  purify:{rarity:1,icon:'💧',name:'Purify',cost:[3,3,7,6],v:[1,1,2,2],kind:'heal',
    text:v=>`Cure poison and mana drain. Draw ${v} card${v>1?'s':''}.`,play:v=>{playerPoison=0;manaDrainTurns=0;drawCards(v);}},
  anchor:{rarity:1,icon:'⚓',name:'Anchor',cost:[6,8,9,10],v:[1,2,3,4],kind:'lasting',turns:0,
    text:v=>`${v===1?'The next move':`The next ${v} moves`} that would end your combo can't.`},
  coin_toss:{rarity:1,icon:'🪙',name:'Coin Toss',cost:[9,13,16,20],v:[95,135,175,215],kind:'attack',gold:4,
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  battle_guard:{rarity:2,icon:'🛡️',name:'Battle Guard',cost:[14,17,20,22],v:[45,60,70,85],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield.`,play:v=>guard(v)},
  quick_draw:{rarity:2,icon:'🃏',name:'Quick Draw',cost:[7,6,9,9],v:[2,2,3,3],kind:'trick',
    text:v=>`Draw ${v} cards.`,play:v=>drawCards(v)},
  small_bomb:{rarity:2,icon:'🧨',name:'Small Bomb',cost:[15,22,29,35],v:[55,130,205,280],kind:'attack',
    text:v=>`Blast a random 3×3 area. Deal ${cardDamage(v)} damage.`,play:async v=>{
      const r=1+Math.floor(chance()*(ROWS-2)),c=1+Math.floor(chance()*(COLS-2));
      const cells=[];
      for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(typeof board[y][x]==='string')cells.push([y,x]);
      const stones=cells.filter(isStone);
      for(const [y,x] of cells)board[y][x]=null;
      await showSpots(cells);
      cardEffect('smash',{cells});
      stonesBroken(stones);
      deal(v);
      if(enemy.hp>0)await settleAfterPower();
    }},
  bomb_kit:{rarity:2,icon:'💣',name:'Bomb Kit',cost:[9,12,14,19],v:[3,4,5,7],kind:'board',
    text:v=>`Turn ${v} random gems into bombs.`,play:v=>paintGems('K',v)},
  first_snow:{rarity:2,icon:'🌨️',name:'First Snow',cost:[9,12,14,19],v:[5,7,9,12],kind:'board',
    text:v=>`Turn ${v} random gems white. 4 in a group clear the row.`,play:v=>paintGems('N',v)},
  wild_seed:{rarity:2,icon:'🌱',name:'Wild Seed',cost:[10,14,19,22],v:[2,3,4,5],kind:'board',
    text:v=>`Turn ${v} random gem${v>1?'s':''} wild.`,play:v=>paintGems('W',v)},
  finisher:{needs:{combo:1},rarity:2,icon:'🎆',name:'Finisher',cost:[12,17,22,27],v:[50,70,90,115],kind:'attack',
    text:v=>`Deal ${v} damage per combo point. Your combo ends. Now: ${finisherDamage(v)}.`,
    can:()=>combo>=1,why:'Needs a combo of 1 or more',
    play:v=>{cardHit(finisherDamage(v));combo=0;updateComboBadge();}},
  lightning:{rarity:3,icon:'🌩️',name:'Lightning',cost:[19,26,31,38],v:[175,255,335,430],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  haste:{rarity:3,icon:'👢',name:'Haste',cost:[9,9,16,15],v:[1,1,2,2],kind:'trick',
    text:v=>`Get ${v} extra move${v>1?'s':''} this turn.`,play:v=>{movesLeft+=v;}},

  // ── Rare cards that only one kind of strong enemy drops ──
  ambush:{from:'goblin',rarity:4,icon:'🗡️',name:'Ambush',cost:[13,19,24,30],v:[80,120,165,220],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage. Double if it is your first card this turn.`,play:v=>deal(cardsPlayedThisTurn===1?v*2:v)},
  echo_screech:{from:'bat',rarity:4,icon:'🦇',name:'Echo Screech',cost:[8,9,9,10],v:[2,2.5,3,4],kind:'trick',
    text:v=>`Add ${v} to your combo. Draw a card.`,play:v=>{addCombo(v);drawCards(1);}},
  guardian_wall:{from:'guardian',rarity:4,icon:'🪨',name:'Guardian Wall',cost:[14,18,22,26],v:[55,75,100,120],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield, even past your maximum.`,play:v=>guardOver(v)},
  bone_ward:{from:'mage',rarity:4,icon:'💀',name:'Bone Ward',cost:[12,17,22,27],v:[17,26,36,45],kind:'lasting',turns:4,
    text:v=>`Gain ${v} shield each turn.`},
  lizard_brew:{from:'lizard',rarity:4,icon:'🦎',name:'Lizard Brew',cost:[12,17,22,27],v:[20,30,40,55],kind:'trick',
    text:v=>`The enemy takes ${v*2} poison damage each turn for the rest of the fight.`,play:v=>{poisonStacks+=v;}},
  deep_gulp:{from:'fish',rarity:4,icon:'🐟',name:'Deep Gulp',cost:0,v:[18,24,31,40],kind:'trick',
    text:v=>`Gain ${v} mana.`,play:v=>talentMana(v)},
  rampage:{from:'orc',rarity:4,icon:'👺',name:'Rampage',cost:[14,20,26,31],v:[105,160,225,295],kind:'attack',
    text:v=>`Deal ${cardDamage(v*rageBonus())} damage. The less health you have, the more it deals, up to double.`,play:v=>deal(v*rageBonus())},
  witch_brew:{from:'witch',rarity:4,icon:'🧙',name:'Witch Brew',cost:[13,17,21,26],v:[2,3,4,5],kind:'board',
    text:v=>`Turn up to ${v} stones into wild gems.`,play:v=>breakStones(v,'W')},
  colossus_fist:{from:'colossus',rarity:4,icon:'🗿',name:'Colossus Fist',cost:[19,26,31,38],v:[195,285,375,485],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  crimson_feast:{from:'vampire',rarity:4,icon:'🧛',name:'Crimson Feast',cost:[15,22,29,35],v:[70,105,145,190],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage. Heal half of it.`,play:v=>{deal(v);talentHeal(Math.round(cardDamage(v)/2));}},
  petrify:{from:'petrifier',rarity:4,icon:'⛰️',name:'Petrify',cost:[19,26,31,38],v:[75,165,255,365],kind:'trick',
    text:v=>`The enemy waits 1 more turn. Deal ${cardDamage(v)} damage.`,can:()=>!enemy.delayed,why:'Already delayed',play:v=>{delayEnemy();deal(v);}},

  // ── Cards that are only made in the Card Workshop ──
  // More of them are in made-cards.js. `plan` is the building that brings the blueprint, and its level.
  masterwork:{craft:true,plan:['smithy',1],rarity:3,icon:'🗡️',name:'Masterwork Blade',cost:[15,22,29,35],v:[50,75,100,130],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage for this card and each other card in your hand.`,play:v=>dealTimes(hand.length+1,v)},
  gem_heart:{craft:true,plan:['prospector',1],rarity:3,icon:'💖',name:'Gem Heart',cost:[17,23,29,35],v:[4,6,7,9],kind:'lasting',turns:4,
    text:v=>`Every clear of 4 or more heals ${v*3} health and gives ${v} mana.`},
  war_council:{craft:true,plan:['scriptorium',1],rarity:3,icon:'🏛️',name:'War Council',cost:[12,13,14,14],v:[6,8,10,13],kind:'trick',
    text:v=>`Draw 2 cards. Gain ${v} mana.`,play:v=>{drawCards(2);talentMana(v);}},

  // ── Lasting cards anyone can find ──
  venom:{rarity:2,icon:'☠️',name:'Venom',cost:[12,17,22,27],v:[13,19,26,34],kind:'lasting',turns:3,
    text:v=>`The enemy takes ${v*4} poison damage each turn.`},
  hex:{rarity:2,icon:'🧿',name:'Hex',cost:[13,12,17,16],v:[2,2,3,3],kind:'lasting',turns:v=>v,
    text:()=>'The enemy hits 40% weaker.',play:v=>weakenEnemy(v)},
  regrowth:{rarity:2,icon:'🍃',name:'Regrowth',cost:[12,17,22,27],v:[14,22,30,38],kind:'lasting',turns:4,
    text:v=>`Heal ${v} health each turn.`},
  thorn_coat:{rarity:2,icon:'🌵',name:'Thorn Coat',cost:[10,14,19,24],v:[45,65,90,120],kind:'lasting',turns:4,
    text:v=>`Deal ${v} damage back whenever you are hit.`},
  mana_spring:{rarity:2,icon:'⛲',name:'Mana Spring',cost:[7,9,11,13],v:[5,7,9,11],kind:'lasting',turns:4,
    text:v=>`Gain ${v} mana each turn.`},
  stone_skin:{rarity:2,icon:'🪨',name:'Stone Skin',cost:[12,15,20,25],v:[25,35,45,60],kind:'lasting',turns:3,
    text:v=>`Take ${v}% less damage from attacks.`},
  ember_aura:{rarity:2,icon:'🎇',name:'Ember Aura',cost:[11,16,20,26],v:[30,45,65,80],kind:'lasting',turns:3,
    text:v=>`Every clear of 4 or more deals ${v} extra damage.`},
  rain_dance:{rarity:2,icon:'🌧️',name:'Rain Dance',cost:[12,17,22,27],v:[17,26,35,45],kind:'lasting',turns:3,
    text:v=>`Every time gems fall into a match, deal ${v} damage.`},
  golden_hour:{rarity:1,icon:'🌅',name:'Golden Hour',cost:[9,14,20,24],v:[1,2,3,4],kind:'lasting',turns:3,
    text:v=>`Yellow gems give ${v} more gold each.`},
  candle:{rarity:1,icon:'🕯️',name:'Study Candle',cost:[9,12,14,20],v:[1,1.5,2,3],kind:'lasting',turns:3,
    text:v=>`Purple gems give ${v} more XP each.`},
  whetstone:{rarity:2,icon:'🔪',art:'masterwork',name:'Whetstone',cost:[11,16,20,25],v:[20,30,40,52],kind:'lasting',turns:3,strong:true,
    text:v=>`Every hit of your cards deals ${sharper(v)} more damage.`},
  battle_rhythm:{rarity:2,icon:'🥁',art:'hide_drum',name:'Battle Rhythm',cost:[8,8,8,8],v:RHYTHM,kind:'lasting',turns:0,
    can:()=>!lasting.battle_rhythm,why:'Already in play',
    text:v=>`Draw a card every ${v} hits of your cards.`,
    waiting:v=>[`${v-(lasting.battle_rhythm.hits||0)} more hits`]},
  domino:{rarity:3,icon:'🀄',name:'Domino',cost:[7,6,5,4],v:[1,1,1,1],kind:'lasting',turns:2,
    text:()=>'Groups of 3 that fall into place add 1 to your combo, not 0.25.'},
  war_banner:{rarity:3,icon:'🚩',name:'War Banner',cost:[13,18,23,26],v:[4,6,8,10],kind:'lasting',turns:3,
    text:v=>`Red gems deal ${v} more damage each.`},
  last_stand:{rarity:3,icon:'🪽',name:'Last Stand',cost:[14,12,10,9],v:[1,1,1,1],kind:'lasting',turns:3,
    text:()=>'If a hit would beat you, stay alive with 1 health. Works once.'}
};
for(const [id,card] of Object.entries(CARDS))card.id=id;
// Shield Bash: a full shield counts 4 times, with everything Raise Shield adds over the maximum.
// One hit never takes more than a third of the enemy's full health, so nothing else has to hold it back.
const BASH_FULL=4,BASH_MOST=.33;
const bashLimit=()=>Math.floor(enemy.maxHp*BASH_MOST);
const shieldFull=()=>classKey==='sentinel'&&maxShield>0&&pShield>=maxShield;
const bashDamage=(v,card)=>cardDamage(v+bashCharge+pShield*(shieldFull()?BASH_FULL:1),card);
const windHeal=v=>v*(1+WIND_MORE*Math.max(0,1-player.hp/player.maxHp/WIND_BELOW));   // more, the closer to 0 health
const manaPart=v=>Math.round(player.maxMp*v/100);
const touchCards=()=>Math.min(TOUCH_MOST,Math.floor(combo/TOUCH_COMBO));
const greedXP=card=>Math.round(byRank(card,GREED.xp)*comboBonus());
const devoted=v=>v*player.mp/player.maxMp;   // extra damage as a share
const luckyLow=v=>Math.max(5,Math.round(v/3));   // the least Lucky Shot can deal
const wardChill=card=>byRank(card,[0,0,1,2]);     // turns the enemy hits weaker after Frost Ward
const sharper=v=>Math.round(v*strongCards(metaAtk));   // what Whetstone adds to a hit
const rageBonus=()=>1+Math.max(0,1-player.hp/player.maxHp);
const finisherDamage=v=>Math.round(v*combo*strongCards(metaAtk));
const STARTERS=Object.keys(CARDS).filter(id=>CARDS[id].starter);
// The cards made in the village, kept for good. A save from before the Card Workshop
// had cards in its storage and could already find every achievement card it had earned.
function madeCards(){
  if(!profile.made){
    const old=profile.store?.cards??[];
    profile.made={...freshMade(),open:Object.keys(CARDS).filter(id=>careerDone().includes(CARDS[id].earn))};
    if(profile.store)profile.store.cards=[];
    old.forEach(card=>storeCard(card));
  }
  for(const id of STARTERS)profile.made.cards[id]??=1;
  return profile.made;
}
// The binder only shows cards the player has met. Shops, rewards and decks call this.
function meetCard({id}){
  const made=madeCards();
  if(!(made.seen??=[]).includes(id))made.seen.push(id);
}
// Achievement cards have to be made once, and boss cards have to drop, before they turn
// up anywhere else. Everything that hands out random cards asks this one function which
// cards can appear. The daily run leaves them out, so it is the same for everyone.
const wasMade=id=>id in madeCards().cards||madeCards().open.includes(id);
const isCardOpen=card=>!card.earn&&!card.boss
  ||!daily&&(everythingOpen()||(card.boss?wasDropped(card):wasMade(card.id)));
const deckPool=()=>Object.keys(CARDS).filter(id=>{
  const card=CARDS[id];
  return !card.hero&&!card.starter&&!card.from&&!card.craft&&(!card.only||card.only===classKey)&&isCardOpen(card);
});

let deck=[],classCards=[];              // owned for the whole run
let drawPile=[],hand=[],discardPile=[]; // this fight only
let cardsPlayedThisTurn=0;
let playsThisTurn={};  // how often each card was played
let drawMissed=false;  // a draw found no card at all
let ownCleared=0;      // gems of the hero's color cleared by this move, card or power

const newCard=(id,rank=1)=>({id,rank});
const cardValue=card=>CARDS[card.id].v[card.rank-1];
const cardText=card=>CARDS[card.id].text(cardValue(card),card);
function cardTurns(card){
  const {turns}=CARDS[card.id];
  return typeof turns==='function'?turns(cardValue(card)):turns;
}
function cardCost(card){
  const {cost:costs,cheaper,kind,strong}=CARDS[card.id];
  if(isFreeCard()||card.market)return 0;
  let cost=Array.isArray(costs)?costs[card.rank-1]:costs;
  if(kind==='attack'||strong)cost=Math.round(cost*strongCost(metaAtk));   // stronger attacks cost more
  if(cheaper)cost=Math.max(1,cost-cheaper(card));
  return cost&&skillsTaken.has('a_discount')?Math.max(1,cost-TALENT.savings):cost;
}
function weakenEnemy(turns){enemy.weakenTurns=(enemy.weakenTurns||0)+turns;}

function addCombo(amount){
  const before=combo;
  combo+=amount;
  comboGrew(before);
  updateComboBadge();
}
// Everything that waits for the combo to pass a milestone.
function comboGrew(before){
  best('bestCombo',combo);
  for(const step of [5,10,20])if(before<step&&combo>=step)count(`combo${step}s`);
  if(combo>=UNLOCK_COMBO)unlockHero('wildcard');
  if(skillsTaken.has('omen')&&Math.floor(combo/5)>Math.floor(before/5))drawCards(1);
  if(skillsTaken.has('wc_streak')&&Math.floor(combo/5)>Math.floor(before/5))talentHeal(TALENT.streak);
}
// The Anchor card saves a combo that is about to end.
function comboSaved(){
  if(!lasting.anchor)return netCatches();
  if(--lasting.anchor.value<=0)retireCard('anchor');
  addLog(`⚓ Anchor keeps your combo at ${combo}.`,'combo');
  return true;
}

// ── CARDS THAT ARE WORTH WAITING FOR ─────────────────
const justCleared=color=>lastClear[color]>0;
// Everything a move sets off counts as "just cleared" until the next move.
function noteCleared(tally){
  for(const [color,amount] of Object.entries(tally))lastClear[color]=(lastClear[color]||0)+amount;
  for(const id of new Set(deck.map(card=>card.id))){
    const {grow,name,icon}=CARDS[id];
    if(!grow||!tally[grow.color]||cardGrowth[id]>=grow.need)continue;
    cardGrowth[id]=(cardGrowth[id]||0)+tally[grow.color];
    if(cardGrowth[id]<grow.need)continue;
    addLog(`${icon} ${name} is fully grown.`,'shape');
    floatTxt(`${name} has grown!`,'#ffe28c');
  }
}
// True while a card is at its best, so it can glow in the hand.
function cardPrimed(card){
  const {after,holds,grow,glows,ready,can}=CARDS[card.id];
  if(ready)return ready();
  if(glows)return can();
  if(after)return justCleared(after);
  if(holds)return heldTurns(card)>=HOLD_TURNS;
  return !!grow&&isGrown(card.id);
}

const canMoveBomb=()=>!!lasting.bomb_walk?.ready;
function useBombMove(){
  if(--lasting.bomb_walk.value<=0)retireCard('bomb_walk');
}

// A foil card is finished in the Card Workshop, see foils.js. Every copy of it shines.
const FOIL_COMBO=.5;
const isFoil=id=>!daily&&!!profile.made?.foils?.includes(id);

// Ink needed for the next rank. The ranks of a hero's own four cards and of the cards
// brought from the village (`mine`) are kept forever, so those cost more. They can be
// paid bit by bit, and what is paid is kept as well.
const isKept=card=>!daily&&!!(CARDS[card.id].hero||card.mine);
const inkPrice=card=>CARDS[card.id].hero?HERO_INK[card.rank-1]:card.mine?MADE_INK[card.rank-1]:1;
const inkLeft=card=>inkPrice(card)-(card.ink||0);
// Puts in as much ink as the bag has and the card needs. True if the card went up a rank.
function addInk(card){
  const amount=Math.min(holding('ink'),inkLeft(card));
  for(let used=0;used<amount;used++)dropItem('ink');
  card.ink=(card.ink||0)+amount;
  const raised=!inkLeft(card);
  if(raised){card.rank++;card.ink=0;}
  if(!isKept(card))return raised;
  if(card.mine){
    const made=madeCards();
    made.cards[card.id]=Math.max(madeRank(card.id),card.rank);
    (made.ink??={})[card.id]=card.ink;
    saveMeta();
    return raised;
  }
  (gcMeta.ranks??={})[card.id]=card.rank;
  (gcMeta.ink??={})[card.id]=card.ink;
  best('bestHeroRank',card.rank);
  saveMeta();
  return raised;
}

// The rank and the waiting ink of a hero card. A card that took the place of older ones
// (`was`, newest first) keeps what was spent on them.
function keptOf(what,id,hero=gcMeta){
  const place=[id,...CARDS[id].was||[]].find(name=>hero.ranks?.[name]||hero.ink?.[name]);
  return hero[what]?.[place]||0;
}
// The name a card of an older save goes by now.
const cardNow=id=>CARDS[id]?id:Object.keys(CARDS).find(now=>CARDS[now].was?.includes(id));

// The third and fourth card of a hero come from beating the bosses of World 1 and World 2 with
// that hero. A card that was upgraded before this rule stays open.
const isHeroCardOpen=(id,hero=gcMeta)=>daily||everythingOpen()||(CARDS[id].opens||0)<=hero.bestWorld
  ||keptOf('ranks',id,hero)>1||keptOf('ink',id,hero)>0;
const heroCards=(key,hero=loadMeta(key))=>Object.keys(CARDS).filter(id=>CARDS[id].hero===key&&isHeroCardOpen(id,hero));
const cardOpenedBy=(key,number)=>Object.values(CARDS).find(card=>card.hero===key&&card.opens===number);

// ── HOW BIG A DECK HAS TO BE ─────────────────────────
const DECK_LEAST=6,DECK_LATE=8,LATE_WORLD=5;
const deckLeast=number=>number>=LATE_WORLD?DECK_LATE:DECK_LEAST;
// Fills a deck that is too small with the simple cards, so no run can start without enough.
function fillDeck(){
  for(const id of STARTERS)
    if(classCards.length+deck.length<deckLeast(world)&&!deck.some(card=>card.id===id))
      deck.push({...newCard(id,daily?1:madeRank(id)),mine:!daily,ink:daily?0:madeCards().ink?.[id]||0});
}

function setupDeck(){
  classCards=heroCards(classKey,gcMeta)
    .map(id=>({...newCard(id,daily?1:keptOf('ranks',id)||1),ink:daily?0:keptOf('ink',id)||0}));
  deck=[];
  bag=[];
}
function randomCards(count,rarities=[1,1,1,2,2,3]){
  const picks=[],pool=deckPool();
  while(picks.length<count){
    const rarity=pickOne(rarities);
    const choices=pool.filter(id=>CARDS[id].rarity===rarity&&!picks.some(card=>card.id===id));
    if(choices.length)picks.push(newCard(pickOne(choices)));
  }
  return picks;
}

// ── DURING A FIGHT ───────────────────────────────────
const handLimit=()=>HAND_LIMIT+(skillsTaken.has('quick_hands')?2:0);
function startFightCards(){
  drawPile=shuffle([...classCards,...deck]);
  startCareerTurn();
  hand=[];
  discardPile=[];
  lasting={};
  clearGemBoosts();
  lastClear={};
  cardsPlayedThisTurn=0;
  playsThisTurn={};
  comboBought=comboThisTurn=0;
  bribes=bribeRest=0;
  marketGrown=false;
  ownCleared=0;
  drawCards(HAND_SIZE+(enemy.isBoss?BOSS_CARDS:0)+(skillsTaken.has('quick_hands')?1:0)+(homeHas('hc_hand')?1:0)
    +(relics.some(relic=>relic.id==='sleeve')?1:0));
}
// Used cards come back the moment the deck runs out. If there were none at that
// moment, the game waits for 3 of them, so the next draw has something to choose from.
// A small deck with cards in play can't always spare 3, so one held card is enough
// to keep back. A draw never waits: it takes back whatever was used.
const usedNeeded=()=>Math.max(1,Math.min(FEW_USED,hand.length+discardPile.length-1));
// Two cards that draw each other would go around forever, so a card rests after 3 plays.
const isTired=card=>playsThisTurn[card.id]>=CARD_TIRED;
const canDraw=()=>drawPile.length>0||discardPile.some(card=>!isTired(card));
function refillDeck(needed=usedNeeded()){
  if(discardPile.length<needed||drawPile.length||!canDraw())return;
  drawPile=shuffle(discardPile.filter(card=>!isTired(card)));
  discardPile=discardPile.filter(isTired);
  addLog('🃏 The deck is empty. Your used cards are shuffled into a new one.','sys');
}
function drawCards(count){
  let drawn=0;
  for(;drawn<count&&hand.length<handLimit();drawn++){
    refillDeck(1);
    if(!drawPile.length){drawMissed=true;break;}
    hand.push({...drawPile.pop(),fresh:true});
  }
  if(drawn)refillDeck(1);
  return drawn;
}
// Called once every enemy turn, also when the attack misses, is blocked or has to wait.
function drawForTurn(){
  playsThisTurn={};
  if(drawCards(1))addLog('🃏 You draw a card.','sys');
}
// Everything one move, card or power sets off counts together, and draws one card.
function newColorDraw(){ownCleared=0;}
function drawForColor(gems){
  const before=ownCleared;
  ownCleared+=gems;
  if(before>=COLOR_DRAW||ownCleared<COLOR_DRAW||!drawCards(1))return;
  addLog(`🃏 You cleared ${ownGoal()} and draw a card.`,'sys');
}
const ownGoal=()=>classData.color==='W'?`a group of ${COLOR_DRAW} with a wild gem`:`${COLOR_DRAW} ${COLOR_NAMES[classData.color]} gems`;
// Hardly anyone can clear 4 wild gems at once, so the Wildcard needs one
// group of 4 with a wild gem in it.
function ownGems(tally,groups){
  if(classData?.color!=='W')return tally[classData?.color]||0;
  return groups.some(({cells})=>cells.length>=COLOR_DRAW&&cells.some(([r,c])=>baseGem(board[r][c])==='W'))?COLOR_DRAW:0;
}
function retireCard(id){
  discardPile.push(...lasting[id].cards);
  delete lasting[id];
  refillDeck();
}

// The Arcanist's Triple Cast: full mana at the start of 2 turns in a row, then every
// card plays 3 times for 2 turns.
const CAST_WAIT=2,CAST_TURNS=2;
const castTimes=()=>skillsTaken.has('a_quadcast')?4:3;
const castWait=()=>skillsTaken.has('a_swift')?1:CAST_WAIT;
const castTurns=()=>CAST_TURNS+(skillsTaken.has('a_eternal')?1:0);
function chargeTripleCast(){
  if(tripleTurns>0&&--tripleTurns>0)return;
  manaFullTurns=player.mp>=player.maxMp?manaFullTurns+1:0;
  if(manaFullTurns<castWait())return;
  manaFullTurns=0;
  tripleTurns=castTurns();
  addLog(`⚡ TRIPLE CAST! Every card plays ×${castTimes()} for ${tripleTurns} turns.`,'shape');
  floatTxt('TRIPLE CAST!','#c9a2ff');
  tripleStarts();
}

// Runs after every enemy turn.
function startPlayerTurn(){
  startCareerTurn();
  movesLeft=3;
  cardsPlayedThisTurn=0;
  keystoneUsed=false;
  comboThisTurn=0;
  marketGrown=false;
  if(bribeRest>0)bribeRest--;
  if(purgeRest>0)purgeRest--;
  if(classKey==='arcanist'){
    arcanistTurn();
    chargeTripleCast();
  }
  if(skillsTaken.has('t_mana_surge')&&player.mp>=player.maxMp)drawCards(1);
  if(perk('renewal'))talentHeal(perk('renewal')*RENEWAL);
  warpTime();
  if(lasting.regrowth)talentHeal(lasting.regrowth.value);
  if(lasting.mana_spring)talentMana(lasting.mana_spring.value);
  if(lasting.bone_ward)talentShield(lasting.bone_ward.value);
  if(lasting.warm_hearth)drawCards(1);
  for(const card of [...hand]){
    card.held=(card.held||0)+1;
    CARDS[card.id].inHand?.(card);
  }
  for(const [id,card] of Object.entries(lasting)){
    card.ready=true;   // Bomb Runner waits for this
    if(card.turns&&--card.turns<=0)retireCard(id);
  }
  enemy.onYourTurn?.();
}

// ── THE MERCHANT'S GOLD ──────────────────────────────
// Gold pays for the mana that is missing, and buys combo.
const GOLD_PER_MANA=2;
const COMBO_FEE=40,FEE_GROWS=20;   // each point bought in a fight makes the next one cost more
const COMBO_LIMIT=2;         // points that can be bought in one turn
let comboBought=0,comboThisTurn=0;
let marketGrown=false;       // gold already helped Corner the Market this turn
let bribes=0;                // in this fight
let bribeRest=0;             // turns until Bribe can be played again
// All gold spent in a fight goes through here.
function spendGold(amount){
  if(amount<=0)return;
  player.gold-=amount;
  if(skillsTaken.has('m_healer'))talentHeal(Math.round(amount*TALENT.healer));
  if(skillsTaken.has('m_blades'))talentHit(amount*TALENT.blades);
}
// What a card costs in gold by itself. A card that already holds gems is paid for.
function cardGold(card){
  const {gold=0}=CARDS[card.id];
  return card.market?0:typeof gold==='function'?gold():gold;
}
const bribeStep=()=>skillsTaken.has('m_golddelay2')?BRIBE_CHEAP:BRIBE_GOLD;
const bribePrice=()=>BRIBE_GOLD+bribes*bribeStep();
// The same count as the track above the board. Outside a fight there is no attack.
const attackAfter=turns=>classKey==='merchant'&&enemy?.hp>0?` Now: attack in ${movesUntilAttack()} moves, then in ${movesUntilAttack()+turns*3}.`:'';
// The same with what the card takes for each point of combo, for the corner of the card.
const shownGold=card=>cardGold(card)+(CARDS[card.id].pays?.(card)||0);

// Corner the Market stays in the hand after it is paid and stores more gems every turn.
const marketAt=(card,day)=>Math.round(MARKET.gems[Math.min(day,MARKET.gems.length-1)]*cardValue(card));
const marketGems=card=>marketAt(card,card.market.day);
const marketFull=card=>card.market.day>=MARKET.gems.length-1;
function marketText(v,card){
  if(!card.market){
    const last=MARKET.gems.length-1;
    return `Store ${marketAt(card,0)} gems of a color you pick. Grows each turn up to ${marketAt(card,last)}. Play again to use them. Stones change first.`;
  }
  const {color,day}=card.market;
  return `Turn ${marketGems(card)} random gems ${COLOR_NAMES[color]}. ${marketFull(card)?'Full':`Next turn: ${marketAt(card,day+1)}`}. Stones change first.`;
}
function marketDay(card){
  if(!card.market)return;
  if(!marketFull(card))card.market.day++;
  addLog(`📈 Corner the Market holds ${marketGems(card)} ${COLOR_NAMES[card.market.color]} gems.`,'gold');
}
function sellMarket(card){
  const {color}=card.market,gems=marketGems(card);
  const cells=paintable(color).sort((a,b)=>isStone(b)-isStone(a));   // stones first
  return paintCells(cells.slice(0,gems),color);
}
// Gold moves the stored gems one step on, once a turn.
const openMarket=()=>hand.find(card=>card.market);
const growPrice=card=>MARKET.step*(card.market.day+1);
function growBlocked(card=openMarket()){
  if(!card)return 'Play Corner the Market first';
  if(marketFull(card))return 'It is full';
  if(marketGrown)return 'Once a turn';
  return player.gold<growPrice(card)?'Not enough gold':'';
}
function growMarket(){
  if(classKey!=='merchant'||resolving||transitioning||movesLeft<=0)return;
  const card=openMarket(),reason=growBlocked(card);
  if(reason){addLog(reason+'.');return;}
  spendGold(growPrice(card));
  marketGrown=true;
  card.market.day++;
  playSound('gold');
  addLog(`📈 You pay to grow the market. It holds ${marketGems(card)} ${COLOR_NAMES[card.market.color]} gems.`,'gold');
  checkEnemyDead();
  updateUI();
}

// Buyout uses as much of the combo as the gold left after missing mana can pay for.
const affordable=gold=>Math.max(0,Math.min(Math.floor(combo),Math.floor(gold/BUYOUT_GOLD)));
const buyoutPoints=card=>affordable(player.gold-goldForMana(card));
const goldForMana=card=>classKey==='merchant'?Math.max(0,cardCost(card)-player.mp)*GOLD_PER_MANA:0;
const comboFee=()=>COMBO_FEE+comboBought*FEE_GROWS;
function comboBlocked(){
  if(comboThisTurn>=COMBO_LIMIT)return `Only ${COMBO_LIMIT} each turn`;
  return player.gold<comboFee()?'Not enough gold':'';
}
function buyCombo(){
  if(classKey!=='merchant'||resolving||transitioning||movesLeft<=0)return;
  const reason=comboBlocked();
  if(reason){addLog(reason+'.');return;}
  const fee=comboFee();
  comboBought++;
  comboThisTurn++;
  addCombo(1);
  spendGold(fee);
  playSound('gold');
  addLog(`🪙 You buy 1 combo for ${fee} gold.`,'gold');
  checkEnemyDead();
  updateUI();
}

// The reason a card can't be played right now, or an empty string.
function cardBlocked(card){
  const info=CARDS[card.id];
  if(cardCost(card)>player.maxMp&&classKey!=='merchant')return 'Costs more mana than you can hold. Level up or buy Attunement';
  if(player.mp<cardCost(card)&&classKey!=='merchant')return 'Not enough mana';
  const gold=cardGold(card)+goldForMana(card);
  if(player.gold<gold)return goldForMana(card)?`Needs ${gold} gold or more mana`:'Not enough gold';
  if(info.can&&!info.can(card))return typeof info.why==='function'?info.why():info.why;
  return '';
}

// Talents that react to a card. Free cards don't count, or they could loop.
function applyCastTalents(cost){
  if(skillsTaken.has('a_overload')&&player.mp===player.maxMp){const extra=manaDamage(TALENT.overload);talentHit(extra);addLog(`💜 Overload: ${Math.round(extra*comboBonus())} dmg`,'atk');}
  if(skillsTaken.has('w_rally')&&cardsPlayedThisTurn===0)frenzyReady=true;
  if(skillsTaken.has('brand'))talentHit(TALENT.brand);
  if(skillsTaken.has('aegis'))talentShield(5);
  if(skillsTaken.has('toxin'))poisonStacks=Math.min(6,poisonStacks+1);
  if(skillsTaken.has('conduit'))talentHit(cost*2);
  if(skillsTaken.has('t_halo'))talentHeal(8);
  if(skillsTaken.has('w_rations'))healOver(TALENT.rations);
  if(skillsTaken.has('a_runes'))talentHeal(Math.round(cost*TALENT.runes));
  if(skillsTaken.has('a_grimoire')){
    talentXp(3);
    spellChainBonus=true;
  }
}

// Playing a second copy adds to the first one's strength and starts its time again.
function keepInPlay(card,value){
  const slot=lasting[card.id]??={value:0,turns:0,cards:[],calls:CARDS[card.id].calls};
  if(typeof CARDS[card.id].turns==='function')slot.turns+=cardTurns(card);   // the turns are its strength
  else{
    slot.value+=value;
    slot.turns=Math.max(slot.turns,cardTurns(card));
  }
  if(!slot.cards.includes(card))slot.cards.push(card);
}

// `target` is the place on the board for a card that has to be aimed.
async function playCard(card,target){
  if(baState.mode==='aim'){
    const again=baState.card===card;
    cancelAim();
    if(again)return;   // pressing the same card twice puts it back
  }
  if(resolving||transitioning||movesLeft<=0||baState.mode)return;
  const reason=cardBlocked(card);
  if(reason){addLog(reason+'.');return;}
  const info=CARDS[card.id];
  if(info.aim&&!target){startAim(card);return;}
  if(!target&&info.ask?.choices(card)){startAsk(card);return;}
  const value=cardValue(card);
  const cost=cardCost(card);
  // Triple Cast repeats the whole card for free. A card that is aimed plays once.
  const triple=classKey==='arcanist'&&tripleTurns>0&&!info.aim&&!info.ask?castTimes():1;
  let casts=triple;
  if(triple>1)addLog(`⚡ TRIPLE CAST! (×${triple})`,'shape');
  if(lasting.encore&&info.kind!=='lasting'&&!info.aim&&!info.ask){
    casts++;
    retireCard('encore');
    addLog('🎭 Encore!','shape');
  }
  // Leave the hand first, so a card that draws can't draw itself back.
  const index=hand.indexOf(card);
  if(index<0)return;
  hand.splice(index,1);
  startAction();
  newColorDraw();
  count('cards');
  fightCards++;
  enemy.onCard?.(card);
  const used=newCard(card.id,card.rank),stored=!!card.market;
  playsThisTurn[card.id]=(playsThisTurn[card.id]||0)+1;
  drawMissed=false;
  noteFoil(card.id,'now');

  for(let i=0;i<casts;i++){
    const price=i?0:cost;
    resolving=true;   // settling the board unlocks it again, so lock per cast
    recasting=i>0&&i<triple;
    if(i&&info.can&&!info.can(card))break;
    if(price)applyCastTalents(price);
    if(!i){
      const gold=goldForMana(card)+cardGold(card);
      player.mp=Math.max(0,player.mp-price);
      player.hp-=info.hp||0;
      spendGold(gold);
    }
    cardsPlayedThisTurn++;
    addLog(`${info.icon} ${info.name}: ${info.text(value,card)}`,info.kind==='attack'?'atk':info.kind==='heal'?'heal':'shape');
    playSound(info.kind==='board'||info.kind==='trick'?'spell':info.kind);
    cardEffect(info.kind,{card:info});
    if(lasting.hide_drum)talentShield(lasting.hide_drum.value);
    if(info.kind==='lasting')keepInPlay(used,value);
    await info.play?.(value,card,target);
    if(info.kind==='attack'&&homeHas('st_fire'))dealEnemyDmg(starfire());
    if(transitioning||enemy.hp<=0)break;
  }
  recasting=false;
  noteFoil(card.id,'after');
  if(isFoil(card.id)&&!transitioning)addCombo(FOIL_COMBO);
  if(drawMissed)addLog('🃏 No cards left to draw.','sys');
  // Only now, so that a card that draws can't shuffle itself in and draw itself.
  if(card.market&&!stored)hand.splice(index,0,card);   // it stays until the gems are used
  else if(info.kind!=='lasting')discardPile.push(used);
  if(!transitioning)resolving=false;
  refillDeck();
  checkEnemyDead();
  updateUI();
  foeShow('talk','move');
  foeShow('talk','card');
}
