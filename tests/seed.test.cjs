const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

// Files that only draw or play sound are left out. The real rules all run.
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|hints|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));

// `noise` starts the true random numbers, so every game here has other ones.
function game(noise){
  const noop=()=>{};
  const element=()=>({style:{setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},
    appendChild:noop,append:noop,prepend:noop,remove:noop,replaceChildren:noop,setAttribute:noop,addEventListener:noop,querySelectorAll:()=>[],querySelector:()=>null});
  const parts={};
  const context=vm.createContext({...require('./no-homes.cjs'),
    document:{getElementById:id=>parts[id]??=element(),createElement:element,body:element(),querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,Date
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of rules)run(read(file));
  run(`{let n=${noise};Math.random=()=>(n=(n*48271)%2147483647)/2147483647;}
    renderAll=renderBoard=renderMap=renderHand=buildBPList=updateBPUI=updateUI=updateShardUI=flashPlayerHit=showShape=floatTxt=
      watchForStuck=updateComboBadge=toast=announceHero=showShopScreen=showStopScreen=showRewardScreen=showNextSkillTier=()=>{};
    playSound=cardEffect=restartHint=playClearEffects=matchEffect=()=>{};
    checkAchievements=dropToasts=addRunAgain=()=>{};
    openScreen=()=>({appendChild(){},append(){}});
    sleep=async()=>{};
    profile.unlocked=Object.keys(CLASSES);
    // A shop never offers a worker with a name that lives here, so both villages start alike.
    Object.assign(camp().workers[0],{name:'Pip',face:0});
    // Always the first move that clears something. Cards are played when there is mana.
    async function playFight(moves){
      const seen=[];
      for(let turn=0;turn<moves&&!transitioning;turn++){
        const card=hand.find(card=>!cardBlocked(card));
        if(card)await playCard(card);
        if(transitioning)break;
        const move=(()=>{for(let r=0;r<ROWS;r++)for(let c=0;c<COLS-1;c++){
          const a=board[r][c],b=board[r][c+1];
          if([a,b].some(gem=>typeof gem!=='string'||gem==='S'||gem==='K')||a===b)continue;
          board[r][c]=b;board[r][c+1]=a;
          const works=findTriggeredGroups(new Set([r+','+c,r+','+(c+1)])).length;
          board[r][c]=a;board[r][c+1]=b;
          if(works)return [r,c,r,c+1];
        }})();
        if(move)await doSwap(...move);
        else reshuffleBoard();
        seen.push(JSON.stringify([board,enemy.hp,player.hp,player.mp,combo,hand.map(card=>card.id)]));
      }
      return seen;
    }`);
  return run;
}

// Walks the first road up, fights each foe and writes down all that luck decides.
async function wholeRun(run,start){
  run(start);
  const seen=[run('JSON.stringify(mapData.nodes.map(node=>[node.type,node.enemyId,node.slot,node.edges]))')];
  for(let row=0;row<14;row++){
    run('player.hp=player.maxHp=5000;travelToNode(reachableNodes()[0].id)');
    const type=run('mapData.nodes[currentNodeId].type');
    if(type==='shop')seen.push(run('JSON.stringify(shopStock().map(item=>[item.name,item.cost,item.desc]))'));
    else if(type==='mystery')seen.push(run('pickMystery().title'));
    else if(type!=='rest'){
      seen.push(...await run('playFight(12)'));
      run('if(!transitioning){enemy.hp=0;enemyDefeated();}else if(enemy.hp<=0)enemyDefeated();');
      seen.push(run('JSON.stringify([bag,mapData.nodes[currentNodeId].loot,spoils(true),spoils().map(item=>item.name)])'));
    }
    run('pendingSkillTiers=[];showMapScreen()');
  }
  return seen;
}

test('the same seed and the same moves give the same run',async()=>{
  const start="startGame('warlord',1,'7KQ3XC')";
  const [first,second,other]=await Promise.all([
    wholeRun(game(11),start),wholeRun(game(987654),start),wholeRun(game(11),"startGame('warlord',1,'7KQ3XD')")]);
  assert.ok(first.length>60);
  assert.deepEqual(first,second);
  assert.notEqual(first[0],other[0]);
  assert.notEqual(first[1],other[1]);
});

test('a fight that starts over after a reload is the same fight',async()=>{
  const run=game(5);
  run("startGame('templar',1);travelToNode(reachableNodes()[0].id)");
  const before=await run('playFight(6)');
  run('resumeRun();travelToNode(reachableNodes()[0].id)');
  assert.deepEqual(await run('playFight(6)'),before);
});

test('new runs get new seeds, and each square has its own luck',()=>{
  const run=game(5);
  const seeds=new Set();
  for(let count=0;count<50;count++)seeds.add(run("startGame('warlord',1);runSeed"));
  assert.equal(seeds.size,50);
  run("runSeed='7KQ3XC';closeDice();openDice('stop 1')");
  const first=run('chance()');
  assert.notEqual(run("openDice('stop 1');chance()"),first,'opening the same place goes on');
  assert.notEqual(run("openDice('stop 2');chance()"),first);
  assert.equal(run("closeDice();openDice('stop 1');gemChance();chance()"),first,'gems have their own numbers');
  const spread=JSON.parse(run('JSON.stringify(Array.from({length:20000},chance))'));
  assert.ok(Math.abs(spread.reduce((sum,value)=>sum+value,0)/20000-.5)<.01);
  for(let tenth=0;tenth<10;tenth++){
    assert.ok(Math.abs(spread.filter(value=>Math.floor(value*10)===tenth).length-2000)<200);
  }
});

test('the village does not use up the luck of a run',()=>{
  const run=game(5);
  run("runSeed='7KQ3XC';openDice('stop 1')");
  const next=run('chance()');
  assert.equal(run("closeDice();openDice('stop 1');profile.camp=null;camp();chance()"),next);
});

test('run codes hold the hero, the world and the seed',()=>{
  const run=game(5);
  assert.equal(run("runCode('templar',3,'7KQ3XC')"),'T3-7KQ3XC');
  assert.equal(run("JSON.stringify(readRunCode(' t3 7kq-3xc '))"),'{"hero":"templar","world":3,"seed":"7KQ3XC"}');
  for(const wrong of ['','T3','T9-7KQ3XC','X3-7KQ3XC','T3-7KQ3X','T3-7KQ3XCC','T3-7KQ30C']){
    assert.equal(run(`readRunCode('${wrong}')`),null,wrong);
  }
  for(const hero of JSON.parse(run('JSON.stringify(Object.keys(CLASSES))'))){
    assert.equal(run(`readRunCode(runCode('${hero}',5,freshSeed())).hero`),hero);
  }
});

test('the daily run is the same for a new player and an old one',async()=>{
  const start="{const {hero,world,seed,day}=dailyPlan('2026-12-26');startGame(hero,world,seed,day);}";
  const veteran=game(77);
  veteran(`for(const key of Object.keys(CLASSES))Object.assign(loadMeta(key),{upg:{hp:9,atk:9},bestWorld:4,
    ranks:Object.fromEntries(Object.keys(CARDS).map(id=>[id,3]))});
    camp().built.market=3;camp().built.hall=5;
    profile.career={stats:{},done:allAchievements().map(item=>item.id)};`);
  const beginner=game(3);
  beginner("profile.unlocked=['warlord']");
  assert.deepEqual(await wholeRun(beginner,start),await wholeRun(veteran,start));
  assert.equal(beginner("unlockHero('wildcard')||profile.unlocked.length>1"),false);
  assert.equal(veteran('campRow'),-1,'the village stands still');
  assert.equal(veteran('loadMeta(dailyPlan("2026-12-26").hero).ranks.heavy_strike'),3);
});

test('each day has its own hero and world, and every hero gets a turn',()=>{
  const run=game(5);
  const plans=JSON.parse(run(`JSON.stringify(Array.from({length:30},(_,day)=>dailyPlan(today(new Date(2026,11,20+day)))))`));
  assert.equal(new Set(plans.map(plan=>plan.hero+plan.world)).size,30);
  assert.equal(new Set(plans.slice(0,6).map(plan=>plan.hero)).size,6);
  assert.equal(plans[6].day,'2026-12-26');
  assert.equal(run("dayName('2026-12-26')"),'December 26');
});

test('only the first daily try pays, and the best result is kept',()=>{
  const run=game(5);
  run('startDaily()');
  assert.equal(run('runShardPay'),1);
  run('score=500;recordDaily({daily,score,row:9,won:false});startDaily()');
  assert.equal(run('runShardPay'),0);
  assert.equal(run('gcMeta.shards+=0,earnShards(50)'),0);
  run('recordDaily({daily,score:300,row:15,won:true});recordDaily({daily:"",score:9999,row:1})');
  assert.equal(run('JSON.stringify([profile.daily.tries,profile.daily.score,profile.daily.row,profile.daily.won])'),'[2,500,15,true]');
  run('winWorld()');
  assert.equal(run('gcMeta.bestWorld'),0,'a daily boss opens no world');
});

test('playing the same code again pays half as much each time',()=>{
  const run=game(5);
  const start="startGame('warlord',1,'7KQ3XC')";
  const pays=[1,2,3].map(()=>run(start+';runShardPay'));
  assert.deepEqual(pays,[.7,.35,.175]);
  assert.equal(run("codePay('W1-7KQ3XC')"),.125);
  assert.equal(run("startGame('warlord',1);runShardPay"),.7,'a new code pays the full share of its world');
  assert.equal(run("startGame('templar',1,'7KQ3XC');runShardPay"),.7,'so does another hero');
  assert.equal(run(start+';runShardPay'),.7*.125);
  assert.equal(run('resumeRun();runShardPay'),.7*.125,'a resumed run is not a repeat');
  run('for(let n=0;n<600;n++)countCodePlay("W1-"+n)');
  assert.equal(run('Object.keys(profile.codes).length'),500);
});

test('the first boss prize is paid in full, also on a repeated code',()=>{
  const run=game(5);
  run("startGame('warlord',1,'7KQ3XC');startGame('warlord',1,'7KQ3XC');winWorld()");
  assert.equal(run('gcMeta.shards'),60);
  run("startGame('warlord',1,'7KQ3XC');winWorld()");
  assert.equal(run('gcMeta.shards'),61,'10 for a repeat win, at an eighth');
});

test('the rules never use Math.random directly',()=>{
  // Looks, music and the village may. Everything else would make two equal runs differ.
  const free=/seed\.js|music\.js|camp\.js|^trade\.js|^orders\.js|effects\.js$|village-|icons|effects\/fight-scene/;
  for(const file of fs.readdirSync(path.join(root,'src'),{recursive:true}).filter(name=>name.endsWith('.js'))){
    if(free.test(file)&&file!=='gem-effects.js')continue;
    const lines=read('src/'+file).split('\n').filter(line=>line.includes('Math.random')&&!line.includes('.style.'));
    assert.deepEqual(lines,[],`${file} should use chance() from seed.js`);
  }
});

test('looking at a foe never uses up the luck of a run',()=>{
  const run=game(7);
  const spent=JSON.parse(run(`(()=>{
    startGame('warlord',1,'7KQ3XC');
    const lucky=[];
    for(const foe of allFoes()){
      openDice('look '+foe.id);
      spawnEnemy('basic',3,foe.id);
      buildBoard();
      enemy.onStart?.();
      enemy.onTurn?.();
      transitioning=false;
      const kept=dice.luck;
      let used=0;
      dice.luck=()=>{used++;return kept();};
      enemy.status?.();
      enemy.attack?.(enemy.atk);
      if(used)lucky.push(foe.id);
    }
    return JSON.stringify(lucky);
  })()`));
  assert.deepEqual(spent,[]);
});
