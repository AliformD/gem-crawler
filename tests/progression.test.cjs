const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function game(raw=null){
  const noop=()=>{};
  const context=vm.createContext({
    localStorage:{getItem:()=>raw,setItem:(key,value)=>{raw=value}},
    document:{getElementById:()=>({style:{}})},
    addLog:noop,floatTxt:noop,buildSpellList:noop,buildBPList:noop,
    updateUI:noop,playSound:noop,stuckTimer:null,clearTimeout:noop,setTimeout:fn=>fn()
  });
  const run=code=>vm.runInContext(code,context);
  for(const name of ['data','state','progression','rewards']){
    run(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'));
  }
  run(`player={level:1,xp:103,xpNext:20,maxHp:100,hp:100,maxMp:10,gold:0};
       showRewardScreen=()=>overlayMode='reward';`);
  return {run,stored:()=>raw};
}

test('the first skill at level four opens tier one',()=>{
  const {run}=game();
  assert.equal(run('checkLevelUp(); pendingSkillTiers[0]'),0);
});
test('last skill returns to rewards',()=>{
  const {run}=game();
  assert.equal(run("pickSkill(SKILL_TREES.warlord[0][0],0); overlayMode"),'reward');
});
test('dragon completes the last node and ends the run even with a skill pending',()=>{
  const {run}=game();
  run(`currentNodeId=1;mapData={nodes:[{id:1,type:'boss'}]};
       enemy={name:'Dragon',xp:10,gold:15,maxHp:200};enemyDefeated()`);
  assert.equal(run('overlayMode'),'victory');
  assert.ok(run('completedNodes.has(1)'));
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
  assert.equal(run('player.hp'),65);
});

test('a tier already unlocked by purchases cannot block rewards',()=>{
  const {run}=game();
  assert.equal(run(`bpUnlocked=new Set(['smash','extend']);
    pendingSkillTiers=[2];showNextSkillTier();overlayMode`),'reward');
});
