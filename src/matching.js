'use strict';
// ── MATCH DETECTION ───────────────────────────────────
// findMatchRuns() is the single source of truth.
// It returns every match as a labelled { color, cells:[[r,c],...] } object.
// Both findMatches() and findTriggeredMatches() rely on this so they always agree
// on what counts as a run.
//
// ROOT-CAUSE FIX for the "random gems clearing" bug:
// The old findCascadeMatches did a color-blind BFS over all match cells.
// Two runs of DIFFERENT colors that happened to be adjacent (e.g. R R W | B B B)
// would be bridged by the shared wild gem cell and merged into one super-run.
// If any cell in that super-run was touched by a falling gem, ALL of them cleared —
// including the completely unrelated color on the other side of the wild gem.
// The fix: keep runs as separate objects and never merge across color boundaries.

// Wild gems (W) are inert when sitting statically on the board.
// They only participate in matches after being SWAPPED by the player or FALLEN via gravity,
// in which case adoptWildColorInPlace() converts them to the best real color first.
function findMatchRuns(){
  const runs=[];

  // ── horizontal ──
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS-2;c++){
      const t=board[r][c];
      if(!t||t==='S'||t==='K'||t==='D'||typeof t==='object'||t==='W')continue;
      if(board[r][c+1]===t && board[r][c+2]===t){
        let e=c+2;
        while(e+1<COLS&&board[r][e+1]===t)e++;
        const cells=[];
        for(let x=c;x<=e;x++)cells.push([r,x]);
        runs.push({color:t,cells});
        c=e;
      }
    }
  }

  // ── vertical ──
  for(let c=0;c<COLS;c++){
    for(let r=0;r<ROWS-2;r++){
      const t=board[r][c];
      if(!t||t==='S'||t==='K'||t==='D'||typeof t==='object'||t==='W')continue;
      if(board[r+1][c]===t && board[r+2][c]===t){
        let e=r+2;
        while(e+1<ROWS&&board[e+1][c]===t)e++;
        const cells=[];
        for(let y=r;y<=e;y++)cells.push([y,c]);
        runs.push({color:t,cells});
        r=e;
      }
    }
  }

  return runs;
}

// Adopts the best real color for a wild gem at (r,c) — whichever color produces the
// largest combined match. Returns true if adopted, false if no match possible (stays W).
function adoptWildColorInPlace(r,c){
  if(board[r][c]!=='W')return false;
  const colors=['R','B','G','Y','P','N'];
  let bestColor=null,bestSize=0;
  for(const col of colors){
    board[r][c]=col;
    const size=findTriggeredMatches(new Set([`${r},${c}`])).length;
    if(size>bestSize){bestSize=size;bestColor=col;}
  }
  board[r][c]=bestColor||'W';
  return bestSize>0;
}

// findTriggeredMatches: every shape containing at least one of the given cells
// (keys are "r,c" strings: the two swapped gems, or the gems that just fell).
// Lines of one color that touch count as one shape, so joining the middle of an
// H clears both long sides too, not only the line through the gem that moved.
function findTriggeredMatches(keys){
  if(!keys||keys.size===0)return [];
  return connectedGroups(findMatches())
    .filter(group=>group.some(([r,c])=>keys.has(`${r},${c}`)))
    .flat();
}

// findMatches: flat deduplicated list of all matched cells (used for the
// initial post-swap match check and for resolveMatches).
function findMatches(){
  const runs=findMatchRuns();
  const seen=new Set();
  const cells=[];
  for(const run of runs){
    for(const[r,c]of run.cells){
      const k=`${r},${c}`;
      if(!seen.has(k)){seen.add(k);cells.push([r,c]);}
    }
  }
  return cells;
}

// ── DROP & FILL ───────────────────────────────────────
function dropGems(moved=new Set(),adoptedWilds=new Set()){
  // Carry provenance through consecutive drops. A blast may have destroyed
  // an earlier fall, so forget empty positions before compacting each column.
  for(let c=0;c<COLS;c++){
    let w=ROWS-1;
    for(let r=ROWS-1;r>=0;r--){
      const from=`${r},${c}`;
      if(board[r][c]===null){
        moved.delete(from);
        adoptedWilds.delete(from);
      }else{
        if(w!==r){
          board[w][c]=board[r][c];
          board[r][c]=null;
          const to=`${w},${c}`;
          moved.delete(from);
          moved.add(to);
          if(adoptedWilds.delete(from))adoptedWilds.add(to);
        }
        w--;
      }
    }
    while(w>=0){board[w][c]=null;w--;}
  }
  return moved;
}
function adoptFallenWilds(moved,adoptedWilds){
  for(const key of moved){
    const [r,c]=key.split(',').map(Number);
    if(board[r][c]==='W'&&adoptWildColorInPlace(r,c))adoptedWilds.add(key);
  }
}
function fillBoard(){
  // Returns a Set of "row,col" strings for every cell that was filled with a new gem
  const spawned=new Set();
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(board[r][c]===null){board[r][c]=randGem();spawned.add(`${r},${c}`);}
  }
  return spawned;
}

// ── SHAPE DETECT ─────────────────────────────────────
// Split cells into groups of one color whose tiles touch along an edge.
function connectedGroups(cells){
  const remaining=new Set(cells.map(([r,c])=>r*COLS+c));
  const groups=[];
  for(const [r,c] of cells){
    if(!remaining.delete(r*COLS+c))continue;
    const color=board[r][c];
    const group=[[r,c]];
    for(const [y,x] of group){
      for(const [nr,nc] of [[y-1,x],[y+1,x],[y,x-1],[y,x+1]]){
        if(board[nr]?.[nc]===color&&remaining.delete(nr*COLS+nc))group.push([nr,nc]);
      }
    }
    groups.push(group);
  }
  return groups;
}

// Label the triggered groups before the board is cleared.
function matchComponents(cells){
  return connectedGroups(cells).map(group=>({
    color:board[group[0][0]][group[0][1]],cells:group,shape:detectShape(group)
  }));
}

// H: two parallel lines joined by a bar that meets the middle of both.
// E: one spine with three or more separate arms on the same side.
// Any size and any rotation counts.
function detectLetter(cells){
  for(const turned of [false,true]){
    const points=turned?cells.map(([r,c])=>[c,r]):cells;
    const filled=new Set(points.map(([r,c])=>`${r},${c}`));
    const has=(r,c)=>filled.has(`${r},${c}`);
    // The middle of a vertical line has a neighbor above and below.
    const middle=(r,c)=>has(r-1,c)&&has(r,c)&&has(r+1,c);
    for(const [r,c] of points){
      if(!middle(r,c))continue;
      // Follow the bar right while the space above and below it is open.
      let x=c+1;
      while(has(r,x)&&!has(r-1,x)&&!has(r+1,x))x++;
      if(x>c+1&&middle(r,x))return 'H';
    }
    for(const [r,c] of points){
      if(has(r-1,c))continue; // start at the top of each vertical line
      for(const side of [-1,1]){
        let arms=0,lastArm=-2;
        for(let y=r;has(y,c);y++){
          if(!has(y,c+side)||!has(y,c+2*side))continue;
          if(y>lastArm+1)arms++;
          lastArm=y;
        }
        if(arms>=3)return 'E';
      }
    }
  }
  return null;
}

function detectShape(cells){
  if(cells.length<4)return null;
  const letter=detectLetter(cells);
  if(letter)return{name:letter+'-SHAPE',icon:'🔠',mult:2.5,shards:5};
  const s=new Set(cells.map(([r,c])=>`${r},${c}`));
  const has=(r,c)=>s.has(`${r},${c}`);
  // Plus shape — perpendicular in both directions from middle cell
  for(let r=0;r<ROWS;r++)for(let c=1;c<COLS-1;c++){
    if(has(r,c-1)&&has(r,c)&&has(r,c+1)&&has(r-1,c)&&has(r+1,c))return{name:'PLUS SHAPE',icon:'➕',mult:2.5,shards:5};
  }
  // T-shape — 3-in-a-line with perpendicular off the middle cell
  for(let r=0;r<ROWS;r++)for(let c=1;c<COLS-1;c++){
    if(has(r,c-1)&&has(r,c)&&has(r,c+1)&&(has(r-1,c)||has(r+1,c)))return{name:'T-SHAPE',icon:'✦',mult:2.0,shards:3};
  }
  for(let r=1;r<ROWS-1;r++)for(let c=0;c<COLS;c++){
    if(has(r-1,c)&&has(r,c)&&has(r+1,c)&&(has(r,c-1)||has(r,c+1)))return{name:'T-SHAPE',icon:'✦',mult:2.0,shards:3};
  }
  // L-shape — 3-in-a-line with perpendicular off one END (T already caught middle case)
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS-2;c++){
    if(has(r,c)&&has(r,c+1)&&has(r,c+2)){
      if(has(r-1,c)||has(r+1,c))return{name:'L-SHAPE',icon:'📐',mult:1.7,shards:2};
      if(has(r-1,c+2)||has(r+1,c+2))return{name:'L-SHAPE',icon:'📐',mult:1.7,shards:2};
    }
  }
  for(let r=0;r<ROWS-2;r++)for(let c=0;c<COLS;c++){
    if(has(r,c)&&has(r+1,c)&&has(r+2,c)){
      if(has(r,c-1)||has(r,c+1))return{name:'L-SHAPE',icon:'📐',mult:1.7,shards:2};
      if(has(r+2,c-1)||has(r+2,c+1))return{name:'L-SHAPE',icon:'📐',mult:1.7,shards:2};
    }
  }
  if(cells.length>=6)return{name:'LONG CHAIN',icon:'⛓️',mult:1.6,shards:2};
  if(cells.length>=4)return{name:'4-MATCH',icon:'⚡',mult:1.3,shards:0};
  return null;
}


// Only a run touching a swap endpoint can validate the swap. Read the
// hypothetical board locally so probes never mutate tiles or consume RNG.
function hasLegalSwap(range){
  const movable=t=>typeof t==='string'&&t!=='S'&&t!=='K';
  function matchesAt(r,c,fromR,fromC){
    const incoming=board[fromR][fromC];
    if(incoming==='D')return false;
    const at=(y,x)=>y===fromR&&x===fromC?board[r][c]:board[y]?.[x];
    for(const [dy,dx] of [[1,0],[0,1]]){
      for(const [a,b] of [[-2,-1],[-1,1],[1,2]]){
        const color=at(r+a*dy,c+a*dx);
        if(!movable(color)||color==='W'||color==='D')continue;
        if((incoming===color||incoming==='W')&&at(r+b*dy,c+b*dx)===color)return true;
      }
    }
    return false;
  }
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(!movable(board[r][c]))continue;
    for(let y=r;y<=Math.min(ROWS-1,r+range);y++){
      for(let x=y===r?c+1:Math.max(0,c-range);x<=Math.min(COLS-1,c+range);x++){
        if(!movable(board[y][x]))continue;
        if(matchesAt(r,c,y,x)||matchesAt(y,x,r,c))return true;
      }
    }
  }
  return false;
}
