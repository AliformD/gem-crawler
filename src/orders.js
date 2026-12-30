'use strict';
// ═══════════════════════════════════════════════════════
//  BIG ORDERS FROM THE NEIGHBORS
// ═══════════════════════════════════════════════════════
// Now and then a neighbor asks for a huge pile of goods by a certain day and pays with
// something rare. One order at a time. camp().order holds it:
//   town, want {good: amount}, left (steps), pay (a gain like the wilds have), gold
const ORDER_HALL=3;              // the Great Hall level that brings the first one
const ORDER_DAYS=[26,36],ORDER_REST=[5,9];   // steps to fill one, and between two
const ORDER_SIZE=26,ORDER_GROWS=1.95;        // worth in gold: size × hall ^ grows
const ORDER_GOLD=.25;            // and gold on top, as a part of the worth
const ORDER_GEMS=.3;             // how often gems are a part of it
// hall is the level that adds a reward, weight how often it comes.
const ORDER_PAY=[
  {hall:3,weight:3,pay:{kind:'gems',size:3,amount:1}},
  {hall:3,weight:3,pay:{kind:'ink',amount:3}},
  {hall:3,weight:3,pay:{kind:'card',amount:1}},
  {hall:5,weight:2,pay:{kind:'gems',size:3,amount:3}},
  {hall:5,weight:2,pay:{kind:'ink',amount:6}},
  {hall:6,weight:3,pay:{kind:'rainbow',amount:1}},
  {hall:6,weight:2,pay:{kind:'seal',amount:5}},
  {hall:8,weight:3,pay:{kind:'rainbow',amount:2}}
];
const orderNow=()=>camp().order??null;
const orderFull=order=>Object.entries(order.want).every(([key,amount])=>inStock(key)>=amount);
// Nice to read numbers: 47 becomes 45, 1234 becomes 1250.
const roundOrder=amount=>{const step=amount<100?5:amount<500?10:50;return Math.max(5,Math.round(amount/step)*step);};
function newOrder(place){
  const hall=place.built.hall,town=pickOne(openNeighbors()),{short}=NEIGHBORS[town];
  const worth=ORDER_SIZE*hall**ORDER_GROWS*(.85+Math.random()*.3);
  // What they are short of comes first. The rest are basic goods.
  const goods=[...new Set([...shuffle(short.filter(key=>key in GOODS)),...shuffle(['food','wood','stone','hides'])])].slice(0,2+(Math.random()<.5));
  const want=Object.fromEntries(goods.map(key=>[key,roundOrder(worth/goods.length/GOOD_WORTH[key]*(key==='ore'?.5:1))]));
  if(Math.random()<ORDER_GEMS){
    const color=short.find(key=>key in CAMP_COLORS)||'R',size=hall>=6?2:1;
    want[gemKey(color,size)]=size>1?hall-3:4*hall;
  }
  const {pay}=pickOne(ORDER_PAY.filter(({hall:from})=>from<=hall&&from>=hall-4).flatMap(entry=>Array(entry.weight).fill(entry)));
  const color=pay.kind==='gems'?{color:pickOne(Object.keys(CAMP_COLORS))}:{};
  return {town,want,left:between(...ORDER_DAYS),pay:{...pay,...color},gold:roundOrder(worth*ORDER_GOLD)};
}
function orderStep(place,news=[]){
  if(place.built.hall<ORDER_HALL||!openNeighbors().length)return;
  if(place.order){
    if(--place.order.left>0)return;
    news.push(`${NEIGHBORS[place.order.town].name} could not wait any longer for its order.`);
    place.order=null;
    place.orderRest=between(...ORDER_REST);
    return;
  }
  place.orderRest=(place.orderRest??2)-1;
  if(place.orderRest>0)return;
  place.order=newOrder(place);
  news.push(`${NEIGHBORS[place.order.town].name} sent you a big order.`);
}
villageClocks.push(orderStep);
// Hands everything over. Returns what came back, or an empty string.
function fillOrder(){
  const place=camp(),{order}=place;
  if(!order||!orderFull(order))return '';
  pay(order.want);
  store().gold+=order.gold;
  const {kind,amount}=order.pay;
  let got;
  if(kind==='ink'||kind==='rainbow'){
    for(let i=0;i<amount;i++)payOut({kind,amount:1});
    got=kind==='ink'?`${amount} Arcane Ink`:amount>1?`${amount} rainbow gems`:'a rainbow gem';
  }else if(kind in MATERIALS){addStock(kind,amount);got=materialText(amount,kind);}
  else got=payOut(order.pay);
  count('bigOrders');
  place.order=null;
  place.orderRest=between(...ORDER_REST);
  return `${got} and ${order.gold} gold`;
}
