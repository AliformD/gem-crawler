'use strict';
// ═══════════════════════════════════════════════════════
//  SHARED SCREEN PIECES
// ═══════════════════════════════════════════════════════
const escapeText=text=>String(text).replace(/[&<>"]/g,sign=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[sign]);

// The first enemies share one picture of four rows by four. A newer one has its
// own, styles/foes/<id>.webp, named in the css file of its world.
const portraits=[
  'slime','cave_rat','skel_war','forest_troll',
  'goblin','bat','guardian','mage',
  'lizard','fish','orc','witch',
  'colossus','vampire','petrifier','dragon'
];
const hasOwnPicture=foe=>!portraits.includes(foe.portrait||foe.id);
function portraitPosition(foe){
  if(hasOwnPicture(foe))return 'center';
  const tile=portraits.indexOf(foe.portrait||foe.id);
  return (tile%4*100/3)+'% '+(Math.floor(tile/4)*100/3)+'%';
}
function foeFace(foe){
  return `<span class="foe-face${hasOwnPicture(foe)?' own':''}" data-enemy="${foe.id}" style="background-position:${portraitPosition(foe)}"></span>`;
}

function meter(kind,label,value,max,gain=0){
  const share=amount=>Math.max(0,Math.min(100,amount/max*100));
  return `<div class="meter ${kind}" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.round(max)}" aria-valuenow="${Math.round(value)}">
    <span class="meter-gain" style="width:${share(value+gain)}%"></span><span class="meter-fill" style="width:${share(value)}%"></span>
    <b>${label}</b><strong>${Math.round(value)}${gain?`<em>+${gain}</em>`:''} / ${Math.round(max)}</strong></div>`;
}
function purse(icon,name,value,gain=0){
  return `<div class="purse ${name}" title="${name}"><span aria-hidden="true">${icon}</span><strong>${value}${gain?`<em>${gain>0?'+':''}${gain}</em>`:''}</strong><small>${name}</small></div>`;
}

// The hero's face, bars and purse. `gain` previews what a choice would change.
function renderHeroPanel(element,gain={}){
  if(!element)return;
  const left=(cur,max,extra)=>Math.min(extra||0,Math.max(0,Math.round(max-cur)));
  element.dataset.c=classData.color;
  const page=document.documentElement;
  if(page?.dataset)page.dataset.hero=classData.color;   // the panels can take this color
  element.innerHTML=`<div class="hero-face" aria-hidden="true">${art(classKey)}</div>
    <div class="hero-name">${classData.name}<small>Level ${player.level}</small></div>
    <div class="hero-meters">
      ${meter('health','Health',player.hp,player.maxHp,left(player.hp,player.maxHp,gain.hp))}
      ${meter('mana','Mana',player.mp,player.maxMp,left(player.mp,player.maxMp,gain.mp))}
      ${meter('xp','XP',player.xp,player.xpNext,gain.xp||0)}
    </div>
    <div class="hero-purse">${purse(art('gold'),'gold',player.gold,gain.gold)}${purse(art('shards'),'shards',gcMeta.shards)}</div>`;
}

// Every choice screen shares one frame: art, title, hero panel and choices.
function openScreen({mode,scene=mode,title,text='',button='',foe=null,hero=true}){
  const part=id=>document.getElementById(id);
  const overlay=part('overlay');
  overlayMode=mode;
  overlay.dataset.scene=scene;
  part('ov-title').textContent=title;
  part('ov-sub').textContent=text;
  part('ov-foe').innerHTML=foe?foeFace(foe):'';
  part('ov-foe').hidden=!foe;
  const words=foe&&foeShow('lastWords',foe,mode!=='death')||'';   // only the screens after a fight have a foe
  part('ov-words').textContent=words;
  part('ov-words').hidden=!words;
  foeShow('hush');
  part('ov-hero').hidden=!hero;
  if(hero)renderHeroPanel(part('ov-hero'));
  part('ov-btn').textContent=button||'Continue';
  part('ov-btn').style.display=button?'inline-block':'none';
  part('ov-skill').style.display='none';
  part('ov-skill').innerHTML='';
  part('ov-grid').innerHTML='';
  part('ov-extra').innerHTML='';
  overlay.style.display='flex';
  return part('ov-grid');
}
function screenText(text){
  document.getElementById('ov-sub').textContent=text;
  renderHeroPanel(document.getElementById('ov-hero'));
}

// What stands at the top of an offer. Most show an icon and their name.
const OFFER_TOPS={
  worker:({worker,name})=>`<div class="worker-offer">${faceBox(worker)}<div class="rn">${name}</div><span class="skills">${skillList(worker).map(([skill,rank])=>skillChip(skill,rank)).join('')}</span></div>`,
  pack:({name})=>`<div class="pack-offer" aria-hidden="true"><i></i><i></i><i></i></div><div class="rn">${name}</div>`,
  hero:({name})=>`<div class="ri"></div><div class="rn">${name}</div>`   // his portrait comes from the style
};
const offerTop=item=>OFFER_TOPS[item.look]?.(item)??`<div class="ri">${itemArt(item)}</div><div class="rn">${item.name}</div>`;

// One choice. Hovering or focusing it previews the change on the hero's bars.
function offerCard(item){
  const card=document.createElement('button');
  card.className='reward-card'+(item.card?' game-card':'');
  card.disabled=player.gold<(item.cost||0);
  if(item.card){
    // The card itself, with its price or note underneath.
    dressCard(card,item.card);
    meetCard(item.card);
    card.innerHTML=`<span class="deck-card">${cardFace(item.card)}</span>`+(item.tag||item.cost?
      `<div class="offer-tag">${item.tag||''}${item.cost?` <b class="offer-price">${art('gold')} ${item.cost}</b>`:''}</div>`:'');
  }else{
    if(item.tone)card.dataset.tone=item.tone;
    if(item.look){   // 'relic', 'pouch' for things that are used up, 'worker', 'pack' or 'hero'
      card.dataset.look=item.look;
      card.dataset.item=item.id;
    }
    card.innerHTML=`${offerTop(item)}
    <div class="rd">${item.desc}${item.hero?`<span class="hire-kit">${heroKit(item.hero)}</span>`:''}</div><div class="offer-tag">${item.tag||''}${item.cost?` <b class="offer-price">${art('gold')} ${item.cost}</b>`:''}</div>`;
  }
  if(item.gain||item.cost){
    const show=gain=>renderHeroPanel(document.getElementById('ov-hero'),gain);
    const gain={...item.gain,...(item.cost?{gold:-item.cost}:{})};
    card.onmouseenter=card.onfocus=()=>show(gain);
    card.onmouseleave=card.onblur=()=>show({});
  }
  return card;
}

// ── NEW CARDS ────────────────────────────────────────
const joinText=cards=>`${cards.map(card=>CARDS[card.id].name).join(' and ')} ${cards.length>1?'join':'joins'} your deck.`;
// Shows the cards the player just got. `from` is the picture they come out of: a pack bursts
// and its cards turn over, a page turns into the card. Without one the card just lights up.
// styles/reveal.css moves everything, and without motion the cards are there at once.
const REVEAL_TIME={page:620,pack:1500};   // when the first card shows its face
function revealCards(cards,from=''){
  const box=document.createElement('div');
  box.className='card-reveal';
  box.dataset.from=from;
  box.style.setProperty('--count',cards.length);
  box.innerHTML=(from?`<div class="reveal-source" aria-hidden="true">${art(from)}</div>`:'')
    +cards.map((card,n)=>`<div class="reveal-card" style="--n:${n}">
      <span class="deck-card">${cardFace(card)}</span>${from==='pack'?'<i class="reveal-back"></i>':''}</div>`).join('');
  box.querySelectorAll('.deck-card').forEach((tile,n)=>{dressCard(tile,cards[n]);meetCard(cards[n]);});
  document.getElementById('ov-extra').replaceChildren(box);
  if(from&&!calmScreen())setTimeout(()=>{if(box.isConnected)playSound('shape');},REVEAL_TIME[from]);
}

// One message at a time, so they never cover each other.
const TOAST_TIME=5200;
const toasts=[];
let toastTimer=0;
function toast(icon,title,text,progress){
  toasts.push({icon,title,text,progress});
  if(toasts.length===1)showToast();
}
function showToast(){
  const {icon,title,text,progress}=toasts[0];
  const box=document.createElement('div');
  box.className='toast';
  box.setAttribute('role','status');
  box.innerHTML=`<span>${icon}</span><div><strong>${title}</strong>${text}
    ${progress?`<progress max="${progress.goal}" value="${progress.now}"></progress><small>${progress.now.toLocaleString()} / ${progress.goal.toLocaleString()}</small>`:''}</div>`;
  // An open dialog hides everything outside it.
  (document.querySelector('dialog[open]')||document.body).appendChild(box);
  toastTimer=setTimeout(()=>{
    box.remove();
    toasts.shift();
    if(toasts.length)showToast();
  },TOAST_TIME);
}
// The run summary lists every unlock itself, so only progress messages stay.
function dropToasts(){
  const keep=toasts.filter(({progress})=>progress);
  if(keep.length===toasts.length)return;
  clearTimeout(toastTimer);
  document.querySelector('.toast')?.remove();
  toasts.splice(0,toasts.length,...keep);
  if(toasts.length)showToast();
}
function announceHero(key){
  playSound('shape');
  toast(art(key),`${CLASSES[key].name} unlocked!`,'Play this hero from the main menu.');
}
