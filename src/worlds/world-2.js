'use strict';
// Fire and volcanoes.
// See docs/worlds.md for everything a world can hold.

// ── BURNING GEMS ─────────────────────────────────────
// A burning gem moves and matches like any other. Each one costs health on every
// enemy turn until it is cleared.
const BURN_DAMAGE=2;
const FIRE='#ff8a2c';
const BURN_LIMIT=10;     // most burning gems on the board at once
const isBurning=tile=>typeof tile==='string'&&tile.charAt(1)==='*';
const burningGems=()=>cellsWhere(isBurning);
const gemCount=count=>`${count} burning gem${count===1?'':'s'}`;

function lightGems(count){
  const lit=markGems('*',Math.min(count,BURN_LIMIT-burningGems().length)).length;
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
function spreadFire(count){
  let lit=0;
  for(const [r,c] of shuffle(burningGems())){
    if(lit>=count||burningGems().length>=BURN_LIMIT)break;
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

const COAL_ROWS=[4,7];   // where a thrown coal lands
const hotCoals=()=>board.flat().filter(tile=>tile?.special==='hot_coal').length;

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
  strength:3.5,
  marks:{'*':{id:'burning',tip:`<b>Burning</b>Costs ${BURN_DAMAGE} health every enemy turn. Clear it to put it out.`,
    look:{color:FIRE,enter:'rise',thing:'🔥',says:n=>`Sets ${n>1?n+' gems':'a gem'} on fire`}}},
  covers:{lava:{tip:'<b>Lava</b>Burns you every enemy turn. Clear this gem to cool it.',
    look:{color:'#ff6a1c',enter:'rise',order:'up',gone:'hp',says:'The lava rises'}}},
  tiles:{hot_coal:{icon:'🔥',name:'Hot coal',tip:'<b>Hot coal</b>Clear gems beside it twice to put it out. It blows up on the last row.',
    look:{color:FIRE,thing:'🔥',dust:true,says:'Throws a hot coal'},
    cracked(count){addLog(`💨 ${count>1?count+' coals go':'A coal goes'} out.`,'shape');},
    landed(){
      playSound('bomb');
      hurtPlayer(Math.round(enemy.atk*.6),'🔥 A hot coal blows up!');
    }}},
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
    {id:'ember_newt',name:'Ember Newt',art:'🦎',maxHp:130,atk:50,turns:2,gold:5,xp:7,
     tip:'Sets 2 gems on fire each turn. Burning gems hurt you every turn until you clear them.',
     status:burnStatus,onTurn:fireTurn(2)},
    {id:'lava_crab',name:'Lava Crab',art:'🦀',type:'Armored',maxHp:150,atk:58,turns:2,gold:6,xp:8,shield:25,
     tip:'Its shell grows back 13 armor after every attack.',
     onAttack(){
       this.eShield=Math.min(this.maxEShield,this.eShield+13);
       addLog(`🦀 ${this.name}'s shell grows back.`,'warn');
     }},
    {id:'cinder_finch',name:'Cinder Finch',art:'🐦',maxHp:110,atk:32,turns:1,gold:5,xp:6,
     tip:'Attacks twice every turn. Every second hit that takes health sets a gem on fire.',
     status:burnStatus,onTurn:burnPlayer,onHit(){if(secondHit(this))lightGems(1);}},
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
     tip:'Sets a gem on fire after every move you make.',
     status:burnStatus,onTurn:burnPlayer,onMove(){lightGems(1);}},
    {id:'fire_ants',name:'Wildfire Ants',art:'🐜',maxHp:125,atk:46,turns:2,gold:6,xp:8,
     tip:'Every turn fire jumps from up to 3 burning gems to the gems beside them. Put it out early.',
     status:burnStatus,
     onStart(){lightGems(2);},
     onTurn(){
       burnPlayer();
       if(transitioning)return;
       if(burningGems().length)spreadFire(3);
       else lightGems(2);
     }},
    {id:'cinder_monkey',name:'Cinder Monkey',art:'🐒',maxHp:130,atk:50,turns:2,gold:6,xp:8,
     tip:'Throws hot coals that fall with the gems. One on the last row blows up. Clear 2 gems beside a coal to put it out.',
     onStart(){this.throwCoal();},
     onTurn(){this.throwCoal();},
     throwCoal(){
       if(hotCoals()>=3)return;
       const [spot]=randomCells(1,(tile,r)=>isPlain(tile)&&r>=COAL_ROWS[0]&&r<=COAL_ROWS[1]);
       if(!spot)return;
       board[spot[0]][spot[1]]={special:'hot_coal',type:'R',counter:2};
       addLog(`🐒 ${this.name} throws a hot coal!`,'warn');
     },
     status(){const count=hotCoals();return count?`Hot coals: ${count}`:'';}},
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
     tip:'Sets 2 gems on fire each turn. Each burning gem makes its attack 6% stronger.',
     status:burnStatus,onTurn:fireTurn(2),
     attack:damage=>damage*(1+.06*burningGems().length)},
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
       floatTxt('IT RISES!','#ffb02c');
       return true;
     }},
    {id:'fire_genie',name:'Flame Genie',art:'🧞',type:'Drainer',maxHp:320,atk:74,turns:2,gold:22,xp:25,
     loot:'ink',card:'genie_favor',
     tip:'Sets 3 gems on fire each turn. They burn 3 of your mana each, not your health.',
     status(){
       const count=burningGems().length;
       return count?`${gemCount(count)}: -${count*3} mana a turn`:'';
     },
     onTurn(){
       const lost=Math.min(player.mp,burningGems().length*3);
       player.mp-=lost;
       foeShow('drain',burningGems(),'mp',FIRE);
       if(lost)addLog(`🧞 ${this.name} burns ${Math.round(lost)} of your mana.`,'warn');
       lightGems(3);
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
       floatTxt('HAMMER DOWN!','#ffe28c');
     }}
  ],
  cards:{
    hound_bite:{from:'hell_hound',rarity:4,icon:'🐺',name:'Hound Bite',cost:10,v:[15,19,24,30],kind:'attack',after:'R',
      text:v=>`Deal ${cardDamage(v)} damage. Double if you just cleared red gems.`,play:v=>deal(justCleared('R')?v*2:v)},
    magma_plate:{from:'magma_golem',rarity:4,icon:'🌋',name:'Magma Plate',cost:13,v:[16,21,26,32],kind:'guard',
      text:v=>`Gain ${boosted(v)} shield. Deal ${cardDamage(v)} damage.`,play:v=>{guard(v);deal(v);}},
    phoenix_plume:{from:'phoenix',rarity:4,icon:'🪶',name:'Phoenix Plume',cost:12,v:[18,23,29,36],kind:'heal',
      text:v=>`Heal ${boosted(v)} health. Double if you are below half health.`,play:v=>heal(player.hp<player.maxHp/2?v*2:v)},
    genie_favor:{from:'fire_genie',rarity:4,icon:'🧞',name:'Genie Favor',cost:5,v:[6,8,10,13],kind:'trick',
      text:v=>`Draw 2 cards. Gain ${v} gold.`,play:v=>{drawCards(2);player.gold+=v;}},
    forge_hammer:{from:'forge_giant',rarity:4,icon:'🔨',name:'Forge Hammer',cost:15,v:[26,33,41,51],kind:'attack',
      text:v=>`Break 2 stones. Deal ${cardDamage(v)} damage.`,
      play:async v=>{await breakStones(2);if(!transitioning)deal(v);}}
  }
});
