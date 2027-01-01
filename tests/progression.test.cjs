const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function game(raw=null){
  const noop=()=>{};
  const context=vm.createContext({...require('./no-homes.cjs'),
    localStorage:{getItem:()=>raw,setItem:(key,value)=>{raw=value}},
    document:{getElementById:()=>({style:{}})},
    addLog:noop,cardOpenedBy:()=>null,rollLoot:()=>({}),count:noop,best:noop,countHeal:noop,countDamage:noop,startAction:noop,newColorDraw:noop,startCareerTurn:noop,countGold:noop,bankRun:noop,checkAchievements:noop,runAchievements:[],runStats:{},lastGold:0,number:String,logLines:[],art:()=>'',itemArt:()=>'',kitTile:()=>'',floatTxt:noop,renderHand:noop,saveRun:noop,announceHero:noop,openScreen:noop,buildBPList:noop,
    updateUI:noop,playSound:noop,stuckTimer:null,clearTimeout:noop,setTimeout:fn=>fn()
  });
  const run=code=>vm.runInContext(code,context);
  for(const name of ['seed','daily','data','upgrades','state','progression','rewards']){
    run(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'));
  }
  run(`classKey='warlord';classData=CLASSES.warlord;player={level:1,xp:103,xpNext:20,maxHp:100,hp:100,maxMp:10,gold:0};
       showRewardScreen=()=>overlayMode='reward';showNextSkillTier=()=>{};var showMapScreen=()=>{};`);
  return {run,stored:()=>raw};
}

test('the first talent opens at level three, after 50 total XP',()=>{
  const {run}=game();
  assert.equal(run('player.xp=49;checkLevelUp(); pendingSkillTiers.length'),0);
  assert.equal(run('player.xp++;checkLevelUp(); pendingSkillTiers[0]'),0);
  assert.equal(run('player.level'),3);
});
test('last skill returns to rewards',()=>{
  const {run}=game();
  assert.equal(run("currentNodeId=1;mapData={nodes:[{id:1,foe:{}}]};pickSkill(SKILL_TREES.warlord[0][0],0); overlayMode"),'reward');
});
test('beating a boss ends the run, saves the clear and pays a first-time prize',()=>{
  const {run}=game();
  const win=`currentNodeId=1;mapData={nodes:[{id:1,type:'boss'}]};
       enemy={name:'Dragon',xp:10,gold:15,maxHp:200};enemyDefeated()`;
  run(`let world=1;var WORLDS={1:{name:'Ember Hollow'},2:{name:'Ashfall Steps'}},ended=[],bossForWorld=()=>({}),dropBossCard=()=>null;finishRun=(...result)=>ended.push(result);${win}`);
  assert.equal(run('gcMeta.bestWorld'),1);
  assert.ok(run('completedNodes.has(1)'));
  assert.equal(run('ended.length'),1);
  assert.equal(run('ended[0][0]'),true);
  assert.match(run('ended[0][2]'),/Ashfall Steps is now open/);
  assert.equal(run("isHeroUnlocked('arcanist')"),true);
  assert.equal(run('gcMeta.shards'),run('BOSS_PRIZE.first'));
  run(win);
  assert.equal(run('gcMeta.shards'),run('BOSS_PRIZE.first+BOSS_PRIZE.repeat'));
  assert.doesNotMatch(run('ended[1][2]'),/is now open/);
});
test('corrupt saves survive without blocking play or being overwritten',()=>{
  const {run,stored}=game('invalid');
  assert.equal(run('gcMeta.shards'),0);
  run('saveMeta()');
  assert.equal(stored(),'invalid');
});

test('Blood Siphon heals on victory without exceeding maximum HP',()=>{
  const {run}=game();
  run(`player.xp=0;player.hp=95;relics=[{id:'siphon'}];
       enemy={name:'Slime',xp:1,gold:5,maxHp:20};enemyDefeated()`);
  assert.equal(run('player.hp'),100);
});

test('Templar Capacitor increases maximum mana',()=>{
  const {run}=game();
  assert.equal(run("applySkill('t_mpbig');player.maxMp"),30);
});
test('Execute heals after a killing blow',()=>{
  const {run}=game();
  run(`player.xp=0;player.hp=50;skillsTaken.add('w_execute');
       enemy={name:'Slime',xp:1,gold:5,maxHp:20};enemyDefeated()`);
  assert.equal(run('player.hp'),50+run('TALENT.execute'));
});

test('shop powers do not remove talent choices for any class',()=>{
  const {run}=game();
  assert.ok(run(`bpUnlocked=new Set(['smash','extend','delete','inject','recolor']);
    Object.values(SKILL_TREES).every(tree=>tree.length===9 &&
      tree.every(tier=>tier.filter(canLearnSkill).length>=3) &&
      tree.flat().every(skill=>!skill.id.includes('_unlock_')) &&
      new Set(tree.flat().map(skill=>skill.id)).size===tree.flat().length)`));
});

test('late players can reach all nine talent tiers in order without repeats',()=>{
  const {run}=game();
  assert.equal(run('player.xp=1890;checkLevelUp();player.level'),19);
  assert.equal(run('pendingSkillTiers.join()'),'0,1,2,3,4,5,6,7,8');
  assert.equal(run('nextTalentLevel()'),null);
  assert.equal(run('player.xp=1000;checkLevelUp();pendingSkillTiers.length'),9);
});

test('a tier grants exactly one talent and the menu lists only that choice',()=>{
  const {run}=game();
  run(`classKey='templar';
       pickSkill(SKILL_TREES.templar[0][2],0);
       pickSkill(SKILL_TREES.templar[0][0],0);`);
  assert.equal(run('learnedTalents().map(t=>t.name).join()'),'Capacitor');
  assert.equal(run('player.maxMp'),30);
});
