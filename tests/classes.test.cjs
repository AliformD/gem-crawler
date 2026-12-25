const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

function game(storage=new Map(),practice=false){
  const noop=()=>{};
  const ctx=vm.createContext({
    localStorage:{
      getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value)
    },
    document:{getElementById:id=>({
      checked:id==='class-practice'&&practice,
      classList:{add:noop,remove:noop}
    })},
    generateMap:noop,showMapScreen:noop,addLog:noop
  });
  const run=code=>vm.runInContext(code,ctx);
  run('let world=1');
  for(const file of ['data','state','run']){
    run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  }
  return run;
}

test('legacy points can be assigned once and exact purchase costs refunded to one hero',()=>{
  const old=JSON.stringify({shards:11,upg:{atk:3,xp:2}});
  const storage=new Map([['gc_meta',old]]);
  const run=game(storage);
  const total=11+25+37+50+15+22;
  assert.equal(run('profile.legacy'),total);
  run("claimLegacy('sentinel'); claimLegacy('warlord')");
  assert.equal(run("loadMeta('warlord').shards"),0);
  run("spendShards('sentinel','hp'); spendShards('sentinel','hp')");
  assert.equal(run("loadMeta('sentinel').shards"),total-35-52);
  run("startGame('sentinel')");
  assert.equal(run('player.maxHp'),run('CLASSES.sentinel.hp')+10);
  run("startGame('warlord')");
  assert.equal(run('player.maxHp'),run('CLASSES.warlord.hp'));
  const reload=game(storage);
  assert.equal(reload('profile.legacy'),0);
  reload("refundUpgrades('sentinel'); refundUpgrades('sentinel')");
  assert.equal(reload("loadMeta('sentinel').shards"),total);
  assert.equal(storage.get('gc_meta'),old);
});

test('boss clears unlock paired classes and persist hero-specific career records',()=>{
  const storage=new Map();
  const run=game(storage);
  run("startGame('merchant')");
  assert.equal(run('classData'),null);
  for(const [starter,unlock] of [['warlord','merchant'],['sentinel','templar'],['arcanist','wildcard']]){
    run("startGame('"+starter+"'); recordClassXP(12.5)");
    assert.equal(run('recordBossWin(1)'),run('CLASSES.'+unlock+'.name'));
    assert.equal(run('recordBossWin(1)'),'');
    const reload=game(storage);
    assert.equal(reload("isHeroUnlocked('"+unlock+"')"),true);
    assert.equal(reload("loadMeta('"+starter+"').lifetimeXP"),12.5);
    assert.equal(reload("loadMeta('"+unlock+"').lifetimeXP"),0);
  }
});

test('practice starts at base stats and never writes earned shards, XP or unlocks',()=>{
  const storage=new Map();
  const run=game(storage,true);
  run("loadMeta('warlord').upg.hp=2; startGame('warlord')");
  assert.equal(run('player.hp'),run('CLASSES.warlord.hp'));
  run('recordBossWin(1);recordClassXP(50);gcMeta.shards+=50;saveMeta()');
  assert.equal(run("isHeroUnlocked('merchant')"),false);
  assert.equal(run("loadMeta('warlord').shards"),0);
  run("startGame('merchant')");
  assert.equal(run('classKey'),'merchant');
  assert.equal(storage.size,0);
});

test('an old tab cannot overwrite a newer class save',()=>{
  const storage=new Map();
  const older=game(storage);
  const newer=game(storage);
  newer('recordClassXP(42)');
  older('recordClassXP(9)');
  assert.equal(older('storageAvailable'),false);
  assert.equal(game(storage)('gcMeta.lifetimeXP'),42);
});

test('a hero starts in the newest open world and may pick an older one',()=>{
  const run=game();
  run("startGame('warlord')");
  assert.equal(run('world'),1);
  run("startGame('warlord',4)");
  assert.equal(run('world'),1);   // locked worlds fall back to the newest
  run("loadMeta('warlord').bestWorld=2;startGame('warlord')");
  assert.equal(run('world'),3);
  run("startGame('warlord',1)");
  assert.equal(run('world'),1);
  run("loadMeta('warlord').bestWorld=9;startGame('warlord')");
  assert.equal(run('world'),5);   // saves from the endless version still load
});

test('each world back halves shards without losing the leftovers',()=>{
  const run=game();
  run("loadMeta('warlord').bestWorld=2;startGame('warlord',1)");
  assert.equal(run('runShardPay'),.25);
  assert.equal(run('earnShards(3)'),0);
  assert.equal(run('earnShards(5)'),2);
  assert.equal(run("loadMeta('warlord').shards"),2);
  run("startGame('warlord',3)");
  assert.equal(run('earnShards(3)'),3);
});
