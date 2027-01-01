'use strict';
// ═══════════════════════════════════════════════════════
//  WORLD PICKER
// ═══════════════════════════════════════════════════════
// A hero with one open world starts right away. Otherwise the player picks.
async function chooseWorld(cls){
  if(!isHeroUnlocked(cls))return;
  if(!await mayEndSavedRun())return;
  const hero=loadMeta(cls);
  const newest=newestWorld(hero);
  if(newest===1){packRun(cls,1);return;}

  const grid=openScreen({mode:'world',title:'Choose a World',hero:false,button:'Back',
    text:`${CLASSES[cls].name} · The first worlds pay fewer shards. Your village is slower in older worlds.`});
  let newestCard;
  for(let number=1;number<=LAST_WORLD;number++){
    const region=WORLDS[number],boss=bossForWorld(number);
    const open=number<=newest;
    const card=document.createElement('button');
    card.className='reward-card world-card';
    card.dataset.cave=region.cave;
    card.disabled=!open;
    const pay=payText(shardPay(number));
    const status=!open?`🔒 Beat ${WORLDS[number-1].name}`:number<=hero.bestWorld?`✓ Cleared · ${pay}`:pay;
    card.innerHTML=`<b class="world-number">${number}</b>${foeFace(boss)}<div class="rn">${region.name}</div>
      <div class="rd">Boss: ${boss.name}${open?`<br>${bossCardNote(boss.id)}`:''}</div><div class="offer-tag">${status}</div>`;
    if(open)card.onclick=()=>{
      if(overlayMode!=='world')return;
      packRun(cls,number,undefined,()=>{
        overlayMode='';
        document.getElementById('overlay').style.display='none';
      });
    };
    if(number===newest){
      card.classList.add('newest');
      newestCard=card;
    }
    grid.appendChild(card);
  }
  newestCard?.focus();
}
