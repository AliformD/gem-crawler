'use strict';
// ═══════════════════════════════════════════════════════
//  CAMPSITES AND MYSTERY SQUARES
// ═══════════════════════════════════════════════════════
const REST_HEAL=.3;
const TRAIN_XP=20;

// Each effect returns the sentence the player reads afterwards.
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

const CAMPSITE={
  title:'Campsite',
  text:'The fire is warm and nothing is hunting you. For now.',
  choices:()=>[
    {icon:'🔥',name:'Rest',desc:`Recover ${Math.floor(player.maxHp*REST_HEAL)} health.`,
      act:()=>stopHeal(Math.floor(player.maxHp*REST_HEAL))},
    {icon:'🗡️',name:'Train',desc:`Gain ${TRAIN_XP} XP.`,act:()=>stopXP(TRAIN_XP)}
  ]
};
const MYSTERIES=[
  {title:'Dusty Chest',text:'A chest sits alone in the dark. The lock is already broken.',
    choices:()=>[
      {icon:'🧰',name:'Open it',desc:'70%: 28 gold. 30%: a trap, lose 12 health.',
        act:()=>Math.random()<.7?stopGold(28):'It was a trap! '+stopHurt(12)},
      {icon:'👣',name:'Search around it',desc:'Gain 10 gold.',act:()=>stopGold(10)}
    ]},
  {title:'Quiet Shrine',text:'Candles still burn here, but nobody is around.',
    choices:()=>[
      {icon:'🙏',name:'Pray',desc:'Recover 18 health.',act:()=>stopHeal(18)},
      {icon:'📖',name:'Read the walls',desc:'Gain 14 XP.',act:()=>stopXP(14)}
    ]},
  {title:'Lost Trader',text:'A trader has lost the way out. Their bag is heavy.',
    choices:()=>[
      {icon:'🎒',name:'Buy from the bag',desc:'Get a random relic.',cost:30,act:stopRelic},
      {icon:'🗺️',name:'Show the way',desc:'Gain 12 gold.',act:()=>stopGold(12)}
    ]},
  {title:'Strange Statue',text:'A stone figure holds out both hands. One hand is open.',
    choices:()=>[
      {icon:'✋',name:'Take the hand',desc:'50%: a random relic. 50%: lose 18 health.',
        act:()=>Math.random()<.5?stopRelic():'The hand closes. '+stopHurt(18)},
      {icon:'🚶',name:'Walk away',desc:'Gain 6 XP.',act:()=>stopXP(6)}
    ]}
];

function showStopScreen(){
  const node=mapData.nodes.find(n=>n.id===currentNodeId);
  const stop=node.type==='rest'?CAMPSITE:pickOne(MYSTERIES);
  const title=document.getElementById('ov-title');
  const text=document.getElementById('ov-sub');
  const button=document.getElementById('ov-btn');
  const grid=document.getElementById('ov-grid');
  title.textContent=stop.title;
  title.style.color='var(--yellow)';
  text.textContent=`${stop.text}\n${player.hp}/${player.maxHp} HP · ${player.gold} gold`;
  button.style.display='none';
  button.textContent='Continue';
  document.getElementById('ov-skill').style.display='none';
  grid.innerHTML='';
  overlayMode='stop';
  for(const choice of stop.choices()){
    const card=offerCard({...choice,tag:choice.cost?'Trade':'Choice'});
    if(!card.disabled)card.onclick=()=>{
      // A second click on the same screen must not pay twice.
      if(overlayMode!=='stop'||node.rewardClaimed)return;
      node.rewardClaimed=true;
      player.gold-=choice.cost||0;
      const result=choice.act();
      addLog(`${stop.title}: ${result}`,'sys');
      updateUI();
      text.textContent=`${result}\n${player.hp}/${player.maxHp} HP · ${player.gold} gold`;
      grid.innerHTML='';
      button.style.display='inline-block';
      button.focus?.();
    };
    grid.appendChild(card);
  }
  document.getElementById('overlay').style.display='flex';
}
