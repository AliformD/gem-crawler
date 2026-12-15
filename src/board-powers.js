'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD POWERS
// ═══════════════════════════════════════════════════════
function activateBP(id){
  if(resolving||transitioning)return;
  if(!bpUnlocked.has(id))return;
  if(id==='rage'){
    if(classKey!=='warlord')return;
    const thresh=BP_DATA.rage.threshold;
    if((bpCharges.rage||0)<thresh)return;
    bpCharges.rage=0;frenzyReady=true;
    addLog('😤 Bloodrage activated! Next ⚔️ match deals ×3!','shape');
    floatTxt('BLOODRAGE!','#e84545');
    updateBPUI();return;
  }
  if(id==='delete'){
    if(deletePurgeAvail<=0)return;
    deletePurgeAvail--;
    let count={R:0,B:0,G:0,Y:0,P:0,N:0};
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(count[board[r][c]]!==undefined)count[board[r][c]]++;
    let cols=[Object.entries(count).sort((a,b)=>b[1]-a[1]).map(([k])=>k)[0]];
    if(skillsTaken.has('m_purge2'))cols.push(Object.entries(count).sort((a,b)=>b[1]-a[1]).map(([k])=>k)[1]);
    for(const col of cols){
      for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(board[r][c]===col)board[r][c]=null;
      addLog(`💥 Purge! All ${GEM_ICONS[col]} removed!`,'shape');
    }
    dropGems();fillBoard();renderBoard();updateBPUI();checkForDeadBoard();return;
  }
  const thresh=BP_DATA[id].threshold;
  if((bpCharges[id]||0)<thresh)return;
  if(baState.mode===id){baState.mode=null;baState.extSrc=null;selected=null;renderBoard();updateBPUI();checkForDeadBoard();return;}
  bpCharges[id]=0;baState.mode=id;baState.extSrc=null;selected=null;
  const hints={extend:'🔀 Click source gem, then destination',recolor:'🎨 Click gem to cycle color',
               smash:'🔨 Click a Stone to break it',inject:'💉 Click center of 3×3 region'};
  addLog(hints[id]||'','sys');renderBoard();updateBPUI();
}

function handleBPTarget(r,c){
  const mode=baState.mode;
  if(mode==='extend'){
    if(!baState.extSrc){
      if(board[r][c]==='S'||typeof board[r][c]==='object')return;
      baState.extSrc=[r,c];addLog(`🔀 Source: ${GEM_ICONS[board[r][c]]} — click target (3-tile range)`,'sys');renderBoard();return;
    }
    const[sr,sc]=baState.extSrc;
    if(sr===r&&sc===c){baState.extSrc=null;renderBoard();return;}
    const dr=Math.abs(r-sr),dc=Math.abs(c-sc);
    if(dr>3||dc>3){addLog('Too far — max 3 tiles');return;}
    baState.mode=null;baState.extSrc=null;updateBPUI();doSwap(sr,sc,r,c);return;
  }
  if(mode==='recolor'){
    if(board[r][c]==='S'||board[r][c]==='K'||board[r][c]==='W'||typeof board[r][c]==='object'){addLog("Can't recolor that");return;}
    const cols=['R','B','G','Y','P','N'];
    board[r][c]=cols[(cols.indexOf(board[r][c])+1)%cols.length];
    baState.mode=null;addLog(`🎨 Recolored to ${GEM_ICONS[board[r][c]]}!`,'sys');renderBoard();updateBPUI();checkForDeadBoard();return;
  }
  if(mode==='smash'){
    if(board[r][c]!=='S'){addLog('Click a 🪨 Stone gem');return;}
    // Set the stone cell to null first, then let the column drop naturally
    board[r][c]=null;
    // Drop: shift everything above this cell down by one
    for(let row=r;row>0;row--){
      board[row][c]=board[row-1][c];
      board[row-1][c]=null;
    }
    // Fill any remaining nulls from the top
    fillBoard();
    baState.mode=null;
    addLog(`🔨 Stone smashed! Column dropped down.`,'sys');
    renderBoard();updateBPUI();checkForDeadBoard();return;
  }
  if(mode==='inject'){
    const col=classKey==='warlord'?'R':classKey==='templar'?'B':['R','B','G','Y','P','N'][Math.floor(Math.random()*6)];
    // Selected gem always changes; each other gem in 3×3 has 11% chance (no stones/bombs/eggs)
    board[r][c]=col;let placed=1;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(dr===0&&dc===0)continue;
      const nr=r+dr,nc=c+dc;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS){
        const cell=board[nr][nc];
        if(cell!=='S'&&cell!=='K'&&typeof cell!=='object'&&Math.random()<0.11){board[nr][nc]=col;placed++;}
      }
    }
    baState.mode=null;addLog(`💉 Injected ${placed} ${GEM_ICONS[col]} gem${placed!==1?'s':''}!`,'shape');renderBoard();updateBPUI();checkForDeadBoard();return;
  }
}


function rerollBoard(){
  if(resolving||transitioning||!rerollAvail||!skillsTaken.has('wc_reroll'))return;
  rerollAvail=false;
  selected=null;
  baState={mode:null,extSrc:null};
  for(const row of board){
    for(let c=0;c<row.length;c++){
      if(typeof row[c]==='string'&&row[c]!=='S'&&row[c]!=='K')row[c]=randGem();
    }
  }
  renderBoard();
  buildBPList();
  checkForDeadBoard();
}
