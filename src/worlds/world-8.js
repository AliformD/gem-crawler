'use strict';
// Aliens and space.
// See docs/worlds.md for everything a world can hold.
const SPORE_LIMIT=9;
const ROCK_LIMIT=6;
const POD_AGE=3;        // enemy turns until a pod hatches
const HOURS=3;           // enemy turns until the Hour Eater turns back time
const HOLE_BURST=12;    // squares the black hole needs to burst

const countTiles=special=>board.flat().filter(tile=>tile?.special===special).length;
const holeSquares=()=>Object.keys(squares).filter(key=>squares[key].kind==='black_hole').map(key=>key.split(',').map(Number));

// The black hole takes squares beside the ones it already has, or starts in the middle.
function growHole(count){
  let grown=0;
  for(;grown<count;grown++){
    const hole=holeSquares();
    // Never on a stone or bomb, because no match could close that square.
    const free=([r,c])=>MATCH_COLORS.includes(baseGem(board[r]?.[c]))&&!squares[`${r},${c}`];
    const edge=hole.length?hole.flatMap(([r,c])=>[[r-1,c],[r+1,c],[r,c-1],[r,c+1]]).filter(free)
      :randomCells(1,(tile,r,c)=>Math.abs(r-ROWS/2+.5)<3&&Math.abs(c-COLS/2+.5)<3&&free([r,c]));
    if(!edge.length)break;
    coverSquares('black_hole',[pickOne(edge)]);
  }
  return grown;
}

// Slides four neighboring rows sideways. Whatever leaves on one side comes back
// on the other. Only slides that make no line count, so no match is ever skipped.
function slideRows(){
  const tops=shuffle(Array.from({length:ROWS-3},(_,r)=>r));
  for(const top of tops)for(const step of shuffle([-3,-2,2,3])){
    const before=board.map(row=>row.slice());
    for(let r=top;r<top+4;r++)board[r]=before[r].map((_,c)=>before[r][(c-step+COLS)%COLS]);
    if(!findMatches().length){
      foeShow('slide',before.slice(top,top+4).flatMap((row,i)=>row.map((_,c)=>[[top+i,(c-step+COLS)%COLS],[top+i,c]])));
      foeShow('say','Pulls four rows');
      return {top,step};
    }
    board=before;
  }
  return null;
}

// Turns the board upside down. Every line stays a line, so nothing matches by itself.
function flipBoard(){
  board.reverse();
  foeShow('slide',board.flatMap((row,r)=>row.map((_,c)=>[[ROWS-1-r,c],[r,c]])),true);
  foeShow('say','Flips the board');
  squares=Object.fromEntries(Object.entries(squares).map(([key,square])=>{
    const [r,c]=key.split(',').map(Number);
    return [`${ROWS-1-r},${c}`,square];
  }));
}

// Puts a plain gem on a square without making a line.
function calmGem(r,c){
  for(const color of shuffle(MATCH_COLORS)){
    board[r][c]=color;
    if(!findMatches().length)return;
  }
}

function sameColor(r,c){
  const color=baseGem(board[r][c]);
  return board.flatMap((row,y)=>row.flatMap((tile,x)=>baseGem(tile)===color?[[y,x]]:[]));
}
// Three columns around the picked gem, `size` rows high.
function twinCells(r,c,size){
  const top=Math.min(r,ROWS-size),left=Math.max(0,Math.min(COLS-3,c-1));
  return Array.from({length:size*3},(_,i)=>[top+Math.floor(i/3),left+i%3]);
}

addWorld(8,{
  name:'Silent Star',
  cave:'world-8',
  strength:4.4,
  boss:{
    id:'hollow_star',name:'The Hollow Star',art:'🌑',type:'BOSS',maxHp:340,atk:43,turns:2,gold:150,xp:135,
    tip:`Opens a black hole that grows every turn and bursts at ${HOLE_BURST} squares. Match gems inside to shrink it. While it is closed, the star takes 50% more damage.`,
    onStart(){growHole(2);},
    onTurn(){
      if(holeSquares().length>=HOLE_BURST){
        squares={};
        foeShow('say','The black hole bursts');
        floatTxt('THE HOLE BURSTS!','#c78bff');
        hurtPlayer(Math.round(this.atk*1.2),'🌑 The black hole bursts!');
        if(!transitioning)growHole(2);
        return;
      }
      const angry=this.hp<this.maxHp/2;
      if(angry&&!this.angry){
        this.angry=true;
        addLog(`🌑 ${this.name} cracks open. The black hole grows faster!`,'warn');
      }
      growHole(angry?4:3);
    },
    hurt(damage){return holeSquares().length?damage:damage*1.5;},
    status(){
      const size=holeSquares().length;
      return !size?'Black hole closed: takes 50% more damage'
        :size>=HOLE_BURST?'⚠️ Black hole bursts this turn!':`Black hole: ${size} of ${HOLE_BURST} squares`;
    }
  },
  basic:[
    {id:'star_tick',name:'Star Tick',art:'🕷️',maxHp:120,atk:58,turns:2,gold:10,xp:12,
     tip:'Drinks your mana every turn. A group of 4 or more shakes it off for a turn.',
     onTurn(){
       if(this.loose){this.loose=false;return;}
       const drunk=Math.min(player.mp,Math.ceil(player.maxMp*.15));
       if(!drunk)return;
       player.mp-=drunk;
       addLog(`🕷️ ${this.name} drinks ${drunk} mana.`,'warn');
     },
     onClear({groups}){if(groups.some(({cells})=>cells.length>=4))this.loose=true;},
     status(){return this.loose?'Shaken off':'Drinks mana this turn';}},
    {id:'glass_drifter',name:'Glass Drifter',art:'🪼',maxHp:140,atk:52,turns:2,gold:11,xp:13,
     tip:'Its glass bell takes 40% less damage. A combo of 2 cracks it until its next turn.',
     onTurn(){this.cracked=false;},
     onClear(){
       if(this.cracked||combo<2)return;
       this.cracked=true;
       addLog(`🪼 The glass of ${this.name} cracks!`,'shape');
       foeShow('talk','foiled');
     },
     hurt(damage){return this.cracked?damage:damage*.6;},
     status(){return this.cracked?'Cracked: takes full damage':'Glass bell: takes 40% less damage';}},
    {id:'moss_pilot',name:'Moss Pilot',art:'🍄',maxHp:180,atk:46,turns:3,gold:11,xp:14,
     tip:'Puts spores on gems. Every spore hurts you each turn until you clear it.',
     onStart(){markGems('^',2);},
     onTurn(){
       const spores=board.flat().filter(tile=>markOf(tile)?.id==='spore').length;
       foeShow('drain',cellsWhere(tile=>markOf(tile)?.id==='spore'),'hp','#c4f05c');
       if(spores)hurtPlayer(Math.max(1,Math.round(spores*this.atk*.025)),`🍄 ${spores} spore${spores>1?'s':''} sting you!`);
       if(!transitioning)markGems('^',Math.min(2,SPORE_LIMIT-spores));
     }},
    {id:'pebblekin',name:'Pebblekin',art:'☄️',maxHp:210,atk:42,turns:2,gold:11,xp:14,
     tip:'Calls floating rocks. Each one makes its attack 10% stronger. Clear a gem beside a rock to break it.',
     onStart(){placeTiles('drift_rock',2,1);},
     onTurn(){placeTiles('drift_rock',Math.min(2,ROCK_LIMIT-countTiles('drift_rock')),1);},
     attack(damage){return damage*(1+.1*countTiles('drift_rock'));}},
    {id:'hush',name:'Hush',art:'👁️',maxHp:150,atk:55,turns:2,gold:12,xp:15,feedHeal:.008,
     tip:'Reads the color you clear most. Next turn, clearing that color heals it.',
     onStart(){this.seen={};},
     onClear({tally}){for(const color of MATCH_COLORS)this.seen[color]=(this.seen[color]||0)+(tally[color]||0);},
     onTurn(){
       const [color,count]=Object.entries(this.seen).sort((a,b)=>b[1]-a[1])[0]||[];
       this.seen={};
       this.feedsOn=count?color:'';
       if(!count)return;
       foeShow('pulse',color);
       foeShow('say',`Feeds on ${COLOR_NAMES[color]}`);
     },
     status(){return this.feedsOn?`Feeds on ${GEM_ICONS[this.feedsOn]} this turn`:'Listening...';}},
    {id:'rust_swarm',name:'Rust Swarm',art:'🦟',maxHp:135,atk:44,turns:2,gold:10,xp:13,
     tip:'Its attack grows 12% every turn. A group of 5 or more scatters the swarm.',
     onStart(){this.swarm=0;},
     onTurn(){this.swarm=Math.min(8,this.swarm+1);},
     attack(damage){return damage*(1+.12*this.swarm);},
     onClear({groups}){
       if(!this.swarm||!groups.some(({cells})=>cells.length>=5))return;
       this.swarm=0;
       addLog(`🦟 ${this.name} scatters!`,'shape');
       foeShow('talk','foiled');
     },
     status(){return this.swarm?`Swarm: +${this.swarm*12}% attack`:'';}},
    {id:'zero_tumbler',name:'Zero Tumbler',art:'🙃',maxHp:165,atk:52,turns:2,gold:11,xp:14,
     tip:'Every 2 turns it flips the whole board upside down.',
     onTurn(){
       if(this.turnsAlive%2)return;
       flipBoard();
       addLog(`🙃 ${this.name} turns everything upside down!`,'warn');
       floatTxt('FLIP!','#9fd0ff');
     },
     status(){return this.turnsAlive%2?'Flips the board next turn':'Flips the board in 2 turns';}},
    {id:'scout_probe',name:'Scout Probe',art:'🛰️',maxHp:155,atk:46,turns:2,gold:11,xp:14,learned:0,
     tip:'Studies you. Each card you play makes its next hit 20% harder.',
     onCard(){this.learned=Math.min(6,this.learned+1);},
     attack(damage){return damage*(1+.2*this.learned);},
     onAttack(){this.learned=0;},
     status(){return this.learned?`Next hit +${this.learned*20}%`:'';}}
  ],
  strong:[
    {id:'star_strider',name:'Star Strider',art:'🛸',type:'Giant',maxHp:440,atk:78,turns:2,gold:30,xp:36,
     tip:'Every two turns it pulls four rows sideways.',
     onTurn(){
       if(this.turnsAlive%2)return;
       const slide=slideRows();
       if(!slide)return;
       addLog(`🛸 ${this.name} pulls four rows to the ${slide.step>0?'right':'left'}.`,'warn');
       floatTxt(slide.step>0?'PULL ➡':'⬅ PULL','#9fd0ff');
     },
     status(){return this.turnsAlive%2?'Pulls four rows this turn':'Pulls four rows in 2 turns';}},
    {id:'brood_lantern',name:'Brood Lantern',art:'🏮',type:'Hive Mother',maxHp:400,atk:70,turns:2,gold:30,xp:36,
     tip:`Lays pods that hatch after ${POD_AGE} turns and bite. Clear gems beside a pod twice to break it.`,
     onStart(){placeTiles('star_pod',2,2);},
     onTurn(){
       const ready=[];
       board.forEach((row,r)=>row.forEach((tile,c)=>{
         if(tile?.special!=='star_pod')return;
         tile.age=(tile.age||0)+1;
         if(tile.age>=POD_AGE)ready.push([r,c]);
       }));
       for(const [r,c] of ready)calmGem(r,c);
       if(ready.length)foeShow('say','Pods hatch and bite');
       if(ready.length)hurtPlayer(Math.round(ready.length*this.atk*.3),`🏮 ${ready.length} pod${ready.length>1?'s hatch and bite':' hatches and bites'} you!`);
       if(!transitioning&&this.turnsAlive%2===0)placeTiles('star_pod',2,2);
     },
     status(){
       const ages=board.flat().filter(tile=>tile?.special==='star_pod').map(tile=>tile.age||0);
       const left=POD_AGE-Math.max(...ages);
       return !ages.length?'':left===1?'⚠️ Pods hatch this turn!':`Pods hatch in ${left} turns`;
     }},
    {id:'echo_twin',name:'Echo Twin',art:'👥',type:'Phantom',maxHp:380,atk:80,turns:2,gold:30,xp:36,
     tip:'Fades every third turn. While it is faded, it takes half damage.',
     onTurn(){this.faded=this.turnsAlive%3===2;},
     hurt(damage){return this.faded?damage/2:damage;},
     status(){return this.faded?'Faded: takes half damage':this.turnsAlive%3===1?'Fades next turn':'Solid';}},
    {id:'void_collector',name:'Void Collector',art:'🎭',type:'Thief',maxHp:360,atk:74,turns:2,gold:36,xp:38,
     tip:'Takes a card from your hand every three turns. Deal enough damage to get it back.',
     onStart(){this.taken=[];},
     onTurn(){
       this.giveBack();
       if(this.turnsAlive%3!==1||!hand.length||this.taken.length)return;
       const card=pickOne(hand);
       hand.splice(hand.indexOf(card),1);
       this.taken=[card];
       this.owed=Math.max(0,this.hp-Math.round(this.maxHp*.12));
       addLog(`🎭 ${this.name} takes ${CARDS[card.id].name}!`,'warn');
       renderHand();
     },
     onMove(){this.giveBack();},
     // The card goes back to the hand, or onto the deck when the hand is full.
     giveBack(){
       if(!this.taken.length||this.hp>this.owed)return;
       const card=this.taken.pop();
       (hand.length<handLimit()?hand:drawPile).push(card);
       addLog(`🎭 ${this.name} drops ${CARDS[card.id].name}.`,'shape');
       foeShow('talk','foiled');
       renderHand();
     },
     status(){return this.taken.length?`Holds ${CARDS[this.taken[0].id].name}: deal ${Math.max(1,this.hp-this.owed)} damage`:'';}},
    {id:'hour_eater',name:'Hour Eater',art:'⏳',type:'Timekeeper',maxHp:390,atk:74,turns:2,gold:32,xp:37,clock:HOURS,
     tip:`Every ${HOURS} turns it turns back time and wins back half of the health it lost. A group of 5 or more stops the clock.`,
     onStart(){this.before=this.hp;},
     wins(){return Math.max(0,Math.round((this.before-this.hp)/2));},
     onTurn(){
       if(--this.clock>0)return;
       if(this.stopped)addLog('⏳ The clock stands still.','sys');
       else healFoe(this.wins(),`⏳ ${this.name} turns back time.`);
       this.stopped=false;
       this.clock=HOURS;
       this.before=this.hp;
     },
     onClear({groups}){
       if(this.stopped||!groups.some(({cells})=>cells.length>=5))return;
       this.stopped=true;
       addLog('⏳ You stop the clock!','shape');
       foeShow('talk','foiled');
       floatTxt('CLOCK STOPPED!','#ffe28c');
     },
     status(){return this.stopped?'Clock stopped':`Turns back time ${this.clock===1?'next turn':`in ${this.clock} turns`}: +${this.wins()} HP`;}}
  ],
  cards:{
    pocket_star:{boss:'hollow_star',rarity:3,icon:'🌟',name:'Pocket Star',cost:[30,41,51,61],v:[4,9,14.5,21],kind:'board',
      aim:{hint:'Pick a gem.',fits:gem=>isColored(gem),why:'Pick a colored gem.',area:sameColor,choices:[['🌟','Swallow',0]]},
      text:v=>`Pick a gem. Swallow every gem of its color. Deal ${v} damage for each.`,
      play:async(v,card,{r,c})=>{
        const cells=sameColor(r,c);
        for(const [y,x] of cells)board[y][x]=null;
        cardEffect('smash',{cells});
        deal(v*cells.length);
        if(enemy.hp>0)await settleAfterPower();
      }},
    twin_stars:{boss:'hollow_star',rarity:3,icon:'✨',name:'Twin Stars',cost:[12,15,18,21],v:[2,3,4,5],kind:'board',
      aim:{hint:'Pick a gem.',fits:gem=>isColored(gem),why:'Pick a colored gem.',area:twinCells,choices:[['✨','Copy',0]]},
      text:v=>`Pick a gem. In ${v} rows, its column is copied to the left and right.`,
      play:async(v,card,{r,c})=>{
        const cells=twinCells(r,c,v);
        const middle=cells[0][1]+1;
        const copied=cells.filter(([y,x])=>isColored(board[y][middle])&&canSlide([y,x])&&baseGem(board[y][x])!==baseGem(board[y][middle]));
        for(const [y,x] of copied)board[y][x]=repaint(board[y][x],baseGem(board[y][middle]));
        await showChange(copied);
        await settleAfterPower();
      }}
  },
  icons:{pocket_star:'black-hole-bolas',twin_stars:'star-swirl'},
  marks:{'^':{id:'spore',icon:'',tip:'<b>Spores</b>Hurt you every enemy turn. Clear this gem to get rid of them.',
    look:{color:'#c4f05c',enter:'splash',thing:'<i class="foe-blob"></i>',says:'Puts spores on your gems'}}},
  covers:{black_hole:{held:true,tip:'<b>Black hole</b>This gem can\'t be moved. Match it where it is to shrink the hole.',
    look:{color:'#b277ff',enter:'swirl',creeps:true,gone:'hp',says:'The black hole grows'}}},
  tiles:{
    drift_rock:{icon:'🪨',name:'Floating rock',tip:'<b>Floating rock</b>Clear a gem beside it to break it.',
      look:{color:'#b9a8e0',thing:'🪨',says:n=>n>1?`Calls ${n} rocks`:'Calls a rock'}},
    star_pod:{icon:'🥚',name:'Pod',tip:'<b>Pod</b>Clear gems beside it twice to break it, before it hatches.',
      look:{color:'#ffb14d',thing:'🥚',gone:'hp',says:n=>n>1?`Lays ${n} pods`:'Lays a pod'}}
  }
});
