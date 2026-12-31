'use strict';
// ═══════════════════════════════════════════════════════
//  CARD WORKSHOP ON SCREEN
// ═══════════════════════════════════════════════════════
// One window over the village: pick a card or the Card Case, then a worker.
const workshopMenu=menuElement('workshop-menu');
let shopTab='plans',shopPick=null,shopWorker=null;   // shopPick is a card id or 'cardcase'

const workFor=pick=>pick==='cardcase'?caseWork():shopTab==='foils'?foilWork(pick):cardWork(pick);
const caseDone=()=>cardCase()>=MOST_CASES;
const rankDone=id=>madeRank(id)>=VILLAGE_RANK;
const canMake=pick=>!inTheWorks(workFor(pick))&&(pick==='cardcase'?!caseDone():shopTab==='foils'||!rankDone(pick))&&!orderProblem(workFor(pick).order,workFor(pick));
// What can be made comes first, then what costs least.
function shopCards(tab){
  // The foils that are closest to done come first.
  if(tab==='foils'){
    const near=id=>foilCount(id)/foilTest(id).goal;
    return makeable().filter(({id})=>madeRank(id)&&!madeCards().foils?.includes(id)).sort((a,b)=>near(b.id)-near(a.id)||a.rarity-b.rarity||a.name.localeCompare(b.name));
  }
  const list=makeable().filter(({id})=>tab==='made'?madeRank(id):!madeRank(id)&&hasPlan(id));
  return list.map(card=>[canMake(card.id),card])
    .sort((a,b)=>b[0]-a[0]||a[1].rarity-b[1].rarity||a[1].name.localeCompare(b[1].name)).map(([,card])=>card);
}
const materialTags=()=>[...Object.keys(MATERIALS),...Object.keys(camp().gems)].map(key=>
  `<span class="${inStock(key)?'':'none'}" data-tip="${goodName(key)[0].toUpperCase()+goodName(key).slice(1)}">${stockArt(key)}<b>${inStock(key)}</b></span>`).join('');

function shopTile({id}){
  const card=newCard(id,madeRank(id)||1);
  return `<button type="button" class="shop-tile${shopPick===id?' picked':''}${canMake(id)?' ready':''}" data-pick="${id}" aria-label="${CARDS[id].name}">
    <span class="deck-card" data-kind="${CARDS[id].kind}" data-frame="${cardFrame(CARDS[id])}">${cardFace(card)}</span>
    ${shopTab==='foils'?foilReady(id)?`<span class="shop-price">${priceTag(foilCost(id))}</span>`:`<small>${foilCount(id)} / ${foilTest(id).goal}</small>`:madeRank(id)>=VILLAGE_RANK?'<small>Best rank</small>':`<span class="shop-price">${priceTag(cardRecipe(id))}</span>`}</button>`;
}
function workerPicker(work){
  // Whoever is best at it stands first.
  const {skill}=postRules(work),fit=worker=>(placeProblem(worker,work)?0:10)+(worker.skills[skill]||0);
  const free=camp().workers.filter(freeWorker).sort((a,b)=>fit(b)-fit(a));
  if(!free.some(worker=>worker.id===shopWorker))
    shopWorker=free[0]?.id??null;
  if(!free.length)return '<p class="need">Every worker is busy.</p>';
  return `<div class="shop-workers">${free.map(worker=>{
    const problem=placeProblem(worker,work);
    return `<button type="button" data-worker-for="${worker.id}" aria-pressed="${worker.id===shopWorker}" class="${problem?'blocked':''}">
      <span class="worker-face">${faceArt(worker)}</span><span><strong>${worker.name}</strong><small>${problem||(worker.skills[skill]?`${RANK_NAMES[worker.skills[skill]]} at ${SKILLS[skill].name.toLowerCase()}`:'Can help')}</small></span></button>`;}).join('')}</div>`;
}
function startHtml(work,label){
  const rules=postRules(work),worker=()=>workerById(shopWorker);
  const pickHtml=workerPicker(work);
  const problem=inTheWorks(work)?'Already being made':camp().sites[work.key]?(workshops().length>1?'Both workshops are busy':'The workshop is busy'):orderProblem(work.order,work)||(shopWorker===null?'No free worker':placeProblem(worker(),work));
  return `${planFacts(postPlan(work,shopWorker===null?[]:[worker()]),rules)}${skillFacts(rules)}
    <p class="facts">${priceTag(ORDERS[work.order].cost(work))}</p>${pickHtml}
    <button type="button" class="go" id="workshop-go" ${problem?'disabled':''}>${problem||`${label} ${worker().name}`}</button>`;
}
function pickHtml(){
  if(!shopPick)return '<p class="shop-empty">Pick a card.</p>';
  if(shopPick==='cardcase'){
    const now=cardSlots();
    return `<h3>${painted('cardcase')} Card Case</h3><p>You can bring ${now} card${now>1?'s':''} on a run.${caseDone()?'':` The next case holds ${now+1}.`}</p>
      ${caseDone()?'':startHtml(caseWork(),'Start with')}`;
  }
  const id=shopPick,rank=madeRank(id),{name}=CARDS[id];
  if(shopTab==='foils')return `<h3>Foil ${name}</h3><p>A foil card adds ${FOIL_COMBO} to your combo each time you play it. Every copy you find is foil too.</p>
    ${foilBar(id)}${foilReady(id)?startHtml(foilWork(id),'Make with'):''}`;
  const next=newCard(id,Math.min(VILLAGE_RANK,rank+1));
  return `<h3>${name}</h3>${rank?`<p><b>Rank ${rank}</b> ${cardSymbols(newCard(id,rank))} <small>(${cardCost(newCard(id,rank))} mana)</small></p>`:''}
    ${rankDone(id)?'<p>This card has the best rank the village can make.</p>'
      :`<p><b>Rank ${rank+1}</b> ${cardSymbols(next)}${lastSign(next)} <small>(${cardCost(next)} mana)</small></p>${startHtml(cardWork(id),rank?'Improve with':'Make with')}`}`;
}
function renderWorkshop(){
  const cards=menuElement('workshop-cards'),scrolled=cards.scrollTop;
  menuElement('workshop-stock').innerHTML=materialTags();
  for(const tab of workshopMenu.querySelectorAll('[data-made]')){
    const names={plans:'Blueprints',made:'My cards',foils:'Foils'};
    tab.setAttribute('aria-selected',String(tab.dataset.made===shopTab));
    tab.textContent=`${names[tab.dataset.made]} (${shopCards(tab.dataset.made).length})`;
  }
  menuElement('workshop-now').innerHTML=shopWork().map(site=>`<span>${art('time')} ${site.crew.map(id=>workerById(id).name).join(' and ')}: <b>${postRules(site).name}</b>${site.left?`, ${daysText(site.left)} left`:', starts with your next step on the map'}</span>`).join(' ');
  const list=shopCards(shopTab);
  cards.innerHTML=`<button type="button" class="shop-case${shopPick==='cardcase'?' picked':''}${canMake('cardcase')?' ready':''}" data-pick="cardcase">${painted('cardcase')}<span><strong>Card Case</strong><small>Cards you can bring on a run</small></span><b>${cardSlots()} / ${MOST_CASES+3}</b></button>
    ${list.length?`<div class="shop-grid">${list.map(shopTile).join('')}</div>`:`<p class="shop-empty">${{plans:'You have made every card you have a blueprint for.',made:'No cards yet. Make one from a blueprint.',foils:'Make a card first. Then its foil challenge shows up here.'}[shopTab]}</p>`}`;
  cards.scrollTop=scrolled;
  menuElement('workshop-pick').innerHTML=pickHtml();
  menuElement('workshop-pick').classList.toggle('empty',!shopPick);
}
// `pick` is a card id, when the player came from that card in the binder.
function showWorkshop(pick=null){
  shopTab=pick&&madeRank(pick)||!shopCards('plans').length?'made':'plans';
  shopPick=pick;
  renderWorkshop();
  if(!workshopMenu.open)workshopMenu.showModal();
  if(pick)workshopMenu.querySelector('.picked')?.scrollIntoView({block:'nearest'});
}
workshopMenu.onclick=event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const {made,pick,workerFor}=button.dataset;
  let sound='click';
  if(made){shopTab=made;shopPick=null;menuElement('workshop-cards').scrollTop=0;}
  else if(pick){
    if(shopPick!==pick)shopWorker=null;   // the best worker for this one
    shopPick=pick;
  }
  else if(workerFor)shopWorker=Number(workerFor);
  else if(button.id==='workshop-go'){
    if(!startCardWork(workFor(shopPick),shopWorker))return;
    sound='guard';
    shopWorker=null;
    campChanged();
  }else return;
  playSound(sound);
  renderWorkshop();
  // The list is drawn again, so keyboard and controller players are put back.
  const same=pick?`[data-pick="${pick}"]`:workerFor?`[data-worker-for="${workerFor}"]`:made?`[data-made=${made}]`:'[data-pick].picked';
  workshopMenu.querySelector(same)?.focus({preventScroll:true});
  // On a phone the details take part of the list's room.
  if(pick)workshopMenu.querySelector('.picked')?.scrollIntoView({block:'nearest'});
};
