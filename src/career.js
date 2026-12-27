'use strict';
// ═══════════════════════════════════════════════════════
//  CAREER: STATS AND ACHIEVEMENTS
// ═══════════════════════════════════════════════════════
// Stats of the current run stay apart until the run ends. A fight that is
// replayed after a reload is therefore never counted twice. Achievements are
// saved the moment they are earned.
let runStats={};
let actionDamage=0,turnDamage=0,turnHeal=0;   // since the last move or card, and since the last enemy turn
let lastGold=0;

function count(stat,amount=1){
  if(amount>0)runStats[stat]=Math.round(((runStats[stat]||0)+amount)*100)/100;
}
// Names that start with "best" keep the highest value instead of a sum.
function best(stat,value){
  if(value>(runStats[stat]||0))runStats[stat]=value;
}
function countDamage(amount){
  count('damage',amount);
  actionDamage+=amount;
  turnDamage+=amount;
  best('bestMove',actionDamage);
  best('bestTurn',turnDamage);
}
function countHeal(before){
  const healed=Math.round(player.hp-before);
  if(healed<=0)return;
  count('healed',healed);
  turnHeal+=healed;
  best('bestHeal',turnHeal);
}
function startAction(){actionDamage=0;}
function startCareerTurn(){actionDamage=turnDamage=turnHeal=0;}
// Gold comes from many places, so this looks at the purse instead.
function countGold(){
  count('gold',player.gold-lastGold);
  best('bestGold',player.gold);
  lastGold=player.gold;
}

function addStats(total,more={}){
  const sum={...total};
  for(const [stat,value] of Object.entries(more)){
    sum[stat]=stat.startsWith('best')?Math.max(sum[stat]||0,value):Math.round(((sum[stat]||0)+value)*100)/100;
  }
  return sum;
}
const wholeRun=(stats,points)=>({...stats,score:points,bestScore:points,bestRun:stats.damage||0});
function careerStats(save=profile){
  const running=save===profile?(mapData?wholeRun(runStats,score):null):save.run?.stats&&wholeRun(save.run.stats,save.run.score);
  return addStats(save.career?.stats,running??{});
}
const careerDone=(save=profile)=>save.career?.done??[];

// Moves the finished run into the career. Also used when a saved run is dropped.
function bankRun(stats=runStats,points=score){
  profile.career??={stats:{},done:[]};
  profile.career.stats=addStats(profile.career.stats,{...wholeRun(stats,points),runs:1});
  runStats={};
  saveMeta();
}

// ── ACHIEVEMENTS ─────────────────────────────────────
const heroesPast=(save,number)=>Object.values(save.heroes).filter(hero=>hero.bestWorld>=number).length;
const statGoal=(stat,goal)=>({goal,now:stats=>stats[stat]||0});
const ACHIEVEMENTS=[
  {group:'Battle',list:[
    {id:'wins1',art:'wins',name:'First Blood',desc:'Win a fight.',...statGoal('wins',1)},
    {id:'wins100',art:'wins',name:'Cave Fighter',desc:'Win 100 fights.',...statGoal('wins',100)},
    {id:'wins500',art:'wins',name:'Cave Legend',desc:'Win 500 fights.',...statGoal('wins',500)},
    {id:'strong10',art:'elite',name:'Pick On Someone Bigger',desc:'Beat 10 strong enemies.',...statGoal('strongWins',10)},
    {id:'strong75',art:'elite',name:'Giant Slayer',desc:'Beat 75 strong enemies.',...statGoal('strongWins',75)},
    {id:'move150',art:'heavy_strike',name:'Heavy Hand',desc:'Deal 150 damage with one move or card.',...statGoal('bestMove',150)},
    {id:'move600',art:'heavy_strike',name:'Wrecking Ball',desc:'Deal 600 damage with one move or card.',...statGoal('bestMove',600)},
    {id:'move2000',art:'heavy_strike',name:'Cave-In',desc:'Deal 2,000 damage with one move or card.',...statGoal('bestMove',2000)},
    {id:'turn300',art:'fireball',name:'Good Turn',desc:'Deal 300 damage in one turn.',...statGoal('bestTurn',300)},
    {id:'turn1000',art:'fireball',name:'Great Turn',desc:'Deal 1,000 damage in one turn.',...statGoal('bestTurn',1000)},
    {id:'turn4000',art:'fireball',name:'One-Turn Wonder',desc:'Deal 4,000 damage in one turn.',...statGoal('bestTurn',4000)},
    {id:'heal60',art:'health',name:'Patched Up',desc:'Heal 60 health in one turn.',...statGoal('bestHeal',60)},
    {id:'heal150',art:'health',name:'Good As New',desc:'Heal 150 health in one turn.',...statGoal('bestHeal',150)},
    {id:'clean1',art:'battle_guard',name:'Untouched',desc:'Win a fight without losing health.',...statGoal('cleanWins',1)},
    {id:'clean50',art:'battle_guard',name:'Can\'t Touch This',desc:'Win 50 fights without losing health.',...statGoal('cleanWins',50)},
    {id:'close1',art:'last_stand',name:'That Was Close',desc:'Win a fight with 10 health or less.',...statGoal('closeWins',1)}
  ]},
  {group:'Board',list:[
    {id:'combo5',art:'cascade',name:'Chain Starter',desc:'Reach a combo of 5.',...statGoal('bestCombo',5)},
    {id:'combo10',art:'cascade',name:'Chain Master',desc:'Reach a combo of 10.',...statGoal('bestCombo',10)},
    {id:'combo20',art:'cascade',name:'Unbroken',desc:'Reach a combo of 20.',...statGoal('bestCombo',20)},
    {id:'combo35',art:'cascade',name:'Endless Fall',desc:'Reach a combo of 35.',...statGoal('bestCombo',35)},
    {id:'tens50',art:'echo',name:'Old Habits',desc:'Reach a combo of 10 in 50 different chains.',...statGoal('combo10s',50)},
    {id:'group7',art:'attune',name:'Lucky Seven',desc:'Clear 7 gems as one group.',...statGoal('bestGroup',7)},
    {id:'group10',art:'attune',name:'Big Picture',desc:'Clear 10 gems as one group.',...statGoal('bestGroup',10)},
    {id:'shapes50',art:'mosaic',name:'Shape Shifter',desc:'Clear 50 special shapes, such as a T or a plus.',...statGoal('shapes',50)},
    {id:'gems5k',art:'jewel',name:'Gem Collector',desc:'Clear 5,000 gems.',...statGoal('gems',5000)},
    {id:'gems50k',art:'jewel',name:'Gem Crawler',desc:'Clear 50,000 gems.',...statGoal('gems',50000)},
    {id:'bombs50',art:'bomb_kit',name:'Short Fuse',desc:'Set off 50 bombs.',...statGoal('bombs',50)},
    {id:'rare1',art:'ambush',name:'Trophy Hunter',desc:'Take a rare card from a strong enemy.',...statGoal('rareCards',1)},
    {id:'rare12',art:'ambush',name:'Trophy Room',desc:'Take 12 rare cards from strong enemies.',...statGoal('rareCards',12)},
    {id:'rank4',art:'ink',name:'Signed In Ink',desc:'Raise a hero card to rank 4.',...statGoal('bestHeroRank',4)},
    {id:'cards100',art:'quick_draw',name:'Card Player',desc:'Play 100 cards.',...statGoal('cards',100)},
    {id:'cards1000',art:'quick_draw',name:'Card Shark',desc:'Play 1,000 cards.',...statGoal('cards',1000)}
  ]},
  {group:'Adventure',list:[
    {id:'gold150',art:'gold',name:'Full Pockets',desc:'Hold 150 gold at once.',...statGoal('bestGold',150)},
    {id:'gold5k',art:'m_interest',name:'Dragon\'s Hoard',desc:'Earn 5,000 gold in total.',...statGoal('gold',5000)},
    {id:'runs10',art:'leave',name:'Back Again',desc:'Finish 10 runs.',...statGoal('runs',10)},
    {id:'runs50',art:'leave',name:'Never Give Up',desc:'Finish 50 runs.',...statGoal('runs',50)},
    {id:'jobs5',art:'worker',name:'Good Help',desc:'Finish 5 village jobs.',...statGoal('jobs',5)},
    {id:'jobs100',art:'worker',name:'Busy Village',desc:'Finish 100 village jobs.',...statGoal('jobs',100)},
    {id:'crew6',art:'hall',name:'Full House',desc:'Have 6 workers.',...statGoal('bestCrew',6)},
    {id:'camp6',art:'camp',name:'Home At Last',desc:'Have 6 different buildings.',...statGoal('bestCamp',6)},
    {id:'camp10',art:'village',name:'Boom Town',desc:'Have 10 different buildings.',...statGoal('bestCamp',10)},
    ...Array.from({length:LAST_WORLD},(_,i)=>({id:'world'+(i+1),art:'boss',name:`World ${i+1} Cleared`,
      desc:`Beat the boss of World ${i+1}.`,goal:1,now:(stats,save)=>Math.min(1,heroesPast(save,i+1))})),
    {id:'bosses25',art:'boss',name:'Boss Rush',desc:'Beat 25 bosses.',...statGoal('bossWins',25)},
    {id:'heroes6',art:'arcanist',name:'Full Party',desc:'Unlock all 6 heroes.',goal:6,now:(stats,save)=>save.unlocked.length},
    {id:'all1',art:'star',name:'Six Of A Kind',desc:'Beat World 1 with every hero.',goal:6,now:(stats,save)=>heroesPast(save,1)},
    {id:'all5',art:'trophy',name:'Heart Of The Mountain',desc:'Beat the last world with every hero.',goal:6,now:(stats,save)=>heroesPast(save,LAST_WORLD)}
  ]}
];
const allAchievements=()=>ACHIEVEMENTS.flatMap(({list})=>list);

// Long goals also get a message halfway. Goals already past that point when an
// older save is opened stay quiet.
const HALFWAY_FROM=20;
function halfwayGoals(stats){
  const done=careerDone();
  return allAchievements().filter(item=>item.goal>=HALFWAY_FROM&&!done.includes(item.id)&&item.now(stats,profile)>=item.goal/2);
}
function checkHalfway(stats){
  const career=profile.career;
  if(!career)return;
  const reached=halfwayGoals(stats);
  if(!career.half){
    career.half=reached.map(({id})=>id);
    return;
  }
  const item=reached.find(({id})=>!career.half.includes(id));
  if(!item)return;
  career.half.push(item.id);
  saveMeta();
  const now=Math.min(item.goal,Math.floor(item.now(stats,profile)));
  toast(itemArt(item),item.name,item.desc,{now,goal:item.goal});
}
const prizeCards=item=>Object.values(CARDS).filter(card=>card.earn===item.id);
const prizeNote=items=>{
  const names=items.flatMap(prizeCards).map(card=>card.name);
  return names.length?`New blueprint${names.length>1?'s':''}: ${names.join(', ')}.`:'';
};
function checkAchievements(){
  if(inTutorial)return;
  madeCards();   // an older save keeps the cards it had before this moment
  const stats=careerStats();
  const done=careerDone();
  const earned=allAchievements().filter(item=>!done.includes(item.id)&&item.now(stats,profile)>=item.goal);
  if(!earned.length){checkHalfway(stats);return;}
  profile.career??={stats:{},done:[]};
  for(const item of earned){
    profile.career.done.push(item.id);
    runAchievements.push(item);
    addLog(`🏅 Achievement: ${item.name}`,'xp');
  }
  // A run left in the middle of a fight still lists them when it ends.
  if(profile.run)profile.run.medals=runAchievements.map(({id})=>id);
  saveMeta();
  playSound('shape');
  // Several at once share one message, so they never cover each other.
  if(earned.length===1)toast(itemArt(earned[0]),earned[0].name,`${earned[0].desc} ${prizeNote(earned)}`);
  else toast(art('trophy'),`${earned.length} achievements`,`${earned.map(item=>item.name).join(', ')}. ${prizeNote(earned)}`);
}
let runAchievements=[];

// ── SCREENS ──────────────────────────────────────────
const STAT_GROUPS=[
  ['Records',[['bestScore','Best score'],['bestCombo','Best combo'],['bestRun','Most damage in a run'],['bestTurn','Most damage in a turn'],
    ['bestMove','Most damage in one move or card'],['bestHeal','Most healing in a turn'],['bestGroup','Biggest group'],['bestRow','Furthest row'],['bestGold','Most gold held']]],
  ['Battle',[['wins','Fights won'],['strongWins','Strong enemies beaten'],['bossWins','Bosses beaten'],['damage','Damage dealt'],
    ['healed','Health healed'],['blocked','Damage blocked by shield'],['hurt','Damage taken'],['cleanWins','Fights without losing health']]],
  ['Board',[['gems','Gems cleared'],['fours','Groups of 4 or more'],['shapes','Special shapes'],['combo5s','Combos of 5 or more'],
    ['combo10s','Combos of 10 or more'],['combo20s','Combos of 20 or more'],['bombs','Bombs set off'],['moves','Moves made']]],
  ['Adventure',[['runs','Runs finished'],['score','Total score'],['gold','Gold earned'],['shards','Shards earned'],['cards','Cards played'],['powers','Board powers used'],['items','Items used'],['rareCards','Rare cards taken'],['jobs','Village jobs finished'],['crafted','Things made in the village']]]
];
const GEM_STATS=[['gemsR','Attack'],['gemsG','Heal'],['gemsB','Mana'],['gemsY','Gold'],['gemsP','Experience'],['gemsN','White'],['gemsW','Wild']];
const number=value=>Math.round(value*100)/100>=1000?Math.round(value).toLocaleString():String(Math.round((value||0)*100)/100);

function statsHtml(save){
  const stats=careerStats(save);
  const rows=(list)=>list.map(([stat,label])=>`<div><dt>${label}</dt><dd>${number(stats[stat]||0)}</dd></div>`).join('');
  const now=save===profile&&mapData?`<h3>This run</h3><dl class="stat-list">${[['damage','Damage dealt'],['healed','Health healed'],['gems','Gems cleared'],['bestCombo','Best combo'],['bestTurn','Best turn'],['gold','Gold earned']]
    .map(([stat,label])=>`<div><dt>${label}</dt><dd>${number(runStats[stat]||0)}</dd></div>`).join('')}</dl>`:'';
  return now+STAT_GROUPS.map(([title,list])=>`<h3>${now&&title==='Records'?'Records, all runs':title}</h3><dl class="stat-list">${rows(list)}</dl>`).join('')
    +`<h3>Gems by color</h3><dl class="stat-list">${rows(GEM_STATS)}</dl>`;
}
function achievementsHtml(save){
  const stats=careerStats(save);
  const done=careerDone(save);
  return `<p class="medal-count">${done.length} of ${allAchievements().length} earned</p>`+ACHIEVEMENTS.map(({group,list})=>
    `<h3>${group}</h3><div class="build-grid">${list.map(item=>{
      const have=done.includes(item.id);
      const now=Math.min(item.goal,item.now(stats,save));
      return `<div class="build-card medal${have?' earned':''}"><span>${itemArt(item)}</span><div><strong>${item.name}</strong><p>${item.desc}</p>${prizeCards(item).map(card=>`<p class="medal-prize" data-tip="${card.name}|${cardText(newCard(card.id))}">${art('blueprint')} Blueprint: ${card.name}</p>`).join('')}
        ${have?'<small>Earned</small>':`<div class="medal-bar"><i style="width:${now/item.goal*100}%"></i></div><small>${number(now)} / ${number(item.goal)}</small>`}</div></div>`;
    }).join('')}</div>`).join('');
}
// Every card that an achievement or a boss opens. Closed ones can be read too.
function showEarnedCards(place,save){
  const done=careerDone(save);
  const cards=Object.values(CARDS).filter(card=>card.earn||card.boss);
  const isOpen=card=>card.boss?wasDropped(card,save):done.includes(card.earn);
  place.innerHTML=`<p class="medal-count">${cards.filter(isOpen).length} of ${cards.length} unlocked</p>`;
  const grid=document.createElement('div');
  grid.className='card-shelf';
  for(const info of [...cards.filter(isOpen),...cards.filter(card=>!isOpen(card))]){
    const medal=allAchievements().find(item=>item.id===info.earn);
    const [name,goal]=medal?[medal.name,medal.desc]:[foeById(info.boss).name,`Dropped by ${foeById(info.boss).name}`];
    const card=newCard(info.id);
    const tile=document.createElement('div');
    tile.className=isOpen(info)?'':'closed';
    dressCard(tile,card);
    tile.innerHTML=`<span class="deck-card">${cardFace(card)}</span><p>${isOpen(info)?name:`${art('lock')} ${goal}`}</p>`;
    grid.append(tile);
  }
  place.append(grid);
}
function showCareer(save=profile,title='Career'){
  const dialog=document.getElementById('career-menu');
  document.getElementById('career-heading').textContent=title;
  const show=name=>{
    for(const button of dialog.querySelectorAll('[data-career]'))button.setAttribute('aria-selected',String(button.dataset.career===name));
    const body=document.getElementById('career-body');
    if(name==='cards')showEarnedCards(body,save);
    else body.innerHTML=name==='stats'?statsHtml(save):achievementsHtml(save);
    dialog.scrollTop=0;
  };
  for(const button of dialog.querySelectorAll('[data-career]'))button.onclick=()=>show(button.dataset.career);
  show('stats');
  if(!dialog.open)dialog.showModal();
}
