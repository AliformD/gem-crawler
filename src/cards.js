'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS
// ═══════════════════════════════════════════════════════
// Every card costs mana and never a move.
//   Class cards: four per hero. Always in hand, once each per turn, never sold.
//   Deck cards:  drawn from the deck, then discarded. The discard pile is
//                shuffled back in when the deck runs out.
//   Lasting cards stay in play until the fight ends.
// `v` holds the card's number before and after its upgrade. `cost` may also be
// a pair. `text` and `play` both receive the number for the card's level.
const HAND_SIZE=3;
const HAND_LIMIT=5;
const CARD_PRICE=[0,20,32,48];   // by rarity
const CARD_SALE=[0,7,11,16];

const cardDamage=amount=>Math.round(amount*(6+metaAtk)/6);   // Strength helps cards too
const deal=amount=>dealEnemyDmg(cardDamage(amount));

function looseGems(filter=()=>true){
  const places=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{
    if(typeof gem==='string'&&!['S','K','D'].includes(gem)&&filter(gem))places.push([r,c]);
  }));
  return shuffle(places);
}
// Repaint some gems. Any line this makes clears right away.
async function paintGems(color,count){
  const cells=looseGems(gem=>gem!==color&&gem!=='W').slice(0,count);
  for(const [r,c] of cells)board[r][c]=color;
  cardEffect('paint',{cells,color});
  await settleAfterPower();
}
async function breakStones(count,into=null){
  const cells=[];
  board.forEach((row,r)=>row.forEach((gem,c)=>{if(gem==='S')cells.push([r,c]);}));
  const chosen=shuffle(cells).slice(0,count);
  for(const [r,c] of chosen)board[r][c]=into;
  cardEffect('smash',{cells:chosen});
  await settleAfterPower();
}

const CARDS={
  // ── Warlord ──
  heavy_strike:{hero:'warlord',icon:'🗡️',name:'Heavy Strike',cost:8,v:[17,26],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  war_cry:{hero:'warlord',icon:'📯',name:'War Cry',cost:6,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  blood_price:{hero:'warlord',icon:'🩸',name:'Blood Price',cost:2,v:[14,22],kind:'attack',
    text:v=>`Lose 9 health. Deal ${cardDamage(v)} damage.`,can:()=>player.hp>9,why:'Not enough health',
    play:v=>{player.hp-=9;deal(v);}},
  battle_guard:{hero:'warlord',icon:'🛡️',name:'Battle Guard',cost:6,v:[12,18],kind:'guard',
    text:v=>`Gain ${v} shield.`,play:v=>talentShield(v)},
  // ── Sentinel ──
  shield_bash:{hero:'sentinel',icon:'🔰',name:'Shield Bash',cost:5,v:[42,60],kind:'attack',
    text:v=>`Deal 12 damage plus your shield, up to ${cardDamage(v)}.`,play:v=>dealEnemyDmg(Math.min(cardDamage(v),14+pShield))},
  raise_shield:{hero:'sentinel',icon:'🛡️',name:'Raise Shield',cost:5,v:[15,23],kind:'guard',
    text:v=>`Gain ${v} shield.`,play:v=>talentShield(v)},
  living_stone:{hero:'sentinel',icon:'🌱',name:'Living Stone',cost:5,v:[4,6],kind:'board',
    text:v=>`Turn up to ${v} stones into green gems.`,play:v=>breakStones(v,'G')},
  second_wind:{hero:'sentinel',icon:'💚',name:'Second Wind',cost:7,v:[15,23],kind:'heal',
    text:v=>`Heal ${v} health.`,play:v=>talentHeal(v)},
  // ── Arcanist ──
  arcane_bolt:{hero:'arcanist',icon:'☄️',name:'Arcane Bolt',cost:11,v:[16,24],kind:'attack',
    text:v=>`Deal ${cardDamage(v+boltBonus())} damage.`,play:v=>deal(v+boltBonus())},
  mana_weave:{hero:'arcanist',icon:'🕸️',name:'Mana Weave',cost:6,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  frost_ward:{hero:'arcanist',icon:'❄️',name:'Frost Ward',cost:11,v:[15,23],kind:'guard',
    text:v=>`Gain ${v} shield.`,play:v=>talentShield(v)},
  time_slip:{hero:'arcanist',icon:'⏳',name:'Time Slip',cost:[24,19],v:[1,1],kind:'trick',
    text:()=>'The enemy waits 1 more turn. Once per attack.',can:()=>!enemy.delayed,why:'Already delayed',play:()=>delayEnemy()},
  // ── Merchant ──
  coin_toss:{hero:'merchant',icon:'🪙',name:'Coin Toss',cost:6,v:[15,23],kind:'attack',gold:4,
    text:v=>`Pay 4 gold. Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  bribe:{hero:'merchant',icon:'🤝',name:'Bribe',cost:[14,10],v:[1,1],kind:'trick',gold:8,
    text:()=>'Pay 8 gold. The enemy waits 1 more turn. Once per attack.',can:()=>!enemy.delayed,why:'Already delayed',play:()=>delayEnemy()},
  appraise:{hero:'merchant',icon:'🔍',name:'Appraise',cost:6,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems yellow.`,play:v=>paintGems('Y',v)},
  side_deal:{hero:'merchant',icon:'🧴',name:'Side Deal',cost:6,v:[18,27],kind:'heal',gold:4,
    text:v=>`Pay 4 gold. Heal ${v} health.`,play:v=>talentHeal(v)},
  // ── Wildcard ──
  wild_touch:{hero:'wildcard',icon:'🌀',name:'Wild Touch',cost:8,v:[2,3],kind:'board',
    text:v=>`Turn ${v} random gems wild.`,play:v=>paintGems('W',v)},
  shuffle_up:{hero:'wildcard',icon:'🔄',name:'Shuffle Up',cost:[5,2],v:[1,1],kind:'board',
    text:()=>'Mix every loose gem on the board.',play:()=>mixBoard()},
  lucky_shot:{hero:'wildcard',icon:'🎯',name:'Lucky Shot',cost:7,v:[30,44],kind:'attack',
    text:v=>`Deal ${cardDamage(6)} to ${cardDamage(v)} damage.`,play:v=>deal(6+Math.floor(Math.random()*(v-5)))},
  double_down:{hero:'wildcard',icon:'🎲',name:'Double Down',cost:9,v:[1,2],kind:'trick',
    text:v=>`Add ${v} to your combo.`,play:v=>{addCombo(v);}},
  // ── Templar ──
  smite:{hero:'templar',icon:'⚡',name:'Smite',cost:8,v:[18,27],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage. Heal 5 health.`,play:v=>{deal(v);talentHeal(5);}},
  holy_water:{hero:'templar',icon:'🏺',name:'Holy Water',cost:6,v:[10,17],kind:'heal',
    text:v=>`Heal ${v} health and cure poison.`,play:v=>{talentHeal(v);playerPoison=0;}},
  blessing:{hero:'templar',icon:'🙏',name:'Blessing',cost:6,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems blue.`,play:v=>paintGems('B',v)},
  radiance:{hero:'templar',icon:'☀️',name:'Radiance',cost:13,v:[2,3],kind:'trick',
    text:v=>`The enemy hits 40% weaker for ${v} turns.`,play:v=>weakenEnemy(v)},

  // ── Deck cards anyone can find ──
  fireball:{rarity:1,icon:'🔥',name:'Fireball',cost:10,v:[20,30],kind:'attack',
    text:v=>`Deal ${cardDamage(v+boltBonus())} damage.`,play:v=>deal(v+boltBonus())},
  daggers:{rarity:1,icon:'🔪',name:'Twin Daggers',cost:6,v:[6,9],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage twice.`,play:v=>{deal(v);deal(v);}},
  mend:{rarity:1,icon:'✨',name:'Mend',cost:8,v:[18,27],kind:'heal',
    text:v=>`Heal ${v} health.`,play:v=>talentHeal(v)},
  iron_wall:{rarity:1,icon:'🧱',name:'Iron Wall',cost:8,v:[15,23],kind:'guard',
    text:v=>`Gain ${v} shield.`,play:v=>talentShield(v)},
  focus:{rarity:1,icon:'🧘',name:'Focus',cost:0,v:[5,8],kind:'trick',
    text:v=>`Gain ${v} mana.`,play:v=>talentMana(v)},
  red_dye:{rarity:1,icon:'🖌️',name:'Red Dye',cost:7,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems red.`,play:v=>paintGems('R',v)},
  green_dye:{rarity:1,icon:'🌿',name:'Green Dye',cost:6,v:[4,6],kind:'board',
    text:v=>`Turn ${v} random gems green.`,play:v=>paintGems('G',v)},
  pickaxe:{rarity:1,icon:'⛏️',name:'Pickaxe',cost:4,v:[2,4],kind:'board',
    text:v=>`Break up to ${v} stones.`,play:v=>breakStones(v)},
  purify:{rarity:1,icon:'💧',name:'Purify',cost:0,v:[1,2],kind:'heal',
    text:v=>`Cure poison and mana drain. Draw ${v} card${v>1?'s':''}.`,play:v=>{playerPoison=0;manaDrainTurns=0;drawCards(v);}},
  venom:{rarity:2,icon:'☠️',name:'Venom',cost:12,v:[2,3],kind:'attack',
    text:v=>`Add ${v} poison. Each one deals 2 damage every enemy turn.`,play:v=>{poisonStacks=Math.min(6,poisonStacks+v);}},
  quick_draw:{rarity:2,icon:'🃏',name:'Quick Draw',cost:2,v:[2,3],kind:'trick',
    text:v=>`Draw ${v} cards.`,play:v=>drawCards(v)},
  hex:{rarity:2,icon:'🧿',name:'Hex',cost:12,v:[2,3],kind:'trick',
    text:v=>`The enemy hits 40% weaker for ${v} turns.`,play:v=>weakenEnemy(v)},
  small_bomb:{rarity:2,icon:'🧨',name:'Small Bomb',cost:9,v:[14,22],kind:'attack',
    text:v=>`Blast a random 3×3 area. Deal ${cardDamage(v)} damage.`,play:async v=>{
      const r=1+Math.floor(Math.random()*(ROWS-2)),c=1+Math.floor(Math.random()*(COLS-2));
      const cells=[];
      for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++)if(typeof board[y][x]==='string')cells.push([y,x]);
      for(const [y,x] of cells)board[y][x]=null;
      cardEffect('smash',{cells});
      deal(v);
      if(enemy.hp>0)await settleAfterPower();
    }},
  wild_seed:{rarity:2,icon:'🌱',name:'Wild Seed',cost:7,v:[1,2],kind:'board',
    text:v=>`Turn ${v} random gem${v>1?'s':''} wild.`,play:v=>paintGems('W',v)},
  regrowth:{rarity:2,icon:'🍃',name:'Regrowth',cost:10,v:[4,6],kind:'lasting',
    text:v=>`This fight: heal ${v} health each turn.`},
  thorn_coat:{rarity:2,icon:'🌵',name:'Thorn Coat',cost:8,v:[8,12],kind:'lasting',
    text:v=>`This fight: deal ${cardDamage(v)} damage when you are hit.`},
  mana_spring:{rarity:2,icon:'⛲',name:'Mana Spring',cost:9,v:[3,4],kind:'lasting',
    text:v=>`This fight: gain ${v} mana each turn.`},
  lightning:{rarity:3,icon:'🌩️',name:'Lightning',cost:16,v:[36,52],kind:'attack',
    text:v=>`Deal ${cardDamage(v)} damage.`,play:v=>deal(v)},
  war_banner:{rarity:3,icon:'🚩',name:'War Banner',cost:12,v:[1,2],kind:'lasting',
    text:v=>`This fight: red gems deal ${v} more damage each.`},
  haste:{rarity:3,icon:'👢',name:'Haste',cost:12,v:[1,2],kind:'trick',
    text:v=>`Get ${v} extra move${v>1?'s':''} this turn.`,play:v=>{movesLeft+=v;}}
};
const DECK_POOL=Object.keys(CARDS).filter(id=>!CARDS[id].hero);
const STARTING_DECK=['fireball','mend','iron_wall'];

let deck=[],classCards=[];              // owned for the whole run
let drawPile=[],hand=[],discardPile=[]; // this fight only
let cardsPlayedThisTurn=0;

const cardLevel=card=>card.up?1:0;
const cardValue=card=>CARDS[card.id].v[cardLevel(card)];
const cardText=card=>CARDS[card.id].text(cardValue(card));
function cardCost(card){
  const base=[].concat(CARDS[card.id].cost);
  const cost=base[cardLevel(card)]??base[0];
  return cost&&skillsTaken.has('a_discount')?Math.max(1,cost-2):cost;
}
const boltBonus=()=>skillsTaken.has('a_bolt')?14:0;
function weakenEnemy(turns){enemy.weakenTurns=(enemy.weakenTurns||0)+turns;}
function addCombo(amount){
  combo+=amount;
  updateComboBadge();
  if(combo>=UNLOCK_COMBO)unlockHero('wildcard');
}

function setupDeck(){
  classCards=Object.keys(CARDS).filter(id=>CARDS[id].hero===classKey).map(id=>({id,up:false}));
  deck=STARTING_DECK.map(id=>({id,up:false}));
}
function randomCards(count,rarities=[1,1,1,2,2,3]){
  const picks=[];
  while(picks.length<count){
    const rarity=pickOne(rarities);
    const choices=DECK_POOL.filter(id=>CARDS[id].rarity===rarity&&!picks.some(card=>card.id===id));
    if(choices.length)picks.push({id:pickOne(choices),up:false});
  }
  return picks;
}

// ── DURING A FIGHT ───────────────────────────────────
function startFightCards(){
  drawPile=shuffle(deck);
  hand=[];
  discardPile=[];
  lasting={};
  cardsPlayedThisTurn=0;
  for(const card of classCards)card.used=false;
  drawCards(HAND_SIZE);
}
function drawCards(count){
  for(let i=0;i<count&&hand.length<HAND_LIMIT;i++){
    if(!drawPile.length){
      drawPile=shuffle(discardPile);
      discardPile=[];
    }
    if(!drawPile.length)return;
    hand.push({...drawPile.pop(),fresh:true});
  }
}

// Runs after every enemy turn.
function startPlayerTurn(){
  movesLeft=3;
  cardsPlayedThisTurn=0;
  if(classKey==='arcanist'){
    if(player.mp>=player.maxMp)manaFullTurns++;
    else{manaFullTurns=0;tripleReady=false;}
    if(manaFullTurns>=3)tripleReady=true;
  }
  if(lasting.regrowth)talentHeal(lasting.regrowth);
  if(lasting.mana_spring)talentMana(lasting.mana_spring);
  for(const card of classCards)card.used=false;
  drawCards(HAND_SIZE-hand.length);
}

// The reason a card can't be played right now, or an empty string.
function cardBlocked(card){
  const info=CARDS[card.id];
  if(card.used)return 'Ready again next turn';
  if(player.mp<cardCost(card))return 'Not enough mana';
  if(info.gold&&player.gold<info.gold)return 'Not enough gold';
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

async function playCard(card){
  if(resolving||transitioning||movesLeft<=0||baState.mode)return;
  const reason=cardBlocked(card);
  if(reason){addLog(reason+'.');return;}
  const info=CARDS[card.id];
  const value=cardValue(card);
  const cost=cardCost(card);
  let casts=1;
  if(classKey==='arcanist'&&tripleReady&&cost){
    casts=skillsTaken.has('a_quadcast')?4:3;
    tripleReady=false;
    manaFullTurns=0;
    addLog(`⚡ TRIPLE CAST! (×${casts})`,'shape');
  }
  // Leave the hand first, so a card that draws can't draw itself back.
  const index=hand.indexOf(card);
  if(index>=0){
    hand.splice(index,1);
    if(info.kind!=='lasting')discardPile.push({id:card.id,up:card.up});
  }else card.used=true;

  for(let i=0;i<casts;i++){
    resolving=true;   // settling the board unlocks it again, so lock per cast
    if(i&&(player.mp<cost||player.gold<(info.gold||0)))break;
    if(cost)applyCastTalents(cost);
    player.mp-=cost;
    player.gold-=info.gold||0;
    cardsPlayedThisTurn++;
    addLog(`${info.icon} ${info.name}: ${info.text(value)}`,info.kind==='attack'?'atk':info.kind==='heal'?'heal':'shape');
    playSound(info.kind==='board'||info.kind==='trick'?'spell':info.kind);
    cardEffect(info.kind,{card:info});
    if(info.kind==='lasting')lasting[card.id]=(lasting[card.id]||0)+value;
    else await info.play(value);
    if(transitioning||enemy.hp<=0)break;
  }
  if(!transitioning)resolving=false;
  checkEnemyDead();
  updateUI();
}
