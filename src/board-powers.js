'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD POWERS
// ═══════════════════════════════════════════════════════
const RECOLORS=['R','B','G','Y','P','N'];
const PICKS_COLOR=new Set(['recolor','inject']);
const INJECT_SPREAD=.11;

function setPowerTarget(mode){
  selected=null;
  baState={mode,extSrc:null};
}

function powerUsed(){
  count('powers');
  newColorDraw();
}

// Entering target mode is free. Spend the charge only on a valid choice.
function commitPowerTarget(){
  bpCharges[baState.mode]=0;
  powerUsed();
  setPowerTarget(null);
}

// Smash and Purge drop gems, so they settle and cascade like a swap does.
// They cost no move. A cascade adds to a running combo but cannot start one.
async function settleAfterPower(){
  resolving=true;setTurn('chain');
  renderBoard();updateBPUI();
  try { await settleBoard(1); } catch(e){ console.error('settleBoard:',e); }
  endGemBoosts();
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
    powerUsed();
    bpCharges.rage=0;frenzyReady=true;
    cardEffect('rage',{});playSound('attack');
    addLog('😤 Bloodrage activated! Your next ⚔️ match sets off Frenzy.','shape');
    floatTxt('BLOODRAGE!','#e84545');
    updateBPUI();return;
  }
  if(id==='delete'){
    if(deletePurgeAvail<=0)return;
    setPowerTarget(null);
    powerUsed();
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
      if(skillsTaken.has('m_purge2'))dealEnemyDmg(cells.length*TALENT.purge);
      addLog(`💥 Purge! All ${GEM_ICONS[col]} removed!`,'shape');
    }
    settleAfterPower();return;
  }
  if(HERO_GEMS[classKey].power===id){
    if((bpCharges[id]||0)<BP_DATA[id].threshold)return;
    const {color}=classData;
    const wild=color==='W';   // there are too few wild gems, so these are made from any color
    const cells=looseGems(gem=>!isCharged(gem)&&(wild||isPlain(gem)&&baseGem(gem)===color)).slice(0,HERO_GEMS[classKey].count);
    if(!cells.length){addLog('There are no gems of your color to charge.');return;}
    setPowerTarget(null);
    powerUsed();
    bpCharges[id]=0;
    for(const [r,c] of cells)board[r][c]=repaint(board[r][c],color.toLowerCase());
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
               smash:board.some(row=>row.includes('S'))?'🔨 Select a highlighted stone':'No stones. Select Smash Stone again to cancel.',inject:'💉 Choose a gem, then the color to paint'};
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
    if(isHeld(r,c)){shakeGem(r,c);addLog('This gem is held in place.');return;}
    if(!baState.extSrc){
      baState.extSrc=[r,c];addLog(`🔀 Source: ${GEM_ICONS[baseGem(board[r][c])]} — click target (3-tile range)`,'sys');renderBoard();return;
    }
    const[sr,sc]=baState.extSrc;
    if(sr===r&&sc===c){baState.extSrc=null;renderBoard();return;}
    const dr=Math.abs(r-sr),dc=Math.abs(c-sc);
    if(dr>3||dc>3){addLog('Too far — max 3 tiles');return;}
    commitPowerTarget();updateBPUI();doSwap(sr,sc,r,c);return;
  }
  if(PICKS_COLOR.has(mode)){
    if(mode==='recolor'&&baseGem(tile)==='W'){addLog("Can't recolor that");return;}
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
    stonesBroken([[r,c]]);
    checkEnemyDead();
    if(transitioning)return;
    settleAfterPower();return;
  }
}

// Recolor changes the chosen gem. Inject also has a small chance to paint each
// gem around it. Any line the new color makes clears right away, as for cards.
function paintPicked(color){
  const {mode,pick}=baState;
  if(resolving||transitioning||!pick||!PICKS_COLOR.has(mode))return;
  const [r,c]=pick;
  if(!RECOLORS.includes(color)||color===baseGem(board[r][c]))return;
  const cells=[[r,c]];
  if(mode==='inject'){
    for(let nr=Math.max(0,r-1);nr<=Math.min(ROWS-1,r+1);nr++)for(let nc=Math.max(0,c-1);nc<=Math.min(COLS-1,c+1);nc++){
      if(nr===r&&nc===c)continue;
      const cell=board[nr][nc];
      if(cell!=='S'&&cell!=='K'&&typeof cell==='string'&&chance()<INJECT_SPREAD)cells.push([nr,nc]);
    }
  }
  for(const [nr,nc] of cells)board[nr][nc]=repaint(board[nr][nc],color);
  cardEffect('paint',{cells,color});playSound('spell');
  commitPowerTarget();
  if(mode==='inject')addLog(`💉 Injected ${cells.length} ${GEM_ICONS[color]} gem${cells.length!==1?'s':''}!`,'shape');
  else addLog(`🎨 Recolored to ${GEM_ICONS[color]}!`,'sys');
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
