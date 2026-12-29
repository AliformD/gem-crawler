'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function fixture(){
  const noop=()=>{};
  const context=vm.createContext({...require('./no-homes.cjs'),
    localStorage:{getItem:()=>null,setItem:noop},announceHero:noop,addLog:noop,playSound:noop,
    art:()=>'',itemArt:()=>'',lastingNote:()=>'',toasts:[],toast(icon,name){context.toasts.push(name);}
  });
  const run=code=>vm.runInContext(code,context);
  for(const file of ['seed','daily','data','upgrades','state','cards','card-symbols','aim','earned-cards','career'])run(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'));
  run('mapData={nodes:[]};player={hp:50,maxHp:100,gold:0}');
  return {run,context};
}

test('records keep the best value and totals add up over runs',()=>{
  const {run}=fixture();
  run('startCareerTurn();countDamage(100);startAction();countDamage(80);score=500;bankRun()');
  run('startCareerTurn();countDamage(120);score=300;bankRun()');
  const stats=run('mapData=null;careerStats()');
  assert.equal(stats.damage,300);
  assert.equal(stats.bestMove,120);
  assert.equal(stats.bestTurn,180);
  assert.equal(stats.bestRun,180);
  assert.equal(stats.runs,2);
  assert.equal(stats.score,800);
  assert.equal(stats.bestScore,500);
});

test('stats show the current run before it is over, and count it once',()=>{
  const {run}=fixture();
  run('countDamage(70);score=10');
  assert.equal(run('careerStats().damage'),70);
  run('bankRun();score=0');
  assert.equal(run('careerStats().damage'),70);
});

test('only real healing counts, and spending gold is not a loss',()=>{
  const {run}=fixture();
  run('let before=player.hp;player.hp=62;countHeal(before);countHeal(62)');
  assert.equal(run('runStats.healed'),12);
  run('player.gold=30;countGold();player.gold=5;countGold();player.gold=15;countGold()');
  assert.equal(run('runStats.gold'),40);
  assert.equal(run('runStats.bestGold'),30);
});

test('an achievement is earned once and saved with the profile',()=>{
  const {run,context}=fixture();
  run('best("bestCombo",6);checkAchievements();checkAchievements()');
  assert.equal(context.toasts.join(),'Chain Starter');
  assert.equal(run('profile.career.done.join()'),'combo5');
});

test('hero and world achievements read the profile, and old saves need no career',()=>{
  const {run}=fixture();
  run('profile.heroes={warlord:{...freshHero(),bestWorld:2}};delete profile.career;checkAchievements()');
  assert.equal(run('profile.career.done.join()'),'world1,world2');
  assert.match(run('achievementsHtml(profile)'),/2 of \d+ earned/);
  assert.match(run('statsHtml(profile)'),/Best score/);
});

test('every achievement has its own id and a reachable goal',()=>{
  const {run}=fixture();
  const ids=run('allAchievements().map(item=>item.id).join()').split(',');
  assert.equal(new Set(ids).size,ids.length);
  assert.ok(run('allAchievements().every(item=>item.goal>0&&item.desc)'));
});

test('a long goal gets one message halfway, and an older save stays quiet',()=>{
  const {run,context}=fixture();
  run('profile.career={stats:{},done:[]};checkAchievements();count("bombs",26);checkAchievements();checkAchievements()');
  assert.equal(context.toasts.join(),'Short Fuse');
  run('profile.career.half=undefined;profile.career.stats.cards=60;checkAchievements();checkAchievements()');
  assert.equal(context.toasts.length,1);
});
