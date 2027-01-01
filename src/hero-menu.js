'use strict';
// ═══════════════════════════════════════════════════════
//  HERO GUIDE
// ═══════════════════════════════════════════════════════
// Who each hero is and how to play them, on the title screen. With a mouse and enough
// room it stands beside the heroes and follows the pointer. Otherwise a tap opens it.
const HERO_GUIDE={
  warlord:{motto:'Wait. Then strike once.',habit:'Frenzy',habitArt:'frenzy',
    does:()=>'Every 4th red match deals 3 times damage.',
    story:'The Warlord is patient first and unstoppable after. Plan your moves, hold your nerve, and wait for the right moment to land one massive hit. No one uses red attack gems better, and no one hits harder.',
    tips:'Count your red matches. Use small ones for the first three and keep your biggest red group for the 4th. Play Savage Swing just before it to heal for half of that hit. While you wait, match green to stay healthy and blue to pay for Heavy Strikes.'},
  sentinel:{motto:'Let them break on your shield.',habit:'Living Shield',habitArt:'shield',
    does:()=>`Green gems also deal damage. Healing past full health becomes shield. Stones you break deal ${STONE_HIT} damage and heal ${STONE_HEAL} for each row they are down.`,
    story:'The Sentinel wins by refusing to fall. Every heal builds a thicker shield, and enemies hurt themselves when they hit it. Even the stones that block other heroes become weapons here.',
    tips:`Keep healing when your health is full, because the rest turns into shield. Break stones while you have a shield, and they leave green gems. Build a combo, fill your shield all the way, then play Shield Bash: a full shield counts ${BASH_FULL} times.`},
  arcanist:{motto:'Save your mana. Then let it all go.',habit:'Triple Cast',habitArt:'triple',
    does:()=>`Each purple gem also gives ${PURPLE_MANA} mana and deals ${PURPLE_HIT} damage. Hold full mana for ${CAST_WAIT} turns, and for the next ${CAST_TURNS} turns your cards play 3 times for the price of one.`,
    story:'The Arcanist looks harmless until the mana is full. Gather power quietly, then cast every spell three times and end the fight in a storm of magic.',
    tips:'Purple gems give XP, mana and damage at once, so take them whenever you can. Match blue when you need a lot of mana. Keep Arcane Bolt in your hand until Triple Cast starts. Clear white gems for Frost Ward while you wait.'},
  merchant:{motto:'Everything has a price.',habit:'Deep Pockets',habitArt:'gold',
    does:()=>`Yellow gems deal damage. In a fight, gold buys combo, up to ${COMBO_LIMIT} each turn. Gold also pays for missing mana, ${GOLD_PER_MANA} for each.`,
    story:'The Merchant fights with a full purse. Pay the enemy to wait, buy the combo you need, and store up gems like goods until the time is right. Greed wins fights here, but only if you know when to spend.',
    tips:'Collect gold with yellow gems. Build a combo, buy a little more, then spend it all with Buyout for one big hit. Corner the Market clears stones when your board is blocked. Keep some gold back for a Bribe when a hard hit is coming.'},
  wildcard:{motto:'Chaos is a plan.',habit:'Long Reach',habitArt:'reach',
    does:()=>'You find more wild gems, and each one in a group of 4 or more adds 1 combo. From combo 3 on you can swap gems that are further away.',
    story:'The Wildcard never plays the same fight twice. Wild gems fit every color, combos grow out of nowhere, and one lucky shot can turn a lost fight around.',
    tips:'Look for groups of 4 or more, because a plain match of 3 ends your combo. Get to combo 3, then use your longer swaps to keep it going. Save Lucky Shot for a high combo, when it hits much harder.'},
  templar:{motto:'Faith hits hard.',habit:'Holy Light',habitArt:'mana',
    does:()=>'Blue gems give mana and also deal 6 damage each.',
    story:'The Templar turns prayer into power. Every blue gem hurts the enemy and fills the mana that pays for the next blow. Strong health and steady healing make this a good hero for long fights.',
    tips:'Match blue whenever you can. Play Smite right after a blue match to hurt the enemy and heal yourself. Play Devote while your mana is nearly full, and use Radiance before a boss hits hard.'}
};
const heroKeys=Object.keys(CLASSES);
let heroDetails=false;   // cards, powers and numbers too. Kept with the settings
const guideColors={R:'Red',G:'Green',P:'Purple',Y:'Yellow',W:'Wild',B:'Blue'};

// Only looks. loadMeta() would write a new hero into the save.
const heroSaved=key=>profile.heroes[key]||freshHero();
function heroNumbers(key){
  const {upg}=heroSaved(key),{color}=CLASSES[key];
  const health=hero=>startHealth(hero,heroSaved(hero).upg),mana=hero=>mostMana(hero,heroSaved(hero).upg),shield=hero=>mostShield(hero,heroSaved(hero).upg);
  const most=read=>Math.max(...heroKeys.map(read));
  return [
    ['health','Health',health(key),most(health)],
    ['mana','Mana',mana(key),most(mana)],
    ['shield','Maximum shield',shield(key),most(shield)],
    ['mana','Mana per blue gem',blueMana(key)+(upg.mana||0),most(hero=>blueMana(hero)+(heroSaved(hero).upg.mana||0))]
  ].map(([sign,name,value,top])=>`<li>${painted(sign)}<span>${name}</span><b>${value}</b><span class="guide-bar"><u style="width:${value/top*100}%"></u></span></li>`).join('')
    +`<li class="guide-gem"><span class="gem" data-t="${color}">${GEM_ICONS[color]}</span><span>Best gem</span><b>${guideColors[color]}</b></li>`;
}

function guideSkills(key,more){
  const row=(face,name,note,text)=>`<li><span class="kit-tile" aria-hidden="true">${face}</span><div><strong>${name}</strong>${note?`<em>${note}</em>`:''}<p>${text}</p></div></li>`;
  const guide=HERO_GUIDE[key],start=BP_DATA[CLASSES[key].startPower],later=BP_DATA[HERO_GEMS[key].power];
  const cards=Object.values(CARDS).filter(card=>card.hero===key).map(({id})=>{
    const card=newCard(id);
    return row(itemArt(CARDS[id]),CARDS[id].name,isHeroCardOpen(id,heroSaved(key))?`${basePrice(card)} mana`:`🔒 Beat World ${CARDS[id].opens}`,plainly(()=>cardWords(card)));
  });
  const group=(kind,title,rows)=>`<section class="guide-${kind}"><h3>${title}</h3><ul class="guide-skills">${rows.join('')}</ul></section>`;
  const passive=group('passive','Passive ability',[row(painted(guide.habitArt),guide.habit,'',guide.does())]);
  return !more?passive:passive+group('cards','Cards',cards)
    +group('powers','Board powers',[row(itemArt(start),start.name,'',`${start.desc}.`),
      row(itemArt(later),later.name,`From level ${POWER_LEVEL}`,`${later.desc}.`)]);
}
// The price on the title screen, where no run changes it.
const basePrice=({id,rank})=>[CARDS[id].cost].flat()[rank-1]??CARDS[id].cost;

function heroGuideHtml(key){
  const {name}=CLASSES[key],{motto,story,tips}=HERO_GUIDE[key],{bestWorld,shards}=heroSaved(key);
  // What a locked hero can do stays a surprise.
  if(!isHeroUnlocked(key))return `<div class="guide-who guide-locked">
      <div class="guide-face" data-cave="${key}">${art(key)}</div>
      <h2>${name}</h2><p class="guide-save">🔒 ${heroHint(key)}</p></div>`;
  const more=heroDetails;
  return `<div class="guide-who">
      <div class="guide-face" data-cave="${key}">${art(key)}</div>
      <h2>${name}</h2><p class="guide-motto">${motto}</p>
      <p class="guide-save">${art('shards')} ${shards}${bestWorld?` · World ${bestWorld} cleared`:''}</p>
      ${more?`<ul class="guide-stats">${heroNumbers(key)}</ul>`:''}
    </div>
    <div class="guide-words"><p>${story}</p><h3>How to play</h3><p>${tips}</p></div>
    <div class="guide-kit">${guideSkills(key,more)}
      <button type="button" class="guide-more" onclick="toggleHeroDetails(this,'${key}')">${more?'Show less':'Show cards and powers'}</button></div>`;
}

// New players see the short version. The choice is kept with the settings.
function toggleHeroDetails(button,key){
  const beside=button.closest('#hero-side');
  preferences.heroDetails=!heroDetails;
  savePreferences();
  if(beside)showBeside(key);
  else showHero(key);
  document.querySelector(`${beside?'#hero-side':'#hero-page'} .guide-more`).focus();
}

// ── BESIDE THE HEROES ────────────────────────────────
const guideBeside=matchMedia('(hover:hover) and (min-width:1000px)');
let guideHero='';
function showBeside(key){
  if(!guideBeside.matches)return;
  const panel=document.getElementById('hero-side');
  guideHero=key;
  panel.dataset.c=CLASSES[key].color;
  panel.innerHTML=heroGuideHtml(key);
  panel.classList.toggle('short',!heroDetails);
  for(const card of document.querySelectorAll('.cc'))card.classList.toggle('chosen',card.dataset.c===CLASSES[key].color);
}

// ── ON ITS OWN SCREEN ────────────────────────────────
function pickHero(key){
  if(guideBeside.matches)return chooseWorld(key);
  showHero(key);
}
function showHero(key){
  const box=document.getElementById('hero-menu'),{name,color}=CLASSES[key],open=isHeroUnlocked(key);
  box.dataset.c=color;
  document.getElementById('hero-tabs').innerHTML=heroKeys.map(id=>
    `<button type="button" role="tab" data-c="${CLASSES[id].color}" aria-selected="${id===key}" aria-label="${CLASSES[id].name}">${art(id)}</button>`).join('');
  [...document.getElementById('hero-tabs').children].forEach((tab,i)=>{tab.onclick=()=>{showHero(heroKeys[i]);document.getElementById('hero-tabs').children[i].focus();};});
  const page=document.getElementById('hero-page');
  page.innerHTML=heroGuideHtml(key);
  page.scrollTop=0;
  const play=document.getElementById('hero-play');
  play.textContent=open?`Play ${name}`:'Locked';
  play.disabled=!open;
  play.onclick=()=>{box.close();chooseWorld(key);};
  if(!box.open){box.showModal();play.focus({preventScroll:true});}
}

for(const [key,hero] of Object.entries(CLASSES)){
  const card=document.querySelector(`.cc[data-c="${hero.color}"]`);
  card.addEventListener('pointerenter',()=>showBeside(key));
  card.addEventListener('focus',()=>showBeside(key));
}
guideBeside.addEventListener('change',()=>showBeside(guideHero||'warlord'));
