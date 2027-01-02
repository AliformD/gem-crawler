'use strict';
// ═══════════════════════════════════════════════════════
//  HOW A CHANGED GEM IS SHOWN
// ═══════════════════════════════════════════════════════
// Looks only. The rules write the board first and then call showChange() in matching.js.
// The page still shows the old gems at that moment: their squares light up, and then
// each old gem makes room for the new one.
const SPOT_TIME=500;      // the squares are lit and nothing changes yet, in ms
const SWAP_TIME=600;      // the old gem goes and the new one comes
const MOST_SPOTS=40;      // more than this is the whole board, which needs no pointing out
const MOST_LIGHTS=14;     // lights that fly from the hand
const canShow=()=>typeof document!=='undefined'&&!!document.body?.animate&&!!byId('board')?.children.length;

const tintOf=([r,c])=>GLOW[baseGem(board[r][c])]||'#ffdf9a';
// Frames lie on the board, so they stay in place when the page scrolls.
function addFrames(cells,frames,time){
  const grid=byId('board');
  for(const [r,c] of cells){
    const gem=grid.children[r*COLS+c],frame=document.createElement('div');
    frame.className='gem-spot';
    frame.style.setProperty('--glow',tintOf([r,c]));
    Object.assign(frame.style,{left:gem.offsetLeft+'px',top:gem.offsetTop+'px',width:gem.offsetWidth+'px',height:gem.offsetHeight+'px'});
    grid.append(frame);
    if(!calmScreen())frame.animate(frames,{duration:time,fill:'both',easing:'ease-out'});
  }
}
// Lights up the squares. Returns how long to wait.
function spotGems(cells){
  if(!canShow()||!cells.length||cells.length>MOST_SPOTS)return 0;
  addFrames(cells,[{transform:'scale(1.9)',opacity:0},{transform:'scale(1)',opacity:1,offset:.4},{transform:'scale(1.12)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],SPOT_TIME);
  if(calmScreen())return SPOT_TIME;
  const grid=byId('board');
  cells.forEach(([r,c],i)=>{
    const gem=grid.children[r*COLS+c];
    if(i<MOST_LIGHTS&&!powerActs())fly(handSpot(),centerOf(gem),tintOf([r,c]),{size:12,delay:i*8,time:SPOT_TIME-120});
    gem.animate([{transform:'none',filter:'none'},{transform:'scale(1.1)',filter:'brightness(1.35)'},{transform:'none',filter:'none'}],{duration:SPOT_TIME});
  });
  return SPOT_TIME;
}
// Draws the board, and lets the old gems leave while the new ones arrive.
function swapGems(cells){
  if(!canShow())return 0;
  const grid=byId('board'),old=[...grid.children];
  renderBoard();
  if(cells.length<=MOST_SPOTS)addFrames(cells,[{opacity:1},{opacity:1,offset:.7},{opacity:0}],SWAP_TIME);
  if(calmScreen())return SWAP_TIME;
  for(const [r,c] of cells){
    const gone=old[r*COLS+c],gem=grid.children[r*COLS+c];
    if(gone){
      gone.removeAttribute('id');
      gone.classList.add('gem-gone');
      Object.assign(gone.style,{left:gem.offsetLeft+'px',top:gem.offsetTop+'px'});
      grid.append(gone);
      gone.animate([{transform:'none',opacity:1},{transform:'scale(1.15)',opacity:1,offset:.3},{transform:'scale(0) rotate(50deg)',opacity:0}],{duration:SWAP_TIME*.5,fill:'both',easing:'ease-in'});
    }
    gem.animate([{transform:'scale(0) rotate(-50deg)',opacity:0},{transform:'scale(1.25)',opacity:1,filter:'brightness(1.8)',offset:.65},{transform:'none',opacity:1,filter:'none'}],
      {duration:SWAP_TIME*.65,delay:SWAP_TIME*.35,fill:'backwards',easing:'ease-out'});
    if(cells.length<=MOST_SPOTS)setTimeout(()=>burst(centerOf(byId(`cell-${r}-${c}`)),tintOf([r,c]),5,gem.offsetWidth*.9),SWAP_TIME*.45);
  }
  return SWAP_TIME;
}
