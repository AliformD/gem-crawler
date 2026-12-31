'use strict';
// ═══════════════════════════════════════════════════════
//  THE PAGES OF THE TITLE SCREEN
// ═══════════════════════════════════════════════════════
// start:  Continue, Play, Save, Career and Settings
// play:   a new run, the tutorial, the daily run, the village and more
// heroes: all heroes, and the last stop before a run
// They share one screen, so the music, the background and "is this the title
// screen" stay the same on all of them.
const TITLE_FIRST={start:'#continue-run:not([hidden]),#open-play',play:'#new-run',heroes:'.cc.chosen,.cc'};

function showTitlePage(name){
  titleScreen.dataset.page=name;
  scrollTo(0,0);
  const page=titleScreen.querySelector(`.title-page[data-page=${name}]`);
  page.querySelector(TITLE_FIRST[name]).focus({preventScroll:true});
}
const canTitleBack=()=>!inTutorial&&titleScreen.classList.contains('active')&&titleScreen.dataset.page!=='start';
function titleBack(){
  showTitlePage(titleScreen.dataset.page==='heroes'?'play':'start');
}

// ── THE FIRST TIME ───────────────────────────────────
// Nothing was played, earned or skipped in this save yet.
const isNewPlayer=()=>!profile.lessons&&!profile.run&&!profile.career&&!profile.legacy&&profile.unlocked.length===1;
function pressPlay(){
  showTitlePage('play');
  if(isNewPlayer())menuElement('welcome-menu').showModal();
}
// Once answered it does not ask again. The tutorial stays on the Play page.
function answerWelcome(learn){
  profile.lessons=[];
  saveMeta();
  menuElement('welcome-menu').close();
  if(learn)startTutorial();
}
menuElement('welcome-learn').onclick=()=>answerWelcome(true);
menuElement('welcome-skip').onclick=()=>answerWelcome(false);

for(const button of titleScreen.querySelectorAll('[data-art]'))button.insertAdjacentHTML('afterbegin',`<i aria-hidden="true">${painted(button.dataset.art)}</i>`);
showBeside(guideHero);   // the settings were read after the heroes were drawn
