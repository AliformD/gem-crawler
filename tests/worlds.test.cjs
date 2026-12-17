const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function expedition(){
  const noop=()=>{};
  const elements={};
  function element(){
    return {style:{},dataset:{},children:[],appendChild(child){this.children.push(child);}};
  }
  const context=vm.createContext({
    document:{getElementById:id=>elements[id]??=element(),createElement:element},
    localStorage:{getItem:()=>null,setItem:noop},
    addLog:noop,playSound:noop,updateUI:noop,buildBPList:noop,buildSpellList:noop,
    shuffle:items=>items.slice(),floatTxt:noop
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['data','map','state','enemies','rewards','progression']){
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  }
  run(`player={hp:40,maxHp:120,mp:15,maxMp:40,xp:0,xpNext:1000,level:1,gold:160};
       classKey='warlord';showMapScreen=()=>{};generateMap();`);
  return {run,elements};
}

test('worlds cycle through four bosses and keep scaling past the first cycle',()=>{
  const {run}=expedition();
  assert.equal(run('new Set([1,2,3,4].map(n=>bossForWorld(n).id)).size'),4);
  assert.equal(run("spawnEnemy('basic',0,'cave_rat');enemy.maxHp"),108);
  const hp=run("spawnEnemy('boss',8);enemy.maxHp");
  const atk=run('enemy.atk');
  run("world=5;generateMap(true);spawnEnemy('boss',8)");
  assert.equal(run('enemy.id'),'dragon');
  assert.ok(run('enemy.maxHp')>hp);
  assert.ok(run('enemy.atk')>atk);
  assert.equal(run('generateMap();world'),1);
});

test('claiming boss spoils opens the next map once and retains mana and inventory',()=>{
  const {run,elements}=expedition();
  run(`currentNodeId=mapData.nodes.at(-1).id;
       relics=[{id:'power'}];
       spawnEnemy('boss',8);enemyDefeated();`);
  const gold=elements['ov-grid'].children[0];
  gold.onclick();
  gold.onclick();
  assert.equal(run('world'),2);
  assert.equal(run('currentNodeId'),null);
  assert.equal(run('completedNodes.size'),0);
  assert.equal(run('player.mp'),15);
  assert.equal(run('relics[0].id'),'power');
  assert.equal(run('player.gold'),280);
  assert.equal(run('mapData.nodes.at(-1).enemyId'),'tide_queen');
});

test('a rare trade is extra and never replaces a free reward',()=>{
  const {run}=expedition();
  assert.equal(run('Math.random=()=>.02;spoils(false).every(item=>!item.cost)'),true);
  assert.equal(run('Math.random=()=>.019;spoils(false).length'),4);
  assert.equal(run('spoils(false).filter(item=>item.cost).length'),1);
  assert.equal(run('player.hp=120;player.mp=40;spoils(false).filter(item=>!item.cost).length'),2);
});

test('earning a talent through the XP reward never offers the reward twice',()=>{
  const {run,elements}=expedition();
  run(`currentNodeId=0;
       player.level=TALENT_LEVELS[0]-1;
       player.xp=999;
       spawnEnemy('basic',0);showRewardScreen();`);
  elements['ov-grid'].children[1].onclick();
  assert.equal(run('overlayMode'),'skill');
  run('pickSkill(SKILL_TREES.warlord[0][0],0)');
  assert.equal(run('overlayMode'),'');
  assert.equal(run('world'),1);
  assert.equal(run('skillsTaken.size'),1);
});

test('buying a power spends gold once and preserves the other shop offers',()=>{
  const {run,elements}=expedition();
  run(`const shop=mapData.nodes.find(n=>n.type==='shop');
       currentNodeId=shop.id;bpUnlocked=new Set(['smash']);showShopScreen();
       const original=shop.stock.slice();`);
  const power=elements['ov-grid'].children.find(card=>card.innerHTML.includes('Extended Swap'));
  power.onclick();
  power.onclick();
  assert.equal(run('player.gold'),15);
  assert.equal(run('bpUnlocked.has("extend")'),true);
  assert.equal(run('shop.stock.length'),run('original.length')-1);
  assert.ok(run('shop.stock.every(item=>original.includes(item))'));
});
