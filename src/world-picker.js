'use strict';
// ═══════════════════════════════════════════════════════
//  WORLD PICKER
// ═══════════════════════════════════════════════════════
// A hero with one open world starts right away. Otherwise the player picks.
async function chooseWorld(cls){
  if(!isHeroUnlocked(cls))return;
  if(profile.run&&!await ask(`Start a new run? Your saved run will end:\n${describeRun(profile.run)}`,'Start a new run'))return;
  const hero=loadMeta(cls);
  const newest=newestWorld(hero);
  if(newest===1){startGame(cls,1);return;}

  const grid=openScreen({mode:'world',title:'Choose a World',hero:false,button:'Back',
    text:`${CLASSES[cls].name} · Older worlds pay fewer shards.`});
  let newestCard;
  for(let number=1;number<=LAST_WORLD;number++){
    const region=regionForWorld(number);
    const open=number<=newest;
    const card=document.createElement('button');
    card.className='reward-card world-card';
    card.dataset.cave=WORLD_ART[number-1];
    card.disabled=!open;
    const pay=`${shardPay(hero,number)*100}% shards`;
    const status=!open?`🔒 Beat World ${number-1}`:number<=hero.bestWorld?`✓ Cleared · ${pay}`:pay;
    card.innerHTML=`${foeFace(region.boss)}<div class="rn">World ${number}</div>
      <div class="rd">${region.name}<br>Boss: ${region.boss.name}</div><div class="offer-tag">${status}</div>`;
    if(open)card.onclick=()=>{
      if(overlayMode!=='world')return;
      overlayMode='';
      document.getElementById('overlay').style.display='none';
      startGame(cls,number);
    };
    if(number===newest){
      card.classList.add('newest');
      newestCard=card;
    }
    grid.appendChild(card);
  }
  newestCard?.focus();
}
