'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: THE JEWELER'S GEM TABLE
// ═══════════════════════════════════════════════════════
// Pick a color to see what can be done with it. "rainbow" is the last choice.
let gemColor='R';
const gemSizes=color=>color==='rainbow'?['rainbow']:GEM_SIZES.map(size=>gemKey(color,size));
const colorChoices=()=>[...Object.keys(CAMP_COLORS),...(buildingLevel('prospector')>=COMBINE_LEVEL[3]||inStock('rainbow')?['rainbow']:[])];

function combineHtml(key){
  const level=COMBINE_LEVEL[GEMS[key].size-1],most=canCombine(key);
  const name=GEMS[key].name;
  if(buildingLevel('prospector')<level)return `<div class="combine locked">${stockArt(key)}<span>${art('lock')} Jeweler level ${level}</span></div>`;
  return `<div class="combine"><span class="combine-parts">${priceTag(combinePrice(key))}</span><i class="combine-to" aria-hidden="true">→</i>${stockArt(key)}
    <button type="button" data-combine="${key}" data-times="1" ${most?'':'disabled'} aria-label="Make 1 ${name}">Make 1</button>
    <button type="button" data-combine="${key}" data-times="${most}" ${most>1?'':'disabled'} aria-label="Make ${most} ${name}s">All${most>1?` (${most})`:''}</button></div>`;
}
function gemTable(){
  if(!colorChoices().includes(gemColor))gemColor='R';
  const tabs=colorChoices().map(color=>`<button type="button" data-gem-color="${color}" aria-pressed="${color===gemColor}" aria-label="${color==='rainbow'?'rainbow':CAMP_COLORS[color]} gems">${stockArt(color)}</button>`).join('');
  const owned=gemSizes(gemColor).map(key=>`<span class="${inStock(key)?'':'none'}">${stockArt(key)}<b>${inStock(key)}</b><small>${GEMS[key].size===1?'small':GEMS[key].name.split(' ')[0]}</small></span>`).join('');
  return `<div class="gem-table"><div class="gem-tabs">${tabs}</div><div class="gem-owned">${owned}</div>
    ${gemSizes(gemColor).filter(key=>GEMS[key].size>1).map(combineHtml).join('')}</div>`;
}
function gemOrders(key){
  const level=buildingLevel('prospector');
  const fits=order=>gemColor==='rainbow'?order.cost?.().rainbow||order.gear==='rainbow_setting':(order.color||order.for)===gemColor||order.card&&Object.keys(order.cost()).some(key=>GEMS[key]?.color===gemColor);
  return Object.keys(ORDERS).filter(id=>ORDERS[id].at==='prospector'&&(ORDERS[id].level||1)<=level&&fits(ORDERS[id])).map(id=>orderHtml(id,key)).join('');
}

campBox.addEventListener('click',event=>{
  const button=event.target.closest('[data-gem-color],[data-combine]');
  if(!button||button.disabled)return;
  const {gemColor:color,combine,times}=button.dataset;
  if(color)gemColor=color;
  const made=combine&&combineGems(combine,Number(times));
  campChanged(color?'click':made&&'gold');
  // Drawing the card again must not lose the place of keyboard and controller players.
  const again=color?`[data-gem-color="${color}"]`:`[data-combine="${combine}"]:enabled`;
  (campBox.querySelector(again)||campBox.querySelector(`[data-gem-color="${gemColor}"]`))?.focus({preventScroll:true});
});
