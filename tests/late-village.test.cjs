'use strict';
// Several copies of a building, batches, gem prices, new things to take on a run, what
// comes home, big orders, the furnace, foil cards and the monument.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const village=()=>{
  const run=game();
  run(`Object.assign(camp(),{wood:5000,stone:5000,hides:5000,food:5000,ore:500});store().gold=5000;
    const add=(skills={})=>Object.assign(hire(camp(),{name:'Mora',skills}),{}).id;
    const steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};`);
  return run;
};

test('the Great Hall decides how many of each building there can be',()=>{
  const run=village();
  const allowed=hall=>run(`camp().built.hall=${hall};['sawmill','stoneyard','farm','tannery','infirmary','workshop'].map(kind=>COPIES[kind].filter(level=>level<=${hall}).length).join()`);
  assert.equal(allowed(1),'1,1,1,1,1,1');
  assert.equal(allowed(2),'2,2,1,1,1,1');
  assert.equal(allowed(3),'2,2,2,2,2,1');
  assert.equal(allowed(5),'3,3,2,2,2,2');
  // There is a plot for everything.
  assert.ok(run(`Object.keys(BUILDINGS).flatMap(copyKeys).length<=DISTRICTS.flatMap(({plots})=>plots).length`));
});

test('higher levels take gems of two colors, bigger ones the higher the hall',()=>{
  const run=village();
  assert.equal(run(`JSON.stringify([gemsFor('RG',3),gemsFor('RG',4),gemsFor('RG',6),gemsFor('RG',8)])`),'[{},{"R":10,"G":6},{"R2":4,"G":12},{"R3":1,"G2":4}]');
  assert.ok(run(`Object.values(BUILDINGS).flatMap(({levels})=>levels).filter(({hall})=>hall&&hall<4).every(level=>!Object.keys(level).some(key=>key in GEMS))`));
});

test('an item order makes two at once, ink still one',()=>{
  const run=village();
  run(`camp().built.infirmary=2;camp().plots.infirmary='farm';store().items=[];const id=add({healing:2})`);
  assert.equal(run(`startWork('infirmary','mpot',id)`),true);
  run('steps(6)');
  assert.equal(run(`store().items.join()`),'mana_potion,mana_potion');
  assert.equal(run(`batchOf(ORDERS.ink)`),1);
});

test('the new fight items work once in a fight',()=>{
  const run=game();
  run(`document.getElementById('overlay').style.display='none';enemy.xp=10;enemy.gold=5;player.maxMp=100;player.mp=0;
    bag=['mana_potion','mana_potion','stone_ward','scholar_scroll','lucky_coin']`);
  assert.equal(run(`[applyItem('mana_potion'),player.mp,applyItem('mana_potion'),itemBlocked('mana_potion')].join()`),'true,40,false,Already used in this fight');
  assert.equal(run(`[applyItem('stone_ward'),pShield,applyItem('scholar_scroll'),enemy.xp,applyItem('lucky_coin'),enemy.gold,bag.join()].join()`),'true,30,true,30,true,15,mana_potion');
});

test('the rope opens the whole next row for one stop',()=>{
  const run=game();
  run(`document.getElementById('overlay').style.display='flex';enemy.hp=0;bag=['trail_rope','trail_rope']`);
  if(!run('ropeHelps()'))return;
  const row=run('nextRow().length');
  assert.ok(run('reachableNodes().length')<row);
  assert.equal(run(`[applyItem('trail_rope'),reachableNodes().length,applyItem('trail_rope')].join()`),`true,${row},false`);
  run('travelToNode(reachableNodes().at(-1).id)');
  assert.equal(run('roped'),false);
});

test('bait only works in the newest world, never on a boss, and pays shards',()=>{
  const run=game();
  run(`document.getElementById('overlay').style.display='flex';enemy.hp=0;bag=['monster_bait','monster_bait'];gcMeta.unlockedWorld=3;world=1`);
  const old=run(`worldsBack(gcMeta,world)`);
  if(old)assert.equal(run(`applyItem('monster_bait')`),false);
  run('world=1;gcMeta=loadMeta();');
  run(`spawnEnemy('basic',1,'cave_rat');const plain=enemy.maxHp;enemy.hp=0`);
  assert.equal(run(`[applyItem('monster_bait'),baited,applyItem('monster_bait')].join()`),'true,true,false');
  run(`spawnEnemy('basic',1,'cave_rat')`);
  assert.ok(Math.abs(run('enemy.maxHp/plain')-1.5)<.1);
  assert.equal(run('[!!enemy.baited,baited].join()'),'true,false');
});

test('half of the items and a quarter of the gold come home, the best items first',()=>{
  const run=village();
  run(`store().items=[];store().gold=0;delete camp().built.monument`);
  assert.equal(run(`JSON.stringify(bringHome(['herb','goblet','ink'],103))`),'{"items":["goblet","ink"],"gold":25}');
  assert.equal(run('[store().items.length,store().gold].join()'),'2,25');
  run('camp().built.monument=5');
  assert.equal(run(`bringHome(Array(6).fill('herb')).items.length`),4);
  assert.equal(run('packItems()>PACK_ITEMS'),true);
});

test('a big order comes, waits, and pays only when everything is there',()=>{
  const run=village();
  run(`camp().built.hall=2;camp().built.market=1;steps(20)`);
  assert.equal(run('!orderNow()'),true,'too early');
  run('camp().built.hall=6;for(let i=0;i<4&&!orderNow();i++)steps(1)');
  assert.equal(run(`Object.keys(orderNow().want).length>1&&orderNow().left>=ORDER_DAYS[0]&&orderNow().gold>0`),true);
  run(`camp().order={town:openNeighbors()[0],want:{wood:100,food:50},left:9,pay:{kind:'ink',amount:3},gold:40};
    Object.assign(camp(),{wood:99,food:60});store().gold=0;store().items=[]`);
  assert.equal(run('fillOrder()'),'');
  run('camp().wood=101');
  assert.equal(run('[fillOrder(),camp().wood,camp().food,store().gold,store().items.join(),orderNow()].join("|")'),'3 Arcane Ink and 40 gold|1|10|40|ink,ink,ink|');
  assert.equal(run('fillOrder()'),'');
  // One that nobody fills goes away and another comes later.
  run(`camp().order={town:openNeighbors()[0],want:{wood:9999},left:2,pay:{kind:'ink',amount:3},gold:40}`);
  assert.match(run('steps(2)'),/could not wait any longer/);
  assert.equal(run('[orderNow()===null,camp().orderRest>=ORDER_REST[0]].join()'),'true,true');
  // Every reward can be paid out.
  for(let at=0;at<run('ORDER_PAY.length');at++)
    assert.match(run(`camp().order={town:openNeighbors()[0],want:{},left:9,pay:{...ORDER_PAY[${at}].pay,color:'R'},gold:1};fillOrder()`),/\w+ and 1 gold$/);
});

test('the furnace turns goods into shards at a poor rate',()=>{
  const run=village();
  run(`camp().built.furnace=1;camp().plots.furnace='farm';store().shards=0;const id=add()`);
  const wood=run('camp().wood');
  assert.equal(run(`startWork('furnace','burn_wood',id)`),true);
  run('steps(2)');
  assert.equal(run('[camp().wood<'+wood+',store().shards].join()'),'true,3');
});

test('a foil card needs its challenge, the card itself, and then adds to the combo',async()=>{
  const run=game();
  // Every card that can be made has a challenge that exists.
  assert.ok(run('makeable().every(card=>foilTest(card.id).goal>=5&&foilText(card.id))'));
  run(`foilTest=id=>({text:'Test',goal:2,now:()=>combo>=1});const play=async()=>{hand=[newCard('fireball')];player.mp=99;resolving=transitioning=false;await playCard(hand[0]);};profile.made.tests={};profile.made.foils=[]`);
  run('combo=0');await run('play()');
  assert.equal(run(`foilCount('fireball')`),0);
  run('combo=1');await run('play()');run('combo=1');await run('play()');run('combo=1');await run('play()');
  assert.equal(run(`[foilCount('fireball'),foilReady('fireball')].join()`),'2,true');
  run(`Object.assign(camp(),{wood:5000,stone:5000,hides:5000,food:5000,gems:Object.fromEntries(Object.keys(GEMS).map(key=>[key,50]))});store().gold=5000;addStock('leaf',50);
    camp().built.workshop=3;camp().plots.workshop='farm';const id=hire(camp(),{name:'Mora',skills:{scribing:3}}).id`);
  assert.equal(run(`delete madeCards().cards.fireball;startCardWork(foilWork('fireball'),id)`),false,'the card comes first');
  assert.equal(run(`madeCards().cards.fireball=1;startCardWork(foilWork('fireball'),id)`),true);
  run('for(let i=0;i<6;i++)campStep()');
  assert.equal(run(`isFoil('fireball')`),true);
  run('combo=1');await run('play()');
  assert.equal(run('combo'),1.5);
  run('daily="x"');
  assert.equal(run(`isFoil('fireball')`),false,'everybody is equal in the daily run');
});
