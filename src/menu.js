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
  return step;
}
function cancelStep(step){
  clearTimeout(step.timer);
  pendingSteps.delete(step);
}

// ── SETTINGS ─────────────────────────────────────────
const preferences={volume:40,music:45,effects:100,menus:60,graphics:'high',panels:'blue',motion:motion.checked,shake:true,lights:true,hints:true,taunts:true,allAreas:false,heroDetails:false,size:100,fightLayout:'big',boardSize:100};
const SLIDERS={volume:'master',music:'music',effects:'effects',menus:'menus'};
const PICKS={graphics:['high','medium','low'],panels:['blue','purple','dark','hero']};
const SWITCHES=['motion','lights','shake','hints','taunts'];
// Only the sizes that change something in this window. 100 always fits it.
function listSizes(){
  const at=size=>scaleFor(innerWidth,innerHeight,size);
  const list=SIZES.filter((size,index)=>size===100||(size<100?at(size)<at(SIZES[index+1]):at(size)>at(SIZES[index-1])));
  const select=menuElement('set-size');
  select.innerHTML=list.map(size=>`<option value="${size}">${size===100?'Fits the screen':size+'%'}</option>`).join('');
  select.value=list.includes(preferences.size)?preferences.size:preferences.size>100?list.at(-1):list[0];
  select.closest('label').hidden=list.length<2;
}
function applyPreferences(){
  changeVolume(preferences.volume);
  for(const [id,group] of Object.entries(SLIDERS)){
    if(group!=='master')setVolume(group,preferences[id]/100);
    menuElement(`set-${id}`).value=preferences[id];
    menuElement(`set-${id}`).style.setProperty('--value',preferences[id]+'%');
    menuElement(`set-${id}-value`).value=preferences[id]+'%';
  }
  for(const id of SWITCHES)(id==='motion'?motion:menuElement(`set-${id}`)).checked=preferences[id];
  menuElement('set-graphics').value=preferences.graphics;
  sizeScreen(preferences.size);
  listSizes();
  menuElement('set-panels').value=preferences.panels;
  document.documentElement.dataset.panels=preferences.panels;
  if(typeof placePanels==='function'){placePanels();listLayouts();}   // from the next script
  const page=document.documentElement.classList;
  page.toggle('no-particles',preferences.graphics==='low');
  page.toggle('low-graphics',preferences.graphics==='low');
  applyMotion();
  heroDetails=preferences.heroDetails;
}
function savePreferences(){
  applyPreferences();
  try{localStorage.setItem('gc_settings',JSON.stringify(preferences));}
  catch{/* Settings still apply for this session. */}
}
try{
  const saved=JSON.parse(localStorage.getItem('gc_settings')||'{}');
  if(saved.particles===false)saved.graphics='low';   // the old particles switch
  for(const [id,value] of Object.entries(preferences)){
    if(typeof saved[id]===typeof value&&(!PICKS[id]||PICKS[id].includes(saved[id])))preferences[id]=saved[id];
  }
}catch{/* Use the defaults. */}
applyPreferences();
for(const id of Object.keys(SLIDERS))menuElement(`set-${id}`).oninput=event=>{
  preferences[id]=Number(event.target.value);
  savePreferences();
};
for(const id of SWITCHES)(id==='motion'?motion:menuElement(`set-${id}`)).onchange=event=>{
  preferences[id]=event.target.checked;
  savePreferences();
};
for(const id of Object.keys(PICKS))menuElement(`set-${id}`).onchange=event=>{
  preferences[id]=event.target.value;
  savePreferences();
};
menuElement('set-size').onchange=event=>{
  preferences.size=Number(event.target.value);
  savePreferences();
};
addEventListener('resize',listSizes);
// The small volume control in a fight changes the same master volume.
function keepSliderVolume(){
  preferences.volume=Number(volumeSlider.value);
  savePreferences();
}
volumeSlider.addEventListener('input',keepSliderVolume);
muteButton.addEventListener('click',keepSliderVolume);

// ── YES OR NO ────────────────────────────────────────
// A question inside the page, because a controller can't press the buttons of
// the browser's own confirm box. Use it as: if(await ask('Sure?','Erase')).
function ask(text,yes='Yes'){
  const box=menuElement('ask-menu');
  menuElement('ask-text').textContent=text;
  menuElement('ask-yes').textContent=yes;
  box.returnValue='';
  box.showModal();
  return new Promise(resolve=>{box.onclose=()=>resolve(box.returnValue==='yes');});
}

// ── PAUSE MENU ───────────────────────────────────────
function showMenuTab(name){
  for(const button of gameMenu.querySelectorAll('[data-tab]'))button.setAttribute('aria-selected',String(button.dataset.tab===name));
  for(const panel of gameMenu.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==name;
}
for(const button of gameMenu.querySelectorAll('[data-tab]'))button.onclick=()=>showMenuTab(button.dataset.tab);

const buildCard=(item,tone,note='')=>`<div class="build-card" data-tone="${tone}"><span>${itemArt(item)}</span>
  <div><strong>${item.name}</strong><p>${item.desc}</p>${note}</div></div>`;
function renderBuild(){
  renderHeroPanel(menuElement('menu-hero'));
  const next=nextTalentLevel();
  const group=(title,cards,empty)=>`<h3>${title}</h3><div class="build-grid">${cards.join('')||`<p class="build-empty">${empty}</p>`}</div>`;
  menuElement('menu-build').innerHTML=
    group('Talents',[...learnedTalents(),...homeTalents()].map(talent=>buildCard(talent,'talent')),'You have not learned a talent yet.')+
    (next?`<p class="build-next">Next talent at level ${next}</p>`:'')+
    group('Relics',relics.map(relic=>buildCard(relic,'relic')),'You have not found a relic yet.')+
    group('Board powers',[...bpUnlocked].map(id=>buildCard(BP_DATA[id],'power')),'');
}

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
  menuElement('leave-run').hidden=menuElement('save-quit').hidden=atTitle;
  menuElement('dev-setting').hidden=menuElement('open-binder').hidden=!atTitle;
  menuElement('dev-mode').checked=devMode;
  menuElement('dev-tab').hidden=atTitle||!devMode;
  // The run is saved on the map, so a fight left early starts over.
  const onMap=menuElement('screen-map').classList.contains('active')&&!peeking;
  menuElement('save-quit').textContent=onMap?'Save and quit':'Save and quit (this stop starts over)';
  menuElement('menu-tabs').hidden=menuElement('menu-hero').hidden=atTitle;
  showMenuTab(atTitle?'settings':'build');
  menuElement('menu-stats').textContent=atTitle?'':`${WORLDS[world].name} · Row ${floor} · ${killCount} win${killCount===1?'':'s'} · Score ${score.toLocaleString()}`;
  menuElement('menu-code').hidden=atTitle;
  if(!atTitle){
    showRunCode(menuElement('menu-code'));
    renderBuild();
    menuElement('menu-career').innerHTML=statsHtml(profile);
    menuElement('menu-medals').innerHTML=achievementsHtml(profile);
    menuElement('leave-warning').textContent=
      'End this run for good? Your hero keeps its shards. Levels, gold, cards and relics from this run will be lost.';
  }
  listLayouts();
  hideTip();
  showLeavePrompt(false);
  gameMenu.showModal();
  gameMenu.scrollTop=0;
}
function closeGameMenu(){
  gameMenu.close();
  document.documentElement.classList.remove('paused');
  for(const step of pendingSteps)armStep(step);
  if(!titleScreen.classList.contains('active'))watchForStuck();
}
menuElement('resume').onclick=closeGameMenu;
menuElement('leave-run').onclick=()=>showLeavePrompt(true);
menuElement('keep-playing').onclick=()=>showLeavePrompt(false);
function leaveRun(){
  foeShow('hush');
  // Drop interrupted cascades and victory callbacks before the next run.
  pendingSteps.clear();
  setPeeking(false);
  for(const id of ['screen-game','screen-map'])menuElement(id).classList.remove('active');
  menuElement('overlay').style.display='none';
  menuElement('unlock-btn').style.display='none';
  returnToTitle();
  closeGameMenu();
  syncDialogs();
}
menuElement('save-quit').onclick=leaveRun;
menuElement('end-run').onclick=()=>{
  recordDaily({daily,score,row:floor});
  if(!daily)bringHome(bag,player.gold);
  bankRun();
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
  if(baState.mode==='aim'){cancelAim();return;}
  const meta=menuElement('meta-overlay');
  if(meta.style.display==='flex')meta.style.display='none';
  else if(canTitleBack())titleBack();
  else openGameMenu();
});
// A saved run waits on the first page. After a finished run the next hero is one press away.
function returnToTitle(place=profile.run?'start':'heroes'){
  closeDice();
  updateClassCards();
  titleScreen.classList.add('active');
  showTitlePage(place);
}
