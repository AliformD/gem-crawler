'use strict';
// ═══════════════════════════════════════════════════════
//  DEV MODE
// ═══════════════════════════════════════════════════════
// Dev mode has its own save, so nothing in here can change a real one.
const devMenu=menuElement('dev-menu');
let devHero='warlord',devWorld=1,devRow=1,devLevel=1;

menuElement('dev-mode').onchange=event=>{
  openProfile(activeSlot,event.target.checked);
  if(devMode&&profile.openAll===undefined){
    profile.openAll=true;
    saveMeta();
  }
  updateClassCards();
};

function devButton(label,action,kind=''){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.className=kind;
  button.onclick=action;
  return button;
}
function devSelect(label,options,value,change){
  const row=document.createElement('label');
  row.textContent=label;
  const select=document.createElement('select');
  for(const [key,name] of options)select.add(new Option(name,key,false,String(key)===String(value)));
  select.onchange=()=>change(select.value);
  row.append(select);
  return row;
}
const numbers=(count,name)=>Array.from({length:count},(_,i)=>[i+1,`${name} ${i+1}`]);

function showDevMenu(){
  const list=menuElement('dev-options');
  const redraw=()=>{
    // Drawing again replaces the buttons. The keyboard and the controller stay on the same one.
    const name=padName(document.activeElement);
    saveMeta();
    updateClassCards();
    showDevMenu();
    [...list.querySelectorAll('button')].find(button=>padName(button)===name&&!button.disabled)?.focus({preventScroll:true});
  };
  list.replaceChildren();

  // The whole test save goes back to the state a new player sees.
  list.append(devButton('🔄 Reset to a brand-new player',()=>{
    profile=freshProfile();
    profile.openAll=false;
    classKey=devHero='warlord';
    devWorld=devRow=devLevel=1;
    redraw();
  },'main'));

  const open=document.createElement('label');
  open.innerHTML='All heroes and worlds open <input type="checkbox">';
  open.lastElementChild.checked=everythingOpen();
  open.lastElementChild.onchange=event=>{profile.openAll=event.target.checked;redraw();};
  list.append(open);

  list.append(
    devSelect('Hero',Object.entries(CLASSES).map(([key,hero])=>[key,hero.name]),devHero,value=>{devHero=value;redraw();}),
    devSelect('World',numbers(LAST_WORLD,'World'),devWorld,value=>{devWorld=Number(value);}),
    devSelect('Start on row',numbers(BOSS_ROW+1,'Row'),devRow,value=>{devRow=Number(value);}),
    devSelect('Start at level',numbers(20,'Level'),devLevel,value=>{devLevel=Number(value);})
  );

  const hero=loadMeta(devHero);
  const title=document.createElement('h3');
  title.textContent=`${CLASSES[devHero].name} upgrades`;
  list.append(title);
  for(const upgrade of upgradesFor(devHero)){
    const row=document.createElement('div');
    row.className='dev-step';
    const level=hero.upg[upgrade.id]||0;
    const set=amount=>{hero.upg[upgrade.id]=Math.max(0,amount);redraw();};
    const name=document.createElement('span');
    name.textContent=`${upgrade.icon} ${upgrade.name}`;
    const minus=devButton('−',()=>set(level-1)),plus=devButton('+',()=>set(level+1));
    minus.setAttribute('aria-label',`Lower ${upgrade.name}`);
    plus.setAttribute('aria-label',`Raise ${upgrade.name}`);
    const count=document.createElement('b');
    count.textContent=level;
    row.append(name,minus,count,plus);
    list.append(row);
  }
  list.append(
    devButton(`💎 Add 500 shards (has ${hero.shards})`,()=>{hero.shards+=500;redraw();}),
    ...devVillage(redraw),
    devButton('▶ Start test run',()=>{devMenu.close();startTestRun();},'main')
  );
  if(!devMenu.open)devMenu.showModal();
}

function startTestRun(){
  profile.openAll=true;
  startGame(devHero,devWorld);
  // Pretend the lower rows are done, along one real path.
  let node=null;
  while((node?.layer??-1)<devRow-2){
    node=pickOne(reachableNodes());
    node.completed=node.rewardClaimed=true;
    completedNodes.add(node.id);
    currentNodeId=node.id;
    floor=node.layer+1;
  }
  while(player.level<devLevel){
    player.xp=player.xpNext;
    checkLevelUp();
  }
  player.hp=player.maxHp;
  showMapScreen();
  if(pendingSkillTiers.length)showNextSkillTier();
}

// ── DURING A RUN ─────────────────────────────────────
function inFight(){
  return menuElement('screen-game').classList.contains('active')
    &&menuElement('overlay').style.display==='none'&&!transitioning;
}
const DEV_ACTIONS=[
  ['⚔️ Win this fight',()=>{
    if(!inFight())return;
    enemy.hp=0;
    checkEnemyDead();
  }],
  ['❤️ Full health and mana',()=>{player.hp=player.maxHp;player.mp=player.maxMp;}],
  ['🪙 +100 gold',()=>{player.gold+=100;}],
  ['⬆️ Level up',()=>{player.xp=player.xpNext;checkLevelUp();}],
  ['🃏 Random card',()=>{deck.push(...randomCards(1));}],
  ['🃏 All achievement cards (deck)',()=>{deck.push(...Object.keys(EARNED_CARDS).map(id=>newCard(id)));}],
  ['🃏 All boss cards (deck)',()=>{deck.push(...Object.values(CARDS).filter(card=>card.boss).map(({id})=>newCard(id)));}],
  ['🎒 One of every item',()=>{bag=Object.keys(ITEMS);}],
  ['⛺ Move the village forward',()=>{advanceVillage();}],
  ['👷 Fill all worker spots',()=>{fillWorkers();}],
  ['📦 Village supplies',()=>{devSupplies();}],
  ['👷 New worker',()=>{hire(camp(),newWorker(1));}],
  ['☠️ A worker dies',()=>{const [worker]=camp().workers.slice(-1);if(camp().workers.length>1){takeBack(worker.id);if(!postOf(worker.id))bury(worker,{type:'den',slot:0,foe:'vampire'});renderCamp();tellDeaths();}}],
  ...(trophiesPainted?[['🏛️ Boss monuments',()=>{profile.trophies=Object.fromEntries(Object.values(WORLDS).map(({boss},i)=>[boss.id,{hero:Object.keys(CLASSES)[i%6],at:Date.now()}]));saveMeta();}]]:[]),
  ['⏩ Village time',()=>{campNews=campStep();}],
  ['🎯 Learn a board power',()=>{if(unlearned().length)learnPower();}],
  ['✨ Learn hero gems',()=>{learnHeroPower();}],
  ['💪 Random relic',()=>{
    const relic=pickOne(allRelics().filter(item=>!relics.some(owned=>owned.id===item.id)));
    if(relic)equipRelic(relic);
  }],
  ['💎 +50 shards',()=>{gcMeta.shards+=50;}]
];
for(const [label,action] of DEV_ACTIONS){
  menuElement('dev-tools').append(devButton(label,()=>{
    action();
    closeGameMenu();
    if(inFight())updateUI();
    const onMap=menuElement('screen-map').classList.contains('active');
    if(onMap){
      if(pendingSkillTiers.length)showNextSkillTier();
      else showMapScreen();
    }else if(overlayMode==='shop')showShopScreen();
    else if(menuElement('overlay').style.display==='flex')renderHeroPanel(menuElement('ov-hero'));
  }));
}
