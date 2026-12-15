'use strict';
// ═══════════════════════════════════════════════════════
//  MAP SYSTEM
// ═══════════════════════════════════════════════════════
function generateMap(){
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
      // Pre-assign enemy for elite nodes so the player can see what they're getting into
      if(nodeType==='elite'){
        const elitePool=ENEMY_TEMPLATES.filter(e=>!e.isBoss&&e.type!=='Basic');
        const tmpl=elitePool[Math.floor(Math.random()*elitePool.length)];
        node.enemyId=tmpl.id; node.enemyName=tmpl.name; node.enemyArt=tmpl.art;
        node.enemyType=tmpl.type;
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
  Berserker: '⚠️ Goes berserk at low HP — damage spikes!',
  Armored:   '🛡️ Has an armor shield that absorbs damage first.',
  Caster:    '🔵 Protected by a color shield — match that gem type to break it.',
  Toxic:     '☠️ Poisons you on each attack. Green gems cure stacks.',
  Drainer:   '🐟 Halves your mana and blocks spells for 2 turns on hit.',
  Healer:    '🗿 Heals itself every 2 turns without a big match — keep pressure on!',
  Petrifier: '⛰️ Converts gems to stones every 2 turns. Use Smash Stone to clear them.',
  BOSS:      '🐉 Lays eggs every turn. Clusters of 3+ eggs trigger chain attacks. Clear adjacent gems to crack eggs.',
};
function getNodeTooltip(n){
  const typeColors={basic:'#e84545',elite:'#b06ef3',shop:'#f5c842',boss:'#ff9f43'};
  const col=typeColors[n.type]||'#c0c8e8';
  const status=n.completed?'<span style="color:#2a4020">✓ Completed</span>':'';
  if(n.type==='basic'){
    return `<b style="color:${col}">⚔️ Basic Fight</b> ${status}<br>A filler enemy with no special mechanic.<br>Good for building experience and gold before tougher fights.`;
  }
  if(n.type==='shop'){
    return `<b style="color:${col}">🛒 Shop</b> ${status}<br>Browse <b>relics</b> (permanent upgrades),<br><b>consumables</b> (one-time use),<br>and try the <b>Mystery Bag</b> gamble.`;
  }
  if(n.type==='boss'){
    const boss=ENEMY_TEMPLATES.find(e=>e.isBoss);
    const scale=1+n.layer*0.12;
    return `<b style="color:${col}">👑 Dragon Boss</b> ${status}<br>${Math.floor(boss.maxHp*scale)} HP · ${Math.floor(boss.atk*scale)} ATK · Attacks every ${boss.turns} turns<br><br>${NODE_MECHANIC_TIPS['BOSS']}`;
  }
  if(n.type==='elite'&&n.enemyName){
    const mechanic=NODE_MECHANIC_TIPS[n.enemyType]||'';
    return `<b style="color:${col}">${n.enemyArt} ${n.enemyName}</b> <span style="font-size:.75rem;color:#4a5070">[Elite]</span> ${status}<br>${mechanic}`;
  }
  return `<b style="color:${col}">💀 Elite Fight</b> ${status}<br>A powerful enemy with a unique ability.<br>Higher rewards, higher risk.`;
}

function renderMap(){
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
  clearTimeout(comboTimer);
  const unlockBtn=document.getElementById('unlock-btn');
  if(unlockBtn)unlockBtn.style.display='none';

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
    player.mp=0;    // mana resets each fight
    spellChainBonus=false;
    rerollAvail=true;
    if(skillsTaken.has("t_barrier"))player.barrierMana=0;
    goldArmorAvail=skillsTaken.has('m_goldarmor');
    colossusNoHitTurns=sentinelNoHitTurns=0;
    activateConsumables();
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

function showShopScreen(){
  const owned=relics.map(r=>r.id);
  const relicPicks=shuffle(RELIC_POOL.filter(r=>!owned.includes(r.id))).slice(0,2);
  const consPicks=shuffle([...CONSUMABLE_POOL]).slice(0,2);
  const bag=genMysteryBag();
  const disc=skillsTaken.has('m_buy_cheap')?4:0;

  document.getElementById('ov-title').textContent='Shop';
  document.getElementById('ov-title').style.color='var(--yellow)';
  document.getElementById('ov-sub').textContent='You have '+player.gold+' gold. Buy what you need.';
  document.getElementById('ov-btn').textContent='Leave Shop';
  document.getElementById('ov-btn').style.display='inline-block';
  document.getElementById('ov-skill').style.display='none';
  overlayMode='shop';

  const g=document.getElementById('ov-grid');g.innerHTML='';

  function addCard(icon,name,desc,tag,tagColor,cost,onClick){
    const can=player.gold>=cost;
    const card=document.createElement('div');card.className='reward-card';
    card.style.opacity=can?'1':'0.4';card.style.cursor=can?'pointer':'not-allowed';
    card.innerHTML='<div class="ri">'+icon+'</div><div class="rn">'+name+'</div><div class="rd">'+desc+'</div>'
      +'<div style="margin-top:5px;font-size:.6rem;color:'+tagColor+';font-style:italic">'+tag+'</div>'
      +'<div style="margin-top:4px;font-size:.7rem;color:'+(can?tagColor:'#664422')+';font-weight:600">'+(can?'Cost: '+cost+'g':'Need '+cost+'g')+'</div>';
    if(can)card.onclick=function(){onClick();updateUI();showShopScreen();};
    g.appendChild(card);
  }

  for(const r of relicPicks){
    const cost=Math.max(1,r.cost-disc);
    (function(relic,rcost){
      addCard(relic.icon,relic.name,relic.desc,'Permanent relic','#f5c842',rcost,function(){
        player.gold-=rcost;relics.push(relic);
        const el=document.getElementById('relic-list');
        const d=document.createElement('div');d.className='relic';d.dataset.tip=relic.desc;
        d.textContent=relic.icon+' '+relic.name;el.appendChild(d);
        addLog('Bought: '+relic.name+' (-'+rcost+'g)','gold');
      });
    })(r,cost);
  }
  for(const c of consPicks){
    const cost=Math.max(1,c.cost-Math.floor(disc/2));
    (function(cons,ccost){
      addCard(cons.icon,cons.name,cons.desc,'One-time use','#4ecb71',ccost,function(){
        player.gold-=ccost;
        if(cons.id==='hpot'){player.hp=Math.min(player.maxHp,player.hp+40);addLog('+40 HP','heal');floatTxt('+40 HP','#4ecb71');}
        else{pendingConsumables[cons.flag]=true;addLog(cons.name+' active next fight!','sys');}
      });
    })(c,cost);
  }

  const bagCan=player.gold>=bag.cost;
  const bagCard=document.createElement('div');bagCard.className='reward-card';
  bagCard.style.opacity=bagCan?'1':'0.4';
  bagCard.style.cursor=bagCan?'pointer':'not-allowed';
  bagCard.style.borderColor='rgba(176,110,243,.35)';
  bagCard.innerHTML='<div class="ri">🎲</div><div class="rn">Mystery Bag</div>'
    +'<div class="rd">Pay '+bag.cost+'g — chance to win '+bag.prize+'g</div>'
    +'<div style="margin-top:5px;font-size:.6rem;color:#b06ef3;font-style:italic">Gamble — odds unknown</div>'
    +'<div style="margin-top:4px;font-size:.7rem;color:'+(bagCan?'#b06ef3':'#664422')+';font-weight:600">'+(bagCan?'Cost: '+bag.cost+'g':'Need '+bag.cost+'g')+'</div>';
  if(bagCan)bagCard.onclick=(function(bc,bp,bw){return function(){
    player.gold-=bc;
    if(Math.random()<bw){
      player.gold+=bp;
      addLog('Mystery Bag: WON '+bp+'g!','gold');floatTxt('+'+bp+'g!','#f5c842');
    } else {
      addLog('Mystery Bag: Lost it all...','sys');floatTxt('Lost!','#e84545');
    }
    updateUI();showShopScreen();
  };})(bag.cost,bag.prize,bag.winProb);
  g.appendChild(bagCard);
  document.getElementById('overlay').style.display='flex';
}

