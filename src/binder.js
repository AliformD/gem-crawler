'use strict';
// ═══════════════════════════════════════════════════════
//  CARD BINDER
// ═══════════════════════════════════════════════════════
// Every card of the game has a pocket of its own. A card the player never met shows its
// back, a met card its face, and an owned card its rank. A pocket opens to a close look
// with all ranks. isMet() and planHint() in workshop.js hold the rules.
// Nothing here touches the page while loading, so the tests can load it with the rules.
const PAGE_POCKETS=9;
const byRarity=(a,b)=>(a.rarity||0)-(b.rarity||0);
const PLACES_OF_CARDS=[
  ['heroes','warlord','Heroes',card=>card.hero],
  ['found','deck','Found on runs',card=>!card.hero&&!card.earn&&!card.boss&&!card.from&&!card.plan],
  ['earned','trophy','Achievements',card=>card.earn],
  ['drops','boss','Bosses and rare enemies',card=>card.boss||card.from],
  ['handmade','workshop','Village',card=>card.plan]
];
let binderTab='mine',binderPage=0,binderPick=null,binderRank=1;   // page counts single pages
let binderSearch='';

const ownRank=id=>CARDS[id].hero?(isMet(id)&&isHeroCardOpen(id,loadMeta(CARDS[id].hero))?keptOf('ranks',id,loadMeta(CARDS[id].hero))||1:0):madeRank(id);
const inkWaiting=id=>(CARDS[id].hero?keptOf('ink',id,loadMeta(CARDS[id].hero)):madeCards().ink?.[id])||0;
function binderCards(tab){
  if(tab==='mine')return Object.values(CARDS).filter(({id,hero})=>!hero&&madeRank(id))
    .sort((a,b)=>madeRank(b.id)-madeRank(a.id)||byRarity(b,a));
  const list=Object.values(CARDS).filter(PLACES_OF_CARDS.find(([id])=>id===tab)[3]);
  return tab==='heroes'||tab==='drops'?list:list.sort(byRarity);
}
// Card texts count the combo and Strength of the fight. The binder shows the plain card,
// without what it would do right now.
function plainly(read){
  const before=[combo,metaAtk];
  combo=metaAtk=0;
  hideNow=true;
  try{return read().replace(/ Now: .*?\.(?=\s|<|$)/g,'');}
  finally{[combo,metaAtk]=before;hideNow=false;}
}

// ── FINDING A CARD ───────────────────────────────────
// Every word has to be somewhere in the name, the rules or the kind of card. Cards with the
// words in their name come first. Only when nothing fits, a name with a typo counts too.
const typoRoom=word=>word.length>5?2:word.length>2?1:0;
function typos(word,other){
  let row=Array.from({length:other.length+1},(_,i)=>i);
  for(let i=1;i<=word.length;i++){
    const next=[i];
    for(let j=1;j<=other.length;j++)next[j]=Math.min(row[j]+1,next[j-1]+1,row[j-1]+(word[i-1]!==other[j-1]));
    row=next;
  }
  // The end of a long name may still be missing.
  return Math.min(...row.slice(Math.max(1,word.length-1)));
}
function findCards(text,cards){
  const words=text.toLowerCase().split(/\s+/).filter(Boolean);
  const all=cards.map(card=>{
    const {id,kind,hero,boss,name}=CARDS[card.id];
    return {card,name:name.toLowerCase(),rules:`${name} ${kind} ${hero?CLASSES[hero].name:''} ${boss?'boss':''} ${plainly(()=>cardWords(newCard(id,card.rank||1)))}`.replace(/<.*?>/g,'').toLowerCase()};
  });
  const has=part=>all.filter(one=>words.every(word=>one[part].includes(word)));
  const named=has('name'),found=[...named,...has('rules').filter(one=>!named.includes(one))];
  return (found.length?found:all.filter(({name})=>words.every(word=>name.split(' ').some(other=>typos(word,other)<=typoRoom(word))))).map(({card})=>card);
}
const shownCards=()=>binderSearch.trim()?findCards(binderSearch,Object.values(CARDS).filter(({id})=>isMet(id))):binderCards(binderTab);

const narrowBinder=()=>matchMedia('(max-width:820px)').matches;
const pagesShown=()=>narrowBinder()?1:2;
const pageCount=()=>Math.max(noOwnMade()?2:1,Math.ceil(shownCards().length/PAGE_POCKETS));
// Only the simple cards that everyone has: the second page tells how to get more.
const madeOwn=()=>binderCards('mine').some(card=>!card.starter);
const noOwnMade=()=>!binderSearch.trim()&&binderTab==='mine'&&!madeOwn();

// ── POCKETS ──────────────────────────────────────────
// Where to find it, as short as it fits in a pocket.
function shortHint(id){
  const {earn,from,boss,hero,plan}=CARDS[id];
  if(hero)return `Unlock the ${CLASSES[hero].name}`;
  if(earn)return allAchievements().find(item=>item.id===earn).desc;
  return from||boss||plan?planHint(id):'';
}
const cardBack=id=>`<span class="card-back">${shortHint(id)?`<small>${shortHint(id)}</small>`:'<b>?</b>'}</span>`;
function pocketHtml(card){
  if(!card)return '<span class="pocket bare"></span>';
  const {id,name,kind}=card,met=isMet(id),rank=ownRank(id);
  const label=met?`${name}, ${rank?`rank ${rank}`:'not yours yet'}`:`Unknown card. ${shortHint(id)}`;
  return `<button type="button" class="pocket ${!met?'unknown':rank?'own':'seen'}" data-pocket="${id}" data-rank="${rank}" aria-label="${label}">
    ${met?plainly(()=>`<span class="deck-card" data-kind="${kind}" data-frame="${cardFrame(card)}">${cardTop(newCard(id,rank||1))}${rankStars({rank})}</span>`):cardBack(id)}
    ${met&&!rank&&hasPlan(id)?`<span class="has-plan" data-tip="You have the blueprint">${art('blueprint')}</span>`:''}</button>`;
}
function pageHtml(cards,number){
  const list=cards.slice(number*PAGE_POCKETS,(number+1)*PAGE_POCKETS);
  while(list.length<PAGE_POCKETS)list.push(null);
  return `<div class="binder-page">${list.map(pocketHtml).join('')}</div>`;
}

// ── A CLOSE LOOK ─────────────────────────────────────
function wayForward(id,rank){
  const {hero,opens}=CARDS[id];
  if(hero&&!rank)return `Beat World ${opens} with the ${CLASSES[hero].name} to get this card.`;
  if(hero)return rank<MAX_RANK?'Upgrade it with Arcane Ink at a campsite.':'';
  if(!rank)return hasPlan(id)?'You have the blueprint. Make this card in the Card Workshop to keep it.':planHint(id)+'.';
  if(rank<VILLAGE_RANK)return 'Improve it in the Card Workshop, or bring it on a run and use Arcane Ink at a campsite.';
  return rank<MAX_RANK?'Bring it on a run and use Arcane Ink at a campsite.':'';
}
function closeLook(id){
  const {name,kind,hero}=CARDS[id];
  const back='<button type="button" class="look-back" data-look="close">Back to the page</button>';
  if(!isMet(id))return `<div class="look-big">${cardBack(id)}</div>
    <div class="look-side"><h3>Unknown card</h3><p>${hero?shortHint(id):planHint(id)}.</p>${back}</div>`.replace('..','.');
  const rank=ownRank(id),big=newCard(id,binderRank);
  const steps=Array.from({length:MAX_RANK},(_,index)=>{
    const card={...newCard(id,index+1),mine:true};
    const price=index&&index+1>rank?inkPrice({...card,rank:index}):0,paid=index===rank?inkWaiting(id):0;
    return `<button type="button" class="look-rank${index+1===rank?' now':index+1<rank?' done':''}" data-rank-of="${index+1}" aria-pressed="${index+1===binderRank}">
      ${rankStars(card)}<span class="look-does">${plainly(()=>cardSymbols(card)+lastSign(card))}</span>
      <small>${plainly(()=>`${cardCost(card)} mana`)}${index+1===rank?' · <b>Yours</b>':price?` · ${art('ink')} ${paid?`${paid} / `:''}${price} ink`:''}</small></button>`;}).join('');
  const canGo=!hero&&!daily&&hasPlan(id)&&rank<VILLAGE_RANK&&bestLevel('workshop')>0;
  const step=wayForward(id,rank);
  return `<div class="look-big" data-own="${rank>=binderRank}">${plainly(()=>`<span class="deck-card" data-kind="${kind}" data-frame="${cardFrame(CARDS[id])}">${cardFace(big)}</span>`)}</div>
    <div class="look-side"><h3>${name}</h3><p class="look-from">${hero?`${CLASSES[hero].name} card`:rank?'Your card':'Not yours yet'}</p>
      <p class="look-words">${plainly(()=>cardWords(big))}</p>
      <div class="look-ranks">${steps}</div>${step?`<p>${step}</p>`:''}${hero?'':isFoil(id)?`<p class="foil-test">${art('foil')} Foil: adds ${FOIL_COMBO} to your combo when you play it.</p>`:`<p class="look-foil">Foil challenge</p>${foilBar(id)}`}
      <div class="look-actions">${canGo?'<button type="button" class="main" data-look="workshop">Open the Card Workshop</button>':''}${back}</div></div>`;
}

// What to do before there is a card of one's own making.
function firstCardNote(){
  const built=bestLevel('workshop')>0,site=!built&&buildSite('workshop'),work=shopWork().length;
  const step=(done,text)=>`<li class="${done?'done':''}">${text}</li>`;
  return `<section class="binder-note"><i class="note-art paint-workshop-1"></i><h3>Make more cards</h3>
    <p>They are yours for good, and you can bring them on your runs.</p>
    <ol>${step(built,site?`The Card Workshop will be ready in ${daysText(site.left||postPlan(site,site.crew.map(workerById)).rows)}`:'Build the Card Workshop in your village')}
      ${step(built&&work,'Pick a blueprint there')}${step(built&&work,'Send a worker to make the card')}</ol>
    ${daily?'':`<button type="button" data-look="${built?'workshop':'village'}">${built?'Open the Card Workshop':'Go to the village'}</button>`}</section>`;
}

// ── THE BOOK ─────────────────────────────────────────
function renderBinder(turn=0){
  const box=menuElement('binder-menu'),shown=pagesShown(),pages=pageCount();
  binderPage=Math.min(binderPage,pages-1);
  binderPage-=binderPage%shown;
  const all=Object.keys(CARDS);
  menuElement('binder-count').innerHTML=`<span>Yours <b>${all.filter(ownRank).length}</b></span><span>Met <b>${all.filter(isMet).length} / ${all.length}</b></span>`;
  menuElement('binder-tabs').innerHTML=[['mine','star','My cards'],...PLACES_OF_CARDS].map(([id,icon,name])=>{
    const list=binderCards(id);
    return `<button type="button" role="tab" data-part="${id}" aria-selected="${id===binderTab&&!binderSearch.trim()}">${art(icon)}<span>${name}<small>${id==='mine'?list.length:`${list.filter(card=>isMet(card.id)).length} / ${list.length}`}</small></span></button>`;}).join('');
  const cards=shownCards(),place=menuElement('binder-pages');
  place.innerHTML=Array.from({length:shown},(_,i)=>pageHtml(cards,binderPage+i)).join('<i class="binder-rings" aria-hidden="true"></i>')
    +(noOwnMade()&&binderPage+shown>1?firstCardNote():'')+(cards.length||!binderSearch.trim()?'':'<section class="binder-note no-card"><h3>No card found</h3></section>');
  place.className=turn>0?'turn-next':turn<0?'turn-back':'';
  const last=Math.min(pages,binderPage+shown);
  menuElement('binder-page').textContent=`${binderPage+1===last?`Page ${last}`:`Pages ${binderPage+1} and ${last}`} of ${pages}`;
  menuElement('binder-prev').disabled=!binderPage;
  menuElement('binder-next').disabled=binderPage+shown>=pages;
  const look=menuElement('binder-card');
  look.hidden=!binderPick;
  look.innerHTML=binderPick?closeLook(binderPick):'';
  box.classList.toggle('looking',!!binderPick);
  place.inert=!!binderPick;   // the page behind the card can't be reached
}
function turnPage(step){
  const to=binderPage+step*pagesShown();
  if(binderPick||to<0||to>=pageCount())return;
  binderPage=to;
  playSound('click');
  renderBinder(step);
  if(document.activeElement===document.body||document.activeElement.disabled)
    menuElement(step>0?'binder-prev':'binder-next').focus();
}
function closePocket(){
  const id=binderPick;
  binderPick=null;
  renderBinder();
  menuElement('binder-pages').querySelector(`[data-pocket="${id}"]`)?.focus();
}
function pressBinder(event){
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const {part,pocket,rankOf,look}=button.dataset;
  if(button.id==='binder-prev'||button.id==='binder-next'){turnPage(button.id==='binder-next'?1:-1);return;}
  if(part){clearSearch();binderTab=part;binderPage=0;binderPick=null;}
  else if(pocket){binderPick=pocket;binderRank=ownRank(pocket)||1;}
  else if(rankOf)binderRank=Number(rankOf);
  else if(look==='close'){playSound('click');closePocket();return;}
  else if(look==='workshop'){
    const id=binderPick;
    menuElement('binder-menu').close();
    if(!menuElement('camp-menu').open)showCamp();
    showWorkshop(id);
    return;
  }
  else if(look==='village'){
    menuElement('binder-menu').close();
    if(!campBox.open)showCamp();
    openPage('village');
    return;
  }else return;
  playSound('click');
  renderBinder();
  // Everything was drawn again, so keyboard and controller players are put back.
  const box=menuElement('binder-menu');
  box.querySelector(part?`[data-part=${part}]`:rankOf?`[data-rank-of="${rankOf}"]`:'.look-back')?.focus({preventScroll:true});
}
function clearSearch(){binderSearch=menuElement('binder-search').value='';}
function showBinder(){
  const box=menuElement('binder-menu');
  if(!box.dataset.ready){
    box.dataset.ready='yes';
    box.addEventListener('click',pressBinder);
    // Escape or B goes back to the page first.
    box.addEventListener('cancel',event=>{if(binderPick){event.preventDefault();closePocket();}});
    const search=menuElement('binder-search');
    search.addEventListener('input',()=>{binderSearch=search.value;binderPage=0;binderPick=null;renderBinder();});
    // Escape empties the box before it closes the book.
    search.addEventListener('keydown',event=>{if(event.key==='Escape'&&search.value){event.preventDefault();clearSearch();renderBinder();}});
    let from=null;
    const pages=menuElement('binder-pages');
    pages.addEventListener('touchstart',event=>{from=event.touches[0].clientX;},{passive:true});
    pages.addEventListener('touchend',event=>{
      const moved=event.changedTouches[0].clientX-from;
      if(Math.abs(moved)>60)turnPage(moved<0?1:-1);
    },{passive:true});
    matchMedia('(max-width:820px)').addEventListener('change',()=>{if(box.open)renderBinder();});
  }
  clearSearch();
  binderTab=madeOwn()?'mine':'heroes';
  binderPage=0;
  binderPick=null;
  renderBinder();
  if(!box.open)box.showModal();
}
