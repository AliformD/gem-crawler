'use strict';
// ═══════════════════════════════════════════════════════
//  HAND AND DECK SCREENS
// ═══════════════════════════════════════════════════════
const KIND_NAMES={attack:'Attack',guard:'Guard',heal:'Heal',board:'Board',trick:'Trick',lasting:'Lasting'};

function cardFace(card){
  const info=CARDS[card.id];
  return `<span class="card-cost" title="Mana">${cardCost(card)}</span>
    <span class="card-art" aria-hidden="true">${info.icon}</span>
    <span class="card-name">${info.name}${card.up?'+':''}</span>
    <span class="card-text">${cardText(card)}</span>
    <span class="card-kind">${info.hero?CLASSES[info.hero].name+' · ':''}${KIND_NAMES[info.kind]}</span>`;
}

const HAND_HELP='Cards cost mana, not moves. Your 4 hero cards come back every turn.';
let previewedCard=null;   // tapped once on a touch screen, waiting for a second tap
function setHandHint(card=previewedCard){
  const hint=document.getElementById('hand-hint');
  if(!hint)return;
  const reason=card&&cardBlocked(card);
  hint.textContent=card?`${CARDS[card.id].name}: ${cardText(card)}${reason?' ('+reason+')':''}`:HAND_HELP;
}

function renderHand(){
  const row=document.getElementById('hand');
  if(!row||!classData)return;
  // updateUI runs many times per match. Rebuilding only on a real change keeps
  // the card under the pointer or keyboard focus in place.
  const cards=[...classCards,...hand];
  const look=JSON.stringify([cards.map(card=>[card.id,card.up,card.used,cardCost(card),cardBlocked(card)]),
    drawPile.length,discardPile.length,lasting,metaAtk]);
  if(row.dataset.look===look)return;
  row.dataset.look=look;
  if(!cards.includes(previewedCard)||previewedCard.used)previewedCard=null;
  const focused=[...row.querySelectorAll('button')].indexOf(document.activeElement);
  row.innerHTML='';
  const groups=[['Hero cards',classCards],['Drawn cards',hand]];
  for(const [name,cards] of groups){
    const group=document.createElement('div');
    group.className='hand-group';
    group.setAttribute('aria-label',name);
    group.setAttribute('role','group');
    for(const card of cards)group.appendChild(handCard(card));
    row.appendChild(group);
  }
  const count=document.getElementById('pile-count');
  if(count)count.textContent=`Deck ${drawPile.length} · Used ${discardPile.length}`;
  const table=document.getElementById('in-play');
  if(table)table.innerHTML=Object.entries(lasting).map(([id,value])=>
    `<span title="${CARDS[id].text(value)}">${CARDS[id].icon} ${CARDS[id].name}</span>`).join('');
  setHandHint();
  if(focused>=0)row.querySelectorAll('button')[Math.min(focused,cards.length-1)]?.focus();
}
function handCard(card){
  const info=CARDS[card.id];
  const tile=document.createElement('button');
  const blocked=cardBlocked(card);
  tile.className='hand-card'+(card.used?' used':'')+(blocked?' blocked':'')+(card.fresh?' dealt':'')+(card===previewedCard?' preview':'');
  card.fresh=false;
  tile.dataset.kind=info.kind;
  tile.dataset.card=card.id;
  tile.setAttribute('aria-label',`${info.name}, ${cardCost(card)} mana. ${cardText(card)} ${blocked}`);
  tile.innerHTML=`<span class="card-cost">${cardCost(card)}</span><span class="card-art" aria-hidden="true">${info.icon}</span>
    <span class="card-name">${info.name}${card.up?'+':''}</span>`;
  tile.onmouseenter=tile.onfocus=()=>setHandHint(card);
  tile.onmouseleave=()=>setHandHint();
  let touch=false;
  tile.onpointerdown=event=>{touch=event.pointerType==='touch';};
  tile.onclick=()=>{
    // On a touch screen the first tap reads the card and the second plays it.
    if(touch&&previewedCard!==card){
      previewedCard=card;
      document.querySelectorAll('.hand-card.preview').forEach(other=>other.classList.remove('preview'));
      tile.classList.add('preview');
      setHandHint(card);
      return;
    }
    previewedCard=null;
    playCard(card);
  };
  return tile;
}

// ── DECK SCREEN ──────────────────────────────────────
// mode: 'view' from the map, 'sell' in a shop, 'upgrade' at a campsite.
function showDeckScreen(mode,onDone){
  const upgrade=mode==='upgrade';
  const titles={view:'Your Cards',sell:'Sell a Card',upgrade:'Upgrade a Card'};
  const texts={
    view:'Hero cards are always in your hand. The others are drawn during a fight.',
    sell:'A smaller deck shows you your best cards more often. Hero cards can\'t be sold.',
    upgrade:'Pick one card to make stronger for the rest of this run.'
  };
  const grid=openScreen({mode:'deck',scene:upgrade?'rest':mode==='sell'?'shop':'deck',
    title:titles[mode],text:texts[mode],button:'Back'});
  afterDeck=onDone;
  const cards=mode==='sell'?deck:[...classCards,...deck].filter(card=>!upgrade||!card.up);
  if(!cards.length)screenText(mode==='sell'?'You have no cards left to sell.':'Every card is already upgraded.');
  for(const card of cards){
    const after={...card,up:true};
    const sale=CARD_SALE[CARDS[card.id].rarity]+(card.up?4:0);
    const tile=offerCard({card:upgrade?after:card,tag:mode==='sell'?`Sell for 🪙 ${sale}`:upgrade?`Now: ${cardText(card)}`:''});
    if(mode==='view'){tile.tabIndex=-1;tile.classList.add('still');}
    else tile.onclick=()=>{
      if(overlayMode!=='deck')return;
      if(mode==='sell'){
        if(!deck.includes(card))return;
        deck.splice(deck.indexOf(card),1);
        player.gold+=sale;
        playSound('gold');
        showDeckScreen(mode,onDone);
      }else{
        card.up=true;
        playSound('shape');
        overlayMode='';
        onDone(card);
      }
    };
    grid.appendChild(tile);
  }
}
let afterDeck=null;
