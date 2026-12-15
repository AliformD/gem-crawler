'use strict';
// ═══════════════════════════════════════════════════════
//  GEM CLICK
// ═══════════════════════════════════════════════════════
function clickGem(r,c){
  if(resolving||transitioning)return;
  if(baState.mode){handleBPTarget(r,c);return;}
  if(movesLeft<=0)return;
  const t=board[r][c];
  if(t==='S'||t==='K'||typeof t==='object'){shakeGem(r,c);addLog('🪨 Cannot move this tile!');return;}
  if(enemy.mageShield&&!enemy.mageShieldOpen&&t==='S')return;

  if(!selected){selected=[r,c];renderBoard();return;}
  const[sr,sc]=selected;
  if(sr===r&&sc===c){selected=null;renderBoard();return;}
  const dr=Math.abs(r-sr),dc=Math.abs(c-sc);
  const range=getSwapRange();
  if(dr>range||dc>range||(dr+dc===0)){selected=[r,c];renderBoard();return;}
  selected=null;
  doSwap(sr,sc,r,c);
}

// ═══════════════════════════════════════════════════════
//  SWAP
// ═══════════════════════════════════════════════════════
async function doSwap(r1,c1,r2,c2){
  resolving=true;setTurn('chain');
  // Save originals so we can restore on undo (including wild adoption rollback)
  const _orig1=board[r1][c1],_orig2=board[r2][c2];
  [board[r1][c1],board[r2][c2]]=[board[r2][c2],board[r1][c1]];
  renderBoard();await sleep(100);
  // Wild gems adopt the best real color when swapped — pick whichever color creates the largest match
  const _adoptedWilds=new Set();
  if(board[r1][c1]==='W'){if(adoptWildColorInPlace(r1,c1))_adoptedWilds.add(`${r1},${c1}`);}
  if(board[r2][c2]==='W'){if(adoptWildColorInPlace(r2,c2))_adoptedWilds.add(`${r2},${c2}`);}
  const _swapKeys=new Set([`${r1},${c1}`,`${r2},${c2}`]);
  const _triggered=findMatchRuns().filter(run=>run.cells.some(([r,c])=>_swapKeys.has(`${r},${c}`)));
  const m=[...new Set(_triggered.flatMap(run=>run.cells.map(([r,c])=>`${r},${c}`)))].map(k=>k.split(',').map(Number));
  if(!m.length){
    // Restore originals (including any wild that adopted a color but found no match)
    board[r1][c1]=_orig1;board[r2][c2]=_orig2;
    renderBoard();resolving=false;setTurn('your');addLog('No match — swap undone.');return;
  }
  movesLeft--;
  // 💎 Shard gem: award shards equal to match size when a Shard gem was involved in the swap
  if((_orig1==='D'||_orig2==='D')&&m.length>0){
    gcMeta.shards+=m.length;saveMeta();
    addLog(`💎 Shard gem! +${m.length} Shards (total: ${gcMeta.shards})`,'xp');
    floatTxt(`+${m.length} 💎`,'#b06ef3');updateShardUI();
  }
  // Convert any Shard gem that stayed on board (wasn't cleared) into a normal gem
  if(_orig1==='D'&&board[r2]&&board[r2][c2]==='D'){const b=['R','B','G','Y','P'];board[r2][c2]=b[Math.floor(Math.random()*5)];}
  if(_orig2==='D'&&board[r1]&&board[r1][c1]==='D'){const b=['R','B','G','Y','P'];board[r1][c1]=b[Math.floor(Math.random()*5)];}
  try { await resolveMatches(m,0,_adoptedWilds); } catch(e){ console.error('resolveMatches:',e); }
  // ALWAYS clear resolving — never leave the game locked
  resolving=false;
  if(transitioning){ setTurn('chain'); return; }
  checkEggClusters();
  if(transitioning)return;
  if(movesLeft<=0){
    resolving=true;
    try { await enemyTurn(); } catch(e){ console.error('enemyTurn:',e); }
    resolving=false;
    if(transitioning){ setTurn('chain'); return; }
    movesLeft=3;
    if(classKey==='arcanist'){
      if(player.mp>=player.maxMp)manaFullTurns++;else{manaFullTurns=0;tripleReady=false;}
      if(manaFullTurns>=3)tripleReady=true;
    }
    if(classKey==='templar'&&skillsTaken.has('t_mana_surge')&&player.mp>=player.maxMp){
      dealEnemyDmg(2);checkEnemyDead();addLog('⚡ Mana Surge: 2 dmg','atk');
    }
  }
  if(!transitioning){renderAll();resolving=false;setTurn('your');}
}

