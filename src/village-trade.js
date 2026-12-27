'use strict';
// ═══════════════════════════════════════════════════════
//  TRADING ON SCREEN
// ═══════════════════════════════════════════════════════
// Pick a neighbor, set what to get and what to give, and look at the scales below.
const tradeMenu=menuElement('trade-menu');
const TRADE_STEPS=[1,10,50];
let tradeTown=null,tradeDeal={},tradeBy=10;

const priceOf=(rate,key)=>Math.round(rate*WORTH[key]*10);
const rateTone=(rate,selling)=>{const gain=selling?rate-1:1-rate;return gain>=GOOD_DEAL?'good':gain<-.4?'bad':'';};
const stockWord=level=>level>=1.6?'Full barns':level>=1.2?'Plenty':level>.75?'Enough':level>.3?'Little':'Almost none';
const capital=text=>text[0].toUpperCase()+text.slice(1);
const mostGive=key=>canSell(tradeTown,key);
const mostGet=key=>canBuy(tradeTown,key);

function townTab(id){
  const {name,hall}=NEIGHBORS[id],news=isNeighborOpen(id)?bargains(id).length:0;
  if(!isNeighborOpen(id))return `<button type="button" disabled>${art('lock')}<span><strong>${name}</strong><small>Great Hall ${ROMAN[hall]}</small></span></button>`;
  return `<button type="button" role="tab" data-town="${id}" aria-selected="${id===tradeTown}"><i class="town-face town-${id}"></i><span><strong>${name}</strong>${news?`<small class="deal">${news} <span>good deal${news>1?'s':''}</span></small>`:''}</span></button>`;
}
// What is going on in this village right now.
function townNews(id){
  const {rush}=tradeState().towns[id];
  if(!rush)return NEIGHBORS[id].about+'.';
  return rush.push>0?`${NEIGHBORS[id].name} has far more ${goodLabel(rush.key)} than it needs.`:`${NEIGHBORS[id].name} is running out of ${goodLabel(rush.key)}.`;
}
function goodRow(key){
  const id=tradeTown,amount=tradeDeal[key]||0,level=stockLevel(id,key),name=goodLabel(key);
  const buy=buyRate(id,key),sell=sellRate(id,key),empty=!mostGet(key),full=level>=MOST_STOCK-.01;
  const price=(rate,selling,none)=>`<span class="rate ${none?'none':rateTone(rate,selling)}"><small>${selling?'They pay':'They ask'}</small>${none?'–':`${stockArt('gold')}${priceOf(rate,key)}`}</span>`;
  return `<div class="trade-row${amount?' on':''}" data-good="${key}">
    <span class="trade-good">${stockArt(key)}<span><strong>${capital(name)}</strong><small>You have ${inStock(key)}</small></span></span>
    <span class="barn" title="${mostGet(key)} for sale"><u><i style="width:${level/MOST_STOCK*100}%"></i></u><small>${stockWord(level)}</small></span>
    ${price(sell,true,full)}
    <span class="trade-amount"><button type="button" data-less="${key}" ${amount>-mostGive(key)?'':'disabled'} aria-label="Sell ${name}">Sell</button>
      <output>${amount?`<small>${amount>0?'Buying':'Selling'}</small>${Math.abs(amount)}`:'0'}</output>
      <button type="button" data-more="${key}" ${amount<mostGet(key)?'':'disabled'} aria-label="Buy ${name}">Buy</button></span>
    ${price(buy,false,empty)}</div>`;
}
function dealHtml(){
  const {get,give,gold}=dealValue(tradeTown,tradeDeal),problem=dealProblem(tradeTown,tradeDeal);
  const side=sign=>Object.entries(tradeDeal).filter(([,amount])=>amount*sign>0).map(([key,amount])=>`<span class="price">${stockArt(key)}${Math.abs(amount)}</span>`).join('');
  const coins=sign=>gold*sign>0?`<span class="price">${stockArt('gold')}${Math.abs(gold)}</span>`:'';
  const pan=(title,goods,worth)=>`<div class="pan"><h3>${title}</h3><p>${goods||'<span class="nothing">Nothing yet</span>'}</p>${worth?`<small>Worth ${worth} gold</small>`:''}</div>`;
  const some=Object.values(tradeDeal).some(Boolean);
  return `${pan('You give',side(-1)+coins(-1),give)}${pan('You get',side(1)+coins(1),get)}
    <div class="deal-buttons"><button type="button" data-clear ${some?'':'disabled'}>Clear</button><button type="button" class="main" id="trade-go" ${problem?'disabled':''}>${problem||'Trade'}</button></div>`;
}
function renderTrade(){
  const list=menuElement('trade-goods'),scrolled=list.scrollTop;
  menuElement('trade-gold').innerHTML=`${stockArt('gold')}<b>${Math.floor(store().gold)}</b>`;
  menuElement('trade-towns').innerHTML=Object.keys(NEIGHBORS).map(townTab).join('');
  menuElement('trade-news').textContent=townNews(tradeTown);
  menuElement('trade-steps').innerHTML=`<span>Prices for 10</span><span>Amount</span>${TRADE_STEPS.map(step=>`<button type="button" data-step="${step}" aria-pressed="${step===tradeBy}">${step}</button>`).join('')}`;
  list.innerHTML=TRADE_GOODS.map(goodRow).join('');
  list.scrollTop=scrolled;
  menuElement('trade-deal').innerHTML=dealHtml();
}
function showTrade(){
  const open=openNeighbors();
  if(!open.length)return;
  if(!open.includes(tradeTown))tradeTown=open[0];
  tradeDeal={};
  renderTrade();
  if(!tradeMenu.open)tradeMenu.showModal();
}
// Adds to a good and stops at what both sides have. Zero is always a stop, so
// nobody jumps from giving to getting.
function changeDeal(key,by){
  const now=tradeDeal[key]||0;
  let next=Math.min(mostGet(key),Math.max(-mostGive(key),now+by));
  if(now*next<0)next=0;
  tradeDeal[key]=next;
}
tradeMenu.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const {town,less,more,step,clear}=button.dataset;
  let sound='click';
  if(town){tradeTown=town;tradeDeal={};menuElement('trade-goods').scrollTop=0;}
  else if(step)tradeBy=Number(step);
  else if(less)changeDeal(less,-tradeBy);
  else if(more)changeDeal(more,tradeBy);
  else if(clear!==undefined)tradeDeal={};
  else if(button.id==='trade-go'){
    if(!makeDeal(tradeTown,tradeDeal))return;
    tradeDeal={};
    sound='gold';
    campChanged();
  }else return;
  playSound(sound);
  renderTrade();
  // Everything is drawn again, so keyboard and controller players are put back.
  const row=less||more,same=town?`[data-town="${town}"]`:step?`[data-step="${step}"]`:row?`[data-${less?'less':'more'}="${row}"]:enabled`:'[data-more]:enabled';
  (tradeMenu.querySelector(same)||tradeMenu.querySelector(`[data-good="${row}"] button:enabled`))?.focus({preventScroll:true});
};
