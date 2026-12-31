'use strict';
// ── MATCH DETECTION ───────────────────────────────────
// A wild gem (W) counts as every color at once. It can join a red line and a
// blue line in the same move, and it never has to be the gem that moved.
//
// How many real gems a line needs depends on who made it:
//   - The player moved a gem: one real gem and any number of wilds.
//   - Gems fell on their own: two real gems. Two wilds beside one gem wait on
//     the board, so the player can turn them into something bigger.
const MATCH_COLORS=['R','B','G','Y','P','N'];
const AUTO_MATCH=2;
const PLAYER_MATCH=1;

// Charged hero gems are lowercase. A second character is a mark that travels
// with the gem, such as 'R*'. Neither one changes how a gem matches.
const baseGem=tile=>typeof tile==='string'?tile.charAt(0).toUpperCase():tile;
const isCharged=tile=>typeof tile==='string'&&baseGem(tile)!==tile.charAt(0);

// Pictures of what a foe does, drawn by src/effects/foe-effects.js. Tests and bots
// leave that file out. A mistake in a picture must never stop a turn.
function foeShow(name,...details){
  if(typeof FOE_SHOWS==='undefined')return;
  try{return FOE_SHOWS[name](...details);}
  catch(error){console.error('foeShow '+name+':',error);}
}

// ── SHINY GEMS ───────────────────────────────────────
// A shiny gem ends in '+', after its mark if it has one: 'R+' or 'R*+'.
// It is worth two gems, but counts as one for shapes, combos and "4 or more".
const SHINE='+';
const isShiny=tile=>typeof tile==='string'&&tile.length>1&&tile.endsWith(SHINE);
const shinyCount=cells=>cells.filter(([r,c])=>isShiny(board[r][c])).length;
// A colored gem with no mark on it, and not a charged hero gem. It may be shiny.
const isPlain=tile=>typeof tile==='string'&&MATCH_COLORS.includes(isShiny(tile)?tile.slice(0,-1):tile);
// Change a tile and keep its shine. `gem` is the new letter, such as 'R'.
const repaint=(tile,gem)=>gem+(isShiny(tile)?SHINE:'');
const addMark=(tile,sign)=>repaint(tile,tile.charAt(0)+sign);
const withoutMark=tile=>repaint(tile,tile.charAt(0));

// ── GEMS THAT CHANGE ─────────────────────────────────
// Every card, power or talent that puts new gems on the board calls one of these right
// after it changed `board`, and before anything draws the board again. The player then
// sees the squares light up first and the swap after that. Never change a gem into what
// it already is. src/effects/gem-change.js draws it. Tests and bots leave that file out.
async function showSpots(cells){
  if(typeof spotGems==='undefined')return;
  resolving=true;
  const time=spotGems(cells);
  if(time)await sleep(time);
}
async function showChange(cells){
  if(typeof swapGems==='undefined'||!cells.length)return;
  await showSpots(cells);
  const time=swapGems(cells);
  if(time)await sleep(time);
}
// Gems that a talent changes in the middle of a clear. They are shown when it is over.
let changedLate=[];

// ── PIECES THE WORLDS ADD ────────────────────────────
// Filled by the files in src/worlds/, explained in docs/worlds.md.
const GEM_MARKS={};   // by sign: marks that travel with a gem
const COVERS={};      // by name: things that cover a square while gems fall through
const TILES={         // by name: tiles that are not gems. Clears beside one lower its counter.
  egg:{icon:'🥚',name:'Egg',tip:'<b>Dragon egg</b>Clear gems beside it to crack it. Don\'t let it reach the bottom.',
    look:{color:'#ffd24a',thing:'🥚',dust:true,freed:'foe',says:n=>n>1?`Lays ${n} eggs`:'Lays an egg'},
    cracked(count){
      playSound('egg');
      dealEnemyDmg(count*5);
      addLog(`🥚 ${count} egg(s) cracked! Dragon -${count*5} HP!`,'shape');
      floatTxt(`-${count*5} HP`,'#f5c842');
    }}
};
let squares={};       // covered squares in this fight: {'r,c':{kind,count}}

const markOf=tile=>typeof tile==='string'?GEM_MARKS[tile.charAt(1)]:undefined;
const coverAt=(r,c)=>COVERS[squares[`${r},${c}`]?.kind];
// A held gem can't be moved, but still matches where it is.
const isHeld=(r,c)=>!!(markOf(board[r]?.[c])?.held||coverAt(r,c)?.held);

// Everything one wave clears, for the foe's onClear.
let wave={cells:[],marks:{}};
// Call this just before tiles leave the board in a match, a row sweep or a blast.
function clearPieces(cells){
  foeShow('clearing',cells);
  for(const [r,c] of cells){
    const mark=markOf(board[r][c]);
    wave.cells.push([r,c]);
    if(mark){
      const sign=board[r][c].charAt(1);
      wave.marks[sign]=(wave.marks[sign]||0)+1;
      mark.cleared?.(r,c);
    }
    const key=`${r},${c}`,square=squares[key];
    if(!square)continue;
    if(--square.count<=0)delete squares[key];
    COVERS[square.kind].cleared?.(r,c,square);
  }
}

// Every straight line of three or more, as {color, cells:[[r,c],...]}.
function findMatchRuns(realNeeded=AUTO_MATCH){
  const runs=[];
  function scan(length,cellAt){
    for(const color of MATCH_COLORS){
      let start=0,real=0;
      for(let i=0;i<=length;i++){
        const tile=i<length?baseGem(board[cellAt(i)[0]][cellAt(i)[1]]):null;
        if(tile===color||tile==='W'){
          if(tile===color)real++;
          continue;
        }
        if(i-start>=3&&real>=realNeeded){
          const cells=[];
          for(let k=start;k<i;k++)cells.push(cellAt(k));
          runs.push({color,cells});
        }
        start=i+1;
        real=0;
      }
    }
  }
  for(let r=0;r<ROWS;r++)scan(COLS,c=>[r,c]);
  for(let c=0;c<COLS;c++)scan(ROWS,r=>[r,c]);
  return runs;
}

// Lines of one color that touch count as one shape, so joining the middle of an
// H clears both long sides too. Colors are kept apart even when they share a wild.
function findMatchGroups(realNeeded=AUTO_MATCH){
  const byColor=new Map();
  for(const {color,cells} of findMatchRuns(realNeeded)){
    if(!byColor.has(color))byColor.set(color,new Map());
    for(const [r,c] of cells)byColor.get(color).set(r*COLS+c,[r,c]);
  }
  return [...byColor].flatMap(([color,cells])=>
    connectedGroups([...cells.values()]).map(group=>({color,cells:group,shape:detectShape(group)})));
}

// Only shapes that include one of the moved tiles (keys are "r,c" strings).
function findTriggeredGroups(keys){
  return findMatchGroups(PLAYER_MATCH)
    .filter(({cells})=>cells.some(([r,c])=>keys.has(`${r},${c}`)));
}

// Each tile once, even a wild that belongs to two shapes.
function uniqueCells(groups){
  const seen=new Map();
  for(const {cells} of groups)for(const [r,c] of cells)seen.set(r*COLS+c,[r,c]);
  return [...seen.values()];
}
function findMatches(){
  return uniqueCells(findMatchGroups());
}

// ── DROP & FILL ───────────────────────────────────────
// How many rows each gem fell since the board was last drawn.
const fallen=new Map();
function dropGems(moved=new Set()){
  // Carry provenance through consecutive drops. A blast may have destroyed
  // an earlier fall, so forget empty positions before compacting each column.
  for(let c=0;c<COLS;c++){
    let w=ROWS-1;
    for(let r=ROWS-1;r>=0;r--){
      const from=`${r},${c}`;
      if(board[r][c]===null){
        moved.delete(from);
        fallen.delete(from);
      }else{
        if(w!==r){
          board[w][c]=board[r][c];
          board[r][c]=null;
          const to=`${w},${c}`;
          moved.delete(from);
          moved.add(to);
          fallen.set(to,(fallen.get(from)||0)+w-r);
          fallen.delete(from);
        }
        w--;
      }
    }
    while(w>=0){board[w][c]=null;w--;}
  }
  return moved;
}
// In the tutorial: the gems that wait above each column, the next one last.
let waitingGems=null;
function fillBoard(){
  // Returns a Set of "row,col" strings for every cell that was filled with a new gem
  const spawned=new Set();
  if(waitingGems)for(let c=0;c<COLS;c++)for(let r=ROWS-1;r>=0;r--){
    if(board[r][c]===null&&waitingGems[c].length){board[r][c]=waitingGems[c].pop();spawned.add(`${r},${c}`);}
  }
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(board[r][c]===null){board[r][c]=randGem();spawned.add(`${r},${c}`);}
  }
  return spawned;
}

// ── SHAPE DETECT ─────────────────────────────────────
// Split cells into groups whose tiles touch along an edge.
function connectedGroups(cells){
  const remaining=new Set(cells.map(([r,c])=>r*COLS+c));
  const groups=[];
  for(const [r,c] of cells){
    if(!remaining.delete(r*COLS+c))continue;
    const group=[[r,c]];
    for(const [y,x] of group){
      for(const [nr,nc] of [[y-1,x],[y+1,x],[y,x-1],[y,x+1]]){
        if(nc>=0&&nc<COLS&&remaining.delete(nr*COLS+nc))group.push([nr,nc]);
      }
    }
    groups.push(group);
  }
  return groups;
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
  const movable=(r,c)=>typeof board[r][c]==='string'&&board[r][c]!=='S'&&board[r][c]!=='K'&&!isHeld(r,c);
  function matchesAt(r,c,fromR,fromC){
    const incoming=baseGem(board[fromR][fromC]);
    if(incoming==='D')return false;
    const at=(y,x)=>baseGem(y===fromR&&x===fromC?board[r][c]:board[y]?.[x]);
    for(const [dy,dx] of [[1,0],[0,1]]){
      for(const [a,b] of [[-2,-1],[-1,1],[1,2]]){
        const line=[incoming,at(r+a*dy,c+a*dx),at(r+b*dy,c+b*dx)];
        const colors=new Set(line.filter(tile=>tile!=='W'));
        if(colors.size===1&&MATCH_COLORS.includes([...colors][0]))return true;
      }
    }
    return false;
  }
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(!movable(r,c))continue;
    for(let y=r;y<=Math.min(ROWS-1,r+range);y++){
      for(let x=y===r?c+1:Math.max(0,c-range);x<=Math.min(COLS-1,c+range);x++){
        if(!movable(y,x))continue;
        if(matchesAt(r,c,y,x)||matchesAt(y,x,r,c))return true;
      }
    }
  }
  return false;
}
