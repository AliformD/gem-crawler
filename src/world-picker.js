'use strict';
// ═══════════════════════════════════════════════════════
//  WORLD PICKER
// ═══════════════════════════════════════════════════════
// A hero with one open world starts right away. Otherwise the player picks.
function chooseWorld(cls){
  const practice=document.getElementById('class-practice')?.checked===true;
  if(!practice&&!isHeroUnlocked(cls))return;
  const hero=loadMeta(cls);
  const newest=practice?LAST_WORLD:newestWorld(hero);
  if(newest===1){startGame(cls,1);return;}

  document.getElementById('ov-title').textContent='Choose a World';
  document.getElementById('ov-title').style.color='var(--yellow)';
  document.getElementById('ov-sub').textContent=practice?
    'Practice opens every world. Nothing is saved.':
    `${CLASSES[cls].name} · Older worlds stay just as hard, but pay fewer shards.`;
  document.getElementById('ov-skill').style.display='none';
  document.getElementById('ov-btn').textContent='Back';
  document.getElementById('ov-btn').style.display='inline-block';
  overlayMode='world';
  const grid=document.getElementById('ov-grid');
  grid.innerHTML='';
  let newestCard;
  for(let number=1;number<=LAST_WORLD;number++){
    const region=regionForWorld(number);
    const open=number<=newest;
    const card=document.createElement('button');
    card.className='reward-card world-card';
    card.disabled=!open;
    const pay=practice?'Practice':`${shardPay(hero,number)*100}% shards`;
    const status=!open?`🔒 Beat World ${number-1}`:number<=hero.bestWorld&&!practice?`✓ Cleared · ${pay}`:pay;
    card.innerHTML=`<div class="ri">${open?region.boss.art:'🔒'}</div><div class="rn">World ${number}</div>
      <div class="rd">${region.name}<br>Boss: ${region.boss.name}</div><div class="offer-tag">${status}</div>`;
    if(open)card.onclick=()=>{
      if(overlayMode!=='world')return;
      overlayMode='';
      document.getElementById('overlay').style.display='none';
      startGame(cls,number);
    };
    if(number===newest&&!practice){
      card.classList.add('newest');
      newestCard=card;
    }
    grid.appendChild(card);
  }
  document.getElementById('overlay').style.display='flex';
  newestCard?.focus();
}
