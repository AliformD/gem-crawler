'use strict';
// ── BOMB GEM SYSTEM ───────────────────────────────────
function bombBlastZone(cluster){
  const cells=new Set();
  if(cluster.length===1){
    const[br,bc]=cluster[0];
    cells.add(`${br},${bc}`);
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(dr===0&&dc===0)continue;
      const nr=br+dr,nc=bc+dc;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS)cells.add(`${nr},${nc}`);
    }
  } else if(cluster.length===2){
    const[r0,c0]=cluster[0],[r1,c1]=cluster[1];
    if(r0===r1){
      for(let c=0;c<COLS;c++){cells.add(`${r0},${c}`);cells.add(`${r1},${c}`);}
    } else if(c0===c1){
      for(let r=0;r<ROWS;r++){cells.add(`${r},${c0}`);cells.add(`${r},${c1}`);}
    } else {
      for(const[br,bc]of cluster){
        cells.add(`${br},${bc}`);
        for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
          const nr=br+dr,nc=bc+dc;
          if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS)cells.add(`${nr},${nc}`);
        }
      }
    }
  } else {
    for(const[br,bc]of cluster){
      cells.add(`${br},${bc}`);
      for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
        const nr=br+dr,nc=bc+dc;
        if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS)cells.add(`${nr},${nc}`);
      }
    }
  }
  return cells;
}

async function resolveBombs(initialPositions){
  const visitedBombs=new Set();
  const toBlast=new Set();
  const queue=[...initialPositions];
  const clusters=[];
  let round=0;
  queue.forEach(([r,c])=>visitedBombs.add(`${r},${c}`));

  while(queue.length){
    const clusterQueue=[...queue];queue.length=0;
    const processed=new Set();
    while(clusterQueue.length){
      const start=clusterQueue.shift();
      const sk=`${start[0]},${start[1]}`;
      if(processed.has(sk))continue;
      const cluster=[];const bfsQ=[start];const bfsVisited=new Set([sk]);
      while(bfsQ.length){
        const[cr,cc]=bfsQ.shift();cluster.push([cr,cc]);processed.add(`${cr},${cc}`);
        for(const[nr,nc]of[[cr-1,cc],[cr+1,cc],[cr,cc-1],[cr,cc+1]]){
          const nk=`${nr},${nc}`;
          if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&board[nr][nc]==='K'&&!bfsVisited.has(nk)){
            bfsVisited.add(nk);bfsQ.push([nr,nc]);
            if(!visitedBombs.has(nk))visitedBombs.add(nk);
          }
        }
      }
      const zone=bombBlastZone(cluster);
      zone.forEach(k=>toBlast.add(k));
      clusters.push({bombs:cluster,round});
    }
    round++;
    for(const key of toBlast){
      const[r,c]=key.split(',').map(Number);
      if(board[r][c]==='K'&&!visitedBombs.has(key)){
        visitedBombs.add(key);queue.push([r,c]);
      }
    }
  }

  if(toBlast.size===0)return;
  const el=document.getElementById('board');
  let blastCount=0;
  const before=pace;
  setPace(BOMB_PACE);
  const extra=showBlast(clusters,[...toBlast].map(key=>key.split(',').map(Number)).filter(([r,c])=>board[r][c]!==null));
  const stones=[...toBlast].map(key=>key.split(',').map(Number)).filter(isStone);
  clearPieces([...toBlast].map(key=>key.split(',').map(Number)).filter(([r,c])=>board[r][c]!==null));
  for(const key of toBlast){
    const[r,c]=key.split(',').map(Number);
    if(board[r][c]!==null){
      const idx=r*COLS+c;const g=el.children[idx];
      if(g&&!g.classList.contains('blasted'))g.classList.add('clearing');
      board[r][c]=null;blastCount++;
    }
  }
  count('bombs',visitedBombs.size);
  playSound('bomb');
  addLog(`💣 BOOM! ${blastCount} cells blasted!`,'shape');
  if(noShow())floatTxt('BOOM!','#ff6600');
  stonesBroken(stones);
  checkEnemyDead();
  await sleep(paced(BLAST_TIME+extra));
  setPace(before);
}

// Bombs only detonate when gravity drops them adjacent to other bombs (cluster ≥ 2).
// Chain reactions (a blast zone contains another bomb) are handled inside resolveBombs.
// Every bomb that touches another one.
function bombPairs(){
  const visited=new Set(), toTrigger=[];
  for(let r=0;r<ROWS;r++) for(let c=0;c<COLS;c++){
    const k=`${r},${c}`;
    if(board[r][c]==='K'&&!visited.has(k)){
      const cluster=[],q=[[r,c]];visited.add(k);
      while(q.length){
        const[cr,cc]=q.shift();cluster.push([cr,cc]);
        for(const[nr,nc]of[[cr-1,cc],[cr+1,cc],[cr,cc-1],[cr,cc+1]]){
          const nk=`${nr},${nc}`;
          if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&board[nr][nc]==='K'&&!visited.has(nk)){
            visited.add(nk);q.push([nr,nc]);
          }
        }
      }
      if(cluster.length>=2)toTrigger.push(...cluster);
    }
  }
  return toTrigger;
}
async function detonateBombClusters(moved=new Set()){
  const toTrigger=bombPairs();
  if(!toTrigger.length)return;
  if(typeof watchForStuck==='function')watchForStuck();
  // First show where the bombs landed, then let them go off.
  const before=pace;
  setPace(BOMB_PACE);
  if(fallen.size){drawFall();await sleep(paced(FALL_TIME));}
  lightFuses(toTrigger);
  await sleep(paced(FUSE_TIME));
  setPace(before);
  await resolveBombs(toTrigger);
  dropGems(moved);
  checkEggsAtBottom(moved);
  if(transitioning)return;
  await detonateBombClusters(moved); // re-check in case gravity created new clusters
}

