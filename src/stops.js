'use strict';
// ═══════════════════════════════════════════════════════
//  CAMPSITES AND MYSTERY SQUARES
// ═══════════════════════════════════════════════════════
const REST_HEAL=.3;
const TRAIN_XP=20;

// Each effect returns the sentence the player reads afterwards, or {text,cards} to show new cards.
function stopHeal(amount){
  const gained=Math.min(amount,player.maxHp-player.hp);
  player.hp+=gained;
  return `You recover ${gained} health.`;
}
function stopHurt(amount){
  // A mystery square can weaken a hero but never end the run.
  const lost=Math.min(amount,player.hp-1);
  player.hp-=lost;
  return `You lose ${lost} health.`;
}
function stopGold(amount){
  player.gold+=amount;
  return `You gain ${amount} gold.`;
}
function stopXP(amount){
  player.xp+=amount;
  recordClassXP(amount);
  checkLevelUp();
  return `You gain ${amount} XP.`;
}
function stopRelic(){
  const owned=new Set(relics.map(relic=>relic.id));
  const relic=pickOne(RELIC_POOL.filter(item=>!owned.has(item.id)));
  if(!relic)return stopGold(25);
  equipRelic(relic);
  return `You find ${relic.name}. ${relic.desc}`;
}

function stopCard(rarities){
  const [card]=randomCards(1,rarities);
  deck.push(card);
  return {text:joinText([card]),cards:[card]};
}
const LEARNABLE=['extend','recolor','smash','inject','delete','detonate','gravity'];
const unlearned=()=>LEARNABLE.filter(id=>!bpUnlocked.has(id));
function learnPower(id=pickOne(unlearned())){
  if(!id)return stopXP(20);
  bpUnlocked.add(id);
  buildBPList();
  return `You learned ${BP_DATA[id].name}. ${BP_DATA[id].desc}.`;
}

const CAMPSITE={
  title:'Campsite',
  text:'The fire is warm and nothing is hunting you. For now.',
  choices:()=>{
    const hp=Math.floor(player.maxHp*REST_HEAL);
    return [
      {art:'rest',icon:'🔥',tone:'health',name:'Rest',desc:`Recover ${hp} health.`,gain:{hp},act:()=>stopHeal(hp)},
      {art:'xp',icon:'🗡️',tone:'xp',name:'Train',desc:`Gain ${TRAIN_XP} XP.`,gain:{xp:TRAIN_XP},act:()=>stopXP(TRAIN_XP)},
      {art:'ink',icon:'⚒️',tone:'card',name:'Upgrade a card',
        desc:holding('ink')?`Raise one card by one rank. You have ${holding('ink')} ink.`:'Needs Arcane Ink. Strong enemies drop it and shops sell it.',
        blocked:!holding('ink'),upgrade:true}
    ];
  }
};
const MYSTERIES=[
  {title:'Dusty Chest',art:'chest',icon:'🧰',text:'A chest sits alone in the dark. The lock is already broken.',
    choices:()=>[
      {art:'chest',icon:'🧰',tone:'gold',name:'Open it',desc:'70%: 28 gold. 30%: a trap, lose 12 health.',
        act:()=>chance()<.7?stopGold(28):'It was a trap! '+stopHurt(12)},
      {art:'footprints',icon:'👣',tone:'gold',name:'Search around it',desc:'Gain 10 gold.',gain:{gold:10},act:()=>stopGold(10)}
    ]},
  {title:'Quiet Shrine',art:'shrine',icon:'🕯️',text:'Candles still burn here, but nobody is around.',
    choices:()=>[
      {art:'pray',icon:'🙏',tone:'health',name:'Pray',desc:'Recover 18 health.',gain:{hp:18},act:()=>stopHeal(18)},
      {art:'tablet',icon:'📖',tone:'xp',name:'Read the walls',desc:'Gain 14 XP.',gain:{xp:14},act:()=>stopXP(14)}
    ]},
  {title:'Lost Trader',art:'backpack',icon:'🎒',text:'A trader has lost the way out. Their bag is heavy.',
    choices:()=>[
      {art:'backpack',icon:'🎒',tone:'card',name:'Buy from the bag',desc:'Get a random relic.',cost:30,act:stopRelic},
      {art:'map',icon:'🗺️',tone:'gold',name:'Show the way',desc:'Gain 12 gold.',gain:{gold:12},act:()=>stopGold(12)}
    ]},
  {title:'Strange Statue',art:'statue',icon:'🗿',text:'A stone figure holds out both hands. One hand is open.',
    choices:()=>[
      {art:'hand',icon:'✋',tone:'card',name:'Take the hand',desc:'50%: a random relic. 50%: lose 18 health.',
        act:()=>chance()<.5?stopRelic():'The hand closes. '+stopHurt(18)},
      {art:'leave',icon:'🚶',tone:'xp',name:'Walk away',desc:'Gain 6 XP.',gain:{xp:6},act:()=>stopXP(6)}
    ]},
  {title:'Torn Spellbook',art:'page',icon:'📜',text:'Loose pages drift through the air. One of them glows.',
    choices:()=>[
      {art:'page',icon:'📜',tone:'card',name:'Grab the glowing page',desc:'Get a random card.',act:()=>stopCard([1,2,2,3])},
      {art:'burn',icon:'🔥',tone:'mana',name:'Burn the pages',desc:'Fill your mana.',gain:{mp:99},
        act:()=>{player.mp=player.maxMp;return 'Your mana is full.';}}
    ]},
  // Rare: the only place besides shops to learn a board power.
  {title:'Old Master',art:'master',icon:'🧓',rare:true,when:()=>unlearned().length>0,
    text:'An old fighter sits by the path. "I can teach you something. It will hurt."',
    choices:()=>[
      {art:'rage',icon:'💥',tone:'card',name:'Take the lesson',desc:'Lose 20 health. Learn a random board power.',
        gain:{hp:-20},blocked:player.hp<=20,act:()=>{stopHurt(20);return learnPower();}},
      {art:'tea',icon:'🍵',tone:'health',name:'Share some tea',desc:'Recover 12 health.',gain:{hp:12},act:()=>stopHeal(12)}
    ]}
];
function pickMystery(){
  const rare=MYSTERIES.filter(event=>event.rare&&event.when());
  if(rare.length&&chance()<.15)return pickOne(rare);
  return pickOne(MYSTERIES.filter(event=>!event.rare));
}

function showStopScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  const camp=node.type==='rest';
  const stop=camp?CAMPSITE:(node.event??=pickMystery());
  const grid=openScreen({mode:'stop',scene:camp?'rest':'mystery',title:stop.title,text:stop.text});
  document.getElementById('ov-extra').innerHTML=`<div class="stop-art ${camp?'fire':''}" aria-hidden="true">${camp?art('rest'):itemArt(stop)}</div>`;
  const finish=(outcome,from=stop.art)=>{
    const {text:result,cards}=outcome.cards?outcome:{text:outcome};
    node.rewardClaimed=true;
    addLog(`${stop.title}: ${result}`,'sys');
    updateUI();
    screenText(result);
    grid.innerHTML='';
    if(cards)revealCards(cards,from);
    const button=document.getElementById('ov-btn');
    button.style.display='inline-block';
    button.focus?.();
  };
  for(const choice of stop.choices()){
    const card=offerCard(choice);
    if(choice.blocked)card.disabled=true;
    if(!card.disabled)card.onclick=()=>{
      // A second click on the same screen must not pay twice.
      if(overlayMode!=='stop'||node.rewardClaimed)return;
      if(choice.upgrade){
        showDeckScreen('upgrade',card=>{
          if(!card){showStopScreen();return;}
          node.rewardClaimed=true;
          showStopScreen();
          finish({text:`${CARDS[card.id].name} is now rank ${card.rank}.`,cards:[card]},'');
        });
        return;
      }
      player.gold-=choice.cost||0;
      playSound('gold');
      finish(choice.act());
    };
    grid.appendChild(card);
  }
}
