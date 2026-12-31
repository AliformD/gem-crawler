const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function game() {
  const noop = () => {};
  const cards = [];
  const context = vm.createContext({...require('./no-homes.cjs'),
    stuckTimer: null, clearTimeout, localStorage: {getItem: () => null},
    document: {
      getElementById: () => ({
        style: {}, dataset: {}, classList: {add: noop, remove: noop},
        set innerHTML(value) { cards.length = 0; },
        append: noop, appendChild: noop
      }),
      createElement: () => ({style: {}})
    },
    shuffle: items => items.sort((a,b) => Number(b.id === 'etome') - Number(a.id === 'etome')),
    addLog:noop,campBoost:{},campRow:-1,campNews:[],applyBoosts:noop,campArrive:noop,campNewRun:noop,plateShield:()=>0,camp:()=>({workers:[]}),buildingLevel:()=>0,workerRoom:()=>0,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,logLines:[], art: () => '', itemArt: () => '', kitTile: () => '', updateUI: noop, spawnEnemy: noop, buildBoard: noop, renderAll: noop,
    startFightCards: noop, bag: [], showBagSale: noop, RARE_CARDS: {}, renderBag: noop, renderHand: noop, setupDeck: noop, fillDeck: noop, unlockHero: noop, saveRun: noop, buildBPList: noop,
    newGrid: () => { cards.length = 0; return {appendChild: card => cards.push(card)}; }, announceHero: noop,
    offerCard: item => ({item}), randomCards: () => [], unlearned: () => [], deck: [], setTurn: noop, playSound: noop, checkLevelUp: noop, foeShow: noop
  });
  const run = code => vm.runInContext(code, context);
  for (const file of ['seed','daily','data','upgrades','state','map','rewards','run','gem-effects']) {
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'), 'utf8'));
  }
  run(`
    showMapScreen = () => {};
    spawnEnemy = () => { enemy = {name: 'Rat', maxHp: 1}; };
    restartHint = () => {};
    var openScreen = ({mode}) => { overlayMode = mode; return newGrid(); };
    generateMap = () => { mapData = {nodes: ['shop','fight','boss'].map((type,id) => ({id,type,layer:id}))}; };
    function buy(id) {
      const item = CONSUMABLE_POOL.find(c => c.id === id);
      player.gold-=item.cost;
      useConsumable(item);
    }
    startGame('warlord');
    player.gold = 200;
  `);
  return {run,cards};
}

test('reward and shop bonuses survive travel and expire after one fight', () => {
  const {run,cards} = game();
  run("buy('egreed'); buy('ward'); const tome=CONSUMABLE_POOL.find(item=>item.id==='etome');\
    mapData.nodes[0].stock=[{...tome,grant:()=>useConsumable(tome)}]; travelToNode(0)");
  cards.find(card => card.item.name==='Tome of Knowledge').onclick();
  run('travelToNode(1)');
  assert.equal(run('pShield'), 20);
  for (const [round,gain] of [6,6,4].entries()) {
    run('player.gold = player.xp = 0; applyYellowGems({Y:4},1); applyPurpleGems({P:4},1)');
    assert.equal(run('player.gold'), gain);
    assert.equal(run('player.xp'), 2 * gain);
    if (round === 1) run('travelToNode(2)');
  }
  assert.equal(run('pShield'), 0);
});

test('new runs discard active and pending bonuses', () => {
  const {run} = game();
  run("buy('egreed'); travelToNode(1); buy('etome'); buy('ward'); startGame('warlord')");
  assert.equal(run('Object.keys(consumableBonuses).length'), 0);
  run('travelToNode(1)');
  assert.equal(run('Object.keys(consumableBonuses).length'), 0);
  assert.equal(run('pShield'), 0);
});

test('Mana Draught fills the next combat and unspent mana crosses shops and fights', () => {
  const {run} = game();
  run("buy('mpot'); mapData.nodes[0].stock=[]; travelToNode(0)");
  assert.equal(run('player.mp'), 10);
  run('travelToNode(1)');
  assert.equal(run('player.mp'), run('player.maxMp'));
  run('player.mp=9; travelToNode(0); travelToNode(2)');
  assert.equal(run('player.mp'), 9);
});
