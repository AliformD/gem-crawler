'use strict';
// Stand-ins for rules that another branch brings. This file goes away when they are joined.
function workerMood(worker){
  if(worker.hurt)return 'hurt';
  const post=postOf(worker.id);
  if(post)return post.order==='rest'?'rest':'work';
  return worker.energy<1?'tired':worker.energy<3?'low':'free';
}
function spotRarity(post){return post.rare?2:post.foe?JOB_TYPES[post.type].tier-1:0;}
function jobXp(post){return post.order==='train'?0:FIGHT_LESSONS[postRules(post).tier||0]||1;}
function xpNeeded(worker){return 2+worker.level;}
function skillRoom(){return MOST_SKILLS;}
function bedCount(){return buildingLevel('lodge')*2;}
const kindOf=key=>key,buildingOf=key=>BUILDINGS[key];
function nextCopy(kind){return camp().plots[kind]?null:kind;}
function buildSite(key){const site=camp().sites[key];return site?.order==='build'?site:null;}
function plotOpen(){return true;}
function foodPlan(){return {made:growsNow('farm'),eaten:3};}
