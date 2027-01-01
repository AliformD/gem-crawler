'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

// The real rules without the screens. `saved` is what the browser remembers.
const root=path.join(__dirname,'..');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|hints|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const files=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file)||/gem-effects/.test(file));
function game(saved={}){
  const noop=()=>{};
  const element=()=>new Proxy({style:{},dataset:{},classList:{contains:()=>false,add:noop,remove:noop,toggle:noop},children:[]},{get:(box,key)=>key in box?box[key]:noop});
  const elements={};
  const context=vm.createContext({console,structuredClone,setTimeout:noop,clearTimeout:noop,window:{},
    document:{getElementById:id=>elements[id]??=element(),createElement:element,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:noop,body:element()},
    localStorage:{getItem:key=>saved[key]??null,setItem:(key,value)=>{saved[key]=value;}},matchMedia:()=>({matches:false,addEventListener:noop}),
    playSound:noop,soundNote:noop,hideTip:noop,cardEffect:noop});
  const run=code=>vm.runInContext(code,context);
  for(const file of files)run(fs.readFileSync(path.join(root,file),'utf8'));
  run(`renderMap=renderBoard=renderAll=renderHand=setHandHint=updateUI=updateBPUI=updateComboBadge=setTurn=floatTxt=toast=addLog=()=>{};
    camp().workers[0].name='Pip';   // never a second Mora
    var worker=()=>hire(camp(),{name:'Mora',skills:{scribing:1}}).id,rich=()=>{for(const key of [...Object.keys(GOODS),...Object.keys(MATERIALS)])camp()[key]=999;for(const key in camp().gems)camp().gems[key]=999;store().gold=999;};
    var steps=count=>{const news=[];while(count--)news.push(...campStep());return news.join(' ');};
    var make=id=>{const work=id==='cardcase'?caseWork():cardWork(id),mora=camp().workers.find(({name})=>name==='Mora');mora.energy=9;mora.hurt=0;return startCardWork(work,mora.id)&&steps(9);};`);
  return run;
}

test('every card but a hero card can be made, and every blueprint can be found',()=>{
  const run=game();
  run('camp()');
  const odd=run(`makeable().filter(card=>!RECIPES[card.rarity]||[1,2,3].some(rank=>Object.entries(cardRecipe(card.id,rank)).some(([key,amount])=>!(amount>0)||inStock(key)===undefined))
    ||planHint(card.id).length<4||card.plan&&!BUILDINGS[card.plan[0]]?.levels[card.plan[1]-1]).map(card=>card.id).join()`);
  assert.equal(odd,'');
  assert.ok(run('makeable().length')>120);
  assert.ok(run(`CASES.slice(2).every(({cost})=>Object.keys(cost).every(key=>inStock(key)!==undefined))`));
});

test('an achievement gives a blueprint, making the card opens it for shops, and it stays',()=>{
  const saved={},run=game(saved);
  run('rich();worker();camp().built.workshop=1');
  assert.equal(run(`make('drawn_bow')`),false,'no blueprint yet');
  run(`profile.career={stats:{},done:['wins1']}`);
  assert.equal(run(`hasPlan('drawn_bow')&&!deckPool().includes('drawn_bow')`),true);
  const paper=run('camp().paper');
  assert.match(run(`make('drawn_bow')`),/Mora made the card Drawn Bow/);
  assert.ok(run('camp().paper')<paper);
  assert.equal(run(`[madeRank('drawn_bow'),deckPool().includes('drawn_bow')].join()`),'1,true');
  run(`startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:madeList()})`);
  assert.equal(run(`deck.map(card=>card.id+card.rank).join()`),'drawn_bow1,fireball1,mend1,iron_wall1');
  run('saveRun();forgetRun()');
  assert.equal(game(saved)(`[madeRank('drawn_bow'),madeCards().last[0]].join()`),'1,drawn_bow','it comes back after the run');
});

test('ranks and rarer cards need a better workshop',()=>{
  const run=game();
  run('rich();worker();camp().built.workshop=1');
  run(`profile.career={stats:{},done:['wins1']}`);
  assert.match(run(`make('drawn_bow')`),/Drawn Bow/);
  assert.equal(run(`make('drawn_bow')`),false,'rank 2 needs level 2');
  assert.equal(run(`make('fireball')`),false,'everyone has rank 1 of the simple cards');
  run(`profile.made.plans=['hex','haste']`);
  assert.equal(run(`make('hex')`),false,'silver needs level 2');
  run('camp().built.workshop=2');
  run(`make('fireball');make('hex')`);
  assert.equal(run(`[madeRank('fireball'),madeRank('hex'),make('haste')].join()`),'2,1,false');
  run(`camp().built.workshop=3;make('fireball');make('haste')`);
  assert.equal(run(`[madeRank('fireball'),madeRank('haste'),make('fireball')].join()`),'3,1,false','rank 3 is the last one');
});

test('a run brings four cards, and one more for each case',()=>{
  const run=game();
  run(`rich();worker();camp().built.workshop=3;profile.made.cards={fireball:1,mend:1,focus:2,anchor:1,hex:1,stir:1,haste:1}`);
  const brought=`(startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:madeList()}),deck.length)`;
  assert.equal(run(brought),4);
  assert.deepEqual([1,2,3,4].map(()=>(run(`make('cardcase')`),run('cardSlots()'))),[5,6,7,7]);
  assert.equal(run(brought),7);
  run(`startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:[{id:'haste',rank:3}]})`);
  assert.equal(run('deck.map(card=>card.id).join()'),'fireball,mend,iron_wall,focus','never a card that is not owned');
});

test('the wilds bring blueprints, and gold leaf once all are known',()=>{
  const run=game();
  run(`camp()`);
  const all=run('unknownPlans().length');
  assert.ok(all>15);
  assert.match(run(`payOut({kind:'card',amount:1})`),/the blueprint of/);
  assert.equal(run('unknownPlans().length'),all-1);
  assert.equal(run(`payOut({kind:'card',amount:1},0,foeById('goblin'));hasPlan('ambush')`),true);
  run(`profile.made.plans=Object.keys(CARDS)`);
  assert.equal(run(`payOut({kind:'card',amount:1})`),'2 gold leaf');
  assert.equal(run(`orderProblem('study')`),'Improve this building first');
});

test('buildings bring the blueprints of their own cards',()=>{
  const run=game();
  run('camp()');
  assert.equal(run(`hasPlan('harvest_feast')`),false);
  run('camp().built.farm=1');
  assert.equal(run(`[hasPlan('harvest_feast'),hasPlan('rune_blade'),deckPool().includes('harvest_feast')].join()`),'true,false,false');
});

test('an older save keeps its stored cards, its open cards and work that was under way',()=>{
  const saved={};
  let run=game(saved);
  run(`worker();profile.career={stats:{},done:['wins1','combo5']};profile.store={...freshStore(),cards:[{id:'masterwork',rank:2},{id:'masterwork',rank:1},{id:'hex',rank:1}]};
    camp().sites.scriptorium={key:'scriptorium',order:'war_council',crew:[camp().workers.at(-1).id],left:2,rows:3};delete profile.made;delete camp().paper;saveMeta()`);
  run=game(saved);
  run('camp()');
  assert.equal(run(`[madeRank('masterwork'),madeRank('hex'),madeRank('war_council'),store().cards.length,Object.keys(camp().sites).length].join()`),'2,1,1,0,0');
  assert.equal(run(`deckPool().includes('drawn_bow')&&deckPool().includes('bomb_walk')&&!deckPool().includes('stir')`),true);
  run('saveMeta()');
  assert.equal(game(saved)(`profile.career.done.push('cards100');[madeRank('hex'),deckPool().includes('stir')].join()`),'1,false','only once');
});

const fight=`startGame('warlord',1,'7KQ3XC');enemy={hp:900,maxHp:900,turns:3,name:'Dummy'};player.mp=player.maxMp=999;player.hp=50;combo=0;movesLeft=3;
  checkEnemyDead=()=>{};settleAfterPower=async()=>{};board=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RYBGP'[(2*r+c)%5]));
  hand=[];drawPile=[];discardPile=[];lasting={};lastClear={};cardsPlayedThisTurn=0;transitioning=resolving=false;
  var play=(id,target)=>{const card=newCard(id);hand.push(card);return playCard(card,target);};`;
test('the workshop cards do what they say',async()=>{
  const run=game();
  run(fight+"sleep=async()=>{};");
  await run(`play('sparring')`);
  await run(`play('sparring')`);
  assert.equal(run('900-enemy.hp'),210,'70, then twice 70');
  await run(`play('hide_drum')`);
  assert.equal(run('pShield'),0,'not for itself');
  await run(`play('rune_blade')`);
  assert.equal(run('[900-enemy.hp,pShield].join()'),'380,12','one lasting card doubles it');
  run('lastClear={R:3,G:4,B:0}');
  await run(`play('harvest_feast')`);
  assert.equal(run('player.hp'),76);
  await run(`play('field_surgery')`);
  assert.equal(run('player.hp'),76+Math.round((run('player.maxHp')-76)*.45));
  // The last used card comes back, never Second Draft itself.
  await run(`play('second_draft')`);
  assert.equal(run('hand.map(card=>card.id).join()'),'field_surgery');
  run(`drawPile=[newCard('mend'),newCard('focus'),newCard('anchor')]`);
  await run(`play('trade_route')`);
  assert.equal(run('hand.length'),2,'one card out, two in');
  await run(`play('gem_cutter',{r:5,c:5,choice:'row'})`);
  assert.equal(run('new Set(board[5].slice(4,7).map(baseGem)).size'),1,'three in a row');
  await run(`play('warm_hearth')`);
  run('hand=[];drawPile=[newCard("mend"),newCard("mend"),newCard("mend")];startPlayerTurn();startPlayerTurn();startPlayerTurn()');
  assert.equal(run('hand.length'),2,'two turns');
  run(`profile.made.cards={fireball:1,mend:1,focus:1,iron_wall:1};enemy.hp=900`);
  await run(`play('collectors_pride')`);
  assert.equal(run('900-enemy.hp'),4*7);
  run('enemy.hp=900');
  await run(`play('call_to_arms')`);
  assert.equal(run('900-enemy.hp'),14*run('camp().workers.length'));
});

test('a building on the plot that is gone moves to a free one',()=>{
  const run=game();
  run(`Object.assign(camp().built,{workshop:1,farm:1});Object.assign(camp().plots,{farm:'scriptorium',workshop:'workshop'})`);
  assert.equal(run('[camp().plots.workshop,camp().plots.farm,camp().plots.hall].join()'),'lodge,scriptorium,hall');
});

test('a hero home brings the blueprints of cards only that hero can take along',()=>{
  const run=game();
  run('rich();worker();Object.assign(camp().built,{workshop:2,home_sentinel:1})');
  assert.equal(run(`[hasPlan('titan_slam'),hasPlan('great_heart'),hasPlan('blood_feast')].join()`),'true,false,false');
  assert.match(run(`make('titan_slam')`),/Titan Slam/);
  assert.equal(run(`[packable('sentinel').cards.length,packable('warlord').cards.length].join()`),'5,4');
});

test('ink makes a brought card better for good, and a found card only for the run',()=>{
  const saved={},run=game(saved);
  run(`camp();profile.made.cards={fireball:1};startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:madeList()});deck=deck.slice(0,1);deck.push(newCard('fireball'),newCard('hex'))`);
  assert.equal(run('deck.map(inkPrice).join()'),'1,1,1');
  run(`bag=Array(3).fill('ink');deck.forEach(addInk)`);
  assert.equal(run(`[deck.map(card=>card.rank).join(''),madeRank('fireball'),madeRank('hex')].join()`),'222,2,0');
  // The next ranks take 2 and 4, and ink that is not enough waits in the card.
  run(`bag=['ink'];addInk(deck[0])`);
  assert.equal(run(`[deck[0].rank,madeCards().ink.fireball,inkLeft(deck[0])].join()`),'2,1,1');
  run('saveRun();forgetRun()');
  const later=game(saved);
  later(`startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:madeList()})`);
  assert.equal(later('[deck.length,deck[0].rank,inkLeft(deck[0])].join()'),'4,2,1');
  later(`bag=Array(9).fill('ink');addInk(deck[0]);addInk(deck[0])`);
  assert.equal(later(`[madeRank('fireball'),bag.length].join()`),'4,4');
});

test('the workshop and ink work on the same card without losing anything',()=>{
  const run=game();
  run(`rich();worker();camp().built.workshop=3;profile.made.cards={fireball:1};startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:madeList()})`);
  run(`make('fireball')`);
  assert.equal(run(`[madeRank('fireball'),deck[0].rank].join()`),'2,2','the copy on the run too');
  // Ink is faster than the worker: the materials come back, and only once.
  run('Math.random=()=>0');
  const paper=run('camp().paper');
  run(`camp().workers.find(({name})=>name==='Mora').energy=9;startCardWork(cardWork('fireball'),camp().workers.find(({name})=>name==='Mora').id)`);
  assert.ok(run('camp().paper')<paper);
  run(`bag=Array(2).fill('ink');addInk(deck[0])`);
  assert.match(run('steps(9)'),/kept the materials/);
  assert.equal(run(`[madeRank('fireball'),camp().paper].join()`),`3,${paper}`);
});

test('the binder knows which cards the player has met',()=>{
  const run=game();
  run('camp()');
  assert.equal(run(`['heavy_strike','shield_bash','mend','hex','stir','ambush'].filter(isMet).join()`),'heavy_strike,mend');
  run(`startGame('warlord',1,'7KQ3XC');saveRun();offerCard({card:newCard('hex')})`);
  assert.equal(run(`['mend','hex','haste'].filter(isMet).join()`),'mend,hex');
  run(`profile.career={stats:{},done:['cards100']};learnPlan('haste')`);
  assert.equal(run(`['haste','stir','avalanche'].filter(isMet).join()`),'haste,stir');
  run('delete profile.made.seen;delete profile.made.ink');
  assert.equal(run(`[isMet('hex'),isMet('haste')].join()`),'false,true','a save from before the binder');
  // Every card has exactly one place in it.
  assert.equal(run(`Object.values(CARDS).filter(card=>PLACES_OF_CARDS.filter(([,,,fits])=>fits(card)).length!==1).length`),0);
});
