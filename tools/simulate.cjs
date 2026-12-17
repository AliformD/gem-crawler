// Load the browser scripts in their real order, with no DOM or wall-clock dependencies.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {execFileSync}=require('node:child_process');
const baseline=process.argv.includes('--baseline');
const read=file=>baseline
  ? execFileSync('git',['show','77fb92659a7d747c7225d922cc7a360b76e25048:'+file],{cwd:__dirname,encoding:'utf8'})
  : fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const scripts = [...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)]
  .map(m=>m[1]).filter(file=>!['src/bootstrap.js','src/hud.js','src/menu.js'].includes(file)).map(read).join('\n');

async function simulate(seed, cls, upgraded, bossOnly, policy) {
  let randomState=seed;
  Math.random=()=> (randomState=(Math.imul(1664525,randomState)+1013904223)>>>0)/4294967296;
  let row, clock=0, expires=Infinity; // Only the archived baseline sets a combo timer.
  function advance(ms) {
    clock+=ms;
    if(clock>=expires){combo=0;expires=Infinity;}
  }
  const noop=()=>{};
  renderAll=renderBoard=renderMap=buildSpellList=buildBPList=updateUI=updateShardUI=
    flashPlayerHit=flashEnemy=showShape=addLog=floatTxt=watchForStuck=updateComboBadge=
    showNextSkillTier=showShopScreen=noop;
  let deadBoard=false;
  setTurn=turn=>{
    if(turn==='your' && typeof checkForDeadBoard==='function'){
      deadBoard=checkForDeadBoard();
    }
  };
  sleep=advance;
  playSound=(sound,depth)=>{if(sound==='match' && depth>0)row.cascades++;};
  setTimeout=(cb,ms)=>{if(ms===4000) expires=clock+ms;};
  const cards=[];
  const element=()=>({style:{},classList:{add:noop,remove:noop},dataset:{},children:[],
    appendChild(card){if(card.onclick && /Permanent relic|Free/.test(card.innerHTML))cards.push(card);}});
  document.getElementById=document.createElement=element;
  const bonuses=upgraded?{hp:1,atk:1,gold:1,xp:1,mana:1,lvlhp:1}:{};
  if(typeof HERO_GATES!=='undefined'){
    loadMeta(cls).upg=bonuses;
    if(HERO_GATES[cls])loadMeta(HERO_GATES[cls]).bestWorld=1;
  }else localStorage.getItem=()=>JSON.stringify({shards:0,upg:bonuses});
  startGame(cls);
  const nodes=mapData.nodes;
  let node=bossOnly?nodes.find(n=>n.type==='boss'):nodes[0];
  const rows=[];
  // Evaluate both swapped endpoints locally, including wild adoption in game order.
  function value(r,c){
    const original=board[r][c];
    let best=0,color=original;
    for(const t of original==='W'?'RBGYPN':[original]){
      if(t==='D')continue;
      let size=0;
      for(const [dr,dc] of [[1,0],[0,1]]){
        let n=1;
        for(const dir of [-1,1]){
          for(let i=dir;board[r+i*dr]?.[c+i*dc]===t;i+=dir)n++;
        }
        if(n>=3)size+=n;
      }
      if(size>best){best=size;color=t;}
    }
    board[r][c]=color;
    if(!best)return 0;
    const target=enemy.mageShield&&!enemy.mageShieldOpen?enemy.mageShieldColor:'R';
    const weight=color===target?6:color==='G'&&player.hp<player.maxHp/2?4:color==='B'?2:1;
    return best*(policy==='largest'?1:weight);
  }
  function choose(){
    let top=0,move,count=0;
    const movable=t=>typeof t==='string'&&t!=='S'&&t!=='K';
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      const a=board[r][c];
      if(!movable(a))continue;
      for(const [dr,dc] of [[0,1],[1,-1],[1,0],[1,1]]){
        const y=r+dr,x=c+dc,b=board[y]?.[x];
        if(!movable(b)||a===b)continue;
        board[r][c]=b;board[y][x]=a;
        const score=value(r,c)+value(y,x);
        board[r][c]=a;board[y][x]=b;
        if(score)count++;
        if(score>top){move=[r,c,y,x];top=score;}
      }
    }
    row.choices+=count;
    return move;
  }
  function spendTalents(){
    while(pendingSkillTiers.length){
      const options=SKILL_TREES[cls][pendingSkillTiers.shift()];
      const skill=typeof canLearnSkill==='function'?options.find(canLearnSkill):options[0];
      if(!skill)continue;
      skillsTaken.add(skill.id);
      applySkill(skill.id);
    }
  }
  while(node){
    if(node.type==='shop'&&typeof shopStock==='function'){
      travelToNode(node.id);
      const item=shopStock().find(item=>item.tag==='Run relic'&&item.cost<=player.gold);
      if(item){
        player.gold-=item.cost;
        item.grant();
      }
    }
    if(node.type!=='shop'){
      const start=clock, shards=gcMeta.shards, gold=player.gold;
      expires=Infinity;
      travelToNode(node.id);
      row={size:ROWS,policy,seed,cls,upgraded,bossOnly,depth:node.layer,id:enemy.id,
        hp:enemy.maxHp,special:board.flat().filter(t=>'SKWD'.includes(t)).length,
        choices:0,actions:0,swaps:0,cascades:0,damage:0,received:0,healed:0,mana:0,xp:0};
      while(!transitioning && !deadBoard && enemy.hp>0 && player.hp>0 && row.actions<100){
        advance(1500);
        const {hp,mp,xp,level,xpNext}=player, prior=enemy.hp;
        const move=choose();
        if(mp>=10 && (!move || enemy.hp<=20))await castSpell('fireball');
        else if(move){
          row.swaps++;
          await doSwap(...move);
        }else break;
        row.actions++;
        row.damage+=prior-enemy.hp;
        row.received+=Math.max(0,hp-player.hp);
        row.healed+=Math.max(0,player.hp-hp);
        row.mana+=Math.max(0,player.mp-mp);
        row.xp+=player.xp-xp+(player.level>level?xpNext:0);
      }
      const win=enemy.hp<=0&&player.hp>0;
      row.outcome=win?'win':player.hp<=0?'death':deadBoard?'noSwaps':row.actions>=100?'limit':'stalled';
      if(win){
        cards.length=0;
        enemyDefeated();
        row.xp+=enemy.xp;
        const choosingSkill=pendingSkillTiers.length>0;
        spendTalents();
        if(typeof canLearnSkill==='function'&&choosingSkill&&node.type!=='boss')showRewardScreen();
        if(node.type!=='boss'){
          const heal=cards.find(card=>card.innerHTML.includes(' health'));
          (heal||cards[0])?.onclick();
          spendTalents();
        }
      }
      rows.push({...row,win,turns:enemy.turnsAlive,seconds:(clock-start)/1000,
        goldNet:player.gold-gold,shards:gcMeta.shards-shards,relics:relics.length,
        skills:skillsTaken.size,level:player.level,remaining:player.hp});
      if(!win)break;
    }
    node=nodes[node.edges[0]];
  }
  return rows;
}

(async()=>{
  const count=Number(process.argv.slice(2).find(arg=>!arg.startsWith('--'))||8);
  if(!Number.isSafeInteger(count)||count<1)throw Error('Supply a positive integer seed count');
  const all=[];
  for(const size of [12,11,13]){
    const src=scripts.replace(/(?:let|const) COLS=13,ROWS=13;/,`let COLS=${size},ROWS=${size};`);
    const run=vm.runInNewContext(`(async function(seed,cls,upgraded,bossOnly,policy){
      ${src}
      return (${simulate})(seed,cls,upgraded,bossOnly,policy);
    })`,{document:{},localStorage:{getItem:()=>null,setItem(){}},clearTimeout(){},setTimeout(){},
      console:{error(...args){throw args.at(-1);}}});
    for(const policy of ['combat','largest'])for(const cls of ['warlord','sentinel','arcanist','merchant','wildcard','templar'])
      for(const upgraded of [false,true])for(let seed=1;seed<=count;seed++)for(const bossOnly of [false,true]){
        const rows=await run(seed,cls,upgraded,bossOnly,policy);
        if(rows[0].size!==size)throw Error('size override failed');
        all.push(...rows);
      }
  }
  if(process.argv.includes('--raw'))console.log(JSON.stringify(all));
  else {
    const routes=all.filter(r=>!r.bossOnly);
    console.log('group,runs,clears,fights,wins,seconds,actions,turns,choices,cascades,special,damage,received,healed,mana,goldNet,xp,shards,relics,skills,level');
    function summarize(label,rows){
      const sum=k=>rows.reduce((total,r)=>total+r[k],0);
      const starts=rows.filter(r=>!r.depth).length;
      const clears=rows.filter(r=>r.id==='dragon'&&r.win).length;
      const fields=['seconds','actions','turns','choices','cascades','special','damage','received','healed','mana','goldNet','xp','shards','relics','skills','level'];
      console.log([label,starts,clears,rows.length,sum('win'),
        ...fields.map(k=>(sum(k)/(k==='choices'?sum('actions'):rows.length)).toFixed(2))].join(','));
    }
    summarize('all',routes);
    for(const key of ['size','cls','id','policy','upgraded','depth']){
      for(const val of new Set(routes.map(r=>r[key])))summarize(key+'='+val,routes.filter(r=>r[key]===val));
    }
    summarize('freshDragon',all.filter(r=>r.bossOnly));
  }
})();
