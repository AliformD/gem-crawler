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
    g.dataset.t=(typeof t==='object') ? t.type : baseGem(t);
    if(isCharged(t))g.dataset.charged='';
    // special tile rendering
    if(typeof t==='object'){
      g.dataset.special=t.special;
      g.textContent=TILES[t.special].icon;
      const timerEl=document.createElement('div');
      timerEl.className='egg-timer';
      timerEl.textContent=t.counter??'';
      g.appendChild(timerEl);
    } else {
      g.textContent = isCharged(t) ? BP_DATA[HERO_GEMS[classKey].power].icon : GEM_ICONS[baseGem(t)] || '?';
    }
    if(isShiny(t)){
      g.dataset.shiny='';
      // The board is drawn again after every step, so the light starts where it was.
      g.insertAdjacentHTML('beforeend',`<i class="gem-shine" style="--at:-${Math.round(performance.now())%3600}ms"></i>`);
    }
    // Marks on the gem and covers on its square, from src/worlds/
    const mark=markOf(t),cover=coverAt(r,c);
    if(mark){
      g.dataset.mark=mark.id;
      g.insertAdjacentHTML('beforeend',`<i class="gem-mark">${mark.icon||''}</i>`);
    }
    if(cover){
      const {kind,count}=squares[`${r},${c}`];
      g.dataset.cover=kind;
      g.insertAdjacentHTML('beforeend',`<i class="gem-cover" data-count="${count}">${cover.icon||''}</i>`);
    }
    if(isHeld(r,c))g.classList.add('held');
    // Mage shield highlight on matching gems
    if(enemy.mageShield&&!enemy.mageShieldOpen&&baseGem(t)===enemy.mageShieldColor){
      const overlay=document.createElement('div');
      overlay.className='mage-shield-gem';
      overlay.style.background=gemColorCSS(baseGem(t))+'44';
      overlay.style.border='1px solid '+gemColorHex(baseGem(t));
      g.appendChild(overlay);
    }
    // selection
    if(selected&&selected[0]===r&&selected[1]===c)g.classList.add('sel');
    // normal range highlight
    if(selected&&!resolving&&!baState.mode){
      const carry=canMoveBomb();
      const range=t==='K'||board[selected[0]][selected[1]]==='K'?1:getSwapRange();
      const dr=Math.abs(r-selected[0]),dc=Math.abs(c-selected[1]);
      if(dr+dc>0&&dr<=range&&dc<=range&&t!=='S'&&(t!=='K'||carry)&&typeof t!=='object'&&!isHeld(r,c))g.classList.add('inrange');
    }
    if(t==='K'&&(canMoveBomb()||baState.mode==='aim'&&baState.card.id==='light_fuse'))g.classList.add('bomb-ready');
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
        else{const dr=Math.abs(r-sr),dc=Math.abs(c-sc);if(dr<=3&&dc<=3&&t!=='S'&&t!=='K'&&typeof t!=='object'&&!isHeld(r,c))g.classList.add('ext-tgt');}
      }
    }
    if(baState.pick?.[0]===r&&baState.pick[1]===c)g.classList.add('recolor-target');
    else if(baState.pick&&baState.mode==='inject'&&Math.abs(baState.pick[0]-r)<2&&Math.abs(baState.pick[1]-c)<2&&typeof t==='string'&&t!=='S'&&t!=='K')g.classList.add('inject-near');
    g.onclick=()=>clickGem(r,c);
    el.appendChild(g);
  }
  if(!baState.pick)return;
  if(baState.mode==='aim'){
    markAim(...baState.pick);
    showAimChoices(el,...baState.pick);
  }else showColorPicker(el,...baState.pick);
}

// The six colors open beside the chosen gem and stay inside the board.
function showColorPicker(el,r,c){
  // Inject may also paint the gems around, so keep those in view.
  const reach=baState.mode==='inject'?1:0;
  openPicker(el,r,c,'New color',RECOLORS.map(color=>{
    const choice=document.createElement('button');
    choice.type='button';
    choice.disabled=color===baseGem(board[r][c]);
    choice.innerHTML=`<span class="gem" data-t="${color}" aria-hidden="true">${GEM_ICONS[color]}</span>${tileNames[color]}`;
    choice.onclick=()=>{
      el.focus({preventScroll:true});   // the button is about to disappear
      paintPicked(color);
    };
    return choice;
  }),Math.max(0,r-reach),Math.min(ROWS-1,r+reach));
}
// A row of buttons beside one tile, clear of the rows `from` to `to`.
function openPicker(el,r,c,label,buttons,from=r,to=r){
  const picker=document.createElement('div');
  picker.className='color-picker';
  picker.setAttribute('role','group');
  picker.setAttribute('aria-label',label);
  picker.append(...buttons);
  el.append(picker);
  const gem=document.getElementById(`cell-${r}-${c}`);
  const left=gem.offsetLeft+gem.offsetWidth/2-picker.offsetWidth/2;
  const top=document.getElementById(`cell-${from}-${c}`),bottom=document.getElementById(`cell-${to}-${c}`);
  const above=top.offsetTop-picker.offsetHeight-8;
  picker.style.left=Math.max(4,Math.min(left,el.clientWidth-picker.offsetWidth-4))+'px';
  picker.style.top=(above>=4?above:bottom.offsetTop+bottom.offsetHeight+8)+'px';
  picker.querySelector('button:enabled').focus({preventScroll:true});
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

function renderEnemyPortrait(e){
  const art=document.getElementById('e-art');
  if(art.dataset.enemy===e.id)return;
  art.dataset.enemy=e.id;
  art.classList.add('illustrated');
  art.textContent='';
  art.classList.toggle('own',hasOwnPicture(e));
  art.style.backgroundPosition=portraitPosition(e);
  art.classList.remove('reeling','enemy-lunging');
  document.getElementById('e-hp-bar').parentElement.removeAttribute('aria-valuenow');
}

// ── TURN TRACK ───────────────────────────────────────
// Everything counts in moves, because moves are all the player controls.
const movesUntilAttack=()=>Math.max(1,movesLeft)+3*(Math.max(1,enemy.timer)-1);
const countMoves=count=>count===1?'1 move':count+' moves';
function renderTurnTrack(damage){
  const track=document.getElementById('turn-track');
  const total=movesUntilAttack();
  const mine=document.getElementById('turn-badge').classList.contains('your');
  // One gem per move, in groups that end with the enemy's turn.
  let html='';
  for(let i=0;i<total;i++){
    if(i&&i>=movesLeft&&(i-movesLeft)%3===0)html+='<span class="turn-gap" data-tip="Enemy turn|The enemy acts here, but does not attack yet."></span>';
    html+=`<i class="${i===0&&mine?'next':''}"></i>`;
  }
  track.innerHTML=html+`<b class="strike" data-tip="Attack|The enemy hits you for ${damage}. You draw a card.">${art('wins')} ${damage}</b>`;
  track.classList.toggle('danger',total===1);
  track.classList.toggle('long',total>6);
  track.classList.toggle('spending',!!selected);
  document.getElementById('turn-note').textContent=!mine?'':total===1?'Your next move sets off the attack!':
    `${countMoves(total)} until it attacks`;
}

function updateUI(){
  if(!enemy)return;   // a loaded run has no fight on screen yet
  updateComboBadge();
  countGold();
  checkAchievements();
  renderBag(document.getElementById('bag'));
  document.getElementById('board').dataset.boost=[...gemBoosts].join(' ');
  document.getElementById('save-log').hidden=!devMode;
  const e=enemy;
  // enemy
  renderEnemyPortrait(e);
  document.getElementById('e-name').textContent=e.name;
  document.getElementById('e-type').textContent=e.type+(e.berserkTriggered?' 🔥':'');
  document.getElementById('e-tip').textContent=foeTip(e);
  const tc=e.timer<=1?'#ff4444':e.timer<=2?'#f5a742':'#e87070';
  const _atk=e.attack?Math.round(e.attack(e.atk)):e.atk;
  const _prev=e.weakenTurns>0?Math.floor(_atk*0.6):_atk;
  const _wk=e.weakenTurns>0?' <span style="color:#9080ff;font-size:.75em">(weakened)</span>':'';
  document.getElementById('e-intent').innerHTML=`${art('wins')} Hits for <span style="color:#ff7070;font-weight:700">${_prev}</span> in <span style="color:${tc};font-weight:700">${countMoves(movesUntilAttack())}</span>${_wk}`;
  renderTurnTrack(_prev);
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
  const venom=poisonStacks*2+(lasting.venom?.value||0)*4;
  if(venom>0){pd.style.display='block';document.getElementById('e-poison-dmg').textContent=venom;}
  else pd.style.display='none';
  // colossus warn
  const cw=document.getElementById('colossus-warn');
  if(e.colossus){cw.style.display='block';cw.textContent=`⚠️ Heals in ${Math.max(0,e.healThreshold-e.colossusNoHitTurns)} turns without a 4+ match`;}
  else{
    const status=e.status?.()||'';
    cw.style.display=status?'block':'none';
    cw.textContent=status;
  }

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
  document.getElementById('p-class-badge').innerHTML=`${art(classKey)} ${classData.name}`;
  // passive hint
  let ph='';
  if(classKey==='warlord'){const _ft=skillsTaken.has('w_frenzy2')?3:4,_rem=_ft-(frenzyCount%_ft);ph=frenzyReady?'😤 FRENZY READY - next ⚔️ match ×3 dmg!':`Frenzy: ${_rem} more ⚔️ match${_rem===1?'':'es'} → ×3 dmg`;}
  if(classKey==='sentinel')ph='💚 gems deal '+(skillsTaken.has('s_briar')?6:3)+' dmg each. Extra healing becomes shield.';
  if(classKey==='arcanist')ph=tripleReady?'⚡ TRIPLE CAST READY':`Triple: ${3-manaFullTurns} turns at full mana`;
  if(classKey==='merchant')ph=enemy.delayed?'💰 Bribed: the enemy waits 1 more turn':'Groups of 4+ gold gems bribe the enemy to wait. Once per attack.';
  if(classKey==='wildcard'){const r=getSwapRange();ph=r>1?`Extended range ACTIVE (combo ${combo})`:`Extended range at combo ${skillsTaken.has('wc_comboless')?1:2}`;}
  if(classKey==='templar')ph='💧 gems deal '+(skillsTaken.has('t_blueatkbonus')?4:2)+' dmg each';
  document.getElementById('p-passive').textContent=ph;
  // player debuffs
  const deb=document.getElementById('p-debuffs');
  deb.innerHTML='';
  if(playerPoison>0){const d=document.createElement('div');d.className='poison-badge';d.style.color='#4ecb71';d.textContent=`🤢 Poisoned: ${playerPoison} stacks (${playerPoison} HP/turn)`;deb.appendChild(d);}
  if(manaDrainTurns>0){const d=document.createElement('div');d.className='poison-badge';d.style.color='#4a9eff';d.textContent=`🐟 Mana Drain: ${manaDrainTurns} turns remaining`;deb.appendChild(d);}
  // bp charges
  updateBPUI();
  renderHand();
}

function updateShardUI(){
  const status=document.getElementById('save-status');
  if(status)status.hidden=storageAvailable;
  const el=document.getElementById('t-shards');
  if(el)el.textContent=gcMeta.shards;
}

// The first line of a hero card: its own board power and its four cards.
function heroKit(key){
  const power=BP_DATA[CLASSES[key].startPower];
  const cards=Object.values(CARDS).filter(card=>card.hero===key);
  return [power,...cards].map(item=>`<span class="kit-tile" title="${item.name}">${itemArt(item)}</span>`).join('');
}

function updateClassCards(){
  gcMeta=loadMeta();
  for(const [key,hero] of Object.entries(CLASSES)){
    const card=document.querySelector(`.cc[data-c="${hero.color}"]`);
    const locked=!isHeroUnlocked(key);
    card.setAttribute('aria-disabled',String(locked));
    card.querySelector('.cc-icon').innerHTML=art(key);
    card.querySelector('.cc-kit').innerHTML=heroKit(key);
    const info=card.querySelector('.hero-progress');
    if(locked){
      info.textContent=`🔒 ${HERO_UNLOCKS[key]}`;
    }else{
      const heroSave=loadMeta(key);
      const progress=heroSave.bestWorld?` · World ${heroSave.bestWorld} cleared`:'';
      info.textContent=`💎 ${heroSave.shards}${progress}`;
    }
  }
  const title=document.getElementById('title-shards');
  title.hidden=!profile.legacy;
  title.textContent=profile.legacy?`Claim ${profile.legacy} legacy shards in Upgrades`:'';
  const resume=document.getElementById('continue-run');
  resume.hidden=!profile.run;
  if(profile.run)resume.innerHTML=`<strong>▶ Continue</strong><span>${describeRun(profile.run)}</span>`;
  document.getElementById('open-saves').textContent=devMode?'💾 Saves':`💾 Save ${activeSlot+1}`;
  document.getElementById('open-dev').hidden=!devMode;
  document.getElementById('screen-title').classList.toggle('dev',devMode);
  updateShardUI();
}

function showMetaScreen(key=classKey){
  if(!isHeroUnlocked(key))key='warlord';
  const overlay=document.getElementById('meta-overlay');
  const grid=document.getElementById('meta-grid');
  const hero=loadMeta(key);
  const name=CLASSES[key].name;
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-label','Class upgrades');
  document.getElementById('meta-shards-disp').textContent=hero.shards;
  grid.replaceChildren();
  const panel=document.createElement('div');
  panel.className='hero-ledger';
  const options=Object.entries(CLASSES).map(([id,data])=>
    `<option value="${id}" ${id===key?'selected':''} ${isHeroUnlocked(id)?'':'disabled'}>${data.name}${isHeroUnlocked(id)?'':' · locked'}</option>`
  );
  const progress=hero.bestWorld?`Highest world cleared · ${hero.bestWorld}`:'No world cleared yet';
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
  const waiting=Math.floor(store().shards);
  if(waiting){
    const send=document.createElement('button');
    send.type='button';
    send.className='hero-claim';
    send.disabled=!!profile.run;
    send.textContent=profile.run?`🔒 ${waiting} shards in storage. Locked until your run ends`:`Send ${waiting} shards from storage to the ${name}`;
    send.onclick=()=>{
      sendShards(key);
      showMetaScreen(key);
    };
    grid.append(send);
  }
  if(profile.legacy){
    const claim=document.createElement('button');
    claim.className='hero-claim';
    claim.textContent=`Claim ${profile.legacy} legacy shards for ${name}`;
    claim.onclick=async()=>{
      if(!await ask(`Assign your old balance and refunded upgrade costs to ${name}? This one-time transfer is permanent.`,'Assign'))return;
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
    card.innerHTML=`<strong>${itemArt(upg)} ${upg.name} · ${level}</strong>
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
    reset.onclick=async()=>{
      if(!await ask(`Reset all ${name} upgrades and refund ${spent} shards to ${name}?`,'Reset'))return;
      refundUpgrades(key);
      showMetaScreen(key);
    };
    grid.append(reset);
  }
  updateClassCards();
  overlay.style.display='flex';
}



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

// ── BOARD POWERS ──────────────────────────────────────
function buildBPList(){
  const el=document.getElementById('bp-list');el.innerHTML='';
  if(skillsTaken.has('wc_reroll')){
    const btn=document.createElement('button');
    btn.className='bp-btn';btn.textContent='🎲 Reroll';btn.disabled=!rerollAvail;
    btn.onclick=rerollBoard;el.appendChild(btn);
  }
  for(const[id,bp]of Object.entries(BP_DATA)){
    if(!bpUnlocked.has(id))continue;   // powers stay a secret until they are learned
    const btn=document.createElement('button');
    btn.className='bp-btn';btn.id='bp-'+id;btn.onclick=()=>activateBP(id);
    const isDelete=(id==='delete');
    const prog=document.createElement('div');prog.className='bp-progress';prog.id='bp-prog-'+id;
    prog.style.width=isDelete?'100%':'0%';
    const lbl=document.createElement('div');lbl.className='bp-label';
    const chargeSpan=document.createElement('span');chargeSpan.className='bp-charge';chargeSpan.id='bp-chg-'+id;
    chargeSpan.textContent=isDelete?(deletePurgeAvail>0?'Ready':'Used'):`0 / ${bp.threshold}`;
    lbl.innerHTML=`<span>${itemArt(bp)} ${bp.name}</span>`;lbl.appendChild(chargeSpan);
    btn.appendChild(lbl);btn.appendChild(prog);btn.dataset.tip=`${bp.name}|${bp.desc}. ${id==='extend'?'The swap uses 1 move.':''}`;btn.setAttribute("aria-description",bp.desc);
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
    btn.classList.toggle('active',active);
    if(id!=='delete'&&id!=='rage')btn.setAttribute('aria-pressed',active);
    if(id==='delete'){
      if(chg)chg.textContent=deletePurgeAvail>0?'Ready':'Used';
      if(prog)prog.style.width='100%';
      btn.disabled=deletePurgeAvail<=0;
    } else {
      const c=bpCharges[id]||0;const t=bp.threshold;
      if(chg)chg.textContent=active?'Cancel':`${c} / ${t}`;
      if(prog)prog.style.width=(Math.min(c/t,1)*100)+'%';
      btn.disabled=c<t;
      btn.classList.toggle('ready',c>=t&&!active);
    }
  }
}

