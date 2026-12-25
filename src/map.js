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
let world=1;

function pickOne(items){
  return items[Math.floor(Math.random()*items.length)];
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
    let column=Math.floor(Math.random()*MAP_COLUMNS);
    // The first choice should always be a real choice.
    if(path===1&&column===firstStart)column=(column+1)%MAP_COLUMNS;
    firstStart??=column;
    for(let row=0;row<BOSS_ROW;row++){
      const exits=visit(row,column);
      if(row===REST_ROW)break;
      let next=column+Math.floor(Math.random()*3)-1;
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

function pickNodeType(row,parentTypes){
  if(row===0)return 'basic';
  if(row===REST_ROW)return 'rest';
  const choices=[['basic',45],['mystery',18]];
  const breathers=[['shop',9]];
  if(row>=FIRST_HARD_ROW){
    breathers.push(['elite',17]);
    if(row!==REST_ROW-1)breathers.push(['rest',11]);
  }
  // Never offer two elites, two shops or two campsites back to back.
  for(const choice of breathers)if(!parentTypes.has(choice[0]))choices.push(choice);
  let roll=Math.random()*choices.reduce((sum,[,weight])=>sum+weight,0);
  for(const [type,weight] of choices){
    roll-=weight;
    if(roll<0)return type;
  }
  return 'basic';
}

function generateMap(){
  const nodes=[];
  function addNode(type,layer,slot){
    const node={id:nodes.length,type,layer,slot,edges:[],completed:false};
    // Show the actual opponent and stats before committing to a path.
    if(type==='basic'||type==='elite'||type==='boss'){
      node.foe=type==='boss'?bossForWorld(world):pickOne(encounterPool(type));
      node.enemyId=node.foe.id;
    }
    nodes.push(node);
    return node;
  }
  const rows=drawFairPaths();
  rows.forEach((columns,row)=>{
    for(const column of [...columns.keys()].sort()){
      const parents=nodes.filter(n=>n.layer===row-1&&rows[row-1].get(n.slot).has(column));
      const type=pickNodeType(row,new Set(parents.map(n=>n.type)));
      const node=addNode(type,row,column);
      for(const parent of parents)parent.edges.push(node.id);
    }
  });
  const boss=addNode('boss',BOSS_ROW,Math.floor(MAP_COLUMNS/2));
  for(const node of nodes)if(node.layer===REST_ROW)node.edges.push(boss.id);
  mapData={nodes};
}

function showMapScreen(){
  document.getElementById('screen-game').classList.remove('active');
  document.getElementById('overlay').style.display='none';
  document.getElementById('screen-map').classList.add('active');
  renderMap();
}

// Tooltip descriptions for each map node type
const NODE_MECHANIC_TIPS={
  Standard: 'Straightforward fighter — no special tricks.',
  Berserker: 'Goes berserk during long fights.',
  Armored:   '🛡️ Has an armor shield that absorbs damage first.',
  Caster:    '🔵 Protected by a color shield — match that gem type to break it.',
  Toxic:     '☠️ Poisons you on each attack. Green gems cure stacks.',
  Drainer:   '🐟 Halves your mana on hit.',
  Healer:    '🗿 Heals itself every 2 turns without a big match — keep pressure on!',
  Petrifier: '⛰️ Converts gems to stones every 2 turns. Use Smash Stone to clear them.',
};
const NODE_LOOKS={
  basic:{name:'Enemy',icon:'⚔️',color:'#e84545'},
  elite:{name:'Strong enemy',icon:'💀',color:'#b06ef3'},
  rest:{name:'Campsite',icon:'🔥',color:'#4ecb71',tip:'Rest to recover health, or train for XP.'},
  shop:{name:'Shop',icon:'🛒',color:'#f5c842',tip:'Buy relics, supplies and new board powers for this run.'},
  mystery:{name:'Mystery',icon:'❓',color:'#4a9eff',tip:'Anything could be here. You choose what to risk.'},
  boss:{name:'Boss',icon:'👑',color:'#ff9f43'}
};
function getNodeTooltip(n){
  const look=NODE_LOOKS[n.type];
  const status=n.completed?'<span style="color:#7fae6d">✓ Completed</span>':'';
  if(!n.foe)return `<b style="color:${look.color}">${look.name}</b> ${status}<br>${look.tip}`;
  const foe=n.foe;
  const {hp,atk}=encounterStats(foe,n.type,n.layer);
  const tip=foe.isBoss?regionForWorld(world).tip:NODE_MECHANIC_TIPS[foe.type];
  return `<b style="color:${look.color}">${foe.art} ${foe.name}</b> ${status}<br>${hp} HP · ${atk} ATK every ${foe.turns} turns<br>${foe.gold} gold · ${foe.xp} XP<br>${tip||''}`;
}

function reachableNodes(){
  if(currentNodeId===null)return mapData.nodes.filter(n=>n.layer===0);
  return mapData.nodes[currentNodeId].edges.map(id=>mapData.nodes[id]);
}

function svgPart(name,attributes){
  const part=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [key,value] of Object.entries(attributes))part.setAttribute(key,value);
  return part;
}

// The map climbs from the bottom row to the boss at the top.
const MAP_SIZE={width:440,step:66,edge:48};
function nodePosition(node){
  const {width,step,edge}=MAP_SIZE;
  // Shift rows and columns a little so the paths look less like a grid.
  const wobble=node.type==='boss'?0:((node.layer*7+node.slot*5)%5-2)*6;
  return {
    x:edge+node.slot*(width-2*edge)/(MAP_COLUMNS-1)+wobble,
    y:edge+(BOSS_ROW-node.layer)*step
  };
}

function showNodeTip(node,event){
  const tip=document.getElementById('map-tooltip');
  tip.innerHTML=getNodeTooltip(node);
  tip.style.display='block';
  // Keep the whole box on screen near the right and bottom edges.
  tip.style.left=Math.max(4,Math.min(event.clientX+14,innerWidth-tip.offsetWidth-4))+'px';
  tip.style.top=Math.max(4,Math.min(event.clientY-10,innerHeight-tip.offsetHeight-4))+'px';
  return tip;
}

function drawNode(node,available){
  const look=NODE_LOOKS[node.type];
  const done=node.completed;
  const current=node.id===currentNodeId;
  const {x,y}=nodePosition(node);
  const g=svgPart('g',{transform:`translate(${x},${y})`});
  const circle=svgPart('circle',{
    r:node.type==='boss'?32:24,
    fill:done?'#080a15':'#0e1020',
    stroke:available||current?look.color:'#3a4570',
    'stroke-width':available?4:current?3:1.5,
    opacity:done&&!current?.45:1
  });
  if(available)circle.setAttribute('filter',`url(#glow_${node.type})`);
  const icon=svgPart('text',{'text-anchor':'middle','dominant-baseline':'central',
    'font-size':node.type==='boss'?24:18,opacity:done&&!current?.45:1});
  icon.style.pointerEvents='none';
  icon.textContent=done?'✓':look.icon;
  g.append(circle,icon);
  if(available){
    g.style.cursor='pointer';
    g.setAttribute('tabindex','0');
    g.setAttribute('role','button');
    g.setAttribute('aria-label',`${look.name}${node.foe?', '+node.foe.name:''}, path ${node.slot+1}`);
    g.addEventListener('click',()=>travelToNode(node.id));
  }
  g.addEventListener('mouseenter',event=>showNodeTip(node,event));
  g.addEventListener('mousemove',event=>showNodeTip(node,event));
  g.addEventListener('mouseleave',()=>{document.getElementById('map-tooltip').style.display='none';});
  // On touch screens a tap shows the box for two seconds.
  g.addEventListener('pointerdown',event=>{
    const tip=showNodeTip(node,event);
    clearTimeout(tip._hideTimer);
    tip._hideTimer=setTimeout(()=>{tip.style.display='none';},2000);
  });
  return g;
}

function renderMap(){
  const region=regionForWorld(world);
  document.getElementById('world-title').textContent=`World ${world} · ${region.name}`;
  document.getElementById('world-summary').textContent=`${player.hp}/${player.maxHp} HP · ${player.mp}/${player.maxMp} MP · ${player.gold} gold · Boss ${region.boss.name}`;
  const container=document.getElementById('map-graph');
  container.innerHTML='';
  if(!mapData)return;
  const {width,step,edge}=MAP_SIZE;
  const svg=svgPart('svg',{viewBox:`0 0 ${width} ${2*edge+BOSS_ROW*step}`});
  const defs=svgPart('defs',{});
  for(const [type,{color}] of Object.entries(NODE_LOOKS)){
    const filter=svgPart('filter',{id:'glow_'+type,x:'-50%',y:'-50%',width:'200%',height:'200%'});
    filter.append(svgPart('feDropShadow',{dx:0,dy:0,stdDeviation:6,'flood-color':color,'flood-opacity':.8}));
    defs.append(filter);
  }
  svg.append(defs);

  const reachable=new Set(reachableNodes());
  for(const node of mapData.nodes){
    const from=nodePosition(node);
    for(const id of node.edges){
      const next=mapData.nodes[id];
      const to=nodePosition(next);
      const line=svgPart('line',{x1:from.x,y1:from.y,x2:to.x,y2:to.y,'stroke-width':3});
      if(node.completed&&next.completed)line.classList.add('walked');
      else if(node.id===currentNodeId)line.classList.add('open');
      svg.append(line);
    }
  }
  let nextStop;
  for(const node of mapData.nodes){
    const part=drawNode(node,reachable.has(node));
    if(reachable.has(node))nextStop??=part;
    svg.append(part);
  }
  container.append(svg);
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
  currentMapDepth=node.layer;
  document.getElementById('screen-map').classList.remove('active');
  document.getElementById('screen-game').classList.add('active');
  floor=currentMapDepth+1;

  if(node.type==='shop'||node.type==='rest'||node.type==='mystery'){
    node.completed=true;completedNodes.add(id);
    if(node.type==='shop')showShopScreen();
    else showStopScreen();
  } else {
    poisonStacks=0;playerPoison=0;manaDrainTurns=0;playerHitsThisFight=0;
    deletePurgeAvail=1;bpCharges={extend:0,recolor:0,smash:0,inject:0,rage:0};
    baState={mode:null,extSrc:null};
    pShield=0;      // shield resets each fight — earn it fresh

    spellChainBonus=false;
    rerollAvail=true;
    if(skillsTaken.has("t_barrier"))player.barrierMana=0;
    goldArmorAvail=skillsTaken.has('m_goldarmor');
    colossusNoHitTurns=sentinelNoHitTurns=0;
    activateConsumables();
    if(relics.some(r=>r.id==='bastion'))pShield=Math.min(maxShield,pShield+12);
    if(relics.some(r=>r.id==='spring'))player.mp=Math.min(player.maxMp,player.mp+8);
    spawnEnemy(node.type, node.layer, node.enemyId||null);
    buildBoard();renderAll();buildSpellList();buildBPList();
    const label=node.type==='boss'?'👑 BOSS FIGHT':node.type==='elite'?'⚠️ Elite Fight':'⚔️ Fight begins!';
    addLog(label,'sys');
    setTurn('your');
  }
}

function genMysteryBag(){
  const cost=3+Math.floor(Math.random()*10);
  const minPrize=Math.ceil(cost*1.8);
  const maxPrize=cost*6;
  const prize=minPrize+Math.floor(Math.random()*(maxPrize-minPrize+1));
  const winProb=Math.min(0.75,(cost/prize)*0.85);
  return{cost,prize,winProb};
}

const expeditionRelics=[
  {id:'bastion',icon:'🏰',name:'Gatekeeper',desc:'Start each battle with 12 shield.',cost:66},
  {id:'spring',icon:'🪬',name:'Spring Charm',desc:'Recover 8 mana on entering each battle.',cost:55},
  {id:'bounty',icon:'📜',name:'Bounty Seal',desc:'Earn 15 extra gold per elite or boss slain.',cost:45},
  {id:'scholar',icon:'📕',name:'Field Journal',desc:'Earn 12 extra XP after every victory.',cost:52}
];

function shopStock(){
  const stock=[];
  const discount=skillsTaken.has('m_buy_cheap')?4:0;
  const owned=new Set(relics.map(r=>r.id));
  const unowned=items=>shuffle(items.filter(item=>!owned.has(item.id)));
  const picks=unowned(RELIC_POOL).slice(0,2).concat(unowned(expeditionRelics).slice(0,1));
  for(const relic of picks){
    stock.push({...relic,tag:'Run relic',cost:Math.ceil(relic.cost*1.2)-discount,
      grant:()=>equipRelic(relic)});
  }
  const available=CONSUMABLE_POOL.filter(item=>!pendingConsumables[item.flag] &&
    !(item.id==='hpot' && player.hp===player.maxHp) &&
    !(item.id==='mpot' && player.mp===player.maxMp));
  for(const item of shuffle(available).slice(0,2)){
    stock.push({...item,tag:item.kind==='instant'?'Immediate':'Next fight',
      cost:item.cost,grant:()=>useConsumable(item)});
  }
  for(const id of ['extend','recolor','smash','inject']){
    if(bpUnlocked.has(id))continue;
    stock.push({...BP_DATA[id],tag:'Run power',cost:id==='extend'?145:115,
      desc:BP_DATA[id].desc.replace(' (1 use)','')+'. Recharges throughout this run.',
      grant:()=>{
        bpUnlocked.add(id);
        buildBPList();
      }});
  }
  const bag=genMysteryBag();
  stock.push({icon:'🎲',name:'Mystery Bag',tag:'Gamble',cost:bag.cost,
    desc:`${Math.round(bag.winProb*100)}% chance to win ${bag.prize} gold.`,
    grant:()=>{
      const won=Math.random()<bag.winProb;
      if(won)player.gold+=bag.prize;
      floatTxt(won?`+${bag.prize} gold`:'Empty bag',won?'#f5c842':'#e84545');
    }});
  return stock;
}

function showShopScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  // Buying one item must not reroll the rest of the shop.
  node.stock??=shopStock();
  document.getElementById('ov-title').textContent='Shop';
  document.getElementById('ov-title').style.color='var(--yellow)';
  document.getElementById('ov-sub').textContent=`${player.gold} gold · ${player.hp}/${player.maxHp} HP · ${player.mp}/${player.maxMp} MP`;
  document.getElementById('ov-btn').textContent='Leave Shop';
  document.getElementById('ov-btn').style.display='inline-block';
  document.getElementById('ov-skill').style.display='none';
  overlayMode='shop';
  const grid=document.getElementById('ov-grid');
  grid.innerHTML='';
  for(const item of node.stock){
    const card=offerCard(item);
    if(!card.disabled)card.onclick=()=>{
      if(overlayMode!=='shop'||!node.stock.includes(item)||player.gold<item.cost)return;
      player.gold-=item.cost;
      node.stock.splice(node.stock.indexOf(item),1);
      item.grant();
      addLog(`Bought ${item.name} for ${item.cost} gold.`,'gold');
      updateUI();
      showShopScreen();
    };
    grid.appendChild(card);
  }
  if(!node.stock.length)document.getElementById('ov-sub').textContent='Sold out';
  document.getElementById('overlay').style.display='flex';
}
