'use strict';
// ═══════════════════════════════════════════════════════
//  A BIG ORDER ON SCREEN
// ═══════════════════════════════════════════════════════
// The trader who sent it stands beside a big letter with the crates they ask for.
const orderMenu=menuElement('order-menu');
let orderThanks='',orderTown='';
function orderReward({kind,amount,color,size}){
  const key=kind==='gems'?gemKey(color,size):kind;
  const name=kind==='gems'?gemText(amount,key):kind==='ink'?`${amount} Arcane Ink`:kind==='rainbow'?amount>1?`${amount} rainbow gems`:'a rainbow gem':kind==='card'?'a new blueprint':materialText(amount,kind);
  return `<span>${stockArt(kind==='card'?'blueprint':key)}<b>${name}</b></span>`;
}
function renderOrder(){
  const order=orderNow(),town=orderTown=order?.town||orderTown||openNeighbors()[0]||'millbrook';
  menuElement('order-keeper').innerHTML=`<i class="trader trader-${town}"></i><strong class="trader-name">${TRADERS[town].name}</strong>`;
  menuElement('order-letter').innerHTML=!order
    ?`<h3>${orderThanks?'Thank you!':'No order right now'}</h3><p>${orderThanks?`You got ${orderThanks}.`:'Another one will come soon.'}</p>`
    :`<h3>${NEIGHBORS[town].name} needs your help</h3><p class="order-left">${art('time')} ${daysText(order.left)} left</p>
      <div class="order-goods">${Object.entries(order.want).map(([key,amount])=>{
        const have=inStock(key),share=Math.min(1,have/amount);
        return `<div class="order-good${have>=amount?' full':''}"><i data-crate="${GEMS[key]?.color||key}"></i>${key in GEMS?`<span class="order-gem">${stockArt(key)}</span>`:''}
          <strong>${Math.min(have,amount)} / ${amount}</strong><small>${goodName(key)}</small><span class="order-bar"><i style="width:${share*100}%"></i></span></div>`;}).join('')}</div>
      <div class="order-pay"><h4>You get</h4>${orderReward(order.pay)}<span>${stockArt('gold')}<b>${order.gold} gold</b></span></div>
      <button type="button" id="order-go" ${orderFull(order)?'':'disabled'}>${orderFull(order)?'Send it all':'Not enough goods yet'}</button>`;
}
function showOrder(){
  orderThanks='';
  renderOrder();
  if(!orderMenu.open)orderMenu.showModal();
}
orderMenu.addEventListener('click',event=>{
  if(!event.target.closest('#order-go:enabled'))return;
  orderThanks=fillOrder();
  if(!orderThanks)return;
  playSound('gold');
  campChanged();
  renderOrder();
  menuElement('order-close').focus();
});
