'use strict';
// ═══════════════════════════════════════════════════════
//  SHARD UPGRADES ON SCREEN
// ═══════════════════════════════════════════════════════
// The hero stands in the middle with three upgrade gems on each side. The top one on
// each side is the hero's own. What the upgrades do and cost lives in upgrades.js.
const upgradesOverlay=document.getElementById('meta-overlay');
const HERO_RANKS=[[3000,'Master'],[1000,'Veteran'],[300,'Adept'],[0,'Novice']];
// Where each gem stands in styles/upgrade-gems.webp.
const UPGRADE_STONES={atk:1,xp:2,gold:3,mana:4};
const HERO_STONES={R:1,G:0,B:4,Y:3,P:2,W:5};

function heroTabHtml(id,chosen){
  const open=isHeroUnlocked(id),{name,color}=CLASSES[id];
  return `<button type="button" role="tab" class="up-tab" data-hero="${id}" data-c="${color}" aria-selected="${id===chosen}"
    aria-label="${name}${open?'':', locked'}" ${id===chosen?'tabindex="0"':''} ${open?'':'disabled'}>${art(id)}<span>${name}</span></button>`;
}

function heroPanelHtml(key,hero){
  const {name}=CLASSES[key];
  const xp=Math.floor(hero.lifetimeXP);
  const rank=HERO_RANKS.findIndex(([needed])=>hero.lifetimeXP>=needed);
  const next=HERO_RANKS[rank-1];
  const from=HERO_RANKS[rank][0];
  const full=next?(hero.lifetimeXP-from)/(next[0]-from)*100:100;
  const waiting=Math.floor(store().shards);
  const spent=upgradeSpend(key,hero);
  return `<div class="up-face" data-cave="${key}">${art(key)}</div>
    <h2>${name}</h2>
    <p class="up-rank"><b>${HERO_RANKS[rank][1]}</b>${hero.bestWorld?` · World ${hero.bestWorld} cleared`:''}</p>
    <div class="up-xp"><i style="width:${full}%"></i><span>${xp}${next?` / ${next[0]}`:''} career XP</span></div>
    <p class="up-purse">${art('shards')}<strong id="meta-shards-disp">${hero.shards}</strong><span>shards</span></p>
    ${hero.refund?`<p class="up-refund">Vitality and Fortitude have changed. You got ${hero.refund} shards back.</p>`:''}
    <p class="up-health">Each level also adds <b>${TOUGHER_BODY} health</b></p>
    <div class="up-actions">
      ${waiting?`<button type="button" class="hero-claim" data-do="send" ${profile.run?'disabled':''}>${profile.run
        ?`${art('lock')} ${waiting} shards in storage. Locked until your run ends`:`Send ${waiting} shards from storage`}</button>`:''}
      ${profile.legacy?`<button type="button" class="hero-claim" data-do="claim">Claim ${profile.legacy} legacy shards</button>`:''}
      ${spent?`<button type="button" class="hero-refund" data-do="reset">Reset · Refund ${spent}</button>`:''}
      ${storageAvailable?'':'<p class="up-warning">Progress is temporary. Reload the game to check your save.</p>'}
    </div>`;
}

function upgradeHtml(upgrade,hero,key){
  const level=hero.upg[upgrade.id]||0;
  const cost=upgradeCost(upgrade,level);
  const stone=UPGRADE_STONES[upgrade.id]??HERO_STONES[CLASSES[key].color];
  // Some start with a little before the first level.
  const now=level||upgrade.base?`Now ${upgrade.total(level)}`:'';
  return `<button type="button" class="hero-upgrade${level?' lit':''}${upgrade.unique?' own':''}" data-upgrade="${upgrade.id}" ${hero.shards<cost?'disabled':''}
    aria-label="${upgrade.name}, level ${level}. ${upgrade.desc}. Costs ${cost} shards">
    <span class="up-gem" style="--stone:${stone}"><i>${painted(upgrade.face||upgrade.id,upgrade.icon)}</i><b>${level}</b></span>
    <span class="up-text"><strong>${upgrade.name}</strong><span>${upgrade.desc}</span><small>${now?now+' → ':'Next: '}<b>${upgrade.total(level+1)}</b></small></span>
    <span class="up-price">${art('shards')}${cost}</span></button>`;
}

function showMetaScreen(key=classKey){
  if(!isHeroUnlocked(key))key='warlord';
  const hero=loadMeta(key),grid=document.getElementById('meta-grid');
  const wasOpen=upgradesOverlay.style.display==='flex',scrolled=grid.scrollTop;
  upgradesOverlay.dataset.hero=key;
  upgradesOverlay.dataset.cave=key;
  upgradesOverlay.dataset.c=CLASSES[key].color;
  document.getElementById('up-heroes').innerHTML=Object.keys(CLASSES).map(id=>heroTabHtml(id,key)).join('');
  grid.innerHTML=`<section class="up-hero">${heroPanelHtml(key,hero)}</section>${upgradesFor(key).map(item=>upgradeHtml(item,hero,key)).join('')}`;
  grid.scrollTop=wasOpen?scrolled:0;
  updateClassCards();
  upgradesOverlay.style.display='flex';
}

// The buttons are drawn again after every click, so put the focus back.
function redrawUpgrades(key,focus){
  showMetaScreen(key);
  (upgradesOverlay.querySelector(`${focus}:enabled`)||upgradesOverlay.querySelector('.hero-upgrade:enabled,.up-tab[aria-selected=true]')).focus({preventScroll:true});
}

const UPGRADE_ACTIONS={
  send:key=>sendShards(key),
  async claim(key){
    if(!await ask(`Assign your old balance and refunded upgrade costs to ${CLASSES[key].name}? This one-time transfer is permanent.`,'Assign'))return false;
    claimLegacy(key);
  },
  async reset(key){
    const {name}=CLASSES[key];
    if(!await ask(`Reset all ${name} upgrades and refund ${upgradeSpend(key,loadMeta(key))} shards to ${name}?`,'Reset'))return false;
    refundUpgrades(key);
  }
};

upgradesOverlay.onclick=async event=>{
  const button=event.target.closest('button');
  if(!button||button.disabled)return;
  const key=upgradesOverlay.dataset.hero,{hero,upgrade,do:action}=button.dataset;
  if(hero){
    redrawUpgrades(hero,`[data-hero=${hero}]`);
    playSound('click');
  }else if(upgrade){
    spendShards(key,upgrade);
    redrawUpgrades(key,`[data-upgrade=${upgrade}]`);
    upgradesOverlay.querySelector(`[data-upgrade=${upgrade}]`).classList.add('bought');
    playSound('spell');
  }else if(action){
    if(await UPGRADE_ACTIONS[action](key)===false)return;
    redrawUpgrades(key,`[data-do=${action}]`);
    playSound('gold');
  }
};
