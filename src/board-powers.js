'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD POWERS
// ═══════════════════════════════════════════════════════
const RECOLORS=['R','B','G','Y','P','N'];

function setPowerTarget(mode){
  selected=null;
  baState={mode,extSrc:null};
}

// Entering target mode is free. Spend the charge only on a valid choice.
function commitPowerTarget(){
  bpCharges[baState.mode]=0;
  count('powers');
  setPowerTarget(null);
}

// Smash and Purge drop gems, so they settle and cascade like a swap does.
// They cost no move. A cascade adds to a running combo but cannot start one.
async function settleAfterPower(){
  resolving=true;setTurn('chain');
  renderBoard();updateBPUI();
  try { await settleBoard(1); } catch(e){ console.error('settleBoard:',e); }
  resolving=false;
  if(transitioning)return;
  renderAll();setTurn('your');
}

function activateBP(id){
  if(resolving||transitioning)return;
  if(!bpUnlocked.has(id))return;
  if(id==='rage'){
    if(classKey!=='warlord')return;
    const thresh=BP_DATA.rage.threshold;
    if((bpCharges.rage||0)<thresh)return;
    setPowerTarget(null);renderBoard();
    count('powers');
    bpCharges.rage=0;frenzyReady=true;
    cardEffect('rage',{});playSound('attack');
    addLog('😤 Bloodrage activated! Next ⚔️ match deals ×3!','shape');
    floatTxt('BLOODRAGE!','#e84545');
    updateBPUI();return;
  }
  if(id==='delete'){
    if(deletePurgeAvail<=0)return;
    setPowerTarget(null);
    count('powers');
    deletePurgeAvail--;
    let total={R:0,B:0,G:0,Y:0,P:0,N:0};
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const gem=baseGem(board[r][c]);if(total[gem]!==undefined)total[gem]++;}
    let cols=[Object.entries(total).sort((a,b)=>b[1]-a[1]).map(([k])=>k)[0]];
    if(skillsTaken.has('m_purge2'))cols.push(Object.entries(total).sort((a,b)=>b[1]-a[1]).map(([k])=>k)[1]);
    playSound('bomb');
    for(const col of cols){
      const cells=[];
      for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(baseGem(board[r][c])===col){cells.push([r,c]);board[r][c]=null;}
      cardEffect('smash',{cells,color:col});
      addLog(`💥 Purge! All ${GEM_ICONS[col]} removed!`,'shape');
    }
    settleAfterPower();return;
  }
  if(HERO_GEMS[classKey].power===id){
    if((bpCharges[id]||0)<BP_DATA[id].threshold)return;
    const {color}=classData;
    const wild=color==='W';   // there are too few wild gems, so these are made from any color
    const cells=looseGems(gem=>!isCharged(gem)&&(wild||gem===color)).slice(0,HERO_GEMS[classKey].count);
    if(!cells.length){addLog('There are no gems of your color to charge.');return;}
    setPowerTarget(null);
    count('powers');
    bpCharges[id]=0;
    for(const [r,c] of cells)board[r][c]=color.toLowerCase();
    cardEffect('paint',{cells,color});playSound('spell');
    addLog(`${BP_DATA[id].icon} ${cells.length} gems became ${BP_DATA[id].name}!`,'shape');
    settleAfterPower();return;
  }
  if(baState.mode===id){
    setPowerTarget(null);
    renderBoard();updateBPUI();return;
  }
  const thresh=BP_DATA[id].threshold;
  if((bpCharges[id]||0)<thresh)return;
  setPowerTarget(id);
  const hints={extend:'🔀 Click source gem, then destination',recolor:'🎨 Choose a gem, then its new color',
               smash:board.some(row=>row.includes('S'))?'🔨 Select a highlighted stone':'No stones. Select Smash Stone again to cancel.',inject:'💉 Click center of 3×3 region'};
  addLog(hints[id]||'','sys');renderBoard();updateBPUI();
}

function handleBPTarget(r,c){
  if(baState.mode==='aim')return aimAt(r,c);
  const mode=baState.mode;
  const tile=board[r][c];
  if(mode!=='smash'&&(tile==='S'||tile==='K'||typeof tile!=='string')){
    addLog('Choose a movable gem.');
    return;
  }
  if(mode==='extend'){
    if(!baState.extSrc){
      baState.extSrc=[r,c];addLog(`🔀 Source: ${GEM_ICONS[baseGem(board[r][c])]} — click target (3-tile range)`,'sys');renderBoard();return;
    }
    const[sr,sc]=baState.extSrc;
    if(sr===r&&sc===c){baState.extSrc=null;renderBoard();return;}
    const dr=Math.abs(r-sr),dc=Math.abs(c-sc);
    if(dr>3||dc>3){addLog('Too far — max 3 tiles');return;}
    commitPowerTarget();updateBPUI();doSwap(sr,sc,r,c);return;
  }
  if(mode==='recolor'){
    if(baseGem(tile)==='W'){addLog("Can't recolor that");return;}
    // Choosing the same gem again closes the color picker.
    const same=baState.pick?.[0]===r&&baState.pick[1]===c;
    baState.pick=same?null:[r,c];
    renderBoard();return;
  }
  if(mode==='smash'){
    if(board[r][c]!=='S'){addLog('Click a 🪨 Stone gem');return;}
    board[r][c]=null;
    cardEffect('smash',{cells:[[r,c]]});playSound('bomb');
    commitPowerTarget();
    addLog(`🔨 Stone smashed! Column dropped down.`,'sys');
    settleAfterPower();return;
  }
  if(mode==='inject'){
    const col=classKey==='warlord'?'R':classKey==='templar'?'B':['R','B','G','Y','P','N'][Math.floor(Math.random()*6)];
    // Selected gem always changes; each other gem in 3×3 has 11% chance (no stones/bombs/eggs)
    board[r][c]=col;let placed=1;
    const cells=[[r,c]];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      if(dr===0&&dc===0)continue;
      const nr=r+dr,nc=c+dc;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS){
        const cell=board[nr][nc];
        if(cell!=='S'&&cell!=='K'&&typeof cell!=='object'&&Math.random()<0.11){board[nr][nc]=col;placed++;cells.push([nr,nc]);}
      }
    }
    cardEffect('paint',{cells,color:col});playSound('spell');
    commitPowerTarget();addLog(`💉 Injected ${placed} ${GEM_ICONS[col]} gem${placed!==1?'s':''}!`,'shape');renderBoard();updateBPUI();checkForDeadBoard();return;
  }
}

// Any line the new color makes clears right away, as it does for cards.
function recolorGem(color){
  if(resolving||transitioning||baState.mode!=='recolor'||!baState.pick)return;
  const [r,c]=baState.pick;
  if(!RECOLORS.includes(color)||color===baseGem(board[r][c]))return;
  board[r][c]=color;
  cardEffect('paint',{cells:[[r,c]],color});playSound('spell');
  commitPowerTarget();
  addLog(`🎨 Recolored to ${GEM_ICONS[color]}!`,'sys');
  return settleAfterPower();
}

function rerollBoard(){
  if(resolving||transitioning||!rerollAvail||!skillsTaken.has('wc_reroll'))return;
  rerollAvail=false;
  setPowerTarget(null);
  for(const row of board){
    for(let c=0;c<row.length;c++){
      if(typeof row[c]==='string'&&row[c]!=='S'&&row[c]!=='K')row[c]=randGem();
    }
  }
  renderBoard();
  buildBPList();
  checkForDeadBoard();
}
