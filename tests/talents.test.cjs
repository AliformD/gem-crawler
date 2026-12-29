const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const learn=(run,...ids)=>run(`skillsTaken=new Set(${JSON.stringify(ids)})`);

test('every Warlord level and level 9 of every hero offer damage, healing and utility',()=>{
  const run=game();
  assert.equal(run(`SKILL_TREES.warlord.every(tier=>tier.map(({kind})=>kind).join()==='damage,heal,utility')`),true);
  assert.equal(run(`Object.values(SKILL_TREES).every(tree=>tree[TALENT_LEVELS.indexOf(POWER_LEVEL)].map(({kind})=>kind).join()==='damage,heal,utility')`),true);
});

test('every talent has a drawing',()=>{
  const run=game();
  assert.equal(run('Object.values(SKILL_TREES).flat(2).filter(({id})=>!ART[id]).map(({id})=>id).join()'),'');
});

for(const hero of ['warlord','sentinel','arcanist','merchant','wildcard','templar'])
  test(`the ${hero} learns the second board power at level 9 and still picks a talent`,()=>{
    const run=game(hero);
    run('player.level=7;pendingSkillTiers=[];player.xpNext=10;player.xp=10;checkLevelUp()');
    assert.equal(run('bpUnlocked.has(HERO_GEMS[classKey].power)'),false);
    run('player.xp=player.xpNext;checkLevelUp()');
    assert.equal(run('player.level'),9);
    assert.equal(run('bpUnlocked.has(HERO_GEMS[classKey].power)'),true);
    assert.equal(run('pendingSkillTiers.join()'),'3');
  });

test('a run saved past level 9 without the power gets it when it goes on',()=>{
  const run=game();
  run("player.level=12;bpUnlocked=new Set(['rage']);saveRun();resumeRun()");
  assert.equal(run("[...bpUnlocked].join()"),'rage,blood');
});

test('red gems pay gold, XP and health with the right talents',async()=>{
  const run=game();
  run('frenzyCount=0');
  learn(run,'w_lessons','w_plunder','w_bloodlust');
  await run("clear('R')");
  const {gold,xp,health}=run('totals()');
  assert.deepEqual([gold,xp,health],[3,3,4]);
});

test('talents about Frenzy only pay when it goes off',async()=>{
  const run=game();
  run('frenzyCount=0');
  learn(run,'w_blood','w_spoils');
  await run("clear('R')");
  assert.deepEqual({...run('totals()')},{damage:18,mana:0,health:0,gold:0,xp:0});
  run('frenzyReady=true');
  await run("clear('R')");
  assert.deepEqual({...run('totals()')},{damage:18+54,mana:6,health:12,gold:6,xp:6});
});

test('Cleave raises Frenzy to four times, and its tile says so',async()=>{
  const run=game();
  learn(run,'w_splash');
  run('frenzyReady=true');
  assert.equal(run('heroStates()[0].badge'),'×4');
  await run("clear('R')");
  assert.equal(run('totals().damage'),72);
});

test('talents for groups of 5 leave smaller ones alone',()=>{
  const run=game();
  run('player.mp=0');
  learn(run,'w_harvest','w_triumph');
  run('applyRedGems({R:4},1)');
  assert.equal(run('totals().health+totals().gold'),0);
  run('applyRedGems({R:5},1)');
  assert.deepEqual([run('totals().health'),run('totals().gold'),run('player.mp')],[20,8,8]);
});

test('the Frenzy fire grows with every red match',()=>{
  const run=game();
  const heat=count=>run(`frenzyReady=false;frenzyCount=${count};heroStates()[0].heat`);
  assert.deepEqual([0,1,2,3,4].map(heat),[0,1,2,3,0]);
  learn(run,'w_frenzy2');
  assert.deepEqual([0,1,2,3].map(heat),[0,2,3,0]);
});

test('Tithe and Absolution need a blue group of 4',()=>{
  const run=game('templar');
  learn(run,'t_absolve','t_tithe');
  run('applyBlueGems({B:3})');
  assert.equal(run('totals().health+totals().gold+totals().xp'),0);
  run('applyBlueGems({B:4})');
  assert.deepEqual([run('totals().health'),run('totals().gold'),run('totals().xp')],[8,3,3]);
});

test('Double Purge hurts the enemy for every gem it removes',()=>{
  const run=game('merchant');
  learn(run,'m_purge2');
  run("lay('BBYYGG');bpUnlocked.add('delete');deletePurgeAvail=1;settleAfterPower=()=>{};activateBP('delete');purgeBoard()");
  assert.equal(run('totals().damage'),4*run('TALENT.purge'));
});
