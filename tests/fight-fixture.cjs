// A real fight with all the real rules together, but no page. Nothing falls into a match by luck.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const SCREEN_ONLY=/fight-layout|bootstrap|hud|controller|menu|dev|tips|hints|audio|music|village-|storage-screen|workshop-screen|\/effects|clear-effects/;
const rules=[...read('index.html').matchAll(/<script src="(src\/[^"]+)"/g)].map(match=>match[1]).filter(file=>!SCREEN_ONLY.test(file));

function game(hero='warlord'){
  const noop=()=>{};
  const element=()=>({style:{display:'none',setProperty:noop},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop,contains:()=>true},
    appendChild:noop,append:noop,prepend:noop,remove:noop,replaceChildren:noop,setAttribute:noop,querySelectorAll:()=>[],querySelector:()=>null});
  const parts={};
  const run=code=>vm.runInContext(code,context);
  const context=vm.createContext({
    document:{getElementById:id=>parts[id]??=element(),createElement:element,body:element(),querySelector:()=>null,querySelectorAll:()=>[]},
    localStorage:{getItem:()=>null,setItem:noop},setTimeout:noop,clearTimeout:noop,structuredClone,console,Date
  });
  for(const file of rules)run(read(file));
  run(`renderAll=renderBoard=renderMap=renderHand=buildBPList=updateBPUI=updateUI=updateShardUI=flashPlayerHit=showShape=floatTxt=
      watchForStuck=updateComboBadge=toast=announceHero=checkForDeadBoard=()=>{};
    playSound=cardEffect=restartHint=playClearEffects=matchEffect=checkAchievements=()=>{};
    sleep=async()=>{};
    profile.unlocked=Object.keys(CLASSES);
    startGame('${hero}',1,'7KQ3XC');travelToNode(reachableNodes()[0].id);
    spawnEnemy('basic',0,'cave_rat');
    player={...player,hp:10,maxHp:9999,mp:0,maxMp:999,gold:0,xp:0,xpNext:99999,level:1};
    enemy.hp=enemy.maxHp=99999;
    // Nothing falls into a match: the rest of the board is stone.
    randGem=()=>'S';
    function lay(...rows){
      board=Array.from({length:ROWS},()=>Array(COLS).fill('S'));
      rows.forEach((row,r)=>[...row].forEach((gem,c)=>{board[ROWS-rows.length+r][c]=gem==='.'?'S':gem;}));
      movesLeft=3;combo=0;resolving=transitioning=false;
    }
    // Swaps the last gem of the top row down into the line below it.
    const clear=color=>{lay('..'+color,color+color+'X'.replace('X',color==='R'?'B':'R'));return doSwap(ROWS-2,2,ROWS-1,2);};
    const totals=()=>({damage:enemy.maxHp-enemy.hp,mana:player.mp,health:player.hp-10,gold:player.gold,xp:player.xp});`);
  return run;
}

module.exports={game};
