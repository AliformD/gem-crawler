'use strict';
// ═══════════════════════════════════════════════════════
//  RENDER
// ═══════════════════════════════════════════════════════
function renderAll(){renderBoard();updateUI();}

function renderBoard(){
  const el=document.getElementById('board');
  el.style.gridTemplateColumns=`repeat(${COLS},var(--gs))`;
  el.style.gridTemplateRows=`repeat(${ROWS},var(--gs))`;
  el.innerHTML='';
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    const t=board[r][c];
    const g=document.createElement('div');
    g.className='gem';
    g.id=`cell-${r}-${c}`;
    g.dataset.r=r; g.dataset.c=c;
    // null check FIRST — typeof null === 'object' in JS, would crash on .type
    if(t===null||t===undefined){
      g.dataset.t='S'; g.style.opacity='0'; g.onclick=()=>{};
      el.appendChild(g); continue;
    }
    g.dataset.t=(typeof t==='object') ? t.type : t;
    // special tile rendering
    if(typeof t==='object'&&t.special==='egg'){
      g.dataset.t='Y'; // eggs look like yellow/golden
      g.dataset.special='egg';
      g.textContent='🥚';
      const timerEl=document.createElement('div');
      timerEl.className='egg-timer';
      timerEl.textContent=t.counter;
      g.appendChild(timerEl);
    } else {
      g.textContent = (t && GEM_ICONS[t]) || '?';
    }
    // Mage shield highlight on matching gems
    if(enemy.mageShield&&!enemy.mageShieldOpen&&t===enemy.mageShieldColor){
      const overlay=document.createElement('div');
      overlay.className='mage-shield-gem';
      overlay.style.background=gemColorCSS(t)+'44';
      overlay.style.border='1px solid '+gemColorHex(t);
      g.appendChild(overlay);
    }
    // selection
    if(selected&&selected[0]===r&&selected[1]===c)g.classList.add('sel');
    // normal range highlight
    if(selected&&!resolving&&!baState.mode){
      const range=getSwapRange();
      const dr=Math.abs(r-selected[0]),dc=Math.abs(c-selected[1]);
      if(dr+dc>0&&dr<=range&&dc<=range&&t!=='S'&&t!=='K'&&typeof t!=='object')g.classList.add('inrange');
    }
    if(baState.mode==='smash'&&t==='S'){
      g.classList.add('smash-target');
      g.setAttribute('role','button');
      g.setAttribute('aria-label',`Smash stone at row ${r+1}, column ${c+1}`);
    }
    // extend mode
    if(baState.mode==='extend'){
      if(baState.extSrc){
        const[sr,sc]=baState.extSrc;
        if(r===sr&&c===sc)g.classList.add('ext-src');
        else{const dr=Math.abs(r-sr),dc=Math.abs(c-sc);if(dr<=3&&dc<=3&&t!=='S'&&t!=='K'&&typeof t!=='object')g.classList.add('ext-tgt');}
      }
    }
    g.onclick=()=>clickGem(r,c);
    el.appendChild(g);
  }
}

function gemColorCSS(t){
  const map={R:'rgba(232,69,69',B:'rgba(74,158,255',G:'rgba(78,203,113',
             Y:'rgba(245,200,66',P:'rgba(176,110,243',N:'rgba(208,232,255',W:'rgba(255,159,67'};
  return(map[t]||'rgba(100,100,100')+',0.5)';
}
function gemColorHex(t){
  const map={R:'#e84545',B:'#4a9eff',G:'#4ecb71',Y:'#f5c842',P:'#b06ef3',N:'#d0e8ff',W:'#ff9f43'};
  return map[t]||'#888';
}

function getSwapRange(){
  if(classKey==='wildcard'){
    const comboNeeded=skillsTaken.has('wc_comboless')?1:2;
    const range3=skillsTaken.has('wc_range3')&&combo>=3;
    if(range3)return 4;
    if(combo>=comboNeeded)return 2;
  }
  return 1;
}

// The portrait atlas is arranged in four rows of four enemies.
const portraits=[
  'slime','cave_rat','skel_war','forest_troll',
  'goblin','bat','guardian','mage',
  'lizard','fish','orc','witch',
  'colossus','vampire','petrifier','dragon'
];
function renderEnemyPortrait(e){
  const art=document.getElementById('e-art');
  if(art.dataset.enemy===e.id)return;
  art.dataset.enemy=e.id;
  const tile=portraits.indexOf(e.portrait || e.id);
  art.classList.toggle('illustrated',tile>=0);
  art.textContent=tile<0?e.art:'';
  art.style.backgroundPosition=(tile%4*100/3)+'% '+(Math.floor(tile/4)*100/3)+'%';
  art.classList.remove('reeling','enemy-lunging');
  document.getElementById('e-hp-bar').parentElement.removeAttribute('aria-valuenow');
}

function updateUI(){
  updateComboBadge();
  const e=enemy;
  // enemy
  renderEnemyPortrait(e);
  document.getElementById('e-name').textContent=e.name;
  document.getElementById('e-type').textContent=e.type+(e.berserkTriggered?' 🔥':'');
  const tc=e.timer<=1?'#ff4444':e.timer<=2?'#f5a742':'#e87070';
  const _prev=e.weakenTurns>0?Math.floor(e.atk*0.6):e.atk;
  const _wk=e.weakenTurns>0?' <span style="color:#9080ff;font-size:.75em">(weakened)</span>':'';
  document.getElementById('e-intent').innerHTML=`${e.berserkTriggered?'💥':'⚔️'} Attacks in <span style="color:${tc};font-weight:700">${e.timer}</span> · <span style="color:#ff7070;font-weight:700">${_prev} dmg</span>${_wk}`;
  setBar('e-hp-bar','e-hp-v',e.hp,e.maxHp);
  // enemy armored shield
  const eshWrap=document.getElementById('e-sh-wrap');
  if(e.eShield>0){eshWrap.classList.add('on');setBar('e-sh-bar','e-sh-v',e.eShield,e.maxEShield);}
  else eshWrap.classList.remove('on');
  // enemy mage shield
  const mshWrap=document.getElementById('mage-sh-wrap');
  if(e.mageShield){
    mshWrap.classList.add('on');
    const col=e.mageShieldColor;
    document.getElementById('mage-sh-lbl').innerHTML=`<span style="color:${gemColorHex(col)}">${GEM_ICONS[col]}</span> Color Shield${e.mageShieldOpen?' 🔓 OPEN!':''}`;
    const prog=e.mageShieldOpen?e.mageShieldMax:e.mageShieldProgress;
    const goal=e.mageShieldOpen?e.mageShieldMax:e.mageShieldGoal;
    setBar('mage-sh-bar','mage-sh-v',prog,goal);
    document.getElementById('mage-sh-bar').style.background=`linear-gradient(90deg,${gemColorHex(col)}88,${gemColorHex(col)})`;
  } else mshWrap.classList.remove('on');
  // incoming attack pulse
  document.getElementById('enemy-card').classList.toggle('enemy-incoming',e.timer<=1);
  // enemy poison
  const pd=document.getElementById('e-poison-disp');
  if(poisonStacks>0){pd.style.display='block';document.getElementById('e-poison-v').textContent=poisonStacks;document.getElementById('e-poison-dmg').textContent=poisonStacks*2;}
  else pd.style.display='none';
  // colossus warn
  const cw=document.getElementById('colossus-warn');
  if(e.colossus){cw.style.display='block';cw.textContent=`⚠️ Heals in ${Math.max(0,e.healThreshold-e.colossusNoHitTurns)} turns without a 4+ match`;}
  else cw.style.display='none';

  // player
  setBar('p-hp-bar','p-hp-v',player.hp,player.maxHp);
  setBar('p-mp-bar','p-mp-v',player.mp,player.maxMp);
  const psw=document.getElementById('p-sh-wrap');
  if(pShield>0){psw.classList.add('on');setBar('p-sh-bar','p-sh-v',pShield,maxShield);}
  else psw.classList.remove('on');
  setBar('p-xp-bar','p-xp-v',player.xp,player.xpNext);
  updateShardUI();
  document.getElementById('t-floor').textContent=floor;
  document.getElementById('t-gold').textContent=player.gold;
  document.getElementById('t-lvl').textContent=player.level;
  document.getElementById('t-score').textContent=score.toLocaleString();
  const tk=document.getElementById('t-kills');if(tk)tk.textContent=killCount;
  document.getElementById('p-class-badge').textContent=classData.badge;
  // passive hint
  let ph='';
  if(classKey==='warlord'){const _ft=skillsTaken.has('w_frenzy2')?3:4,_rem=_ft-(frenzyCount%_ft);ph=frenzyReady?'😤 FRENZY READY — next ⚔️ match ×3 dmg!':`Frenzy: ${_rem} more ⚔️ match${_rem===1?'':'es'} → ×3 dmg`;}
  if(classKey==='sentinel')ph=`Shield: ${pShield} HP`;
  if(classKey==='arcanist')ph=tripleReady?'⚡ TRIPLE CAST READY':`Triple: ${3-manaFullTurns} turns at full mana`;
  if(classKey==='merchant')ph=`Bribery — 4+ gold match delays enemy (bank: ${goldBank}g, ${goldDelays} delay${goldDelays!==1?'s':''} used)`;
  if(classKey==='wildcard'){const r=getSwapRange();ph=r>1?`Extended range ACTIVE (combo ${combo})`:`Extended range at combo ${skillsTaken.has('wc_comboless')?1:2}`;}
  if(classKey==='templar')ph='💧 gems deal '+(skillsTaken.has('t_blueatkbonus')?2:1)+' dmg each';
  document.getElementById('p-passive').textContent=ph;
  // player debuffs
  const deb=document.getElementById('p-debuffs');
  deb.innerHTML='';
  if(playerPoison>0){const d=document.createElement('div');d.className='poison-badge';d.style.color='#4ecb71';d.textContent=`🤢 Poisoned: ${playerPoison} stacks (${playerPoison} HP/turn)`;deb.appendChild(d);}
  if(manaDrainTurns>0){const d=document.createElement('div');d.className='poison-badge';d.style.color='#4a9eff';d.textContent=`🐟 Mana Drain: ${manaDrainTurns} turns remaining`;deb.appendChild(d);}
  document.getElementById('move-hint').textContent=movesLeft+' move'+(movesLeft===1?'':'s')+' left';
  // move pips
  for(let i=0;i<3;i++){const p=document.getElementById('mp'+i);if(p)p.className='move-pip'+(i<movesLeft?' used':'');}
  // bp charges
  updateBPUI();
  updateSpellButtons();
}

function updateShardUI(){
  const status=document.getElementById('save-status');
  if(status)status.hidden=storageAvailable;
  const el=document.getElementById('t-shards');
  if(el)el.textContent=practiceMode?'Practice':gcMeta.shards;
}

function updateClassCards(){
  practiceMode=false;
  gcMeta=loadMeta();
  let practice=document.getElementById('class-practice');
  if(!practice){
    const label=document.createElement('label');
    label.innerHTML='<input id="class-practice" type="checkbox"> Practice · no upgrades or saves';
    document.querySelector('.run-options').append(label);
    practice=label.querySelector('input');
    practice.onchange=updateClassCards;
  }
  for(const [key,hero] of Object.entries(CLASSES)){
    const card=document.querySelector(`.cc[data-c="${hero.color}"]`);
    const locked=!isHeroUnlocked(key)&&!practice.checked;
    card.setAttribute('aria-disabled',String(locked));
    let info=card.querySelector('.hero-progress');
    if(!info){
      info=document.createElement('div');
      info.className='hero-progress';
      card.append(info);
    }
    if(locked){
      info.textContent=`🔒 Beat the first boss as ${CLASSES[HERO_GATES[key]].name}`;
    }else{
      const heroSave=loadMeta(key);
      const progress=heroSave.bestWorld?` · World ${heroSave.bestWorld} cleared`:'';
      info.textContent=practice.checked?'Practice run':`💎 ${heroSave.shards} · ${Math.floor(heroSave.lifetimeXP)} XP${progress}`;
    }
  }
  const title=document.getElementById('title-shards');
  title.hidden=!profile.legacy;
  title.textContent=profile.legacy?`Claim ${profile.legacy} legacy shards in Upgrades`:'';
  updateShardUI();
}

function showMetaScreen(key=classKey){
  if(!isHeroUnlocked(key))key='warlord';
  const overlay=document.getElementById('meta-overlay');
  const grid=document.getElementById('meta-grid');
  const hero=loadMeta(key);
  const name=CLASSES[key].name;
  const nextHero=Object.keys(HERO_GATES).find(id=>HERO_GATES[id]===key);
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-label','Class upgrades');
  overlay.children[1].textContent='Shards and upgrades belong to the selected hero.';
  document.getElementById('meta-shards-disp').textContent=hero.shards;
  grid.replaceChildren();
  const panel=document.createElement('div');
  panel.className='hero-ledger';
  const options=Object.entries(CLASSES).map(([id,data])=>
    `<option value="${id}" ${id===key?'selected':''} ${isHeroUnlocked(id)?'':'disabled'}>${data.name}${isHeroUnlocked(id)?'':' · locked'}</option>`
  );
  const progress=hero.bestWorld?`Highest world cleared · ${hero.bestWorld}`:`Defeat the first boss${nextHero?' to unlock '+CLASSES[nextHero].name:''}`;
  const ranks=[[3000,'Master'],[1000,'Veteran'],[300,'Adept'],[0,'Novice']];
  const rank=ranks.findIndex(([threshold])=>hero.lifetimeXP>=threshold);
  const career=`${ranks[rank][1]} · ${Math.floor(hero.lifetimeXP)} career XP`;
  const target=rank>0?`Next rank · ${ranks[rank-1][1]} at ${ranks[rank-1][0]} XP`:'Highest rank reached';
  panel.innerHTML=`<select aria-label="Upgrade hero" tabindex="0">${options.join('')}</select>
    <span>${career}</span><span>${target}</span><span>${progress}</span>`;
  panel.querySelector('select').onchange=event=>showMetaScreen(event.target.value);
  grid.append(panel);
  if(!storageAvailable){
    const warning=document.createElement('p');
    warning.className='hero-ledger';
    warning.textContent='Progress is temporary. Reload the game to check your save.';
    grid.append(warning);
  }
  if(profile.legacy){
    const claim=document.createElement('button');
    claim.className='hero-claim';
    claim.textContent=`Claim ${profile.legacy} legacy shards for ${name}`;
    claim.onclick=()=>{
      if(!confirm(`Assign your old balance and refunded upgrade costs to ${name}? This one-time transfer is permanent.`))return;
      claimLegacy(key);
      showMetaScreen(key);
    };
    grid.append(claim);
  }
  for(const upg of META_UPGRADES){
    const level=hero.upg[upg.id]||0;
    const cost=upgradeCost(upg,level);
    const card=document.createElement('button');
    card.className='hero-upgrade';
    card.disabled=hero.shards<cost;
    card.innerHTML=`<strong>${upg.icon} ${upg.name} · ${level}</strong>
      <span>${upg.desc}</span><b>${card.disabled?'Cost':'Buy'} · ${cost} 💎</b>`;
    card.onclick=()=>{
      spendShards(key,upg.id);
      showMetaScreen(key);
    };
    grid.append(card);
  }
  const spent=upgradeSpend(hero);
  if(spent){
    const reset=document.createElement('button');
    reset.className='hero-refund';
    reset.textContent=`Reset ${name} upgrades · Refund ${spent} 💎`;
    reset.onclick=()=>{
      if(!confirm(`Reset all ${name} upgrades and refund ${spent} shards to ${name}?`))return;
      refundUpgrades(key);
      showMetaScreen(key);
    };
    grid.append(reset);
  }
  updateClassCards();
  overlay.style.display='flex';
}

if(typeof document!=='undefined'&&document.querySelector?.('.class-grid'))updateClassCards();


function setBar(barId,valId,cur,max){
  const pct=Math.max(0,Math.min(100,cur/max*100)).toFixed(1);
  const b=document.getElementById(barId);
  if(b){
    const track=b.parentElement;
    const previous=Number(track.getAttribute('aria-valuenow'));
    track.setAttribute('role','meter');
    track.setAttribute('aria-label',track.previousElementSibling.firstElementChild.textContent);
    track.setAttribute('aria-valuemin',0);
    track.setAttribute('aria-valuemax',max);
    track.setAttribute('aria-valuenow',Math.max(0,Math.min(max,cur)));
    if(previous!==cur){
      track.classList.remove('changed');
      void track.offsetWidth;
      track.classList.add('changed');
      if(barId==='e-hp-bar'&&previous>cur){
        const art=document.getElementById('e-art');
        art.classList.remove('reeling');
        void art.offsetWidth;
        art.classList.add('reeling');
      }
    }
    b.style.width=pct+'%';
  }
  const v=document.getElementById(valId);if(v)v.textContent=`${Math.max(0,Math.round(cur))}/${Math.round(max)}`;
}

// ── SPELL LIST ────────────────────────────────────────
function getSpells(){
  const base=[
    {id:'fireball',icon:'🔥',name:'Fireball',   cost:10,desc:skillsTaken.has('a_bolt')?'Deal 44 damage':'Deal 20 damage'},
    {id:'mend',    icon:'✨',name:'Mend',        cost:8, desc:'Heal 22 HP'},
    {id:'venom',   icon:'☠️',name:'Venom',       cost:20,desc:'Apply 2 poison stacks (max 6) — 2 dmg/stack/enemy turn'},
    {id:'weaken',  icon:'🌀',name:'Weaken',      cost:12,desc:'Enemy ATK -40% for 2 turns'},
  ];
  if(classKey==='warlord'){base.splice(1,1);} // Bloodrage is now a board power, not a spell
  if(classKey==='templar')return base; // all 4
  const extra=skillsTaken.has('t_allspells');
  return extra?base:base.slice(0,3);
}
function buildSpellList(){
  const el=document.getElementById('spell-list');el.innerHTML='';
  for(const sp of getSpells()){
    const btn=document.createElement('button');
    btn.className='ab-btn class-ab';btn.dataset.c=classData.color;btn.dataset.id=sp.id;
    const disc=skillsTaken.has('a_discount')?2:0;
    const cost=Math.max(1,sp.cost-disc);
    btn.innerHTML=`${sp.icon} ${sp.name}<span class="ab-cost">${cost} MP</span>`;
    btn.title=sp.desc;btn.setAttribute("aria-description",sp.desc);btn.onclick=()=>castSpell(sp.id);
    el.appendChild(btn);
  }
  updateSpellButtons();
}
function updateSpellButtons(){
  const disc=skillsTaken.has('a_discount')?2:0;
  for(const sp of getSpells()){
    const btn=document.querySelector(`[data-id="${sp.id}"]`);if(!btn)continue;
    btn.disabled=player.mp<Math.max(1,sp.cost-disc)||(manaDrainTurns>0&&sp.id!='rage');
  }
}

// ── BOARD POWERS ──────────────────────────────────────
function buildBPList(){
  const el=document.getElementById('bp-list');el.innerHTML='';
  if(skillsTaken.has('wc_reroll')){
    const btn=document.createElement('button');
    btn.className='bp-btn';btn.textContent='🎲 Reroll';btn.disabled=!rerollAvail;
    btn.onclick=rerollBoard;el.appendChild(btn);
  }
  for(const[id,bp]of Object.entries(BP_DATA)){
    if(id==='rage'&&classKey!=='warlord')continue; // Bloodrage is Warlord-exclusive
    const btn=document.createElement('button');
    btn.className='bp-btn';btn.id='bp-'+id;btn.onclick=()=>activateBP(id);
    const locked=!bpUnlocked.has(id);
    if(locked)btn.classList.add('locked');
    const isDelete=(id==='delete');
    const prog=document.createElement('div');prog.className='bp-progress';prog.id='bp-prog-'+id;
    prog.style.width=isDelete?'100%':'0%';
    const lbl=document.createElement('div');lbl.className='bp-label';
    const chargeSpan=document.createElement('span');chargeSpan.className='bp-charge';chargeSpan.id='bp-chg-'+id;
    chargeSpan.textContent=isDelete?(deletePurgeAvail>0?'Ready':'Used'):`0 / ${bp.threshold}`;
    lbl.innerHTML=`${bp.icon} ${bp.name}`;lbl.appendChild(chargeSpan);
    btn.appendChild(lbl);btn.appendChild(prog);btn.title=bp.desc;btn.setAttribute("aria-description",bp.desc);
    el.appendChild(btn);
  }
  updateBPUI();
}
function updateBPUI(){
  for(const[id,bp]of Object.entries(BP_DATA)){
    const btn=document.getElementById('bp-'+id);if(!btn)continue;
    const chg=document.getElementById('bp-chg-'+id);
    const prog=document.getElementById('bp-prog-'+id);
    const active=baState.mode===id;
    const locked=!bpUnlocked.has(id);
    btn.classList.toggle('active',active);
    if(id!=='delete'&&id!=='rage')btn.setAttribute('aria-pressed',active);
    btn.classList.toggle('locked',locked);
    if(id==='delete'){
      if(chg)chg.textContent=deletePurgeAvail>0?'Ready':'Used';
      if(prog)prog.style.width='100%';
      btn.disabled=locked||deletePurgeAvail<=0;
    } else {
      const c=bpCharges[id]||0;const t=bp.threshold;
      if(chg)chg.textContent=active?'Cancel':`${c} / ${t}`;
      if(prog)prog.style.width=(Math.min(c/t,1)*100)+'%';
      btn.disabled=locked||c<t;
    }
  }
}

