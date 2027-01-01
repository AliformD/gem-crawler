'use strict';
// ═══════════════════════════════════════════════════════
//  HAND AND DECK SCREENS
// ═══════════════════════════════════════════════════════
// Players only need two types. The kind just picks the color of the frame.
const cardType=card=>CARDS[card.id].kind==='lasting'?'Lasting':'Instant';
const rankStars=card=>`<span class="card-rank" title="Rank ${card.rank} of ${MAX_RANK}" style="--rank:${card.rank}"></span>`;
function lastingNote(card){
  if(cardType(card)==='Instant')return '';
  const turns=cardTurns(card);
  return turns>1?` Lasts ${turns} turns.`:'';   // a card for one turn says so itself
}

// The frame shows where a card comes from: a hero, a boss, the workshop, or how rare it is.
const cardFrame=({hero,only,boss,craft,rarity})=>hero||only||(boss?'boss':craft?'handmade':['','bronze','silver','gold','violet'][rarity]);
function dressCard(tile,card){
  const info=CARDS[card.id];
  tile.dataset.kind=info.kind;
  tile.dataset.frame=cardFrame(info);
}
const cardTop=(card,ready)=>`<span class="card-cost" title="Mana">${cardCost(card)}</span>${extraCorner(card,ready)}
    <span class="card-art" aria-hidden="true">${itemArt(CARDS[card.id])}</span>
    <span class="card-name">${CARDS[card.id].name}</span>${isFoil(card.id)?'<i class="foil" aria-label="Foil"></i>':''}`;

function cardFace(card){
  const info=CARDS[card.id];
  return `${cardTop(card)}${rankStars(card)}
    <span class="card-text" data-tip="${escapeText(`${info.name}|${cardWords(card)}`)}"><span class="${textSize(cardSymbols(card))}">${cardSymbols(card)}</span></span>
    <span class="card-kind">${info.hero||info.only?CLASSES[info.hero||info.only].name+' · ':info.boss?'Boss · ':info.from?'Rare · ':info.craft?'Handmade · ':''}${cardType(card)}${lastSign(card)}</span>`;
}
// Few symbols are drawn large, long sentences smaller.
const textSize=html=>symbolRoom(html)<34?'short':symbolRoom(html)>78?'long':'';
const lastSign=card=>cardType(card)==='Lasting'&&cardTurns(card)?` <span class="amount"><b>${cardTurns(card)}</b>${coin('turn')}</span>`:'';
// A card in the hand has room for two short lines. What does not fit is in the line below the hand.
function handBrief(card){
  const lines=cardSymbols(card).match(/<span class="line.*?(?=<span class="line|$)/gs)||[];
  const wide=document.getElementById('hand').clientWidth>400?11:9;   // letters on one line
  const rows=line=>Math.ceil(symbolRoom(line)/wide);
  let left=2,shown='';
  for(const full of lines){
    const line=full.replace('up to ','');   // the words under the hand still say it
    if(line.startsWith('<span class="line now"'))continue;
    if(rows(line)>left){
      const start=shown?'':line.match(/<span class="amount">.*?<\/span>/)?.[0].replace(/[,:]<\/span>$/,'</span>')||'';
      return left&&(shown||start)?`${shown}<span class="line">${start}…</span>`:shown;
    }
    left-=rows(line);
    shown+=line;
  }
  return shown;
}

const handHelp=()=>`Cards cost mana. You draw one every enemy turn, and for ${ownGoal()}.`;
let previewedCard=null;   // tapped once on a touch screen, waiting for a second tap
function setHandHint(card=previewedCard){
  const hint=document.getElementById('hand-hint');
  if(!hint)return;
  if(baState.mode==='aim'){hint.textContent=`${(CARDS[baState.card.id].aim||CARDS[baState.card.id].ask).hint} Choose the card again to put it back.`;return;}
  if(!card){hint.textContent=handHelp();return;}
  const info=CARDS[card.id];
  const reason=cardBlocked(card);
  const grows=growsWithCombo(card)&&combo>0?` Combo bonus: ×${Math.round(cardBoost(card)*100)/100}.`:'';
  const gold=goldForMana(card);
  const pays=gold&&!reason?` Costs ${gold} gold for the missing mana.`:'';
  hint.textContent=`${info.name}: ${cardWords(card)}${grows}${pays}${reason?` (${reason})`:''}`;
}

function renderHand(){
  const row=document.getElementById('hand');
  if(!row||!classData)return;
  // updateUI runs many times per match. Rebuilding only on a real change keeps
  // the card under the pointer or keyboard focus in place.
  const look=JSON.stringify([hand.map(card=>[card.id,card.rank,cardCost(card),cardBlocked(card),cardText(card),cardPrimed(card),baState.card===card,goldForMana(card)]),
    drawPile.length,discardPile.length,[...gemBoosts],baState.mode==='aim',metaAtk,combo]);
  if(row.dataset.look===look)return;
  row.dataset.look=look;
  if(!hand.includes(previewedCard))previewedCard=null;
  const focused=[...row.querySelectorAll('button')].indexOf(document.activeElement);
  row.replaceChildren(...hand.map(handCard));
  if(!hand.length)row.innerHTML=`<p class="empty-hand">No cards in hand. Clear ${ownGoal()} to draw one.</p>`;
  drawPileInto('draw-pile','Deck',drawPile.length);
  drawPileInto('used-pile','Used',discardPile.length);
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
  tile.setAttribute('aria-label',`${info.name}, rank ${card.rank}, ${cardCost(card)} mana. ${cardWords(card)} ${blocked}`);
  const brief=handBrief(card);
  tile.innerHTML=`${cardTop(card,!info.can||info.can(card))}${rankStars(card)}${brief?`<span class="card-brief">${brief}</span>`:`<span class="card-kind">${cardType(card)}</span>`}`;
  if(lastSign(card))tile.querySelector('.card-art').insertAdjacentHTML('beforeend',`<span class="card-turns">${lastSign(card)}</span>`);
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

// Ink already in the card, out of what the next rank takes.
const inkTag=card=>card.ink?`${card.ink} / ${inkPrice(card)} ink`:`${inkPrice(card)} ink`;
// Not enough ink for the next rank: says that before and after the ink goes in.
const inkShort=card=>holding('ink')<inkLeft(card)?`<span class="ink-short">Not enough for rank ${card.rank+1} yet</span>`:'';
const inkNews=card=>`${CARDS[card.id].name} is still rank ${card.rank}. It has ${card.ink} of the ${inkPrice(card)} ink it needs for rank ${card.rank+1}.`;

const growsWithCombo=card=>['attack','guard','heal'].includes(CARDS[card.id].kind)||!!CARDS[card.id].grows;
const percent=part=>Math.round(part*100)+'%';
const comboTag=(card,after)=>growsWithCombo(card)&&comboShare(after)>comboShare(card)
  ?` Bonus per combo point: ${percent(comboShare(card))}, then ${percent(comboShare(after))}.`:'';

// Tells apart upgrades that last from those that end with the run.
const keepTag=card=>daily?'':`<b class="keep-tag${isKept(card)?' mine':''}">${isKept(card)?'Permanent':'This run only'}</b>`;

// ── UPGRADES ON A PHONE ──────────────────────────────
// On a small screen every card is one row, and a tap picks it. The button at the bottom
// spends the ink. styles/upgrade-list.css shows the rows under the same rule.
const smallScreen=()=>matchMedia('(max-width:700px),(max-height:500px)').matches;
function upgradeRow(card,after){
  const side=(name,which)=>`<span class="up-side"><small>${name}</small><span>${cardSymbols(which)}${lastSign(which)}</span></span>`;
  return `<span class="up-row"><span class="up-art">${itemArt(CARDS[card.id])}<i class="card-cost" title="Mana">${cardCost(after)}</i></span>
    <span class="up-head"><span class="up-name">${CARDS[card.id].name}</span>${rankStars(card)}${keepTag(card)}</span>
    <span class="up-ink">${art('ink')}${card.ink?`${card.ink}/`:''}${inkPrice(card)}</span>
    <span class="up-change">${side('Now',card)}<i class="turns-into" aria-hidden="true">➜</i>${side(`Rank ${after.rank}`,after)}</span>
    <span class="up-more">${cardWords(after)}${comboTag(card,after)}</span></span>`;
}
function upgradeBar(){
  const bar=document.createElement('div');
  bar.className='up-bar';
  bar.innerHTML=`<button class="btn-main" id="up-confirm" disabled>${holding('ink')?'Pick a card':'No ink left'}</button>`;
  return bar;
}
function pickUpgrade(tile,card,spend){
  for(const other of document.querySelectorAll('#ov-grid .game-card'))other.setAttribute('aria-pressed',other===tile);
  const button=document.getElementById('up-confirm');
  const ink=Math.min(holding('ink'),inkLeft(card));
  button.disabled=false;
  button.innerHTML=`${ink<inkLeft(card)?'Put in':'Upgrade for'} ${ink} ink${inkShort(card)}`;
  button.onclick=spend;
  tile.scrollIntoView({block:'nearest'});
}

// ── DECK SCREEN ──────────────────────────────────────
// mode: 'view' from the map, 'sell' in a shop, 'upgrade' at a campsite.
function showDeckScreen(mode,onDone){
  const upgrade=mode==='upgrade';
  const titles={view:'Your Cards',sell:'Sell a Card',upgrade:'Upgrade a Card'};
  const texts={
    view:'',
    sell:'Hero cards and cards from your village can\'t be sold.',
    upgrade:`You have ${holding('ink')} Arcane Ink.`
  };
  const grid=openScreen({mode:'deck',scene:upgrade?'rest':mode==='sell'?'shop':'deck',
    title:titles[mode],text:texts[mode],button:'Back'});
  afterDeck=onDone;
  document.getElementById('ov-extra').append(symbolButton());
  const owned=card=>isKept(card)?0:1;   // cards that stay with the player stand first
  const cards=mode==='sell'?deck.filter(card=>!card.mine):[...classCards,...deck].filter(card=>!upgrade||card.rank<MAX_RANK).sort((a,b)=>owned(a)-owned(b));
  if(!cards.length)screenText(mode==='sell'?'You have no cards left to sell.':'Every card has reached its top rank.');
  if(upgrade&&cards.length){
    document.getElementById('ov-extra').append(upgradeBar());
    document.getElementById('overlay').scrollTop=0;
  }
  for(const card of cards){
    const after=newCard(card.id,Math.min(MAX_RANK,card.rank+1));
    const sale=CARD_SALE[CARDS[card.id].rarity]+(card.rank-1)*4;
    const tile=offerCard({card:upgrade?after:card,tag:mode==='sell'?`Sell for 🪙 ${sale}`:upgrade?`${keepTag(card)}${inkTag(card)}${inkShort(card)} <span class="was">Now: ${cardSymbols(card)}</span>${comboTag(card,after)}`:keepTag(card)+(card.ink?`${inkTag(card)} for rank ${card.rank+1}`:'')});
    if(upgrade){
      tile.insertAdjacentHTML('beforeend',upgradeRow(card,after));
      tile.disabled=!holding('ink');
    }
    if(mode==='view'){tile.tabIndex=-1;tile.classList.add('still');}
    else{
      const choose=()=>{
        if(overlayMode!=='deck')return;
        if(mode==='sell'){
          if(!deck.includes(card))return;
          deck.splice(deck.indexOf(card),1);
          player.gold+=sale;
          playSound('gold');
          showDeckScreen(mode,onDone);
        }else{
          if(!holding('ink'))return;
          playSound('shape');
          // Ink that is not enough yet stays in the card and does not use up the campsite.
          if(!addInk(card)){
            showDeckScreen(mode,onDone);
            screenText(`${inkNews(card)} You have ${holding('ink')} Arcane Ink left.`);
            return;
          }
          overlayMode='';
          onDone(card);
        }
      };
      tile.onclick=()=>upgrade&&smallScreen()?pickUpgrade(tile,card,choose):choose();
    }
    grid.appendChild(tile);
  }
}
let afterDeck=null;
