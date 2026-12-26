'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD BUILD
// ═══════════════════════════════════════════════════════
function buildBoard(){
  board=[];
  for(let r=0;r<ROWS;r++){board[r]=[];for(let c=0;c<COLS;c++)board[r][c]=randGem();}
  // Pass 1: fast same-color prevention (doesn't catch wild-gem matches)
  for(let pass=0;pass<2;pass++){
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      if(board[r][c]==='S'||board[r][c]==='W'||board[r][c]==='K'||board[r][c]==='D')continue;
      let t=board[r][c],tries=0;
      while(tries<40&&(
        (c>=2&&board[r][c-1]===t&&board[r][c-2]===t)||
        (r>=2&&board[r-1][c]===t&&board[r-2][c]===t)||
        (c>=1&&r>=1&&c+1<COLS&&board[r][c-1]===t&&board[r][c+1]===t)||
        (r>=1&&c>=1&&r+1<ROWS&&board[r-1][c]===t&&board[r+1][c]===t)
      )){board[r][c]=randGem();t=board[r][c];tries++;}
    }
  }
  // At most 10 stones and bombs on a fresh board.
  const plain=()=>pickOne(['R','B','G','Y','P']);
  let hazards=0;
  for(const row of board)row.forEach((gem,c)=>{
    if((gem==='S'||gem==='K')&&++hazards>10)row[c]=plain();
  });
  // Pass 2: findMatches also sees lines made with wild gems. Swap those gems
  // for plain ones until the board starts clean.
  for(let tries=0,stale=findMatches();stale.length&&tries<100;tries++){
    for(const [r,c] of stale)board[r][c]=plain();
    stale=findMatches();
  }
}

const CALL_LIMIT=50;   // percent, however many copies are in play
function randGem(){
  const wr=classData?classData.wildRate:.05;
  const boost=skillsTaken.has('wc_wildrate')?1.5:1;
  // Stone rate: starts at 1/50 (2%), scales to 1/20 (5%) as enemy hits the player.
  // Dragon special-case keeps it low; Stone Shaper gets +10%.
  const _stoneBase=1/50, _stoneMax=1/20;
  const _t=Math.min((playerHitsThisFight||0)/8,1); // reaches max after 8 hits
  const _stoneRate=
    (enemy&&enemy.id==='dragon')?0.01:
    (enemy&&enemy.petrify)?(_stoneBase+(_stoneMax-_stoneBase)*_t)*1.1:
    (_stoneBase+(_stoneMax-_stoneBase)*_t);
  if(Math.random()<_stoneRate)return'S';
  if(Math.random()<1/28)return'K';  // bombs: ~3.6%
  if(Math.random()<0.01)return'D';  // 💎 Shard gem: 1% — earn meta-currency when swapped into a match
  if(Math.random()<wr*boost)return'W';
  for(const {calls,value} of Object.values(lasting)){   // cards that call one kind of gem
    if(calls&&Math.random()*100<Math.min(CALL_LIMIT,value))return calls;
  }
  const r=Math.random();
  if(r<.12)return'N';
  const base=['R','B','G','Y','P'];
  return base[Math.floor(Math.random()*base.length)];
}

