'use strict';
// ═══════════════════════════════════════════════════════
//  GEM CLICK
// ═══════════════════════════════════════════════════════
function clickGem(r,c){
  if(resolving||transitioning)return;
  if(baState.mode){handleBPTarget(r,c);return;}
  if(movesLeft<=0)return;
  const t=board[r][c];
  const carry=t==='K'&&canMoveBomb();
  if(t==='S'||t==='K'&&!carry||typeof t==='object'){shakeGem(r,c);addLog('🪨 Cannot move this tile!');return;}
  if(isHeld(r,c)){shakeGem(r,c);addLog('This gem is held in place.');return;}
  if(enemy.mageShield&&!enemy.mageShieldOpen&&t==='S')return;

  if(!selected){selected=[r,c];renderBoard();updateUI();return;}
  const[sr,sc]=selected;
  if(sr===r&&sc===c){selected=null;renderBoard();updateUI();return;}
  const dr=Math.abs(r-sr),dc=Math.abs(c-sc);
  // A bomb only trades places with a gem right next to it.
  const range=carry||board[sr][sc]==='K'?1:getSwapRange();
  if(dr>range||dc>range||carry&&board[sr][sc]==='K'){selected=[r,c];renderBoard();return;}
  selected=null;
  doSwap(sr,sc,r,c);
}

// ═══════════════════════════════════════════════════════
//  SWAP
// ═══════════════════════════════════════════════════════
async function doSwap(r1,c1,r2,c2){
  resolving=true;setTurn('chain');
  // Save originals so we can restore on undo
  const _orig1=board[r1][c1],_orig2=board[r2][c2];
  [board[r1][c1],board[r2][c2]]=[board[r2][c2],board[r1][c1]];
  renderBoard();await sleep(100);
  const _swapKeys=new Set([`${r1},${c1}`,`${r2},${c2}`]);
  let groups=findTriggeredGroups(_swapKeys);
  if(!groups.length){
    board[r1][c1]=_orig1;board[r2][c2]=_orig2;
    renderBoard();resolving=false;setTurn('your');addLog('No match — swap undone.');return;
  }
  movesLeft--;
  startAction();
  newColorDraw();
  count('moves');
  lastClear={};
  if(_orig1==='K'||_orig2==='K')useBombMove();
  // Convert any Shard gem that stayed on board (wasn't cleared) into a normal gem
  if(_orig1==='D'&&board[r2]&&board[r2][c2]==='D'){const b=['R','B','G','Y','P'];board[r2][c2]=b[Math.floor(gemChance()*5)];}
  if(_orig2==='D'&&board[r1]&&board[r1][c1]==='D'){const b=['R','B','G','Y','P'];board[r1][c1]=b[Math.floor(gemChance()*5)];}
  // That new color may extend the shape being cleared.
  groups=findTriggeredGroups(_swapKeys);
  const m=uniqueCells(groups);
  // 💎 Shard gem: award shards equal to match size when a Shard gem was involved in the swap
  if(_orig1==='D'||_orig2==='D'){
    const paid=earnShards(m.length);
    addLog(`💎 Shard gem! +${paid} Shards (total: ${gcMeta.shards})`,'xp');
    floatTxt(`+${paid} 💎`,'#b06ef3');updateShardUI();
  }
  try { await resolveMatches(groups); } catch(e){ console.error('resolveMatches:',e); }
  endGemBoosts();
  // ALWAYS clear resolving — never leave the game locked
  resolving=false;
  if(transitioning){ setTurn('chain'); return; }
  checkEggClusters();
  let drawn=false;   // drawing the board again would cut the foe's animation short
  if(!transitioning&&enemy.onMove){
    const before=foeShow('photo');
    await enemy.onMove();
    renderBoard();updateUI();
    foeShow('changes',before);
    drawn=true;
    checkEnemyDead();
  }
  if(transitioning)return;
  if(movesLeft<=0){
    resolving=true;drawn=false;
    try { await enemyTurn(); } catch(e){ console.error('enemyTurn:',e); }
    resolving=false;
    if(transitioning){ setTurn('chain'); return; }
    startPlayerTurn();
    if(classKey==='templar'&&skillsTaken.has('t_mana_surge')&&player.mp>=player.maxMp){
      dealEnemyDmg(2);checkEnemyDead();addLog('⚡ Mana Surge: 2 dmg','atk');
    }
  }
  if(!transitioning){
    if(drawn)updateUI();
    else renderAll();
    resolving=false;setTurn('your');
  }
}

