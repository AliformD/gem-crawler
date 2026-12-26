'use strict';
// ═══════════════════════════════════════════════════════
//  HAND AND DECK SCREENS
// ═══════════════════════════════════════════════════════
// Players only need two types. The kind just picks the color of the frame.
const cardType=card=>CARDS[card.id].kind==='lasting'?'Lasting':'Instant';
const rankStars=card=>`<span class="card-rank" title="Rank ${card.rank} of ${MAX_RANK}">${'★'.repeat(card.rank)}<i>${'★'.repeat(MAX_RANK-card.rank)}</i></span>`;
function lastingNote(card){
  if(cardType(card)==='Instant')return '';
  const turns=cardTurns(card);
  return turns?` Lasts ${turns} turns.`:' Lasts until used.';
}

// The metal of the frame shows where a card comes from: a hero, or how rare it is.
const cardFrame=({hero,boss,rarity})=>hero?'hero':boss?'violet':['','bronze','silver','gold','violet'][rarity];
function dressCard(tile,card){
  const info=CARDS[card.id];
  tile.dataset.kind=info.kind;
  tile.dataset.frame=cardFrame(info);
}
const cardTop=card=>`<span class="card-cost" title="Mana">${cardCost(card)}</span>
    <span class="card-art" aria-hidden="true">${itemArt(CARDS[card.id])}</span>
    <span class="card-name">${CARDS[card.id].name}</span>`;

function cardFace(card){
  const info=CARDS[card.id];
  return `${cardTop(card)}${rankStars(card)}
    <span class="card-text"><span>${cardText(card)}${lastingNote(card)}</span></span>
    <span class="card-kind">${info.hero?CLASSES[info.hero].name+' · ':info.boss?'Boss · ':info.from?'Rare · ':info.craft?'Handmade · ':''}${cardType(card)}</span>`;
}

const HAND_HELP='Cards cost mana. Draw on each enemy attack and your first group of 4 each turn.';
let previewedCard=null;   // tapped once on a touch screen, waiting for a second tap
function setHandHint(card=previewedCard){
  const hint=document.getElementById('hand-hint');
  if(!hint)return;
  if(baState.mode==='aim'){hint.textContent=`${CARDS[baState.card.id].aim.hint} Choose the card again to put it back.`;return;}
  if(!card){hint.textContent=HAND_HELP;return;}
  const info=CARDS[card.id];
  const reason=cardBlocked(card);
  const grows=['attack','guard','heal'].includes(info.kind)&&combo>0?` Combo bonus: ×${Math.round(cardBoost()*100)/100}.`:'';
  hint.textContent=`${info.name}: ${cardText(card)}${lastingNote(card)}${grows}${reason?` (${reason})`:''}`;
}

function renderHand(){
  const row=document.getElementById('hand');
  if(!row||!classData)return;
  // updateUI runs many times per match. Rebuilding only on a real change keeps
  // the card under the pointer or keyboard focus in place.
  const look=JSON.stringify([hand.map(card=>[card.id,card.rank,cardCost(card),cardBlocked(card),cardText(card),cardPrimed(card),baState.card===card]),
    drawPile.length,discardPile.length,lasting,[...gemBoosts],baState.mode==='aim',metaAtk,combo]);
  if(row.dataset.look===look)return;
  row.dataset.look=look;
  if(!hand.includes(previewedCard))previewedCard=null;
  const focused=[...row.querySelectorAll('button')].indexOf(document.activeElement);
  row.replaceChildren(...hand.map(handCard));
  if(!hand.length)row.innerHTML='<p class="empty-hand">No cards in hand. Clear a group of 4 to draw one.</p>';
  drawPileInto('draw-pile','Deck',drawPile.length);
  drawPileInto('used-pile','Used',discardPile.length);
  const table=document.getElementById('in-play');
  if(table)table.innerHTML=Object.entries(lasting).map(([id,{value,turns,ready}])=>
    `<span data-tip="${CARDS[id].name}|${CARDS[id].text(value)}">${itemArt(CARDS[id])} ${CARDS[id].name}<b>${turns?turns+(turns===1?' turn':' turns'):id==='bomb_walk'&&!ready?'next turn':'until used'}</b></span>`).join('')
    +activeElixirs().map(item=>`<span class="elixir-on" data-item="${item.id}" data-tip="${item.name}|${item.desc()}">${itemArt(item)} ${item.name}<b>next match</b></span>`).join('');
  setHandHint();
  if(focused>=0)row.querySelectorAll('button')[Math.min(focused,hand.length-1)]?.focus();
}
function drawPileInto(id,name,count){
  const pile=document.getElementById(id);
  if(!pile)return;
  pile.style.setProperty('--stack',Math.min(4,count));
  pile.classList.toggle('empty',!count);
  pile.innerHTML=`<b>${count}</b><small>${name}</small>`;
}
function handCard(card){
  const info=CARDS[card.id];
  const tile=document.createElement('button');
  const blocked=cardBlocked(card);
  tile.className='hand-card'+(blocked?' blocked':'')+(card.fresh?' dealt':'')+(card===previewedCard?' preview':'')
    +(cardPrimed(card)?' primed':'')+(baState.card===card?' aiming':'');
  card.fresh=false;
  dressCard(tile,card);
  tile.dataset.card=card.id;
  tile.setAttribute('aria-label',`${info.name}, rank ${card.rank}, ${cardCost(card)} mana. ${cardText(card)}${lastingNote(card)} ${blocked}`);
  tile.innerHTML=`${cardTop(card)}${rankStars(card)}<span class="card-kind">${cardType(card)}</span>`;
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
    view:'',
    sell:'Hero cards can\'t be sold.',
    upgrade:`You have ${holding('ink')} Arcane Ink.`
  };
  const grid=openScreen({mode:'deck',scene:upgrade?'rest':mode==='sell'?'shop':'deck',
    title:titles[mode],text:texts[mode],button:'Back'});
  afterDeck=onDone;
  const cards=mode==='sell'?deck:[...classCards,...deck].filter(card=>!upgrade||card.rank<MAX_RANK);
  if(!cards.length)screenText(mode==='sell'?'You have no cards left to sell.':'Every card has reached its top rank.');
  for(const card of cards){
    const after=newCard(card.id,Math.min(MAX_RANK,card.rank+1));
    const sale=CARD_SALE[CARDS[card.id].rarity]+(card.rank-1)*4;
    const tile=offerCard({card:upgrade?after:card,tag:mode==='sell'?`Sell for 🪙 ${sale}`:upgrade?`${inkPrice(card)} ink · Now: ${cardText(card)}`:''});
    if(upgrade&&inkPrice(card)>holding('ink'))tile.disabled=true;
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
        if(inkPrice(card)>holding('ink'))return;
        raiseRank(card);
        playSound('shape');
        overlayMode='';
        onDone(card);
      }
    };
    grid.appendChild(tile);
  }
}
let afterDeck=null;
