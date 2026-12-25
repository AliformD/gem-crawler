'use strict';
// ═══════════════════════════════════════════════════════
//  MATCH RESOLUTION
// ═══════════════════════════════════════════════════════
// Takes the shapes to clear. A wild inside a shape counts as that color and
// also as a wild, which is what the wild talents and relics look for.
async function resolveMatches(groups, cascadeDepth=0){
  if(!groups?.length)return;
  watchForStuck(); // reset stuck timer — proves we are actively working
  const cells=uniqueCells(groups);
  const wildOrigins=cells.filter(([r,c])=>board[r][c]==='W');
  const bigMatch=groups.some(group=>group.cells.length>=4);
  const tally={};
  for(const {color,cells:shape} of groups)tally[color]=(tally[color]||0)+shape.length;
  if(wildOrigins.length)tally.W=wildOrigins.length;

  const whiteBreakRows=new Map();
  for(const group of groups){
    if(group.color==='N'&&group.cells.length>=4){
      for(const [row,col] of group.cells){
        if(!whiteBreakRows.has(row))whiteBreakRows.set(row,new Set());
        whiteBreakRows.get(row).add(col);
      }
    }
  }

  // The initial swap qualifies the entire chain. Only direct matches count,
  // not swept tiles or egg damage. Shapes still score within their own group.
  const qualifies=cascadeDepth===0 ? cells.length>=4 : combo>0;
  combo=qualifies ? combo+groups.length : 0;
  updateComboBadge();
  if(combo>=2)addLog(`💥 Combo ${combo}!`,'combo');
  if(combo>=UNLOCK_COMBO)unlockHero('wildcard');

  // Start the sound and visual cues together, before the tiles disappear.
  playSound('match',cascadeDepth,groups);
  if(typeof playClearEffects==='function')playClearEffects(groups,cascadeDepth);
  if(typeof matchEffect==='function')matchEffect(groups);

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
  if(whiteBreakRows.size){
    for(const [row,origins] of whiteBreakRows){
      const swept=sweepRow(row,origins,wildOrigins);
      for(const[k,v]of Object.entries(swept))sweepTally[k]=(sweepTally[k]||0)+v;
    }
    await sleep(200);
  }

  // Shape bonus
  for(const {shape} of groups){
    if(!shape)continue;
    showShape(shape.name);addLog(`${shape.icon} ${shape.name} ×${shape.mult}`,'shape');
    if(shape.shards>0){const paid=earnShards(shape.shards);addLog(`💎 +${paid} Shards!`,'xp');updateShardUI();}
  }

  // Board power charges
  const magnet=relics.some(r=>r.id==='magnet');
  const chgAmt=Math.max(1,Math.floor(cells.length/3))*(magnet?2:1);
  for(const k of Object.keys(bpCharges))bpCharges[k]=Math.min(bpCharges[k]+chgAmt,99);

  // Apply gem effects
  const allTally={...tally};
  for(const[k,v]of Object.entries(sweepTally))allTally[k]=(allTally[k]||0)+v;
  applyEffects(allTally,groups,sweepTally,bigMatch,wildOrigins);
  // A terminal wave must not schedule gravity or blasts in the next encounter.
  if(transitioning)return;
  await settleBoard(cascadeDepth+1);
}

// Gravity, bombs, refill, then any cascade. Everything that empties tiles ends here.
async function settleBoard(cascadeDepth){
  const movedByGravity=dropGems();
  checkEggsAtBottom(movedByGravity);
  if(transitioning)return;
  await detonateBombClusters(movedByGravity);
  if(transitioning)return;
  fillBoard();
  renderBoard();await sleep(260);

  if(transitioning)return;
  // Every line clears, including one made only of new gems.
  const next=findMatchGroups();
  if(next.length){addLog('🌊 Cascade!','sys');await resolveMatches(next,cascadeDepth);}
}

// ── White gem row sweep ─────────────────────────────
function sweepRow(row,origins,wildOrigins){
  const tally={};
  const el=document.getElementById('board');
  // Expand from each qualifying white tile, visiting a shared segment only once.
  const seen=new Set();
  for(const origin of origins){
    if(seen.has(origin))continue;
    seen.add(origin);
    for(const direction of [-1,1]){
      for(let c=origin+direction;c>=0&&c<COLS;c+=direction){
        const t=board[row][c];
        if(t==='S'||t==='K')break;
        seen.add(c);
        if(!t||typeof t==='object')continue;
        if(t==='W')wildOrigins.push([row,c]);
        tally[t]=(tally[t]||0)+1;
        el.children[row*COLS+c]?.classList.add('sweeping');
        board[row][c]=null;
      }
    }
  }
  return tally;
}
