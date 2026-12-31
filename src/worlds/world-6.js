'use strict';
// Dinosaurs.
// See docs/worlds.md for everything a world can hold.
const PACK_LIMIT=3;
const HEAD_DOWN=1.4;       // a dome at full speed
const DAZE=.4;             // what each big group takes off it
const GRAZE_GEMS=3;
const SPIT_GEMS=2;
const VENOM_LIMIT=8;
const ARMOR_SHARE=.08;     // of full health
const ARMOR_REGROWTH=.03;
const CHARGE_COMBO=4;
const SAIL_COLORS=['R','B','G','Y','P'];

// The Tyrant's footprint: three toes and a heel.
const FOOTPRINT=['X.X.X','X.X.X','.XXX.','..X..'];
const STUMBLE=3;           // this many squares left or fewer, and it trips
const CRUSHED_STONES=3;
const STEP_DAMAGE=.06;     // of its attack, for each square left

const biggestGroup=groups=>Math.max(0,...groups.map(({cells})=>cells.length));
const footprintSquares=()=>Object.keys(squares).filter(key=>squares[key].kind==='footprint');
const venomGems=()=>board.flatMap((row,r)=>row.flatMap((gem,c)=>markOf(gem)?.id==='spit'?[[r,c]]:[]));

// Puts another color on a square without making a line by itself.
function regrowGem(r,c,not){
  const before=board[r][c];
  for(const color of shuffle(['R','B','Y','P','G'].filter(color=>color!==not))){
    board[r][c]=repaint(before,color);
    if(!findMatches().some(([y,x])=>y===r&&x===c))return true;
  }
  board[r][c]=before;
  return false;
}
function stampFootprint(){
  squares={};
  const top=Math.floor(chance()*(ROWS-FOOTPRINT.length+1)),left=Math.floor(chance()*(COLS-FOOTPRINT[0].length+1));
  const cells=FOOTPRINT.flatMap((line,r)=>[...line].flatMap((sign,c)=>sign==='X'?[[top+r,left+c]]:[]));
  coverSquares('footprint',cells);
  addLog('🦖 A huge shadow falls on the board. Clear the gems under it!','warn');
}

addWorld(6,{
  name:'Thunder Valley',
  cave:'world-6',
  strength:5.9,
  marks:{'!':{id:'spit',icon:'💧',tip:'<b>Venom</b>Poisons you if it is still here when the enemy attacks.',
    look:{color:'#9dff2e',enter:'splash',thing:'<i class="foe-blob"></i>',gone:'hp',says:'Spits venom'}}},
  icons:{crushing_jaws:'dinosaur-rex',thunder_step:'footprint'},
  covers:{footprint:{icon:'',tip:'<b>Shadow</b>The foot lands here. Clear this gem to weaken the stomp.',
    look:{color:'#ff7a3c',dust:true,gone:n=>n>STUMBLE?'hp':'',says:'Lifts its foot'}}},
  tiles:{dino_nest:{icon:'🪺',name:'Nest',tip:'<b>Nest</b>Clear a gem beside it and the Nest Mother gets angry.',
    look:{color:'#ff9a5c',thing:'🪺',freed:'foe',says:'Builds a nest'},
    cracked(){
      enemy.anger=Math.min(4,enemy.anger+1);
      addLog(`🪺 The nest breaks. ${enemy.name} is furious!`,'warn');
      floatTxt('ANGRY!','#ff7a3c');
    }}},
  boss:{
    id:'tyrant',name:'Old Tyrant',art:'🦖',maxHp:320,atk:40,turns:2,gold:135,xp:115,
    tip:'Clear the gems in its shadow before the foot lands. With 3 squares or fewer left, it trips and attacks later.',
    onStart(){stampFootprint();},
    onTurn(){
      if(!this.roared&&this.hp<=this.maxHp/2){
        this.roared=true;
        this.atk=Math.round(this.atk*1.15);
        addLog(`🦖 ${this.name} roars! Its attack is now ${this.atk}.`,'warn');
        floatTxt('ROAR!','#ff7a3c');
      }
      const left=footprintSquares();
      squares={};
      // It lifts its foot on even turns and stomps on odd ones, between its bites.
      if(this.turnsAlive%2===0){stampFootprint();return;}
      if(left.length<=STUMBLE){
        addLog(`🦖 ${this.name} trips!`,'shape');
        foeShow('talk','foiled');
        floatTxt('IT TRIPS!','#ffe28c');
        delayEnemy();
        return;
      }
      foeShow('say','Stomps down');
      const gems=left.map(key=>key.split(',').map(Number)).filter(([r,c])=>MATCH_COLORS.includes(baseGem(board[r][c])));
      for(const [r,c] of shuffle(gems).slice(0,CRUSHED_STONES))board[r][c]='S';
      hurtPlayer(Math.round(this.atk*STEP_DAMAGE*left.length),`🦶 ${this.name} stomps on ${left.length} squares!`);
    },
    status(){
      const left=footprintSquares().length;
      if(!left)return '';
      return left<=STUMBLE?'🦶 The next stomp will miss':`🦶 Next stomp: ${Math.round(this.atk*STEP_DAMAGE*left)} damage. ${left} squares left`;
    }
  },
  basic:[
    {id:'razor_raptor',name:'Razor Raptor',art:'🦖',maxHp:130,atk:50,turns:2,gold:7,xp:9,
     tip:'Calls a packmate every 2 turns. Each one makes it hit 20% harder. A group of 5 scares one away.',
     pack:0,
     onTurn(){
       if(this.turnsAlive%2||this.pack>=PACK_LIMIT)return;
       this.pack++;
       addLog(`🦖 A packmate joins ${this.name}.`,'warn');
     },
     attack(damage){return damage*(1+.2*this.pack);},
     onClear({groups}){
       if(!this.pack||biggestGroup(groups)<5)return;
       this.pack--;
       addLog('🦖 A packmate runs away!','shape');
       foeShow('talk','foiled');
     },
     status(){return this.pack?`🐾 Packmates: ${this.pack}`:'';}},
    {id:'dome_basher',name:'Dome Basher',art:'🦕',maxHp:195,atk:58,turns:3,gold:7,xp:9,
     tip:'Runs at you head first. Each group of 4 or more slows it down and weakens its next hit.',
     dazed:0,
     attack(damage){return damage*(HEAD_DOWN-DAZE*this.dazed);},
     onClear({groups}){
       if(biggestGroup(groups)<4||this.dazed>=2)return;
       this.dazed++;
     },
     onAttack(){this.dazed=0;},
     status(){return `💫 Speed: ${Math.round((HEAD_DOWN-DAZE*this.dazed)*100)}%`;}},
    {id:'fern_longneck',name:'Fern Longneck',art:'🦕',maxHp:225,atk:46,turns:3,gold:7,xp:9,
     tip:'Eats 3 green gems each turn and heals 1.5% for each. Clear the green before it does.',
     onTurn(){
       const meal=randomCells(GRAZE_GEMS,gem=>isPlain(gem)&&baseGem(gem)==='G').filter(([r,c])=>regrowGem(r,c,'G'));
       const eaten=meal.length;
       foeShow('drain',meal,'foe','#4bffa5');
       foeShow('say','Eats green gems');
       if(eaten)healFoe(this.maxHp*.015*eaten,`🌿 ${this.name} eats ${eaten} green gems.`);
     }},
    {id:'crested_spitter',name:'Crested Spitter',art:'🦎',maxHp:120,atk:52,turns:2,gold:7,xp:9,
     tip:'Spits on 2 gems before it attacks. Each one still on the board poisons you.',
     onStart(){this.spit();},
     spit(){
       if(markGems('!',SPIT_GEMS).length)addLog(`💧 ${this.name} spits venom on ${SPIT_GEMS} gems.`,'warn');
     },
     onAttack(){
       const left=venomGems();
       for(const [r,c] of left)board[r][c]=withoutMark(board[r][c]);
       if(left.length){
         playerPoison=Math.min(VENOM_LIMIT,playerPoison+left.length);
         addLog(`🤢 The venom splashes. +${left.length} poison`,'warn');
       }
       this.spit();
     },
     status(){const left=venomGems().length;return left?`💧 Venom gems left: ${left}`:'';}},
    {id:'cliff_swooper',name:'Cliff Swooper',art:'🦅',maxHp:95,atk:66,turns:2,gold:7,xp:9,
     tip:'Every second time it hurts you, it snatches a card from your hand. Block the whole hit to keep it.',
     onHit(){
       if(!hand.length||!secondHit(this))return;
       const [card]=hand.splice(Math.floor(chance()*hand.length),1);
       discardPile.push(card);
       addLog(`🦅 ${this.name} snatches ${CARDS[card.id].name} and drops it on the used pile.`,'warn');
     }},
    {id:'nippers',name:'Nipper Flock',art:'🦎',maxHp:130,atk:38,turns:1,gold:7,xp:9,scared:0,
     tip:'Bites twice every turn. Each group you clear scares some away and makes the next bites 10% weaker.',
     attack(damage){return damage*(1-this.scared*.1);},
     onClear({groups}){this.scared=Math.min(7,this.scared+groups.length);},
     onYourTurn(){this.scared=0;},
     status(){return this.scared?`Next bites ${this.scared*10}% weaker`:'';}},
    {id:'nest_mother',name:'Nest Mother',art:'🥚',maxHp:195,atk:46,turns:2,gold:7,xp:9,anger:0,
     tip:'Guards a nest on the board. Clear a gem beside it and she hits 25% harder for the rest of the fight.',
     onStart(){placeTiles('dino_nest',1,1);},
     onTurn(){if(!board.flat().some(tile=>tile?.special==='dino_nest'))placeTiles('dino_nest',1,1);},
     attack(damage){return damage*(1+.25*this.anger);},
     status(){return this.anger?`Attack +${this.anger*25}%`:'';}},
    {id:'sailback',name:'Sailback',art:'🦎',maxHp:195,atk:50,turns:3,gold:7,xp:9,
     tip:'Its sail glows in a new color each turn. Clear a group of that color or it heals 8%.',
     onStart(){
       this.glow=pickOne(SAIL_COLORS);
       this.show();
     },
     show(){
       foeShow('pulse',this.glow);
       foeShow('say',`Glows ${COLOR_NAMES[this.glow]}`);
     },
     onClear({groups}){if(groups.some(({color})=>color===this.glow))this.cooled=true;},
     onTurn(){
       if(!this.cooled)healFoe(share(.08),`🌞 ${this.name} warms its sail.`);
       this.cooled=false;
       this.glow=pickOne(SAIL_COLORS.filter(color=>color!==this.glow));
       this.show();
     },
     status(){return this.cooled?'It will not heal this turn':`Clear ${COLOR_NAMES[this.glow]} ${GEM_ICONS[this.glow]} or it heals ${share(.08)}`;}}
  ],
  strong:[
    {id:'spikeplate',name:'Spikeplate',type:'Spiked',art:'🦕',maxHp:400,atk:66,turns:2,gold:24,xp:26,loot:'tonic',card:'guardian_wall',
     tip:'Its tail stabs you when a move clears only 3 gems. Look for groups of 4.',
     // Only the first wave of a move counts, never what falls into place after it.
     onClear({groups}){
       if(this.stabbed)return;
       this.stabbed=true;
       if(biggestGroup(groups)===3)hurtPlayer(Math.round(this.atk*.07),`🦔 ${this.name} stabs back!`);
     },
     onMove(){this.stabbed=false;}},
    {id:'clubtail',name:'Clubtail',type:'Armored',art:'🪨',maxHp:380,atk:84,turns:3,gold:24,xp:26,loot:'idol',card:'colossus_fist',
     tip:'Its armor grows back every turn. A group of 5 or more cracks it and stops that.',
     onStart(){this.eShield=this.maxEShield=Math.round(this.maxHp*ARMOR_SHARE);},
     onTurn(){
       if(!this.cracked)this.eShield=Math.min(this.maxEShield,this.eShield+Math.round(this.maxHp*ARMOR_REGROWTH));
       this.cracked=false;
     },
     onClear({groups}){
       if(this.cracked||biggestGroup(groups)<5)return;
       this.cracked=true;
       addLog(`🔨 ${this.name}'s armor cracks!`,'shape');
       foeShow('talk','foiled');
     },
     status(){return this.cracked?'🔨 Cracked: no new armor this turn':'🛡️ Its armor grows back';}},
    {id:'threehorn',name:'Threehorn',type:'Charger',art:'🦏',maxHp:390,atk:68,turns:2,gold:24,xp:26,loot:'goblet',card:'rampage',
     tip:`Every second attack is a charge that hits 70% harder. Clear gems at combo ${CHARGE_COMBO} or higher to stop it.`,
     attack(damage){return this.charging?damage*1.7:damage;},
     onAttack(){
       this.charging=!this.charging;
       if(this.charging)addLog(`🦏 ${this.name} lowers its horns.`,'warn');
     },
     onClear(){
       if(!this.charging||combo<CHARGE_COMBO)return;
       this.charging=false;
       addLog(`🦏 ${this.name}'s charge is broken!`,'shape');
       foeShow('talk','foiled');
       floatTxt('CHARGE BROKEN!','#f5c842');
     },
     status(){return this.charging?`🦏 Charging! Reach combo ${CHARGE_COMBO}`:'';}},
    {id:'scytheclaw',name:'Scytheclaw',type:'Slasher',art:'🦖',maxHp:330,atk:76,turns:2,gold:24,xp:26,loot:'storm_vial',card:'ambush',
     tip:'Cuts a third off your combo when it hurts you. Use a big combo before it strikes, or block the hit.',
     onHit(){
       if(!combo)return;
       combo=Math.floor(combo*2/3);
       updateComboBadge();
       addLog(`🪝 ${this.name} cuts your combo down to ${combo}.`,'warn');
     }},
    {id:'riverjaw',name:'Riverjaw',type:'Enraged',art:'🐊',maxHp:440,atk:62,turns:2,gold:24,xp:26,loot:'smoke',card:'deep_gulp',
     tip:'Gets angrier as it is hurt: 20% more attack for each quarter of health it loses. Finish it fast.',
     anger(){return Math.min(3,Math.floor(4*(1-this.hp/this.maxHp)));},
     attack(damage){return damage*(1+.2*this.anger());},
     status(){return this.anger()?`💢 Anger: +${this.anger()*20}% attack`:'';}}
  ],
  cards:{
    crushing_jaws:{boss:'tyrant',rarity:3,icon:'🦷',name:'Crushing Jaws',cost:[17,25,32,39],v:[125,210,300,395],kind:'attack',
      text:v=>`Break all of the enemy's armor, then deal ${cardDamage(v)} damage.`,
      play:v=>{enemy.eShield=0;deal(v);}},
    thunder_step:{boss:'tyrant',rarity:3,icon:'🦶',name:'Thunder Step',cost:[22,30,37,45],v:[70,130,190,265],kind:'board',
      aim:{hint:'Pick a square to crush.',area:(r,c)=>blockCells(r,c,3),choices:[['🦶','Crush',0]]},
      text:v=>`Crush a 3×3 square, stones too. Deal ${cardDamage(v)} damage, plus ${cardDamage(v/2)} for each stone.`,
      play:async(v,card,{r,c})=>{
        // Bombs, eggs and shard gems are too hard to crush.
        const cells=blockCells(r,c,3).filter(([y,x])=>typeof board[y][x]==='string'&&!['K','D'].includes(board[y][x]));
        const stones=cells.filter(([y,x])=>board[y][x]==='S').length;
        clearPieces(cells);
        for(const [y,x] of cells)board[y][x]=null;
        cardEffect('smash',{cells});
        dealEnemyDmg(cardDamage(v)+stones*cardDamage(v/2));
        if(enemy.hp>0)await settleAfterPower();
      }}
  }
});
