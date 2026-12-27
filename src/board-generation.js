'use strict';
// ═══════════════════════════════════════════════════════
//  BOARD BUILD
// ═══════════════════════════════════════════════════════
function buildBoard(){
  board=[];
  for(let r=0;r<ROWS;r++){board[r]=[];for(let c=0;c<COLS;c++)board[r][c]=randGem();}
  const gemAt=(r,c)=>baseGem(board[r][c]);
  // Pass 1: fast same-color prevention (doesn't catch wild-gem matches)
  for(let pass=0;pass<2;pass++){
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      if('SWKD'.includes(gemAt(r,c)))continue;
      let t=gemAt(r,c),tries=0;
      while(tries<40&&(
        (c>=2&&gemAt(r,c-1)===t&&gemAt(r,c-2)===t)||
        (r>=2&&gemAt(r-1,c)===t&&gemAt(r-2,c)===t)||
        (c>=1&&r>=1&&c+1<COLS&&gemAt(r,c-1)===t&&gemAt(r,c+1)===t)||
        (r>=1&&c>=1&&r+1<ROWS&&gemAt(r-1,c)===t&&gemAt(r+1,c)===t)
      )){board[r][c]=randGem();t=gemAt(r,c);tries++;}
    }
  }
  // At most 10 stones and bombs on a fresh board.
  const plain=()=>pickOne(['R','B','G','Y','P'],gemChance);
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

// How much more often a new gem has the hero's own color. The Wildcard's color
// is the wild gem.
const HERO_COLOR_BOOST=.15;
// Stones never clear on their own, so they pile up as other gems are cleared.
// The more stones the board holds, the fewer fall. At this many, none do.
const STONE_LIMIT=10;

function plainGem(){
  const colors=['R','B','G','Y','P'];
  const heroColor=colors.includes(classData?.color)?classData.color:null;
  const roll=gemChance()*(colors.length+(heroColor?classData.colorBoost??HERO_COLOR_BOOST:0));
  return colors[Math.floor(roll)]??heroColor;
}
const CALL_LIMIT=50;   // percent, however many copies are in play
const SHINY_RATE=.02;
// Colored and wild gems can be shiny. Stones, bombs and shard gems can't.
function randGem(){
  const gem=rollGem();
  return !'SKD'.includes(gem)&&gemChance()<SHINY_RATE+perk('polish')*SHINE_MORE?gem+SHINE:gem;
}
function rollGem(){
  const wr=(classData?classData.wildRate:.05)+perk('wild_blood')*WILD_MORE;
  const boost=(skillsTaken.has('wc_wildrate')?1.5:1)*(classData?.color==='W'?1+HERO_COLOR_BOOST:1);
  // Stone rate: starts at 1/50 (2%), scales to 1/20 (5%) as enemy hits the player.
  // Dragon special-case keeps it low; Stone Shaper gets +10%.
  const _stoneBase=1/50, _stoneMax=1/20;
  const _t=Math.min((playerHitsThisFight||0)/16,1); // reaches max after 16 hits
  const _stoneRate=
    (enemy&&enemy.id==='dragon')?(classKey==='sentinel'?.025:.01):   // the Sentinel needs stones to break
    (enemy&&enemy.petrify)?(_stoneBase+(_stoneMax-_stoneBase)*_t)*1.1:
    (_stoneBase+(_stoneMax-_stoneBase)*_t);
  const _stones=board.flat().filter(gem=>gem==='S').length;
  if(gemChance()<_stoneRate*Math.max(0,1-_stones/STONE_LIMIT))return'S';
  if(gemChance()<1/28)return'K';  // bombs: ~3.6%
  if(gemChance()<0.01)return'D';  // 💎 Shard gem: 1% — earn meta-currency when swapped into a match
  if(gemChance()<wr*boost)return'W';
  for(const {calls,value} of Object.values(lasting)){   // cards that call one kind of gem
    if(calls&&gemChance()*100<Math.min(CALL_LIMIT,value))return calls;
  }
  const r=gemChance();
  if(r<.12)return'N';
  return plainGem();
}

