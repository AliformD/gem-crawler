const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {game}=require('./fight-fixture.cjs');

// A saved game opened the way the page does it.
function open(profile){
  const storage=new Map([['gc_classes_v1',JSON.stringify(profile)]]);
  const context=vm.createContext({localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},document:{getElementById:()=>null},
    updateUI(){},count(){}});
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state'])run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  return {run,storage};
}

test('an older save gets the exact price of the two old upgrades back, once',()=>{
  const old={heroes:{warlord:{shards:7,upg:{hp:3,lvlhp:2,atk:4,xp:1},bestWorld:2,lifetimeXP:50},sentinel:{shards:1,upg:{},bestWorld:0,lifetimeXP:0}},legacy:0,unlocked:['warlord','sentinel'],run:null};
  const {run,storage}=open(old);
  const back=35+52+70+35+52;
  assert.equal(run("JSON.stringify(loadMeta('warlord'))"),JSON.stringify({shards:7+back,upg:{atk:4,xp:1},bestWorld:2,lifetimeXP:50,refund:back}));
  assert.equal(run("loadMeta('sentinel').shards+':'+loadMeta('sentinel').refund"),'1:undefined');
  run('saveMeta()');
  const again=open(JSON.parse(storage.get('gc_classes_v1')));
  assert.equal(again.run("loadMeta('warlord').shards"),7+back);
  // Buying something ends the message, and a reset pays everything back.
  again.run("spendShards('warlord','atk')");
  assert.equal(again.run("loadMeta('warlord').refund"),undefined);
  again.run("refundUpgrades('warlord')");
  assert.equal(again.run("loadMeta('warlord').shards"),7+back+45+67+90+112+30);
});

test('every hero has the same four upgrades and two of their own, with a drawing',()=>{
  const run=game();
  for(const hero of ['warlord','sentinel','arcanist','merchant','wildcard','templar']){
    assert.equal(run(`upgradesFor('${hero}').slice(2).map(item=>item.id).join()`),'atk,xp,mana,gold');
    assert.ok(run(`upgradesFor('${hero}').every(item=>itemArt(item)!==item.icon&&item.total(3)!==item.total(4))`));
    assert.ok(run(`HOMES['${hero}'].talents.every(item=>itemArt(item)!==item.icon&&!talentText(item,1).includes('undefined'))`));
  }
  assert.equal(run('new Set(Object.values(UNIQUE_UPGRADES).flat().map(item=>item.id)).size'),12);
});

test("a hero can't buy another hero's upgrade",()=>{
  const run=game('templar');
  run("loadMeta('templar').shards=9999;spendShards('templar','vitality');spendShards('templar','zeal')");
  assert.equal(run("JSON.stringify(loadMeta('templar').upg)"),'{"zeal":1}');
});

const set=(run,upg)=>run(`gcMeta.upg=${JSON.stringify(upg)};applyBoosts()`);
const quietHit=run=>run('enemy.atk=200;enemy.turns=enemy.timer=2;enemy.eShield=0;hand=[];drawPile=[];player.maxHp=1000;player.hp=900;enemyTurn()');

test('Vampirism heals for each red gem and Iron Hide lowers all damage',async()=>{
  const run=game();
  set(run,{vampirism:3});
  await run("clear('R')");
  assert.equal(run('totals().health'),run('9*LEECH'));
  set(run,{});
  await quietHit(run);
  assert.equal(run('player.hp'),802);           // the first 2% are always there
  set(run,{iron_hide:10});
  const taken=run('lessDamage(1000)');
  assert.equal(taken,Math.round(1000*.98*(1-run('1-(1-hideShare(1))/.98'))**10));
  run("player.hp=900;hurtPlayer(1000,'')");
  assert.equal(run('player.hp'),900-taken);
});

test('Vitality gives health at the start, and Fortitude a bigger shield',()=>{
  const run=game('sentinel');
  run("gcMeta.upg={vitality:2,fortitude:2};startGame('sentinel',1,'7KQ3XC')");
  assert.equal(run('player.maxHp'),run('CLASSES.sentinel.hp+2*VITALITY+4*TOUGHER_BODY'));
  assert.equal(run('maxShield'),run('120+2*FORT_MAX'));
  run('travelToNode(reachableNodes()[0].id)');
  assert.equal(run('pShield'),run('2*FORT_START'));
});

test('Spellpower strengthens cards and Mana Shield pays for a hit with mana',async()=>{
  const run=game('arcanist');
  set(run,{spellpower:5});
  assert.equal(run('combo=0,boosted(100)'),run('Math.round(100*(1+5*CARD_POWER))'));
  set(run,{mana_shield:2});
  run('player.mp=50');
  await quietHit(run);
  assert.equal(run('player.hp'),run('900-(100-2*MANA_BLOCK)'));
  assert.equal(run('player.mp'),run('50-2*MANA_BLOCK/BLOCK_PER_MANA'));
  run('player.mp=1');
  await quietHit(run);
  assert.equal(run('player.hp+":"+player.mp'),run('(900-100+BLOCK_PER_MANA)+":0"'));
});

test('Polish makes more gems shiny, and Gilded Armor turns yellow gems into shield',async()=>{
  const run=game('merchant');
  set(run,{gilded:2});
  run('pShield=0');
  await run("clear('Y')");
  assert.equal(run('pShield'),6);
  const plain=game('merchant'),shiny=game('merchant');
  // The fixture replaces randGem, so read the real one again.
  for(const other of [plain,shiny])other(fs.readFileSync(path.join(__dirname,'../src/board-generation.js'),'utf8').match(/function randGem\(\)[\s\S]*?\n}/)[0]);
  set(shiny,{polish:10});
  const amount=run2=>run2("Array.from({length:4000},randGem).filter(gem=>gem.endsWith('+')).length");
  assert.ok(amount(plain)<140);
  assert.ok(amount(shiny)>600);
});

test('Wild Blood brings wild gems, and with enough Dumb Luck attacks miss without any effect',async()=>{
  const run=game('wildcard');
  const wilds=()=>run("Array.from({length:4000},rollGem).filter(gem=>gem==='W').length");
  const before=wilds();
  set(run,{wild_blood:10});
  assert.ok(wilds()>before*1.5);
  set(run,{dumb_luck:400});
  run('enemy.poisonPlayer=true;enemy.poisonAmt=2;enemy.steals=5;player.gold=9');
  await quietHit(run);
  assert.equal(run('[player.hp,playerPoison,player.gold].join()'),'900,0,9');
});

test('Zeal adds damage to blue gems and Renewal heals after the enemy turn',async()=>{
  const run=game('templar');
  const hit=async()=>{run('enemy.hp=enemy.maxHp');await run("clear('B')");return run('totals().damage');};
  const before=await hit();
  set(run,{zeal:4,renewal:2});
  assert.equal(await hit()-before,12);
  run('player.hp=100;startPlayerTurn()');
  assert.equal(run('player.hp'),run('100+2*RENEWAL'));
});

test('the daily run gives everyone the same levels and no home talents',()=>{
  const run=game('templar');
  run("profile.camp.built.home_templar=3;profile.camp.homes={templar:{2:'ch_fire',3:'ch_angel'}}");
  assert.equal(run("homeHas('ch_angel')"),true);
  run("daily='2026-12-27'");
  assert.equal(run("homeHas('ch_angel')"),false);
  assert.ok(run("Object.keys(runUpgrades()).join()===upgradesFor(dailyPlan(daily).hero).map(item=>item.id).join()"));
});

// ── HOMES ──
function atHome(hero,...picks){
  const run=game(hero);
  run(`camp().built.home_${hero}=3;for(const id of ${JSON.stringify(picks)})pickHomeTalent(id)`);
  return run;
}
test('a home opens a talent per level, and a pair allows one at a time',()=>{
  const run=game('warlord');
  assert.equal(run("homeHas('wl_ready')+':'+pickHomeTalent('wl_grit')"),'false:false');
  run('camp().built.home_warlord=1');
  assert.equal(run("homeValue('wl_ready')"),10);
  run('camp().built.home_warlord=3');
  assert.equal(run("homeValue('wl_ready')+':'+homeWaits('warlord')"),'20:true');
  run("pickHomeTalent('wl_thirst');pickHomeTalent('wl_scars');pickHomeTalent('wl_grit')");
  assert.equal(run("homeTalents().map(talent=>talent.id).join()+homeWaits('warlord')"),'wl_ready,wl_scars,wl_gritfalse');
  run("classKey='templar'");
  assert.equal(run("homeHas('wl_ready')"),false);
});

test('War Lodge talents',async()=>{
  const run=atHome('warlord','wl_scars','wl_finish');
  run('startFightPerks()');
  assert.equal(run('frenzyReady'),true);
  await quietHit(run);
  assert.equal(run('player.hp'),900-49);
  await quietHit(run);
  assert.equal(run('player.hp'),900-49);
  await quietHit(run);
  assert.equal(run('player.hp'),900-98);
  const damage=async setup=>{run(`enemy.maxHp=99999;enemy.hp=${setup};frenzyCount=0;frenzyReady=false`);const old=run('enemy.hp');await run("clear('R')");return old-run('enemy.hp');};
  assert.equal(await damage(20000),await damage(99999)*1.5);
  run("pickHomeTalent('wl_grit');player.hp=100;player.maxHp=1000");
  assert.equal(run('lessDamage(100)'),83);
  run("pickHomeTalent('wl_thirst');player.hp=100;frenzyReady=false;applyRedGems({R:5},1)");
  assert.equal(run('player.hp'),150);
});

test('Bastion talents',async()=>{
  const run=atHome('sentinel','bs_roots','bs_spikes');
  run('player.maxHp=player.hp=200;pShield=0;startFightPerks()');
  assert.equal(run('pShield'),24);
  run('pShield=0;applyGreenGems({G:4})');
  assert.equal(run('pShield'),36);
  run('enemy.hp=enemy.maxHp;pShield=30');
  await quietHit(run);
  assert.equal(run('totals().damage'),5+30);   // the spikes, then the shield itself
  run("pickHomeTalent('bs_titan');pickHomeTalent('bs_quarry');player.maxHp=260");
  assert.equal(run('titanDamage()'),5);
  run('combo=0;enemy.hp=enemy.maxHp;stonesBroken([[11,0]])');
  assert.equal(run('totals().damage'),72);
});

test('Star Tower talents',async()=>{
  const run=atHome('arcanist','st_free','st_fire');
  run('player.mp=0;startFightPerks()');
  assert.equal(run('player.mp'),18);
  run("hand=[newCard('fireball')];fightCards=3");
  assert.equal(run('cardCost(hand[0])'),0);
  run('fightCards=4;player.mp=30;movesLeft=3;resolving=false;enemy.hp=enemy.maxHp;combo=0');
  await run('playCard(hand[0])');
  assert.equal(run('totals().damage'),80+10);
  run("pickHomeTalent('st_warp');enemy.delayed=false;enemy.timer=2;player.maxHp=100;player.hp=30;warpTime();enemy.delayed=false;warpTime()");
  assert.equal(run('enemy.timer'),4);
  run("pickHomeTalent('st_sight');hand=[];drawPile=[newCard('mend')];applyPurpleGems({P:5},1)");
  assert.equal(run('hand.length'),1);
});

test('Trading House talents',()=>{
  const run=atHome('merchant','th_rebate','th_guard');
  run('player.gold=80;pShield=0;startFightPerks()');
  assert.equal(run('pShield'),20);
  run("pickHomeTalent('th_blade');pickHomeTalent('th_interest')");
  assert.equal(run('goldenEdge()'),2);
  run('afterWinPerks()');
  assert.equal(run('player.gold'),88);
  run("startGame('merchant',1)");
  assert.equal(run('player.gold'),50);
});

test('House of Cards talents',()=>{
  const run=atHome('wildcard','hc_warm','hc_net');
  run("buildBoard();board=board.map((row,r)=>row.map((_,c)=>'RBGYPN'[(c+2*r)%6]));combo=0;startFightPerks()");
  assert.equal(run("board.flat().filter(gem=>gem==='W').length+':'+combo+':'+findMatches().length"),'4:2:0');
  assert.equal(run('[comboSaved(),comboSaved()].join()'),'true,false');
  run("pickHomeTalent('hc_hand');pickHomeTalent('hc_fury');startFightCards()");
  assert.equal(run('hand.length'),3);
  run('combo=0;enemy.hp=enemy.maxHp;applyWildGems({W:2})');
  assert.equal(run('totals().damage'),16);
});

test('Chapel of Light talents',async()=>{
  const run=atHome('templar','ch_fire','ch_avenge');
  run('player.maxHp=200;player.hp=100;afterWinPerks()');
  assert.equal(run('player.hp'),120);
  run('enemy.hp=enemy.maxHp;applyGreenGems({G:4},1)');
  assert.equal(run('totals().damage'),12);
  await quietHit(run);
  run('enemy.hp=enemy.maxHp;applyBlueGems({B:4},1);applyBlueGems({B:4},1)');
  assert.equal(run('totals().damage'),36+24);
  run("pickHomeTalent('ch_armor');pShield=0;applyBlueGems({B:4},1)");
  assert.equal(run('pShield'),6);
  run("pickHomeTalent('ch_angel');player.maxHp=200;player.hp=0;schedulePlayerDeath()");
  assert.equal(run('player.hp+":"+transitioning'),'60:false');
  run('player.hp=0;schedulePlayerDeath()');
  assert.equal(run('transitioning'),true);
});

test('the Chapel turns 12 blue gems into a rare item for the storage',()=>{
  const run=game('templar');
  run("Object.assign(camp(),{gems:{R:0,G:0,B:12,Y:0,P:0}}).built.home_templar=1;startWork('home_templar','transmute',camp().workers[0].id);for(let i=0;i<3;i++)campStep()");
  assert.equal(run('store().items.length'),1);
  assert.equal(run('camp().gems.B'),0);
});

// ── CARDS ──
test('a card for one hero is only found by that hero',()=>{
  const run=game('sentinel');
  assert.equal(run("deckPool().filter(id=>CARDS[id].only).join()"),'titan_slam,great_heart,shield_crush');
  assert.ok(run("Object.values(CARDS).filter(card=>card.only).every(card=>[1,2,3,4].every(rank=>cardText(newCard(card.id,rank)).length<140))"));
});
test('cards built on health, shield and healing use the live numbers',async()=>{
  const run=game('sentinel');
  const play=async(id,setup)=>{
    run(`enemy.hp=enemy.maxHp;player.mp=99;movesLeft=3;resolving=false;combo=0;hand=[newCard('${id}')];${setup}`);
    await run('playCard(hand[0])');
    return run('totals().damage');
  };
  assert.equal(await play('titan_slam','player.maxHp=300;player.hp=100'),run("Math.round(300*CARDS.titan_slam.v[0]/100)"));
  assert.equal(await play('shield_crush','pShield=40'),120);
  assert.equal(run('pShield'),0);
  await play('great_heart','player.hp=100');
  assert.equal(run('player.hp'),run("100+Math.round(300*CARDS.great_heart.v[0]/100)"));
  assert.equal(await play('holy_burst','turnHeal=50'),run("Math.round(50*CARDS.holy_burst.v[0]/100)"));
  await play('polishing_cloth',"board=board.map(row=>row.map(()=>'R'))");
  assert.equal(run('board.flat().filter(isShiny).length'),run('CARDS.polishing_cloth.v[0]'));
  assert.equal(await play('wild_harvest',"board=board.map((row,r)=>row.map((_,c)=>r?'S':c<3?'W':'S'))"),run('3*CARDS.wild_harvest.v[0]'));
});
