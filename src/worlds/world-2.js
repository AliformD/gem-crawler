'use strict';
// Fire and volcanoes.
// See docs/worlds.md for everything a world can hold.

// ── BURNING GEMS ─────────────────────────────────────
// A burning gem moves and matches like any other. Each one costs health on every
// enemy turn until it is cleared.
const BURN_DAMAGE=2;
const FIRE='#ff8a2c';
const BURN_LIMIT=8;      // most burning gems on the board at once
const FUSES=['-','='];   // burning gems that turn into a bomb after 1 or 2 more turns
const BOMB_LIMIT=5;      // with this many bombs around, a fuse waits
const isBurning=tile=>typeof tile==='string'&&['*',...FUSES].includes(tile.charAt(1));
const burningGems=()=>cellsWhere(isBurning);
const gemCount=count=>`${count} burning gem${count===1?'':'s'}`;

function lightGems(count,limit=BURN_LIMIT,sign='*'){
  const lit=markGems(sign,Math.max(0,Math.min(count,limit-burningGems().length))).length;
  if(lit)addLog(`🔥 ${enemy.name} sets ${lit} gem${lit===1?'':'s'} on fire.`,'warn');
}
function burnPlayer(){
  const count=burningGems().length;
  foeShow('drain',burningGems(),'hp',FIRE);
  if(count)hurtPlayer(count*BURN_DAMAGE,`🔥 ${gemCount(count)}:`);
}
const burnStatus=()=>{
  const count=burningGems().length;
  return count?`${gemCount(count)}: -${count*BURN_DAMAGE} health a turn`:'';
};
// New fires start after the old ones burn, so there is always time to clear them.
const fireTurn=count=>function(){
  burnPlayer();
  if(!transitioning)lightGems(count);
};

// Fire jumps from burning gems to plain ones right beside them.
function spreadFire(count,limit){
  let lit=0;
  for(const [r,c] of shuffle(burningGems())){
    if(lit>=count||burningGems().length>=limit)break;
    const beside=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]].filter(([y,x])=>isPlain(board[y]?.[x]));
    if(!beside.length)continue;
    const [y,x]=pickOne(beside);
    board[y][x]=addMark(board[y][x],'*');
    lit++;
  }
  foeShow('creep');
  foeShow('say',lit?'The fire spreads':'');
  if(lit)addLog(`🔥 The fire spreads to ${lit} more gem${lit===1?'':'s'}.`,'warn');
}

// Fuses burn down one step a turn. The last step leaves a bomb.
function burnFuses(){
  let made=0;
  for(const [r,c] of cellsWhere(tile=>typeof tile==='string'&&FUSES.includes(tile.charAt(1)))){
    const step=FUSES.indexOf(board[r][c].charAt(1));
    if(step)board[r][c]=addMark(board[r][c],FUSES[step-1]);
    else if(board.flat().filter(tile=>tile==='K').length<BOMB_LIMIT){board[r][c]='K';made++;}
  }
  if(made)foeShow('say',made>1?`${made} gems turn into bombs`:'A gem turns into a bomb');
  if(made)addLog(`💣 ${made} burning gem${made===1?' turns into a bomb':'s turn into bombs'}.`,'warn');
}

// A coal is a rock that burns. Unlike a plain rock, it breaks when gems beside it clear.
const IMP_FIRES=4;        // the Cinder Imp stops here
const ANT_FIRES=24;       // so far the ants' fire can spread
const COAL_DAMAGE=4,COAL_LIMIT=3;
const hotCoals=()=>cellsWhere(tile=>tile?.special==='hot_coal');

// ── RISING LAVA ──────────────────────────────────────
// Lava fills the board from the bottom row up. Clearing a gem cools its square.
const LAVA_FLOW=11;       // squares per enemy turn
const LAVA_ROWS=5;       // it erupts when it climbs higher than this
const LAVA_BURN=3;       // this many squares cost 1 health a turn
const isLava=(r,c)=>squares[`${r},${c}`]?.kind==='lava';
const lavaCells=()=>cellsWhere((tile,r,c)=>isLava(r,c));
const lavaHeight=()=>Math.max(0,...lavaCells().map(([r])=>ROWS-r));

addWorld(2,{
  name:'Ashfall Steps',
  cave:'world-2',
  strength:5.6,
  marks:{'*':{id:'burning',tip:`<b>Burning</b>Costs ${BURN_DAMAGE} health every enemy turn. Clear it to put it out.`,
    look:{color:FIRE,enter:'rise',thing:'🔥',says:n=>`Sets ${n>1?n+' gems':'a gem'} on fire`}},
    '=':{id:'fuse2',tip:`<b>Burning</b>Costs ${BURN_DAMAGE} health every enemy turn. Turns into a bomb in 2 turns. Clear it to put it out.`,
      look:{color:FIRE,enter:'rise',thing:'🔥',says:'Sets a gem on fire'}},
    '-':{id:'fuse1',tip:`<b>Burning</b>Costs ${BURN_DAMAGE} health every enemy turn. Turns into a bomb next turn. Clear it to put it out.`,
      look:{color:FIRE,quiet:true}}},
  covers:{lava:{tip:'<b>Lava</b>Burns you every enemy turn. Clear this gem to cool it.',
    look:{color:'#ff6a1c',enter:'rise',order:'up',gone:'hp',says:'The lava rises'}}},
  tiles:{hot_coal:{icon:'🪨',name:'Coal',tip:`<b>Coal</b>Costs ${COAL_DAMAGE} health every enemy turn. Clear gems beside it to break it.`,
    look:{color:FIRE,thing:'🔥',says:'Sets a rock on fire'},
    cracked(count){addLog(`💨 ${count>1?count+' coals break':'A coal breaks'} apart.`,'shape');}}},
  icons:{hound_bite:'wolf-head',magma_plate:'volcano',phoenix_plume:'feather',genie_favor:'magic-lamp',forge_hammer:'flat-hammer'},
  boss:{
    id:'basalt_king',name:'Basalt King',art:'🌋',type:'BOSS',isBoss:true,
    maxHp:355,atk:48,turns:2,gold:108,xp:94,
    tip:'Lava climbs the board and burns you. Clear gems in it to cool it. If it climbs past row 5, it erupts.',
    status(){return `Lava: row ${lavaHeight()} of ${LAVA_ROWS}`;},
    onTurn(){
      const heat=Math.ceil(lavaCells().length/LAVA_BURN);
      foeShow('drain',lavaCells(),'hp','#ff6a1c');
      if(heat)hurtPlayer(heat,'🌋 The lava burns you.');
      if(transitioning)return;
      const dry=randomCells(ROWS*COLS,(tile,r,c)=>tile!=='S'&&!isLava(r,c)).sort(([a],[b])=>b-a);
      coverSquares('lava',dry.slice(0,LAVA_FLOW));
      if(lavaHeight()<=LAVA_ROWS)return;
      for(const [r,c] of lavaCells())delete squares[`${r},${c}`];
      for(const [r,c] of randomCells(4,isPlain))board[r][c]='S';
      foeShow('say','The lava erupts');
      floatTxt('ERUPTION!','#ff7a2c');
      hurtPlayer(Math.round(this.atk*.6),'🌋 The lava erupts!');
    }
  },
  basic:[
    {id:'ember_newt',name:'Ember Newt',art:'🦎',maxHp:130,atk:40,turns:2,gold:5,xp:7,
     tip:'Sets a gem on fire each turn. If it still burns 2 turns later, it turns into a bomb.',
     status:burnStatus,
     onTurn(){
       burnPlayer();
       if(transitioning)return;
       burnFuses();
       lightGems(1,BURN_LIMIT,FUSES[1]);
     }},
    {id:'lava_crab',name:'Lava Crab',art:'🦀',type:'Armored',maxHp:150,atk:58,turns:2,gold:6,xp:8,shield:25,
     tip:'Its shell grows back 13 armor after every attack.',
     onAttack(){
       this.eShield=Math.min(this.maxEShield,this.eShield+13);
       addLog(`🦀 ${this.name}'s shell grows back.`,'warn');
     }},
    {id:'cinder_finch',name:'Cinder Finch',art:'🐦',maxHp:110,atk:32,turns:4,volley:2,gold:5,xp:6,
     tip:'Rests for a turn, then attacks twice.'},
    {id:'ash_iguana',name:'Ash Iguana',art:'🦎',type:'Healer',maxHp:155,atk:50,turns:3,gold:7,xp:9,
     tip:'Sets 2 gems on fire each turn, and heals 2% for each burning gem.',
     status:burnStatus,
     onTurn(){
       foeShow('drain',burningGems(),'foe',FIRE);
       healFoe(this.maxHp*.02*burningGems().length,`🦎 ${this.name} basks in the heat.`);
       burnPlayer();
       if(!transitioning)lightGems(2);
     }},
    {id:'cinder_imp',name:'Cinder Imp',art:'👿',maxHp:105,atk:46,turns:2,gold:6,xp:8,
     tip:`Sets a gem on fire after every move you make, until ${IMP_FIRES} burn at once.`,
     status:burnStatus,onTurn:burnPlayer,onMove(){lightGems(1,IMP_FIRES);}},
    {id:'fire_ants',name:'Wildfire Ants',art:'🐜',maxHp:125,atk:5,turns:2,gold:6,xp:8,
     tip:'It never bites. Its fire hits you once for each burning gem, and every turn it spreads to up to 3 gems more.',
     status(){const count=burningGems().length;return count?gemCount(count):'';},
     // The fire that burned before this turn does the damage, so the number on screen is right.
     attack(damage){return damage*(this.heat??burningGems().length);},
     onStart(){lightGems(2);},
     onTurn(){
       this.heat=burningGems().length;
       foeShow('drain',burningGems(),'hp',FIRE);
       if(this.heat)spreadFire(3,ANT_FIRES);
       else lightGems(2);
     },
     onYourTurn(){this.heat=undefined;}},
    {id:'cinder_monkey',name:'Cinder Monkey',art:'🐒',maxHp:130,atk:50,turns:2,gold:6,xp:8,
     tip:'Sets a rock on fire each turn. A burning rock hurts you every turn, but breaks when you clear gems beside it.',
     onTurn(){
       const count=hotCoals().length;
       foeShow('drain',hotCoals(),'hp',FIRE);
       if(count)hurtPlayer(count*COAL_DAMAGE,`🔥 ${count} burning rock${count===1?'':'s'}:`);
       if(transitioning||count>=COAL_LIMIT)return;
       // With no rock on the board it brings one along.
       const [spot]=[...randomCells(1,tile=>tile==='S'),...randomCells(1,isPlain)];
       if(!spot)return;
       board[spot[0]][spot[1]]={special:'hot_coal',type:'R',counter:1};
       addLog(`🐒 ${this.name} sets a rock on fire!`,'warn');
     },
     status(){const count=hotCoals().length;return count?`${count} burning rock${count===1?'':'s'}: -${count*COAL_DAMAGE} health a turn`:'';}},
    {id:'steam_toad',name:'Steam Toad',art:'🐸',maxHp:165,atk:76,turns:3,gold:6,xp:8,cooled:0,
     tip:'Full of hot steam. Each blue gem you clear makes its next hit 8% weaker, down to 40%.',
     attack(damage){return damage*(1-this.cooled*.08);},
     onClear({tally}){this.cooled=Math.min(7.5,this.cooled+(tally.B||0));},
     onAttack(){this.cooled=0;},
     status(){return this.cooled?`Cooled: hits ${this.cooled*8}% weaker`:'Boiling hot';}}
  ],
  strong:[
    {id:'hell_hound',name:'Hell Hound',art:'🐺',type:'Berserker',maxHp:370,atk:66,turns:2,gold:18,xp:21,
     loot:'goblet',card:'hound_bite',
     tip:'Sets a gem on fire each turn. Each burning gem makes its attack 4% stronger.',
     status:burnStatus,onTurn:fireTurn(1),
     attack:damage=>damage*(1+.04*burningGems().length)},
    {id:'magma_golem',name:'Magma Golem',art:'🗿',type:'Petrifier',maxHp:450,atk:68,turns:2,gold:20,xp:23,
     loot:'idol',card:'magma_plate',
     tip:'Sets 3 gems on fire each turn. Every second turn, up to 3 burning gems cool into stone.',
     status:burnStatus,
     onTurn(){
       burnPlayer();
       if(transitioning)return;
       if(this.turnsAlive%2===0){
         const cooled=randomCells(3,isBurning);
         for(const [r,c] of cooled)board[r][c]='S';
         if(cooled.length)addLog(`🪨 ${gemCount(cooled.length)} cooled into stone.`,'warn');
       }
       lightGems(3);
     }},
    {id:'phoenix',name:'Phoenix',art:'🐦‍🔥',type:'Healer',maxHp:300,atk:72,turns:2,gold:24,xp:28,
     loot:'tonic',card:'phoenix_plume',
     tip:'Sets 2 gems on fire each turn. If any still burn when it falls, it rises once with 35% health.',
     status:burnStatus,onTurn:fireTurn(2),
     onDeath(){
       const embers=burningGems();
       if(this.rose||!embers.length)return false;
       this.rose=true;
       foeShow('drain',embers,'foe',FIRE,'Rises from the embers');
       this.hp=Math.ceil(this.maxHp*.35);
       for(const [r,c] of embers)board[r][c]=withoutMark(board[r][c]);
       renderBoard();
       addLog(`🔥 ${this.name} rises from the embers!`,'warn');
       foeShow('talk','rise');
       floatTxt('IT RISES!','#ffb02c');
       return true;
     }},
    {id:'fire_genie',name:'Flame Genie',art:'🧞',type:'Drainer',maxHp:320,atk:74,turns:2,gold:22,xp:25,
     loot:'ink',card:'genie_favor',
     tip:'Turns 3 gems red each turn. Every red gem you clear burns 3 of your mana.',
     status(){return 'Red gems burn 3 mana each';},
     onTurn(){
       for(const [r,c] of randomCells(3,tile=>isPlain(tile)&&baseGem(tile)!=='R')){
         const before=board[r][c];
         board[r][c]=repaint(before,'R');
         if(findMatches().length)board[r][c]=before;   // it never makes a match for you
       }
       foeShow('say','Turns gems red');
     },
     onClear({tally}){
       const lost=Math.min(player.mp,(tally.R||0)*3);
       if(!lost)return;
       player.mp-=lost;
       floatTxt(`-${Math.round(lost)} mana`,'#6db7ff');
       addLog(`🧞 The red gems burn ${Math.round(lost)} of your mana.`,'warn');
     }},
    {id:'forge_giant',name:'Forge Giant',art:'🔨',type:'Berserker',maxHp:440,atk:62,turns:2,gold:21,xp:24,
     loot:'idol',card:'forge_hammer',
     tip:'Every second hit is a hammer blow for 70% more. Clear 5 or more gems in one group to stop the blow.',
     status(){return this.heavy?'Hammer raised':'';},
     attack(damage){return this.heavy?damage*1.7:damage;},
     onAttack(){
       this.heavy=!this.heavy;
       if(this.heavy)addLog(`🔨 ${this.name} raises the hammer.`,'warn');
     },
     onClear({groups}){
       if(!this.heavy||!groups.some(({cells})=>cells.length>=5))return;
       this.heavy=false;
       addLog(`🔨 ${this.name} drops the hammer.`,'shape');
       foeShow('talk','foiled');
       floatTxt('HAMMER DOWN!','#ffe28c');
     }}
  ],
  cards:{
    hound_bite:{from:'hell_hound',rarity:4,icon:'🐺',name:'Hound Bite',cost:[15,22,28,35],v:[80,130,175,235],kind:'attack',after:'R',
      text:v=>`Deal ${cardDamage(v)} damage. Double if you just cleared red gems.`,play:v=>deal(justCleared('R')?v*2:v)},
    magma_plate:{from:'magma_golem',rarity:4,icon:'🌋',name:'Magma Plate',cost:[20,24,28,32],v:[50,60,75,95],kind:'guard',
      text:v=>`Gain ${boosted(v)} shield. Deal ${cardDamage(v)} damage.`,play:v=>{guard(v);deal(v);}},
    phoenix_plume:{from:'phoenix',rarity:4,icon:'🪶',name:'Phoenix Plume',cost:[17,25,32,39],v:[37,60,80,105],kind:'heal',
      text:v=>`Heal ${boosted(v)} health. Double if you are below half health.`,play:v=>heal(player.hp<player.maxHp/2?v*2:v)},
    genie_favor:{from:'fire_genie',rarity:4,icon:'🧞',name:'Genie Favor',cost:[16,19,21,24],v:[10,14,19,25],kind:'trick',
      text:v=>`Draw 2 cards. Gain ${v} gold.`,play:v=>{drawCards(2);player.gold+=v;}},
    forge_hammer:{from:'forge_giant',rarity:4,icon:'🔨',name:'Forge Hammer',cost:[19,28,36,44],v:[105,200,300,410],kind:'attack',
      text:v=>`Break 2 stones. Deal ${cardDamage(v)} damage.`,
      play:async v=>{await breakStones(2);if(!transitioning)deal(v);}}
  }
});
