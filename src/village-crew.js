'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: THE WORKERS ON SCREEN
// ═══════════════════════════════════════════════════════
// The tray beside the board stays small enough for fifty workers. The Workers page
// has room for everything about one of them.
const MOODS={free:'Free',low:'Low energy',tired:'Tired',hurt:'Hurt',rest:'Resting',work:'Working'};
const crewClosed={};             // groups the player folded away
let peopleSort='level',peopleSkill='',campSheet=false;   // campSheet: details are open on a phone
const skillChip=(skill,rank)=>`<span class="skill" data-rank="${rank}" data-tip="${SKILLS[skill].name}|${RANK_NAMES[rank]}">${art('sk_'+skill)}${pips(rank)}</span>`;
const energyHtml=(worker,most=maxEnergy(worker))=>`<span class="energy" aria-label="Energy ${worker.energy} of ${most}">${Array.from({length:most},(_,i)=>`<i class="${i<worker.energy?'on':''}"></i>`).join('')}</span>`;
const topLevel=worker=>worker.level>=WORKER_TOP;
const xpHtml=worker=>topLevel(worker)?'<span class="worker-xp"><i style="width:100%"></i><b>Top level</b></span>'
  :`<span class="worker-xp"><i style="width:${Math.min(100,worker.done/xpNeeded(worker)*100)}%"></i><b>${worker.done} / ${xpNeeded(worker)} XP</b></span>`;
function workerState(worker){
  if(worker.hurt)return 'Hurt';
  const post=postOf(worker.id);
  if(!post)return MOODS[workerMood(worker)];
  const {name,stay}=postRules(post);
  return stay?name:post.left?`${name} · ${rowsText(post.left)}`:crewReady(post)?`${name} · leaving`:`${name} · needs help`;
}
const faceBox=worker=>`<span class="worker-face">${faceArt(worker)}<b>${worker.level}</b></span>`;
const waitsToLeave=worker=>{const post=postOf(worker.id);return post&&(!post.left||postRules(post).stay);};

// ── THE TRAY ─────────────────────────────────────────
function workerCard(worker){
  const chosen=worker.id===campWorker,mood=workerMood(worker),busy=mood==='work'||mood==='rest';
  return `<div class="worker${chosen?' chosen':''}" data-mood="${mood}" data-worker="${worker.id}">
    <button type="button" class="worker-main" data-choose="${worker.id}" aria-pressed="${chosen}" aria-label="${worker.name}, ${workerState(worker)}">
      ${faceBox(worker)}<span class="worker-text"><strong>${worker.name}</strong>${energyHtml(worker)}${busy?`<small>${workerState(worker)}</small>`:''}</span>
      <span class="skills">${skillList(worker).map(([skill,rank])=>`<i data-rank="${rank}">${art('sk_'+skill)}</i>`).join('')}</span></button></div>`;
}
function byMood(){
  const groups=Object.fromEntries(Object.keys(MOODS).map(mood=>[mood,[]]));
  for(const worker of camp().workers)groups[workerMood(worker)].push(worker);
  for(const group of Object.values(groups))group.sort((a,b)=>b.level-a.level||b.energy-a.energy||a.id-b.id);
  return groups;
}
function trayHtml(){
  const {workers}=camp(),groups=byMood(),beds=inns().some(key=>freeBeds(key)>0);
  const worker=chosenWorker();
  const picked=worker?`<div class="crew-picked" data-mood="${workerMood(worker)}">${faceBox(worker)}<div><strong>${worker.name}</strong><span class="skills">${skillList(worker).map(([skill,rank])=>skillChip(skill,rank)).join('')}</span>${xpHtml(worker)}</div>
    <span class="crew-buttons">${waitsToLeave(worker)?`<button type="button" data-back="${worker.id}">Call back</button>`:''}<button type="button" data-view="people">Details</button></span></div>`:'';
  return `<h3>Workers <small>${workers.length} / ${workerRoom()}</small></h3>${picked}<div class="crew-list">${Object.entries(groups).filter(([,group])=>group.length).map(([mood,group])=>
    `<section class="crew-group" data-mood="${mood}"><h4><button type="button" data-group="${mood}" aria-expanded="${!crewClosed[mood]}">${MOODS[mood]} <b>${group.length}</b></button>${(mood==='tired'||mood==='low')&&beds?'<button type="button" class="to-inn" data-rest="all">To the inn</button>':''}</h4>${crewClosed[mood]?'':`<div>${group.map(workerCard).join('')}</div>`}</section>`).join('')}</div>`;
}
function drawCrew(){
  const crew=campPart('crew'),people=campView==='people',list=crew.querySelector('.crew-list');
  const [top,left]=list?[list.scrollTop,list.scrollLeft]:[0,0];
  crew.classList.toggle('sheet',people&&campSheet);
  if(people&&!chosenWorker())campWorker=sortedPeople()[0]?.id??null;
  fill(crew,people?detailHtml(chosenWorker()):trayHtml());
  const now=crew.querySelector('.crew-list');
  if(now){now.scrollTop=top;now.scrollLeft=left;}
}

// ── THE WORKERS PAGE ─────────────────────────────────
const PEOPLE_SORTS={level:['Level',worker=>-worker.level*1000-worker.done],energy:['Energy',worker=>worker.energy],mood:['What they do',worker=>Object.keys(MOODS).indexOf(workerMood(worker))]};
function sortedPeople(){
  const rank=PEOPLE_SORTS[peopleSort][1],skill=worker=>peopleSkill?-(worker.skills[peopleSkill]||0):0;
  return camp().workers.filter(worker=>!peopleSkill||worker.skills[peopleSkill]).sort((a,b)=>skill(a)-skill(b)||rank(a)-rank(b)||a.name.localeCompare(b.name)||a.id-b.id);
}
function peopleHtml(){
  const groups=byMood(),known=new Set(camp().workers.flatMap(worker=>Object.keys(worker.skills)));
  if(peopleSkill&&!known.has(peopleSkill))peopleSkill='';
  const people=sortedPeople();
  if(!people.some(({id})=>id===campWorker))campWorker=people[0]?.id??null;
  return `<div class="people-bar"><strong>${camp().workers.length} / ${workerRoom()}</strong>${Object.entries(groups).filter(([,group])=>group.length).map(([mood,group])=>`<span class="mood" data-mood="${mood}">${MOODS[mood]} <b>${group.length}</b></span>`).join('')}
    <label>Skill <select data-skill><option value="">Any</option>${Object.keys(SKILLS).filter(skill=>known.has(skill)).map(skill=>`<option value="${skill}"${skill===peopleSkill?' selected':''}>${SKILLS[skill].name}</option>`).join('')}</select></label>
    <label>Sort <select data-sort>${Object.entries(PEOPLE_SORTS).map(([id,[name]])=>`<option value="${id}"${id===peopleSort?' selected':''}>${name}</option>`).join('')}</select></label></div>
    <div class="people">${people.map(worker=>`<button type="button" class="person${worker.id===campWorker?' chosen':''}" data-choose="${worker.id}" data-mood="${workerMood(worker)}" aria-pressed="${worker.id===campWorker}">
      ${faceBox(worker)}<span class="worker-text"><strong>${worker.name}</strong><span class="skills">${skillList(worker).map(([skill,rank])=>`<i data-rank="${rank}">${art('sk_'+skill)}${pips(rank)}</i>`).join('')}</span>${energyHtml(worker)}<small>${workerState(worker)}</small></span>${xpHtml(worker)}</button>`).join('')}</div>`;
}
const gainText=level=>{
  const {share,energy,skills}=levelGains(level);
  return [`+${Math.round(share*100)}% work`,energy&&`+${energy} energy`,skills&&'+1 skill'].filter(Boolean).join(', ');
};
function detailHtml(worker){
  if(!worker)return '';
  const post=postOf(worker.id),mood=workerMood(worker),known=skillList(worker),room=skillRoom(worker);
  const skills=known.map(([skill,rank])=>`<li>${art('sk_'+skill)}<span><strong>${SKILLS[skill].name}</strong><small>${RANK_NAMES[rank]} · +${Math.round(SKILL_SHARE[rank]*100)}% goods</small></span>${pips(rank)}</li>`).join('');
  const empty=Array.from({length:Math.max(0,room-known.length)},()=>'<li class="empty"><i class="seat"></i><span>Room for a skill</span></li>').join('');
  const beds=!post&&!worker.hurt&&worker.energy<maxEnergy(worker)&&inns().some(key=>freeBeds(key)>0);
  return `<button type="button" class="close" data-sheet aria-label="Close">×</button><div class="detail" data-mood="${mood}">
    <div class="detail-head">${faceBox(worker)}<div><h3>${worker.name}</h3><span class="mood" data-mood="${mood}">${MOODS[mood]}</span></div></div>
    <dl><dt>Level ${worker.level}</dt><dd>${xpHtml(worker)}</dd><dt>Work</dt><dd><b>+${Math.round((worker.level-1)*LEVEL_SHARE*100)}%</b>${topLevel(worker)?'':`<small>Level ${worker.level+1}: ${gainText(worker.level+1)}</small>`}</dd><dt>Energy</dt><dd>${energyHtml(worker)}<b>${worker.energy} / ${maxEnergy(worker)}</b></dd></dl>
    ${post?`<p class="now"><b>${workerState(worker)}</b>${jobXp(post)&&!postRules(post).stay?` · +${jobXp(post)} XP`:''}</p>`:''}
    <h4>Skills <small>${known.length} / ${room}</small></h4><ul class="skill-list">${skills}${empty}</ul>
    ${worker.quirk?`<h4>${QUIRKS[worker.quirk].name}</h4><p>${QUIRKS[worker.quirk].desc}</p>`:''}
    <div class="crew-buttons">${post?`<button type="button" data-goto="${worker.id}">Show on the map</button>`:''}${waitsToLeave(worker)?`<button type="button" data-back="${worker.id}">Call back</button>`:''}${beds?`<button type="button" data-rest="${worker.id}">To the inn</button>`:''}${!post&&camp().workers.length>1?`<button type="button" class="quiet" data-dismiss="${worker.id}">Dismiss</button>`:''}</div></div>`;
}
