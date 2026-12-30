const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function expedition(){
  const noop=()=>{};
  const elements={};
  function element(){
    return {style:{},dataset:{},children:[],setAttribute:noop,remove:noop,classList:{add:noop,remove:noop},appendChild(child){this.children.push(child);},append(...parts){this.children.push(...parts);},
      set innerHTML(html){this.html=html;this.children=[];},get innerHTML(){return this.html??'';}};
  }
  const context=vm.createContext({...require('./no-homes.cjs'),ART:{},paintedIcon:()=>'',
    document:{body:element(),querySelector:()=>null,getElementById:id=>elements[id]??=element(),createElement:element},
    localStorage:{getItem:()=>null,setItem:noop},
    addLog:noop,allAchievements:()=>[],campBoost:{},campRow:-1,campNews:[],applyBoosts:noop,campArrive:noop,campNewRun:noop,plateShield:()=>0,camp:()=>({workers:[]}),buildingLevel:()=>0,workerRoom:()=>0,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,logLines:[],art:()=>'',itemArt:()=>'',kitTile:()=>'',heroKit:()=>'',playSound:noop,updateUI:noop,buildBPList:noop,cardEffect:noop,setTimeout:noop,
    shuffle:items=>items.slice(),structuredClone,floatTxt:noop,clearGemBoosts:noop,setTimeout:noop
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','matching','map','upgrades','state','cards','aim','boss-cards','card-symbols','screens','hand','bag','worlds','worlds/world-1','worlds/world-2','worlds/world-3','worlds/world-4','worlds/world-5','worlds/world-6','worlds/world-7','worlds/world-8','saves','enemies','rewards','stops','progression']){
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  }
  run(`player={hp:40,maxHp:120,mp:15,maxMp:40,xp:0,xpNext:1000,level:1,gold:160};
       classKey='warlord';classData=CLASSES.warlord;setupDeck();showMapScreen=()=>{};generateMap();`);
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

test('campfires show up in the middle of the map, but never too many on one road',()=>{
  const {run}=expedition();
  let middle=0,early=0;
  for(let count=0;count<300;count++){
    run('generateMap()');
    const nodes=nodesOf(run);
    const fires=(node,pick)=>(node.type==='rest'&&node.layer<13?1:0)+
      (node.edges.length?pick(...node.edges.map(id=>fires(nodes[id],pick))):0);
    for(const start of nodes.filter(n=>n.layer===0)){
      const most=fires(start,Math.max);
      assert.ok(most>=1,'every start can reach a campfire before the last row');
      assert.ok(most<=2,'no road has more than two before the last row');
    }
    const before=nodes.filter(n=>n.type==='rest'&&n.layer<13);
    early+=before.length;
    middle+=before.filter(n=>n.layer>=5&&n.layer<=9).length;
  }
  assert.ok(middle/early>.7,'most of them are in the middle rows');
});

test('roads differ in the foes they hold, and a choice never shows the same foe twice',()=>{
  const {run}=expedition();
  let fights=0,repeats=0,forks=0,twins=0;
  for(let count=0;count<240;count++){
    run(`world=${count%8+1};generateMap()`);
    const nodes=nodesOf(run);
    assert.equal(new Set(nodes.filter(n=>n.type==='basic').map(n=>n.enemyId)).size,8);
    for(const ids of [nodes.filter(n=>!n.layer).map(n=>n.id),...nodes.map(n=>n.edges)]){
      const foes=ids.map(id=>nodes[id].enemyId).filter(Boolean);
      if(foes.length<2)continue;
      forks++;
      if(new Set(foes).size<foes.length)twins++;
    }
    for(let node=nodes[0],met=new Set();node.type!=='boss';node=nodes[node.edges[count%node.edges.length]]){
      if(!node.enemyId)continue;
      fights++;
      if(met.has(node.enemyId))repeats++;
      met.add(node.enemyId);
    }
  }
  assert.ok(twins/forks<.01,`${twins} of ${forks}`);
  assert.ok(repeats/fights<.2,`${repeats} of ${fights}`);
});

test('later worlds and later rows are tougher, and four bosses take turns',()=>{
  const {run}=expedition();
  assert.equal(run('new Set([1,2,3,4].map(n=>bossForWorld(n).id)).size'),4);
  let hp=0,atk=0;
  for(const world of [1,2,3,4,5]){
    run(`world=${world}`);
    const boss=run(`encounterStats(WORLDS[1].boss,'boss',BOSS_ROW)`);
    assert.ok(boss.hp>hp&&boss.atk>atk);
    ({hp,atk}=boss);
    assert.ok(run(`encounterStats(WORLDS[1].boss,'boss',0).hp`)<hp);
  }
});

test('campsites and mystery squares pay once, never kill, and lead to talents',()=>{
  const {run,elements}=expedition();
  const visit=type=>run(`(()=>{const n=mapData.nodes[0];n.type='${type}';n.rewardClaimed=false;currentNodeId=0;showStopScreen();})()`);
  visit('rest');
  const rest=elements['ov-grid'].children[0];
  rest.onclick();
  rest.onclick();
  assert.equal(elements['ov-grid'].children.length,0);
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
    const result=run(`MYSTERIES[${index}].choices()[${choice}].act()`);
    assert.ok((result.text||result).length>5&&run('player.hp')>0);
  }
});

test('a normal win offers three small rewards, and a strong enemy offers cards',()=>{
  const {run}=expedition();
  assert.ok(run('Math.random=()=>.5;spoils().length===3&&spoils().every(item=>!item.cost&&!item.card)'));
  assert.equal(run('Math.random=()=>.25;spoils().filter(item=>item.card).length'),1);
  assert.equal(run('Math.random=()=>.019;spoils().length'),4);
  assert.equal(run('spoils().filter(item=>item.cost).length'),1);
  assert.equal(run('Math.random=()=>.5;player.hp=120;player.mp=40;spoils().length'),2);
  const before=run('deck.length');
  assert.equal(run(`{let n=0;Math.random=()=>(n=(n*7+3)%101)/101;}
    var cards=spoils(true);new Set(cards.map(item=>item.card.id)).size`),3);
  run('cards[0].grant()');
  assert.equal(run('deck.length'),before+1);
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

test('a shop teaches one hidden power, sells each offer once and keeps the rest',()=>{
  const {run,elements}=expedition();
  run(`const shop=mapData.nodes[0];shop.type='shop';profile.unlocked.push('merchant');
       currentNodeId=shop.id;bpUnlocked=new Set(['rage','smash','recolor','inject','delete','detonate','gravity']);shop.stock=Array.from({length:40},shopStock).find(stock=>stock.some(item=>item.tone==='power'));
       for(const item of shop.stock)if(item.tone==='power')item.cost=95;
       showShopScreen();const original=shop.stock.slice();`);
  assert.equal(run("original.filter(item=>item.tone==='power').length"),1);
  const power=elements['ov-grid'].children.find(card=>card.innerHTML.includes('Extended Swap'));
  power.onclick();
  power.onclick();
  assert.equal(run('player.gold'),160-95);
  assert.equal(run('bpUnlocked.has("extend")'),true);
  assert.equal(run('shop.stock.length'),run('original.length')-1);
  assert.ok(run('shop.stock.every(item=>original.includes(item))'));
  assert.equal(run('unlearned().length'),0);
});

test('hiring the Merchant in a shop unlocks that hero for good',()=>{
  const {run,elements}=expedition();
  run(`mapData.nodes[0].type='shop';currentNodeId=0;mapData.nodes[0].stock=[SHOP_OFFERS.card(),SHOP_OFFERS.hire()];showShopScreen();`);
  elements['ov-grid'].children.find(card=>card.innerHTML.includes('Hire the Merchant')).onclick();
  assert.equal(run('player.gold'),10);
  assert.equal(run("isHeroUnlocked('merchant')"),true);
  assert.ok(run("mapData.nodes[0].stock.every(item=>item.name!=='Hire the Merchant')"));
});

test('a run saved on the map comes back the same after a reload',()=>{
  const {run}=expedition();
  run(`currentNodeId=0;mapData.nodes[0].completed=true;player.gold=77;world=1;
       deck.push({id:'lightning',up:true});classCards[1].rank=3;skillsTaken=new Set(['w_dmg1']);
       learnPower('smash');equipRelic(expeditionRelics[0]);mapData.nodes[1].type='shop';
       mapData.nodes[1].stock=[{grant(){}}];saveRun();earnShards(5);`);
  assert.equal(run('gcMeta.shards'),5);
  assert.ok(run('mapData.nodes[1].stock.length')===1,'saving leaves the open map alone');
  run(`profile=JSON.parse(JSON.stringify(profile));resetRun=cls=>{classKey=cls;classData=CLASSES[cls];
       gcMeta=loadMeta(cls);relics=[];};world=3;player={};deck=[];skillsTaken=new Set();resumeRun();`);
  assert.equal(run('[world,player.gold,deck.length,deck[0].id,deck[0].rank,classCards[1].rank].join()'),'1,77,1,lightning,2,3');
  assert.ok(run("skillsTaken.has('w_dmg1')&&bpUnlocked.has('smash')&&relics[0].id==='bastion'"));
  assert.ok(run('mapData.nodes.every(node=>!node.enemyId||node.foe.id===node.enemyId)'));
  assert.equal(run('mapData.nodes[1].stock'),undefined);
  assert.equal(run('gcMeta.shards'),0,'shards of the unfinished fight are earned again, not twice');
});

test('a move, card or power that clears 4 gems of the hero color draws one card',()=>{
  const {run}=expedition();
  run(`enemy={isBoss:false};startCareerTurn=()=>{};renderHand=()=>{};startFightCards();deck=randomCards(8);drawPile=deck.slice()`);
  assert.equal(run('hand.length'),2);
  run('drawForColor(3)');
  assert.equal(run('hand.length'),2);
  run('drawForColor(3);drawForColor(5)');     // what falls afterwards counts along, once
  assert.equal(run('hand.length'),3);
  run('newColorDraw();drawForColor(4)');
  assert.equal(run('hand.length'),4);
  const own=(hero,tally,groups='[]')=>run(`classData=CLASSES.${hero};ownGems(${tally},${groups})`);
  assert.equal(own('warlord','{R:4,G:9}'),4);
  assert.equal(own('arcanist','{R:4}'),0);
  run("board=[['W','R','R','R'],['G','G','G','R']]");
  assert.equal(own('wildcard','{R:4}','[{cells:[[0,0],[0,1],[0,2],[0,3]]}]'),4);
  assert.equal(own('wildcard','{R:3}','[{cells:[[0,0],[0,1],[0,2]]}]'),0);
  assert.equal(own('wildcard','{R:4}','[{cells:[[0,1],[0,2],[0,3],[1,3]]}]'),0);
});

test('worlds 1 to 5 have 30% less health on every row, the last three keep theirs',()=>{
  const {run}=expedition();
  for(const number of [1,5,6,8]){
    const share=run(`world=${number};(()=>{const foe=WORLDS[${number}].basic[0],{hp}=encounterStats(foe,'basic',12);
      return hp/(foe.maxHp*(1+12/BOSS_ROW*.96)*1.35*1.32**(world-1)*WORLDS[world].strength*(1+12/BOSS_ROW*CLIMB)*TOUGHER.hp);})()`);
    assert.ok(Math.abs(share-(number<6?.7:1))<.01,number+': '+share);
  }
});
