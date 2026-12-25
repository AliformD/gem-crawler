'use strict';

// New foes combine existing combat traits, so shield, poison and stone counters
// still work as the expedition enters more dangerous regions.
const regions=[
  {name:'Ember Hollow',boss:ENEMY_TEMPLATES.find(e=>e.id==='dragon'),
    tip:'Lays eggs every two turns. Break eggs with adjacent matches before they cluster.'},
  {name:'Sunken Vault',boss:{
    id:'tide_queen',name:'Tide Queen',portrait:'witch',art:'🔱',type:'BOSS',isBoss:true,
    maxHp:320,atk:42,turns:2,gold:96,xp:85,shield:65,manaDrain:true,drainTurns:1},
    tip:'Starts with 65 armor. Her strikes drain half your mana. Spend it before she hits.'},
  {name:'Hollow Spire',boss:{
    id:'basalt_king',name:'Basalt King',portrait:'colossus',art:'🗿',type:'BOSS',isBoss:true,
    maxHp:355,atk:41,turns:2,gold:108,xp:94,petrify:true,petrifyEvery:2,petrifyCount:4,
    berserk:true,berserkAt:7,berserkBonus:24},
    tip:'Turns four gems to stone every two turns and goes berserk on turn seven.'},
  {name:'Verdant Crypt',boss:{
    id:'briar_wyrm',name:'Briar Wyrm',portrait:'dragon',art:'🐲',type:'BOSS',isBoss:true,
    maxHp:335,atk:44,turns:2,gold:120,xp:105,poisonPlayer:true,poisonAmt:3,
    colossus:true,healThreshold:2,healAmt:.03},
    tip:'Venom on hit. Match green to cure poison and make large matches to interrupt regeneration.'}
];
const roamingEnemies=[
  {id:'lantern_rat',name:'Lantern Rat',portrait:'cave_rat',art:'🐀',type:'Basic',maxHp:128,atk:56,turns:2,gold:7,xp:8,shield:15},
  {id:'flood_wight',name:'Flood Wight',portrait:'skel_war',art:'👻',type:'Drainer',maxHp:330,atk:60,turns:2,gold:20,xp:21,manaDrain:true,drainTurns:1,shield:22},
  {id:'crag_troll',name:'Crag Troll',portrait:'forest_troll',art:'🪨',type:'Basic',maxHp:185,atk:52,turns:3,gold:8,xp:12,petrify:true,petrifyEvery:3,petrifyCount:2},
  {id:'thorn_orc',name:'Thorn Orc',portrait:'orc',art:'👹',type:'Toxic',maxHp:400,atk:66,turns:2,gold:23,xp:25,poisonPlayer:true,poisonAmt:2,berserk:true,berserkAt:4,berserkBonus:12}
];

function regionForWorld(number){
  return regions[(number-1)%regions.length];
}

function bossForWorld(number){
  return regionForWorld(number).boss;
}

function encounterPool(nodeType){
  const unlocked=roamingEnemies.slice(0,2*(world-1));
  return ENEMY_TEMPLATES.concat(unlocked).filter(e=>!e.isBoss && (e.type==='Basic')===(nodeType==='basic'));
}

// How tough each world is. Tuned with test bots, see docs/simulation.md.
const WORLD_STRENGTH=[1.7,2.55,3.2,3.3,3.3];
const CLIMB=1.4;   // foes on the last row are this much stronger again

// Added on top of the table above after Angel's step 2 playtest.
const TOUGHER={hp:1.12,atk:1.08};

function encounterStats(template,nodeType,depth){
  const progress=depth/BOSS_ROW;
  const layerScale=1+progress*.96;
  const strength=WORLD_STRENGTH[world-1]*(1+progress*CLIMB);
  const healthScale=1.35*1.32**(world-1)*strength;
  // Attack grows far less than health, so tougher foes mean longer fights
  // more than sudden deaths.
  const attackScale=(1+progress*.16)*1.17**(world-1)*strength**.35;
  const elite=nodeType==='elite';
  return {
    hp:Math.floor(template.maxHp*layerScale*healthScale*(elite ? .6 : 1)*TOUGHER.hp),
    atk:Math.floor(template.atk*layerScale*attackScale*(elite ? .55 : 1)*TOUGHER.atk)
  };
}

function spawnEnemy(nodeType, depth=0, specificId=null){
  let template=bossForWorld(world);
  if(nodeType==='basic'||nodeType==='elite'){
    const pool=encounterPool(nodeType);
    template=pool.find(e=>e.id===specificId)||pool[Math.floor(Math.random()*pool.length)];
  }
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
  enemy.mageShieldGoal=6+floor;
  enemy.mageShieldOpen=false;
  enemy.mageShieldOpenTurns=0;
  addLog(`🧙 Mage raises a new ${GEM_ICONS[enemy.mageShieldColor]} shield — clear ${enemy.mageShieldGoal} to break it!`,'warn');
}

