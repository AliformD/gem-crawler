const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function swapIntoBombPair(hp) {
  let now = 0;
  const pending = [];
  function advance(ms) {
    const end = now + ms;
    while (pending.length && pending[0].at <= end) {
      const {at, callback} = pending.shift();
      now = at;
      callback();
    }
    now = end;
  }

  const noop = () => {};
  const nextBoard = ['KKYP', 'RPBY', 'GBPR'].map(row => [...row]);
  const ctx = vm.createContext({...require('./no-homes.cjs'),
    ROWS: 3, COLS: 4, board: ['BGKY', 'RRBK', 'BGRP'].map(row => [...row]),
    enemy: {hp}, player: {}, classKey: 'merchant', classData: {color:'Y'}, metaAtk: 0,
    LONG_COMBO:9,comboGrew(){},noteCleared(){},canMoveBomb:()=>false,lastClear:{},useBombMove(){},comboSaved:()=>false,ownGems:()=>0,drawForColor(){},lasting:{}, movesLeft: 3, combo: 0, score: 0, bpCharges: {}, skillsTaken: new Set(), relics: [],
    resolving: false, transitioning: false, spellChainBonus: false, stuckTimer: null,
    console: {error: (label, error) => { throw error; }},
    document: {getElementById: id => id === 'board' ? {children: []} : null},
    watchForStuck: noop, sleep: advance, clearTimeout: noop,
    setTimeout(callback, ms) {
      pending.push({at: now + ms, callback});
      pending.sort((a,b) => a.at - b.at);
    },
    addLog:noop,rollLoot:()=>({item:null,card:null}),count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String, updateUI: noop, renderAll: noop, renderBoard: noop, setTurn: noop,
    floatTxt: noop, updateComboBadge: noop, checkEggsAtBottom: noop, checkEggClusters: noop,
    randGem: () => 'S', bombs: 0, victories: 0,
    playSound(name) { if (name === 'bomb') ctx.bombs++; },
    enemyDefeated() {
      // Immediately enter the next fight when the victory callback fires.
      ctx.victories++;
      ctx.board = structuredClone(nextBoard);
      ctx.enemy = {hp: 100};
      ctx.transitioning = false;
      ctx.movesLeft = 3;
    }
  });
  for (const file of ['seed','cascade-show','matching', 'board-input', 'match-resolution', 'gem-effects', 'bombs']) {
    const source = fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8');
    vm.runInContext(source, ctx);
  }
  // Match RRR on row 1. Gravity places a bomb beside the bomb at its right.
  await ctx.doSwap(1, 2, 2, 2);
  advance(1000);
  return {ctx, nextBoard};
}

test('a nonlethal match still detonates the bomb pair after gravity', async () => {
  const {ctx} = await swapIntoBombPair(100);
  assert.equal(ctx.victories, 0);
  assert.equal(ctx.enemy.hp, 82);
  assert.equal(ctx.bombs, 1);
});

test('a lethal match cannot carry a bomb chain into the next fight', async () => {
  const {ctx, nextBoard} = await swapIntoBombPair(10);
  assert.equal(ctx.victories, 1);
  assert.deepEqual(ctx.board, nextBoard);
  assert.equal(ctx.movesLeft, 3);
});
