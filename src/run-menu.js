'use strict';
// ═══════════════════════════════════════════════════════
//  RUN CODES AND THE DAILY RUN ON SCREEN
// ═══════════════════════════════════════════════════════
const codeMenu=menuElement('code-menu');
const codeInput=menuElement('code-input');
const dailyMenu=menuElement('daily-menu');

const mayEndSavedRun=async()=>!profile.run||ask(`Start a new run? Your saved run will end:\n${describeRun(profile.run)}`,'Start a new run');

async function copyText(text){
  try{await navigator.clipboard.writeText(text);return true;}
  catch{
    // Some browsers only allow the older way, which copies selected text.
    const field=document.createElement('textarea');
    field.value=text;
    (document.querySelector('dialog[open]')||document.body).append(field);
    field.select();
    const copied=document.execCommand('copy');
    field.remove();
    return copied;
  }
}

// The code of the current run with a copy button. A daily run has no code.
function showRunCode(place){
  if(daily){place.innerHTML=`<strong>Daily run · ${dayName(daily)}</strong>`;return;}
  const code=runCode(classKey,world,runSeed);
  place.innerHTML=`<span>Run code</span><strong>${code}</strong><button type="button" class="pause-button">Copy</button>`;
  const button=place.querySelector('button');
  button.onclick=async()=>{button.textContent=await copyText(code)?'Copied':'Copy failed';};
}

// What a code would pay if it was started now.
const nextPay=(hero,number,seed)=>shardPay(number)*codePay(runCode(hero,number,seed));

// ── AFTER A RUN ──────────────────────────────────────
function addRunAgain(){
  const row=document.createElement('div');
  row.className='run-again';
  const code=document.createElement('div');
  code.className='run-code';
  showRunCode(code);
  if(daily&&profile.daily?.day===daily)code.innerHTML+=`<span>Best score ${number(profile.daily.score)}</span>`;
  const again=document.createElement('button');
  again.type='button';
  again.className='pause-button';
  again.textContent=daily?'Try again':`Play this run again (${payText(nextPay(classKey,world,runSeed))})`;
  again.onclick=()=>{
    if(!['death','victory'].includes(overlayMode))return;
    if(!daily){packRun(classKey,world,runSeed,()=>{document.getElementById('overlay').style.display='none';});return;}
    document.getElementById('overlay').style.display='none';
    // After midnight there is a new daily run, so show that one first.
    if(daily!==today()){overlayMode='';leaveEndScreen();showDaily();}
    else startDaily();
  };
  row.append(code,again);
  document.getElementById('ov-extra').append(row);
}
function leaveEndScreen(){
  document.getElementById('screen-game').classList.remove('active');
  returnToTitle();
}

// ── TYPING A CODE ────────────────────────────────────
// Says what a code would start, or why it can't. `ready` is the run itself.
function checkRunCode(text){
  if(!text.trim())return {text:''};
  const run=readRunCode(text);
  if(!run)return {text:'This code is not right yet. It looks like W1-7KQ3XC.'};
  const name=CLASSES[run.hero].name;
  if(!isHeroUnlocked(run.hero))return {text:`This run needs the ${name}. ${heroHint(run.hero)}${profile.unlocked.length>1?' to unlock it':''}.`};
  if(run.world>newestWorld(loadMeta(run.hero)))return {text:`This run is in World ${run.world}. Beat World ${run.world-1} with the ${name} first.`};
  return {text:`${name} · World ${run.world}, ${WORLDS[run.world].name} · ${payText(nextPay(run.hero,run.world,run.seed))}`,ready:run};
}
function showCodeCheck(){
  const {text,ready}=checkRunCode(codeInput.value);
  menuElement('code-info').textContent=text;
  menuElement('code-play').disabled=!ready;
}
function showCodeMenu(){
  codeInput.value='';
  showCodeCheck();
  codeMenu.showModal();
  codeInput.focus();
}
codeInput.oninput=showCodeCheck;
// A controller can't type, so it gets these keys. The mouse and keyboard never see them.
for(const letter of [...new Set([...Object.values(HERO_LETTERS),...'12345',...SEED_LETTERS])].sort().concat('⌫')){
  const key=document.createElement('button');
  key.type='button';
  key.textContent=letter;
  if(letter==='⌫')key.setAttribute('aria-label','Delete the last letter');
  key.onclick=()=>{
    const code=codeInput.value.replace(/-/g,'');
    const next=letter==='⌫'?code.slice(0,-1):(code+letter).slice(0,2+SEED_LENGTH);
    codeInput.value=next.length>2?next.slice(0,2)+'-'+next.slice(2):next;
    showCodeCheck();
  };
  menuElement('code-keys').append(key);
}
menuElement('code-form').onsubmit=async event=>{
  event.preventDefault();
  const {ready}=checkRunCode(codeInput.value);
  if(!ready||!await mayEndSavedRun())return;
  packRun(ready.hero,ready.world,ready.seed,()=>codeMenu.close());
};

// ── DAILY RUN ────────────────────────────────────────
function showDaily(){
  const plan=dailyPlan();
  const boss=bossForWorld(plan.world);
  const levels=dailyUpgrades(plan.world,plan.hero);
  const record=profile.daily?.day===plan.day?profile.daily:null;
  const upgrades=upgradesFor(plan.hero).map(item=>`<li>${itemArt(item)} ${item.name} <b>${levels[item.id]}</b></li>`).join('');
  menuElement('daily-body').innerHTML=`<p class="daily-day">${dayName(plan.day)}</p>
    <div class="daily-match" data-c="${CLASSES[plan.hero].color}">
      <div><span class="hero-face">${art(plan.hero)}</span><strong>${CLASSES[plan.hero].name}</strong></div>
      <div>${foeFace(boss)}<strong>${boss.name}</strong><small>${WORLDS[plan.world].name}</small></div>
    </div>
    <h3>Today's upgrades</h3><ul class="daily-upgrades">${upgrades}</ul>
    <p>Everyone gets the same hero, upgrades and gems. Your own upgrades and village are not used.</p>
    ${record?`<p class="daily-best">Best today: <b>${number(record.score)}</b> points, ${record.won?'boss beaten':`row ${record.row}`}</p>`:''}
    <p>${record?'You already earned today\'s shards.':'Only your first try today earns shards.'}</p>`;
  menuElement('daily-play').textContent=record?'Try again':'Play';
  if(!dailyMenu.open)dailyMenu.showModal();
}
menuElement('daily-play').onclick=async()=>{
  if(!await mayEndSavedRun())return;
  dailyMenu.close();
  startDaily();
};
