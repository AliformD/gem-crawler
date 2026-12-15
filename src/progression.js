'use strict';
// ═══════════════════════════════════════════════════════
//  LEVEL UP & SKILL TREE
// ═══════════════════════════════════════════════════════
function checkLevelUp(){
  while(player.xp>=player.xpNext){
    player.xp-=player.xpNext;player.level++;
    player.maxHp+=15+metaLvlHp*2;player.hp=Math.min(player.maxHp,player.hp+(15+metaLvlHp*2));
    player.maxMp+=5;player.xpNext=Math.floor(player.xpNext*1.6); // BALANCE: 1.45→1.6 steeper curve
    addLog(`⬆️ Level ${player.level}! +${15+metaLvlHp*2} HP +5 MP`,'xp');floatTxt(`Level ${player.level}!`,'#b06ef3');
    // BALANCE: skill point every 3 levels (was 2 — too frequent)
    if(player.level>=4&&(player.level-4)%3===0){
      const tier=Math.floor((player.level-4)/3);
      const tree=SKILL_TREES[classKey];
      if(tier<tree.length)pendingSkillTiers.push(tier);
    }
  }
}

function canLearnSkill({id}){
  if(skillsTaken.has(id)||id==='t_allspells')return false;
  const power=id.split('_unlock_')[1];
  return !power||!bpUnlocked.has(power);
}

function showNextSkillTier(){
  if(!pendingSkillTiers.length)return;
  const tier=pendingSkillTiers.shift();
  const tree=SKILL_TREES[classKey];
  if(!tree||tier>=tree.length)return;
  const opts=tree[tier].filter(canLearnSkill);
  if(!opts.length){
    if(pendingSkillTiers.length)showNextSkillTier();
    else showRewardScreen();
    return;
  }
  document.getElementById('ov-title').textContent='Level Up!';
  document.getElementById('ov-title').style.color='var(--purple)';
  document.getElementById('ov-sub').textContent=`Choose an upgrade (Tier ${tier+1} of ${tree.length}):`;
  document.getElementById('ov-grid').innerHTML='';
  document.getElementById('ov-btn').style.display='none';
  document.getElementById('ov-skill').style.display='flex';
  const sg=document.getElementById('ov-skill');sg.innerHTML='';
  const row=document.createElement('div');row.className='skill-row';
  for(const sk of opts){
    const card=document.createElement('div');
    card.className='skill-card';
    card.innerHTML=`<div class="sk-icon">${sk.icon}</div><div class="sk-name">${sk.name}</div><div class="sk-desc">${sk.desc}</div>`;
    card.onclick=()=>pickSkill(sk,tier);
    row.appendChild(card);
  }
  sg.appendChild(row);
  overlayMode='skill';document.getElementById('overlay').style.display='flex';
}

function pickSkill(sk,tier){
  skillsTaken.add(sk.id);
  applySkill(sk.id);
  addLog(`🌟 Skill: ${sk.name}!`,'xp');
  document.getElementById('overlay').style.display='none';
  document.getElementById('ov-skill').style.display='none';
  buildSpellList();buildBPList();
  // show next pending tier if any
  if(pendingSkillTiers.length)setTimeout(showNextSkillTier,300);
  else showRewardScreen();
}

function applySkill(id){
  if(id==="t_mpbig")player.maxMp+=20;
  if(id==='a_discount'){}// handled in getSpells cost calc
  if(id==='a_mpbonus'){player.maxMp+=15;addLog('+15 max mana','sys');}
  if(id==='s_shieldmax'){maxShield=80;}
  if(id==='s_colossus_passive'){}// passive, handled in enemy turn
  if(id==='m_buy_cheap'){}// handled in reward screen
  if(id==='m_goldarmor'){goldArmorAvail=true;}
  // unlock board powers
  const unlockMap={
    w_unlock_smash:'smash',w_unlock_extend:'extend',
    s_unlock_recolor:'recolor',s_unlock_inject:'inject',
    a_unlock_delete:'delete',a_unlock_smash:'smash',
    m_unlock_inject:'inject',m_unlock_recolor:'recolor',
    wc_unlock_inject:'inject',wc_unlock_delete:'delete',
    t_unlock_smash:'smash',t_unlock_recolor:'recolor',
    t_allspells:'allspells',
  };
  if(unlockMap[id]&&unlockMap[id]!=='allspells')bpUnlocked.add(unlockMap[id]);
  if(id==='t_allspells'){buildSpellList();}
}

