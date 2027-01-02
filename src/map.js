'use strict';
// ═══════════════════════════════════════════════════════
//  MAP SYSTEM
// ═══════════════════════════════════════════════════════
const MAP_COLUMNS=5;
const MAP_PATHS=5;
const MIN_FORKS=3;    // every way up offers at least this many choices of road
const REST_ROW=13;    // everyone can rest once right before the boss
const BOSS_ROW=14;
const FIRST_HARD_ROW=4;
const MIDDLE_ROWS=[5,9];     // campfires show up most often between these rows
const MAX_EARLY_FIRES=2;     // on any one road, not counting the row before the boss
let world=1;

function pickOne(items,roll=chance){
  return items[Math.floor(roll()*items.length)];
}

// Each path starts on the bottom row and climbs one row at a time, moving at
// most one column sideways. Paths may join and split, but never cross.
function drawPaths(){
  const rows=Array.from({length:BOSS_ROW},()=>new Map());
  const visit=(row,column)=>{
    if(!rows[row].has(column))rows[row].set(column,new Set());
    return rows[row].get(column);
  };
  let firstStart;
  for(let path=0;path<MAP_PATHS;path++){
    let column=Math.floor(chance()*MAP_COLUMNS);
    // The first choice should always be a real choice.
    if(path===1&&column===firstStart)column=(column+1)%MAP_COLUMNS;
    firstStart??=column;
    for(let row=0;row<BOSS_ROW;row++){
      const exits=visit(row,column);
      if(row===REST_ROW)break;
      let next=column+Math.floor(chance()*3)-1;
      next=Math.max(0,Math.min(MAP_COLUMNS-1,next));
      if(next!==column&&rows[row].get(next)?.has(column))next=column;
      exits.add(next);
      column=next;
    }
  }
  return rows;
}

// The fewest forks a player can meet on any way up from one starting square.
function fewestForks(rows,column){
  let best=new Map([[column,0]]);
  for(let row=0;row<REST_ROW;row++){
    const next=new Map();
    for(const [from,forks] of best){
      const exits=rows[row].get(from);
      const total=forks+(exits.size>1?1:0);
      for(const to of exits)next.set(to,Math.min(total,next.get(to)??Infinity));
    }
    best=next;
  }
  return Math.min(...best.values());
}

// Long quiet stretches are fine, but no start may lock the player into one road.
function drawFairPaths(){
  let rows;
  do rows=drawPaths();
  while([...rows[0].keys()].some(column=>fewestForks(rows,column)<MIN_FORKS));
  return rows;
}

// firesBefore is the most campfires any road to this square has passed.
function pickNodeType(row,parentTypes,firesBefore){
  if(row===0)return 'basic';
  if(row===REST_ROW)return 'rest';
  const choices=[['basic',45],['mystery',18]];
  const breathers=[];
  if(row>=2)breathers.push(['shop',9]);   // there is no gold to spend before this
  if(row>=FIRST_HARD_ROW){
    breathers.push(['elite',17]);
    const middle=row>=MIDDLE_ROWS[0]&&row<=MIDDLE_ROWS[1];
    if(row!==REST_ROW-1&&firesBefore<MAX_EARLY_FIRES)breathers.push(['rest',middle?28:8]);
  }
  // Never offer two elites, two shops or two campsites back to back.
  for(const choice of breathers)if(!parentTypes.has(choice[0]))choices.push(choice);
  let roll=chance()*choices.reduce((sum,[,weight])=>sum+weight,0);
  for(const [type,weight] of choices){
    roll-=weight;
    if(roll<0)return type;
  }
  return 'basic';
}

// Every start needs a road with a campfire on it before the last row.
function everyStartHasFire(nodes){
  const warm=new Set();
  for(const node of nodes.slice().reverse()){
    if(node.layer<REST_ROW&&(node.type==='rest'||node.edges.some(id=>warm.has(id))))warm.add(node.id);
  }
  return nodes.every(node=>node.layer>0||warm.has(node.id));
}

function generateMap(){
  let nodes;
  do nodes=drawMap();
  while(!everyStartHasFire(nodes));
  placeFoes(nodes);
  mapData={nodes};
}

// ── WHO STANDS WHERE ─────────────────────────────────
// Two fights of one kind should not have the same foe when a player can meet
// both, or has to choose between them. This says how bad it would be.
const SAME_ROAD=4;       // on one road, and more when they are close together
const SAME_CHOICE=12;    // side by side at a fork
const SAME_AREA=3;       // near each other on the map
const SAME_MAP=.3;       // anywhere, so every foe gets its turn
function clash(a,b,roads,forks){
  const [low,high]=a.layer<b.layer?[a,b]:[b,a];
  const rows=high.layer-low.layer;
  return SAME_MAP+
    (roads[low.id].has(high.id)?SAME_ROAD*(1+3/rows):0)+
    (forks.has(low.id+','+high.id)||forks.has(high.id+','+low.id)?SAME_CHOICE:0)+
    (rows<=1&&Math.abs(a.slot-b.slot)<=2?SAME_AREA:0);
}
// Gives every fight a foe, then goes over the map again to trade the ones that clash.
function placeFoes(nodes){
  const roads=[];   // by square: every square that can still be reached from it
  for(const node of nodes.slice().reverse())roads[node.id]=new Set(node.edges.flatMap(id=>[id,...roads[id]]));
  const forks=new Set();
  const choices=[nodes.filter(node=>!node.layer).map(node=>node.id),...nodes.map(node=>node.edges)];
  for(const ids of choices)for(const one of ids)for(const other of ids)if(one<other)forks.add(one+','+other);
  // Show the actual opponent and stats before committing to a path.
  for(const type of ['basic','elite']){
    const fights=nodes.filter(node=>node.type===type);
    const pool=encounterPool(type);
    const clashes=fights.map(node=>fights.filter(other=>other!==node).map(other=>[other,clash(node,other,roads,forks)]));
    for(let round=0;round<4;round++)fights.forEach((node,index)=>{
      const cost=new Map(pool.map(foe=>[foe,0]));
      for(const [other,amount] of clashes[index])if(other.foe)cost.set(other.foe,cost.get(other.foe)+amount);
      const least=Math.min(...cost.values());
      node.foe=pickOne(pool.filter(foe=>cost.get(foe)-least<1e-9));
    });
  }
  const boss=nodes.at(-1);
  boss.foe=bossForWorld(world);
  for(const node of nodes)if(node.foe)node.enemyId=node.foe.id;
}

function drawMap(){
  const nodes=[];
  const fires=[];   // by square: the most campfires on any road up to and including it
  function addNode(type,layer,slot){
    const node={id:nodes.length,type,layer,slot,edges:[],completed:false};
    nodes.push(node);
    return node;
  }
  const rows=drawFairPaths();
  rows.forEach((columns,row)=>{
    for(const column of [...columns.keys()].sort()){
      const parents=nodes.filter(n=>n.layer===row-1&&rows[row-1].get(n.slot).has(column));
      const firesBefore=Math.max(0,...parents.map(n=>fires[n.id]));
      const type=pickNodeType(row,new Set(parents.map(n=>n.type)),firesBefore);
      const node=addNode(type,row,column);
      fires[node.id]=firesBefore+(type==='rest'?1:0);
      for(const parent of parents)parent.edges.push(node.id);
    }
  });
  const boss=addNode('boss',BOSS_ROW,Math.floor(MAP_COLUMNS/2));
  for(const node of nodes)if(node.layer===REST_ROW)node.edges.push(boss.id);
  return nodes;
}

// ── A LOOK AT THE MAP FROM THE SHOP ──────────────────
// Nothing can be walked to or used, and the shop is still there afterwards.
let peeking=false;
function setPeeking(on){
  peeking=on;
  const screen=id=>document.getElementById('screen-'+id).classList;
  screen('map').toggle('peek',on);
  screen('map').toggle('active',on);
  screen('game').toggle('active',!on);
}
function peekMap(){
  document.getElementById('overlay').style.display='none';
  setPeeking(true);
  renderMap();
  document.getElementById('map-back').focus({preventScroll:true});
}
function endPeek(){
  if(!peeking)return;
  setPeeking(false);
  document.getElementById('map-tooltip').style.display='none';
  showShopScreen();
  document.getElementById('shop-map').focus?.();
}

function showMapScreen(){
  document.getElementById('screen-game').classList.remove('active');
  document.getElementById('overlay').style.display='none';
  document.getElementById('screen-map').classList.add('active');
  overlayMode='';
  if(!daily)freely(campArrive);
  openDice(`road ${currentNodeId}`);
  saveRun();
  renderMap();
  if(typeof tellDeaths==='function')tellDeaths();
}

// Tooltip descriptions for each map node type
const NODE_MECHANIC_TIPS={
  Standard: 'No special tricks.',
  Berserker: 'Goes berserk during long fights.',
  Armored:   '🛡️ Has an armor shield that absorbs damage first.',
  Caster:    '🔵 Protected by a color shield — match that gem type to break it.',
  Toxic:     '☠️ Poisons you on each attack. Green gems cure stacks.',
  Drainer:   '🐟 Every second hit halves your mana.',
  Healer:    '🗿 Heals itself every 2 turns without a big match — keep pressure on!',
  Petrifier: '⛰️ Converts gems to stones every 2 turns. Use Smash Stone to clear them.',
};
const NODE_LOOKS={
  basic:{name:'Enemy',icon:'⚔️',color:'#e84545'},
  elite:{name:'Strong enemy',icon:'💀',color:'#b06ef3'},
  rest:{name:'Campsite',icon:'🔥',color:'#4ecb71',tip:'Rest, train, or make a card stronger.'},
  shop:{name:'Shop',icon:'🛒',color:'#f5c842',tip:'Buy cards, relics and board powers. Sell cards you don\'t want.'},
  mystery:{name:'Mystery',icon:'❓',color:'#4a9eff',tip:'Anything could be here. You choose what to risk.'},
  boss:{name:'Boss',icon:'👑',color:'#ff9f43'}
};
function foeTip(foe){
  return foe.tip||NODE_MECHANIC_TIPS[foe.type]||'';
}
function getNodeTooltip(n){
  const look=NODE_LOOKS[n.type];
  const status=n.completed?'<span style="color:#7fae6d">✓ Completed</span>':'';
  if(!n.foe)return `<b style="color:${look.color}">${look.name}</b> ${status}<br>${look.tip}`;
  const foe=n.foe;
  const {hp,atk}=encounterStats(foe,n.type,n.layer);
  const tip=foeTip(foe);
  return `<b style="color:${look.color}">${foe.name}</b> <small>${look.name}</small> ${status}<br>${hp} HP · ${attackPart(atk)} ATK ${attackRate(foe)}<br>${foe.gold} gold · ${foe.xp} XP<br>${tip}${RARE_CARDS[foe.id]&&!foe.isBoss?`<br>Rare drop: ${CARDS[RARE_CARDS[foe.id]].name}`:''}`;
}

// A Trail Rope reaches everything on the next row.
const nextRow=()=>currentNodeId===null?[]:mapData.nodes.filter(node=>node.layer===mapData.nodes[currentNodeId].layer+1);
const ropeHelps=()=>!roped&&!!mapData&&nextRow().length>reachableNodes().length;
function reachableNodes(){
  if(roped&&nextRow().length)return nextRow();
  if(currentNodeId===null)return mapData.nodes.filter(n=>n.layer===0);
  return mapData.nodes[currentNodeId].edges.map(id=>mapData.nodes[id]);
}

function svgPart(name,attributes){
  const part=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [key,value] of Object.entries(attributes))part.setAttribute(key,value);
  return part;
}

// The map climbs from the bottom row to the boss at the top.
const MAP_SIZE={width:440,step:78,edge:62,bossGap:26};   // bossGap keeps the big boss picture off the last row
const MAP_HEIGHT=2*MAP_SIZE.edge+MAP_SIZE.bossGap+BOSS_ROW*MAP_SIZE.step;
function nodePosition(node){
  const {width,step,edge,bossGap}=MAP_SIZE;
  // Shift rows and columns a little so the paths look less like a grid.
  const wobble=node.type==='boss'?0:((node.layer*7+node.slot*5)%5-2)*6;
  return {
    x:edge+node.slot*(width-2*edge)/(MAP_COLUMNS-1)+wobble,
    y:edge+(BOSS_ROW-node.layer)*step+(node.type==='boss'?0:bossGap)
  };
}

function showNodeTip(node,event){
  const tip=document.getElementById('map-tooltip');
  tip.innerHTML=getNodeTooltip(node);
  tip.style.display='block';
  // Keep the whole box on screen near the right and bottom edges.
  const {x,y}=pointOnPage(event);
  tip.style.left=Math.max(4,Math.min(x+14,viewWidth()-tip.offsetWidth-4))+'px';
  tip.style.top=Math.max(4,Math.min(y-10,viewHeight()-tip.offsetHeight-4))+'px';
  return tip;
}

// The same facts for a touch screen, on a panel that stays until it is closed.
function showNodePanel(node,available){
  const look=NODE_LOOKS[node.type],{foe}=node,panel=document.getElementById('map-look');
  const rare=foe&&!foe.isBoss&&RARE_CARDS[foe.id];
  let facts=`<p>${look.tip}</p>`;
  if(foe){
    const {hp,atk}=encounterStats(foe,node.type,node.layer);
    facts=`<p class="boss-facts"><span>${art('health')} ${hp} health</span><span>${art('sign_foe')} ${attackPart(atk)} damage</span><span>${art('time')} ${attackRate(foe)}</span></p>
      <p>${foeTip(foe)||'No special tricks.'}</p>
      <p class="look-pays">${art('gold')} ${foe.gold} gold · ${art('xp')} ${foe.xp} XP${rare?`<br>Rare drop: ${CARDS[rare].name}`:''}</p>`;
  }
  const state=node.completed?'Done':available?'':'Not on your road yet';
  panel.style.setProperty('--tone',look.color);
  panel.innerHTML=`<button type="button" class="look-shut" aria-label="Close">✕</button>
    ${foe?foeFace(foe):`<span class="stop-badge">${art(node.type)}</span>`}
    <div class="look-facts"><small>${foe?look.name:`Row ${node.layer+1}`}</small><h3>${foe?foe.name:look.name}</h3>${facts}</div>
    ${available&&!peeking?`<button type="button" id="map-go">${foe?'Fight':'Go in'}</button>`:state?`<p class="look-state">${state}</p>`:''}`;
  panel.querySelector('.look-shut').onclick=hideNodePanel;
  if(available&&!peeking)panel.querySelector('#map-go').onclick=()=>travelToNode(node.id);
  panel.hidden=false;
  for(const other of document.querySelectorAll('.map-node.looked'))other.classList.remove('looked');
  document.querySelector(`.map-node[data-node="${node.id}"]`)?.classList.add('looked');
}
function hideNodePanel(){
  document.getElementById('map-look').hidden=true;
  document.querySelector('.map-node.looked')?.classList.remove('looked');
}

// Enemies show their portrait, every other stop shows a badge.
function drawNode(node,available){
  const look=NODE_LOOKS[node.type];
  const {x,y}=nodePosition(node);
  const place=document.createElement('button');
  place.className='map-node '+node.type;
  place.dataset.node=node.id;
  if(available)place.classList.add('open');
  if(node.completed)place.classList.add('done');
  if(node.id===currentNodeId)place.classList.add('here');
  place.style.left=x/MAP_SIZE.width*100+'%';
  place.style.top=y/MAP_HEIGHT*100+'%';
  place.style.setProperty('--tone',look.color);
  place.innerHTML=(node.foe?foeFace(node.foe):`<span class="stop-badge">${art(node.type)}</span>`)+
    (node.type==='elite'||node.type==='boss'?`<i aria-hidden="true">${art(node.type)}</i>`:'')+
    (node.id===currentNodeId?`<b class="you" aria-hidden="true">${art(classKey)}</b>`:'');
  place.setAttribute('aria-label',`${look.name}${node.foe?', '+node.foe.name:''}, row ${node.layer+1}, path ${node.slot+1}`);
  place.setAttribute('aria-disabled',String(!available));
  if(!available)place.tabIndex=-1;
  // A finger can't hover, so there a tap opens a panel with a button to go.
  let touch=false;
  place.onclick=()=>{
    if(touch||peeking)showNodePanel(node,available);
    else if(available)travelToNode(node.id);
  };
  const hide=()=>{document.getElementById('map-tooltip').style.display='none';};
  place.onmouseenter=place.onmousemove=event=>{if(!touch)showNodeTip(node,event);};
  place.onmouseleave=place.onblur=hide;
  place.onfocus=()=>{
    const box=place.getBoundingClientRect();
    if(place.matches(':focus-visible')||document.documentElement.classList.contains('controller'))showNodeTip(node,{clientX:box.right,clientY:box.top});
  };
  place.onpointerdown=event=>{touch=event.pointerType==='touch';};
  return place;
}

function renderMapSides(region){
  renderHeroPanel(document.getElementById('map-hero'));
  const {art:look,name,tip}=heroHabit(true);
  const passive=kitTile({id:look,name,desc:tip},'passive');
  const powers=[...bpUnlocked].map(id=>kitTile(BP_DATA[id],'power'));
  const owned=relics.map(relic=>kitTile(relic,'relic'));
  const talents=learnedTalents().map(talent=>kitTile(talent,'talent'));
  document.getElementById('map-kit').innerHTML=`<div class="kit-pair"><div><h3>Passive</h3><div class="kit-row">${passive}</div></div>
    <div><h3>Board powers</h3><div class="kit-row">${powers.join('')}</div></div></div>
    <h3>Relics</h3><div class="kit-row">${owned.join('')||'<small>None yet</small>'}</div>
    <h3>Talents</h3><div class="kit-row">${talents.join('')||`<small>First one at level ${TALENT_LEVELS[0]}</small>`}</div>`;
  document.getElementById('map-deck').innerHTML=`${art('deck')} Cards · ${classCards.length+deck.length}`;
  document.getElementById('map-binder').innerHTML=`${art('page')} Card Binder`;
  renderBag(document.getElementById('map-bag'));
  // The same number as in the group Free of the worker list.
  const idle=camp().workers.filter(worker=>workerMood(worker)==='free').length;
  document.getElementById('map-camp').hidden=!!daily;
  document.getElementById('map-camp').innerHTML=`${art('camp')} Village${idle?` <b>${idle} free</b>`:''}`;
  const boss=mapData.nodes.at(-1);
  const {hp,atk}=encounterStats(boss.foe,'boss',BOSS_ROW);
  const next=currentNodeId===null?0:mapData.nodes[currentNodeId].layer+1;
  document.getElementById('map-boss').innerHTML=`${foeFace(boss.foe)}<div><small>Boss of ${region.name}</small><h3>${boss.foe.name}</h3>
    <p class="boss-facts"><span>${art('health')} ${hp}</span><span>${art('sign_foe')} ${attackPart(atk)}</span><span>${art('time')} ${attackRate(boss.foe)}</span></p>
    <p>${foeTip(boss.foe)}</p><p class="rows-left">${BOSS_ROW-next?`${BOSS_ROW-next} rows to go`:'The boss is next!'}</p></div>`;
}

function renderMap(){
  if(!mapData)return;
  const region=WORLDS[world];
  hideNodePanel();
  document.getElementById('screen-map').dataset.cave=region.cave;
  document.getElementById('world-title').textContent=region.name;
  document.getElementById('world-summary').textContent=daily?`Daily run · ${dayName(daily)}`:'';
  renderMapSides(region);
  const container=document.getElementById('map-graph');
  container.innerHTML='';
  const svg=svgPart('svg',{viewBox:`0 0 ${MAP_SIZE.width} ${MAP_HEIGHT}`,'aria-hidden':'true'});
  const reachable=new Set(reachableNodes());
  for(const node of mapData.nodes){
    const from=nodePosition(node);
    for(const id of node.edges){
      const next=mapData.nodes[id];
      const to=nodePosition(next);
      const middle=(from.y+to.y)/2;
      const line=svgPart('path',{d:`M${from.x} ${from.y}C${from.x} ${middle} ${to.x} ${middle} ${to.x} ${to.y}`});
      if(node.completed&&next.completed)line.classList.add('walked');
      else if(node.id===currentNodeId)line.classList.add('open');
      svg.append(line);
    }
  }
  container.append(svg);
  let nextStop;
  for(const node of mapData.nodes){
    const part=drawNode(node,reachable.has(node));
    if(reachable.has(node))nextStop??=part;
    container.append(part);
  }
  nextStop?.scrollIntoView({block:'center'});
}

function travelToNode(id){
  const node=mapData.nodes.find(n=>n.id===id);
  if(!node)return;

  // ── CRITICAL: fully reset all lock/state flags before starting a new node ──
  // These must be cleared FIRST or the new fight starts with the game locked.
  resolving=false;
  transitioning=false;
  movesLeft=3;
  selected=null;
  combo=0;
  clearTimeout(stuckTimer);

  const unlockBtn=document.getElementById('unlock-btn');
  if(unlockBtn)unlockBtn.style.display='none';

  document.getElementById('map-tooltip').style.display='none';
  currentNodeId=id;
  roped=false;
  newInBag.clear();
  openDice(`stop ${id}`);
  currentMapDepth=node.layer;
  document.getElementById('screen-map').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  globalThis.scrollTo?.(0,0);   // the map may be scrolled far down
  floor=currentMapDepth+1;
  if(floor>=UNLOCK_ROW)unlockHero('sentinel');

  if(node.type==='shop'||node.type==='rest'||node.type==='mystery'){
    node.completed=true;completedNodes.add(id);
    if(node.type==='shop')showShopScreen();
    else showStopScreen();
  } else {
    poisonStacks=0;playerPoison=0;manaDrainTurns=0;playerHitsThisFight=0;
    deletePurgeAvail=1;purgeRest=0;bpCharges=freshCharges();frenzyStored=0;
    baState={mode:null,extSrc:null};
    // Shields are earned fresh each fight, but a Sentinel keeps half.
    pShield=classKey==='sentinel'?Math.floor(pShield/2):0;

    spellChainBonus=false;
    rerollAvail=true;
    goldArmorAvail=skillsTaken.has('m_goldarmor')?PACE:0;
    colossusNoHitTurns=0;
    activateConsumables();
    if(skillsTaken.has('a_mpbonus'))player.mp=player.maxMp;
    if(relics.some(r=>r.id==='bastion'))talentShield(12);
    talentShield(plateShield());
    if(relics.some(r=>r.id==='spring'))player.mp=Math.min(player.maxMp,player.mp+8);
    spawnEnemy(node.type, node.layer, node.enemyId||null);
    if(typeof showScene==='function'){showScene();clearEnd();}
    buildBoard();
    const before=foeShow('photo');
    startFightPerks();
    enemy.onStart?.();startFightCards();renderAll();buildBPList();
    foeShow('changes',before,{delay:300});
    const label=node.type==='boss'?'👑 BOSS FIGHT':node.type==='elite'?'⚠️ Elite Fight':'⚔️ Fight begins!';
    addLog(`${label} Row ${floor}: ${enemy.name}, ${enemy.maxHp} HP`,'sys');
    hurtBefore=runStats.hurt||0;
    setTurn('your');
    restartHint();
    foeShow('talk','start');
  }
}

function genMysteryBag(){
  const cost=3+Math.floor(chance()*10);
  const minPrize=Math.ceil(cost*1.8);
  const maxPrize=cost*6;
  const prize=minPrize+Math.floor(chance()*(maxPrize-minPrize+1));
  const winProb=Math.min(0.75,(cost/prize)*0.85);
  return{cost,prize,winProb};
}

const expeditionRelics=[
  {id:'bastion',icon:'🏰',name:'Gatekeeper',desc:'Start each battle with 12 shield.',cost:66},
  {id:'spring',icon:'🪬',name:'Spring Charm',desc:'Recover 8 mana on entering each battle.',cost:55},
  {id:'bounty',art:'bounty_relic',icon:'📜',name:'Bounty Seal',desc:'Earn 15 extra gold per elite or boss slain.',cost:45},
  {id:'sleeve',icon:'🧤',name:'Loaded Sleeve',desc:'Start each fight with 1 more card.',cost:48},
  {id:'scholar',icon:'📕',name:'Field Journal',desc:'Earn 12 extra XP after every victory.',cost:52}
];

const POWER_PRICE={extend:95,recolor:80,smash:70,inject:80,delete:95,detonate:80,gravity:80};
const HIRE_PRICE=150;
const SHOP_SIZE=5;
const SALE_CUT=.35;
const shopDiscount=()=>skillsTaken.has('m_credit')?4:0;
// Every kind of offer. Each returns an item, or nothing when it has none left.
const SHOP_OFFERS={
  relic:()=>{
    const owned=new Set(relics.map(relic=>relic.id));
    const [relic]=shuffle(allRelics().filter(item=>!owned.has(item.id)));
    return relic&&{...relic,tone:'relic',look:'relic',tag:'Relic',cost:Math.ceil(relic.cost*1.2)-shopDiscount(),grant:()=>equipRelic(relic)};
  },
  supply:()=>{
    const [item]=shuffle(CONSUMABLE_POOL.filter(item=>!pendingConsumables[item.flag]&&!(item.id==='mpot'&&player.mp===player.maxMp)));
    return item&&{...item,tone:'supply',look:'pouch',tag:'Next fight',grant:()=>useConsumable(item)};
  },
  healing:()=>bagOffer(player.maxHp-player.hp>25?'hpot':'tonic'),
  trick:()=>bagOffer(pickOne(['storm_vial','smoke','spark_dust',pickOne(Object.keys(ELIXIRS)),pickOne(Object.keys(ELIXIRS))])),
  ink:()=>bagOffer('ink'),
  card:()=>{
    const [card]=randomCards(1);
    // Now and then a card comes with a rank already on it.
    if(chance()<.2)card.rank=2;
    const {name,rarity}=CARDS[card.id];
    return {card,name,cost:CARD_PRICE[rarity]+(card.rank-1)*18-shopDiscount(),grant:()=>{deck.push(card);}};
  },
  pack:()=>({id:'pack',icon:'🎴',tone:'card',look:'pack',name:'Card Pack',tag:'Surprise',cost:38,desc:'Get 2 random cards.',
    grant:()=>{
      const cards=randomCards(2,[1,1,2,2,3]);
      deck.push(...cards);
      addLog(`🎴 ${joinText(cards)}`,'xp');
      return {cards};
    }}),
  // One lesson per shop, so a full set of powers takes some hunting.
  power:()=>{
    const [power]=shuffle(unlearned());
    return power&&{...BP_DATA[power],tone:'power',tag:'Board power',cost:POWER_PRICE[power],
      desc:BP_DATA[power].desc.replace(' (1 use)','')+'.',grant:()=>learnPower(power)};
  },
  hire:()=>isHeroUnlocked('merchant')||daily?null:{id:'hire',art:'merchant',icon:'💰',tone:'gold',look:'hero',hero:'merchant',name:'Hire the Merchant',tag:'New hero',cost:HIRE_PRICE,
    desc:'A new hero to play.',grant:()=>{unlockHero('merchant');}},
  worker:()=>{
    if(daily||camp().workers.length>=workerRoom())return null;
    const recruit=newWorker();
    return {id:'worker_hire',icon:'👷',tone:'gold',look:'worker',worker:recruit,name:recruit.name,tag:'Worker for hire',cost:35+15*skillList(recruit).reduce((sum,[,rank])=>sum+rank,0),
      desc:recruit.quirk?QUIRKS[recruit.quirk].name:'',grant:()=>{hire(camp(),recruit);return `${recruit.name} moved into your village.`;}};
  },
  gamble:()=>{
    const bet=genMysteryBag();
    return {id:'bag',icon:'🎲',tone:'gold',name:'Mystery Bag',tag:'Gamble',cost:bet.cost,
      desc:`${Math.round(bet.winProb*100)}% chance to win ${bet.prize} gold.`,
      grant:()=>{
        const won=chance()<bet.winProb;
        if(won)player.gold+=bet.prize;
        return won?`You won ${bet.prize} gold!`:'The bag was empty.';
      }};
  }
};
// How often each kind shows up. A shop has a card, then four different kinds.
const SHOP_WEIGHTS=[['relic',22],['healing',18],['ink',14],['supply',12],['card',14],['trick',12],['power',12],['pack',10],['hire',12],['gamble',7]];
function bagOffer(id){
  const item=ITEMS[id];
  return {...item,desc:item.desc(),tone:'supply',look:'pouch',tag:'For your bag',full:bag.length>=BAG_SIZE,grant:()=>{takeItem(id);}};
}
function shopStock(){
  const stock=[SHOP_OFFERS.card()];
  const kinds=[...SHOP_WEIGHTS,['worker',buildingLevel('market')&&!daily?26:10]];
  while(stock.length<SHOP_SIZE&&kinds.length){
    const kind=pickWeighted(kinds);
    kinds.splice(kinds.findIndex(([name])=>name===kind),1);
    const offer=SHOP_OFFERS[kind]();
    if(offer&&!stock.some(item=>item.card&&item.card.id===offer.card?.id))stock.push(offer);
  }
  if(homeHas('th_rebate'))for(const item of stock)item.cost=Math.ceil(item.cost*(1-REBATE));
  // One thing is on sale each visit.
  const deal=pickOne(stock.filter(item=>item.id!=='hire'));
  deal.cost=Math.ceil(deal.cost*(1-SALE_CUT));
  deal.tag=[deal.tag,'On sale'].filter(Boolean).join(' · ');
  return stock;
}

// The pack is torn open on a screen of its own. Continue leads back to the shop.
function showPack(cards){
  openScreen({mode:'pack',scene:'shop',title:'Card Pack',text:joinText(cards),button:'Continue'});
  revealCards(cards,'pack');
  document.getElementById('ov-btn').focus?.();
}
function showShopScreen(news=''){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  // Buying one item must not reroll the rest of the shop.
  node.stock??=shopStock();
  const grid=openScreen({mode:'shop',title:'Shop',button:'Leave Shop',text:node.stock.length?news:'Sold out'});
  for(const item of node.stock){
    const card=offerCard(item);
    if(item.full&&bag.length>=BAG_SIZE)card.disabled=true;
    if(!card.disabled)card.onclick=()=>{
      if(overlayMode!=='shop'||!node.stock.includes(item)||player.gold<item.cost)return;
      player.gold-=item.cost;
      node.stock.splice(node.stock.indexOf(item),1);
      const result=item.grant();
      playSound('gold');
      addLog(`Bought ${item.name} for ${item.cost} gold.`,'gold');
      updateUI();
      if(result?.cards)showPack(result.cards);
      else showShopScreen(typeof result==='string'?result:`You bought ${item.name}.`);
    };
    grid.appendChild(card);
  }
  const look=document.createElement('button');
  look.className='pause-button';
  look.id='shop-map';
  look.innerHTML=`${art('map')} Look at the map`;
  look.onclick=peekMap;
  const loose=deck.filter(card=>!card.mine).length;
  const sell=document.createElement('button');
  sell.className='pause-button';
  sell.innerHTML=`${art('deck')} Sell a card (${loose} in your deck)`;
  sell.disabled=!loose;
  sell.onclick=()=>showDeckScreen('sell',()=>showShopScreen());
  const items=document.createElement('button');
  items.className='pause-button';
  items.innerHTML=`${art('backpack')} Sell items (${bag.length} in your bag)`;
  items.disabled=!bag.length;
  items.onclick=()=>showBagSale();
  document.getElementById('ov-extra').append(look,sell,items);
}
