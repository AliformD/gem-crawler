'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE STORAGE ON SCREEN
// ═══════════════════════════════════════════════════════
// One window with two uses: packing for a new run, and looking at the storage
// from the village.
const storeMenu=menuElement('store-menu');
let packing=null;   // {hero, left, pack, start} while a new run is being packed

function thingLook({kind,key,thing}){
  if(kind==='shards')return {name:'Shards',desc:packing?`For the ${CLASSES[packing.hero].name}'s upgrades.`:'For hero upgrades.',face:stockArt('shards')};
  if(kind==='gold')return {name:'Gold',desc:'Spend it in shops.',face:stockArt('gold')};
  if(kind==='gear')return {name:GEAR[key].name,desc:GEAR[key].text,face:key in CAMP_COLORS||PAINTED.includes(key)?stockArt(key):art(key)};
  const item=ITEMS[thing];
  return {name:item.name,desc:item.desc(),face:itemArt(item)};
}
function thingHtml(entry,from){
  const {kind,key,amount,thing}=entry;
  const blocked=!packing||from==='left'&&packRoom(packing.pack,kind)<=0;
  const data=`data-from="${from}" data-kind-of="${kind}" data-key="${key}" ${blocked?'disabled':''}`;
  const many=amount>1||kind==='gold'||kind==='shards'?`<b class="thing-count">${amount}</b>`:'';
  if(kind==='cards')return `<button type="button" class="thing thing-card" ${data} aria-label="${CARDS[thing.id].name}">
    <span class="deck-card" data-kind="${CARDS[thing.id].kind}" data-frame="${cardFrame(CARDS[thing.id])}">${cardFace(thing)}</span>${many}</button>`;
  const {name,desc,face}=thingLook(entry);
  const tile=kind==='items'?`class="thing-face bag-item" data-item="${key}"`:'class="thing-face"';
  return `<button type="button" class="thing" ${data}><span ${tile}>${face}</span><span class="thing-text"><strong>${name}</strong><small>${desc}</small></span>${many}</button>`;
}
function shelfHtml(title,box,from,empty){
  const things=thingsIn(box);
  const part=(list,kind)=>list.length?`<div class="shelf ${kind}">${list.map(entry=>thingHtml(entry,from)).join('')}</div>`:'';
  return `<section class="store-shelf" data-shelf="${from}"><h3>${title}</h3>
    ${things.length?part(things.filter(({kind})=>kind!=='cards'),'things')+part(things.filter(({kind})=>kind==='cards'),'cards'):`<p class="shelf-empty">${empty}</p>`}</section>`;
}
function limitsHtml(pack){
  const limits=[['items','Items',pack.items.length,packItems()],['cards','Cards',pack.cards.length,cardSlots()],['gold','Gold',pack.gold,PACK_GOLD]];
  return limits.map(([,name,now,most])=>`<span class="${now>=most?'full':''}">${name} <b>${now} / ${most}</b></span>`).join('');
}
function renderStore(){
  storeMenu.classList.toggle('packing',!!packing);
  menuElement('store-heading').textContent=packing?'Pack for your run':'Storage';
  menuElement('store-note').textContent=packing?`${homeShare()>.5?'Two thirds':'Half'} of the items you don't use come back, and a quarter of your gold. Gear is used up.`:
    profile.run?'🔒 Locked until your run ends':'';
  menuElement('pack-limits').innerHTML=packing?limitsHtml(packing.pack):'';
  // Drawing the shelves again must not scroll them back to the top.
  const body=menuElement('store-body'),shelves=()=>[body,...body.querySelectorAll('.store-shelf')];
  const scrolled=shelves().map(shelf=>shelf.scrollTop);
  body.innerHTML=packing
    ?shelfHtml('In storage',packing.left,'left','Nothing left.')+shelfHtml('Coming with you',packing.pack,'pack','Pick things from your storage.')
    :shelfHtml('In storage',packable(),'left','Nothing yet. Send your workers out.');
  shelves().forEach((shelf,index)=>{shelf.scrollTop=scrolled[index]||0;});
  for(const id of ['pack-all','pack-start'])menuElement(id).hidden=!packing;
  if(packing)menuElement('pack-start').textContent=isEmpty(packing.pack)?'Start with nothing':'Start run';
}
function showStore(){
  packing=null;
  renderStore();
  storeMenu.showModal();
}

// Starts a run, after asking what to bring if there is anything to bring.
// `ready` runs first, to close the screen the player came from.
function packRun(hero,number,seed,ready=()=>{}){
  const start=pack=>{ready();startGame(hero,number,seed,'',pack);};
  if(isEmpty(packable(hero))){start();return;}
  packing={hero,left:packable(hero),pack:freshStore(),start};
  // The cards from last time are ready to go again.
  for(const {id,rank} of packing.left.cards.filter(card=>madeCards().last.includes(card.id)))
    moveThing(packing.left,packing.pack,'cards',`${id} ${rank}`,packRoom(packing.pack,'cards'));
  renderStore();
  storeMenu.showModal();
}
menuElement('store-body').onclick=event=>{
  const button=event.target.closest('.thing');
  if(!packing||!button||button.disabled)return;
  const {from,kindOf,key}=button.dataset;
  const {left,pack}=packing;
  const moved=from==='left'?moveThing(left,pack,kindOf,key,packRoom(pack,kindOf)):moveThing(pack,left,kindOf,key);
  if(!moved)return;
  playSound('click');
  renderStore();
  // Keyboard players stay where they were, even when that thing is gone.
  const same=[...storeMenu.querySelectorAll('.thing:enabled')].find(other=>other.dataset.from===from&&other.dataset.key===key);
  (same||storeMenu.querySelector(`[data-from=${from}]:enabled`)||menuElement('pack-start')).focus({preventScroll:true});
};
menuElement('pack-all').onclick=()=>{
  packAll(packing.left,packing.pack);
  playSound('click');
  renderStore();
};
menuElement('pack-start').onclick=()=>{
  const {start,pack}=packing;
  storeMenu.close();
  start(pack);
};
storeMenu.addEventListener('close',()=>{packing=null;});
