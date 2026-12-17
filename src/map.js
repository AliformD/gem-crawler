'use strict';
// ═══════════════════════════════════════════════════════
//  MAP SYSTEM
// ═══════════════════════════════════════════════════════
let world=1;
function generateMap(keepWorld=false){
  if(!keepWorld)world=1;
  const layerDefs=[
    ['basic','basic','basic'],   // 0 — starting choice (all basic)
    ['basic','shop','elite'],    // 1
    ['basic','elite','basic'],   // 2
    ['shop','elite'],            // 3
    ['basic','elite','basic'],   // 4
    ['basic','shop'],            // 5
    ['elite','elite'],           // 6
    ['shop','elite'],            // 7
    ['boss'],                    // 8 — always boss
  ];
  const nodes=[];
  let id=0;
  for(let layer=0;layer<layerDefs.length;layer++){
    const types=[...layerDefs[layer]];
    if(layer>0&&layer<layerDefs.length-1)types.sort(()=>Math.random()-.5);
    for(let slot=0;slot<types.length;slot++){
      const nodeType=types[slot];
      const node={id:id++,type:nodeType,layer,slot,slotCount:types.length,edges:[],completed:false,_x:0,_y:0};
      // Show the actual opponent and stats before committing to a path.
      if(nodeType!=='shop'){
        const pool=nodeType==='boss'?[bossForWorld(world)]:encounterPool(nodeType);
        const foe=pool[Math.floor(Math.random()*pool.length)];
        node.enemyId=foe.id;
        node.foe=foe;
      }
      nodes.push(node);
    }
  }
  const byLayer=l=>nodes.filter(n=>n.layer===l);
  for(let layer=0;layer<layerDefs.length-1;layer++){
    const cur=byLayer(layer),nxt=byLayer(layer+1);
    const covered=new Set();
    for(const c of cur){
      const t=nxt[Math.floor(Math.random()*nxt.length)];
      c.edges.push(t.id);covered.add(t.id);
    }
    for(const n of nxt){
      if(!covered.has(n.id)){
        const c=cur[Math.floor(Math.random()*cur.length)];
        if(!c.edges.includes(n.id))c.edges.push(n.id);
      }
    }
    for(const c of cur){
      if(Math.random()<0.35&&nxt.length>1){
        const cands=nxt.filter(n=>!c.edges.includes(n.id));
        if(cands.length)c.edges.push(cands[Math.floor(Math.random()*cands.length)].id);
      }
    }
  }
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
function getNodeTooltip(n){
  const typeColors={basic:'#e84545',elite:'#b06ef3',shop:'#f5c842',boss:'#ff9f43'};
  const col=typeColors[n.type]||'#c0c8e8';
  const status=n.completed?'<span style="color:#2a4020">✓ Completed</span>':'';
  if(n.type==='shop'){
    return `<b style="color:${col}">Shop</b> ${status}<br>Buy relics, supplies and new board powers for this run.`;
  }
  const foe=n.foe;
  const {hp,atk}=encounterStats(foe,n.type,n.layer);
  const tip=foe.isBoss?regionForWorld(world).tip:NODE_MECHANIC_TIPS[foe.type];
  return `<b style="color:${col}">${foe.art} ${foe.name}</b> ${status}<br>${hp} HP · ${atk} ATK every ${foe.turns} turns<br>${foe.gold} gold · ${foe.xp} XP<br>${tip||''}`;
}

function renderMap(){
  const region=regionForWorld(world);
  document.getElementById('world-title').textContent=`World ${world} · ${region.name}`;
  document.getElementById('world-summary').textContent=`${player.hp}/${player.maxHp} HP · ${player.mp}/${player.maxMp} MP · ${player.gold} gold · Boss ${region.boss.name}`;
  const container=document.getElementById('map-graph');
  container.innerHTML='';
  if(!mapData)return;
  const W=680,H=400;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  svg.style.cssText='width:100%;max-width:'+W+'px;overflow:visible';

  const layerCount=9; // 9 layers (0-8): 8 intermediate + 1 boss
  for(const n of mapData.nodes){
    n._x=60+n.layer*(W-120)/(layerCount-1);
    n._y=(H/(n.slotCount+1))*(n.slot+1);
  }

  for(const n of mapData.nodes){
    for(const eid of n.edges){
      const t=mapData.nodes[eid];
      const line=document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1',n._x);line.setAttribute('y1',n._y);
      line.setAttribute('x2',t._x);line.setAttribute('y2',t._y);
      line.setAttribute('stroke',n.completed?'#1a2040':'#2a3560');
      line.setAttribute('stroke-width','2');
      svg.appendChild(line);
    }
  }

  const available=new Set();
  if(currentNodeId===null){
    mapData.nodes.filter(n=>n.layer===0).forEach(n=>available.add(n.id));
  } else {
    const cur=mapData.nodes[currentNodeId];
    if(cur)cur.edges.forEach(eid=>available.add(eid));
  }

  const typeIcons={basic:'SWORD',elite:'SKULL',shop:'SHOP',boss:'BOSS'};
  const typeColors={basic:'#e84545',elite:'#b06ef3',shop:'#f5c842',boss:'#ff9f43'};
  const typeEmoji={basic:'⚔️',elite:'💀',shop:'🛒',boss:'👑'};

  for(const n of mapData.nodes){
    const isAvail=available.has(n.id);
    const isDone=n.completed;
    const isCurrent=n.id===currentNodeId;
    const col=typeColors[n.type];

    const g=document.createElementNS('http://www.w3.org/2000/svg','g');
    g.setAttribute('transform','translate('+n._x+','+n._y+')');
    if(isAvail)g.style.cursor='pointer';

    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
    circle.setAttribute('r','24');
    circle.setAttribute('fill',isDone?'#080a15':isCurrent?col+'33':'#0e1020');
    circle.setAttribute('stroke',isDone?'#1e2340':isAvail||isCurrent?col:'#1e2340');
    circle.setAttribute('stroke-width',isAvail?'3':'1.5');
    circle.setAttribute('opacity',isDone?'0.4':'1');
    if(isAvail)circle.setAttribute('filter','url(#glow_'+n.type+')');
    g.appendChild(circle);

    const txt=document.createElementNS('http://www.w3.org/2000/svg','text');
    txt.setAttribute('text-anchor','middle');
    txt.setAttribute('dominant-baseline','central');
    txt.setAttribute('font-size','15');
    txt.style.pointerEvents='none';
    txt.textContent=isDone?'✓':typeEmoji[n.type];
    txt.setAttribute('opacity',isDone?'0.3':'1');
    g.appendChild(txt);

    if(isAvail){
      g.setAttribute('tabindex','0');
      g.setAttribute('role','button');
      g.setAttribute('aria-label',`Path ${n.slot+1}, ${n.type} ${n.enemyId||''}`);
      g.addEventListener('click',(function(nid){return function(){travelToNode(nid);};})(n.id));
    }

    // Hover tooltip — visible on ALL nodes (available, completed, locked)
    const _tip=document.getElementById('map-tooltip');
    g.addEventListener('mouseenter',function(e){
      const lines=getNodeTooltip(n);
      _tip.innerHTML=lines;
      _tip.style.display='block';
      _tip.style.left=(e.clientX+14)+'px';
      _tip.style.top=(e.clientY-10)+'px';
    });
    g.addEventListener('mousemove',function(e){
      _tip.style.left=(e.clientX+14)+'px';
      _tip.style.top=(e.clientY-10)+'px';
    });
    g.addEventListener('mouseleave',function(){_tip.style.display='none';});
    // Mobile tooltip: tap to preview node info, auto-hides after 2s
    g.addEventListener('pointerdown',function(e){
      const lines=getNodeTooltip(n);
      _tip.innerHTML=lines;
      _tip.style.display='block';
      _tip.style.left=(e.clientX+14)+'px';
      _tip.style.top=(e.clientY-10)+'px';
      clearTimeout(_tip._hideTimer);
      _tip._hideTimer=setTimeout(function(){_tip.style.display='none';},2000);
    });

    svg.appendChild(g);
  }

  const defs=document.createElementNS('http://www.w3.org/2000/svg','defs');
  for(const type of Object.keys(typeColors)){
    const col=typeColors[type];
    const filter=document.createElementNS('http://www.w3.org/2000/svg','filter');
    filter.setAttribute('id','glow_'+type);
    filter.setAttribute('x','-50%');filter.setAttribute('y','-50%');
    filter.setAttribute('width','200%');filter.setAttribute('height','200%');
    const fe=document.createElementNS('http://www.w3.org/2000/svg','feDropShadow');
    fe.setAttribute('dx','0');fe.setAttribute('dy','0');fe.setAttribute('stdDeviation','6');
    fe.setAttribute('flood-color',col);fe.setAttribute('flood-opacity','0.8');
    filter.appendChild(fe);defs.appendChild(filter);
  }
  svg.insertBefore(defs,svg.firstChild);
  container.appendChild(svg);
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

  if(node.type==='shop'){
    node.completed=true;completedNodes.add(id);
    showShopScreen();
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
