'use strict';
// ═══════════════════════════════════════════════════════
//  CARDS EARNED WITH ACHIEVEMENTS
// ═══════════════════════════════════════════════════════
// An achievement gives the blueprint. The card is then made in the Card Workshop, and
// from that moment it also joins the shops, rewards and packs.
// `earn` is the achievement's id. The other fields are the same as in cards.js,
// plus a few that make a card worth waiting for:
//   after:'R'   better right after red gems were cleared
//   holds:true  changes for every turn it stays in the hand
//   grow        changes for the rest of the run after enough gems of one color
//   aim         the player picks a place on the board first (see aim.js)
//   calls       new gems are more likely to be this one while the card is in play
const HOLD_TURNS=4;
const GROW_GEMS=40;
const AVALANCHE_STONES=3;
const SHOT_GOLD=15;
const INK_BLOOD=15;     // health that Blood Ink and Sleepless Night cost
const THROW_SHIELD=40;
const POISON_LIMIT=100;   // stacks, each worth 2 damage

const heldTurns=card=>Math.min(HOLD_TURNS,card?.held||0);
// A held card gains half of its own number each turn.
const heldPower=(v,card)=>v+Math.round(v/2)*heldTurns(card);
// A growing card starts at about a third of its number.
const seedPower=v=>Math.round(v*.35);
const isGrown=id=>(cardGrowth[id]||0)>=CARDS[id].grow.need;
const grownPower=(id,v)=>isGrown(id)?v:seedPower(v);
const growthNote=id=>`(${Math.min(GROW_GEMS,cardGrowth[id]||0)}/${GROW_GEMS})`;
const fallingStones=()=>Math.min(AVALANCHE_STONES,board.flat().filter(gem=>gem==='S').length);

// Cards that make one kind of gem fall more often.
const falling=(color,name,more)=>({kind:'lasting',turns:3,calls:color,
  text:v=>`${v}% of new gems are ${name}, on top of the usual ones.`,...more});
const POWDER_BOMBS=2;

const festered=v=>Math.max(poisonStacks,Math.min(POISON_LIMIT,Math.max(v,poisonStacks*2)));

const EARNED_CARDS={
  // ── Aimed at the board ──
  bomb_walk:{earn:'combo5',rarity:2,icon:'💣',name:'Bomb Runner',cost:[8,7,14,12],v:[1,1,2,2],kind:'lasting',turns:0,
    text:v=>`Next turn, match ${v===1?'a gem':v+' gems'} by swapping ${v===1?'it':'them'} with a bomb next to ${v===1?'it':'them'}.`},
  light_fuse:{earn:'bombs50',rarity:1,icon:'🧨',name:'Light the Fuse',cost:[12,17,22,27],v:[60,110,165,225],kind:'board',
    aim:{hint:'Pick a bomb.',fits:gem=>gem==='K',why:'Pick a bomb.'},
    can:()=>board.some(row=>row.includes('K')),why:'No bombs on the board',
    text:v=>`Set off a bomb you pick. Deal ${cardDamage(v)} damage.`,
    play:async(v,card,{r,c})=>{
      deal(v);
      if(enemy.hp<=0)return;
      await resolveBombs([[r,c]]);
      await settleAfterPower();
    }},
  turntable:{earn:'group7',rarity:2,icon:'🔃',name:'Turntable',cost:[17,15,19,17],v:[3,3,4,4],kind:'board',
    aim:{hint:'Pick a square to turn.',area:(r,c,v)=>blockCells(r,c,v),
      choices:[['↻','Right',1],['⟳','Half',2],['↺','Left',3]]},
    text:v=>`Pick a ${v}×${v} square and turn it left, right or halfway around.`,
    play:(v,card,{r,c,choice})=>turnBlock(r,c,v,choice)},
  stir:{earn:'cards100',rarity:1,icon:'🥄',name:'Stir',cost:[14,13,11,9],v:[1,1,1,1],kind:'board',
    aim:{hint:'Pick a gem in the row or column.',area:lineCells,choices:LINE_CHOICES},
    text:()=>'Pick a row or column and mix its gems.',
    play:(v,card,{r,c,choice})=>mixCells(lineCells(r,c,v,choice))},
  dust_devil:{earn:'shapes50',rarity:1,icon:'🌪️',name:'Dust Devil',cost:[12,14,16,18],v:[3,4,5,6],kind:'board',
    aim:{hint:'Pick a square to mix.',area:(r,c,v)=>blockCells(r,c,v),choices:[['🌪️','Mix',0]]},
    text:v=>`Pick a ${v}×${v} square and mix its gems.`,
    play:(v,card,{r,c})=>mixCells(blockCells(r,c,v))},
  magnet_pull:{earn:'gems5k',rarity:2,icon:'🧲',name:'Magnet',cost:[14,13,11,9],v:[1,1,1,1],kind:'board',
    aim:{hint:'Pick a gem to pull to.',fits:isColored,why:'Pick a colored gem.',area:slideCells,choices:LINE_CHOICES},
    text:()=>'Pick a gem. Its color slides to it along the row or column, up to a stone or bomb.',
    play:(v,card,{r,c,choice})=>pullLine(r,c,choice)},
  lodestone:{earn:'group10',rarity:3,icon:'🔮',name:'Lodestone',cost:[13,16,20,22],v:[3,4,5,6],kind:'board',
    aim:{hint:'Pick a gem to pull to.',fits:isColored,why:'Pick a colored gem.'},
    text:v=>`Pick a gem. Up to ${v} gems of its color jump next to it, in a line.`,
    play:(v,card,{r,c})=>gatherGems(r,c,v)},
  brittle:{earn:'strong10',rarity:2,icon:'🪨',name:'Brittle Stone',cost:[14,20,26,31],v:[32,60,95,130],kind:'lasting',turns:3,
    text:v=>`Stones next to a clear break. Each deals ${v} damage.`},
  avalanche:{earn:'turn1000',rarity:2,icon:'🏔️',name:'Avalanche',cost:[19,26,31,38],v:[36,65,90,120],kind:'attack',
    can:()=>fallingStones()>0,why:'No stones on the board',
    text:v=>`Break up to ${AVALANCHE_STONES} stones. Deal ${cardDamage(v)} damage for each. Now: ${cardDamage(v)*fallingStones()}.`,
    play:async v=>{await dealTimes(fallingStones(),v);if(enemy.hp>0)return breakStones(AVALANCHE_STONES);}},

  // ── More gems of one kind ──
  red_moon:falling('R','red',{earn:'move150',rarity:2,icon:'🌕',name:'Red Moon',cost:[13,15,18,20],v:[15,20,25,30]}),
  green_season:falling('G','green',{earn:'heal60',rarity:1,icon:'🍀',name:'Green Season',cost:[8,10,12,14],v:[15,20,25,30]}),
  high_tide:falling('B','blue',{earn:'runs10',rarity:1,icon:'🌊',name:'High Tide',cost:[16,20,24,27],v:[15,20,25,30]}),
  gold_rush:falling('Y','yellow',{earn:'gold150',rarity:1,icon:'⛏️',name:'Gold Rush',cost:[7,9,10,12],v:[15,20,25,30]}),
  violet_dusk:falling('P','purple',{earn:'world1',rarity:1,icon:'🌆',name:'Violet Dusk',cost:[9,11,13,14],v:[15,20,25,30]}),
  wild_wind:falling('W','wild',{earn:'heroes6',rarity:3,icon:'🍃',name:'Wild Wind',cost:[17,20,22,28],v:[4,5,6,8]}),
  powder_rain:falling('K','bombs',{earn:'camp6',rarity:2,icon:'🧨',name:'Powder Rain',cost:[19,21,23,26],v:[8,10,12,15],turns:2,
    text:v=>`Turn ${POWDER_BOMBS} random gems into bombs. ${v}% of new gems are bombs, on top of the usual ones.`,play:()=>paintGems('K',POWDER_BOMBS)}),

  // ── Better right after a color was cleared ──
  follow_up:{earn:'turn300',rarity:1,icon:'⚔️',name:'Follow-Up',cost:[11,16,20,26],v:[50,80,105,140],kind:'attack',after:'R',
    text:v=>`Deal ${cardDamage(v)} damage, or ${cardDamage(v*2)} if you just cleared red gems.`,
    play:v=>deal(justCleared('R')?v*2:v)},
  fresh_sap:{earn:'clean1',rarity:1,icon:'🌿',name:'Fresh Sap',cost:[14,20,26,31],v:[24,37,50,65],kind:'heal',after:'G',
    text:v=>`Heal ${boosted(v)} health. If you just cleared green gems, gain ${boosted(v)} shield too.`,
    play:v=>{heal(v);if(justCleared('G'))guard(v);}},
  undertow:{earn:'tens50',rarity:2,icon:'🌀',name:'Undertow',cost:[6,9,8,10],v:[2,3,3,4],kind:'trick',after:'B',
    text:v=>`Draw 1 card, or ${v} if you just cleared blue gems.`,
    play:v=>drawCards(justCleared('B')?v:1)},
  golden_touch:{earn:'jobs5',rarity:1,icon:'👆',name:'Golden Touch',cost:[9,13,17,20],v:[5,8,11,14],kind:'trick',after:'Y',
    text:v=>`Gain ${v} gold, or ${v*2} if you just cleared yellow gems.`,
    play:v=>{player.gold+=justCleared('Y')?v*2:v;}},
  violet_flame:{earn:'world2',rarity:2,icon:'🟣',name:'Violet Flame',cost:[14,21,27,33],v:[60,135,200,275],kind:'attack',after:'P',
    text:v=>`Deal ${cardDamage(v)} damage. After purple: the enemy hits 40% weaker for 2 turns.`,
    play:v=>{deal(v);if(justCleared('P'))weakenEnemy(2);}},
  snap_freeze:{earn:'world3',rarity:2,icon:'🧊',name:'Snap Freeze',cost:[14,21,27,33],v:[70,140,210,285],kind:'attack',after:'N',
    text:v=>`Deal ${cardDamage(v)} damage. If you just cleared white gems, the enemy waits 1 more turn.`,
    play:v=>{deal(v);if(justCleared('N'))delayEnemy();}},

  // ── Better the longer they are held ──
  drawn_bow:{earn:'wins1',rarity:1,icon:'🏹',name:'Drawn Bow',cost:[10,14,19,24],v:[55,75,100,130],kind:'attack',holds:true,
    text:(v,card)=>`Deal ${cardDamage(heldPower(v,card))} damage. ${heldTurns(card)<HOLD_TURNS?`Grows by ${cardDamage(Math.round(v/2))} each turn in your hand, up to ${HOLD_TURNS} times.`:'Fully drawn.'}`,
    play:(v,card)=>deal(heldPower(v,card))},
  deep_breath:{earn:'runs50',rarity:1,icon:'🫁',name:'Deep Breath',cost:[10,14,19,24],v:[20,28,37,50],kind:'heal',holds:true,
    text:(v,card)=>`Heal ${boosted(heldPower(v,card))} health. ${heldTurns(card)<HOLD_TURNS?`Grows by ${boosted(Math.round(v/2))} each turn in your hand, up to ${HOLD_TURNS} times.`:'Fully grown.'}`,
    play:(v,card)=>heal(heldPower(v,card))},
  siege_shot:{earn:'move600',rarity:3,icon:'🏰',name:'Siege Shot',cost:[29,36,41,46],v:[220,310,395,490],kind:'attack',holds:true,
    cheaper:card=>4*heldTurns(card),
    text:v=>`Deal ${cardDamage(v)} damage. Costs 4 less for each turn in your hand, up to ${HOLD_TURNS} times.`,play:v=>deal(v)},
  crescendo:{earn:'combo10',rarity:2,icon:'🎵',name:'Crescendo',cost:[20,27,32,37],v:[160,225,290,350],kind:'attack',
    cheaper:()=>Math.floor(combo),
    text:v=>`Deal ${cardDamage(v)} damage. Costs 1 less for each combo point.`,play:v=>deal(v)},
  encore:{earn:'combo20',rarity:3,icon:'🎭',name:'Encore',cost:[15,14,12,10],v:[1,1,1,1],kind:'lasting',turns:0,
    text:()=>'Your next instant card works twice, unless you aim it.'},

  // ── Grow for the rest of the run ──
  hungry_blade:{earn:'wins100',rarity:2,icon:'🗡️',name:'Hungry Blade',cost:[14,20,26,31],v:[150,230,315,405],kind:'attack',grow:{color:'R',need:GROW_GEMS},
    text:v=>isGrown('hungry_blade')?`Deal ${cardDamage(v)} damage.`
      :`Deal ${cardDamage(seedPower(v))} damage. After you clear ${GROW_GEMS} red gems: ${cardDamage(v)}. ${growthNote('hungry_blade')}`,
    play:v=>deal(grownPower('hungry_blade',v))},
  young_oak:{earn:'heal150',rarity:2,icon:'🌳',name:'Young Oak',cost:[13,19,24,29],v:[60,90,118,145],kind:'heal',grow:{color:'G',need:GROW_GEMS},
    text:v=>isGrown('young_oak')?`Heal ${boosted(v)} health.`
      :`Heal ${boosted(seedPower(v))} health. After you clear ${GROW_GEMS} green gems: ${boosted(v)}. ${growthNote('young_oak')}`,
    play:v=>heal(grownPower('young_oak',v))},
  tide_pearl:{earn:'crew6',rarity:2,icon:'🦪',name:'Tide Pearl',cost:0,v:[22,29,37,46],kind:'trick',grow:{color:'B',need:GROW_GEMS},
    text:v=>isGrown('tide_pearl')?`Gain ${v} mana.`
      :`Gain ${seedPower(v)} mana. After you clear ${GROW_GEMS} blue gems: ${v}. ${growthNote('tide_pearl')}`,
    play:v=>talentMana(grownPower('tide_pearl',v))},
  sleeping_book:{earn:'cards1000',rarity:3,icon:'📕',name:'Sleeping Book',cost:[9,11,12,13],v:[2,3,4,5],kind:'trick',grow:{color:'P',need:GROW_GEMS},
    can:()=>isGrown('sleeping_book'),why:'Still asleep',
    text:v=>`Add ${v} combo. Draw 2 cards.${isGrown('sleeping_book')?'':` Wakes after ${GROW_GEMS} purple gems. ${growthNote('sleeping_book')}`}`,
    play:v=>{addCombo(v);drawCards(2);}},

  // ── Trade one thing for another ──
  blood_ink:{earn:'close1',rarity:1,icon:'🩸',name:'Blood Ink',cost:0,v:[18,24,30,38],kind:'trick',
    can:()=>player.hp>INK_BLOOD,why:'Not enough health',
    text:v=>`Lose ${INK_BLOOD} health. Gain ${v} mana.`,play:v=>{player.hp-=INK_BLOOD;talentMana(v);}},
  soul_bread:{earn:'rare1',rarity:2,icon:'🍞',name:'Soul Bread',cost:0,v:[2.5,3,3.5,4],kind:'heal',
    can:()=>player.mp>=5,why:'Needs 5 mana or more',
    text:v=>`Spend all your mana. Heal ${v} health for each. Now: ${Math.round(player.mp*v)}.`,
    play:v=>{const mana=player.mp;player.mp=0;talentHeal(Math.round(mana*v));}},
  sleepless:{earn:'rank4',rarity:1,icon:'🌙',name:'Sleepless Night',cost:[7,9,10,12],v:[12,15,18,21],kind:'trick',
    can:()=>player.hp>INK_BLOOD,why:'Not enough health',
    text:v=>`Lose ${INK_BLOOD} health. Gain ${v} XP.`,
    play:v=>{player.hp-=INK_BLOOD;player.xp+=v;recordClassXP(v);checkLevelUp();}},
  golden_cannon:{earn:'gold5k',rarity:2,icon:'💰',name:'Golden Cannon',cost:[9,12,14,17],v:[10,12.5,15,17],kind:'attack',
    can:()=>player.gold>0,why:'Not enough gold',
    text:v=>`Fire up to ${SHOT_GOLD} of your gold. Now: ${cardDamage(v*Math.min(SHOT_GOLD,player.gold))} damage.`,
    play:v=>{const shot=Math.min(SHOT_GOLD,player.gold);spendGold(shot);deal(v*shot);}},
  shield_throw:{earn:'clean50',rarity:2,icon:'🛡️',name:'Shield Throw',cost:[9,11,14,17],v:[4,5,6,7.5],kind:'attack',
    can:()=>pShield>0,why:'You have no shield',
    text:v=>`Throw up to ${THROW_SHIELD} of your shield. Now: ${cardDamage(v*Math.min(THROW_SHIELD,pShield))} damage.`,
    play:v=>{const thrown=Math.min(THROW_SHIELD,pShield);pShield-=thrown;deal(v*thrown);}},

  // ── Tricks on the enemy and on the deck ──
  puppet_strings:{earn:'strong75',rarity:3,icon:'🎎',name:'Puppet Strings',cost:[14,18,21,24],v:[40,55,70,85],kind:'lasting',turns:0,
    text:v=>`${Math.min(100,v)}% chance for each of the next ${PACE} attacks to hit the enemy, not you.`},
  marked:{earn:'bosses25',rarity:3,icon:'🎯',name:'Marked Target',cost:[9,11,14,17],v:[25,35,45,60],kind:'lasting',turns:2,
    text:v=>`The enemy takes ${v}% more damage.`},
  fester:{earn:'world4',rarity:2,icon:'🤢',name:'Fester',cost:[14,20,26,31],v:[13,19,26,34],kind:'trick',
    text:v=>`Double the enemy's poison, to at least ${v*2} damage each turn. Hurts right away. Now: ${festered(v)*2}.`,
    play:v=>{poisonStacks=festered(v);dealEnemyDmg(poisonStacks*2);}},
  old_tricks:{earn:'rare12',rarity:2,icon:'♻️',name:'Old Tricks',cost:[5,4,3,3],v:[1,1,1,1],kind:'trick',
    text:()=>'Shuffle your used cards back into the deck. Draw 1 card.',
    play:()=>{
      // This card stays behind, or two copies could go around forever.
      const back=discardPile.filter(({id})=>id!=='old_tricks');
      discardPile=discardPile.filter(({id})=>id==='old_tricks');
      drawPile=shuffle([...drawPile,...back]);
      drawCards(1);
    }},
  care_package:{earn:'jobs100',rarity:2,icon:'📦',name:'Care Package',cost:[12,10,9,7],v:[1,1,1,1],kind:'trick',
    text:()=>'Get a random item for your bag.',
    play:()=>{addLog(`📦 You got ${takeItem(pickWeighted(COMMON_LOOT))}.`,'gold');}}
};
for(const [id,card] of Object.entries(EARNED_CARDS))CARDS[id]={...card,id};
