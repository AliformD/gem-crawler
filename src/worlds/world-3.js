'use strict';
// Creatures of the deep water.
// See docs/worlds.md for everything a world can hold.
{   // keeps the helpers below out of the other worlds
  const HIGH_TIDE=5;        // rows of water that bring the great wave
  const TIDE_ANGER=.08;     // each row of water makes the Tide Queen hit this much harder
  const INK_LIMIT=27;       // squares
  const STINGER_LIMIT=9;
  const ANCHOR_CLEARS=3;
  const LIVE_SQUARE=.03;    // each charged square adds this share to the eel's strike

  const coveredBy=kind=>Object.values(squares).filter(square=>square.kind===kind).length;
  function uncover(kind){
    for(const [key,square] of Object.entries(squares))if(square.kind===kind)delete squares[key];
  }
  const rowCells=r=>Array.from({length:COLS},(_,c)=>[r,c]);
  // Water fills the lowest rows. It stays there however many gems are cleared in it.
  function flood(rows){
    uncover('sea_tide');
    for(let r=ROWS-rows;r<ROWS;r++)coverSquares('sea_tide',rowCells(r),Infinity);
  }
  // Moves one row a step sideways. The gem at the end comes back on the other side.
  // It picks a row where nothing lines up, so the push never plays a move for the player.
  function dragRow(){
    const pushes=board.flatMap((_,r)=>[1,COLS-1].map(step=>[r,step]));
    for(const [r,step] of shuffle(pushes)){
      const before=board[r];
      board[r]=before.map((_,c)=>before[(c+step)%COLS]);
      if(!findMatches().length){
        foeShow('slide',before.map((_,c)=>[[r,(c+step)%COLS],[r,c]]));
        foeShow('say','Drags a row sideways');
        return true;
      }
      board[r]=before;
    }
    return false;
  }

  addWorld(3,{
    name:'Sunken Vault',
    cave:'templar',
    strength:7.2,
    boss:{
      id:'tide_queen',name:'Tide Queen',art:'🔱',
      maxHp:320,atk:38,turns:2,gold:96,xp:85,shield:65,tide:0,
      tip:`The tide rises every turn and makes her hit harder. Clear 4 or more with a gem under water to push it back. At ${HIGH_TIDE} rows a great wave takes all your mana.`,
      onTurn(){
        this.tide++;
        if(this.tide>=HIGH_TIDE){
          this.tide=0;
          player.mp=0;
          floatTxt('GREAT WAVE!','#5fd8ff');
          hurtPlayer(Math.round(this.atk*.6),'🌊 The great wave washes over you! All mana lost.');
        }else addLog('🌊 The tide rises.','warn');
        flood(this.tide);
      },
      attack(damage){return damage*(1+this.tide*TIDE_ANGER);},
      onClear({groups}){
        if(!this.tide||!groups.some(({cells})=>cells.length>=4&&cells.some(([r])=>r>=ROWS-this.tide)))return;
        this.tide--;
        flood(this.tide);
        addLog('🌊 You push the tide back.','sys');
        foeShow('talk','foiled');
      },
      status(){return `Tide: ${this.tide} of ${HIGH_TIDE} rows`;}
    },
    basic:[
      {id:'shore_crab',name:'Shore Crab',art:'🦀',maxHp:145,atk:50,turns:2,gold:5,xp:6,
       tip:'Walks sideways: every 2 turns it drags a row of gems one step.',
       onTurn(){if(this.turnsAlive%2===0&&dragRow())addLog('🦀 Shore Crab drags a row sideways.','warn');},
       status(){return this.turnsAlive%2?'Drags a row next turn':'';}},
      {id:'pufferfish',name:'Pufferfish',art:'🐡',maxHp:140,atk:62,turns:3,gold:5,xp:6,puffed:false,
       tip:'Puffs up every other turn. While puffed up, red groups of 3 prick you.',
       onTurn(){this.puffed=!this.puffed;},
       onClear({groups}){
         const pricks=this.puffed?groups.filter(({color,cells})=>color==='R'&&cells.length===3).length:0;
         if(pricks)foeShow('drain',groups.filter(({color,cells})=>color==='R'&&cells.length===3).flatMap(({cells})=>cells),'hp','#ffb36b','Its spines prick you');
         if(pricks)hurtPlayer(pricks*Math.round(this.atk*.1),'🐡 The spines prick you!');
       },
       status(){return this.puffed?'Puffed up: red groups of 3 hurt you':'';}},
      {id:'moon_jelly',name:'Moon Jelly',art:'🎐',type:'Toxic',maxHp:150,atk:54,turns:3,gold:4,xp:6,
       tip:'Leaves stingers on gems. Each one you clear poisons you. Green gems cure poison.',
       onTurn(){
         const stingers=board.flat().filter(tile=>markOf(tile)?.id==='sea_stinger').length;
         if(markGems('%',Math.min(3,STINGER_LIMIT-stingers)).length)addLog('Moon Jelly leaves stingers on your gems.','warn');
       },
       onClear({marks}){
         const stings=marks['%']||0;
         if(!stings)return;
         playerPoison=Math.min(8,playerPoison+stings);
         addLog(`🤢 Stung! ${playerPoison} poison in total.`,'warn');
       }},
      {id:'old_turtle',name:'Old Turtle',art:'🐢',type:'Armored',maxHp:190,atk:46,turns:3,gold:6,xp:8,
       tip:'Hides every third turn. In its shell it takes only a third of the damage.',
       hides(){return this.turnsAlive%3===2;},
       hurt(damage){return this.hides()?damage/3:damage;},
       status(){return this.hides()?'In its shell: takes a third of the damage':this.turnsAlive%3===1?'Hides next turn':'';}},
      {id:'piranhas',name:'Piranha Swarm',art:'🐟',maxHp:140,atk:70,turns:2,gold:4,xp:6,
       tip:'The fewer are left, the weaker they bite. Hurt the swarm before it strikes.',
       attack(damage){return damage*(.4+.6*this.hp/this.maxHp);}},
      {id:'rusty_diver',name:'Rusty Diver',art:'⚓',maxHp:165,atk:52,turns:2,gold:6,xp:8,pulled:0,
       tip:`Drops an anchor on a column, so its gems can't be moved. Clear ${ANCHOR_CLEARS} gems there to lift it.`,
       onTurn(){
         if(coveredBy('sea_anchor'))return;
         if(this.lifted){this.lifted=false;return;}
         const column=Math.floor(chance()*COLS);
         this.pulled=0;
         coverSquares('sea_anchor',board.map((_,r)=>[r,column]),Infinity);
         addLog(`⚓ ${this.name} drops an anchor on column ${column+1}.`,'warn');
       },
       onClear(){
         if(this.pulled<ANCHOR_CLEARS||!coveredBy('sea_anchor'))return;
         uncover('sea_anchor');
         this.lifted=true;
         addLog('⚓ You lift the anchor.','shape');
         foeShow('talk','foiled');
       },
       status(){return coveredBy('sea_anchor')?`Anchor: clear ${Math.max(0,ANCHOR_CLEARS-this.pulled)} more gems in its column`:'';}},
      {id:'giant_clam',name:'Giant Clam',art:'🦪',type:'Armored',maxHp:195,atk:52,turns:3,gold:8,xp:8,open:0,
       tip:'Takes half damage while shut. Each yellow gem you clear opens it a little. It snaps shut when it attacks.',
       hurt(damage){return damage*(.5+this.open*.1);},
       onClear({tally}){this.open=Math.min(8,this.open+2*(tally.Y||0));},
       onAttack(){this.open=0;},
       status(){return `Takes ${50+this.open*10}% damage`;}},
      {id:'swordfish',name:'Swordfish',art:'🗡️',maxHp:140,atk:68,turns:3,gold:5,xp:7,
       tip:'Waits for a slow turn. Without a group of 4 or more it attacks one turn sooner.',
       onClear({groups}){if(groups.some(({cells})=>cells.length>=4))this.held=true;},
       onTurn(){
         if(!this.held&&this.timer>PACE){
           this.timer-=PACE;
           addLog(`🗡️ ${this.name} darts closer!`,'warn');
         }
         this.held=false;
       },
       status(){return this.held||this.timer<=PACE?'':this.timer<=2*PACE?'⚠️ Clear a group of 4 or it attacks this turn':'Clear a group of 4 to keep it back';}}
    ],
    strong:[
      {id:'fish',name:'Mana Fish',art:'🐟',type:'Drainer',maxHp:300,atk:68,turns:2,gold:11,xp:14,
       manaDrain:true,drainTurns:2},
      {id:'ink_octopus',name:'Ink Octopus',art:'🐙',maxHp:380,atk:72,turns:2,gold:18,xp:20,card:'ink_cloud',
       tip:'Squirts ink over the board every 2 turns. Clear a gem under the ink to wash it off.',
       onTurn(){
         if(this.turnsAlive%2===0||coveredBy('sea_ink')>=INK_LIMIT)return;
         const top=Math.floor(chance()*(ROWS-2)),left=Math.floor(chance()*(COLS-2));
         coverSquares('sea_ink',[0,1,2].flatMap(r=>[0,1,2].map(c=>[top+r,left+c])));
         addLog('🐙 Ink Octopus squirts ink over your gems!','warn');
       }},
      {id:'storm_eel',name:'Storm Eel',art:'⚡',type:'Caster',maxHp:340,atk:62,turns:2,gold:17,xp:20,card:'eel_shock',
       tip:'Charges a row before it strikes. Every charged square you clear makes the strike weaker.',
       onStart(){this.chargeRow();},
       chargeRow(){
         coverSquares('sea_spark',rowCells(Math.floor(chance()*ROWS)));
         addLog('⚡ Storm Eel charges a row!','warn');
       },
       attack(damage){return damage*(1+coveredBy('sea_spark')*LIVE_SQUARE);},
       onAttack(){
         uncover('sea_spark');
         this.chargeRow();
       },
       status(){const live=coveredBy('sea_spark');return live?`Charged squares: ${live}`:'';}},
      {id:'mantis_shrimp',name:'Mantis Shrimp',art:'🦐',maxHp:430,atk:88,turns:3,gold:18,xp:22,card:'shell_breaker',
       tip:'Its punch breaks a third of your shield before it lands.',
       onTurn(){
         if(this.timer>PACE||!pShield)return;
         const broken=Math.ceil(pShield/3);
         pShield-=broken;
         addLog(`🦐 Mantis Shrimp breaks ${broken} of your shield!`,'warn');
       }},
      {id:'siren',name:'Siren',art:'🎶',type:'Healer',maxHp:310,atk:70,turns:2,gold:22,xp:26,card:'siren_song',
       tip:'Sings every 2 turns: turns 4 gems blue, then heals for every blue gem on the board. Clear the blue ones first.',
       onTurn(){
         if(this.turnsAlive%2)return;
         for(const [r,c] of randomCells(4,tile=>isPlain(tile)&&baseGem(tile)!=='B')){
           const before=board[r][c];
           board[r][c]=repaint(before,'B');
           if(findMatches().length)board[r][c]=before;   // her song never makes a match for you
         }
         foeShow('say','Turns gems blue');
         foeShow('drain',cellsWhere(tile=>baseGem(tile)==='B'),'foe','#43cbff');
         healFoe(this.maxHp*.002*board.flat().filter(tile=>baseGem(tile)==='B').length,'🎶 The Siren sings and heals.');
       },
       status(){return this.turnsAlive%2?'Sings next turn':'';}},
      {id:'reef_shark',name:'Reef Shark',art:'🦈',type:'Berserker',maxHp:420,atk:74,turns:2,gold:20,xp:24,card:'blood_scent',
       tip:'Smells blood: hits 40% harder while you are below half health.',
       hunts(){return player.hp<player.maxHp/2;},
       attack(damage){return this.hunts()?damage*1.4:damage;},
       status(){return this.hunts()?'Smells blood: hits 40% harder':'';}}
    ],
    cards:{
      ink_cloud:{from:'ink_octopus',rarity:4,icon:'🐙',name:'Ink Cloud',cost:[22,27,31,36],v:[31,55,75,105],kind:'guard',
        text:v=>`The enemy hits 40% weaker for 2 turns. Gain ${boosted(v)} shield.`,play:v=>{weakenEnemy(2);guard(v);}},
      eel_shock:{from:'storm_eel',rarity:4,icon:'⚡',name:'Eel Shock',cost:[15,22,28,35],v:[80,130,175,235],kind:'attack',after:'B',
        text:v=>`Deal ${cardDamage(v)} damage. After blue: ${cardDamage(v*2)}.`,play:v=>deal(justCleared('B')?v*2:v)},
      shell_breaker:{from:'mantis_shrimp',rarity:4,icon:'🦐',name:'Shell Breaker',cost:[18,26,34,41],v:[140,230,325,425],kind:'attack',
        text:v=>`Break all of the enemy's armor. Then deal ${cardDamage(v)} damage.`,play:v=>{enemy.eShield=0;deal(v);}},
      siren_song:{from:'siren',rarity:4,icon:'🎶',name:'Siren Song',cost:[13,15,17,19],v:[5,7,9,11],kind:'board',
        text:v=>`Turn ${v} random gems blue. Draw a card.`,play:v=>{drawCards(1);return paintGems('B',v);}},
      blood_scent:{from:'reef_shark',rarity:4,icon:'🦈',name:'Blood Scent',cost:[15,22,28,35],v:[90,140,190,250],kind:'attack',
        text:v=>`Deal ${cardDamage(v)} damage. Double if the enemy is below half health.`,play:v=>deal(enemy.hp<enemy.maxHp/2?v*2:v)}
    },
    icons:{ink_cloud:'octopus',eel_shock:'electric',shell_breaker:'fist',siren_song:'musical-notes',blood_scent:'shark-jaws'},
    marks:{'%':{id:'sea_stinger',tip:'<b>Stinger</b>Clearing this gem poisons you.',
      look:{color:'#ff7df0',enter:'splash',thing:'<i class="foe-blob"></i>',freed:'hp',says:n=>n>1?`Leaves ${n} stingers`:'Leaves a stinger'}}},
    covers:{
      sea_anchor:{held:true,tip:'<b>Anchor</b>This gem can\'t be moved. Clear gems in this column to lift the anchor.',cleared(){enemy.pulled++;},
        look:{color:'#e0b25a',enter:'drop',order:'down',says:'Drops an anchor'}},
      sea_ink:{tip:'<b>Ink</b>Clear this gem to wash it off.',look:{color:'#8a6fd0',enter:'splash',order:'out',says:'Squirts ink'}},
      sea_spark:{tip:'<b>Charged</b>Makes the next strike stronger. Clear this gem to weaken it.',
        look:{color:'#7ff3ff',enter:'zap',order:'right',gone:'hp',says:'Charges a row'}},
      sea_tide:{tip:'<b>Under water</b>Clear 4 or more with a gem in the water to push it back.',
        look:{color:'#4fc3ff',enter:'rise',order:'right',gone:'mp',says:'The tide rises'}}
    }
  });
}
