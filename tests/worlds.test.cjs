const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function expedition(){
  const noop=()=>{};
  const elements={};
  function element(){
    return {style:{},dataset:{},children:[],appendChild(child){this.children.push(child);},
      set innerHTML(html){this.html=html;this.children=[];},get innerHTML(){return this.html??'';}};
  }
  const context=vm.createContext({
    document:{getElementById:id=>elements[id]??=element(),createElement:element},
    localStorage:{getItem:()=>null,setItem:noop},
    addLog:noop,playSound:noop,updateUI:noop,buildBPList:noop,buildSpellList:noop,
    shuffle:items=>items.slice(),floatTxt:noop
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['data','map','state','enemies','rewards','stops','progression']){
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  }
  run(`player={hp:40,maxHp:120,mp:15,maxMp:40,xp:0,xpNext:1000,level:1,gold:160};
       classKey='warlord';showMapScreen=()=>{};generateMap();`);
  return {run,elements};
}

const nodesOf=run=>JSON.parse(run('JSON.stringify(mapData.nodes)'));

test('the map has fifteen rows that all lead to one boss',()=>{
  const {run}=expedition();
  for(let count=0;count<200;count++){
    run('generateMap()');
    const nodes=nodesOf(run);
    const row=number=>nodes.filter(n=>n.layer===number);
    assert.equal(new Set(nodes.map(n=>n.layer)).size,15);
    assert.ok(row(0).length>=2&&row(0).every(n=>n.type==='basic'));
    assert.ok(row(13).every(n=>n.type==='rest'));
    assert.deepEqual(row(14).map(n=>n.type),['boss']);
    const reached=new Set(row(0).map(n=>n.id));
    nodes.forEach((node,index)=>{
      assert.equal(node.id,index);
      assert.ok(reached.has(node.id),'every square can be reached');
      assert.equal(node.edges.length>0,node.type!=='boss');
      for(const id of node.edges){
        const next=nodes[id];
        reached.add(id);
        assert.equal(next.layer,node.layer+1);
        if(next.type==='boss')continue;
        assert.ok(Math.abs(next.slot-node.slot)<=1);
        if(['elite','shop','rest'].includes(next.type))assert.notEqual(node.type,next.type);
        const crossing=row(node.layer).find(n=>n.slot===next.slot&&n!==node);
        assert.ok(!crossing?.edges.some(e=>nodes[e].slot===node.slot),'paths never cross');
      }
      if(node.layer<4)assert.ok(!['elite','rest'].includes(node.type));
    });
  }
});

test('every way up the map offers at least three forks in the road',()=>{
  const {run}=expedition();
  for(let count=0;count<300;count++){
    run('generateMap()');
    const nodes=nodesOf(run);
    const forks=node=>node.type==='boss'?0:
      (node.edges.length>1?1:0)+Math.min(...node.edges.map(id=>forks(nodes[id])));
    for(const start of nodes.filter(n=>n.layer===0))assert.ok(forks(start)>=3);
  }
});

test('later worlds and later rows are tougher, and four bosses take turns',()=>{
  const {run}=expedition();
  assert.equal(run('new Set([1,2,3,4].map(n=>bossForWorld(n).id)).size'),4);
  let hp=0,atk=0;
  for(const world of [1,2,3,4,5]){
    run(`world=${world}`);
    const boss=run(`encounterStats(regions[0].boss,'boss',BOSS_ROW)`);
    assert.ok(boss.hp>hp&&boss.atk>atk);
    ({hp,atk}=boss);
    assert.ok(run(`encounterStats(regions[0].boss,'boss',0).hp`)<hp);
  }
  assert.equal(run('regionForWorld(5).name'),run('regionForWorld(1).name'));
});

test('campsites and mystery squares pay once, never kill, and lead to talents',()=>{
  const {run,elements}=expedition();
  const visit=type=>run(`(()=>{const n=mapData.nodes[0];n.type='${type}';n.rewardClaimed=false;currentNodeId=0;showStopScreen();})()`);
  visit('rest');
  const rest=elements['ov-grid'].children[0];
  rest.onclick();
  rest.onclick();
  assert.equal(run('player.hp'),40+36);
  assert.equal(elements['ov-btn'].style.display,'inline-block');
  run(`player.level=TALENT_LEVELS[0]-1;player.xp=990`);
  visit('rest');
  elements['ov-grid'].children[1].onclick();
  assert.equal(run('pendingSkillTiers.length'),1);
  run('overlayAction()');
  assert.equal(run('overlayMode'),'skill');
  run('player.hp=5');
  assert.equal(run('stopHurt(12);player.hp'),1);
  for(let index=0;index<run('MYSTERIES.length');index++)for(const choice of [0,1])for(const roll of [0,.99]){
    run(`player.hp=30;player.gold=100;relics=[];Math.random=()=>${roll}`);
    const text=run(`MYSTERIES[${index}].choices()[${choice}].act()`);
    assert.ok(text.length>5&&run('player.hp')>0);
  }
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
  run(`const shop=mapData.nodes[0];shop.type='shop';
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
