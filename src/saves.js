'use strict';
// ═══════════════════════════════════════════════════════
//  SAVING A RUN
// ═══════════════════════════════════════════════════════
// A run is saved every time the map opens. Leaving during a fight brings the
// player back to the map just before that fight.
const allRelics=()=>[...RELIC_POOL,...expeditionRelics];

function saveRun(){
  countGold();
  deck.forEach(meetCard);
  best('bestRow',(world-1)*15+(currentNodeId===null?1:mapData.nodes[currentNodeId].layer+1));
  profile.run={
    hero:classKey,world,seed:runSeed,daily,score,killCount,currentNodeId,runShardPay,shardChange,
    player:{...player},
    startShards:runStartShards,startXP:runStartXP,shardsSince:0,
    // Foes are looked up again by id, and a shop is never reopened.
    nodes:mapData.nodes.map(({foe,stock,event,loot,...node})=>node),
    relics:relics.map(relic=>relic.id),
    skills:[...skillsTaken],powers:[...bpUnlocked],
    deck,classCards,cardGrowth,bag,campBoost,campRow,
    maxShield,pShield,goldBank,goldDelays,frenzyCount,frenzyReady,
    supplies:pendingConsumables,found:heroesFound,stats:runStats,
    angelUsed,roped,baited,
    medals:runAchievements.map(({id})=>id)
  };
  saveMeta();
}
function forgetRun(){
  if(!profile.run)return;
  profile.run=null;
  saveMeta();
}

function resumeRun(){
  const saved=structuredClone(profile.run);
  // Shards from the unfinished fight are earned again when it is replayed.
  loadMeta(saved.hero).shards=Math.max(0,loadMeta(saved.hero).shards-saved.shardsSince);
  runSeed=saved.seed??freshSeed();   // older saves have none
  daily=saved.daily??'';
  resetRun(saved.hero);
  ({world,score,killCount,currentNodeId,runShardPay,shardChange,deck,classCards,
    maxShield,pShield,goldBank,goldDelays,frenzyCount,frenzyReady}=saved);
  // Saves from step 2 only knew plain and upgraded cards.
  for(const card of [...deck,...classCards])card.rank??=card.up?2:1;
  // Hero cards that were replaced since then.
  for(const card of classCards)card.id=cardNow(card.id);
  bag=saved.bag??[];
  cardGrowth=saved.cardGrowth??{};
  campBoost=saved.campBoost??{};
  // An older save has no time to catch up on.
  campRow=saved.campRow??(currentNodeId===null?-1:saved.nodes[currentNodeId].layer);
  applyBoosts();
  player=saved.player;
  runStats=saved.stats??{};
  lastGold=player.gold;
  runStartShards=saved.startShards;
  runStartXP=saved.startXP;
  skillsTaken=new Set(saved.skills);
  bpUnlocked=new Set(saved.powers);
  if(player.level>=POWER_LEVEL)learnHeroPower();   // it used to be a talent
  pendingConsumables=saved.supplies;
  heroesFound=saved.found;
  angelUsed=!!saved.angelUsed;
  roped=!!saved.roped;
  baited=!!saved.baited;
  // An older save does not list them.
  runAchievements=allAchievements().filter(({id})=>saved.medals?.includes(id));
  mapData={nodes:saved.nodes};
  for(const node of mapData.nodes)if(node.enemyId)node.foe=foeById(node.enemyId);
  completedNodes=new Set(mapData.nodes.filter(node=>node.completed).map(node=>node.id));
  for(const id of saved.relics)equipRelic(allRelics().find(relic=>relic.id===id));
  document.getElementById('screen-title').classList.remove('active');
  showMapScreen();
}

function describeRun(run){
  const row=run.currentNodeId===null?1:run.nodes[run.currentNodeId].layer+2;
  return `${run.daily?'Daily run · ':''}${CLASSES[run.hero].name} · World ${run.world} · Row ${row} · Level ${run.player.level}`;
}

// ── SAVE SLOTS ───────────────────────────────────────
function describeSave(save){
  if(!save)return 'Empty';
  const heroes=save.unlocked.length;
  const best=Math.max(0,...Object.values(save.heroes).map(hero=>hero.bestWorld));
  const shards=Object.values(save.heroes).reduce((sum,hero)=>sum+hero.shards,0);
  return `${heroes} hero${heroes===1?'':'es'} · ${best?`World ${best} cleared`:'World 1 not cleared yet'} · 💎\u00a0${shards}`;
}

function showSaves(){
  const dialog=document.getElementById('saves-menu');
  const list=document.getElementById('save-list');
  list.replaceChildren();
  SLOT_KEYS.forEach((key,slot)=>{
    const current=!devMode&&slot===activeSlot;
    let save=null,broken=false;
    try{save=peekProfile(key);}catch{broken=true;}
    const row=document.createElement('section');
    row.className='save-slot'+(current?' current':'');
    row.innerHTML=`<h3>Save ${slot+1}${current?' <span>Playing now</span>':''}</h3>
      <p>${broken?'This save can\'t be read. It was left untouched.':describeSave(save)}</p>
      ${save?.run?`<p class="save-run">Run in progress: ${describeRun(save.run)}</p>`:''}`;
    const buttons=document.createElement('div');
    const add=(label,action,kind='')=>{
      const button=document.createElement('button');
      button.textContent=label;
      button.className=kind;
      button.onclick=async()=>{await action();updateClassCards();showSaves();};
      buttons.append(button);
    };
    if(!current&&!broken)add(save?'Load':'Start new',()=>openProfile(slot,false),'main');
    if(save)add('Career',()=>showCareer(current?profile:save,`Save ${slot+1} career`));
    if(save)add('Move to another device',()=>showExport(slot,current?profile:save));
    if(!current&&!broken)add('Copy my game here',async()=>{
      if(save&&!await ask(`Replace Save ${slot+1} with a copy of the game you are playing?`,'Replace'))return;
      remember(key,JSON.stringify(profile));
    });
    if(save||broken)add('Erase',async()=>{
      if(!await ask(`Erase Save ${slot+1}? This can't be undone.`,'Erase'))return;
      localStorage.removeItem(key);
      if(current)openProfile(slot,false);
    },'danger');
    row.append(buttons);
    list.append(row);
  });
  const replaced=replacedSave();
  if(replaced){
    const row=document.createElement('section');
    row.className='save-slot replaced';
    row.innerHTML=`<h3>Before the last load</h3><p>${describeSave(replaced.save)}</p>
      ${replaced.save.run?`<p class="save-run">Run in progress: ${describeRun(replaced.save.run)}</p>`:''}<div></div>`;
    row.lastElementChild.append(moveButton(`Bring back to Save ${replaced.slot+1}`,async()=>{
      await bringBack();
      updateClassCards();
      showSaves();
    }));
    list.append(row);
  }
  if(!dialog.open)dialog.showModal();
}
