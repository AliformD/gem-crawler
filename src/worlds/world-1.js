'use strict';
// Goblins, trolls and a dragon. The first world.
// See docs/worlds.md for everything a world can hold.
// The Minotaur stumbles once it loses this share of its health between two attacks.
const CHARGE_SHARE=.1;
const TRAP_LIMIT=6;

// The dragon's fire.
const FIRE_EVERY=2;     // attacks
const FIRE_WAIT=550;    // ms
const FIRE_SHARE=.15;   // of its attack number. A normal hit is half of that number
// Rows and columns it may burn. None that would drop an egg onto the last row, because
// the player could do nothing about that.
function fireLines(){
  const eggs=cellsWhere(tile=>tile?.special),last=ROWS-1;
  const rows=Array.from({length:ROWS},(_,r)=>lineCells(r,0,0,'row')).filter((_,r)=>r<last||!eggs.some(([y])=>y===last-1));
  const columns=Array.from({length:COLS},(_,c)=>lineCells(0,c,0,'column')).filter((_,c)=>!eggs.some(([,x])=>x===c));
  return [...rows,...columns];
}

addWorld(1,{
  name:'Ember Hollow',
  cave:'warlord',
  strength:3.7,
  boss:{id:'dragon',   name:'Dragon Boss',    art:'🐉',type:'BOSS',     maxHp:330,  atk:45, turns:2,gold:90, xp:72,
   isBoss:true,eggEvery:2,berserk:true,berserkAt:6,berserkBonus:50,
   tip:'Lays eggs every two turns. Break eggs with adjacent matches before they cluster. Every second attack also burns away a row or column.',
   breath:-1,   // attacks since the last fire. The first fire comes with the third attack, between two nests
   onAttack(){this.breath++;},
   async afterAttack(){
     if(this.breath<FIRE_EVERY)return;
     this.breath=0;
     const lines=fireLines();
     if(!lines.length)return;
     const line=pickOne(lines),cells=line.filter(canBurn);
     await sleep(FIRE_WAIT);   // the hit itself is seen first
     if(transitioning)return;
     foeShow('park');
     foeShow('words','Breathes fire');
     addLog(`🔥 ${this.name} burns away a ${line[0][0]===line[1][0]?'row':'column'}!`,'warn');
     for(const [r,c] of cells)board[r][c]=null;
     await showFire(cells);
     hurtPlayer(Math.round(this.atk*FIRE_SHARE),'🔥 Dragon fire:');
     if(!transitioning)await settleBoard(1);
   },
   status(){return this.breath===FIRE_EVERY-1?'Its next attack burns a row or column':'';}},
  basic:[
    {id:'slime',       name:'Green Slime',      art:'🟢',type:'Basic',  maxHp:105, atk:60, turns:3,gold:4, xp:5,
     feedsOn:'G',feedHeal:.008,tip:'Feeds on green. Every green gem you clear also heals it a little.'},
    {id:'cave_rat',    name:'Cave Rat',          art:'🐀',type:'Basic',  maxHp:80,  atk:70, turns:2,gold:3, xp:4,
     steals:3,tip:'Steals 3 gold with every hit. Beat it to win back double.'},
    {id:'skel_war',    name:'Skeleton Warrior',  art:'💀',type:'Basic',  maxHp:160, atk:55, turns:2,gold:5, xp:6,
     hardBones:true,tip:'Hard bones: red groups of 3 deal half damage. Bigger groups hit in full.'},
    {id:'forest_troll',name:'Forest Troll',      art:'🧌',type:'Basic',  maxHp:240, atk:40, turns:3,gold:6, xp:8,
     regrow:.05,tip:'Heals 5% every turn. A red group of 4 or more stops the healing that turn.'},
    {id:'cave_spider', name:'Cave Spider',       art:'🕷️',type:'Basic',  maxHp:125, atk:56, turns:2,gold:4, xp:6,
     tip:'Every second bite that takes health wraps you in web: 1 move fewer on your next turn. Block bites to stay free.',
     onHit(){this.caught=secondHit(this);},
     onYourTurn(){
       this.stuck=this.caught;
       this.caught=false;
       if(!this.stuck)return;
       movesLeft--;
       addLog(`🕸️ You are stuck in the web. ${movesLeft} moves this turn.`,'warn');
     },
     status(){return this.stuck?'Stuck in its web: 1 move fewer this turn':'';}},
    {id:'kobold',      name:'Kobold Trapper',    art:'🪤',type:'Basic',  maxHp:120, atk:54, turns:2,gold:5, xp:6,sprung:0,
     tip:'Hides traps on the board. Clearing the gem on a trap hurts you, so work around them.',
     onStart(){this.setTraps(3);},
     onTurn(){
       this.sprung=0;
       this.setTraps(1);
     },
     setTraps(count){
       const free=TRAP_LIMIT-Object.keys(squares).length;
       coverSquares('trap',randomCells(Math.min(count,free),(tile,r,c)=>isPlain(tile)&&!squares[`${r},${c}`]));
     },
     onClear(){
       if(!this.sprung)return;
       hurtPlayer(Math.round(this.sprung*this.atk*.12),`🪤 ${this.sprung>1?this.sprung+' traps snap':'A trap snaps'} shut!`);
       this.sprung=0;
     }},
    {id:'jelly_cube',  name:'Jelly Cube',        art:'🟩',type:'Basic',  maxHp:200, atk:44, turns:3,gold:6, xp:8,
     tip:'Soaks up most of the first hit you land each turn. Start with a small one.',
     hurt(damage){
       if(this.soaked)return damage;
       this.soaked=true;
       return damage*.25;
     },
     onTurn(){this.soaked=false;},
     status(){return this.soaked?'Soaked: takes full damage':'Soaks up most of the next hit';}},
    {id:'gnoll',       name:'Gnoll Raider',      art:'🐺',type:'Basic',  maxHp:150, atk:50, turns:2,gold:5, xp:7,riled:0,
     tip:'Each move without a red gem makes it hit 12% harder. Clear red to calm it down.',
     attack(damage){return damage*(1+.12*this.riled);},
     onClear({tally}){if(tally.R)this.red=true;},
     onMove(){
       this.riled=this.red?0:Math.min(6,this.riled+1);
       this.red=false;
     },
     status(){return this.riled?`Attack +${this.riled*12}%`:'';}}
  ],
  strong:[
    {id:'goblin',   name:'Goblin Scout',    art:'👹',type:'Standard', maxHp:300, atk:68,  turns:2,gold:9,  xp:12,
     bolder:.06,tip:'Gets bolder: every hit makes its next attack 6% stronger.'},
    {id:'bat',      name:'Cave Bat',        art:'🦇',type:'Berserker',maxHp:350, atk:75,  turns:3,gold:8,  xp:10,
     berserk:true,berserkAt:4,berserkBonus:30},
    {id:'guardian', name:'Stone Guardian', art:'🪨',type:'Armored',  maxHp:500, atk:88,  turns:2,gold:14, xp:18,
     shield:30},
    {id:'mage',     name:'Skeleton Mage',  art:'💀',type:'Caster',   maxHp:320, atk:72,  turns:2,gold:13, xp:16,
     mageShield:true,shieldHp:20,shieldMax:20},
    {id:'lizard',   name:'Poison Lizard',  art:'🦎',type:'Toxic',    maxHp:380, atk:65,  turns:2,gold:12, xp:15,
     poisonPlayer:true,poisonAmt:1},
    {id:'orc',      name:'Orc Brute',      art:'👺',type:'Berserker',maxHp:425, atk:82,  turns:2,gold:18, xp:22,
     berserk:true,berserkAt:3,berserkBonus:15},
    {id:'witch',    name:'Dark Witch',     art:'🧙',type:'Caster',   maxHp:250, atk:78,  turns:2,gold:20, xp:28,
     mageShield:true,shieldHp:25,shieldMax:25},
    {id:'colossus', name:'Stone Colossus', art:'🗿',type:'Healer',   maxHp:480, atk:60,  turns:2,gold:30, xp:40,
     colossus:true,healThreshold:2,healAmt:.05},
    {id:'petrifier',name:'Stone Shaper',   art:'⛰️',type:'Petrifier',maxHp:420, atk:72,  turns:2,gold:20, xp:15,
     petrify:true,petrifyEvery:2,petrifyCount:3},
    {id:'mimic',    name:'Mimic',          art:'🧰',type:'Trickster',maxHp:320, atk:68,  turns:2,gold:22, xp:14,
     loot:'goblet',card:'open_chest',swallowed:null,
     tip:'Swallows a card from your hand with every second hit. A yellow group of 4 or more makes it spit them out.',
     onStart(){this.swallowed=[];},
     onHit(){
       if(!hand.length||!secondHit(this))return;
       const card=pickOne(hand);
       hand.splice(hand.indexOf(card),1);
       this.swallowed.push(card);
       addLog(`🧰 ${this.name} swallows ${CARDS[card.id].name}!`,'warn');
     },
     onClear({groups}){
       if(!this.swallowed.length||!groups.some(({color,cells})=>color==='Y'&&cells.length>=4))return;
       hand.push(...this.swallowed.map(card=>({...card,fresh:true})));
       this.swallowed=[];
       addLog(`🧰 ${this.name} spits out your cards!`,'shape');
       foeShow('talk','foiled');
       floatTxt('CARDS BACK!','#ffe28c');
     },
     status(){
       const names=this.swallowed.map(card=>CARDS[card.id].name);
       return names.length?`Swallowed: ${names.join(', ')}`:'';
     }},
    {id:'minotaur', name:'Minotaur',       art:'🐂',type:'Charger',  maxHp:580, atk:130, turns:2,gold:30, xp:38,
     loot:'idol',card:'bull_rush',charge:0,
     tip:'Charges at you. Deal enough damage before it attacks and it stumbles, so the hit is halved.',
     onStart(){this.charge=Math.ceil(this.maxHp*CHARGE_SHARE);},
     attack(damage){return this.charge>0?damage:damage/2;},
     hurt(damage){
       if(this.charge>0&&(this.charge-=damage)<=0){
         addLog(`🐂 ${this.name} stumbles! Its next hit is halved.`,'shape');
         foeShow('talk','foiled');
         floatTxt('STUMBLE!','#ffe28c');
       }
       return damage;
     },
     onAttack(){this.onStart();},
     status(){return this.charge>0?`Charging: deal ${this.charge} damage to halve its hit`:'Stumbling: its next hit is halved';}}
  ],
  cards:{
    open_chest:{from:'mimic',rarity:4,icon:'🧰',name:'Open Chest',cost:[12,14,16,19],v:[8,12,16,22],kind:'trick',
      text:v=>`Draw 2 cards. Gain ${v} gold.`,play:v=>{drawCards(2);player.gold+=v;}},
    bull_rush:{from:'minotaur',rarity:4,icon:'🐂',name:'Bull Rush',cost:[22,30,37,45],v:[115,220,330,460],kind:'attack',
      text:v=>`Deal ${cardDamage(v)} damage. The enemy hits 40% weaker for 2 turns.`,play:v=>{deal(v);weakenEnemy(2);}}
  },
  covers:{trap:{icon:'<b></b><b></b>',tip:'<b>Trap</b>Clearing this gem hurts you.',
    look:{color:'#ff7a4a',thing:'<i class="foe-trap"><b></b><b></b></i>',dust:true,leave:'snap',freed:'hp',says:n=>n>1?`Sets ${n} traps`:'Sets a trap'},
    cleared(){enemy.sprung++;}}},
  icons:{open_chest:'mimic-chest',bull_rush:'minotaur'}
});
