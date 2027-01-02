'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD POWERS
// ═══════════════════════════════════════════════════════
const RECOLORS=['R','B','G','Y','P','N'];
const PICKS_COLOR=new Set(['recolor','inject']);
const INJECT_GEMS=3;        // gems Inject paints in the square of 3 by 3
const PULL_DOWN=4;          // spaces Gravity pulls a gem down
const PURGE_AGAIN={turns:4,gold:50};   // when the Merchant can purge a second time, and for how much

function setPowerTarget(mode){
  selected=null;
  baState={mode,extSrc:null};
}

function powerUsed(){
  count('powers');
  newColorDraw();
}

// How often a power can be used right now. Charge above the price is kept.
const powerUses=id=>Math.floor((bpCharges[id]||0)/BP_DATA[id].threshold);
function spendPower(id){
  bpCharges[id]-=BP_DATA[id].threshold;
  powerUsed();
}
// Entering target mode is free. Spend the charge only on a valid choice.
function commitPowerTarget(){
  spendPower(baState.mode);
  setPowerTarget(null);
}

// Plays what a power looks like, drawn by src/effects/power-effects.js. Returns how long
// the rules should wait. Tests and bots leave that file out.
function showPower(id,details){
  if(typeof powerEffect==='undefined')return 0;
  try{return powerEffect(id,details)||0;}
  catch(error){console.error('powerEffect '+id+':',error);return 0;}
}
// The board stays locked until the power has landed, and only then it changes.
function afterPower(id,details,change){
  renderBoard();updateBPUI();
  const time=showPower(id,details);
  if(!time)return change();
  resolving=true;setTurn('chain');
  return sleep(time).then(()=>transitioning?undefined:change());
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

// For a power that changed some gems. The board is locked while the player sees which.
function settleAfterChange(cells){
  if(!cells.length||typeof swapGems==='undefined')return settleAfterPower();
  resolving=true;
  return showChange(cells).then(settleAfterPower);
}

function activateBP(id){
  if(resolving||transitioning)return;
  if(!bpUnlocked.has(id))return;
  if(id==='rage'){
    if(classKey!=='warlord')return;
    if(!powerUses('rage'))return;
    setPowerTarget(null);renderBoard();
    spendPower('rage');
    addFrenzy();
    cardEffect('rage',{});showPower('rage');playSound('attack');
    addLog(`😤 Bloodrage activated! Your next ${frenzyStored?`${frenzyStored+1} ⚔️ matches set`:'⚔️ match sets'} off Frenzy.`,'shape');
    floatTxt('BLOODRAGE!','#e84545');
    updateUI();return;
  }
  if(id==='delete'){
    // The first press only shows what will go. purgeBoard() does it.
    if(baState.mode!=='delete'&&purgeBlocked())return;
    setPowerTarget(baState.mode==='delete'?null:'delete');
    renderBoard();updateBPUI();return;
  }
  if(id==='detonate'){
    if(!powerUses('detonate'))return;
    const [bomb]=shuffle(bombsOnBoard());
    if(!bomb){addLog('There are no bombs on the board.');return;}
    setPowerTarget(null);
    spendPower('detonate');
    return afterPower('detonate',{cells:[bomb]},()=>setOffBomb(bomb));
  }
  if(HERO_GEMS[classKey].power===id){
    if(!powerUses(id))return;
    const {color}=classData;
    const wild=color==='W';   // there are too few wild gems, so these are made from any color
    const cells=looseGems(gem=>!isCharged(gem)&&(wild?baseGem(gem)!=='W':isPlain(gem)&&baseGem(gem)===color)).slice(0,HERO_GEMS[classKey].count);
    if(!cells.length){addLog('There are no gems of your color to charge.');return;}
    setPowerTarget(null);
    spendPower(id);
    renderBoard();
    for(const [r,c] of cells)board[r][c]=repaint(board[r][c],color.toLowerCase());
    playSound('spell');
    addLog(`${BP_DATA[id].icon} ${cells.length} gems became ${BP_DATA[id].name}!`,'shape');
    showPower(id,{cells});
    return settleAfterChange(cells);
  }
  if(baState.mode===id){
    setPowerTarget(null);
    renderBoard();updateBPUI();return;
  }
  if(!powerUses(id))return;
  setPowerTarget(id);
  const hints={extend:'🔀 Click source gem, then destination',recolor:'🎨 Choose a gem, then its new color',
               smash:board.some(row=>row.includes('S'))?'🔨 Select a highlighted stone':'No stones. Select Smash Stone again to cancel.',inject:'💉 Choose the middle of the square, then the color to paint',gravity:'🪐 Choose the gem to slam down'};
  addLog(hints[id]||'','sys');renderBoard();updateBPUI();
}

function handleBPTarget(r,c){
  if(baState.mode==='aim')return aimAt(r,c);
  const mode=baState.mode;
  const tile=board[r][c];
  if(mode==='delete'){setPowerTarget(null);renderBoard();updateBPUI();return;}   // a tap on the board cancels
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
    commitPowerTarget();
    return afterPower('extend',{cells:[[sr,sc],[r,c]]},()=>doSwap(sr,sc,r,c));
  }
  if(mode==='gravity'){
    const path=pullPath(r,c);
    if(path.length<2){shakeGem(r,c);addLog("This gem can't fall any further.");return;}
    commitPowerTarget();
    playSound('spell');
    addLog(`🪐 Gravity slams a gem down ${path.length-1} space${path.length>2?'s':''}.`,'sys');
    // It takes the place of the last gem on its way. The gems above its old place drop by one.
    return afterPower('gravity',{cells:path},()=>{
      const [y,x]=path.at(-1);
      board[y][x]=board[r][c];
      board[r][c]=null;
      return settleAfterPower();
    });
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
    commitPowerTarget();
    return afterPower('smash',{cells:[[r,c]]},()=>{
      board[r][c]=stoneLeaves();
      playSound('bomb');
      addLog(board[r][c]?'🔨 Stone smashed! It leaves a green gem.':'🔨 Stone smashed! Column dropped down.','sys');
      stonesBroken([[r,c]]);
      checkEnemyDead();
      if(transitioning)return;
      return settleAfterChange(board[r][c]?[[r,c]]:[]);
    });
  }
}

const squareAround=(r,c)=>Array.from({length:9},(_,i)=>[r-1+Math.floor(i/3),c-1+i%3]).filter(([y,x])=>y>=0&&y<ROWS&&x>=0&&x<COLS);
const bombsOnBoard=()=>board.flatMap((row,r)=>row.flatMap((gem,c)=>gem==='K'?[[r,c]]:[]));
async function setOffBomb(bomb){
  resolving=true;
  try{await resolveBombs([bomb]);}catch(error){console.error('resolveBombs:',error);}
  await settleAfterPower();
}
// The squares a gem passes on its way down, itself first. Stones and bombs stop it.
function pullPath(r,c){
  if(!canSlide([r,c]))return [];
  const path=[[r,c]];
  while(path.length<=PULL_DOWN&&r+path.length<ROWS&&canSlide([r+path.length,c]))path.push([r+path.length,c]);
  return path;
}

// ── COLOR PURGE ──────────────────────────────────────
// Once per fight. Only the Merchant can pay for it again after some turns.
function purgeBlocked(){
  if(deletePurgeAvail>0)return '';
  if(classKey!=='merchant')return 'Used';
  if(purgeRest>0)return `${purgeRest} turn${purgeRest>1?'s':''}`;
  return player.gold<PURGE_AGAIN.gold?'Not enough gold':'';
}
function purgeColors(){
  const total=Object.fromEntries(MATCH_COLORS.map(color=>[color,0]));
  for(const gem of board.flat())if(total[baseGem(gem)]!==undefined)total[baseGem(gem)]++;
  return Object.entries(total).sort((a,b)=>b[1]-a[1]).slice(0,skillsTaken.has('m_purge2')?2:1).filter(([,count])=>count);
}
function purgeBoard(){
  if(resolving||transitioning||baState.mode!=='delete'||purgeBlocked())return;
  const colors=purgeColors();
  setPowerTarget(null);
  powerUsed();
  if(deletePurgeAvail>0)deletePurgeAvail--;
  else spendGold(PURGE_AGAIN.gold);
  purgeRest=PURGE_AGAIN.turns;
  const cells=colors.map(([color])=>board.flatMap((row,r)=>row.flatMap((gem,c)=>baseGem(gem)===color?[[r,c]]:[])));
  return afterPower('delete',{cells:cells.flat()},()=>{
    playSound('bomb');
    colors.forEach(([color],i)=>{
      for(const [r,c] of cells[i])board[r][c]=null;
      if(skillsTaken.has('m_purge2'))dealEnemyDmg(cells[i].length*TALENT.purge);
      addLog(`💥 Purge! All ${GEM_ICONS[color]} removed!`,'shape');
    });
    return settleAfterPower();
  });
}

// Where a color would go. Recolor changes the chosen gem. Inject paints 3 gems in the
// square around it, the chosen one first. Stones, bombs, wild gems and what a boss put
// on the board stay as they are.
function paintSpots(r,c,color){
  if(baState.mode==='recolor')return color===baseGem(board[r][c])?[]:[[r,c]];
  return squareAround(r,c).filter(([y,x])=>MATCH_COLORS.includes(baseGem(board[y][x]))&&baseGem(board[y][x])!==color);
}
// Any line the new color makes clears right away, as for cards.
function paintPicked(color){
  const {mode,pick}=baState;
  if(resolving||transitioning||!pick||!PICKS_COLOR.has(mode))return;
  const [r,c]=pick;
  if(!RECOLORS.includes(color))return;
  let cells=paintSpots(r,c,color);
  if(!cells.length)return;
  if(mode==='inject'){
    const middle=([y,x])=>y===r&&x===c;
    cells=[...cells.filter(middle),...shuffle(cells.filter(cell=>!middle(cell)))].slice(0,INJECT_GEMS);
  }
  showPower(mode,{cells,color});
  commitPowerTarget();
  renderBoard();   // the color picker goes, the old gems stay for now
  for(const [nr,nc] of cells)board[nr][nc]=repaint(board[nr][nc],color);
  playSound('spell');
  if(mode==='inject')addLog(`💉 Injected ${cells.length} ${GEM_ICONS[color]} gem${cells.length!==1?'s':''}!`,'shape');
  else addLog(`🎨 Recolored to ${GEM_ICONS[color]}!`,'sys');
  return settleAfterChange(cells);
}

function rerollBoard(){
  if(resolving||transitioning||!rerollAvail||!skillsTaken.has('wc_reroll'))return;
  rerollAvail=false;
  setPowerTarget(null);
  const cells=[];
  board.forEach((row,r)=>{
    for(let c=0;c<row.length;c++){
      if(typeof row[c]==='string'&&row[c]!=='S'&&row[c]!=='K'){row[c]=randGem();cells.push([r,c]);}
    }
  });
  buildBPList();
  const ready=()=>{resolving=false;renderBoard();checkForDeadBoard();};
  if(typeof swapGems==='undefined')return ready();
  return showChange(cells).then(ready);
}
