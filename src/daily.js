'use strict';
// ═══════════════════════════════════════════════════════
//  DAILY RUN
// ═══════════════════════════════════════════════════════
// One run per day that is the same for everyone. The day picks the hero, the
// world and the seed. Everyone gets the upgrades below instead of their own, and
// the village, new heroes and new worlds stay out of it.
//
// Test bots win a bit under half of their daily runs with these levels.
const DAILY_LEVEL=[7,13,28,31,47,60,75,90];   // upgrade levels, by world
const DAILY_SHARE={atk:1,hp:1,lvlhp:.6,mana:.4,xp:.4,gold:.2};   // gold gets a fifth of that level, and so on

const twoDigits=value=>String(value).padStart(2,'0');
const today=(date=new Date())=>`${date.getFullYear()}-${twoDigits(date.getMonth()+1)}-${twoDigits(date.getDate())}`;
function dayName(day){
  const [year,month,date]=day.split('-').map(Number);
  return new Date(year,month-1,date).toLocaleDateString('en-US',{month:'long',day:'numeric'});
}
function dailyPlan(day=today()){
  const [year,month,date]=day.split('-').map(Number);
  const number=Date.UTC(year,month-1,date)/864e5;   // days since 1970
  // The extra step every 24 days lets each hero visit all 8 worlds.
  const heroes=Object.keys(CLASSES);
  return {day,hero:heroes[number%heroes.length],world:(number+Math.floor(number/24))%LAST_WORLD+1,seed:`daily ${day}`};
}
function dailyUpgrades(number){
  return Object.fromEntries(Object.entries(DAILY_SHARE).map(([id,share])=>[id,Math.round(DAILY_LEVEL[number-1]*share)]));
}
// The upgrades that count in this run.
const runUpgrades=()=>daily?dailyUpgrades(dailyPlan(daily).world):gcMeta.upg;

// Returns how much of the shards this try pays. Only the first one each day does.
function countDailyTry(day){
  if(profile.daily?.day!==day)profile.daily={day,tries:0,score:0,row:0,won:false};
  profile.daily.tries++;
  return profile.daily.tries===1?1:0;
}
// Keeps the best result of the day. Takes the current run or a saved one.
function recordDaily(run){
  const record=profile.daily;
  if(!run.daily||record?.day!==run.daily)return;
  const row=run.row??(run.currentNodeId===null?1:run.nodes[run.currentNodeId].layer+1);
  record.score=Math.max(record.score,run.score);
  record.row=Math.max(record.row,row);
  record.won||=!!run.won;
}
function startDaily(){
  const {hero,world,seed,day}=dailyPlan();
  startGame(hero,world,seed,day);
}
