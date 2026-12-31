'use strict';
// Classic horror creatures.
// See docs/worlds.md for everything a world can hold.

const WRAPS_MOST=9;      // wrapped gems on the board at once
const COFFINS=3;
const SKIN_CRACKS=3;
const MASK_POWER=.06;    // extra attack for each masked gem
const tilesOf=kind=>cellsWhere(tile=>tile?.special===kind);
const markedWith=sign=>cellsWhere(tile=>typeof tile==='string'&&tile.charAt(1)===sign);
const purpleGems=()=>board.flat().filter(gem=>baseGem(gem)==='P').length;

addWorld(7,{
  name:'Moonlit Manor',
  cave:'world-7',
  strength:5.1,
  boss:{
    id:'vampire',name:'Vampire Lord',art:'🧛',maxHp:265,atk:55,turns:2,gold:135,xp:125,
    tip:'Heals for half the damage he deals. If he falls while a coffin stands, he rises from it. Break the coffins by clearing gems beside them.',
    onStart(){placeTiles('manor_coffin',COFFINS,3,'P');},
    onHit(damage){healFoe(damage/2,`🧛 ${this.name} drinks.`);},
    // A slow fight gives him time to hide another one.
    onTurn(){
      if(this.turnsAlive%8||tilesOf('manor_coffin').length>=COFFINS)return;
      placeTiles('manor_coffin',1,3,'P');
      addLog(`⚰️ ${this.name} hides another coffin.`,'warn');
    },
    onDeath(){
      const coffin=pickOne(tilesOf('manor_coffin'));
      if(!coffin)return false;
      foeShow('drain',[coffin],'foe','#c79aff','Rises from a coffin');
      board[coffin[0]][coffin[1]]=randomGemColor();
      this.hp=share(.2);
      addLog(`⚰️ ${this.name} rises from a coffin with ${this.hp} HP!`,'shape');
      foeShow('talk','rise');
      floatTxt('HE RISES!','#ff6a7d');
      if(!resolving)renderBoard();
      return true;
    },
    status(){
      const left=tilesOf('manor_coffin').length;
      return left?`Coffins left: ${left}`:'No coffins left. Finish him!';
    }},
  basic:[
    {id:'zombie',name:'Restless Zombie',art:'🧟',maxHp:175,atk:52,turns:3,gold:11,xp:14,
     tip:'Gets up once after it falls. Beat it with a combo of 2 or more and it stays down.',
     onDeath(){
       if(this.rose||combo>=2)return false;
       this.rose=true;
       this.hp=share(.35);
       addLog(`🧟 ${this.name} gets back up with ${this.hp} HP!`,'warn');
       foeShow('talk','rise');
       floatTxt('IT GETS UP!','#a9d67c');
       return true;
     },
     status(){return this.rose?'It won\'t get up again':'';}},
    {id:'mummy',name:'Bandaged Mummy',art:'🤕',maxHp:215,atk:46,turns:3,gold:12,xp:15,
     tip:'Wraps gems so they can\'t be moved. Clear a wrapped gem to hurt it.',
     onTurn(){
       if(this.turnsAlive%2===0)return;
       const wrapped=Object.keys(squares).length;
       const cells=randomCells(Math.min(3,WRAPS_MOST-wrapped),(tile,r,c)=>isPlain(tile)&&!squares[`${r},${c}`]);
       coverSquares('manor_wrap',cells);
       if(cells.length)addLog(`🤕 ${this.name} wraps ${cells.length} gems.`,'warn');
     }},
    {id:'ghost',name:'Pale Ghost',art:'👻',maxHp:135,atk:58,turns:2,gold:11,xp:14,
     tip:'Fades every other turn and takes half damage.',
     faded(){return this.turnsAlive%2===1;},
     hurt(damage){return this.faded()?damage/2:damage;},
     status(){return this.faded()?'Faded: takes half damage':'Solid: takes full damage';}},
    {id:'young_vampire',name:'Young Vampire',art:'🧛',maxHp:150,atk:54,turns:2,gold:12,xp:15,drinks:true,
     tip:'Heals for the damage it deals. White gems burn it.',
     onClear({tally,groups}){
       if(!tally.N)return;
       const burn=share(.012)*tally.N;
       foeShow('drain',groups.filter(({color})=>color==='N').flatMap(({cells})=>cells),'foe','#fff3c4');
       addLog(`☀️ White gems burn ${this.name}: ${burn} dmg`,'atk');
       dealEnemyDmg(burn);
     }},
    {id:'scarecrow',name:'Crow Keeper',art:'🐦‍⬛',maxHp:165,atk:50,turns:2,gold:11,xp:14,
     tip:'Every other turn its crows take 3 charge from each of your board powers.',
     onTurn(){
       if(this.turnsAlive%2)return;
       for(const id of Object.keys(bpCharges))bpCharges[id]=Math.max(0,bpCharges[id]-3);
       updateBPUI();
       addLog(`🐦‍⬛ The crows take 3 charge from each board power.`,'warn');
     },
     status(){return this.turnsAlive%2?'The crows come next turn':'';}},
    {id:'spiteful_doll',name:'Spiteful Doll',art:'🪆',maxHp:155,atk:50,turns:2,gold:11,xp:14,pain:0,
     tip:'Gives your hits back. The more you hurt it in one turn, the more it hurts you, up to a third of a hit.',
     hurt(damage){
       this.pain+=damage;
       return damage;
     },
     spite(){return Math.round(this.atk*.3*Math.min(1,this.pain/this.maxHp/.3));},
     onTurn(){
       const spite=this.spite();
       this.pain=0;
       if(spite)hurtPlayer(spite,`🪆 ${this.name} gives your pain back.`);
     },
     status(){return this.spite()?`Gives back ${this.spite()} damage this turn`:'';}},
    {id:'manor_gargoyle',name:'Manor Gargoyle',art:'🗿',type:'Armored',maxHp:155,atk:52,turns:2,gold:12,xp:15,cracks:0,
     tip:`Its stone skin lets through less than half of your damage. ${SKIN_CRACKS} groups of 4 or more break it for good.`,
     hurt(damage){return this.cracks<SKIN_CRACKS?damage*.45:damage*1.2;},
     onClear({groups}){
       if(this.cracks>=SKIN_CRACKS||!groups.some(({cells})=>cells.length>=4))return;
       if(++this.cracks<SKIN_CRACKS)return;
       addLog(`🗿 The stone skin of ${this.name} breaks off!`,'shape');
       foeShow('talk','foiled');
       floatTxt('SKIN BROKEN!','#ffe28c');
     },
     status(){return this.cracks<SKIN_CRACKS?`Cracks in its skin: ${this.cracks} of ${SKIN_CRACKS}`:'Skin broken: takes 20% more damage';}},
    {id:'grave_digger',name:'Grave Digger',art:'⚰️',maxHp:180,atk:48,turns:2,gold:12,xp:15,buried:null,
     tip:'Buries the top card of your deck every turn and hits 8% harder for each one. A purple group digs them all up.',
     onStart(){this.buried=[];},
     onTurn(){
       if(!drawPile.length||this.buried.length>=6)return;
       this.buried.push(drawPile.pop());
       if(!drawPile.length)refillDeck(1);
       addLog(`⚰️ ${this.name} buries ${CARDS[this.buried.at(-1).id].name}.`,'warn');
     },
     attack(damage){return damage*(1+.08*this.buried.length);},
     onClear({groups}){
       if(!this.buried.length||!groups.some(({color})=>color==='P'))return;
       drawPile=shuffle([...drawPile,...this.buried]);
       this.buried=[];
       addLog('⚰️ You dig up your cards.','shape');
       foeShow('talk','foiled');
     },
     status(){return this.buried.length?`Buried cards: ${this.buried.length}, attack +${this.buried.length*8}%`:'';}}
  ],
  strong:[
    {id:'stitched_giant',name:'Stitched Giant',art:'🧍',type:'Berserker',maxHp:460,atk:62,turns:2,gold:30,xp:36,loot:'storm_vial',card:'storm_heart',
     charge:0,
     tip:'Lightning charges it each turn. At 3 charge its next attack is doubled. A blue group of 4 or more empties the charge.',
     onTurn(){this.charge=Math.min(3,this.charge+1);},
     attack(damage){return this.charge>=3?damage*2:damage;},
     onAttack(){if(this.charge>=3)this.charge=0;},
     onClear({groups}){
       if(!this.charge||!groups.some(({color,cells})=>color==='B'&&cells.length>=4))return;
       this.charge=0;
       addLog(`⚡ The charge of ${this.name} runs into the ground.`,'shape');
       foeShow('talk','foiled');
     },
     status(){return this.charge>=3?'Fully charged: double attack':`Charge: ${this.charge} of 3`;}},
    {id:'werewolf',name:'Werewolf',art:'🐺',maxHp:390,atk:70,turns:2,gold:28,xp:34,loot:'tonic',card:'moon_howl',
     wild:false,
     tip:'Changes shape after each attack. As a wolf it hits much harder but takes 30% more damage.',
     attack(damage){return damage*(this.wild?1.35:.65);},
     hurt(damage){return this.wild?damage*1.3:damage;},
     onAttack(){
       this.wild=!this.wild;
       addLog(this.wild?`🐺 ${this.name} howls and turns into a wolf!`:`🐺 ${this.name} turns human again.`,'warn');
     },
     status(){return this.wild?'Wolf: hits hard, takes 30% more damage':'Human: hits softly';}},
    {id:'headless_rider',name:'Headless Rider',art:'🎃',maxHp:370,atk:72,turns:2,gold:30,xp:36,loot:'smoke',card:'grave_lantern',
     fuse:0,
     tip:'Throws a burning pumpkin that goes off after 3 turns. Break it first by clearing gems beside it.',
     onTurn(){
       const [pumpkin]=tilesOf('manor_pumpkin');
       if(!pumpkin){
         if(this.turnsAlive%2===0)return;
         placeTiles('manor_pumpkin',1,2,'R');
         this.fuse=3;
         addLog(`🎃 ${this.name} throws a burning pumpkin!`,'warn');
         return;
       }
       if(--this.fuse>0)return;
       foeShow('say','The pumpkin goes off');
       board[pumpkin[0]][pumpkin[1]]=randomGemColor();
       playSound('bomb');
       hurtPlayer(Math.round(this.atk*.6),'🎃 The pumpkin goes off!');
     },
     status(){return tilesOf('manor_pumpkin').length?`Pumpkin goes off in ${this.fuse} turn${this.fuse>1?'s':''}`:'';}},
    {id:'phantom',name:'Masked Phantom',art:'🎭',type:'Caster',maxHp:340,atk:64,turns:2,gold:29,xp:35,loot:'ink',card:'final_act',
     tip:'Hides gems behind masks and hits 6% harder for each one. Clear gems beside a mask to lift it.',
     // Only after an attack, so the number shown for the next attack is right.
     onStart(){this.hideGems();},
     onAttack(){this.hideGems();},
     hideGems(){
       const cells=markGems('?',Math.min(3,14-markedWith('?').length));
       if(cells.length)addLog(`🎭 ${this.name} masks ${cells.length} gems.`,'warn');
     },
     attack(damage){return damage*(1+MASK_POWER*markedWith('?').length);},
     onClear({cells}){
       for(const [r,c] of cells)for(const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
         const tile=board[y]?.[x];
         if(typeof tile==='string'&&tile.charAt(1)==='?')board[y][x]=withoutMark(tile);
       }
     },
     status(){const masks=markedWith('?').length;return masks?`Masks: ${masks}`:'';}},
    {id:'haunted_mirror',name:'Haunted Mirror',art:'🪞',type:'Caster',maxHp:360,atk:66,turns:2,gold:29,xp:35,loot:'goblet',card:'mirror_image',
     tip:'Shows the color of your last move. Match that color again on your next move and it hurts you.',
     onClear({groups}){
       // Only the gems a move clears itself count, not what falls afterwards.
       const move=this.turnsAlive+':'+movesLeft;
       if(this.lastMove===move||!groups.length)return;
       this.lastMove=move;
       const {color}=groups.reduce((most,group)=>group.cells.length>most.cells.length?group:most);
       if(color===this.shown)foeShow('drain',groups.flatMap(({cells})=>cells),'hp',color,'Throws your move back');
       if(color===this.shown)hurtPlayer(Math.round(this.atk*.2),'🪞 The mirror throws your move back!');
       this.shown=color;
     },
     status(){return this.shown?`Shows ${GEM_ICONS[this.shown]} Match another color`:'';}}
  ],
  cards:{
    // Only from the boss
    night_swarm:{boss:'vampire',rarity:3,icon:'🦇',name:'Night Swarm',cost:[14,20,26,31],v:[6,9.5,13,17.5],kind:'attack',
      text:v=>`Deal ${v} damage for each purple gem on the board. Now: ${cardDamage(v*purpleGems())}.`,play:v=>deal(v*purpleGems())},
    coffin_rest:{boss:'vampire',rarity:3,icon:'⚰️',name:'Coffin Rest',cost:[14,20,26,31],v:[35,55,75,100],kind:'heal',
      text:v=>`Heal ${boosted(v)} health, or ${boosted(v*2)} below half health.`,play:v=>heal(player.hp<player.maxHp/2?v*2:v)},
    // Rare drops
    storm_heart:{from:'stitched_giant',rarity:4,icon:'⚡',name:'Storm Heart',cost:[14,20,26,31],v:[90,135,190,250],kind:'attack',after:'B',
      text:v=>`Deal ${cardDamage(v)} damage. After blue: deal double.`,play:v=>deal(justCleared('B')?v*2:v)},
    moon_howl:{from:'werewolf',rarity:4,icon:'🐺',name:'Moon Howl',cost:[12,12,12,13],v:[1,1.5,2,3],kind:'trick',
      text:v=>`Get 1 extra move this turn. Add ${v} to your combo.`,play:v=>{movesLeft++;addCombo(v);}},
    grave_lantern:{from:'headless_rider',rarity:4,icon:'🎃',name:'Thrown Pumpkin',cost:[18,25,31,37],v:[95,185,275,375],kind:'board',
      aim:{hint:'Pick where it lands.',area:(r,c)=>blockCells(r,c,3)},
      text:v=>`Pick a 3×3 square and clear it. Deal ${cardDamage(v)} damage.`,
      play:async(v,card,{r,c})=>{
        const cells=blockCells(r,c,3).filter(([y,x])=>typeof board[y][x]==='string'&&board[y][x]!=='D');
        clearPieces(cells);
        for(const [y,x] of cells)board[y][x]=null;
        cardEffect('smash',{cells});
        deal(v);
        if(enemy.hp>0)await settleAfterPower();
      }},
    final_act:{from:'phantom',rarity:4,icon:'🎭',name:'Final Act',cost:[17,16,20,18],v:[2,2,3,3],kind:'trick',
      text:v=>`The enemy hits 40% weaker for ${v} turns. Draw 2 cards.`,play:v=>{weakenEnemy(v);drawCards(2);}},
    mirror_image:{from:'haunted_mirror',rarity:4,icon:'🪞',name:'Mirror Image',cost:[14,17,20,22],v:[60,80,95,115],kind:'guard',
      text:v=>`Gain shield worth 2 attacks of the enemy, up to ${boosted(v)}.`,play:v=>talentShield(Math.min(boosted(v),enemy.atk))}
  },
  icons:{night_swarm:'moon-bats',coffin_rest:'coffin',storm_heart:'lightning-tree',moon_howl:'wolf-howl',grave_lantern:'pumpkin-lantern',
    final_act:'drama-masks',mirror_image:'mirror-mirror'},
  marks:{'?':{id:'masked',icon:'🎭',tip:'<b>Mask</b>Makes the enemy hit harder. Clear a gem beside it to lift it.',
    look:{color:'#d9a94c',thing:'🎭',says:n=>`Hides ${n>1?n+' gems':'a gem'}`}}},
  covers:{manor_wrap:{held:true,tip:'<b>Wrapped</b>This gem can\'t be moved. Match it where it is to free it.',
    look:{color:'#e8d9af',enter:'wrap',freed:()=>enemy.id==='mummy'?'foe':'',says:n=>`Wraps ${n>1?n+' gems':'a gem'}`},
    cleared(){
    if(enemy?.id!=='mummy')return;
    // Never the last blow, because a bomb can also free a gem.
    dealEnemyDmg(Math.min(share(.03),enemy.hp-1));
    addLog('🤕 The bandages come loose. The mummy is hurt.','atk');
  }}},
  tiles:{
    manor_coffin:{icon:'⚰️',name:'Coffin',tip:'<b>Coffin</b>Clear gems beside it 3 times to break it.',
      look:{color:'#c79aff',thing:'⚰️',dust:true,freed:'foe',says:n=>n>1?`Hides ${n} coffins`:'Hides a coffin'},
      cracked(count){
        playSound('egg');
        dealEnemyDmg(share(.04)*count);
        addLog(`⚰️ ${count>1?count+' coffins break':'A coffin breaks'}!`,'shape');
        floatTxt('COFFIN BROKEN!','#f5c842');
      }},
    manor_pumpkin:{icon:'🎃',name:'Burning pumpkin',tip:'<b>Burning pumpkin</b>Clear gems beside it twice to break it before it goes off.',
      look:{color:'#ff9a2e',thing:'🎃',dust:true,freed:'foe',gone:'hp',says:'Throws a burning pumpkin'},
      cracked(count){
        playSound('egg');
        dealEnemyDmg(share(.05)*count);
        addLog('🎃 The pumpkin breaks in the rider\'s hands!','shape');
      }}
  }
});
