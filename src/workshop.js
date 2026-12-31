'use strict';
// ═══════════════════════════════════════════════════════
//  CARD WORKSHOP: BLUEPRINTS, RECIPES AND THE COLLECTION
// ═══════════════════════════════════════════════════════
// A blueprint lets the Card Workshop make one certain card. A made card stays with the
// save, joins the collection and can come along on every later run. profile.made
// (see state.js) holds the collection.
//
// Where a blueprint comes from:
//   bronze cards               known from the start
//   silver and gold cards      found in the wilds, or drawn at the Scriptorium
//   achievement and boss cards the achievement, or the boss that drops the card
//   rare cards                 taken from that enemy in a run or in the wilds
//   workshop cards             a village building (`plan`)
const MOST_CASES=4;          // the biggest Card Case
const VILLAGE_RANK=3;        // rank 4 is only reached with ink, at a campsite
const KIND_COLOR={attack:'R',heal:'G',guard:'B',board:'Y',trick:'P',lasting:'B'};
const makeable=()=>Object.values(CARDS).filter(card=>!card.hero);

// ── BLUEPRINTS ───────────────────────────────────────
function hasPlan(id){
  const {earn,boss,from,plan,rarity}=CARDS[id],made=madeCards();
  if(everythingOpen()||id in made.cards||made.plans.includes(id))return true;
  if(earn)return careerDone().includes(earn);
  if(boss)return wasDropped(CARDS[id]);
  if(plan)return bestLevel(plan[0])>=plan[1];
  return !from&&rarity===1;
}
function planHint(id){
  const {earn,boss,from,plan,rarity}=CARDS[id];
  if(earn){
    const {name,desc}=allAchievements().find(item=>item.id===earn);
    return `${name}: ${desc}`;
  }
  if(boss)return `Dropped by ${foeById(boss).name}`;
  if(from)return `Take it from ${foeById(from).name}`;
  if(plan)return `${BUILDINGS[plan[0]].name}${plan[1]>1?`, level ${plan[1]}`:''}`;
  return rarity===1?'Found in fights and shops':'Found in the wilds or drawn at the Scriptorium';
}
function learnPlan(id){
  if(daily||hasPlan(id))return false;
  madeCards().plans.push(id);
  return true;
}
const unknownPlans=()=>makeable().filter(({id,earn,boss,from,plan})=>!earn&&!boss&&!from&&!plan&&!hasPlan(id));
// The blueprint of a rare card when its enemy was beaten, or of any other card.
function findPlan(foe){
  const rare=RARE_CARDS[foe?.id];
  const id=rare&&!hasPlan(rare)?rare:freely(()=>pickOne(unknownPlans()))?.id;
  if(id){
    learnPlan(id);
    return `the blueprint of ${CARDS[id].name}`;
  }
  addStock('leaf',2);
  return '2 gold leaf';
}

// ── THE COLLECTION ───────────────────────────────────
const madeRank=id=>madeCards().cards[id]||0;
const cardCase=()=>madeCards().slots;   // the size of the Card Case, from 1
const cardSlots=()=>cardCase()+3;       // cards it holds. The smallest one has room for the four simple cards
// Cards that came along last time stand first, then the best ones.
function madeList(){
  const {cards,last}=madeCards();
  const place=id=>last.includes(id)?last.indexOf(id)-last.length:CARDS[id].starter?1:0;   // simple cards last
  return Object.entries(cards).map(([id,rank])=>newCard(id,rank))
    .sort((a,b)=>place(a.id)-place(b.id)||b.rank-a.rank||CARDS[b.id].rarity-CARDS[a.id].rarity);
}
// A card the player has met at least once. The binder shows nothing else about the others.
function isMet(id){
  const {hero,earn,boss,from,plan,rarity}=CARDS[id];
  if(hero)return isHeroUnlocked(hero);
  if(madeCards().seen?.includes(id)||madeRank(id))return true;
  // A blueprint shows its card too, once there is a workshop for the simple ones.
  return hasPlan(id)&&(!!(earn||boss||from||plan)||rarity>1||bestLevel('workshop')>0);
}
// Returns what arrived, for the village news.
function storeCard({id,rank}){
  const {name,rarity}=CARDS[id];
  if(madeRank(id)>=rank){   // the same card again is taken apart
    addStock('paper',2);
    if(rarity>1)addStock('leaf',1);
    return `${name}, which you had. It became card materials`;
  }
  madeCards().cards[id]=Math.min(VILLAGE_RANK,rank);
  // The copy that is on a run right now is the same card.
  const away=deck.find(card=>card.mine&&card.id===id);
  if(away)away.rank=Math.max(away.rank,madeRank(id));
  return `the card ${name}`;
}

// ── RECIPES ──────────────────────────────────────────
// By rarity: bronze, silver, gold, violet. Colored gems follow the kind of card.
const RECIPES=[null,
  {level:1,rows:2,paper:3,small:10,gold:4},
  {level:2,rows:4,paper:5,leaf:2,big:3,gold:12},
  {level:3,rows:6,paper:7,leaf:4,seal:1,big:8,gold:25},
  {level:3,rows:6,paper:8,leaf:5,seal:2,giant:2,gold:40}
];
const RANK_COST=[0,1,2,3];   // how many times the recipe each rank takes
const SIZE_KEY={small:'',big:'2',giant:'3'};
function cardRecipe(id,rank=madeRank(id)+1){
  const {kind,rarity}=CARDS[id],{level,rows,...parts}=RECIPES[rarity],cost={};
  for(const [part,amount] of Object.entries(parts))
    cost[part in SIZE_KEY?KIND_COLOR[kind]+SIZE_KEY[part]:part]=amount*RANK_COST[rank];
  return cost;
}
const recipeLevel=(id,rank)=>Math.max(RECIPES[CARDS[id].rarity].level,rank);
// Each case holds one more card.
const CASES=[null,null,
  {level:1,cost:{hides:25,wood:80,leaf:3,gold:15}},
  {level:2,cost:{hides:60,wood:200,leaf:8,seal:3,G3:1,gold:50}},
  {level:3,cost:{hides:120,wood:400,leaf:16,seal:8,rainbow:1,gold:120}}
];

// ── WORK ─────────────────────────────────────────────
// These have their own screen, so the village card does not list them. `about` adds what
// depends on the choice, and `finish` hands over the result.
const shopLevel=at=>at?buildingLevel(at):bestLevel('workshop');
ORDERS.card={at:'workshop',screen:true,skill:'scribing',energy:2,
  about:({card,rank})=>({name:`${rank>1?`Rank ${rank}: `:'Make '}${CARDS[card].name}`,rows:RECIPES[CARDS[card].rarity].rows+rank-1,
    ...(CARDS[card].rarity>1?{needs:{scribing:1}}:{})}),
  cost:({card,rank})=>cardRecipe(card,rank),
  problem:({card,rank,at})=>!hasPlan(card)?'No blueprint yet':rank>VILLAGE_RANK||rank!==madeRank(card)+1?'Already made'
    :shopLevel(at)<recipeLevel(card,rank)?`Needs Card Workshop level ${recipeLevel(card,rank)}`:'',
  finish:post=>{
    const {card,rank}=post;
    if(madeRank(card)<rank)return `made ${storeCard(newCard(card,rank))}`;
    // Ink raised it first. Everything comes back, once.
    for(const [key,amount] of Object.entries(post.paid||{}))addStock(key,amount);
    delete post.paid;
    return `kept the materials, because ${CARDS[card].name} is already rank ${madeRank(card)}`;
  }};
ORDERS.cardcase={at:'workshop',screen:true,skill:'leather',energy:3,
  about:({slots})=>({name:'Make a bigger Card Case',rows:slots+1}),
  cost:({slots})=>CASES[slots].cost,
  problem:({slots,at})=>slots!==cardCase()+1||slots>MOST_CASES?'Already made':shopLevel(at)<CASES[slots].level?`Needs Card Workshop level ${CASES[slots].level}`:'',
  finish:({slots})=>{madeCards().slots=slots;return `made a bigger Card Case. You can bring ${cardSlots()} cards on a run`;}};
ORDERS.study={at:'scriptorium',level:2,name:'Draw a new blueprint',text:'A random silver or gold card you have no blueprint for.',
  skill:'scribing',needs:{scribing:1},rows:3,energy:2,cost:()=>({paper:3,leaf:1}),
  problem:()=>unknownPlans().length?'':'You have them all',finish:()=>`drew ${findPlan()}`};
const workshops=()=>copyKeys('workshop').filter(buildingLevel);
const shopWork=()=>workshops().map(key=>camp().sites[key]).filter(Boolean);
// A workshop with nothing to do that is good enough for this, or the best one there is.
function shopFor(level){
  const byLevel=workshops().sort((a,b)=>buildingLevel(a)-buildingLevel(b));
  return byLevel.find(key=>!camp().sites[key]&&buildingLevel(key)>=level)||byLevel.at(-1)||'workshop';
}
const newShopWork=(level,order,choice)=>{const at=shopFor(level);return {key:at,at,order,crew:[],left:0,...choice};};
const cardWork=id=>newShopWork(recipeLevel(id,madeRank(id)+1),'card',{card:id,rank:madeRank(id)+1});
const caseWork=()=>newShopWork(CASES[cardCase()+1]?.level||1,'cardcase',{slots:cardCase()+1});
// Two workshops never make the same thing at the same time.
const inTheWorks=({order,card})=>shopWork().some(site=>site.order===order&&site.card===card);
// `work` is one of those above.
const startCardWork=({order,key,at,crew,left,...choice},workerId)=>!inTheWorks({order,...choice})&&startWork(key,order,workerId,choice);
