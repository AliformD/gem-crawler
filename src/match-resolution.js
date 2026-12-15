'use strict';
// ═══════════════════════════════════════════════════════
//  MATCH RESOLUTION
// ═══════════════════════════════════════════════════════
// adoptedWildKeys: Set of "r,c" strings for positions that were W before adoption this match.
// Those cells are tallied as both their adopted color AND as W (for Volatile/Wild Power bonuses).
async function resolveMatches(cells, cascadeDepth=0, adoptedWildKeys=null){
  if(!cells||!cells.length)return;
  watchForStuck(); // reset stuck timer — proves we are actively working
  const shape=detectShape(cells);
  const tally={};
  for(const[r,c]of cells){
    const t=board[r][c];
    const key=(typeof t==='object'&&t?.special==='egg')?null:t;
    if(key!==null)tally[key]=(tally[key]||0)+1;
    if(adoptedWildKeys?.has(`${r},${c}`))tally.W=(tally.W||0)+1;
  }

  // Check for White (N) row-break: need 4+ N in the match
  let whiteBreakRows=[];
  if((tally.N||0)>=4){
    // find all rows that had N gems in this match
    const rows=new Set(cells.filter(([r,c])=>board[r][c]==='N').map(([r])=>r));
    whiteBreakRows=[...rows];
  }

  // Animate clear
  const el=document.getElementById('board');
  for(const[r,c]of cells){
    const idx=r*COLS+c;const g=el.children[idx];
    if(g)g.classList.add('clearing');
    board[r][c]=null;
  }
  // NEW EGG MECHANIC: decrement counters of eggs adjacent to cleared cells
  const _eggsSeen=new Set();
  const _eggsToRemove=[];
  for(const[r,c]of cells){
    for(const[nr,nc]of[[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
      const nk=`${nr},${nc}`;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&!_eggsSeen.has(nk)){
        const cell=board[nr][nc];
        if(typeof cell==='object'&&cell?.special==='egg'){
          _eggsSeen.add(nk);
          cell.counter--;
          if(cell.counter<=0)_eggsToRemove.push([nr,nc]);
        }
      }
    }
  }
  if(_eggsToRemove.length){
    for(const[r2,c2]of _eggsToRemove){
      const idx2=r2*COLS+c2;const g2=el.children[idx2];
      if(g2)g2.classList.add('clearing');
      board[r2][c2]=null;
    }
  }
  await sleep(350);
  if(_eggsToRemove.length){
    playSound('egg');
    dealEnemyDmg(_eggsToRemove.length*5);
    addLog(`🥚 ${_eggsToRemove.length} egg(s) cracked! Dragon -${_eggsToRemove.length*5} HP!`,'shape');
    floatTxt(`-${_eggsToRemove.length*5} HP`,'#f5c842');
  }

  // White row sweep
  let sweepTally={};
  if(whiteBreakRows.length){
    for(const row of whiteBreakRows){
      const swept=sweepRow(row);
      for(const[k,v]of Object.entries(swept))sweepTally[k]=(sweepTally[k]||0)+v;
    }
    await sleep(200);
  }

  // Combo
  const matchSize=cells.length+(Object.values(sweepTally).reduce((a,b)=>a+b,0));
  if(matchSize>=4){
    combo++;clearTimeout(comboTimer);
    comboTimer=setTimeout(()=>{combo=0;updateComboBadge();},4000);
    updateComboBadge();
    if(combo>=2)addLog(`💥 Combo ×${combo}!`,'combo');
  }

  // Shape bonus
  let shapeMult=1;
  if(shape){
    shapeMult=shape.mult;showShape(shape.name);addLog(`${shape.icon} ${shape.name} ×${shape.mult}`,'shape');
    if(shape.shards>0){gcMeta.shards+=shape.shards;saveMeta();addLog(`💎 +${shape.shards} Shards!`,'xp');updateShardUI();}
  }

  // Board power charges
  const magnet=relics.some(r=>r.id==='magnet');
  const chgAmt=Math.max(1,Math.floor(cells.length/3))*(magnet?2:1);
  for(const k of Object.keys(bpCharges))bpCharges[k]=Math.min(bpCharges[k]+chgAmt,99);

  // Apply gem effects
  const allTally={...tally};
  for(const[k,v]of Object.entries(sweepTally))allTally[k]=(allTally[k]||0)+v;
  const bigMatch=cells.length>=4;
  applyEffects(allTally,shapeMult,bigMatch);
  playSound('match',cascadeDepth); // FIX: moved here where cascadeDepth is in scope

  // Wild contagion
  if(tally.W&&skillsTaken.has('wc_contagion')){
    for(let i=0;i<(tally.W||0);i++){
      if(Math.random()<0.4){
        const row=Math.floor(Math.random()*ROWS),col=Math.floor(Math.random()*COLS);
        if(board[row][col]&&board[row][col]!=='S'&&board[row][col]!=='W'){
          board[row][col]=['R','B','G','Y','P','N'][Math.floor(Math.random()*6)];
          addLog('🌀 Wild contagion spreads!','shape');
        }
      }
    }
  }

  const movedByGravity=dropGems();
  // Wild gems that fell via gravity adopt the best real color if they form a match.
  // Track which positions were adopted so they credit as W in the tally too.
  const _gravityWilds=new Set();
  for(const key of movedByGravity){
    const[gr,gc]=key.split(',').map(Number);
    if(board[gr][gc]==='W'){if(adoptWildColorInPlace(gr,gc))_gravityWilds.add(key);}
  }
  checkEggsAtBottom();
  await detonateBombClusters(); // fires only if gravity dropped bombs into adjacency with other bombs
  fillBoard(); // fills nulls with new gems; spawned gems intentionally NOT in allMoved
  // BUG FIX: only physically fallen gems trigger cascades. Newly spawned gems appearing
  // at the top of columns are random and should not auto-cascade with their neighbors —
  // the player must create that match intentionally on a future move.
  const allMoved=movedByGravity;
  renderBoard();await sleep(260);

  if(transitioning)return;
  const next=findCascadeMatches(allMoved);
  if(next.length){addLog('🌊 Cascade!','sys');await resolveMatches(next,cascadeDepth+1,_gravityWilds);}
}

// ── White gem row sweep ─────────────────────────────
function sweepRow(row){
  const tally={};
  const el=document.getElementById('board');
  // Sweep left from match
  for(let c=0;c<COLS;c++){
    const t=board[row][c];
    if(t==='S'||t==='K')break; // stops at stone/bomb
    if(t&&t!==null&&typeof t!=='object'){
      const k=t==='W'?'W':t;
      tally[k]=(tally[k]||0)+1;
      const idx=row*COLS+c;const g=el.children[idx];
      if(g)g.classList.add('sweeping');
      board[row][c]=null;
    }
  }
  // also sweep right if no stone hit yet going left... actually sweep full row stopping at stones
  // (already done above — we iterate full row, break at stone)
  return tally;
}

