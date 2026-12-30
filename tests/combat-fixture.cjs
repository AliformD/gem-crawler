// The fight rules without a page, for tests.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function combat(setup) {
  const noop = () => {};
  const timers = [];
  const ctx = vm.createContext({...require('./no-homes.cjs'),
    localStorage: {getItem: () => null}, document: {getElementById: () => null},
    stuckTimer: null, clearTimeout, setTimeout: fn => timers.push(fn.name),
    sleep: noop, watchForStuck: noop, addLog:noop,rollLoot:()=>({}),count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String, updateUI: noop, setTurn: noop,
    flashEnemy: noop, flashPlayerHit: noop, playSound: noop, floatTxt: noop, renderAll: noop,
    playerDied() {}, enemyDefeated() {}, GEM_ICONS: {}, ...require('./data-fixture.cjs'),
    announceHero: noop, updateComboBadge: noop, cardEffect: noop, checkLevelUp: noop, setupDeck: noop,
    shuffle: items => [...items], pickOne: items => items[0]
  });
  const run = code => vm.runInContext(code, ctx);
  for (const file of ['seed','daily','matching','upgrades','state','gem-effects','arcanist','enemy-turn','cards']) {
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'), 'utf8'));
  }
  run(`
    enemy={hp:100,maxHp:100,atk:10,turns:1,timer:1,turnsAlive:0,weakenTurns:0};
    player.mp=20;
    async function cast(id){const card=newCard(id);hand.push(card);await playCard(card);}
    function match(color) {
      applyEffects({[color]:3},[{color,cells:[1,2,3]}],{},false);
    }
    ${setup}
  `);
  return {run,timers};
}

module.exports={combat};
