'use strict';
// ═══════════════════════════════════════════════════════
//  TIPS
// ═══════════════════════════════════════════════════════
// One floating box explains anything with a data-tip, and every gem on the
// board. A mouse shows it after a short wait. On a touch screen, press and hold.
const TIP_WAIT=350;
const HOLD_WAIT=450;
const tipBox=document.getElementById('tip');
let tipTimer=null,tipTarget=null;

// The numbers are the real ones for this hero, with upgrades and talents.
function gemTip(tile){
  if(!tile)return '';
  if(tile.special)return TILES[tile.special].tip;
  const color=baseGem(tile);
  const each=(amount,what)=>`${amount} ${what} per gem`;
  const text={
    R:['Attack',each(6+(skillsTaken.has('w_dmg1')?TALENT.honing:0)+metaAtk+titanDamage(),'damage')+(perk('vampirism')?`, ${perk('vampirism')*LEECH} health`:'')],
    G:['Heal',each((skillsTaken.has('s_regen1')?9:6)+boostHeal,'health')],
    B:['Mana',each(blueMana(classKey)+metaMana,'mana')+(classKey==='templar'?`, ${blueHit()} damage`:'')+'. Mana pays for cards'],
    Y:['Gold',each(1+metaGold+(skillsTaken.has('m_goldbonus')?2:0),'gold')+(classKey==='merchant'?`, ${MERCHANT_HIT+goldenEdge()} damage`:'')+(perk('gilded')?`, ${perk('gilded')} shield`:'')],
    P:['Experience',each(2+metaXp,'XP')+(classKey==='arcanist'?`, ${purpleMana()} mana, ${Math.round(purpleHit()*cardPower()*10)/10} damage`:'')+'. Levels give health, mana and talents'],
    N:['White','4 or more clear the whole row and set off bombs. Stone stops it'],
    W:['Wild','Counts as any color, even two at once'],
    S:['Stone','Can\'t be moved or matched. It blocks row clears'],
    K:['Bomb','Blows up when it falls next to another bomb, or when a row clear hits it'],
    D:['Shard','Move it into a match to earn permanent shards']
  }[color];
  if(!text)return '';
  const {name,desc}=isCharged(tile)?BP_DATA[HERO_GEMS[classKey].power]:{};
  const shiny=isShiny(tile);
  return `<b>${shiny?'Shiny ':''}${name||text[0]}</b>${text[1]}.${shiny?'<br>This one counts double.':''}${desc?`<br>${desc}.`:''}`;
}
function tipFor(element){
  if(element.classList.contains('gem')){
    const {r,c}=element.dataset,tile=board[r]?.[c];
    // What a foe put on the gem comes first, because it can hurt.
    return [markOf(tile)?.tip,coverAt(r,c)?.tip,gemTip(tile)].filter(Boolean).join('<br>');
  }
  const [title,...rest]=element.dataset.tip.split('|');
  return `<b>${escapeText(title)}</b>${escapeText(rest.join('|'))}`;
}

function showTip(element){
  const html=tipFor(element);
  if(!html||!element.isConnected)return;
  tipBox.innerHTML=html;
  tipBox.hidden=false;
  // An open dialog covers the page, so the box has to move inside it.
  (element.closest('dialog')||document.body).append(tipBox);
  const place=element.getBoundingClientRect();
  const left=place.left+place.width/2-tipBox.offsetWidth/2;
  const above=place.top-tipBox.offsetHeight-8;
  tipBox.style.left=Math.max(6,Math.min(left,innerWidth-tipBox.offsetWidth-6))+'px';
  tipBox.style.top=(above>6?above:place.bottom+8)+'px';
}
function hideTip(){
  clearTimeout(tipTimer);
  tipTarget=null;
  tipBox.hidden=true;
}
const tipParent=event=>event.target.closest?.('[data-tip],#board .gem');
function waitForTip(element,wait){
  hideTip();
  if(!element)return;
  tipTarget=element;
  tipTimer=setTimeout(()=>showTip(element),wait);
}
document.addEventListener('pointerover',event=>{
  if(event.pointerType==='touch')return;
  const element=tipParent(event);
  if(element!==tipTarget)waitForTip(element,TIP_WAIT);
});
document.addEventListener('pointerdown',event=>{
  hideTip();
  if(event.pointerType==='touch')waitForTip(tipParent(event),HOLD_WAIT);
});
document.addEventListener('pointerup',event=>{if(event.pointerType==='touch')clearTimeout(tipTimer);});
// Small pictures do nothing when pressed, so a tap is enough to read them.
const READABLE='.kit-tile,.state';
let tapped=false;
document.addEventListener('pointerdown',event=>{tapped=event.pointerType==='touch';},true);
document.addEventListener('click',event=>{
  const element=tapped&&event.target.closest?.(READABLE);
  if(element&&element.dataset.tip&&!element.closest('button,[role=button]'))showTip(element);
});
document.addEventListener('scroll',hideTip,true);
document.addEventListener('focusin',event=>{
  const element=event.target.closest?.('[data-tip]');
  if(element?.matches(':focus-visible'))showTip(element);
});
document.addEventListener('focusout',hideTip);
document.addEventListener('keydown',event=>{if(event.key==='Escape')hideTip();});

// A small framed picture with its explanation in the tip.
function kitTile(item,tone=''){
  return `<span class="kit-tile" tabindex="0" ${tone?`data-tone="${tone}"`:''} data-tip="${escapeText(item.name+'|'+item.desc)}" aria-label="${escapeText(item.name+'. '+item.desc)}">${itemArt(item)}</span>`;
}
