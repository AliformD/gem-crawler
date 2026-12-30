'use strict';
// ═══════════════════════════════════════════════════════
//  FOIL CARDS
// ═══════════════════════════════════════════════════════
// Every card but a hero card has a challenge of its own. Doing it unlocks the foil
// version, which the Card Workshop makes for a lot of goods. From then on every copy
// of that card is foil in all runs but the daily one: it shines, and playing it adds
// FOIL_COMBO to the combo (see cards.js). profile.made.tests counts the challenges and
// profile.made.foils lists the finished cards.
const FOIL_GOAL=[0,10,8,6,5];    // how often, by rarity
const strongFight=()=>enemy.isBoss||mapData?.nodes[currentNodeId]?.type==='elite';
// Two or three for each kind of card. A card always has the same one. `now` is asked
// before the card does anything, `after` when it is done.
const FOIL_TESTS={
  attack:[
    {text:'Play it with a combo of 3 or more',now:()=>combo>=3},
    {text:'Beat an enemy with it',after:()=>enemy.hp<=0},
    {text:'Play it as the first card of your turn',now:()=>cardsPlayedThisTurn===0}],
  heal:[
    {text:'Play it below half health',now:()=>player.hp<player.maxHp/2},
    {text:'Play it with a combo of 2 or more',now:()=>combo>=2}],
  guard:[
    {text:'Play it while you have no shield',now:()=>pShield<=0},
    {text:'Play it with a combo of 2 or more',now:()=>combo>=2}],
  board:[
    {text:'Play it with your last move of a turn',now:()=>movesLeft===1},
    {text:'Play it against strong enemies or bosses',now:strongFight}],
  trick:[
    {text:'Play it against strong enemies or bosses',now:strongFight},
    {text:'Play it after another card in the same turn',now:()=>cardsPlayedThisTurn>0}],
  lasting:[
    {text:'Play it while another lasting card is in play',now:()=>Object.keys(lasting).length>0},
    {text:'Play it against strong enemies or bosses',now:strongFight}]
};
function foilTest(id){
  const {kind,rarity}=CARDS[id],tests=FOIL_TESTS[kind];
  return {...tests[[...id].reduce((sum,letter)=>sum+letter.charCodeAt(0),0)%tests.length],goal:FOIL_GOAL[rarity]};
}
const foilCount=id=>Math.min(foilTest(id).goal,madeCards().tests?.[id]||0);
const foilReady=id=>foilCount(id)>=foilTest(id).goal;
const foilText=id=>{const {text,goal}=foilTest(id);return `${text}, ${goal} times`;};
// Called around every card that is played, once for each card.
function noteFoil(id,moment){
  if(CARDS[id].hero||daily||inTutorial||foilReady(id)||!foilTest(id)[moment]?.())return;
  const tests=madeCards().tests??={};
  tests[id]=(tests[id]||0)+1;
  if(!foilReady(id))return;
  addLog(`✨ Foil blueprint: ${CARDS[id].name}`,'xp');
  toast(itemArt(CARDS[id]),`Foil ${CARDS[id].name}`,'You can make the foil card in the Card Workshop.');
  saveMeta();
}

// ── MAKING ONE ───────────────────────────────────────
const FOIL_COST=[null,
  {level:2,rows:2,cost:{wood:150,stone:100,hides:40,leaf:3,gold:40},size:2,gems:2},
  {level:2,rows:3,cost:{wood:260,stone:180,hides:70,leaf:5,gold:80},size:2,gems:5},
  {level:3,rows:4,cost:{wood:420,stone:320,hides:110,leaf:7,gold:150},size:3,gems:1},
  {level:3,rows:4,cost:{wood:550,stone:450,hides:150,leaf:9,gold:250},size:3,gems:2}
];
function foilCost(id){
  const {kind,rarity}=CARDS[id],{cost,size,gems}=FOIL_COST[rarity];
  return {...cost,[gemKey(KIND_COLOR[kind],size)]:gems};
}
ORDERS.foil={at:'workshop',screen:true,skill:'scribing',energy:2,
  about:({card})=>({name:`Foil ${CARDS[card].name}`,rows:FOIL_COST[CARDS[card].rarity].rows}),
  cost:({card})=>foilCost(card),
  problem:({card,at})=>madeCards().foils?.includes(card)?'Already foil':!madeRank(card)?'Make this card first':!foilReady(card)?'Finish the challenge first'
    :shopLevel(at)<FOIL_COST[CARDS[card].rarity].level?`Needs Card Workshop level ${FOIL_COST[CARDS[card].rarity].level}`:'',
  finish:({card})=>{(madeCards().foils??=[]).push(card);count('foils');return `made the foil card ${CARDS[card].name}`;}};
const foilWork=id=>newShopWork(FOIL_COST[CARDS[id].rarity].level,'foil',{card:id});
const foilBar=id=>`<p class="foil-test">${art('foil')} ${foilText(id)}.</p><div class="foil-bar"><i style="width:${foilCount(id)/foilTest(id).goal*100}%"></i><span>${foilCount(id)} / ${foilTest(id).goal}</span></div>`;
