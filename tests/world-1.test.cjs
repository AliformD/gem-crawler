// The two foes of World 1 with rules of their own.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {combat}=require('./combat-fixture.cjs');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

function meet(id){
  const {run}=combat('');
  // The fixture holds the fight rules. Add the world on top.
  run('var FAVORITE_LOOT={},RARE_CARDS={},ART={};');
  for(const file of ['worlds','worlds/world-1'])run(readFileSync(join(__dirname,'../src',file+'.js'),'utf8'));
  run(`enemy={...foeById('${id}'),hp:200,maxHp:200,atk:40,turns:1,timer:1,turnsAlive:0,weakenTurns:0};
    lessDamage=Math.round;player.hp=player.maxHp=500;pShield=0;hand=[];drawPile=[];discardPile=[];enemy.onStart();`);
  return run;
}

test('the Mimic swallows a card per hit and a yellow group of 4 brings them back',async()=>{
  const run=meet('mimic');
  run("hand=[newCard('mend'),newCard('focus')]");
  await run('enemyTurn()');
  await run('enemyTurn()');
  await run('enemyTurn()');   // nothing left to swallow
  assert.equal(run('hand.length+":"+enemy.swallowed.length'),'0:2');
  assert.match(run('enemy.status()'),/Mend/);
  run("enemy.onClear({groups:[{color:'Y',cells:[1,2,3]},{color:'R',cells:[1,2,3,4]}]})");
  assert.equal(run('hand.length'),0);
  run("enemy.onClear({groups:[{color:'Y',cells:[1,2,3,4]}]})");
  assert.equal(run('hand.map(card=>card.id).sort().join()+":"+enemy.swallowed.length'),'focus,mend:0');
  assert.equal(run('enemy.status()'),'');
});

test('a hit that the shield stops costs no card, and every fight starts empty',async()=>{
  const run=meet('mimic');
  run("hand=[newCard('mend')];pShield=100");
  await run('enemyTurn()');
  assert.equal(run('hand.length'),1);
  assert.equal(run("foeById('mimic').swallowed"),null);
});

test('the Minotaur hits in full unless it took enough damage, then charges again',async()=>{
  const run=meet('minotaur');
  run('enemy.turns=enemy.timer=2');
  await run('enemyTurn()');
  assert.equal(run('player.hp'),480);
  run('dealEnemyDmg(19)');
  assert.match(run('enemy.status()'),/deal 1 damage/);
  run('dealEnemyDmg(1)');
  assert.match(run('enemy.status()'),/Stumbling/);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),470);
  await run('enemyTurn()');
  assert.equal(run('player.hp'),450);
});

test('their rare cards work and stay out of normal rewards',async()=>{
  const run=meet('minotaur');
  assert.equal(run("RARE_CARDS.mimic+RARE_CARDS.minotaur"),'open_chestbull_rush');
  assert.equal(run("deckPool().some(id=>id==='open_chest'||id==='bull_rush')"),false);
  run("player.mp=40;player.gold=0;drawPile=[newCard('mend'),newCard('focus')]");
  await run("cast('open_chest')");
  assert.equal(run('hand.length+":"+player.gold'),'2:8');
  await run("cast('bull_rush')");
  assert.ok(run('enemy.hp<200&&enemy.weakenTurns===2'));
});

// ── The dragon's fire ──
const {game}=require('./fight-fixture.cjs');
function dragonFight(){
  const run=game();
  run(`spawnEnemy('boss',14);enemy.atk=100;enemy.hp=enemy.maxHp=99999;enemy.eggTimer=999;enemy.berserk=false;lessDamage=Math.round;
    player.hp=player.maxHp=9999;relics=[];hand=[];drawPile=[];
    board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYP'[(c+2*r)%5]));resolving=transitioning=false;
    var burned=[];cardEffect=(kind,{cells}={})=>{if(kind==='fire')burned.push(cells);};`);
  return run;
}
test('the dragon burns a whole row or column with its third attack, then with every second one',async()=>{
  const run=dragonFight(),fires=[];
  for(let turn=0;turn<7;turn++){
    await run('enemyTurn()');
    fires.push(run('burned.length'));
    run("board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYP'[(c+2*r)%5]))");
  }
  assert.deepEqual(fires,[0,0,1,1,2,2,3]);
  assert.ok(run('burned.every(cells=>cells.length===12&&(cells.every(([r])=>r===cells[0][0])||cells.every(([,c])=>c===cells[0][1])))'));
});
test('dragon fire hurts a little, warns first and fills the board again',async()=>{
  const run=dragonFight();
  await run('enemyTurn()');
  assert.equal(run('enemy.status()'),'');
  await run('enemyTurn()');
  assert.match(run('enemy.status()'),/burns a row or column/);
  const before=run('player.hp');
  await run('enemyTurn()');
  assert.equal(before-run('player.hp'),65,'50 for the hit and 15 for the fire');
  assert.ok(run('board.flat().every(tile=>tile!==null)'));
});
test('dragon fire spares eggs and shard gems, and never drops an egg onto the last row',()=>{
  const run=dragonFight();
  run("board[10][4]={special:'egg',type:'Y',counter:2};board[3][7]={special:'egg',type:'Y',counter:2};board[5][5]='D'");
  const lines=JSON.parse(run('JSON.stringify(fireLines())'));
  assert.equal(lines.length,11+10);
  assert.ok(!lines.some(line=>line.every(([r])=>r===11)));
  assert.ok(!lines.some(line=>line.every(([,c])=>c===4)||line.every(([,c])=>c===7)));
  assert.equal(run('canBurn([5,5])||canBurn([3,7])'),false);
});
test('a hero who falls to the fire stays down, and nothing falls into place after that',async()=>{
  const run=dragonFight();
  await run('enemyTurn()');await run('enemyTurn()');
  run('player.hp=60');
  await run('enemyTurn()');
  assert.equal(run('player.hp+":"+transitioning'),'0:true');
});
