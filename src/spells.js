'use strict';
// ═══════════════════════════════════════════════════════
//  SPELLS
// ═══════════════════════════════════════════════════════
async function castSpell(id){
  if(resolving||transitioning)return;
  if(movesLeft<=0)return; // spell casting costs a move
  const disc=skillsTaken.has('a_discount')?2:0;
  const spells=getSpells();const sp=spells.find(s=>s.id===id);if(!sp)return;
  const cost=Math.max(1,sp.cost-disc);
  if(player.mp<cost){addLog('Not enough mana!');return;}
  combo=0; // A paid spell spends an action without matching gems.
  let casts=1;
  const castCount=skillsTaken.has('a_quadcast')?4:3;
  if(classKey==='arcanist'&&tripleReady){casts=castCount;tripleReady=false;manaFullTurns=0;addLog(`⚡ TRIPLE CAST! (×${castCount})`,'shape');}
  for(let i=0;i<casts;i++){
    if(player.mp<cost)break;
    const overload=skillsTaken.has('a_overload')&&player.mp===player.maxMp;
    player.mp-=cost;playSound('spell');
    if(classKey==='arcanist'&&skillsTaken.has('a_chain'))spellChainBonus=true;
    if(overload){dealEnemyDmg(8);addLog('💜 Overload: 8 dmg','atk');}
    if(id==='fireball'){dealEnemyDmg(20);addLog('🔥 Fireball! 20 dmg','atk');flashEnemy();}
    if(id==='mend'){
      const _mheal=22;
      if(classKey==='sentinel'){
        const _mov=Math.max(0,player.hp+_mheal-player.maxHp);
        if(_mov>0){pShield=Math.min(maxShield,pShield+_mov);addLog(`🛡️ Mend overheal → +${_mov} shield`,'heal');}
      }
      player.hp=Math.min(player.maxHp,player.hp+_mheal);addLog('✨ Mend: +22 HP','heal');
    }
    if(id==='venom'){poisonStacks=Math.min(6,poisonStacks+2);addLog(`☠️ Venom: ${poisonStacks} stacks (${poisonStacks*2}/turn max 6)`,'atk');}
    if(id==='weaken'){enemy.weakenTurns=(enemy.weakenTurns||0)+2;addLog('🌀 Weaken: ATK -40% × 2 turns','sys');}
  }
  checkEnemyDead();
  if(transitioning){updateUI();return;} // enemy just died — don't burn the move
  // Spell costs one of the player's 3 moves
  movesLeft--;
  updateUI();
  if(movesLeft<=0){
    resolving=true;
    try{await enemyTurn();}catch(e){console.error('enemyTurn after spell:',e);}
    resolving=false;
    if(!transitioning){
      movesLeft=3;
      if(classKey==='arcanist'){
        if(player.mp>=player.maxMp)manaFullTurns++;else{manaFullTurns=0;tripleReady=false;}
        if(manaFullTurns>=3)tripleReady=true;
      }
      renderAll();setTurn('your');
    }
  }
}

