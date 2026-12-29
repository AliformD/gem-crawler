'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS
// ═══════════════════════════════════════════════════════
// Every card costs mana and never a move.
//   Your deck holds four hero cards, which are never sold, plus any you find.
//   You draw one card every enemy turn, whatever the enemy does, and one for each
//   move, card or power that clears 4 or more gems of your hero's color. A played
//   card goes to the used pile. The moment the deck runs out, the used pile is
//   shuffled and becomes the deck again. Cards in your hand stay there.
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
const FEW_USED=3;            // used cards to wait for when there was nothing to shuffle
const MAX_RANK=4;
const CARD_BOOST=.15;        // how much stronger one combo point makes a card
const HERO_BOOST=[.15,.2,.25,.3];   // the same for the hero's own four cards, by rank
const HERO_INK=[1,4,10];     // Arcane Ink for the next rank of a hero's own card
const MADE_INK=[1,2,4];      // the same for a card that was made in the village and brought along
const TRANCE_CARDS=[1,2,2,3];     // cards Battle Trance draws, by rank
const STREAK_COMBO=[1,1.5,2,3];   // combo Golden Streak adds for each yellow gem
const SMITE_HEAL=[4,9,17,30];
const BLOOD_COST=5;         // health for Blood Price
const bloodReturn=v=>Math.round(15+v*2/3);   // the most health it can give back
const TRANCE_GEMS=4;        // red gems to clear before Battle Trance
const CARD_PRICE=[0,20,32,48,64];   // by rarity
const CARD_SALE=[0,7,11,16,30];

// Attacks, healing and shields all grow with the combo you are holding.
const comboShare=card=>card&&CARDS[card.id].hero?HERO_BOOST[card.rank-1]:CARD_BOOST;
function cardBoost(card){
  return (1+comboShare(card)*(Math.min(combo,LONG_COMBO)+Math.max(0,combo-LONG_COMBO)/10))*cardPower();
}
const boosted=(amount,card)=>Math.round(amount*cardBoost(card));
const cardDamage=(amount,card)=>Math.round(amount*cardBoost(card)*(6+metaAtk)/6);   // Strength helps cards too
const deal=(amount,card)=>dealEnemyDmg(cardDamage(amount,card));
const heal=(amount,card)=>talentHeal(boosted(amount,card));
const guard=(amount,card)=>talentShield(boosted(amount,card));
const byRank=(card,list)=>list[card.rank-1];   // a second number that grows with the rank
const cardsText=count=>count>1?`${count} cards`:'a card';
const waitText=turns=>`The enemy waits ${turns} more turn${turns>1?'s':''}. Once every ${delayRest()} attacks.`;

function looseGems(filter=()=>true){
  const places=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{
    if(typeof gem==='string'&&!['S','K','D'].includes(gem)&&filter(gem))places.push([r,c]);
  }));
  return shuffle(places);
}
// Repaint some gems. Any line this makes clears right away.
async function paintGems(color,count){
  const cells=looseGems(gem=>baseGem(gem)!==color&&baseGem(gem)!=='W').slice(0,count);
  for(const [r,c] of cells)board[r][c]=repaint(board[r][c],color);
  cardEffect('paint',{cells,color});
  await settleAfterPower();
}
async function breakStones(count,into=null){
  const cells=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{if(gem==='S')cells.push([r,c]);}));
  const chosen=shuffle(cells).slice(0,count);
  for(const [r,c] of chosen)board[r][c]=into;
  cardEffect('smash',{cells:chosen});
  stonesBroken(chosen);
  if(enemy.hp<=0)return;   // the card's own check ends the fight
  await settleAfterPower();
}

const CARDS={
  // The jumps between ranks are large on purpose: these ranks last forever and cost a lot of ink.
  // ── Warlord ──
  heavy_strike:{hero:'warlord',icon:'🗡️',name:'Heavy Strike',cost:8,v:[13,40,90,170],kind:'attack',
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage.`,play:(v,card)=>deal(v,card)},
  war_cry:{hero:'warlord',icon:'📯',name:'War Cry',cost:6,v:[4,6,9,13],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  blood_price:{hero:'warlord',icon:'🩸',name:'Blood Price',cost:2,v:[18,38,75,135],kind:'lasting',turns:0,
    text:(v,card)=>`Lose ${BLOOD_COST} health, deal ${cardDamage(v,card)}. Next red match heals half its damage, max ${bloodReturn(v)}.`,
    waiting:v=>['next red match',`Heals half its damage, up to ${bloodReturn(v)}.`],
    can:()=>player.hp>BLOOD_COST,why:'Not enough health',play:(v,card)=>{player.hp-=BLOOD_COST;deal(v,card);}},
  battle_trance:{hero:'warlord',was:'battle_guard',icon:'🔴',name:'Battle Trance',cost:5,v:[30,36,43,50],kind:'lasting',turns:1,calls:'R',
    text:(v,card)=>`After ${TRANCE_GEMS} red gems: draw ${cardsText(byRank(card,TRANCE_CARDS))}. ${v}% more new gems are red this turn.`,
    waiting:v=>['this turn',`${v}% of new gems are red, on top of the usual ones.`],glows:true,
    can:()=>(lastClear.R||0)>=TRANCE_GEMS,why:`Clear ${TRANCE_GEMS} red gems first`,play:(v,card)=>{drawCards(byRank(card,TRANCE_CARDS));}},
  // ── Sentinel ──
  shield_bash:{hero:'sentinel',icon:'🔰',name:'Shield Bash',cost:5,v:[10,40,100,190],kind:'attack',
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage plus your shield.`,play:(v,card)=>dealEnemyDmg(bashDamage(v,card))},
  raise_shield:{hero:'sentinel',icon:'🛡️',name:'Raise Shield',cost:5,v:[13,26,48,80],kind:'guard',
    text:(v,card)=>`Gain ${boosted(v,card)} shield.`,play:(v,card)=>guard(v,card)},
  living_stone:{hero:'sentinel',icon:'🌱',name:'Living Stone',cost:5,v:[3,5,8,12],kind:'board',
    text:v=>`Turn up to ${v} stones into green gems.`,play:v=>breakStones(v,'G')},
  second_wind:{hero:'sentinel',icon:'💚',name:'Second Wind',cost:7,v:[13,28,50,85],kind:'heal',
    text:(v,card)=>`Heal ${boosted(v,card)} health.`,play:(v,card)=>heal(v,card)},
  // ── Arcanist ──
  arcane_bolt:{hero:'arcanist',icon:'☄️',name:'Arcane Bolt',cost:11,v:[13,38,85,160],kind:'attack',
    text:(v,card)=>`Deal ${cardDamage(v+boltBonus(),card)} damage.`,play:(v,card)=>deal(v+boltBonus(),card)},
  mana_weave:{hero:'arcanist',icon:'🕸️',name:'Mana Weave',cost:6,v:[4,6,9,13],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  frost_ward:{hero:'arcanist',icon:'❄️',name:'Frost Ward',cost:11,v:[13,26,42,60],kind:'guard',
    text:(v,card)=>`Gain ${boosted(v,card)} shield.${wardChill(card)?` The enemy hits 40% weaker for ${wardChill(card)} turns.`:''}`,
    play:(v,card)=>{guard(v,card);if(wardChill(card))weakenEnemy(wardChill(card));}},
  time_slip:{hero:'arcanist',icon:'⏳',name:'Time Slip',cost:[24,16,16,8],v:[1,1,2,2],kind:'trick',
    text:waitText,can:()=>!enemy.delayed,why:'Already delayed',play:v=>delayEnemy(v)},
  // ── Merchant ──
  golden_streak:{hero:'merchant',was:'coin_toss',icon:'💰',name:'Golden Streak',cost:7,v:[4,6,10,15],kind:'trick',
    text:(v,card)=>`After clearing yellow gems: add ${byRank(card,STREAK_COMBO)} combo for each, up to ${v}. Now: ${streak(v,card)}.`,glows:true,
    can:()=>justCleared('Y'),why:'Clear yellow gems first',play:(v,card)=>addCombo(streak(v,card))},
  bribe:{hero:'merchant',icon:'🤝',name:'Bribe',cost:[14,8,8,3],v:[1,1,2,2],kind:'trick',gold:8,
    text:v=>`Pay 8 gold. ${waitText(v)}`,can:()=>!enemy.delayed,why:'Already delayed',play:v=>delayEnemy(v)},
  appraise:{hero:'merchant',icon:'🔍',name:'Appraise',cost:6,v:[4,6,9,13],kind:'board',
    text:v=>`Turn ${v} random gems yellow.`,play:v=>paintGems('Y',v)},
  side_deal:{hero:'merchant',icon:'🧴',name:'Side Deal',cost:8,v:[10,22,40,66],kind:'heal',gold:6,
    text:(v,card)=>`Pay 6 gold. Heal ${boosted(v,card)} health.`,play:(v,card)=>heal(v,card)},
  // ── Wildcard ──
  wild_touch:{hero:'wildcard',icon:'🌀',name:'Wild Touch',cost:8,v:[2,3,5,8],kind:'board',
    text:v=>`Turn ${v} random gems wild.`,play:v=>paintGems('W',v)},
  shuffle_up:{hero:'wildcard',icon:'🔄',name:'Shuffle Up',cost:[5,4,3,1],v:[0,1,2,4],kind:'board',
    text:v=>`Mix every loose gem on the board.${v?` Then turn ${v} of them wild.`:''}`,
    play:async v=>{await mixBoard();if(v&&enemy.hp>0)await paintGems('W',v);}},
  lucky_shot:{hero:'wildcard',icon:'🎯',name:'Lucky Shot',cost:7,v:[24,65,145,270],kind:'attack',
    text:(v,card)=>`Deal ${cardDamage(luckyLow(v),card)} to ${cardDamage(v,card)} damage.`,
    play:(v,card)=>deal(luckyLow(v)+Math.floor(chance()*(v-luckyLow(v)+1)),card)},
  double_down:{hero:'wildcard',icon:'🎲',name:'Double Down',cost:9,v:[1,2,4,7],kind:'trick',
    text:v=>`Add ${v} to your combo.`,play:v=>addCombo(v)},
  // ── Templar ──
  smite:{hero:'templar',icon:'⚡',name:'Smite',cost:8,v:[14,38,85,160],kind:'attack',
    text:(v,card)=>`Deal ${cardDamage(v,card)} damage. Heal ${boosted(byRank(card,SMITE_HEAL),card)} health.`,
    play:(v,card)=>{deal(v,card);heal(byRank(card,SMITE_HEAL),card);}},
  holy_water:{hero:'templar',icon:'🏺',name:'Holy Water',cost:6,v:[10,24,45,78],kind:'heal',
    text:(v,card)=>`Heal ${boosted(v,card)} health and cure poison.`,play:(v,card)=>{heal(v,card);playerPoison=0;}},
  blessing:{hero:'templar',icon:'🙏',name:'Blessing',cost:6,v:[4,6,9,13],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  radiance:{hero:'templar',icon:'☀️',name:'Radiance',cost:[13,11,9,7],v:[2,3,4,6],kind:'lasting',turns:v=>v,
    text:()=>'The enemy hits 40% weaker.',play:v=>weakenEnemy(v)},

  // ── Instant cards anyone can find ──
  fireball:{rarity:1,icon:'🔥',name:'Fireball',cost:10,v:[15,20,25,31],kind:'attack',
    text:v=>`Deal ${cardDamage(v+boltBonus())} damage.`,play:v=>deal(v+boltBonus())},
  daggers:{rarity:1,icon:'🔪',name:'Twin Daggers',cost:6,v:[5,6,8,10],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage twice.`,play:v=>{deal(v);deal(v);}},
  mend:{rarity:1,icon:'✨',name:'Mend',cost:8,v:[14,18,23,28],kind:'heal',
    text:v=>`Heal ${boosted(v)} health.`,play:v=>heal(v)},
  iron_wall:{rarity:1,icon:'🧱',name:'Iron Wall',cost:8,v:[13,17,21,26],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield.`,play:v=>guard(v)},
  focus:{rarity:1,icon:'🧘',name:'Focus',cost:0,v:[6,8,10,12],kind:'trick',
    text:v=>`Gain ${v} mana.`,play:v=>talentMana(v)},
  red_dye:{rarity:1,icon:'🖌️',name:'Red Dye',cost:7,v:[4,5,6,7],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  green_dye:{rarity:1,icon:'🌿',name:'Green Dye',cost:6,v:[4,5,6,7],kind:'board',
    text:v=>`Turn ${v} random gems green.`,play:v=>paintGems('G',v)},
  blue_dye:{rarity:1,icon:'🫐',name:'Blue Dye',cost:5,v:[4,5,6,7],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  royal_dye:{rarity:1,icon:'🍇',name:'Royal Dye',cost:6,v:[4,5,6,7],kind:'board',
    text:v=>`Turn ${v} random gems purple.`,play:v=>paintGems('P',v)},
  pickaxe:{rarity:1,icon:'⛏️',name:'Pickaxe',cost:4,v:[2,3,4,5],kind:'board',
    text:v=>`Break up to ${v} stones.`,play:v=>breakStones(v)},
  purify:{rarity:1,icon:'💧',name:'Purify',cost:0,v:[1,1,2,2],kind:'heal',
    text:v=>`Cure poison and mana drain. Draw ${v} card${v>1?'s':''}.`,play:v=>{playerPoison=0;manaDrainTurns=0;drawCards(v);}},
  anchor:{rarity:1,icon:'⚓',name:'Anchor',cost:6,v:[1,2,3,4],kind:'lasting',turns:0,
    text:v=>`${v===1?'The next move':`The next ${v} moves`} that would end your combo can't.`},
  coin_toss:{rarity:1,icon:'🪙',name:'Coin Toss',cost:6,v:[13,17,21,26],kind:'attack',gold:4,
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  battle_guard:{rarity:2,icon:'🛡️',name:'Battle Guard',cost:10,v:[20,26,32,40],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield.`,play:v=>guard(v)},
  quick_draw:{rarity:2,icon:'🃏',name:'Quick Draw',cost:3,v:[2,2,3,3],kind:'trick',
    text:v=>`Draw ${v} cards.`,play:v=>drawCards(v)},
  small_bomb:{rarity:2,icon:'🧨',name:'Small Bomb',cost:9,v:[11,15,19,24],kind:'attack',
    text:v=>`Blast a random 3×3 area. Deal ${cardDamage(v)} damage.`,play:async v=>{
      const r=1+Math.floor(chance()*(ROWS-2)),c=1+Math.floor(chance()*(COLS-2));
      const cells=[];
      for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(typeof board[y][x]==='string')cells.push([y,x]);
      const stones=cells.filter(isStone);
      for(const [y,x] of cells)board[y][x]=null;
      cardEffect('smash',{cells});
      stonesBroken(stones);
      deal(v);
      if(enemy.hp>0)await settleAfterPower();
    }},
  bomb_kit:{rarity:2,icon:'💣',name:'Bomb Kit',cost:7,v:[2,3,4,5],kind:'board',
    text:v=>`Turn ${v} random gems into bombs.`,play:v=>paintGems('K',v)},
  first_snow:{rarity:2,icon:'🌨️',name:'First Snow',cost:8,v:[4,5,6,8],kind:'board',
    text:v=>`Turn ${v} random gems white. 4 in a group clear the row.`,play:v=>paintGems('N',v)},
  wild_seed:{rarity:2,icon:'🌱',name:'Wild Seed',cost:7,v:[1,2,2,3],kind:'board',
    text:v=>`Turn ${v} random gem${v>1?'s':''} wild.`,play:v=>paintGems('W',v)},
  finisher:{needs:{combo:1},rarity:2,icon:'🎆',name:'Finisher',cost:9,v:[7,9,11,14],kind:'attack',
    text:v=>`Deal ${v} damage per combo point. Your combo ends. Now: ${finisherDamage(v)}.`,
    can:()=>combo>=1,why:'Needs a combo of 1 or more',
    play:v=>{dealEnemyDmg(finisherDamage(v));combo=0;updateComboBadge();}},
  lightning:{rarity:3,icon:'🌩️',name:'Lightning',cost:16,v:[27,35,43,53],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  haste:{rarity:3,icon:'👢',name:'Haste',cost:[14,11,14,11],v:[1,1,2,2],kind:'trick',
    text:v=>`Get ${v} extra move${v>1?'s':''} this turn.`,play:v=>{movesLeft+=v;}},

  // ── Rare cards that only one kind of strong enemy drops ──
  ambush:{from:'goblin',rarity:4,icon:'🗡️',name:'Ambush',cost:9,v:[16,21,26,32],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage. Double if it is your first card this turn.`,play:v=>deal(cardsPlayedThisTurn===1?v*2:v)},
  echo_screech:{from:'bat',rarity:4,icon:'🦇',name:'Echo Screech',cost:8,v:[1.5,2,2.5,3],kind:'trick',
    text:v=>`Add ${v} to your combo. Draw a card.`,play:v=>{addCombo(v);drawCards(1);}},
  guardian_wall:{from:'guardian',rarity:4,icon:'🪨',name:'Guardian Wall',cost:12,v:[27,35,43,53],kind:'guard',
    text:v=>`Gain ${boosted(v)} shield.`,play:v=>guard(v)},
  bone_ward:{from:'mage',rarity:4,icon:'💀',name:'Bone Ward',cost:10,v:[8,10,12,15],kind:'lasting',turns:4,
    text:v=>`Gain ${v} shield each turn.`},
  lizard_brew:{from:'lizard',rarity:4,icon:'🦎',name:'Lizard Brew',cost:12,v:[2,3,4,5],kind:'trick',
    text:v=>`The enemy takes ${v*2} poison damage each turn for the rest of the fight.`,play:v=>{poisonStacks+=v;}},
  deep_gulp:{from:'fish',rarity:4,icon:'🐟',name:'Deep Gulp',cost:0,v:[15,19,24,30],kind:'trick',
    text:v=>`Gain ${v} mana.`,play:v=>talentMana(v)},
  rampage:{from:'orc',rarity:4,icon:'👺',name:'Rampage',cost:10,v:[18,23,28,35],kind:'attack',
    text:v=>`Deal ${cardDamage(v*rageBonus())} damage. The less health you have, the more it deals, up to double.`,play:v=>deal(v*rageBonus())},
  witch_brew:{from:'witch',rarity:4,icon:'🧙',name:'Witch Brew',cost:9,v:[2,3,4,5],kind:'board',
    text:v=>`Turn up to ${v} stones into wild gems.`,play:v=>breakStones(v,'W')},
  colossus_fist:{from:'colossus',rarity:4,icon:'🗿',name:'Colossus Fist',cost:18,v:[38,48,60,74],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  crimson_feast:{from:'vampire',rarity:4,icon:'🧛',name:'Crimson Feast',cost:13,v:[18,23,28,35],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage. Heal half of it.`,play:v=>{deal(v);talentHeal(Math.round(cardDamage(v)/2));}},
  petrify:{from:'petrifier',rarity:4,icon:'⛰️',name:'Petrify',cost:14,v:[12,16,20,26],kind:'trick',
    text:v=>`The enemy waits 1 more turn. Deal ${cardDamage(v)} damage.`,can:()=>!enemy.delayed,why:'Already delayed',play:v=>{delayEnemy();deal(v);}},

  // ── Cards that are only made in the Card Workshop ──
  // More of them are in made-cards.js. `plan` is the building that brings the blueprint, and its level.
  masterwork:{craft:true,plan:['smithy',1],rarity:3,icon:'🗡️',name:'Masterwork Blade',cost:11,v:[8,10,12,15],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage for this card and each other card in your hand.`,play:v=>deal(v*(hand.length+1))},
  gem_heart:{craft:true,plan:['prospector',1],rarity:3,icon:'💖',name:'Gem Heart',cost:9,v:[4,5,6,8],kind:'lasting',turns:4,
    text:v=>`Every clear of 4 or more heals ${v} health and gives ${v} mana.`},
  war_council:{craft:true,plan:['scriptorium',1],rarity:3,icon:'🏛️',name:'War Council',cost:3,v:[6,8,10,13],kind:'trick',
    text:v=>`Draw 2 cards. Gain ${v} mana.`,play:v=>{drawCards(2);talentMana(v);}},

  // ── Lasting cards anyone can find ──
  venom:{rarity:2,icon:'☠️',name:'Venom',cost:10,v:[2,3,4,5],kind:'lasting',turns:3,
    text:v=>`The enemy takes ${v*4} poison damage each turn.`},
  hex:{rarity:2,icon:'🧿',name:'Hex',cost:[12,11,12,11],v:[2,2,3,3],kind:'lasting',turns:v=>v,
    text:()=>'The enemy hits 40% weaker.',play:v=>weakenEnemy(v)},
  regrowth:{rarity:2,icon:'🍃',name:'Regrowth',cost:9,v:[6,8,10,12],kind:'lasting',turns:4,
    text:v=>`Heal ${v} health each turn.`},
  thorn_coat:{rarity:2,icon:'🌵',name:'Thorn Coat',cost:7,v:[7,9,12,14],kind:'lasting',turns:4,
    text:v=>`Deal ${v} damage back whenever you are hit.`},
  mana_spring:{rarity:2,icon:'⛲',name:'Mana Spring',cost:6,v:[4,5,6,8],kind:'lasting',turns:4,
    text:v=>`Gain ${v} mana each turn.`},
  stone_skin:{rarity:2,icon:'🪨',name:'Stone Skin',cost:8,v:[25,30,35,45],kind:'lasting',turns:3,
    text:v=>`Take ${v}% less damage from attacks.`},
  ember_aura:{rarity:2,icon:'🎇',name:'Ember Aura',cost:8,v:[6,8,10,13],kind:'lasting',turns:3,
    text:v=>`Every clear of 4 or more deals ${v} extra damage.`},
  rain_dance:{rarity:2,icon:'🌧️',name:'Rain Dance',cost:8,v:[7,9,12,15],kind:'lasting',turns:3,
    text:v=>`Every time gems fall into a match, deal ${v} damage.`},
  golden_hour:{rarity:1,icon:'🌅',name:'Golden Hour',cost:5,v:[1,2,2,3],kind:'lasting',turns:3,
    text:v=>`Yellow gems give ${v} more gold each.`},
  candle:{rarity:1,icon:'🕯️',name:'Study Candle',cost:5,v:[1,1.5,2,3],kind:'lasting',turns:3,
    text:v=>`Purple gems give ${v} more XP each.`},
  domino:{rarity:3,icon:'🀄',name:'Domino',cost:[12,11,10,8],v:[1,1,1,1],kind:'lasting',turns:2,
    text:()=>'Groups of 3 that fall into place add 1 to your combo, not 0.25.'},
  war_banner:{rarity:3,icon:'🚩',name:'War Banner',cost:12,v:[2,3,4,5],kind:'lasting',turns:3,
    text:v=>`Red gems deal ${v} more damage each.`},
  last_stand:{rarity:3,icon:'🪽',name:'Last Stand',cost:[16,14,12,10],v:[1,1,1,1],kind:'lasting',turns:3,
    text:()=>'If a hit would beat you, stay alive with 1 health. Works once.'}
};
for(const [id,card] of Object.entries(CARDS))card.id=id;
const bashDamage=(v,card)=>cardDamage(v,card)+pShield;
const luckyLow=v=>Math.max(5,Math.round(v/3));   // the least Lucky Shot can deal
const wardChill=card=>byRank(card,[0,0,2,3]);     // turns the enemy hits weaker after Frost Ward
const rageBonus=()=>1+Math.max(0,1-player.hp/player.maxHp);
const finisherDamage=v=>Math.round(v*combo*(6+metaAtk)/6);
// The cards made in the village, kept for good. A save from before the Card Workshop
// had cards in its storage and could already find every achievement card it had earned.
function madeCards(){
  if(!profile.made){
    const old=profile.store?.cards??[];
    profile.made={...freshMade(),open:Object.keys(CARDS).filter(id=>careerDone().includes(CARDS[id].earn))};
    if(profile.store)profile.store.cards=[];
    old.forEach(card=>storeCard(card));
  }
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
  return !card.hero&&!card.from&&!card.craft&&(!card.only||card.only===classKey)&&isCardOpen(card);
});

let deck=[],classCards=[];              // owned for the whole run
let drawPile=[],hand=[],discardPile=[]; // this fight only
let cardsPlayedThisTurn=0;
let ownCleared=0;      // gems of the hero's color cleared by this move, card or power

const newCard=(id,rank=1)=>({id,rank});
const cardValue=card=>CARDS[card.id].v[card.rank-1];
const cardText=card=>CARDS[card.id].text(cardValue(card),card);
function cardTurns(card){
  const {turns}=CARDS[card.id];
  return typeof turns==='function'?turns(cardValue(card)):turns;
}
function cardCost(card){
  const {cost:costs,cheaper}=CARDS[card.id];
  if(isFreeCard())return 0;
  let cost=Array.isArray(costs)?costs[card.rank-1]:costs;
  if(cheaper)cost=Math.max(1,cost-cheaper(card));
  return cost&&skillsTaken.has('a_discount')?Math.max(1,cost-2):cost;
}
const boltBonus=()=>skillsTaken.has('a_bolt')?10:0;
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
const streak=(v,card)=>Math.min(v,(lastClear.Y||0)*byRank(card,STREAK_COMBO));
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
  const {after,holds,grow,glows,can}=CARDS[card.id];
  if(glows)return can();
  if(after)return justCleared(after);
  if(holds)return heldTurns(card)>=HOLD_TURNS;
  return !!grow&&isGrown(card.id);
}

const canMoveBomb=()=>!!lasting.bomb_walk?.ready;
function useBombMove(){
  if(--lasting.bomb_walk.value<=0)retireCard('bomb_walk');
}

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

function setupDeck(){
  // A card that took another one's place (`was`) keeps the ink spent on the old one.
  const rankOf=id=>daily?1:gcMeta.ranks?.[id]??gcMeta.ranks?.[CARDS[id].was];
  classCards=Object.keys(CARDS).filter(id=>CARDS[id].hero===classKey)
    .map(id=>({...newCard(id,rankOf(id)),ink:daily?0:gcMeta.ink?.[id]||0}));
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
  cardsBought=0;
  ownCleared=0;
  drawCards(HAND_SIZE+(enemy.isBoss?BOSS_CARDS:0)+(skillsTaken.has('quick_hands')?1:0)+(homeHas('hc_hand')?1:0)
    +(relics.some(relic=>relic.id==='sleeve')?1:0));
}
// Used cards come back the moment the deck runs out. If there were none at that
// moment, the game waits for 3 of them, or a card or two would go around forever.
// A small deck with cards in play can't always spare 3, so one held card is enough
// to keep back.
const usedNeeded=()=>Math.max(1,Math.min(FEW_USED,hand.length+discardPile.length-1));
function refillDeck(needed=usedNeeded()){
  if(drawPile.length||discardPile.length<needed)return;
  drawPile=shuffle(discardPile);
  discardPile=[];
  addLog('🃏 The deck is empty. Your used cards are shuffled into a new one.','sys');
}
function drawCards(count){
  let drawn=0;
  refillDeck();
  for(;drawn<count&&hand.length<handLimit();drawn++){
    if(!drawPile.length)break;
    hand.push({...drawPile.pop(),fresh:true});
    if(!drawPile.length)refillDeck(1);
  }
  return drawn;
}
// Called once every enemy turn, also when the attack misses, is blocked or has to wait.
function drawForTurn(){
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

// Runs after every enemy turn.
function startPlayerTurn(){
  startCareerTurn();
  movesLeft=3;
  cardsPlayedThisTurn=0;
  if(classKey==='arcanist'){
    if(player.mp>=player.maxMp)manaFullTurns++;
    else{manaFullTurns=0;tripleReady=false;}
    if(manaFullTurns>=3)tripleReady=true;
  }
  if(perk('renewal'))talentHeal(perk('renewal')*RENEWAL);
  warpTime();
  if(lasting.regrowth)talentHeal(lasting.regrowth.value);
  if(lasting.mana_spring)talentMana(lasting.mana_spring.value);
  if(lasting.bone_ward)talentShield(lasting.bone_ward.value);
  if(lasting.warm_hearth)drawCards(1);
  for(const card of hand)card.held=(card.held||0)+1;
  for(const [id,card] of Object.entries(lasting)){
    card.ready=true;   // Bomb Runner waits for this
    if(card.turns&&--card.turns<=0)retireCard(id);
  }
  enemy.onYourTurn?.();
}

// ── THE MERCHANT'S GOLD ──────────────────────────────
// Gold pays for the mana that is missing, and buys cards out of the deck.
const GOLD_PER_MANA=3;
const CARD_FEE=10,FEE_GROWS=6;   // each card bought in a fight makes the next one cost more
let cardsBought=0;
const goldForMana=card=>classKey==='merchant'?Math.max(0,cardCost(card)-player.mp)*GOLD_PER_MANA:0;
const cardFee=()=>CARD_FEE+cardsBought*FEE_GROWS;
function buyBlocked(){
  if(hand.length>=handLimit())return 'Your hand is full';
  if(!drawPile.length)return 'Your deck is empty';
  return player.gold<cardFee()?'Not enough gold':'';
}
function buyCard(){
  if(classKey!=='merchant'||resolving||transitioning||movesLeft<=0)return;
  const reason=buyBlocked();
  if(reason){addLog(reason+'.');return;}
  player.gold-=cardFee();
  cardsBought++;
  drawCards(1);
  playSound('gold');
  addLog('🪙 You buy a card from your deck.','gold');
  updateUI();
}

// The reason a card can't be played right now, or an empty string.
function cardBlocked(card){
  const info=CARDS[card.id];
  if(player.mp<cardCost(card)&&classKey!=='merchant')return 'Not enough mana';
  const gold=(info.gold||0)+goldForMana(card);
  if(player.gold<gold)return goldForMana(card)?`Needs ${gold} gold or more mana`:'Not enough gold';
  if(info.can&&!info.can())return info.why;
  return '';
}

// Talents that react to a card. Free cards don't count, or they could loop.
function applyCastTalents(cost){
  if(skillsTaken.has('a_overload')&&player.mp===player.maxMp){dealEnemyDmg(8);addLog('💜 Overload: 8 dmg','atk');}
  if(skillsTaken.has('w_rally')&&cardsPlayedThisTurn===0)frenzyReady=true;
  if(skillsTaken.has('brand')&&combo>=2)dealEnemyDmg(10);
  if(skillsTaken.has('aegis'))talentShield(5);
  if(skillsTaken.has('toxin'))poisonStacks=Math.min(6,poisonStacks+1);
  if(skillsTaken.has('conduit'))dealEnemyDmg(cost*2);
  if(skillsTaken.has('t_halo'))talentHeal(8);
  if(skillsTaken.has('t_judgment')&&enemy.weakenTurns>0)dealEnemyDmg(8);
  if(skillsTaken.has('a_grimoire')){
    player.xp+=3;
    recordClassXP(3);
    checkLevelUp();
  }
  if(skillsTaken.has('a_chain'))spellChainBonus=true;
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
  const value=cardValue(card);
  const cost=cardCost(card);
  let casts=1;
  if(classKey==='arcanist'&&tripleReady&&cost&&!info.aim){
    casts=skillsTaken.has('a_quadcast')?4:3;
    tripleReady=false;
    manaFullTurns=0;
    addLog(`⚡ TRIPLE CAST! (×${casts})`,'shape');
  }
  // An encore repeats the whole card for free.
  const paid=casts;
  if(lasting.encore&&info.kind!=='lasting'&&!info.aim){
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
  const used=newCard(card.id,card.rank);

  for(let i=0;i<casts;i++){
    const price=i<paid?cost:0;
    resolving=true;   // settling the board unlocks it again, so lock per cast
    if(i&&i<paid&&(player.mp<cost||player.gold<(info.gold||0)))continue;
    if(i&&info.can&&!info.can())break;
    if(price)applyCastTalents(price);
    if(price)player.gold-=goldForMana(card);
    player.mp=Math.max(0,player.mp-price);
    if(i<paid)player.gold-=info.gold||0;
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
  // Only now, so that a card that draws can't shuffle itself in and draw itself.
  if(info.kind!=='lasting')discardPile.push(used);
  if(!transitioning)resolving=false;
  refillDeck();
  checkEnemyDead();
  updateUI();
}
