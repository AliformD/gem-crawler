'use strict';
// ═══════════════════════════════════════════════════════
//  ENEMY SPAWN
// ═══════════════════════════════════════════════════════
function spawnEnemy(nodeType, depth, specificId=null){
  depth=depth||0;
  const scale=1+(depth*0.12); // natural growth per map layer
  let template;
  const basicPool=ENEMY_TEMPLATES.filter(e=>e.type==='Basic');
  const elitePool=ENEMY_TEMPLATES.filter(e=>!e.isBoss&&e.type!=='Basic');
  const bossTemplate=ENEMY_TEMPLATES.find(e=>e.isBoss);
  if(nodeType==='basic'){
    template=basicPool[Math.floor(Math.random()*basicPool.length)];
  } else if(nodeType==='elite'){
    // Use pre-assigned enemy ID so tooltip matches actual fight
    template=specificId
      ? (ENEMY_TEMPLATES.find(e=>e.id===specificId)||elitePool[Math.floor(Math.random()*elitePool.length)])
      : elitePool[Math.floor(Math.random()*elitePool.length)];
  } else {
    template=bossTemplate;
  }
  enemy={
    ...template,
    hp:Math.floor(template.maxHp*scale),
    maxHp:Math.floor(template.maxHp*scale),
    atk:Math.floor(template.atk*scale),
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
  if(enemy.mageShield)pickNewMageColor();
  colossusNoHitTurns=0;
}

function randomGemColor(){
  return ['R','B','G','Y','P','N'][Math.floor(Math.random()*6)];
}
function pickNewMageColor(){
  const colors=['R','B','G','Y','P','N'];
  enemy.mageShieldColor=colors[Math.floor(Math.random()*colors.length)];
  enemy.mageShieldProgress=0;
  enemy.mageShieldGoal=18+Math.floor(floor*2);
  enemy.mageShieldOpen=false;
  enemy.mageShieldOpenTurns=0;
  addLog(`🧙 Mage raises a new ${GEM_ICONS[enemy.mageShieldColor]} shield — clear ${enemy.mageShieldGoal} to break it!`,'warn');
}

