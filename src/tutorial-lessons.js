'use strict';
// ═══════════════════════════════════════════════════════
//  TUTORIAL: WHAT IT TEACHES
// ═══════════════════════════════════════════════════════
// Short sentences, one idea at a time. See tutorial.js for what a step can have.
const gemPic=letter=>`<span class="gem" data-t="${letter}" aria-hidden="true">${GEM_ICONS[letter]}</span>`;
const gemLine=(letter,text)=>`<li>${gemPic(letter)}<span>${text}</span></li>`;
const pressWord=()=>matchMedia('(pointer:coarse)').matches?'Tap':'Click';
const cardNamed=name=>()=>[...document.querySelectorAll('#hand .hand-card,#ov-grid .game-card')].find(card=>card.querySelector('.card-name')?.textContent===name);
const mapButtons=type=>()=>[...document.querySelectorAll('.map-node.'+type)];
// On a touch screen the tap opens a panel first, and then its button is the one to press.
const mapStop=type=>()=>document.getElementById('map-look').hidden?mapButtons(type+'.open')():[document.getElementById('map-go')];
const hasBinder=()=>!!document.getElementById('open-binder');

let foeBefore=0,heroBefore=0;   // health when the step began
const noteHealth=()=>{foeBefore=enemy.hp;heroBefore=player.hp;};

const LESSON_MAP=[
  '1 basic 01, 2 basic* 2, 4 basic 34',
  '0 mystery 0, 1 basic 1, 2 basic* 2, 3 basic 3, 4 mystery 4',
  '0 basic 01, 1 basic 1, 2 mystery* 2, 3 basic 3, 4 basic 3',
  '0 basic 0, 1 mystery 1, 2 basic* 123, 3 basic 34',
  '0 elite 0, 1 elite 1, 2 shop 2, 3 basic 3, 4 basic 4',
  '0 rest 01, 1 basic 1, 2 rest 23, 3 mystery 3, 4 basic 4',
  '0 basic 0, 1 mystery 1, 2 basic 2, 3 elite 3, 4 shop 4',
  '0 shop 0, 1 basic 12, 2 elite 2, 3 basic 3, 4 basic 4',
  '0 basic 1, 1 rest 1, 2 basic 23, 3 rest 3, 4 mystery 4',
  '1 elite 01, 2 basic 2, 3 basic 3, 4 elite 4',
  '0 mystery 0, 1 basic 1, 2 shop 2, 3 mystery 3, 4 basic 3',
  '0 basic 0, 1 basic 01, 2 basic 2, 3 elite 23',
  '0 basic 0, 1 mystery 1, 2 elite 2, 3 basic 3',
  '0 rest 2, 1 rest 2, 2 rest 2, 3 rest 2',
  '2 boss'
];
function lessonShop(){
  const dye=newCard('red_dye'),relic=RELIC_POOL.find(({id})=>id==='power');
  return [
    {card:dye,name:CARDS.red_dye.name,cost:CARD_PRICE[1],grant:()=>{deck.push(dye);}},
    bagOffer('ink'),bagOffer('tonic'),
    {...relic,tone:'relic',look:'relic',tag:'Relic',grant:()=>equipRelic(relic)}
  ];
}

const LESSONS=[
  {id:'match',name:'Matching gems',about:'Matches, shapes and what each color does',
    start:()=>lessonFight({hp:1000}),
    steps:[
      {say:'This is your enemy. Match gems to beat it.',show:'#enemy-card',before:()=>layLesson('three')},
      {say:()=>`${pressWord()} the two glowing gems to swap them. <b>3 in a row</b> of one color is a match.`,swap:true,board:'three',before:noteHealth},
      {say:()=>`${gemPic('R')} Red gems attack. The enemy lost ${foeBefore-enemy.hp} health.`,show:'#enemy-card'},
      {say:'These 3 red gems only touch at the corners. That is <b>not</b> a match. Swap the two glowing gems and see.',swap:true,board:'corners'},
      {say:'No match, so the gems went back. That did not use a move.',show:'#turn-track'},
      {say:'A gem can be swapped with any gem next to it, also <b>corner to corner</b>. Try it.',swap:true,board:'corner',before:noteHealth},
      {say:()=>`${gemPic('G')} Green gems heal. You got ${player.hp-heroBefore} health back.`,show:()=>document.getElementById('p-hp-bar').parentElement},
      {say:`Now match <b>4 in a row</b>.`,swap:true,board:'four'},
      {say:`${gemPic('B')} Blue gems give mana. You need mana to play cards.`,show:()=>document.getElementById('p-mp-bar').parentElement},
      {say:'Lines of one color that touch clear together. This one makes a <b>T</b>.',swap:true,board:'tee'},
      {say:`${gemPic('Y')} Yellow gems give gold for the shops. A T counts double.`,show:'.stat-gold'},
      {say:'Now make a <b>plus</b>. It counts even more than a T.',swap:true,board:'plus'},
      {say:`${gemPic('P')} Purple gems give XP. Each level gives you more health and mana, and some let you pick a talent.`,show:()=>document.getElementById('p-xp-bar').parentElement},
      {say:'Big shapes like these also pay <b>shards</b>. You keep shards after a run and spend them on upgrades.',show:'.stat-shards'},
      {say:`<ul>${gemLine('R','Attack')}${gemLine('G','Heal')}${gemLine('B','Mana for cards')}${gemLine('Y','Gold for shops')}${gemLine('P','XP for levels')}${gemLine('N','Match 4 to clear a row')}</ul>`}
    ]},
  {id:'combo',name:'Combos',about:'Cascades and hitting harder',
    start:()=>{lessonFight({hp:1000});layLesson('cascade');},
    steps:[
      {say:'This is your <b>combo</b>. It makes your matches stronger. Every match of 4 or more adds to it.',show:'#combo-disp'},
      {say:'Match the 4 green gems, then watch what falls.',swap:true,board:'cascade'},
      {say:()=>`That was a <b>cascade</b>. Falling gems made two more matches, and each one added to the combo. It is now ${combo}.`,show:'#combo-disp'},
      {say:'A high combo is the best time to attack. Match the 4 red gems.',swap:true,board:'strike',before:noteHealth},
      {say:()=>`${foeBefore-enemy.hp} damage! The combo made that match hit ${comboBonus()} times as hard.`,show:'#enemy-card'},
      {say:'Moving a gem for a match of <b>only 3</b> ends the combo. Try it.',swap:true,board:'plain'},
      {say:'The combo is gone. Look for matches of 4 or more to keep it going.',show:'#combo-disp'},
      {say:'<b>Tip:</b> build your combo with other colors first, then match red. Moves low on the board make more gems fall.'}
    ]},
  {id:'special',name:'Special gems',about:'Wild gems, stones, bombs and more',
    start:()=>{lessonFight({hp:1000});layLesson('wild');},
    steps:[
      {say:`${gemPic('W')} A <b>wild gem</b> counts as any color, even two at once. Swap it in to match red and blue.`,swap:true,board:'wild'},
      {say:`${gemPic('D')} A <b>shard gem</b> pays shards. Swap it with a gem that makes a match.`,swap:true,board:'shard',before:()=>{heroBefore=gcMeta.shards;}},
      {say:()=>`You got ${gcMeta.shards-heroBefore} shards, one for each gem in the match.`,show:'.stat-shards'},
      {say:'Some gems sparkle. A <b>shiny gem</b> counts double.',board:'shard',lit:[LESSON_BOARDS.shard.shiny]},
      {say:`${gemPic('S')} A <b>stone</b> can't be moved or matched.`,board:'white',lit:[[8,1]]},
      {say:`${gemPic('K')} A <b>bomb</b> can't be moved or matched either, but you can set it off.`,lit:[[8,10]]},
      {say:`${gemPic('N')} Match <b>4 white gems</b> to clear the whole row. It sets off bombs, but a stone stops it.`,swap:true},
      {say:'The row is clear up to the stone, and the bomb blew up every gem around it. A match of only 3 white gems does nothing extra.'},
      {say:'Two bombs that fall next to each other also blow up. Match the green gems to drop the top bomb.',swap:true,board:'bombs'},
      {say:'Side by side, two bombs blow up the <b>whole row</b>. On top of each other, they blow up the <b>whole column</b>. Bombs break stones too.'}
    ]},
  {id:'fight',name:'Fighting',about:'Turns, cards and board powers',
    start:()=>{lessonFight({hp:100,cards:['heavy_strike','war_cry'],deck:['fireball','mend']});player.mp=22;layLesson('lastmove');},
    steps:[
      {say:'You have <b>3 moves</b> each turn, one for each green mark. Then the enemy gets a turn. The red box shows how hard it will hit.',show:'#turn-track'},
      {say:'This is your last move this turn. Match the green gems.',swap:true,board:'lastmove',moves:1,
        before:()=>{enemy.timer=PACE;},done:()=>movesLeft===3},
      {say:'The enemy hit you. It is your turn again, and you drew a card.',show:'#hand'},
      {say:'The blue number is the <b>mana</b> a card costs. Playing a card never uses a move.',show:'#hand .card-cost'},
      {say:()=>matchMedia('(pointer:coarse)').matches?'Tap <b>Heavy Strikes</b> once to read it, and again to play it.':'Click <b>Heavy Strikes</b> to play it.',
        press:cardNamed('Heavy Strikes'),done:()=>!hand.some(card=>card.id==='heavy_strike'),before:noteHealth},
      {say:()=>`${foeBefore-enemy.hp} damage. A combo makes most cards stronger too.`,show:'#enemy-card'},
      {say:'The symbols say what a card does. '+coin('damage')+' is damage, '+coin('turn')+' is how many turns it lasts. The words are below your hand.',show:'#hand .hand-card'},
      {say:'Played cards go to the Used pile. When the deck runs out, they are shuffled into a new deck.',show:'.pile'},
      {say:'You draw a card every enemy turn. You also draw one when a move clears 4 gems of your hero\'s color.',show:'#hand'},
      {say:'Matching gems charges your <b>board powers</b>. Bloodrage is ready. Use it.',press:'#bp-rage',done:()=>frenzyReady,
        before:()=>{bpCharges.rage=BP_DATA.rage.threshold;updateBPUI();}},
      {say:'Your next red match hits 3 times as hard. Finish the fight!',swap:true,board:'finish',done:()=>tutorial.won},
      {say:'You won! Every win pays gold and XP, and you pick a reward. Strong enemies let you pick a new card.'}
    ]},
  {id:'map',name:'The map',about:'Roads, shops, campsites and your cards',
    start:()=>{
      freshHeroForLesson();
      Object.assign(player,{hp:70,gold:70,mp:20});
      fillDeck();
      bag=['ink'];
      mapData.nodes.find(node=>node.type==='shop').stock=lessonShop();
      currentMapDepth=mapData.nodes[currentNodeId].layer;
      floor=currentMapDepth+1;
      showMapScreen();
    },
    steps:[
      {say:'This is the map of a world. The <b>boss</b> waits at the top. Beat it to open the next world.',show:'.map-node.boss'},
      {say:'You climb one row at a time. The glowing places are the ones you can go to next.',show:'.map-node.open'},
      {say:'Red circles are <b>enemies</b>. Point at one, or tap it, to see what it can do.',show:'.map-node.basic.open'},
      {say:'Purple circles are <b>strong enemies</b>. They are harder to beat, but you win a card.',show:mapButtons('elite')},
      {say:'A <b>mystery</b> can be good or bad. You choose what to risk.',show:mapButtons('mystery')},
      {say:'The <b>shop</b> sells cards, items and more. Try to have gold before you get there. You have 70, so go in.',press:mapStop('shop'),done:()=>overlayMode==='shop'},
      {say:'New cards join your deck for this run. Buy <b>Red Dye</b>.',press:cardNamed('Red Dye'),done:()=>deck.some(card=>card.id==='red_dye')},
      {say:'<b>Arcane Ink</b> upgrades cards. You have 1 and need 2, so buy another.',press:'#ov-grid [data-item=ink]',done:()=>holding('ink')>1},
      {say:'Now leave the shop.',press:'#ov-btn'},
      {say:'You are hurt, and the next stop is a <b>campsite</b>. There is always one right before the boss too.',press:mapStop('rest'),done:()=>overlayMode==='stop'},
      {say:'You can do one thing here. <b>Rest</b> heals you, <b>Train</b> gives XP, and with ink you can upgrade a card.',show:'#ov-grid .reward-card'},
      {say:'You have ink, so upgrade a card.',press:()=>[...document.querySelectorAll('#ov-grid .reward-card')].find(card=>card.querySelector('.rn')?.textContent==='Upgrade a card')},
      {say:()=>hasBinder()?'Upgrades to your hero\'s own cards, and to cards you brought from your village, last <b>forever</b>. Cards you find on a run lose theirs when the run ends.'
        :'Upgrades to your hero\'s own cards last <b>forever</b>. Cards you find on a run lose theirs when the run ends.',show:'#ov-grid .game-card'},
      {say:'So upgrade your own cards first. Pick <b>Heavy Strikes</b>.',press:cardNamed('Heavy Strikes'),
        done:()=>classCards.some(card=>card.rank>1)||!!document.querySelector('#up-confirm:enabled')},
      {say:'Look at what gets better, then upgrade it.',press:'#up-confirm',when:()=>smallScreen(),done:()=>classCards.some(card=>card.rank>1)},
      {say:'Heavy Strikes hit harder now, in every run.',press:'#ov-btn'},
      {say:'You can look at your cards at any time on the map. Open them.',press:'#map-deck'},
      {say:'This is your deck. The stars show how far a card is upgraded.',show:'#ov-grid .card-rank'},
      {say:'Every hero has <b>4 cards of its own</b>. You start with 2 of them. The bosses of World 1 and World 2 bring the others.',show:'#ov-grid .game-card'},
      {say:'Symbols tell what a card does. Point at them, or press and hold, to read it in words.',show:'#ov-grid .card-text'},
      {say:'Go back to the map.',press:'#ov-btn'},
      {say:'The <b>Card Binder</b> shows every card you own, and how to get the others.',show:'#map-binder',when:hasBinder},
      {say:'If you fall, the run ends. You keep your shards and your own upgraded cards, so the next run is easier.',show:'#map-hero'}
    ]},
  {id:'village',name:'The village',about:'Workers and buildings',
    start:()=>{
      if(!mapData)freshHeroForLesson();
      if(!menuElement('screen-map').classList.contains('active'))showMapScreen();
    },
    steps:[
      {say:'You also have a <b>village</b>. Open it.',press:'#map-camp',before:()=>{campView='wilds';}},
      {say:'These are your <b>workers</b>.',show:'#camp-crew'},
      {say:'Send them to places like these to bring back wood, stone, food and more. Each place shows what it pays.',show:'#camp-spots'},
      {say:'They work while you climb the map. Every fight or other stop there takes one <b>day</b>.',show:'#camp-crew'},
      {say:'Now look at your buildings.',press:'#camp-menu [data-view=village]'},
      {say:'Spend what your workers bring to build more. Buildings give you new workers, new cards and help for your heroes.',show:'#camp-board'},
      {say:'Go back to the map.',press:'#camp-close'},
      {say:'There are <b>6 heroes</b>, and each one plays in its own way. You start with the Warlord and unlock the others as you play.',show:'.class-grid',before:lessonTitle},
      {say:'Spend shards on <b>Upgrades</b>. They make a hero stronger in every run.',show:'#hero-upgrades'},
      {say:'You are ready. Pick the Warlord to start your first run. Good luck!',button:'Done'}
    ]}
];
function lessonTitle(){
  menuElement('screen-map').classList.remove('active');
  profile.run=null;
  updateClassCards();
  titleScreen.classList.add('active');
  showTitlePage('heroes');
}
