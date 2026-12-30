'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE STORAGE
// ═══════════════════════════════════════════════════════
// What the village earns or makes waits here. It belongs to the save, not to a
// hero. When a run starts the player packs some of it for that run. After that
// nothing can be taken out until the run is over.
//
// The storage and the pack have the same shape:
//   shards, gold   numbers. Shards can hold a part of one, from work that pays less.
//   items          ids from ITEMS, just like the bag
//   cards          {id,rank}, just like the deck. Only the pack has them: made cards
//                  stay in the collection (see workshop.js) and a copy comes along
//   gear           ids from GEAR, or the color of a gem boost
const freshStore=()=>({shards:0,gold:0,items:[],cards:[],gear:[]});
// Older saves have no storage yet.
const store=()=>profile.store??=freshStore();
const PACK_GOLD=100;   // the most one run can bring
const PACK_ITEMS=6;    // the Great Monument adds more
const packItems=()=>Math.min(BAG_SIZE,PACK_ITEMS+Math.min(4,buildingLevel('monument')));
const GEAR={plate:ORDERS.plate,coat:ORDERS.coat,rainbow_setting:ORDERS.rainbow_setting};
for(const [color,name] of Object.entries(CAMP_COLORS))
  GEAR[color]={name:`${name[0].toUpperCase()+name.slice(1)} Gem Setting`,text:`+1 ${BOOST_TEXT[color]} for every ${name} gem you clear.`};

// ── PUTTING THINGS IN ────────────────────────────────
// Each returns what arrived, for the village news.
function storeShards(amount){
  const before=Math.floor(store().shards);
  store().shards=Math.round((store().shards+amount)*1000)/1000;
  const whole=Math.floor(store().shards)-before;
  count('shards',whole);
  return whole;
}
function storeItem(id){
  store().items.push(id);
  return ITEMS[id].name;
}
const storedGear=id=>store().gear.filter(other=>other===id).length;

// Between runs shards can also go to a hero right away, to buy upgrades before the next run.
function sendShards(key){
  const amount=Math.floor(store().shards);
  if(profile.run||!amount||!isHeroUnlocked(key))return 0;
  store().shards-=amount;
  loadMeta(key).shards+=amount;
  saveMeta();
  return amount;
}

// ── COMING HOME ──────────────────────────────────────
// When a run ends, part of what was not used goes back: the items worth most, and gold.
const HOME_ITEMS=.5,HOME_ITEMS_MORE=2/3,HOME_GOLD=.25;
const homeShare=()=>buildingLevel('monument')>4?HOME_ITEMS_MORE:HOME_ITEMS;
function bringHome(items=[],gold=0){
  const kept=items.slice().sort((a,b)=>ITEMS[b].sale-ITEMS[a].sale).slice(0,Math.ceil(items.length*homeShare()));
  const home={items:kept,gold:Math.floor(gold*HOME_GOLD)};
  store().items.push(...kept);
  store().gold+=home.gold;
  return home;
}

// ── PACKING FOR A RUN ────────────────────────────────
const sameThing=(kind,key)=>thing=>(kind==='cards'?`${thing.id} ${thing.rank}`:thing)===key;
// How much of this could still go along. Shards need no limit, because the hero
// keeps them, and the village never holds more gear than one run can use.
function packRoom(pack,kind){
  if(kind==='gold')return PACK_GOLD-pack.gold;
  if(kind==='items')return packItems()-pack.items.length;
  if(kind==='cards')return cardSlots()-pack.cards.length;
  return Infinity;
}
// Moves gold or shards all at once and everything else one by one.
function moveThing(from,to,kind,key,room=Infinity){
  if(room<=0)return false;
  if(kind==='gold'||kind==='shards'){
    const amount=Math.min(Math.floor(from[kind]),room);
    from[kind]-=amount;
    to[kind]+=amount;
    return amount>0;
  }
  const index=from[kind].findIndex(sameThing(kind,key));
  if(index<0)return false;
  to[kind].push(...from[kind].splice(index,1));
  return true;
}
// Everything there is, one entry for each kind of thing.
function thingsIn(box){
  const list=[];
  for(const kind of ['shards','gold'])if(box[kind]>=1)list.push({kind,key:kind,amount:Math.floor(box[kind])});
  for(const kind of ['items','gear','cards'])for(const thing of box[kind]){
    const key=kind==='cards'?`${thing.id} ${thing.rank}`:thing;
    const known=list.find(other=>other.kind===kind&&other.key===key);
    if(known)known.amount++;
    else list.push({kind,key,thing,amount:1});
  }
  return list;
}
// The storage and the collection together: all that could come along.
// Some cards are only for one hero (`only`).
const packable=hero=>({...structuredClone(store()),cards:madeList().filter(({id})=>!hero||!CARDS[id].only||CARDS[id].only===hero)});
const isEmpty=box=>!thingsIn(box).length;
function packAll(from,pack){
  for(const {kind,key,amount} of thingsIn(from))
    for(let i=0;i<amount&&moveThing(from,pack,kind,key,packRoom(pack,kind));i++);
}

// Hands the pack to the run that just started. Whatever is not in the storage is left out.
function unpack(pack){
  const mine=freshStore(),{cards}=packable(classKey);
  for(const {kind,key,amount} of thingsIn(pack)){
    if(kind==='shards'||kind==='gold')moveThing(store(),mine,kind,key,Math.min(amount,packRoom(mine,kind)));
    else for(let i=0;i<amount;i++)moveThing(kind==='cards'?{cards}:store(),mine,kind,key,packRoom(mine,kind));
  }
  gcMeta.shards+=mine.shards;
  player.gold+=mine.gold;
  bag.push(...mine.items);
  deck.push(...mine.cards.map(card=>({...card,mine:true,ink:madeCards().ink?.[card.id]||0})));
  madeCards().last=mine.cards.map(({id})=>id);
  for(const id of mine.gear){
    campBoost[id]=(campBoost[id]||0)+1;
    if(id==='coat'){player.maxHp+=10;player.hp+=10;}
  }
  applyBoosts();
}
