'use strict';
// Ice and snow.
// See docs/worlds.md for everything a world can hold.
//
// Most foes here freeze squares. A gem on a frozen square can't be moved, but
// it still matches where it is. Clearing it, or any gem beside it, breaks the ice.
const ICE_LIMIT=14;   // frozen squares at once, so the board never locks up
const isFrozen=(r,c)=>squares[`${r},${c}`]?.kind==='ice';
const frozenSquares=()=>Object.values(squares).filter(square=>square.kind==='ice').length;
const inTurns=count=>count===1?'next turn':`in ${count} turns`;

function freeze(cells){
  const fits=cells.filter(([r,c])=>typeof board[r]?.[c]==='string'&&isColored(board[r][c])&&!squares[`${r},${c}`]);
  const chosen=fits.slice(0,Math.max(0,ICE_LIMIT-frozenSquares()));
  coverSquares('ice',chosen);
  if(chosen.length){
    playSound('egg');
    addLog(`🧊 ${enemy.name} freezes ${chosen.length} gem${chosen.length>1?'s':''}.`,'warn');
  }
  return chosen.length;
}
const freezeRandom=(count,fits=()=>true)=>freeze(randomCells(count,(tile,r,c)=>isColored(tile)&&!isFrozen(r,c)&&fits(tile)));

// Breaks the ice next to everything a wave cleared.
function thaw({cells}){
  for(const [r,c] of cells)for(const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]])if(isFrozen(y,x))delete squares[`${y},${x}`];
}

// Slides a whole row one step. The gem at the end comes back in on the other
// side. Only rows that would not match by themselves are moved.
function slideRow(){
  const ways=shuffle(board.flatMap((_,r)=>[[r,1],[r,-1]]));
  for(const [r,step] of ways){
    const before=board[r];
    board[r]=before.map((_,c)=>before[(c-step+COLS)%COLS]);
    if(!findMatches().length){
      foeShow('slide',before.map((_,c)=>[[r,(c-step+COLS)%COLS],[r,c]]));
      foeShow('say','Slides a row');
      return [r,step];
    }
    board[r]=before;
  }
  return null;
}

// Drops one column a step. The lowest gem comes back on top. Only columns that
// would not match by themselves are moved. Returns the column.
function dropColumn(){
  const before=board;
  for(const c of shuffle(Array.from({length:COLS},(_,column)=>column))){
    board=before.map((row,r)=>row.map((tile,x)=>x===c?before[(r-1+ROWS)%ROWS][c]:tile));
    if(!findMatches().length){
      foeShow('slide',before.map((_,r)=>[[(r-1+ROWS)%ROWS,c],[r,c]]));
      foeShow('say','Pushes columns down');
      return c;
    }
  }
  board=before;
  return null;
}

// Turns gems white, but never into a finished line.
function snowOn(count){
  let done=0;
  for(const [r,c] of randomCells(ROWS*COLS,tile=>isColored(tile)&&baseGem(tile)!=='N')){
    const before=board[r][c];
    board[r][c]=repaint(before,'N');
    if(findMatches().length)board[r][c]=before;
    else if(++done===count)break;
  }
  foeShow('say','Covers gems in snow');
  return done;
}

const AVALANCHE_EVERY=4;
const AVALANCHE_BITE=.11;   // of the yeti's attack, for each frozen gem
const GROW_LIMIT=8;         // turns the snowman keeps growing

addWorld(5,{
  name:'Stillwind Peak',
  cave:'frost',
  strength:6.4,
  covers:{ice:{held:true,tip:'<b>Frozen</b>This gem can\'t be moved. Clear a gem beside it to break the ice.',
    look:{color:'#bff0ff',thing:'❄️',gone:'hp',says:n=>`Freezes ${n>1?n+' gems':'a gem'}`}}},

  boss:{
    id:'yeti',name:'Yeti',art:'🦍',maxHp:340,atk:42,turns:2,gold:132,xp:116,
    tip:'Freezes gems every turn. Every fourth turn an avalanche hits for each frozen gem. Clear gems beside the ice to break it.',
    untilAvalanche:AVALANCHE_EVERY,
    avalanche(){return Math.round(frozenSquares()*this.atk*AVALANCHE_BITE);},
    onTurn(){
      if(!this.roared&&this.hp<this.maxHp/2){
        this.roared=true;
        addLog('🦍 The Yeti roars! It freezes more gems now.','shape');
        floatTxt('ROAR!','#9fe6ff');
      }
      if(--this.untilAvalanche>0){
        freezeRandom(this.roared?5:3);
        return;
      }
      this.untilAvalanche=AVALANCHE_EVERY;
      const damage=this.avalanche(),blocked=Math.min(pShield,damage);
      squares={};
      if(!damage){
        addLog('🏔️ The avalanche finds no ice and rolls past.','sys');
        return;
      }
      pShield-=blocked;
      count('blocked',blocked);
      floatTxt('AVALANCHE!','#9fe6ff');
      if(damage>blocked)hurtPlayer(damage-blocked,'🏔️ Avalanche!');
      else addLog(`🛡️ Your shield stops the avalanche (${damage}).`,'sys');
    },
    onClear:thaw,
    status(){return `Avalanche ${inTurns(this.untilAvalanche)}: ${this.avalanche()} damage`;}
  },

  basic:[
    {id:'penguin',name:'Emperor Penguin',art:'🐧',maxHp:125,atk:56,turns:2,gold:8,xp:9,
      tip:'Huddles every other turn and takes half damage. Save big hits for when it stands up.',
      onTurn(){this.huddled=!this.huddled;},
      hurt(damage){return this.huddled?damage/2:damage;},
      status(){return this.huddled?'Huddled: takes half damage':'Standing: takes full damage';}},
    {id:'seal',name:'Leopard Seal',art:'🦭',maxHp:150,atk:58,turns:2,gold:8,xp:10,
      tip:'Every turn it slides one row of gems a step to the side.',
      onTurn(){
        const slid=slideRow();
        if(!slid)return;
        const [r,step]=slid;
        addLog(`🦭 ${this.name} slides row ${r+1} to the ${step>0?'right':'left'}.`,'warn');
      }},
    {id:'snow_fox',name:'Snow Fox',art:'🦊',maxHp:110,atk:62,turns:2,gold:9,xp:9,
      tip:'Freezes 2 gems of your own color every turn. Clear gems beside the ice to break it.',
      onTurn(){freezeRandom(2,tile=>baseGem(tile)===classData.color);},
      onClear:thaw},
    {id:'snowy_owl',name:'Snowy Owl',art:'🦉',maxHp:130,atk:60,turns:2,gold:8,xp:9,
      tip:'Every hit turns 2 gems white. Match 4 white gems to clear the whole row.',
      onHit(){
        const snowed=snowOn(2);
        if(!snowed)return;
        renderBoard();
        addLog(`🦉 ${this.name} covers ${snowed} gems in snow.`,'warn');
      }},
    {id:'snowman',name:'Snow Brute',art:'⛄',maxHp:205,atk:44,turns:3,gold:9,xp:11,
      tip:'Hits 10% harder every turn. A red group of 4 or more melts it back down.',
      snow:0,
      onTurn(){this.snow=Math.min(GROW_LIMIT,this.snow+1);},
      attack(damage){return damage*(1+this.snow*.1);},
      onClear({groups}){
        if(!this.snow||!groups.some(({color,cells})=>color==='R'&&cells.length>=4))return;
        this.snow=0;
        addLog(`🔥 ${this.name} melts back down.`,'shape');
        foeShow('talk','foiled');
        floatTxt('MELTED!','#ffb27a');
      },
      status(){return this.snow?`Attack +${this.snow*10}%`:'';}},
    {id:'snow_hare',name:'Snow Hare',art:'🐇',maxHp:115,atk:42,turns:2,gold:4,xp:9,stash:32,
      tip:'Runs off with a sack of gold and drops 4 of it every turn. Beat it fast to get what is left.',
      onTurn(){this.stash=Math.max(0,this.stash-4);},
      onDeath(){
        if(this.stash)addLog(`🐇 You take the sack: +${this.stash} gold`,'gold');
        player.gold+=this.stash;
        this.stash=0;
        return false;
      },
      status(){return this.stash?`Gold in its sack: ${this.stash}`:'Its sack is empty';}},
    {id:'lemmings',name:'Lemming Rush',art:'🐹',maxHp:140,atk:56,turns:2,gold:8,xp:9,
      tip:'Every turn 2 columns drop one step. The lowest gem comes back on top.',
      onTurn(){
        const dropped=[1,2].map(dropColumn).filter(column=>column!==null);
        if(dropped.length)addLog(`🐹 The rush pushes down column ${dropped.map(column=>column+1).join(' and ')}.`,'warn');
      }},
    {id:'musk_ox',name:'Musk Ox',art:'🐂',maxHp:195,atk:74,turns:3,gold:9,xp:11,
      tip:'Hits very hard. If your shield stops the whole hit, it is dazed and takes 50% more damage until it attacks again.',
      hurt(damage){return this.dazed?damage*1.5:damage;},
      onAttack(damage){
        this.dazed=!damage;
        if(!damage)addLog(`🐂 ${this.name} is dazed!`,'shape');
        if(!damage)foeShow('talk','foiled');
      },
      status(){return this.dazed?'Dazed: takes 50% more damage':'';}}
  ],

  strong:[
    {id:'polar_bear',name:'Polar Bear',art:'🐻‍❄️',maxHp:430,atk:66,turns:2,gold:19,xp:23,card:'bear_swipe',loot:'tooth',
      tip:'Rears up after every hit. The hit after that is 70% stronger.',
      attack(damage){return this.reared?damage*1.7:damage;},
      onAttack(){this.reared=!this.reared;},
      status(){return this.reared?'Reared up: hits 70% harder':'';}},
    {id:'walrus',name:'Old Walrus',art:'🦭',maxHp:440,atk:72,turns:3,gold:18,xp:22,card:'blubber',loot:'tooth',
      tip:'Thick blubber: small hits deal half damage. Save up for big ones.',
      thick(){return Math.round(this.maxHp*.04);},
      hurt(damage){return damage<this.thick()?damage/2:damage;},
      status(){return `Hits under ${this.thick()} deal half`;}},
    {id:'winter_wolf',name:'Winter Wolf',art:'🐺',maxHp:340,atk:66,turns:2,gold:17,xp:21,card:'wolf_pack',loot:'tooth',
      tip:'Every hit freezes 2 gems. It hits 6% harder for each frozen gem. Clear gems beside the ice to break it.',
      attack(damage){return damage*(1+frozenSquares()*.06);},
      onAttack(){freezeRandom(2);renderBoard();},
      onClear:thaw,
      status(){const ice=frozenSquares();return ice?`Attack +${ice*6}%`:'';}},
    {id:'ice_golem',name:'Ice Golem',art:'🧊',maxHp:450,atk:64,turns:2,gold:20,xp:24,card:'frost_breath',loot:'idol',
      tip:'Every third turn its breath freezes a block of 9 gems. Clear gems beside the ice to break it.',
      untilBreath:2,
      onTurn(){
        if(--this.untilBreath>0)return;
        this.untilBreath=3;
        freeze(blockCells(Math.floor(chance()*ROWS),Math.floor(chance()*COLS),3));
      },
      onClear:thaw,
      status(){return `Frost breath ${inTurns(this.untilBreath)}`;}},
    {id:'mammoth',name:'Woolly Mammoth',art:'🦣',maxHp:500,atk:60,turns:2,gold:22,xp:26,card:'mammoth_stomp',loot:'goblet',
      tip:'The more it is hurt, the harder it hits, up to 60% more.',
      fury(){return Math.round(60*(1-this.hp/this.maxHp));},
      attack(damage){return damage*(1+this.fury()/100);},
      status(){const fury=this.fury();return fury?`Attack +${fury}%`:'';}}
  ],

  cards:{
    bear_swipe:{from:'polar_bear',rarity:4,icon:'🐾',name:'Bear Swipe',cost:[14,20,26,31],v:[110,165,235,305],kind:'attack',
      text:v=>`Deal ${cardDamage(v)} damage, or ${cardDamage(Math.round(v*1.6))} on your last move before an attack.`,
      play:v=>deal(movesUntilAttack()<=1?Math.round(v*1.6):v)},
    blubber:{from:'walrus',rarity:4,icon:'🦭',name:'Blubber',cost:[15,19,22,25],v:[30,39,50,60],kind:'guard',
      text:v=>`Heal ${boosted(v)} health. Gain ${boosted(v)} shield.`,play:v=>{heal(v);guard(v);}},
    wolf_pack:{from:'winter_wolf',rarity:4,icon:'🐺',name:'Wolf Pack',cost:[14,20,26,31],v:[115,195,280,375],kind:'attack',
      text:v=>`Deal ${cardDamage(v)} damage. Draw a card if you already played one this turn.`,
      play:v=>{deal(v);if(cardsPlayedThisTurn>1)drawCards(1);}},
    frost_breath:{from:'ice_golem',rarity:4,icon:'🧊',name:'Frost Breath',cost:[13,16,19,20],v:[3,4,5,6],kind:'board',
      text:v=>`Turn up to ${v} stones into white gems.`,play:v=>breakStones(v,'N')},
    mammoth_stomp:{from:'mammoth',rarity:4,icon:'🦣',name:'Mammoth Stomp',cost:[19,26,31,38],v:[130,220,310,420],kind:'attack',
      text:v=>`Deal ${cardDamage(v)} damage. Break up to 2 stones.`,
      play:v=>{deal(v);if(enemy.hp>0)return breakStones(2);}},

    snowball:{boss:'yeti',rarity:3,icon:'☃️',name:'Snowball',cost:[14,20,26,31],v:[8,12.5,17.5,23],kind:'attack',
      text:v=>`Deal ${v} damage for each white gem on the board. Now: ${cardDamage(v*whiteGems())}.`,
      play:v=>deal(v*whiteGems())},
    yeti_roar:{boss:'yeti',rarity:3,icon:'🦍',name:'Yeti\'s Roar',cost:[20,25,29,33],v:[37,60,85,115],kind:'guard',
      text:v=>`Gain ${boosted(v)} shield. The enemy hits 40% weaker for 2 turns.`,
      play:v=>{guard(v);weakenEnemy(2);}}
  },
  icons:{
    bear_swipe:'polar-bear',blubber:'walrus-head',wolf_pack:'wolf-head',frost_breath:'ice-golem',mammoth_stomp:'mammoth',
    snowball:'snowman',yeti_roar:'sonic-shout'
  }
});
const whiteGems=()=>board.flat().filter(tile=>baseGem(tile)==='N').length;
