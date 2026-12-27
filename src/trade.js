'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: TRADING WITH THE NEIGHBORS
// ═══════════════════════════════════════════════════════
// Every neighbor has a stock of each good. 1 is the normal amount, 0 is nothing
// left and 2 is a full barn. A full barn makes a good cheap and an empty one makes
// it dear, both when the neighbor sells and when they buy. So every trade moves the
// price against the player, and time slowly brings the stock back.

// What one of each good is worth in gold when nothing special is going on.
const TRADE_GOODS=[...Object.keys(GOODS),...Object.keys(CAMP_COLORS)];
const WORTH=Object.fromEntries(TRADE_GOODS.map(key=>[key,GOOD_WORTH[key in GEMS?'gems':key]]));
const PLENTY=1.35,SHORT=.6;      // where the stock settles for what they have much or little of
// hall is the Great Hall level that opens the way to a neighbor.
const NEIGHBORS={
  millbrook:{name:'Millbrook',hall:1,about:'Farmers and millers',plenty:['food','wood','G'],short:['stone','ore','P']},
  stonehollow:{name:'Stonehollow',hall:3,about:'Miners in the hills',plenty:['stone','ore','R'],short:['food','wood','B']},
  fernwick:{name:'Fernwick',hall:5,about:'Hunters of the deep forest',plenty:['hides','wood','P'],short:['ore','food','Y']},
  saltmere:{name:'Saltmere',hall:7,about:'Fishers by the sea',plenty:['food','B','Y'],short:['hides','stone','R']},
  emberfall:{name:'Emberfall',hall:9,about:'Smiths below the volcano',plenty:['ore','stone','R'],short:['wood','hides','G']}
};
const MOST_STOCK=2;
const PRICE_SWING=1.6;           // how many times the usual price an empty barn asks
const MARGIN=[0,.25,.2];         // what the neighbor keeps on every trade, by Market level
const RETURN_SPEED=.06,WOBBLE=.05;
const TIDE_MOST=.25,TIDE_STEP=.03;   // slow changes that every neighbor feels
const RUSH_CHANCE=.05,RUSH_STEPS=[6,10],RUSH_PUSH=.9;
const GOOD_DEAL=.05,GREAT_DEAL=.15;   // this much better than usual is good, or worth telling the player about

const isNeighborOpen=id=>buildingLevel('market')>0&&buildingLevel('hall')>=NEIGHBORS[id].hall;
const openNeighbors=()=>Object.keys(NEIGHBORS).filter(isNeighborOpen);
// The normal amount of a good, in gold. It grows with the Great Hall about as fast as
// building prices do.
const STOCK_GOLD=60,STOCK_MORE=12;
const normalStock=key=>Math.round((STOCK_GOLD+STOCK_MORE*buildingLevel('hall')**2)/WORTH[key]);
const limitStock=level=>Math.min(MOST_STOCK,Math.max(0,level));
const restLevel=(id,key)=>NEIGHBORS[id].plenty.includes(key)?PLENTY:NEIGHBORS[id].short.includes(key)?SHORT:1;

// ── THE STATE OF THE MARKET ──────────────────────────
function tradeState(place=camp()){
  const state=place.trade??={tide:{},towns:{}};
  for(const key of TRADE_GOODS)state.tide[key]??=0;
  for(const id in NEIGHBORS){
    const town=state.towns[id]??={stock:{},rush:null};
    for(const key of TRADE_GOODS)town.stock[key]??=limitStock(restLevel(id,key)+(Math.random()-.5)*.3);
  }
  return state;
}
// One step of time: stocks return to normal, and now and then something happens.
function tradeStep(place){
  if(!place.built.market)return;
  const {tide,towns}=tradeState(place);
  for(const key of TRADE_GOODS)tide[key]=Math.min(TIDE_MOST,Math.max(-TIDE_MOST,tide[key]+(Math.random()-.5)*2*TIDE_STEP));
  for(const id in NEIGHBORS){
    const town=towns[id];
    if(town.rush&&--town.rush.left<=0)town.rush=null;
    if(!town.rush&&Math.random()<RUSH_CHANCE)
      town.rush={key:pickOne(TRADE_GOODS),push:Math.random()<.5?RUSH_PUSH:-RUSH_PUSH,left:between(...RUSH_STEPS)};
    for(const key of TRADE_GOODS){
      const rush=town.rush?.key===key?town.rush.push:0;
      const goal=limitStock(restLevel(id,key)+tide[key]+rush);
      // News travels fast, so a rush shows in the price much sooner.
      const speed=rush?.35:RETURN_SPEED;
      town.stock[key]=limitStock(town.stock[key]+(goal-town.stock[key])*speed+(Math.random()-.5)*2*WOBBLE);
    }
  }
}
villageClocks.push(tradeStep);

// ── PRICES ───────────────────────────────────────────
const stockLevel=(id,key)=>tradeState().towns[id].stock[key];
const margin=()=>MARGIN[Math.min(buildingLevel('market'),MARGIN.length-1)];
const stockPrice=(key,level)=>WORTH[key]*PRICE_SWING**(1-level);
// How many the neighbor can still sell, and how many they still have room for.
const canBuy=(id,key)=>Math.floor(stockLevel(id,key)*normalStock(key)+1e-6);
const canSell=(id,key)=>Math.min(inStock(key),Math.floor((MOST_STOCK-stockLevel(id,key))*normalStock(key)+1e-6));
// The price of a whole load. Each piece changes the price of the next one. A piece
// costs the same on its way out as on its way in, so only the margin is left
// between buying and selling, and trading back and forth always loses.
function loadPrice(id,key,amount,selling){
  const normal=normalStock(key),level=stockLevel(id,key);
  let sum=0;
  for(let i=0;i<amount;i++)sum+=stockPrice(key,level+(selling?i+.5:-i-.5)/normal);
  return sum*(selling?1-margin():1+margin());
}
// How the next piece compares with the usual worth: .8 is a fifth cheaper.
const buyRate=(id,key)=>loadPrice(id,key,1,false)/WORTH[key];
const sellRate=(id,key)=>loadPrice(id,key,1,true)/WORTH[key];
const isCheap=(id,key,by=GOOD_DEAL)=>canBuy(id,key)>0&&buyRate(id,key)<=1-by;
const paysWell=(id,key,by=GOOD_DEAL)=>sellRate(id,key)>=1+by;

// ── A DEAL ───────────────────────────────────────────
// A deal holds how many of each good change hands: above 0 the player gets them,
// below 0 the player gives them. Gold fills the gap.
function dealValue(id,deal){
  let get=0,give=0;
  for(const [key,amount] of Object.entries(deal)){
    if(amount>0)get+=loadPrice(id,key,amount,false);
    else if(amount<0)give+=loadPrice(id,key,-amount,true);
  }
  // Rounded once, and never in favor of splitting a deal into small ones.
  const gold=Math.floor(give-get+1e-6);
  return {get:Math.round(get),give:Math.round(give),gold};
}
// Why this deal can't be made, or an empty string.
function dealProblem(id,deal){
  const entries=Object.entries(deal).filter(([,amount])=>amount);
  if(!isNeighborOpen(id))return 'The road is closed';
  if(!entries.length)return 'Pick what to trade';
  for(const [key,amount] of entries){
    if(!Number.isInteger(amount)||!WORTH[key])return 'Pick what to trade';
    if(amount>0&&amount>canBuy(id,key))return `${NEIGHBORS[id].name} has no more ${goodLabel(key)}`;
    if(-amount>inStock(key))return `Not enough ${goodLabel(key)}`;
    if(-amount>canSell(id,key))return `${NEIGHBORS[id].name} has no room for more ${goodLabel(key)}`;
  }
  const {gold}=dealValue(id,deal);
  return gold<0&&Math.floor(store().gold)<-gold?'Not enough gold':'';
}
function makeDeal(id,deal){
  if(dealProblem(id,deal))return false;
  const {gold}=dealValue(id,deal),{stock}=tradeState().towns[id];
  for(const [key,amount] of Object.entries(deal)){
    if(!amount)continue;
    addStock(key,amount);
    stock[key]=limitStock(stock[key]-amount/normalStock(key));
  }
  store().gold+=gold;
  return true;
}
const goodLabel=key=>key in GEMS?GEMS[key].name+'s':GOODS[key].toLowerCase();

// ── WHAT IS WORTH A LOOK ─────────────────────────────
// Something they pay well for only counts when the village has some of it.
const bargains=id=>TRADE_GOODS.filter(key=>isCheap(id,key,GREAT_DEAL)||inStock(key)>=10&&paysWell(id,key,GREAT_DEAL));
const tradeNews=()=>openNeighbors().reduce((sum,id)=>sum+bargains(id).length,0);
