'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: COMBINING AND SPENDING GEMS
// ═══════════════════════════════════════════════════════
// Small gems become big ones, big ones giant ones, and a giant gem of every color
// becomes a rainbow gem. The jeweler does that right away. Turning gems into
// something else takes a worker.
const GEMS_EACH=5;                    // how many of one size make the next
const GEM_WORTH=[1,5,25,125];         // in small gems, by size
const COMBINE_LEVEL=[0,1,2,3];        // the Jeweler's level for each size made
const BIG_SHARDS=8,GIANT_SHARDS=25;
const TOP_CARD_RANK=3;

const bigGems=()=>Object.keys(GEMS).filter(key=>GEMS[key].size>1);
function combinePrice(key){
  const {color,size}=GEMS[key];
  if(!color)return Object.fromEntries(Object.keys(CAMP_COLORS).map(letter=>[gemKey(letter,3),1]));
  return {[gemKey(color,size-1)]:GEMS_EACH};
}
// How many of these could be made right now.
function canCombine(key){
  if(!(GEMS[key]?.size>1)||buildingLevel('prospector')<COMBINE_LEVEL[GEMS[key].size-1])return 0;
  return Math.min(...Object.entries(combinePrice(key)).map(([part,amount])=>Math.floor(inStock(part)/amount)));
}
function combineGems(key,times=1){
  if(times<1||canCombine(key)<times)return false;
  for(const [part,amount] of Object.entries(combinePrice(key)))addStock(part,-amount*times);
  addStock(key,times);
  return true;
}
// What is left when a skilled crafter needs only half. Half of a gem is made of
// gems one size smaller.
function halfOf(cost){
  const half={},add=(key,amount)=>{if(amount)half[key]=(half[key]||0)+amount;};
  for(const [key,amount] of Object.entries(cost)){
    add(key,Math.floor(amount/2));
    const gem=GEMS[key];
    if(!(amount%2)||!(gem?.size>1))continue;
    if(gem.color)add(gemKey(gem.color,gem.size-1),Math.floor(GEMS_EACH/2));
    else for(const letter of shuffle(Object.keys(CAMP_COLORS)).slice(0,2))add(gemKey(letter,3),1);
  }
  return half;
}

// ── RARE PLACES TO MINE ──────────────────────────────
Object.assign(JOB_TYPES,{
  great_vein:{name:'Giant Gem Vein',land:'hills',skill:'jewels',needs:{jewels:1},everyone:'jewels',event:true,rarity:3,rows:4,energy:3,risk:.08,
    need:4,seats:5,weight:3,pay:[['gems',3,4,0,3],['gems',3,5,0,2],['rainbow',1,1,.1]]},
  rainbow_cave:{name:'Rainbow Cave',land:'hills',skill:'jewels',needs:{jewels:2},everyone:'jewels',event:true,rarity:3,rows:5,energy:4,risk:.1,
    need:5,seats:5,weight:1,pay:[['rainbow',1,1],['gems',6,9,0,2]]}
});

// ── WORK WITH GEMS ───────────────────────────────────
for(const [color,name] of Object.entries(CAMP_COLORS)){
  const big=gemKey(color,2),giant=gemKey(color,3);
  const [elixir]=Object.entries(ELIXIRS).find(([,[,letter]])=>letter===color);
  const work={at:'prospector',energy:1,color},trade={...work,flat:true};   // a trade pays the same whoever does it
  ORDERS['cut'+color]={...trade,level:2,rows:1,face:big,name:`Cut big ${name} gems`,cost:()=>({[big]:2}),pay:()=>[{kind:'shards',amount:BIG_SHARDS}]};
  ORDERS['grand'+color]={...trade,level:2,rows:1,face:giant,name:`Cut a giant ${name} gem`,cost:()=>({[giant]:1}),pay:()=>[{kind:'shards',amount:GIANT_SHARDS}]};
  ORDERS['elixir'+color]={...work,skill:'jewels',level:2,rows:1,color:undefined,for:color,name:ITEMS[elixir].name,cost:()=>({[big]:1}),item:elixir};
  ORDERS['trade'+color]={...trade,level:3,rows:2,face:giant,name:'Trade for a rare card',text:'A random rare card.',
    cost:()=>({[giant]:1}),pay:()=>[{kind:'card',amount:1,rarities:[3]}]};
}
Object.assign(ORDERS,{
  rainbow_setting:{at:'prospector',level:3,name:'Rainbow Setting',text:'+1 damage, health, mana, gold and XP for every gem of that color you clear.',face:'rainbow_setting',
    skill:'jewels',needs:{jewels:2},rows:3,energy:2,limit:1,gear:'rainbow_setting',cost:()=>({R2:2,G2:2,B2:2,Y2:2,P2:2,gold:20})},
  rainbow_card:{at:'prospector',level:3,name:'Rainbow Card',text:`A random rare card at rank ${TOP_CARD_RANK}.`,face:'rainbow',
    skill:'jewels',needs:{jewels:2},rows:3,energy:2,cost:()=>({rainbow:1,gold:40}),pay:()=>[{kind:'card',amount:1,rarities:[3],rank:TOP_CARD_RANK}]}
});
