'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE STORAGE ON SCREEN
// ═══════════════════════════════════════════════════════
// One window with two uses: packing for a new run, and looking at the storage from the
// village. What stays home is on the left: the storage and the Card Binder. What comes along
// is on the right: the bag and the deck. A press moves one thing across.
const storeMenu=menuElement('store-menu');
// While a new run is being packed: {hero, number, all, left, pack, start}. `all` never changes,
// so everything keeps its place on the shelf, also when it has moved to the other side.
let packing=null;

// ── ONE THING ────────────────────────────────────────
function thingLook({kind,key}){
  if(kind==='shards')return {name:'Shards',desc:packing?`For the ${CLASSES[packing.hero].name}'s upgrades.`:'For hero upgrades.',face:stockArt('shards')};
  if(kind==='gold')return {name:'Gold',desc:'Spend it in shops.',face:'<i class="gold-chest"></i>'};
  if(kind==='gear')return {name:GEAR[key].name,desc:`${GEAR[key].text}${packing?' For this run.':''}`,face:key in CAMP_COLORS||PAINTED.includes(key)?stockArt(key):art(key)};
  const item=ITEMS[key];
  return {name:item.name,desc:item.desc(),face:`<span class="bag-item" data-item="${key}">${itemArt(item)}</span>`};
}
// What every thing that can be pressed or read carries: where it is, and what the line below says.
const thingData=(from,kind,key,say)=>`data-from="${from}" data-kind-of="${kind}" data-key="${key}" data-say="${escapeText(say)}"`;
function thingHtml(entry,from,amount=entry.amount){
  const {kind,key}=entry,{name,desc,face}=thingLook(entry);
  const count=amount>1||kind==='gold'||kind==='shards'?`<b class="thing-count">${amount.toLocaleString()}</b>`:'';
  return `<button type="button" class="thing${amount?'':' gone'}" ${thingData(from,kind,key,`${name}|${desc}`)} ${amount?'':'disabled'} aria-label="${name}${amount>1?`, ${amount}`:''}">
    <span class="thing-face">${face}</span>${count}<strong>${name}</strong></button>`;
}
const cardKey=({id,rank})=>`${id} ${rank}`;
const cardSay=card=>`${CARDS[card.id].name}|${plainly(()=>cardWords(card)).replace(/<.*?>/g,'')}`;
// The line below the boxes has the words, so the card itself needs no tip.
const packCard=card=>plainly(()=>`<span class="pack-card thing-face"><span class="deck-card" data-kind="${CARDS[card.id].kind}" data-frame="${cardFrame(CARDS[card.id])}">${cardFace(card).replace(/ data-tip="[^"]*"/,'')}</span></span>`);
const cardHtml=(card,from)=>`<button type="button" class="thing-card" ${thingData(from,'cards',cardKey(card),cardSay(card))} aria-label="${CARDS[card.id].name}">${packCard(card)}</button>`;

// ── THE FOUR BOXES ───────────────────────────────────
// The hero's own cards always come along.
const deckSize=()=>heroCards(packing.hero).length+packing.pack.cards.length;
const cardsMissing=()=>deckLeast(packing.number)-deckSize();
const goldStep=50;

function renderShelf(){
  const all=packing?packing.all:packable(),left=packing?.left||all;
  const things=thingsIn(all).filter(({kind})=>kind!=='cards');
  const amountLeft=({kind,key,amount})=>!packing?amount:typeof left[kind]==='number'?Math.floor(left[kind]):left[kind].filter(other=>other===key).length;
  menuElement('store-things').innerHTML=things.map(entry=>thingHtml(entry,'left',amountLeft(entry))).join('')
    ||'<p class="shelf-empty">Nothing yet. Send your workers out.</p>';
}
function renderPockets(){
  const {cards}=packing?packing.all:packable(),search=menuElement('store-search');
  search.hidden=cards.length<=6;
  const shown=search.value.trim()?findCards(search.value,cards):cards;
  const stays=card=>!packing||packing.left.cards.some(sameThing('cards',cardKey(card)));
  menuElement('store-pockets').innerHTML=shown.map(card=>`<div class="card-pocket">${stays(card)?cardHtml(card,'left')
    :`<p>${CARDS[card.id].name}<small>In your deck</small></p>`}</div>`).join('')||'<p class="shelf-empty">No card found</p>';
}
function renderPack(){
  const {pack,all,hero}=packing;
  const empty=(count,html)=>Array.from({length:Math.max(0,count)},(_,index)=>html(index)).join('');
  menuElement('pack-slots').innerHTML=pack.items.map(key=>`<span class="bag-slot">${thingHtml({kind:'items',key,amount:1},'pack')}</span>`).join('')
    +empty(packItems()-pack.items.length,()=>'<span class="bag-slot"></span>');
  const gold=Math.floor(all.gold);
  menuElement('pack-extras').innerHTML=(gold?`<label class="pack-purse">${stockArt('gold')}<output>${pack.gold}</output>
      <input type="range" id="pack-gold" min="0" max="100" value="${pack.gold/gold*100}" aria-label="Gold to bring"></label>`:'')
    +thingsIn({...pack,gold:0,items:[],cards:[]}).map(entry=>thingHtml(entry,'pack')).join('')
    +(all.items.length||gold?`<p>What you don't use: ${homeShare()>.5?'two thirds':'half'} of the items and a quarter of the gold come back.</p>`:'');
  const missing=cardsMissing();
  menuElement('pack-size').textContent=missing>0?`${deckSize()} of at least ${deckLeast(packing.number)} cards`:`${deckSize()} cards`;
  menuElement('pack-cards').innerHTML=heroCards(hero).map(id=>{
    const card=newCard(id,keptOf('ranks',id,loadMeta(hero))||1);
    return `<div class="thing-card own" tabindex="0" ${thingData('hero','hero',id,cardSay(card))}>${packCard(card)}</div>`;}).join('')
    +pack.cards.map(card=>cardHtml(card,'pack')).join('')
    +empty(cardSlots()-pack.cards.length,index=>`<span class="card-slot${index<missing?' needed':''}"></span>`);
  menuElement('pack-start').disabled=missing>0;
  menuElement('pack-start').textContent=missing>0?`Pick ${missing} more card${missing>1?'s':''}`:'Start run';
}
function say(text=''){
  const [name,...rest]=text.split('|');
  menuElement('store-look').innerHTML=name?`<strong>${escapeText(name)}</strong> ${escapeText(rest.join('|'))}`:'';
}
function renderStore(){
  storeMenu.classList.toggle('packing',!!packing);
  menuElement('store-heading').textContent=packing?'Pack for your run':'Storage';
  menuElement('store-note').textContent=packing?`${CLASSES[packing.hero].name} · ${WORLDS[packing.number].name}`:profile.run?'🔒 Locked until your run ends':'';
  menuElement('pack-start').hidden=!packing;
  renderShelf();
  renderPockets();
  if(packing)renderPack();
}
function openStore(){
  menuElement('store-search').value='';
  say();
  renderStore();
  storeMenu.showModal();
  for(const id of ['store-things','store-pockets','pack-cards','store-body'])menuElement(id).scrollTop=0;
  // A search box that is picked first would open the keyboard of a phone.
  (packing&&!menuElement('pack-start').disabled?menuElement('pack-start'):storeMenu.querySelector('.store-actions button')).focus();
}
function showStore(){
  packing=null;
  openStore();
}

// Starts a run, after asking what to bring if there is anything to bring.
// `ready` runs first, to close the screen the player came from.
function packRun(hero,number,seed,ready=()=>{}){
  const start=pack=>{ready();startGame(hero,number,seed,'',pack);};
  packing={hero,number,all:packable(hero),left:packable(hero),pack:freshStore(),start};
  // The cards from last time are ready to go again.
  for(const card of packing.left.cards.filter(card=>madeCards().last.includes(card.id)))
    moveThing(packing.left,packing.pack,'cards',cardKey(card),packRoom(packing.pack,'cards'));
  // Simple cards fill the deck up to the smallest size.
  for(const card of packing.left.cards.filter(({id})=>CARDS[id].starter))
    if(cardsMissing()>0)moveThing(packing.left,packing.pack,'cards',cardKey(card),packRoom(packing.pack,'cards'));
  // With only the simple cards there is nothing to choose yet.
  const {left,pack}=packing;
  if(cardsMissing()<=0&&!thingsIn(left).length&&thingsIn(pack).every(({kind,thing})=>kind==='cards'&&CARDS[thing.id].starter)){
    packing=null;
    start(pack);
    return;
  }
  openStore();
}

// ── MOVING THINGS ACROSS ─────────────────────────────
const FLIGHT=420;
const thingAt=(from,kind,key)=>[...storeMenu.querySelectorAll(`[data-from=${from}]`)].filter(({dataset})=>dataset.kindOf===kind&&dataset.key===key).at(-1);
// Draws everything again and lets the pictures fly from where they were to where they are now.
// `moves` lists [thing on the old side, the side it goes to].
function renderMoved(moves){
  const flights=calmScreen()?[]:moves.map(([element,to])=>{
    const face=element.querySelector('.thing-face');
    return {face:face.cloneNode(true),from:boxOnPage(face),to,kind:element.dataset.kindOf,key:element.dataset.key};
  });
  renderStore();
  for(const {face,from,to,kind,key} of flights){
    const target=kind==='gold'&&to==='pack'?storeMenu.querySelector('.pack-purse .painted,.pack-purse .goods'):thingAt(to,kind,key)?.querySelector('.thing-face');
    if(!target)continue;   // a search may hide its place
    const end=boxOnPage(target),flyer=document.createElement('div');
    flyer.className='flyer';
    flyer.style.left=from.x+'px';
    flyer.style.top=from.y+'px';
    if(kind!=='cards')face.style.cssText=`width:${from.width}px;height:${from.height}px`;
    flyer.append(face);
    storeMenu.append(flyer);
    if(kind!=='gold')target.style.visibility='hidden';
    const x=end.x-from.x,y=end.y-from.y,size=end.width/from.width;
    flyer.animate([{transform:'none'},{transform:`translate(${x*.5}px,${y*.5-36}px) scale(${(1+size)/2*1.1})`,offset:.5},{transform:`translate(${x}px,${y}px) scale(${size})`}],
      {duration:FLIGHT,easing:'ease-in-out'}).finished.catch(()=>{}).then(()=>{flyer.remove();target.style.visibility='';});
  }
}
// A full deck still takes a better card: the last simple card makes room for it.
const spareSimple=()=>packing.pack.cards.findLast(({id})=>CARDS[id].starter);
function noRoom(kind){
  const box=menuElement(kind==='cards'?'pack-cards':'pack-slots');
  say(kind==='cards'?'Your deck is full|Put a card back first.':'Your bag is full|Put something back first.');
  box.classList.remove('full');
  void box.offsetWidth;   // starts the shake again
  box.classList.add('full');
}
menuElement('store-body').onclick=event=>{
  const button=event.target.closest('[data-key]');
  if(!button||button.disabled)return;
  const {from,kindOf:kind,key,say:words}=button.dataset;
  say(words);
  if(from==='hero')say(`${words.split('|')[0]}|Always comes along.`);
  if(!packing||from==='hero')return;
  const {left,pack}=packing,moves=[[button,from==='left'?'pack':'left']];
  if(from==='left'){
    if(packRoom(pack,kind)<=0){
      const simple=kind==='cards'&&!CARDS[key.split(' ')[0]].starter&&spareSimple();
      if(!simple){noRoom(kind);return;}
      moves.push([thingAt('pack','cards',cardKey(simple)),'left']);
      moveThing(pack,left,'cards',cardKey(simple));
    }
    moveThing(left,pack,kind,key,kind==='gold'?goldStep:packRoom(pack,kind));
  }else moveThing(pack,left,kind,key);
  playSound('click');
  renderMoved(moves);
  // Keyboard players stay where they were, even when that thing is gone.
  const next=thingAt(from,kind,key);
  (next&&!next.disabled?next:storeMenu.querySelector(`[data-from=${from}]:enabled`)||menuElement('pack-start')).focus({preventScroll:true});
  say(words);
};
// Only the numbers change while the slider moves, so it is not taken out of the player's hand.
menuElement('store-body').addEventListener('input',event=>{
  if(event.target.id==='store-search'){renderPockets();return;}
  if(event.target.id!=='pack-gold')return;
  const {all,left,pack}=packing,share=Number(event.target.value)/100,most=Math.floor(all.gold);
  pack.gold=share===1?most:Math.min(most,Math.round(most*share/5)*5);
  left.gold=all.gold-pack.gold;
  event.target.previousElementSibling.textContent=pack.gold;
  renderShelf();
});
menuElement('store-search').addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!event.target.value)return;
  event.preventDefault();   // empties the box before it closes the window
  event.target.value='';
  renderPockets();
});
for(const type of ['pointerover','focusin'])menuElement('store-body').addEventListener(type,event=>{
  const thing=event.pointerType!=='touch'&&event.target.closest('[data-say]');
  if(thing)say(thing.dataset.say);
});
menuElement('pack-start').onclick=()=>{
  const {start,pack}=packing;
  storeMenu.close();
  start(pack);
};
storeMenu.addEventListener('close',()=>{packing=null;});
