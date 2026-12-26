// Plays real matches with an elixir active, using all the real rules together.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const GAIN={ruby:['R','damage'],sapphire:['B','mana'],emerald:['G','health'],topaz:['Y','gold'],amethyst:['P','xp']};

for(const [stone,[color,gain]] of Object.entries(GAIN)){
  test(`a ${stone} elixir doubles one match and is then gone`,async()=>{
    const run=game();
    const gained=async()=>{
      const before=run(`totals().${gain}`);
      await run(`clear('${color}')`);
      return run(`totals().${gain}`)-before;
    };
    const plain=await gained();
    assert.ok(plain>0);
    run(`bag=['${stone}_elixir']`);
    assert.equal(run(`applyItem('${stone}_elixir')`),true);
    assert.equal(run('bag.length+movesLeft'),2,'used up, for no move');
    assert.equal(await gained(),plain*2);
    assert.equal(await gained(),plain);
  });
}

test('the boost covers everything that falls after the match',async()=>{
  const chain=async boosted=>{
    const run=game();
    if(boosted)run("boostGems('R')");
    run("lay('RRR','GGG','..B','BBG')");
    await run('doSwap(ROWS-2,2,ROWS-1,2)');
    return run('[totals().damage,gemBoosts.size]');
  };
  const [plain]=await chain(false),[double,left]=await chain(true);
  assert.ok(plain>0);
  assert.equal(double,plain*2);
  assert.equal(left,0);
});

test('a different color uses the boost up, an undone swap does not',async()=>{
  const run=game();
  run("boostGems('R');lay('.G.','RRB')");
  await run('doSwap(ROWS-2,1,ROWS-1,1)');
  assert.equal(run('gemBoosts.size'),1);
  await run("clear('B')");
  assert.equal(run('gemBoosts.size'),0);
});

test('a power that clears nothing keeps the boost, one that clears uses it',async()=>{
  const run=game();
  run("boostGems('R');lay('R.','RR')");
  await run('settleAfterPower()');
  assert.equal(run('gemBoosts.size'),1);
  run("lay('RRR')");
  await run('settleAfterPower()');
  assert.equal(run('gemBoosts.size'),0);
});

test('a diamond elixir lets 3 white gems clear the row, once',async()=>{
  const run=game();
  const row="lay('..N...','NNRGBY');doSwap(ROWS-2,2,ROWS-1,2)";
  await run(row);
  assert.equal(run("board.at(-1).includes('G')"),true);
  run("boostGems('N')");
  await run(row);
  assert.equal(run("board.at(-1).includes('G')"),false);
  assert.equal(run('gemBoosts.size'),0);
});

test('two colors can be active together, the same one only once',()=>{
  const run=game();
  run("bag=['ruby_elixir','ruby_elixir','topaz_elixir']");
  assert.equal(run("applyItem('ruby_elixir')&&applyItem('topaz_elixir')"),true);
  assert.equal(run("applyItem('ruby_elixir')"),false);
  assert.equal(run("itemBlocked('ruby_elixir')"),'Already active');
  assert.equal(run('bag.join()'),'ruby_elixir');
  run('startFightCards()');
  assert.equal(run('gemBoosts.size'),0,'a new fight starts without a boost');
});

test('hero damage from their own color doubles too',async()=>{
  for(const [hero,color] of [['sentinel','G'],['arcanist','P'],['merchant','Y'],['templar','B']]){
    const damage=async boosted=>{
      const run=game(hero);
      if(boosted)run(`boostGems('${color}')`);
      await run(`clear('${color}')`);
      return run('totals().damage');
    };
    const plain=await damage(false);
    assert.ok(plain>0,hero);
    // Rounding happens after doubling, so allow one point.
    assert.ok(Math.abs(await damage(true)-plain*2)<=1,hero);
  }
});
