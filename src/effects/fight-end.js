'use strict';
// ═══════════════════════════════════════════════════════
//  HOW A FIGHT ENDS
// ═══════════════════════════════════════════════════════
// Looks only. The rules ask how long to wait before the next screen: finishFight() when
// the enemy falls, finishHero() when the hero does. A boss falls in slow motion.
const SLOW_MOTION=.5;
const BOSS_END=3700,FOE_END=1150,HERO_END=1300;   // in ms
let fallenFace=null;          // the animation that keeps the portrait down
let defeatHeard=false;        // the sound already played with the fall

const ownPace=new WeakSet();  // animations that slow motion leaves alone
function playEnd(element,frames,timing){
  const motion=element.animate(frames,{fill:'both',...timing});
  ownPace.add(motion);
  return motion;
}
// Every animation on the page at half speed, new ones too, and back to normal afterwards.
function slowMotion(time){
  const until=performance.now()+time,slowed=new Set();
  sceneSpeed=SLOW_MOTION;
  const step=()=>{
    const over=performance.now()>=until||!transitioning;
    if(over){
      sceneSpeed=1;
      for(const motion of slowed)motion.updatePlaybackRate(motion.playbackRate/SLOW_MOTION);
      return;
    }
    for(const motion of document.getAnimations()){
      if(slowed.has(motion)||ownPace.has(motion))continue;
      slowed.add(motion);
      motion.updatePlaybackRate(motion.playbackRate*SLOW_MOTION);
    }
    requestAnimationFrame(step);
  };
  step();
}
function endPiece(parent,className,html=''){
  const piece=document.createElement('div');
  piece.className=className;
  piece.innerHTML=html;
  parent.append(piece);
  return piece;
}
// Called when a new fight begins or its screen closes.
function clearEnd(){
  fallenFace?.cancel();
  fallenFace=null;
  document.querySelectorAll('#board>:is(.end-shade,.end-stage,.end-words,.end-orb)').forEach(piece=>piece.remove());
}

function finishFight(){
  if(noShow()||!fightShown())return 350;
  clearEnd();
  return enemy.isBoss?bossFalls():foeFalls();
}

function foeFalls(){
  const grid=byId('board'),face=byId('e-art');
  const shade=endPiece(grid,'end-shade'),words=endPiece(grid,'end-words');
  words.textContent=`${enemy.name} falls!`;
  words.style.top='40%';
  playEnd(shade,[{opacity:0},{opacity:.85,offset:.45},{opacity:1}],{duration:FOE_END});
  playEnd(words,[{transform:'scale(.6)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.5},{transform:'scale(1)',opacity:1}],{duration:520,delay:280,easing:'ease-out'});
  face.classList.remove('reeling','enemy-lunging');
  fallenFace=playEnd(face,[{transform:'none',filter:'none',opacity:1},
    {transform:'scale(1.14)',filter:'brightness(3)',opacity:1,offset:.22},
    {transform:'translateY(4%) rotate(9deg) scale(.98)',filter:'brightness(1) grayscale(.6)',opacity:1,offset:.5},
    {transform:'translateY(34%) rotate(24deg) scale(.72)',filter:'brightness(.5) grayscale(1)',opacity:0}],{duration:820,delay:140,easing:'ease-in'});
  setTimeout(()=>{burst(enemySpot(),'#ffd98c',18,90);soundDefeat();},330);
  return FOE_END;
}

// The last blow flies in, lands, and the boss breaks in two.
function bossFalls(){
  const HIT=1150,BREAK=1750,foe=enemy;
  const grid=byId('board'),last=takeLastHit(),now=()=>enemy===foe&&transitioning&&fightShown();
  slowMotion(BOSS_END-200);
  // Its health only runs out when the blow lands.
  const bar=byId('e-hp-bar');
  if(last)bar.style.width=Math.min(100,Math.max(6,last/foe.maxHp*100))+'%';

  const shade=endPiece(grid,'end-shade'),stage=endPiece(grid,'end-stage');
  playEnd(shade,[{opacity:0},{opacity:1}],{duration:500});
  const rays=endPiece(stage,'end-rays'),face=endPiece(stage,'end-face',foeFace(foe));
  playEnd(rays,[{opacity:0,transform:'scale(.2)'},{opacity:0,transform:'scale(.2)',offset:BREAK/BOSS_END},
    {opacity:1,transform:'scale(1) rotate(14deg)',offset:.62},{opacity:0,transform:'scale(1.15) rotate(34deg)'}],{duration:BOSS_END});
  playEnd(face,[{transform:'scale(.5)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:450,easing:'cubic-bezier(.2,1.3,.5,1)'});

  const width=grid.clientWidth,height=grid.clientHeight,colors=Object.values(GLOW);
  for(let i=0;i<9;i++){
    const orb=endPiece(grid,'end-orb'),angle=i/9*Math.PI*2+.3;
    const x=Math.cos(angle)*width*.52,y=Math.sin(angle)*height*.52,delay=i*45;
    orb.style.setProperty('--glow',colors[i%colors.length]);
    Object.assign(orb.style,{left:'50%',top:'50%'});
    playEnd(orb,[{transform:`translate(${x}px,${y}px) scale(.3)`,opacity:0},{transform:`translate(${x*.95}px,${y*.95}px) scale(1.3)`,opacity:1,offset:.35},
      {transform:'translate(0,0) scale(.7)',opacity:1,offset:.97},{transform:'translate(0,0) scale(.2)',opacity:0}],{duration:HIT-360,delay:delay,easing:'ease-in'});
  }

  setTimeout(()=>{
    if(!now())return;
    bar.style.width='0%';
    playSound('hit');
    const flash=endPiece(stage,'end-flash');
    playEnd(flash,[{transform:'scale(.2)',opacity:1},{transform:'scale(1)',opacity:.95,offset:.3},{transform:'scale(1.25)',opacity:0}],{duration:620,easing:'ease-out'});
    playEnd(face,[{transform:'none',filter:'none'},{transform:'translate(-16px,6px) rotate(-7deg) scale(.93)',filter:'brightness(2.4)'},
      {transform:'translate(12px,-3px) rotate(5deg)',filter:'brightness(1.4)'},{transform:'none',filter:'none'}],{duration:BREAK-HIT});
    const crack=endPiece(stage,'end-crack');
    playEnd(crack,[{opacity:0,transform:'scaleY(0)'},{opacity:1,transform:'scaleY(1)'}],{duration:BREAK-HIT-120,delay:100,easing:'ease-in'});
    setTimeout(()=>crack.remove(),BREAK-HIT);
    if(last){
      const number=endPiece(stage,'end-number');
      number.textContent='−'+last;
      playEnd(number,[{transform:'translateY(-40px) scale(.3)',opacity:0},{transform:'translateY(-90px) scale(1.3)',opacity:1,offset:.14},
        {transform:'translateY(-95px) scale(1)',opacity:1,offset:.6},{transform:'translateY(-170px) scale(.9)',opacity:0}],{duration:1500,easing:'ease-out'});
    }
    lightScene(centerOf(grid),'#ffb04a',1.4);
    if(preferences.shake)playEnd(grid,[{transform:'none'},{transform:'translate(-7px,4px)'},{transform:'translate(7px,-4px)'},{transform:'translate(-3px,2px)'},{transform:'none'}],{duration:420}).onfinish=({target})=>target.cancel();
  },HIT);

  setTimeout(()=>{
    if(!now())return;
    soundDefeat();
    face.remove();
    const middle=centerOf(grid);
    for(const side of [-1,1]){
      const half=endPiece(stage,'end-half',foeFace(foe));
      playEnd(half,[{transform:'none',filter:'brightness(3)',opacity:1},
        {transform:`translate(${side*48}px,-12px) rotate(${side*5}deg)`,filter:'brightness(1.2)',opacity:1,offset:.25},
        {transform:`translate(${side*130}px,${height*.34}px) rotate(${side*34}deg)`,filter:'brightness(.35) grayscale(.8)',opacity:0}],{duration:BOSS_END-BREAK-150,easing:'ease-in'});
    }
    fallenFace=playEnd(byId('e-art'),[{filter:'brightness(3)',opacity:1},{filter:'brightness(.4) grayscale(1)',opacity:.12}],{duration:900});
    burst(middle,'#ffd27a',30,240);
    burst(middle,'#ff7a3c',18,150);
    lightScene(middle,'#ffd27a',1.6);
    shedSparks([middle],'#ffc35a',60);
    const words=endPiece(grid,'end-words');
    words.textContent=`${foe.name} is defeated!`;
    words.style.top='8%';
    playEnd(words,[{transform:'scale(.5)',opacity:0},{transform:'scale(1.1)',opacity:1,offset:.5},{transform:'scale(1)',opacity:1}],{duration:700,delay:250,easing:'ease-out'});
  },BREAK);
  return BOSS_END;
}

function soundDefeat(){
  if(!transitioning)return;
  defeatHeard=true;
  playSound('defeat');
}
// True once, when the fall has already been heard.
function defeatPlayed(){
  const heard=defeatHeard;
  defeatHeard=false;
  return heard;
}

// The light goes out around a fallen hero.
function finishHero(){
  if(noShow()||!fightShown())return 350;
  const shown=playEnd(byId('screen-game'),[{filter:'none',opacity:1},{filter:'grayscale(.9) brightness(.75)',opacity:1,offset:.55},{filter:'grayscale(1) brightness(.3)',opacity:.75}],{duration:HERO_END+150,easing:'ease-in'});
  shown.onfinish=()=>shown.cancel();
  return HERO_END;
}

// The next screen comes up softly instead of all at once.
function easeIntoScreen(){
  if(noShow())return;
  const overlay=byId('overlay');
  if(overlay.style.display!=='none')overlay.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-out'});
}
