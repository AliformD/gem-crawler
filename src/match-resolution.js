'use strict';
// ═══════════════════════════════════════════════════════
//  MATCH RESOLUTION
// ═══════════════════════════════════════════════════════
// How much one cleared group adds to the combo. A plain three only counts when
// it fell into place, so planning ahead for a chain always pays something.
const FALLING_THREE=.25;
const EXTRA_GEM=.25;      // each gem past the fourth
const WILD_COMBO=1;       // each wild gem in a group of 4 or more, for the Wildcard
function comboWorth({cells}){
  if(cells.length<4)return lasting.domino?1:FALLING_THREE;
  const wilds=classKey==='wildcard'?cells.filter(([r,c])=>baseGem(board[r][c])==='W').length:0;
  return 1+(cells.length-4)*EXTRA_GEM+wilds*WILD_COMBO;
}

function countClear(cells,groups){
  count('gems',cells.length);
  for(const [r,c] of cells)count('gems'+baseGem(board[r][c]));
  for(const {cells:shape,shape:special} of groups){
    if(shape.length>=4)count('fours');
    if(special)count('shapes');
    best('bestGroup',shape.length);
  }
}

// Takes the shapes to clear. A wild inside a shape counts as that color and
// also as a wild, which is what the wild talents and relics look for.
async function resolveMatches(groups, cascadeDepth=0){
  if(!groups?.length)return;
  watchForStuck(); // reset stuck timer — proves we are actively working
  const cells=uniqueCells(groups);
  const wildOrigins=cells.filter(([r,c])=>baseGem(board[r][c])==='W');
  const charged=cells.filter(([r,c])=>isCharged(board[r][c])).length;
  const shinyCharged=cells.filter(([r,c])=>isCharged(board[r][c])&&isShiny(board[r][c])).length;
  for(const group of groups){
    const blood=group.cells.filter(([r,c])=>isCharged(board[r][c])&&baseGem(board[r][c])==='R');
    group.shiny=shinyCount(group.cells);
    group.charged=blood.length+shinyCount(blood);
  }
  if(groups.some(group=>group.shiny))addLog('🌟 Shiny gem: double!','shape');
  const bigMatch=groups.some(group=>group.cells.length>=4);
  const tally={};
  for(const {color,cells:shape} of groups)tally[color]=(tally[color]||0)+shape.length;
  if(wildOrigins.length)tally.W=wildOrigins.length;

  const whiteBreakRows=new Map();
  for(const group of groups){
    if(breaksRow(group)){
      for(const [row,col] of group.cells){
        if(!whiteBreakRows.has(row))whiteBreakRows.set(row,new Set());
        whiteBreakRows.get(row).add(col);
      }
    }
  }

  // Moving a gem for a plain three ends the old combo. Everything that falls
  // into place afterwards, or that a card or power sets off, builds it again.
  // Swept tiles and egg damage never count.
  const comboBefore=combo;
  const gain=groups.reduce((sum,group)=>sum+comboWorth(group),0);
  if(cascadeDepth)combo+=gain;
  else if(cells.length>=4)combo+=Math.max(1,gain);
  else if(!combo||!comboSaved())combo=0;
  updateComboBadge();
  if(combo>=2)addLog(`💥 Combo ${combo}!`,'combo');
  comboGrew(comboBefore);
  countClear(cells,groups);
  const ownCount=ownGems(tally,groups);   // while the gems are still there

  const deep=isDeep(cascadeDepth);
  setPace(deep?CASCADE_PACE:1);
  // Start the sound and visual cues together, before the tiles disappear.
  playSound('match',cascadeDepth,groups);
  if(typeof playClearEffects==='function')playClearEffects(groups,cascadeDepth);
  if(deep)showDeepClear(groups,cascadeDepth);
  if(typeof matchEffect==='function')matchEffect(groups,comboBefore,deep);

  wave={cells:[],marks:{}};
  clearPieces(cells);
  // Animate clear
  const el=document.getElementById('board');
  for(const[r,c]of cells){
    const idx=r*COLS+c;const g=el.children[idx];
    if(g)g.classList.add('clearing',...(deep?['lit']:[]));
    board[r][c]=null;
  }
  // Clearing gems beside a special tile, such as an egg, lowers its counter.
  const _eggsSeen=new Set();
  const _eggsToRemove=[];
  const cracked={};   // how many of each kind
  const chipped=[];
  const brokenStones=[];   // the Brittle Stone card
  for(const[r,c]of cells){
    for(const[nr,nc]of[[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
      const nk=`${nr},${nc}`;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&!_eggsSeen.has(nk)){
        const cell=board[nr][nc];
        if(typeof cell==='object'&&cell?.counter!==undefined){
          _eggsSeen.add(nk);
          cell.counter--;
          chipped.push([nr,nc]);
          if(cell.counter<=0){
            _eggsToRemove.push([nr,nc]);
            cracked[cell.special]=(cracked[cell.special]||0)+1;
          }
        }else if(cell==='S'&&lasting.brittle){
          _eggsSeen.add(nk);
          brokenStones.push([nr,nc]);
        }
      }
    }
  }
  foeShow('chipped',chipped);
  if(_eggsToRemove.length){
    for(const[r2,c2]of _eggsToRemove){
      const idx2=r2*COLS+c2;const g2=el.children[idx2];
      if(g2)g2.classList.add('clearing');
      board[r2][c2]=null;
    }
  }
  for(const [r2,c2] of brokenStones){
    el.children[r2*COLS+c2]?.classList.add('clearing');
    board[r2][c2]=null;
  }
  await sleep(paced(CLEAR_TIME));
  for(const [kind,count] of Object.entries(cracked))TILES[kind].cracked?.(count);
  if(_eggsToRemove.length)foeShow('talk','foiled');

  if(brokenStones.length){
    const damage=brokenStones.length*lasting.brittle.value;
    dealEnemyDmg(damage);
    addLog(`🪨 ${brokenStones.length} stone${brokenStones.length>1?'s':''} broke: ${damage} dmg`,'atk');
    stonesBroken(brokenStones);
  }

  // White row sweep
  let sweepTally={};
  const sweptBombs=[];
  const sweptShine={};
  let sweptCharged=0;
  if(whiteBreakRows.size){
    sweptCharged=[...whiteBreakRows.keys()].reduce((sum,row)=>sum+board[row].filter(isCharged).length,0);
    for(const [row,origins] of whiteBreakRows){
      const swept=sweepRow(row,origins,wildOrigins,sweptBombs,sweptShine);
      for(const[k,v]of Object.entries(swept))sweepTally[k]=(sweepTally[k]||0)+v;
    }
    sweptCharged-=[...whiteBreakRows.keys()].reduce((sum,row)=>sum+board[row].filter(isCharged).length,0);
    await sleep(paced(200));
    if(sweptBombs.length)await resolveBombs(sweptBombs);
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
  noteCleared(allTally);
  drawForColor(ownCount+ownGems(sweepTally,[]));
  if(cascadeDepth&&lasting.rain_dance)dealEnemyDmg(lasting.rain_dance.value);
  changedLate=[];
  applyEffects(allTally,groups,sweepTally,bigMatch,wildOrigins,charged+sweptCharged,sweptShine,shinyCharged+(sweptShine.charged||0));
  // A terminal wave must not schedule gravity or blasts in the next encounter.
  if(transitioning)return;
  await showChange(changedLate);
  if(enemy?.onClear){
    const before=foeShow('photo');
    await enemy.onClear({tally:allTally,groups,...wave});
    updateUI();
    foeShow('changes',before,{falling:true});
    checkEnemyDead();
    if(transitioning)return;
  }
  await settleBoard(cascadeDepth+1);
}

// Gravity, bombs, refill, then any cascade. Everything that empties tiles ends here.
async function settleBoard(cascadeDepth){
  fallen.clear();
  const movedByGravity=dropGems();
  checkEggsAtBottom(movedByGravity);
  if(transitioning)return;
  await detonateBombClusters(movedByGravity);
  if(transitioning)return;
  const spawned=fillBoard();
  // Every line clears, including one made only of new gems.
  const next=findMatchGroups();
  // A chain that ends after two clears never slows down.
  setPace(isDeep(cascadeDepth)&&next.length||cascadeDepth>SLOW_FROM?CASCADE_PACE:1);
  drawFall(spawned);await sleep(paced(FALL_TIME));

  if(transitioning)return;
  if(next.length){addLog('🌊 Cascade!','sys');await resolveMatches(next,cascadeDepth);}
  // A new bomb may have landed beside another one.
  else if(bombPairs().length)await settleBoard(cascadeDepth);
}

// ── White gem row sweep ─────────────────────────────
// The sweep passes through bombs and sets them off. Only stone stops it.
function sweepRow(row,origins,wildOrigins,bombs=[],shine={}){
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
        if(t==='S')break;
        seen.add(c);
        if(t==='K'){
          if(!bombs.some(([r,x])=>r===row&&x===c))bombs.push([row,c]);
          continue;
        }
        if(!t||typeof t==='object')continue;
        const color=baseGem(t);
        if(color==='W')wildOrigins.push([row,c]);
        tally[color]=(tally[color]||0)+1;
        if(isShiny(t)){
          shine[color]=(shine[color]||0)+1;
          if(isCharged(t))shine.charged=(shine.charged||0)+1;
          if(typeof shinyPop==='function')shinyPop(row,c);
        }
        clearPieces([[row,c]]);
        el.children[row*COLS+c]?.classList.add('sweeping');
        board[row][c]=null;
      }
    }
  }
  return tally;
}
