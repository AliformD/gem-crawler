'use strict';

const menuElement=id=>document.getElementById(id);
const gameMenu=menuElement('game-menu');
const titleScreen=menuElement('screen-title');
const pendingSteps=new Set();

// Pause only gameplay delays. The dialog and its controls stay interactive.
function armStep(step){
  step.started=performance.now();
  step.timer=setTimeout(()=>{
    pendingSteps.delete(step);
    step.callback();
  },step.remaining);
}
function gameDelay(callback,remaining){
  const step={callback,remaining};
  pendingSteps.add(step);
  if(!gameMenu.open)armStep(step);
}

const menuVolume=menuElement('menu-volume');
const particles=menuElement('particles');
function syncPreferences(){
  menuVolume.value=volumeSlider.value;
  menuElement('volume-label').value=volumeSlider.value+'%';
  document.documentElement.classList.toggle('no-particles',!particles.checked);
  particles.disabled=motion.checked;
}
function savePreferences(){
  syncPreferences();
  const preferences={volume:Number(volumeSlider.value),particles:particles.checked,
    motion:motion.checked,board:sizePicker.value};
  try{localStorage.setItem('gc_settings',JSON.stringify(preferences));}
  catch{/* Settings still apply for this session. */}
}
try{
  const prefs=JSON.parse(localStorage.getItem('gc_settings')||'{}');
  if(Number.isFinite(prefs.volume))changeVolume(prefs.volume);
  if(typeof prefs.motion==='boolean')motion.checked=prefs.motion;
  if(typeof prefs.particles==='boolean')particles.checked=prefs.particles;
  // Older saves kept a size the player may never have picked, so start at 12.
  if(['11','12','13'].includes(prefs.board))sizePicker.value=prefs.board;
}catch{/* Use the browser defaults. */}
applyMotion();
resizeBoard();
syncPreferences();
menuVolume.oninput=()=>{
  changeVolume(Number(menuVolume.value));
  savePreferences();
};
volumeSlider.addEventListener('input',savePreferences);
muteButton.addEventListener('click',savePreferences);
for(const input of [motion,particles,sizePicker])input.addEventListener('change',savePreferences);

function showLeavePrompt(confirming){
  menuElement('confirm-leave').hidden=!confirming;
  menuElement('menu-options').hidden=confirming;
  if(gameMenu.open)menuElement(confirming?'keep-playing':'resume').focus();
}
function openGameMenu(){
  if(gameMenu.open||menuElement('meta-overlay').style.display==='flex')return;
  const atTitle=titleScreen.classList.contains('active');
  for(const step of pendingSteps){
    clearTimeout(step.timer);
    step.remaining=Math.max(0,step.remaining-(performance.now()-step.started));
  }
  clearTimeout(stuckTimer);
  document.documentElement.classList.add('paused');
  menuElement('menu-heading').textContent=atTitle?'Settings':'Run paused';
  menuElement('resume').textContent=atTitle?'Done':'Resume';
  menuElement('board-setting').hidden=!atTitle;
  menuElement('leave-run').hidden=menuElement('save-quit').hidden=atTitle;
  menuElement('dev-setting').hidden=!atTitle;
  menuElement('dev-mode').checked=devMode;
  menuElement('dev-details').hidden=atTitle||!devMode;
  // The run is saved on the map, so a fight left early starts over.
  const onMap=menuElement('screen-map').classList.contains('active');
  menuElement('save-quit').textContent=onMap?'Save and quit':'Save and quit (this stop starts over)';
  menuElement('build-details').hidden=atTitle;
  menuElement('build-details').open=false;
  menuElement('menu-stats').textContent=atTitle?'':[
    classData.name,'World '+world,'Row '+floor,'Level '+player.level,
    player.gold+' gold',gcMeta.shards+' shards'
  ].join(' · ');
  if(!atTitle){
    const list=menuElement('menu-build');
    list.replaceChildren();
    for(const item of [...learnedTalents(),...relics]){
      const line=document.createElement('li');
      line.textContent=item.name+' — '+item.desc;
      list.append(line);
    }
    const next=nextTalentLevel();
    if(next){
      const line=document.createElement('li');
      line.textContent='Next talent at level '+next;
      list.append(line);
    }
    menuElement('leave-warning').textContent=
      'End this run for good? Your hero keeps its shards. Levels, gold, cards and relics from this run will be lost.';
  }
  syncPreferences();
  showLeavePrompt(false);
  gameMenu.showModal();
}
function closeGameMenu(){
  gameMenu.close();
  document.documentElement.classList.remove('paused');
  for(const step of pendingSteps)armStep(step);
  if(!titleScreen.classList.contains('active'))watchForStuck();
}
menuElement('resume').onclick=closeGameMenu;
menuElement('leave-run').onclick=()=>showLeavePrompt(true);
menuElement('keep-playing').onclick=closeGameMenu;
function leaveRun(){
  // Drop interrupted cascades and victory callbacks before the next run.
  pendingSteps.clear();
  for(const id of ['screen-game','screen-map'])menuElement(id).classList.remove('active');
  menuElement('overlay').style.display='none';
  menuElement('unlock-btn').style.display='none';
  returnToTitle();
  closeGameMenu();
  syncDialogs();
  titleScreen.querySelector('.pause-button').focus();
}
menuElement('save-quit').onclick=leaveRun;
menuElement('end-run').onclick=()=>{
  forgetRun();
  leaveRun();
};
gameMenu.addEventListener('cancel',event=>{
  event.preventDefault();
  closeGameMenu();
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.repeat||document.querySelector('dialog[open]'))return;
  event.preventDefault();
  const meta=menuElement('meta-overlay');
  if(meta.style.display==='flex')meta.style.display='none';
  else openGameMenu();
});
function returnToTitle(){
  updateClassCards();
  titleScreen.classList.add('active');
}
