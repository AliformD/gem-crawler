const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

function game(storage=new Map()){
  const noop=()=>{};
  const ctx=vm.createContext({...require('./no-homes.cjs'),
    localStorage:{
      removeItem:key=>storage.delete(key),
      getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value)
    },
    document:{getElementById:()=>({classList:{add:noop,remove:noop}})},
    announceHero:noop,setupDeck:noop,fillDeck:noop,generateMap:noop,showMapScreen:noop,addLog:noop,campBoost:{},campRow:-1,campNews:[],applyBoosts:noop,campArrive:noop,campNewRun:noop,plateShield:()=>0,camp:()=>({workers:[]}),buildingLevel:()=>0,workerRoom:()=>0,count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,logLines:[]
  });
  const run=code=>vm.runInContext(code,ctx);
  run('let world=1');
  for(const file of ['seed','daily','data','upgrades','state','run']){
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
  run("unlockHero('sentinel'); claimLegacy('sentinel'); claimLegacy('warlord')");
  assert.equal(run("loadMeta('warlord').shards"),0);
  run("spendShards('sentinel','atk'); spendShards('sentinel','atk')");
  assert.equal(run("loadMeta('sentinel').shards"),total-45-67);
  run("startGame('sentinel')");
  assert.equal(run('player.maxHp'),run('CLASSES.sentinel.hp+2*TOUGHER_BODY'));
  run("startGame('warlord')");
  assert.equal(run('player.maxHp'),run('CLASSES.warlord.hp'));
  const reload=game(storage);
  assert.equal(reload('profile.legacy'),0);
  reload("refundUpgrades('sentinel'); refundUpgrades('sentinel')");
  assert.equal(reload("loadMeta('sentinel').shards"),total);
  assert.equal(storage.get('gc_meta'),old);
});

test('only the Warlord is open at first, and earned heroes stay open',()=>{
  const storage=new Map();
  const run=game(storage);
  const open=play=>play("Object.keys(CLASSES).filter(isHeroUnlocked).join()");
  assert.equal(open(run),'warlord');
  run("startGame('merchant')");
  assert.equal(run('classData'),null);
  assert.equal(run("unlockHero('sentinel')"),true);
  assert.equal(run("unlockHero('sentinel')"),false);
  assert.equal(run('heroesFound.join()'),'sentinel');
  run("startGame('sentinel');recordClassXP(12.5)");
  const reload=game(storage);
  assert.equal(open(reload),'warlord,sentinel');
  assert.equal(reload("loadMeta('sentinel').lifetimeXP"),12.5);
});

test('saves from before hero unlocks keep the heroes that were already earned',()=>{
  const hero=(bestWorld,lifetimeXP)=>({shards:3,upg:{},bestWorld,lifetimeXP});
  const run=game(new Map([['gc_classes_v1',JSON.stringify({legacy:0,
    heroes:{warlord:hero(1,90),arcanist:hero(0,20),sentinel:hero(0,0)}})]]));
  assert.deepEqual(run('profile.unlocked.join()'),'warlord,arcanist,merchant');
  assert.equal(run("loadMeta('warlord').shards"),3);
});

test('save slots and dev mode never touch each other',()=>{
  const storage=new Map();
  const run=game(storage);
  run('gcMeta.shards=10;saveMeta();openProfile(1,false)');
  assert.equal(run('gcMeta.shards'),0);
  run('gcMeta.shards=20;saveMeta();openProfile(1,true)');
  assert.equal(run('gcMeta.shards'),0);
  run("gcMeta.shards=999;profile.openAll=true;saveMeta()");
  assert.equal(run("isHeroUnlocked('templar')&&newestWorld()===8"),true);
  const reload=game(storage);
  assert.equal(reload('devMode'),false,'every launch starts outside dev mode');
  reload('openProfile(1,true)');
  assert.equal(reload('devMode&&activeSlot===1&&gcMeta.shards'),999);
  reload('openProfile(1,false)');
  assert.equal(reload('gcMeta.shards'),20);
  assert.equal(reload("isHeroUnlocked('templar')"),false);
  reload('openProfile(0,false)');
  assert.equal(reload('gcMeta.shards'),10);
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
  assert.equal(run('world'),8);   // saves from the endless version still load
});

test('the first worlds pay fewer shards, however far the hero is, without losing the leftovers',()=>{
  const run=game();
  run("loadMeta('warlord').bestWorld=2;startGame('warlord',1)");
  assert.equal(run('runShardPay'),.7);
  assert.equal(run('earnShards(1)'),0);
  assert.equal(run('earnShards(3)'),2);
  assert.equal(run("loadMeta('warlord').shards"),2);
  assert.deepEqual([...run('[1,2,3,4,8].map(shardPay)')],[.7,.8,.9,1,1]);
  run("loadMeta('warlord').bestWorld=3;startGame('warlord',4)");
  assert.equal(run('earnShards(3)'),3);
});
