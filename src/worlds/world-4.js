'use strict';
// Elves, spirits and old trees. Most of them grow something on the board.
// See docs/worlds.md for everything a world can hold.

// ── THINGS THAT GROW ON SQUARES ──────────────────────
const plainSquare=(tile,r,c)=>isPlain(tile)&&!squares[`${r},${c}`];
const grownSquares=(...kinds)=>Object.keys(squares).filter(key=>kinds.includes(squares[key].kind));
const spotsOf=kind=>grownSquares(kind).map(key=>key.split(',').map(Number));
function growSquares(kind,count,limit){
  const room=limit-grownSquares(kind).length;
  coverSquares(kind,randomCells(Math.max(0,Math.min(count,room)),plainSquare));
}

// Vines creep from square to square. A few start on their own when none are left.
function spreadVines(count){
  for(let n=0;n<count;n++){
    const beside=(tile,r,c)=>plainSquare(tile,r,c)&&
      [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].some(spot=>squares[spot.join()]?.kind==='vine');
    const spot=randomCells(1,beside);
    coverSquares('vine',spot.length?spot:randomCells(1,plainSquare));
  }
}
const VINE_LIMIT=24;     // the board never fills up completely
const SQUEEZE_AT=12;
const BARK=1/7;          // the most one hit can take from the Bark Beetle

// ── SHAPES OF THE GROVE DRUID ────────────────────────
const DRUID_SHAPES=[
  {name:'Bear',effect:'takes half damage',hurt:.5},
  {name:'Elf',effect:'takes 40% more damage',hurt:1.4},
  {name:'Wolf',effect:'hits 40% harder',hit:1.4}
];
// It keeps a shape for two turns.
const druidShape=turn=>DRUID_SHAPES[Math.floor((turn+1)/2)%3];

// Every gem of one color becomes the other. Charged hero gems keep their color,
// so the trade is called off if that would finish a line.
function tradeColors(one,other){
  const before=board;
  const swap={[one]:other,[other]:one};
  board=board.map(row=>row.map(tile=>typeof tile==='string'&&swap[tile.charAt(0)]?swap[tile.charAt(0)]+tile.slice(1):tile));
  if(!findMatches().length){
    foeShow('say',`Trades ${COLOR_NAMES[one]} and ${COLOR_NAMES[other]}`);
    return true;
  }
  board=before;
  return false;
}

const MUSHROOM_TIP='<b>Mushroom</b>Bursts and poisons you when it is fully grown. Clear this gem to pick it.';
const FLOWER_TIP='<b>Flower</b>Clear this gem and the flower heals you.';

addWorld(4,{
  name:'Elder Glen',
  cave:'sentinel',
  strength:7.8,
  boss:{
    id:'briar_wyrm',name:'Briar Wyrm',art:'🐲',maxHp:335,atk:44,turns:2,gold:120,xp:105,
    poisonPlayer:true,poisonAmt:1,
    tip:`Its vines spread and hold gems in place. Match a held gem to cut the vine and hurt the wyrm. At ${SQUEEZE_AT} vines it squeezes you every turn.`,
    onStart(){spreadVines(5);},
    onTurn(){
      const room=VINE_LIMIT-grownSquares('vine').length;
      spreadVines(Math.min(room,this.hp<this.maxHp/2?4:2));
      if(grownSquares('vine').length>=SQUEEZE_AT)foeShow('drain',spotsOf('vine'),'hp','#7fd04a');
      if(grownSquares('vine').length>=SQUEEZE_AT)hurtPlayer(Math.round(this.atk*.2),'🌿 The vines squeeze you!');
    },
    vineCut(){dealEnemyDmg(share(.014));},
    status(){
      const vines=grownSquares('vine').length;
      return vines>=SQUEEZE_AT?`${vines} vines: squeezing you every turn!`:`${vines} vines. It squeezes at ${SQUEEZE_AT}`;
    }
  },
  basic:[
    {id:'marsh_wisp',name:'Marsh Wisp',art:'🔥',type:'Spirit',maxHp:190,atk:56,turns:2,gold:6,xp:8,
     tip:'Its light rests on one gem and moves every turn. Clear that gem to burn away 12% of its health.',
     onStart(){this.shine();},
     onTurn(){this.shine();},
     shine(){
       for(const key of grownSquares('wisp_light'))delete squares[key];
       growSquares('wisp_light',1,1);
     }},
    {id:'briar_sprite',name:'Briar Sprite',art:'🌹',type:'Trickster',maxHp:165,atk:58,turns:2,gold:6,xp:8,
     tip:'Ties gems down with vines. A tied gem cannot be moved. Match it where it is to cut it loose.',
     onStart(){growSquares('vine',4,10);},
     onTurn(){growSquares('vine',2,10);}},
    {id:'puffcap',name:'Puffcap',art:'🍄',type:'Toxic',maxHp:185,atk:46,turns:3,gold:6,xp:8,
     tip:'Grows a mushroom every turn. After 3 turns it bursts and poisons you. Clear the gem on its square to pick it first.',
     onStart(){growSquares('spore_1',1,9);},
     onTurn(){
       const burst=grownSquares('spore_3');
       for(const key of burst)delete squares[key];
       for(const size of [2,1])for(const key of grownSquares('spore_'+size))squares[key].kind='spore_'+(size+1);
       growSquares('spore_1',1,9);
       if(!burst.length)return;
       playerPoison=Math.min(8,playerPoison+burst.length);
       addLog(`🍄 ${burst.length>1?`${burst.length} mushrooms burst`:'A mushroom bursts'}. +${burst.length} poison`,'warn');
     }},
    {id:'elven_archer',name:'Elven Archer',art:'🏹',type:'Marksman',maxHp:150,atk:54,turns:2,gold:7,xp:9,
     tip:'Takes aim to hit 35% harder. Clear a group of 4 or more before it shoots to spoil its aim.',
     onStart(){this.aiming=true;},
     attack(damage){return this.aiming?damage*1.35:damage;},
     onClear({groups}){
       if(!this.aiming||!groups.some(group=>group.cells.length>=4))return;
       this.aiming=false;
       addLog('🏹 You spoil its aim.','shape');
       foeShow('talk','foiled');
     },
     onAttack(){this.aiming=true;},
     status(){return this.aiming?'Taking aim: hits 35% harder':'Its aim is spoiled';}},
    {id:'old_stag',name:'Old Stag',art:'🦌',type:'Beast',maxHp:205,atk:46,turns:3,gold:6,xp:9,
     tip:'Paws at a row, then charges through it: you take a hit and the gems scatter. Clear 3 gems in that row first to trip it.',
     onStart(){this.pickPath();},
     pickPath(){
       this.path=Math.floor(chance()*ROWS);
       this.toTrip=3;
       coverSquares('stag_path',randomCells(COLS,(tile,r)=>r===this.path),99);
     },
     onClear({cells}){
       if(this.path===undefined)return;
       this.toTrip-=cells.filter(([r])=>r===this.path).length;
       if(this.toTrip>0)return;
       this.leavePath();
       dealEnemyDmg(share(.1));
       addLog('🦌 The stag trips!','shape');
       foeShow('talk','foiled');
       floatTxt('TRIPPED!','#f5c842');
     },
     leavePath(){
       for(const key of grownSquares('stag_path'))delete squares[key];
       this.path=undefined;
     },
     onTurn(){
       if(this.turnsAlive%2)return;
       if(this.path!==undefined){
         scatterRow(this.path);
         foeShow('jolt',this.path);
         foeShow('say','Charges through the row!');
         this.leavePath();
         hurtPlayer(Math.round(this.atk*.3),'🦌 The stag charges!');
         if(transitioning)return;
       }
       this.pickPath();
     },
     status(){
       if(this.path===undefined)return '';
       return `Charges in ${2-this.turnsAlive%2} turn${this.turnsAlive%2?'':'s'}. Clear ${this.toTrip} more in its row`;
     }},
    {id:'mischief_pixie',name:'Mischief Pixie',art:'🧚',type:'Trickster',maxHp:170,atk:54,turns:2,gold:6,xp:8,
     tip:'Every 2 turns two colors trade places on the whole board.',
     onStart(){this.pickColors();},
     pickColors(){this.trade=shuffle(['R','B','G','Y','P']).slice(0,2);},
     onTurn(){
       if(this.turnsAlive%2)return;
       const [one,other]=this.trade;
       if(tradeColors(one,other)){
         addLog(`🧚 All ${COLOR_NAMES[one]} and ${COLOR_NAMES[other]} gems trade places!`,'warn');
         floatTxt('COLOR TRADE!','#ffb3f0');
       }
       this.pickColors();
     },
     status(){return `${this.turnsAlive%2?'Next turn':'In 2 turns'} ${this.trade.map(color=>COLOR_NAMES[color]).join(' and ')} trade places`;}},
    {id:'bark_beetle',name:'Bark Beetle',art:'🪲',type:'Armored',maxHp:180,atk:50,turns:2,gold:6,xp:8,
     tip:'Its shell is so thick that one hit takes at most a seventh of its health. Many small hits work best.',
     hurt(damage){return Math.min(damage,share(BARK));},
     status(){return `One hit deals at most ${share(BARK)}`;}},
    {id:'magpie',name:'Greedy Magpie',art:'🐦',type:'Beast',maxHp:155,atk:46,turns:2,gold:7,xp:8,
     tip:'Wants your cards. Each card in your hand makes it hit 12% harder.',
     attack(damage){return damage*(1+.12*hand.length);},
     status(){return hand.length?`${hand.length} card${hand.length>1?'s':''} in hand: attack +${hand.length*12}%`:'';}}
  ],
  strong:[
    {id:'walking_oak',name:'Walking Oak',art:'🌳',type:'Healer',maxHp:370,atk:64,turns:2,gold:24,xp:30,loot:'idol',card:'heart_of_oak',
     tip:'Its roots hold gems in place. It heals for every root left on the board. Match the held gems to cut them.',
     onStart(){growSquares('oak_root',3,8);},
     onTurn(){
       foeShow('drain',spotsOf('oak_root'),'foe','#c98a4a');
       healFoe(share(.007)*grownSquares('oak_root').length,'🌳 The roots drink.');
       if(this.turnsAlive%2===0)growSquares('oak_root',2,8);
     },
     status(){
       const roots=grownSquares('oak_root').length;
       return roots?`${roots} root${roots>1?'s':''}: heals ${roots*share(.007)} each turn`:'No roots: it cannot heal';
     }},
    {id:'grove_druid',name:'Grove Druid',art:'🐻',type:'Shifter',maxHp:370,atk:68,turns:2,gold:22,xp:28,loot:'tonic',card:'wild_shape',
     tip:'Changes shape every 2 turns. The bear takes half damage, the elf takes 40% more and the wolf hits 40% harder.',
     attack(damage){return damage*(druidShape(this.turnsAlive+turnsToAttack()).hit||1);},
     hurt(damage){return damage*(druidShape(this.turnsAlive).hurt||1);},
     status(){
       const {name,effect}=druidShape(this.turnsAlive);
       const soon=this.turnsAlive%2===0;
       return `${name}: ${effect}. ${druidShape(this.turnsAlive+2).name} in ${soon?'1 turn':'2 turns'}`;
     }},
    {id:'star_weaver',name:'Star Weaver',art:'🌟',type:'Caster',maxHp:330,atk:66,turns:2,gold:22,xp:28,loot:'ink',card:'falling_star',
     tip:'Lights up gems of one color every turn. Each lit gem you clear makes its next hit 16% stronger.',
     onStart(){this.power=0;this.weave();},
     onTurn(){this.weave();},
     weave(){
       board.forEach(row=>row.forEach((tile,c)=>{if(typeof tile==='string'&&tile.charAt(1)==='&')row[c]=withoutMark(tile);}));
       this.color=pickOne(MATCH_COLORS);
       markGems('&',9,tile=>baseGem(tile)===this.color);
     },
     onClear({marks}){
       if(!marks['&'])return;
       this.power=Math.min(5,this.power+marks['&']);
       addLog(`🌟 The stars feed its next hit: +${this.power*16}%`,'warn');
     },
     attack(damage){return damage*(1+this.power*.16);},
     onAttack(){this.power=0;},
     status(){return `Lit color: ${COLOR_NAMES[this.color]}. Next hit +${this.power*16}%`;}},
    {id:'dryad',name:'Dryad',art:'🌸',type:'Healer',maxHp:380,atk:66,turns:2,gold:22,xp:28,loot:'tonic',card:'spring_bloom',
     tip:'Opens flowers on the board. Clear the gem on a flower and it heals you. Leave it for 2 turns and it heals the dryad.',
     onStart(){growSquares('flower_1',2,6);},
     onTurn(){
       const old=grownSquares('flower_2');
       for(const key of old)delete squares[key];
       for(const key of grownSquares('flower_1'))squares[key].kind='flower_2';
       if(old.length)healFoe(share(.03)*old.length,'🌸 The flowers heal the dryad.');
       growSquares('flower_1',2,6);
     }},
    {id:'fae_drake',name:'Fae Drake',art:'🦋',type:'Swift',maxHp:350,atk:70,turns:2,gold:22,xp:28,loot:'storm_vial',card:'fae_dust',
     tip:'Too quick to catch. It takes half damage unless your combo is 2 or higher.',
     hurt(damage){return combo>=2?damage:damage/2;},
     status(){return combo>=2?'Caught! It takes full damage':'Takes half damage below combo 2';}}
  ],
  covers:{
    vine:{icon:'<b></b>',held:true,tip:'<b>Vine</b>This gem can\'t be moved. Match it where it is to cut the vine.',
      look:{color:'#7fd04a',enter:'grow',creeps:true,freed:()=>enemy.vineCut?'foe':'',says:'Vines spread'},
      cleared(){enemy.vineCut?.();}},
    oak_root:{icon:'<b></b>',held:true,tip:'<b>Root</b>This gem can\'t be moved. Match it where it is to cut the root.',
      look:{color:'#c98a4a',enter:'grow',says:'Roots grab your gems'}},
    wisp_light:{icon:'<b></b>',tip:'<b>Wisp light</b>Clear this gem to burn the wisp.',
      look:{color:'#7fe8ff',enter:'splash',creeps:true,quiet:true,freed:'foe',says:'Its light moves'},cleared(){
      const burn=share(.12);
      dealEnemyDmg(burn);
      addLog(`🔥 You catch the light: ${burn} dmg`,'shape');
      foeShow('talk','foiled');
      floatTxt('CAUGHT!','#7fe8ff');
    }},
    spore_1:{icon:'<b>🍄</b>',tip:MUSHROOM_TIP,look:{color:'#c06bff',enter:'grow',says:'Grows a mushroom'}},
    spore_2:{icon:'<b>🍄</b>',tip:MUSHROOM_TIP,look:{color:'#c06bff',enter:'swell',from:'spore_1'}},
    spore_3:{icon:'<b>🍄</b>',tip:MUSHROOM_TIP,look:{color:'#c06bff',enter:'swell',from:'spore_2',gone:'hp'}},
    flower_1:{icon:'<b>🌸</b>',tip:FLOWER_TIP,cleared:pickFlower,look:{color:'#ff9cc8',enter:'grow',freed:'hp',says:'Opens flowers'}},
    flower_2:{icon:'<b>🌸</b>',tip:FLOWER_TIP,cleared:pickFlower,look:{color:'#ff9cc8',enter:'swell',from:'flower_1',freed:'hp',gone:'foe'}},
    stag_path:{tip:'<b>In its way</b>The stag will charge through this row. Clear gems here to trip it.',
      look:{color:'#ffb04a',enter:'zap',order:'right',quiet:true,gone:'hp',says:'Picks a row to charge'}}
  },
  marks:{'&':{id:'starlit',icon:'<b>✦</b>',tip:'<b>Starlit</b>Clearing this gem makes the next hit stronger.',
    look:{color:'#ffe27a',enter:'splash',quiet:true,freed:'foe',says:'Lights up gems'}}},
  icons:{heart_of_oak:'oak',wild_shape:'deer-track',falling_star:'star-formation',spring_bloom:'berry-bush',fae_dust:'sparkles'},
  cards:{
    heart_of_oak:{from:'walking_oak',rarity:4,icon:'🌳',name:'Heart of Oak',cost:[17,20,24,27],v:[33,40,55,65],kind:'heal',
      text:v=>`Heal ${boosted(v)} health. Gain ${boosted(v)} shield.`,play:v=>{heal(v);guard(v);}},
    wild_shape:{from:'grove_druid',rarity:4,icon:'🐻',name:'Wild Shape',cost:[14,21,27,33],v:[90,145,195,255],kind:'attack',
      text:v=>`Deal ${cardDamage(v)} damage. Below half health, also heal ${boosted(Math.round(v*.6))}.`,
      play:v=>{if(player.hp<player.maxHp/2)heal(Math.round(v*.6));deal(v);}},
    falling_star:{from:'star_weaver',rarity:4,icon:'🌟',name:'Falling Star',cost:[14,21,27,33],v:[6.5,10.5,14,18.5],kind:'attack',
      text:v=>`Deal damage for every purple gem on the board. Now: ${cardDamage(starPower(v))} damage.`,play:v=>deal(starPower(v))},
    spring_bloom:{from:'dryad',rarity:4,icon:'🌸',name:'Spring Bloom',cost:[12,15,18,20],v:[6,8,10,12],kind:'board',
      text:v=>`Turn ${v} random gems green. Heal ${boosted(v*4)} health.`,play:v=>{heal(v*4);return paintGems('G',v);}},
    fae_dust:{from:'fae_drake',rarity:4,icon:'🦋',name:'Fae Dust',cost:[11,14,18,20],v:[2,3,4,5],kind:'board',
      text:v=>`Turn ${v} random gem${v>1?'s':''} wild. Add 1 to your combo.`,play:v=>{addCombo(1);return paintGems('W',v);}}
  }
});

const starPower=v=>Math.round(v*board.flat().filter(tile=>baseGem(tile)==='P').length);

function pickFlower(){
  const amount=Math.round(player.maxHp*.05);
  talentHeal(amount);
  addLog(`🌸 You pick a flower: +${amount} HP`,'heal');
}

// Shuffles the gems of one row, and never into a finished line.
function scatterRow(r){
  const columns=board[r].map((tile,c)=>c).filter(c=>typeof board[r][c]==='string'&&!'SK'.includes(board[r][c])&&!isHeld(r,c));
  const before=columns.map(c=>board[r][c]);
  for(let tries=0;tries<30;tries++){
    const mixed=shuffle(before.slice());
    columns.forEach((c,i)=>{board[r][c]=mixed[i];});
    if(!findMatchGroups().length)return;
  }
  columns.forEach((c,i)=>{board[r][c]=before[i];});
}
