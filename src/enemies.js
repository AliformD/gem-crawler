'use strict';

// A world with fewer foes of a kind than this also borrows from World 1.
const MIN_FOES=4;

// kind is 'basic' or 'strong'.
function foesFor(number,kind){
  const own=WORLDS[number][kind];
  return own.length<MIN_FOES&&number>1?[...own,...WORLDS[1][kind]]:own;
}
const bossForWorld=number=>WORLDS[number].boss||WORLDS[1].boss;
const encounterPool=nodeType=>foesFor(world,nodeType==='basic'?'basic':'strong');

// Each world's own strength is in its file. Tuned with test bots, see docs/simulation.md.
const CLIMB=1.4;   // foes on the last row are this much stronger again

// Added on top of that after Angel's step 2 playtest.
const TOUGHER={hp:1.12,atk:1.08};
// Worlds 5 to 8 are the tougher half of the game and keep their full health.
const EASED_WORLDS=4,EASED_HEALTH=.7;

// Monster Bait works on the next fight that is not a boss. The map shows it on the next row.
const isBaited=(nodeType,depth)=>baited&&nodeType!=='boss'&&depth<=(currentNodeId===null?0:mapData.nodes[currentNodeId].layer+1);
function encounterStats(template,nodeType,depth){
  const progress=depth/BOSS_ROW;
  const layerScale=1+progress*.96;
  const strength=WORLDS[world].strength*(1+progress*CLIMB);
  const healthScale=1.35*1.32**(world-1)*strength;
  // Attack grows far less than health, so tougher foes mean longer fights
  // more than sudden deaths.
  const attackScale=(1+progress*.16)*1.17**(world-1)*strength**.35;
  const elite=nodeType==='elite',bait=isBaited(nodeType,depth)?BAIT:{hp:1,atk:1};
  return {
    hp:Math.floor(template.maxHp*layerScale*healthScale*(elite ? .6 : 1)*TOUGHER.hp*(world<=EASED_WORLDS?EASED_HEALTH:1)*bait.hp),
    atk:Math.floor(template.atk*layerScale*attackScale*(elite ? .55 : 1)*TOUGHER.atk*bait.atk)
  };
}

function spawnEnemy(nodeType, depth=0, specificId=null){
  // A saved run may name a foe that has moved to another world since.
  const template=foeById(specificId)||(nodeType==='boss'?bossForWorld(world):pickOne(encounterPool(nodeType)));
  squares={};
  const {hp,atk}=encounterStats(template,nodeType,depth);
  enemy={
    ...template,
    hp,
    maxHp:hp,
    atk,
    timer:template.turns,
    turnsAlive:0,
    berserkTriggered:false,
    eShield:template.shield||0,
    maxEShield:template.shield||0,
    mageShieldHp:template.shieldHp||0,
    mageShieldMax:template.shieldMax||0,
    mageShieldColor:randomGemColor(),
    mageShieldProgress:0,
    mageShieldGoal:20,
    mageShieldOpen:false,
    mageShieldOpenTurns:0,
    colossusNoHitTurns:0,
    eggTimer:template.eggEvery||0,
    eggBonus:0,
    weakenTurns:0,
  };
  if(isBaited(nodeType,depth)){enemy.baited=true;baited=false;}
  if(enemy.mageShield)pickNewMageColor();
  colossusNoHitTurns=0;
}

function randomGemColor(){
  return ['R','B','G','Y','P','N'][Math.floor(chance()*6)];
}
function pickNewMageColor(){
  const colors=['R','B','G','Y','P','N'];
  enemy.mageShieldColor=colors[Math.floor(chance()*colors.length)];
  enemy.mageShieldProgress=0;
  enemy.mageShieldGoal=6+floor;
  enemy.mageShieldOpen=false;
  enemy.mageShieldOpenTurns=0;
  foeShow('pulse',enemy.mageShieldColor);
  foeShow('say',`Raises a ${COLOR_NAMES[enemy.mageShieldColor]} shield`);
  addLog(`🧙 ${enemy.name} raises a new ${GEM_ICONS[enemy.mageShieldColor]} shield — clear ${enemy.mageShieldGoal} to break it!`,'warn');
}

// ── TOOLS FOR FOE RULES ──────────────────────────────
// Used by the functions on foes in src/worlds/. See docs/worlds.md.
// Every square that fits, in reading order. It uses no luck, so status() and attack()
// may call it. They run each time the screen updates, and luck spent there would
// change the rest of a seeded run.
const cellsWhere=fits=>board.flatMap((row,r)=>row.flatMap((tile,c)=>fits(tile,r,c)?[[r,c]]:[]));
const randomCells=(count,fits)=>shuffle(cellsWhere(fits)).slice(0,count);
// Puts a mark on some plain colored gems, and returns where.
function markGems(sign,count,fits=()=>true){
  const cells=randomCells(count,(tile,r,c)=>isPlain(tile)&&fits(tile,r,c));
  for(const [r,c] of cells)board[r][c]=addMark(board[r][c],sign);
  return cells;
}
// Covers squares of the board. Gems fall through them. It takes `count` clears to free one.
function coverSquares(kind,cells,count=1){
  for(const [r,c] of cells)squares[`${r},${c}`]={kind,count};
}
// Swaps some gems for special tiles, see TILES in matching.js.
function placeTiles(special,count,counter,type='Y'){
  const cells=randomCells(count,isPlain);
  for(const [r,c] of cells)board[r][c]={special,type,counter};
  return cells;
}
// Damage outside a normal attack. It skips the shield.
function hurtPlayer(damage,text){
  damage=lessDamage(damage);
  player.hp=Math.max(0,player.hp-damage);
  count('hurt',damage);
  flashPlayerHit(damage);
  addLog(`${text} -${damage} HP`,'atk');
  if(player.hp<=0)schedulePlayerDeath();
  else updateUI();
}
function healFoe(amount,text){
  const healed=Math.min(Math.round(amount),enemy.maxHp-enemy.hp);
  if(healed<=0)return;
  enemy.hp+=healed;
  addLog(`${text} +${healed} HP`,'warn');
}
