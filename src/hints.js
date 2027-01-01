'use strict';
// ═══════════════════════════════════════════════════════
//  MOVE HINTS
// ═══════════════════════════════════════════════════════
// After a long pause the game flashes one good move. Groups of 4 or more come
// first. Then moves in the bottom third, because more gems fall above them.
const HINT_WAIT=45000;
let hintStep=null;
let shownHint=null;   // the last suggested move

// What a move is worth. It is asked while the two gems are swapped.
function hintScore(groups){
  const cells=uniqueCells(groups);
  const low=cells.some(([row])=>row>=ROWS*2/3);
  return (cells.length>=4?1000:0)+(low?100:0)+cells.length;
}
// Another `worth` finds another kind of move. Moves worth 0 are never picked.
function findHint(worth=hintScore){
  let best=null,bestScore=0;
  const movable=tile=>typeof tile==='string'&&tile!=='S'&&tile!=='K';
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    for(const [y,x] of [[r,c+1],[r+1,c-1],[r+1,c],[r+1,c+1]]){
      const from=board[r][c],to=board[y]?.[x];
      if(!movable(from)||!movable(to)||from===to||isHeld(r,c)||isHeld(y,x))continue;
      board[r][c]=to;board[y][x]=from;
      const groups=findTriggeredGroups(new Set([`${r},${c}`,`${y},${x}`]));
      const score=groups.length?worth(groups):0;
      board[r][c]=from;board[y][x]=to;
      if(score>bestScore){bestScore=score;best=[[r,c],[y,x]];}
    }
  }
  return best;
}

function clearHint(){
  document.querySelectorAll('.gem.hinted').forEach(gem=>gem.classList.remove('hinted'));
}
function flashHint(){
  hintStep=null;
  const playing=document.getElementById('screen-game').classList.contains('active')&&
    document.getElementById('overlay').style.display==='none';
  if(!playing||resolving||transitioning||baState.mode||inTutorial)return;
  foeShow('talk','wait');
  if(!preferences.hints)return;
  shownHint=findHint();
  if(!shownHint)return;
  shownHint.forEach(markHint);
  snapToHint(shownHint[0]);
}
function markHint([r,c]){
  document.getElementById(`cell-${r}-${c}`)?.classList.add('hinted');
}
// Picking the first gem of a suggestion keeps the second one flashing.
function keepHint(){
  if(!shownHint||!selected)return;
  const [from,to]=shownHint;
  if(selected.join()===from.join()&&JSON.stringify(findHint())===JSON.stringify(shownHint))markHint(to);
  shownHint=null;
}
// Any input starts the wait again. The pause menu stops the clock.
function restartHint(){
  clearHint();
  keepHint();
  if(hintStep)cancelStep(hintStep);
  hintStep=gameDelay(flashHint,HINT_WAIT);
}
for(const type of ['pointerdown','keydown'])document.addEventListener(type,restartHint);
