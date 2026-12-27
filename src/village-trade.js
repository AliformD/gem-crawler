'use strict';
// ═══════════════════════════════════════════════════════
//  THE MARKET STALL ON SCREEN
// ═══════════════════════════════════════════════════════
// The trader's crates stand on the stall and the player's own in the cart. A tap on a
// crate lays some of it on the scales, a tap on the scales puts it back.
const tradeMenu=menuElement('trade-menu');
const TRADE_STEPS=[1,10,50];
const PILE=5;                    // the most pieces drawn in a crate
let tradeTown=null,tradeDeal={},tradeBy=10,tradeThanks=false;

// Who stands behind the stall. face is a cell of faces.webp until every trader has a picture.
const TRADERS={
  millbrook:{name:'Hanne',face:3,hello:'Fresh from the fields. What do you need?'},
  stonehollow:{name:'Borin',face:4,hello:'Good stone, honest weight.'},
  fernwick:{name:'Sylva',face:5,hello:'The forest was kind this week.'},
  saltmere:{name:'Old Brine',face:6,hello:'Come closer, the catch is in.'},
  emberfall:{name:'Vulka',face:15,hello:'Mind the sparks. Everything here is hot.'}
};
const capital=text=>text[0].toUpperCase()+text.slice(1);
const traderFace=id=>faceArt({name:'',look:TRADERS[id].face});
// The trader talks about whatever matters most right now.
function traderSays(id){
  const {rush}=tradeState().towns[id];
  if(tradeThanks)return 'A pleasure doing business!';
  if(rush)return rush.push>0?`Our barns are bursting with ${goodLabel(rush.key)}. Take some, please!`:`We are running out of ${goodLabel(rush.key)}. I pay well for it.`;
  const cheap=TRADE_GOODS.find(key=>isCheap(id,key,GREAT_DEAL)),dear=TRADE_GOODS.find(key=>inStock(key)>=10&&paysWell(id,key,GREAT_DEAL));
  return cheap?`I have a good price on ${goodLabel(cheap)} today.`:dear?`I could really use your ${goodLabel(dear)}.`:TRADERS[id].hello;
}
function townSign(id){
  const {name,hall}=NEIGHBORS[id],open=isNeighborOpen(id),news=open?bargains(id).length:0;
  return `<button type="button" class="town-sign" ${open?`role="tab" data-town="${id}" aria-selected="${id===tradeTown}"`:'disabled'}>
    <i class="town-face town-${id}">${open?'':art('lock')}</i><span><strong>${name}</strong>${open?'':`<small>Great Hall ${ROMAN[hall]}</small>`}</span>
    ${news?`<b class="news" aria-label="${news} good deal${news>1?'s':''}">${news}</b>`:''}</button>`;
}

// ── CRATES ───────────────────────────────────────────
// How many the next tap moves, and what it adds to the price. A tap against what is
// already on the scales takes that back first.
function nextStep(key,way){
  const now=tradeDeal[key]||0,most=way>0?canBuy(tradeTown,key):canSell(tradeTown,key);
  if(now*way<0)return {amount:Math.min(tradeBy,Math.abs(now)),undo:true};
  const amount=Math.max(0,Math.min(tradeBy,most-Math.abs(now)));
  const price=count=>loadPrice(tradeTown,key,count,way<0);
  return {amount,gold:price(Math.abs(now)+amount)-price(Math.abs(now))};
}
function changeDeal(key,way){
  const {amount}=nextStep(key,way);
  tradeDeal[key]=(tradeDeal[key]||0)+amount*way;
}
function pileHtml(key,share){
  const count=share>0?Math.max(1,Math.min(PILE,Math.round(share*PILE))):0;
  return `<span class="crate-box" data-crate="${count?key:'empty'}" data-count="${count}">${`<i class="piece">${stockArt(key)}</i>`.repeat(count)}</span>`;
}
function crateHtml(key,way){
  const step=nextStep(key,way),now=(tradeDeal[key]||0)*way,name=goodLabel(key),mine=way<0;
  // What lies on the scales is no longer in the crate.
  const left=(mine?inStock(key):canBuy(tradeTown,key))-Math.max(0,now);
  const share=mine?left/(2*normalStock(key)):left/(MOST_STOCK*normalStock(key));
  const rate=step.gold/step.amount/WORTH[key],good=mine?rate>=1+GOOD_DEAL:rate<=1-GOOD_DEAL;
  const why=mine&&left<1?'None left':mine?'They have enough':'Sold out';
  const tag=step.undo?`<small>Put back</small>`:step.amount?`${step.amount<tradeBy?`<small>${step.amount}×</small>`:''}${stockArt('gold')}${mine?Math.floor(step.gold):Math.ceil(step.gold)}`:`<small>${why}</small>`;
  return `<button type="button" class="crate${now>0?' on':''}" data-${mine?'sell':'buy'}-good="${key}" ${step.amount?'':'disabled'} aria-label="${mine?'Sell':'Buy'} ${step.amount} ${name}">
    ${pileHtml(key,share)}${good&&!step.undo?`<b class="ribbon">${mine?'Pays well':'Bargain'}</b>`:''}
    <strong>${capital(key==='ore'?'ore':CAMP_COLORS[key]||name)}</strong><span class="left">${left}</span><span class="tag">${tag}</span></button>`;
}

// ── THE SCALES ───────────────────────────────────────
function tableHtml(){
  const {gold}=dealValue(tradeTown,tradeDeal),problem=dealProblem(tradeTown,tradeDeal);
  const some=Object.values(tradeDeal).some(Boolean);
  const pan=(title,way)=>{
    const here=Object.entries(tradeDeal).filter(([,amount])=>amount*way>0),many=here.length>3;
    const goods=here.map(([key,amount])=>
      `<button type="button" data-back-good="${key}" aria-label="Put ${goodLabel(key)} back">${stockArt(key)}<b>${Math.abs(amount)}</b></button>`).join('');
    const coins=gold*way>0?`<span class="coins">${stockArt('gold')}<b>${Math.abs(gold)}</b></span>`:'';
    return `<div class="pan${many?' many':''}"><h4>${title}</h4><div>${goods}${coins}</div></div>`;
  };
  return `${pan('You give',-1)}<div class="deal-buttons"><button type="button" id="trade-go" ${problem?'disabled':''}>${some&&problem?problem:'Trade'}</button>
    <button type="button" id="trade-clear" ${some?'':'disabled'}>Clear</button></div>${pan('You get',1)}`;
}
function renderTrade(){
  menuElement('trade-gold').innerHTML=`${stockArt('gold')}<b>${Math.floor(store().gold)}</b>`;
  menuElement('trade-towns').innerHTML=Object.keys(NEIGHBORS).map(townSign).join('');
  menuElement('trade-keeper').innerHTML=`<div class="trader trader-${tradeTown}">${traderFace(tradeTown)}</div><strong class="trader-name">${TRADERS[tradeTown].name}</strong><p class="speech" role="status">${traderSays(tradeTown)}</p>`;
  menuElement('stall-name').textContent=NEIGHBORS[tradeTown].name;
  menuElement('trade-stall').innerHTML=TRADE_GOODS.map(key=>crateHtml(key,1)).join('');
  menuElement('trade-cart').innerHTML=TRADE_GOODS.map(key=>crateHtml(key,-1)).join('');
  menuElement('trade-steps').innerHTML=`<span>Each tap</span>${TRADE_STEPS.map(step=>`<button type="button" data-step="${step}" aria-pressed="${step===tradeBy}">${step}</button>`).join('')}`;
  menuElement('trade-table').innerHTML=tableHtml();
}
function showTrade(){
  const open=openNeighbors();
  if(!open.length)return;
  if(!open.includes(tradeTown))tradeTown=open[0];
  tradeDeal={};
  tradeThanks=false;
  renderTrade();
  if(!tradeMenu.open)tradeMenu.showModal();
}
tradeMenu.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const {town,buyGood,sellGood,backGood,step}=button.dataset;
  let sound='click',again;
  tradeThanks=false;
  if(town){tradeTown=town;tradeDeal={};again=`[data-town="${town}"]`;}
  else if(step){tradeBy=Number(step);again=`[data-step="${step}"]`;}
  else if(buyGood){changeDeal(buyGood,1);sound='guard';again=`[data-buy-good="${buyGood}"]`;}
  else if(sellGood){changeDeal(sellGood,-1);sound='guard';again=`[data-sell-good="${sellGood}"]`;}
  else if(backGood){changeDeal(backGood,tradeDeal[backGood]>0?-1:1);again=`[data-back-good="${backGood}"]`;}
  else if(button.id==='trade-clear')tradeDeal={};
  else if(button.id==='trade-go'){
    if(!makeDeal(tradeTown,tradeDeal))return;
    tradeDeal={};
    tradeThanks=true;
    sound='gold';
    campChanged();
  }else return;
  playSound(sound);
  renderTrade();
  // Everything is drawn again, so keyboard and controller players are put back.
  (again&&tradeMenu.querySelector(again+':enabled')||tradeMenu.querySelector('.crate:enabled'))?.focus({preventScroll:true});
};
