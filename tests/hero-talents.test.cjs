// The talents of the Sentinel, the Arcanist and the others, as Angel asked for them on Dec 30, 2026.
const test=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const learn=(run,...ids)=>run(`skillsTaken=new Set(${JSON.stringify(ids)})`);
const damage=run=>run('totals().damage');

test('every level of every hero offers damage, healing and utility, in that order',()=>{
  const run=game();
  assert.equal(run("Object.values(SKILL_TREES).every(tree=>tree.length===9&&tree.every(tier=>tier.map(({kind})=>kind).join()==='damage,heal,utility'))"),true);
  assert.equal(run("Object.values(SKILL_TREES).every(tree=>new Set(tree.flat().map(({name})=>name)).size===27)"),true);
});

// ── Arcanist ──
test('purple gems give the Arcanist XP, a little mana and damage, and a blue gem gives 4 mana',()=>{
  const run=game('arcanist');
  run('applyPurpleGems({P:3},1)');
  assert.deepEqual({...run('totals()')},{damage:15,mana:3,health:0,gold:0,xp:6});
  run('applyBlueGems({B:3})');
  assert.equal(run('player.mp'),15);
  const other=game('templar');
  other('applyPurpleGems({P:3},1)');
  assert.deepEqual({...other('totals()')},{damage:0,mana:0,health:0,gold:0,xp:6});
});
test('No Mana also stops the mana of purple gems',()=>{
  const run=game('arcanist');
  run('manaDrainTurns=1;applyPurpleGems({P:3},1)');
  assert.equal(run('player.mp'),0);
});
test('Mana Burn, Life Siphon and Arcane Flux each make purple gems better in one way',()=>{
  for(const [id,want] of [['a_manaburn',[24,3,0]],['a_siphon',[15,3,5]],['a_flux',[15,6,0]]]){
    const run=game('arcanist');
    learn(run,id);
    run('applyPurpleGems({P:3},1)');
    assert.deepEqual([...run('[totals().damage,totals().mana,totals().health]')],want,id);
  }
});
test('red and blue in one turn mix once, in any order, and again next turn',()=>{
  const run=game('arcanist');
  const wave=color=>run(`applyEffects({${color}:3},[{color:'${color}',cells:[1,2,3]}],{},false)`);
  learn(run,'a_balm');
  wave('B');wave('B');
  assert.equal(run('totals().health'),0);
  assert.equal(run("heroStates().find(({id})=>id==='mix').left"),'clear red');
  wave('R');
  assert.equal(run('totals().health'),15);
  wave('R');wave('B');
  assert.equal(run('totals().health'),15);
  run('startPlayerTurn()');
  wave('R');
  assert.equal(run('totals().health'),15);
  wave('B');
  assert.equal(run('totals().health'),30);
});
test('Violet Spark hurts, and Violet Dye paints 4 gems purple',()=>{
  const mix="applyEffects({R:3,B:3},[{color:'R',cells:[1,2,3]},{color:'B',cells:[4,5,6]}],{},false)";
  const run=game('arcanist');
  learn(run,'a_spark');
  run(mix);
  assert.equal(damage(run),18+25);
  learn(run,'a_dye');
  run(`lay('RGRGRG');startPlayerTurn();${mix}`);
  assert.equal(run("board.flat().filter(gem=>gem==='P').length"),4);
});
test('mana that does not fit hurts, heals or shields, from purple gems too',()=>{
  for(const [id,want] of [['t_discharge',[6,0,0]],['spill',[0,3,0]],['reservoir',[0,0,1]]]){
    const run=game('arcanist');
    learn(run,id);
    run('player.mp=player.maxMp;pShield=0;applyPurpleGems({P:3},1)');
    assert.deepEqual([...run('[totals().damage-15,totals().health,pShield]')],want,id);
  }
});
test('purple groups of 4 set off Arcane Burst, Soul Drink and Violet Rain',()=>{
  const run=game('arcanist');
  learn(run,'a_burst','a_drink');
  run('player.mp=40;applyPurpleGems({P:3},1)');
  assert.equal(damage(run),15);
  run('player.mp=36;applyPurpleGems({P:4},1)');
  assert.equal(damage(run),15+20+10);
  assert.equal(run('totals().health'),12);
  learn(run,'a_violet');
  run("lay('RGRGRG');applyPurpleGems({P:4},1)");
  assert.equal(run("board.flat().filter(gem=>gem==='B').length"),3);
});
test('Meteor and Stillness come with every turn at full mana, Moonlight with Triple Cast',()=>{
  const run=game('arcanist');
  learn(run,'a_bolt','a_haven','a_still');
  run('player.maxMp=player.mp=80;player.maxHp=100;startPlayerTurn()');
  assert.equal(damage(run),240);
  assert.equal(run('totals().health'),12);
  run('startPlayerTurn()');
  assert.equal(damage(run),480);
  assert.equal(run('totals().health'),12+12+20);
  run('player.mp=79;startPlayerTurn()');
  assert.equal(damage(run),480);
  run('enemy.hp=50;player.mp=80;startPlayerTurn();checkEnemyDead()');
  assert.equal(run('transitioning'),true);
});
test('Swift Mind starts Triple Cast after 1 turn and Endless Magic keeps it for 3',()=>{
  const run=game('arcanist');
  learn(run,'a_swift','a_eternal');
  run('player.mp=player.maxMp;startPlayerTurn()');
  assert.equal(run('tripleTurns'),3);
  assert.match(run('heroHabit().tip'),/Hold full mana for 1 turn\. For the next 3 turns/);
});
test('Deep Reserves gives more mana and starts fights full',()=>{
  const run=game('arcanist');
  const before=run('player.maxMp');
  learn(run,'a_mpbonus');
  run("applySkill('a_mpbonus');player.mp=0;completedNodes=new Set();travelToNode(currentNodeId)");
  assert.equal(run('player.maxMp'),before+30);
  assert.equal(run('player.mp'),before+30);
});
test('Healing Runes heals half of the mana a card costs',async()=>{
  const run=game('arcanist');
  learn(run,'a_runes');
  run("player.mp=30;hand=[newCard('fireball')]");
  await run('playCard(hand[0])');
  assert.equal(run('totals().health'),6);
});

// ── Sentinel ──
test('the Sentinel holds up to 120 shield',()=>{
  assert.equal(game('sentinel')('maxShield'),120);
});
test('broken stones pay with the right talents',()=>{
  const run=game('sentinel');
  learn(run,'s_quake','s_moss','s_prospect','s_keystone');
  run("combo=0;hand=[];drawPile=[newCard('mend')];stonesBroken([[0,0],[1,0]])");
  assert.deepEqual({...run('totals()')},{damage:18,mana:0,health:6+20,gold:16,xp:16});
  assert.equal(run('hand.length'),1);
  run("drawPile=[newCard('mend')];stonesBroken([[0,0]])");
  assert.equal(run('hand.length'),1);       // Keystone draws once a turn
  run('startPlayerTurn()');
  assert.equal(run('keystoneUsed'),false);
});
test('Briar and Rockslide charge the next Shield Bash, up to a limit',async()=>{
  const run=game('sentinel');
  learn(run,'s_briar','s_quake');
  run('pShield=119;applyGreenGems({G:3})');
  assert.equal(run('bashCharge'),0);         // the shield was not full yet
  run('pShield=120;applyGreenGems({G:3});stonesBroken([[0,0]])');
  assert.equal(run('bashCharge'),70);
  assert.equal(run("heroStates().find(({id})=>id==='charge').badge"),'+70');
  run("enemy.hp=enemy.maxHp;pShield=10;combo=0;player.mp=20;hand=[newCard('shield_bash')]");
  await run('playCard(hand[0])');
  assert.equal(damage(run),20+70+10);
  assert.equal(run('bashCharge'),0);
  run('stonesBroken(Array.from({length:9},()=>[0,0]))');
  assert.equal(run('bashCharge'),200);
  run('startFightPerks()');
  assert.equal(run('bashCharge'),0);
});
test('a broken stone leaves a green gem only for a Sentinel with a shield',async()=>{
  for(const [hero,shield,want] of [['sentinel',1,'G'],['sentinel',0,null],['warlord',9,null]]){
    const run=game(hero);
    run(`pShield=${shield}`);
    assert.equal(run('stoneLeaves()'),want);
  }
  const run=game('sentinel');
  run("lay('RBSBR');pShield=5;settleAfterPower=async()=>{};bpCharges.smash=4;activateBP('smash');clickGem(ROWS-1,2)");
  assert.equal(run('board[ROWS-1][2]'),'G');
});
test('late damage talents grow with the combo',()=>{
  const run=game('sentinel');
  run('combo=10;talentHit(20)');
  assert.equal(damage(run),run('Math.round(20*comboBonus())'));
  assert.ok(damage(run)>20);
});
test('Unbreakable heals after a turn without real damage only, and what is spare becomes shield',async()=>{
  const run=game('sentinel');
  learn(run,'s_colossus_passive');
  run('player.maxHp=200;enemy.timer=enemy.turns=9;enemy.atk=40');
  await run('enemyTurn()');
  assert.equal(run('player.hp'),22);
  run('player.hp=200;pShield=0');
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+pShield'),'200:12');
  run('player.hp=100;pShield=0;enemy.timer=1');
  await run('enemyTurn()');
  assert.ok(run('player.hp')<100);
});
test('World Tree heals a share of the maximum health for each green gem',()=>{
  const run=game('sentinel');
  learn(run,'s_worldtree');
  run('player.maxHp=300;applyGreenGems({G:3})');
  assert.equal(run('totals().health'),18+9);
});

// ── Merchant, Wildcard, Templar ──
test('Paid Healer and Hired Blades turn gold spent in a fight into health and damage',()=>{
  const run=game('merchant');
  learn(run,'m_healer','m_blades');
  run('player.gold=50;spendGold(20)');
  assert.deepEqual([...run('[player.gold,totals().health,totals().damage]')],[30,10,20]);
});
test('Golden Harvest needs a yellow group of 5',()=>{
  const run=game('merchant');
  learn(run,'m_harvest');
  run('applyYellowGems({Y:4},1)');
  assert.equal(run('totals().health'),0);
  run('applyYellowGems({Y:5},1)');
  assert.equal(run('totals().health'),20);
});
test('wild waves bite and heal, and long combos heal the Wildcard',()=>{
  const run=game('wildcard');
  learn(run,'wc_bite','wc_patch','wc_streak');
  run('combo=0;applyWildGems({W:2})');
  assert.deepEqual([damage(run),run('totals().health')],[10,5]);
  run('combo=4;addCombo(1)');
  assert.equal(run('totals().health'),5+15);
});
test('Mana Surge draws a card at the start of a turn with full mana',()=>{
  const run=game('templar');
  learn(run,'t_mana_surge');
  run("hand=[];drawPile=[newCard('mend'),newCard('mend')];player.mp=1;startPlayerTurn()");
  assert.equal(run('hand.length'),0);
  run('player.mp=player.maxMp;startPlayerTurn()');
  assert.equal(run('hand.length'),1);
});
