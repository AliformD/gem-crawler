'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS DROPPED BY BOSSES
// ═══════════════════════════════════════════════════════
// A card with `boss` stays closed until that boss drops it. From then on it can
// turn up in shops, rewards and packs, for every hero of the save.
//
// `boss` is the boss's id, never a world number, so a boss can move to another
// world and its cards go along. To give a boss a drop, add a card with its id.
// The other fields are the same as in cards.js. Rarity has to be 1, 2 or 3, or
// shops and rewards would never offer the card.
const BOSS_CARD_CHANCE=.4;   // for each win, while the boss still has a card you never saw

const FANG_POISON=2;   // stacks, each worth 2 damage a turn
const WRATH_TURNS=6;
const countGems=color=>board.flat().filter(gem=>baseGem(gem)===color).length;
const allStones=()=>board.flat().filter(gem=>gem==='S').length;

const DROPPED_CARDS={
  // ── Dragon ──
  dragon_breath:{boss:'dragon',rarity:3,icon:'🐲',name:'Dragon Breath',cost:14,v:[16,21,26,32],kind:'board',
    aim:{hint:'Pick a gem in the row or column.',area:lineCells,choices:LINE_CHOICES},
    text:v=>`Pick a row or column and burn it away. Deal ${cardDamage(v)} damage.`,
    play:async(v,card,{r,c,choice})=>{
      // Shard gems do not burn.
      const cells=lineCells(r,c,v,choice).filter(([y,x])=>typeof board[y][x]==='string'&&board[y][x]!=='D');
      const stones=cells.filter(isStone);
      for(const [y,x] of cells)board[y][x]=null;
      cardEffect('smash',{cells});
      stonesBroken(stones);
      deal(v);
      if(enemy.hp>0)await settleAfterPower();
    }},
  golden_scales:{boss:'dragon',rarity:3,icon:'🐉',name:'Golden Scales',cost:9,v:[24,30,38,48],kind:'guard',
    can:()=>player.gold>0,why:'You have no gold',
    text:v=>`Gain 1 shield for each gold you hold, up to ${v}. Now: ${boosted(Math.min(v,player.gold))}.`,
    play:v=>guard(Math.min(v,player.gold))},

  // ── Tide Queen ──
  crashing_tide:{boss:'tide_queen',rarity:3,icon:'🌊',name:'Crashing Tide',cost:0,v:[1.7,2.1,2.6,3.2],kind:'attack',
    can:()=>player.mp>=5,why:'Needs 5 mana or more',
    text:v=>`Spend all your mana. Deal ${v} damage for each. Now: ${cardDamage(v*player.mp)}.`,
    play:v=>{const mana=player.mp;player.mp=0;deal(v*mana);}},
  coral_armor:{boss:'tide_queen',rarity:3,icon:'🪸',name:'Coral Armor',cost:7,v:[.7,.9,1.1,1.4],kind:'guard',
    text:v=>`Gain ${v} shield for each blue gem on the board. Now: ${boosted(v*countGems('B'))}.`,
    play:v=>guard(v*countGems('B'))},

  // ── Basalt King ──
  stone_throne:{boss:'basalt_king',rarity:3,icon:'🪨',name:'Stone Throne',cost:9,v:[2,3,4,5],kind:'board',
    can:()=>allStones()>0,why:'No stones on the board',
    text:v=>`Break every stone. Gain ${v} shield for each. Now: ${boosted(v*allStones())}.`,
    play:v=>{const stones=allStones();guard(v*stones);return breakStones(stones);}},
  kings_wrath:{boss:'basalt_king',rarity:3,icon:'👑',name:'King\'s Wrath',cost:12,v:[17,22,27,34],kind:'attack',
    text:v=>enemy?.turnsAlive>=WRATH_TURNS?`Deal ${cardDamage(v*2)} damage.`
      :`Deal ${cardDamage(v)} damage, or ${cardDamage(v*2)} after ${WRATH_TURNS} turns of a fight.`,
    play:v=>deal(enemy.turnsAlive>=WRATH_TURNS?v*2:v)},

  // ── Briar Wyrm ──
  wyrm_fang:{boss:'briar_wyrm',rarity:3,icon:'🦷',name:'Wyrm Fang',cost:9,v:[13,17,21,26],kind:'attack',after:'G',
    text:v=>`Deal ${cardDamage(v)} damage. After green: ${FANG_POISON*2} more poison damage each turn.`,
    play:v=>{deal(v);if(justCleared('G'))poisonStacks+=FANG_POISON;}},
  bramble_cage:{boss:'briar_wyrm',rarity:3,icon:'🥀',name:'Bramble Cage',cost:9,v:[5,6,7,8],kind:'board',
    text:v=>`Turn ${v} random gems green. Gain ${boosted(v*2)} shield.`,
    play:v=>{guard(v*2);return paintGems('G',v);}}
};
for(const [id,card] of Object.entries(DROPPED_CARDS))CARDS[id]={...card,id};

const bossCards=id=>Object.values(CARDS).filter(card=>card.boss===id);
const wasDropped=(card,save=profile)=>!!save.bossCards?.includes(card.id);

// Called once for each boss win. Returns the card that dropped, or null.
function dropBossCard(id){
  if(daily)return null;   // a daily run opens nothing new
  const missing=bossCards(id).filter(card=>!wasDropped(card));
  // The run is already over, so this is true luck. With the numbers of the run,
  // one lucky run code would drop a card every time.
  return freely(()=>{
    if(!missing.length||chance()>=BOSS_CARD_CHANCE)return null;
    const {id:found}=pickOne(missing);
    (profile.bossCards??=[]).push(found);
    saveMeta();
    return newCard(found);
  });
}
// How many cards of a boss were found, for the world picker.
function bossCardNote(id){
  const cards=bossCards(id);
  return cards.length?`Boss cards: ${cards.filter(card=>wasDropped(card)).length} / ${cards.length}`:'';
}
