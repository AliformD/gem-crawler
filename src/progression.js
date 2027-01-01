'use strict';

function checkLevelUp(){
  while(player.xp>=player.xpNext){
    player.xp-=player.xpNext;
    player.level++;
    // A linear XP curve keeps late talents within reach across multiple worlds.
    player.xpNext+=10;
    const hpGain=15;
    player.maxHp+=hpGain;
    player.hp=Math.min(player.maxHp,player.hp+hpGain);
    player.maxMp+=classData.mpLevel;
    addLog(`⬆️ Level ${player.level}! +${hpGain} HP +${classData.mpLevel} MP`,'xp');
    floatTxt(`Level ${player.level}!`,'#b06ef3');
    const tier=TALENT_LEVELS.indexOf(player.level);
    if(tier>=0)pendingSkillTiers.push(tier);
    if(player.level===POWER_LEVEL)learnHeroPower();
  }
}

function learnHeroPower(){
  const {power}=HERO_GEMS[classKey];
  if(bpUnlocked.has(power))return;
  bpUnlocked.add(power);
  addLog(`${BP_DATA[power].icon} New board power: ${BP_DATA[power].name}!`,'xp');
  buildBPList();
}

function learnedTalents(){
  return SKILL_TREES[classKey].flat().filter(skill=>skillsTaken.has(skill.id));
}

function nextTalentLevel(){
  return TALENT_LEVELS.find(level=>level>player.level)??null;
}

function canLearnSkill({id}){
  return !skillsTaken.has(id);
}

function showNextSkillTier(){
  if(!pendingSkillTiers.length)return;
  const tier=pendingSkillTiers.shift();
  const tree=SKILL_TREES[classKey];
  openScreen({mode:'skill',scene:'skill',title:TALENT_THEMES[tier],
    text:`Level ${TALENT_LEVELS[tier]} · Choose one talent`});
  const grid=document.getElementById('ov-skill');
  grid.style.display='flex';
  grid.innerHTML='';
  const path=document.createElement('div');
  path.className='talent-path';
  TALENT_LEVELS.forEach((level,index)=>{
    const step=document.createElement('span');
    step.className=index===tier?'current':index<tier?'learned':'';
    step.textContent=level;
    step.title=TALENT_THEMES[index];
    path.appendChild(step);
  });
  grid.appendChild(path);
  if(TALENT_LEVELS[tier]===POWER_LEVEL){
    const power=BP_DATA[HERO_GEMS[classKey].power];
    const note=document.createElement('div');
    note.className='new-power';
    note.innerHTML=`<span class="sk-icon">${itemArt(power)}</span><p><small>New board power</small><strong>${power.name}</strong>${power.desc}.</p>`;
    grid.appendChild(note);
  }
  const row=document.createElement('div');
  row.className='skill-row';
  for(const sk of tree[tier]){
    const card=document.createElement('button');
    card.className='skill-card';
    if(sk.kind)card.dataset.kind=sk.kind;
    card.innerHTML=`<span class="sk-icon">${itemArt(sk)}</span>${sk.kind?`<span class="sk-kind">${TALENT_KINDS[sk.kind]}</span>`:''}<span class="sk-name">${sk.name}</span><span class="sk-desc">${sk.desc}</span>`;
    card.onclick=()=>pickSkill(sk,tier);
    row.appendChild(card);
  }
  grid.appendChild(row);
  const chosen=learnedTalents();
  if(chosen.length){
    const build=document.createElement('div');
    build.className='talent-build';
    build.innerHTML='Learned '+chosen.map(skill=>kitTile(skill,'talent')).join('');
    grid.appendChild(build);
  }
}

function pickSkill(sk,tier){
  const options=SKILL_TREES[classKey][tier];
  if(!options.includes(sk)||options.some(option=>skillsTaken.has(option.id)))return;
  skillsTaken.add(sk.id);
  applySkill(sk.id);
  addLog(`🌟 Talent: ${sk.name}!`,'xp');
  document.getElementById('overlay').style.display='none';
  document.getElementById('ov-skill').style.display='none';
  buildBPList();
  updateUI();
  if(pendingSkillTiers.length)showNextSkillTier();
  else onSkillsComplete();
}

function applySkill(id){
  if(id==='t_mpbig')player.maxMp+=TALENT.capacitor;
  if(id==='a_mpbonus')player.maxMp+=TALENT.reserves;
  if(id==='s_shieldmax')maxShield+=40;
  if(id==='m_goldarmor')goldArmorAvail=PACE;
  if(id==='sanctum')maxShield+=40;
  if(id==='resolve'){
    player.maxHp+=45;
    player.hp+=45;
  }
}
