'use strict';
// ═══════════════════════════════════════════════════════
//  FLYING LIGHTS AND IMPACTS
// ═══════════════════════════════════════════════════════
// Purely decoration: nothing in here waits, and nothing changes the game.
const GLOW={R:'#ff6b55',G:'#4bffa5',B:'#43cbff',Y:'#ffce43',P:'#cb83ff',N:'#d9f6ff',W:'#ff973a'};

function calmScreen(){
  if(typeof window==='undefined'||!document.body?.animate)return true;
  const page=document.documentElement.classList;
  return page.contains('reduce-motion')||page.contains('no-particles')||
    matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function centerOf(element){
  const box=element&&boxOnPage(element);
  if(!box?.width)return null;
  return {x:box.left+box.width/2,y:box.top+box.height/2,size:box.width};
}
const onScreen=point=>point&&point.x>-40&&point.y>-40&&point.x<viewWidth()+40&&point.y<viewHeight()+40;
const byId=id=>document.getElementById(id);

// Drop a decoration on the page, play it once, then remove it.
function spark(className,{x,y},style,frames,timing){
  const element=document.createElement('div');
  element.className='fx '+className;
  element.setAttribute('aria-hidden','true');
  Object.assign(element.style,{left:x+'px',top:y+'px'});
  for(const [name,value] of Object.entries(style))element.style.setProperty(name,value);
  document.body.append(element);
  element.animate(frames,{fill:'both',...timing}).finished.then(()=>element.remove(),()=>element.remove());
  return element;
}

// A light that curves from one place to another, with a short tail.
function fly(from,to,color,{size=15,delay=0,time=460,landed}={}){
  if(!from||!to)return;
  const bend=(Math.random()<.5?-1:1)*(45+Math.random()*60);
  const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy)||1;
  const at=t=>{
    const lift=Math.sin(Math.PI*t)*bend;
    return `translate(${dx*t-dy/length*lift}px,${dy*t+dx/length*lift}px)`;
  };
  for(let tail=0;tail<(preferences.graphics==='high'?3:1);tail++){
    spark('orb',from,{'--glow':color,'--size':size*(1-tail*.25)+'px'},
      [0,.25,.5,.75,1].map((t,i)=>({transform:at(t*t*(3-2*t))+` scale(${1.1-t*.35})`,opacity:i===4?.5:1-tail*.28})),
      {duration:time,delay:delay+tail*38,easing:'ease-in'});
  }
  if(landed)setTimeout(landed,delay+time);
}
function burst(point,color,count=12,reach=60){
  if(!onScreen(point))return;
  if(count>8)lightScene(point,color,Math.min(1.2,reach/110));
  spark('ring',point,{'--glow':color},[
    {transform:'translate(-50%,-50%) scale(.2)',opacity:1},{transform:'translate(-50%,-50%) scale(1)',opacity:0}
  ],{duration:420,easing:'ease-out'}).style.setProperty('--size',reach*2+'px');
  for(let i=0;i<count;i++){
    const angle=i/count*Math.PI*2+Math.random()*.5;
    const far=reach*(.55+Math.random()*.7);
    spark('shard',point,{'--glow':color},[
      {transform:`rotate(${angle}rad) translateX(6px) scaleX(1.6)`,opacity:1},
      {transform:`rotate(${angle}rad) translateX(${far}px) scaleX(.2)`,opacity:0}
    ],{duration:360+Math.random()*200,easing:'cubic-bezier(.1,.7,.3,1)'});
  }
}
function risingSigns(target,sign,color,count=7){
  const point=centerOf(target);
  if(!onScreen(point))return;
  for(let i=0;i<count;i++){
    const start={x:point.x+(Math.random()-.5)*point.size*.8,y:point.y+Math.random()*24};
    spark('sign',start,{'--glow':color},[
      {transform:'translateY(12px) scale(.4)',opacity:0},{opacity:1,offset:.25},
      {transform:`translateY(${-46-Math.random()*36}px) scale(1.15)`,opacity:0}
    ],{duration:760,delay:i*55,easing:'ease-out'}).textContent=sign;
  }
}
function glowBox(element,color){
  element?.animate([{boxShadow:`0 0 0 0 ${color}`},{boxShadow:`0 0 26px 7px ${color}`,offset:.3},{boxShadow:`0 0 0 0 ${color}00`}],{duration:620});
}
const enemySpot=()=>centerOf(byId('e-art'));
function handSpot(){return centerOf(byId('hand'))||centerOf(byId('board'));}

// ── CARDS AND BOARD POWERS ───────────────────────────
function cardEffect(kind,{cells=[],moves=[],color,card}={}){
  if(calmScreen())return;
  const hero=byId('p-class-badge')?.closest('.card');
  if(card){
    // The card's own symbol lifts out of the hand first.
    const from=handSpot();
    if(onScreen(from))spark('played',from,{},[
      {transform:'translate(-50%,-30%) scale(.5)',opacity:0},
      {transform:'translate(-50%,-90%) scale(1.25)',opacity:1,offset:.35},
      {transform:'translate(-50%,-150%) scale(1)',opacity:0}
    ],{duration:640,easing:'ease-out'}).innerHTML=itemArt(card);
  }
  if(kind==='attack'){
    const to=enemySpot();
    for(let i=0;i<4;i++)fly(handSpot(),to,i%2?'#ffd27a':'#ff6b55',{size:20-i*2,delay:i*45,time:380,
      landed:i?null:()=>burst(enemySpot(),'#ff8a5c',16,70)});
  }else if(kind==='guard'){
    glowBox(hero,'#a9d4ff');
    risingSigns(hero,'⬡','#bfe0ff');
  }else if(kind==='heal'){
    glowBox(hero,'#4bffa5');
    risingSigns(hero,'✚','#6dffba',9);
  }else if(kind==='rage'){
    glowBox(hero,'#ff4a3d');
    glowBox(byId('board'),'#ff4a3d');
    risingSigns(hero,'🔥','#ff7a4d');
  }else if(kind==='smash'){
    cells.slice(0,40).forEach(([r,c],i)=>{
      const point=centerOf(byId(`cell-${r}-${c}`));
      if(!onScreen(point))return;
      setTimeout(()=>burst(point,GLOW[color]||'#aab6dd',cells.length>9?4:9,point.size*1.1),i*12);
    });
  }else if(kind==='fire'){
    return fireBreath(cells);
  }else if(kind==='slide'){
    // The board is already in its new order, so each gem glides in from its old place.
    for(const [[r,c],[y,x]] of moves){
      const gem=byId(`cell-${y}-${x}`),old=byId(`cell-${r}-${c}`);
      if(!gem||!old||gem===old)continue;
      gem.animate([{transform:`translate(${old.offsetLeft-gem.offsetLeft}px,${old.offsetTop-gem.offsetTop}px)`},{transform:'none'}],
        {duration:300,easing:'cubic-bezier(.3,.8,.4,1)'});
    }
  }else if(kind==='lasting'){
    glowBox(hero,'#e3b5ff');
  }else if(kind==='trick'){
    glowBox(byId('hand'),'#cb9dff');
  }
}

// Dragon fire runs along a row or column and burns its gems away. `cells` are in order.
// Returns how long that takes. The gems stay gone until the board is drawn again.
const FIRE_STEP=48;
function fireBreath(cells){
  if(calmScreen()||!cells.length)return 0;
  const grid=byId('board'),gems=cells.map(([r,c])=>grid.children[r*COLS+c]),unit=gems[0].offsetWidth;
  const across=cells.length<2||cells[0][0]===cells[1][0],first=gems[0],last=gems.at(-1);
  const run=document.createElement('div'),time=cells.length*FIRE_STEP;
  run.className='fire-run '+(across?'across':'down');
  Object.assign(run.style,{left:first.offsetLeft-(across?unit*.5:unit*.1)+'px',top:first.offsetTop-(across?unit*.1:unit*.5)+'px',
    width:last.offsetLeft-first.offsetLeft+unit*(across?2:1.2)+'px',height:last.offsetTop-first.offsetTop+unit*(across?1.2:2)+'px',transformOrigin:across?'0 50%':'50% 0'});
  grid.append(run);
  const grown=size=>across?`scaleX(${size})`:`scaleY(${size})`,thin=across?'scaleY(.1)':'scaleX(.1)';
  run.animate([{transform:grown(0),opacity:1},{transform:'none',opacity:1,offset:.68},{transform:thin,opacity:0}],{duration:time*1.5,fill:'both',easing:'linear'}).onfinish=()=>run.remove();
  gems.forEach((gem,i)=>{
    gem.animate([{transform:'none',filter:'none',opacity:1},{transform:'scale(1.18)',filter:'brightness(2.6) sepia(1) saturate(4)',opacity:1,offset:.3},
      {transform:'scale(.9)',filter:'brightness(.15)',opacity:1,offset:.65},{transform:'scale(.4)',filter:'brightness(0)',opacity:0}],{duration:420,delay:i*FIRE_STEP,fill:'forwards'});
    for(let n=0;n<(preferences.graphics==='high'?3:1);n++){
      const puff=document.createElement('div'),size=unit*(.7+Math.random()*.6);
      puff.className='fire-puff';
      Object.assign(puff.style,{left:gem.offsetLeft+unit/2-size/2+(Math.random()-.5)*unit*.7+'px',top:gem.offsetTop+unit/2-size*.7+'px',width:size+'px',height:size*1.25+'px'});
      grid.append(puff);
      puff.animate([{transform:'scale(.2)',opacity:0},{transform:'scale(1)',opacity:1,offset:.3},{transform:`translate(${(Math.random()-.5)*16}px,${-unit*(.6+Math.random()*.7)}px) scale(.25)`,opacity:0}],
        {duration:420+Math.random()*220,delay:i*FIRE_STEP+n*60,fill:'both',easing:'ease-out'}).onfinish=()=>puff.remove();
    }
  });
  for(const i of [0,Math.floor(cells.length/2),cells.length-1])setTimeout(()=>{
    const point=centerOf(gems[i]);
    lightScene(point,'#ff7a2c',.95);
    if(point)shedSparks([point],'#ff9a3c',9);
  },i*FIRE_STEP);
  if(preferences.shake)grid.animate([{transform:'none'},{transform:'translate(-3px,2px)'},{transform:'translate(3px,-2px)'},{transform:'none'}],{duration:time/2,iterations:2});
  return time+420;
}

// ── HEALING THAT BECOMES SHIELD ──────────────────────
// Everything that spills over at about the same time makes one big shield.
const DOME='M32 3 58 12v19c0 16-11 26-26 31C17 57 6 47 6 31V12Z';
let spillTotal=0,spillTimer=null;
function overhealEffect(amount){
  spillTotal+=amount;
  spillTimer??=setTimeout(()=>{
    const total=Math.round(spillTotal);
    spillTotal=0;
    spillTimer=null;
    playSound('overheal');
    if(calmScreen())return;
    const hero=byId('p-class-badge')?.closest('.card'),health=centerOf(byId('p-hp-bar')?.parentElement);
    const box=hero&&boxOnPage(hero);
    // The hero may be scrolled away on a phone. Then the shield rises over the board.
    const spot=box&&onScreen({x:box.left+box.width/2,y:box.top+box.height/2})?{x:box.left+box.width/2,y:box.top+box.height/2}:centerOf(byId('board'));
    if(!onScreen(spot))return;
    const size=Math.min(260,150+total*1.5);
    for(let i=0;i<10;i++){
      const angle=i/10*Math.PI*2;
      fly(onScreen(health)?health:spot,{x:spot.x+Math.cos(angle)*size*.42,y:spot.y+Math.sin(angle)*size*.42},i%2?'#4bffa5':'#bfe6ff',{size:18,delay:i*28,time:360});
    }
    spark('dome',spot,{'--size':size+'px'},[
      {transform:'translate(-50%,-50%) scale(.2)',opacity:0,filter:'brightness(1)'},
      {transform:'translate(-50%,-50%) scale(1.18)',opacity:1,filter:'brightness(2.2)',offset:.22},
      {transform:'translate(-50%,-50%) scale(1)',opacity:1,filter:'brightness(1)',offset:.34},
      {transform:'translate(-50%,-50%) scale(1.03)',opacity:.95,filter:'brightness(1)',offset:.72},
      {transform:'translate(-50%,-50%) scale(1.5)',opacity:0,filter:'brightness(1.6)'}
    ],{duration:1500,delay:300,easing:'ease-out'}).innerHTML=`<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dome-fill" x2="0" y2="1"><stop stop-color="#eafcff"/><stop offset=".45" stop-color="#6fd6ff"/><stop offset="1" stop-color="#2f9f7a"/></linearGradient></defs>
      <path d="${DOME}" fill="url(#dome-fill)" fill-opacity=".5" stroke="#f2ffff" stroke-width="2.4"/><path d="M32 9 52 16v15c0 12-8 20-20 25-12-5-20-13-20-25V16Z" fill="none" stroke="#c4fff0" stroke-opacity=".7" stroke-width="1.2"/></svg><b>+${total}</b><small>Shield</small>`;
    setTimeout(()=>{
      burst(spot,'#bff2ff',26,size*.75);
      burst(spot,'#4bffa5',14,size*.5);
      glowBox(hero,'#8fe6ff');
      if(preferences.shake)hero?.animate([{transform:'none'},{transform:'scale(1.025)'},{transform:'none'}],{duration:260});
    },630);
  },90);
}

// ── MATCHES ──────────────────────────────────────────
// Every cleared shape sends its power to whatever it feeds.
const FEEDS={R:'e-art',G:'p-hp-bar',B:'p-mp-bar',P:'p-xp-bar',Y:'t-gold'};
// A cleared shiny gem shows that it paid twice.
function shinyPop(r,c){
  if(calmScreen())return;
  const point=centerOf(byId(`cell-${r}-${c}`));
  if(!onScreen(point))return;
  burst(point,'#f4fbff',8,point.size*1.1);
  spark('shiny-pop',point,{},[
    {transform:'translate(-50%,-50%) scale(.4)',opacity:0},
    {transform:'translate(-50%,-90%) scale(1.25)',opacity:1,offset:.25},
    {transform:'translate(-50%,-110%) scale(1)',opacity:1,offset:.7},
    {transform:'translate(-50%,-160%) scale(.9)',opacity:0}
  ],{duration:900,easing:'ease-out'}).textContent='×2';
}
function matchEffect(groups,comboBefore=combo,counted=false){
  if(calmScreen())return;
  for(const [r,c] of uniqueCells(groups))if(isShiny(board[r][c]))shinyPop(r,c);
  groups.slice(0,6).forEach(({color,cells},index)=>{
    const target=byId(FEEDS[color]);
    const goal=centerOf(target?.closest('.bar-track')||target);
    const [r,c]=cells[Math.floor(cells.length/2)];
    const from=centerOf(byId(`cell-${r}-${c}`));
    if(!onScreen(goal)||!onScreen(from))return;
    const lights=Math.min(4,cells.length-1);
    for(let i=0;i<lights;i++)fly(from,goal,GLOW[color],{size:10+cells.length,delay:90+index*60+i*50,
      landed:i?null:()=>burst(centerOf(target?.closest('.bar-track')||target),GLOW[color],6,26)});
  });
  if(combo<3)return;
  // Long combos rattle the board a little harder each time.
  const push=Math.min(7,combo-1);
  if(preferences.shake)byId('board').animate([{transform:'none'},{transform:`translate(${push}px,${-push/2}px)`},
    {transform:`translate(${-push}px,${push/2}px)`},{transform:'none'}],{duration:230});
  if(!counted&&Math.floor(combo/5)>Math.floor(comboBefore/5)){   // one big number at a time
    const point=centerOf(byId('board'));
    if(onScreen(point))spark('combo-call',point,{},[
      {transform:'translate(-50%,-50%) scale(.4) rotate(-4deg)',opacity:0},
      {transform:'translate(-50%,-50%) scale(1.15) rotate(-4deg)',opacity:1,offset:.25},
      {transform:'translate(-50%,-50%) scale(1) rotate(-4deg)',opacity:1,offset:.7},
      {transform:'translate(-50%,-70%) scale(.95) rotate(-4deg)',opacity:0}
    ],{duration:1000}).textContent=`Combo ${Math.floor(combo)}!`;
  }
}

// ── A HIT ON THE ENEMY ───────────────────────────────
// Hits that land together count as one. The bigger its share of the enemy's health, the
// bigger the blast, the flinch and the number beside the enemy's face.
const BIG_HIT=.12;       // this share of the enemy's health gets the biggest blast
const HIT_TIME=1500;     // how long the number stays, in ms
let hitTotal=0,hitTimer=null,hitCount=0;
function popDamage(amount,color='#ff7a3c'){
  if(typeof document==='undefined'||!document.body?.animate)return;
  hitTotal+=amount;
  hitTimer??=setTimeout(()=>{
    const total=Math.round(hitTotal),force=Math.min(1,hitTotal/(enemy.maxHp*BIG_HIT));
    hitTotal=0;
    hitTimer=null;
    if(total<=0)return;
    const point=enemySpot();
    if(!point)return;
    hitNumber(point,total,force);
    if(!calmScreen()&&onScreen(point))blast(point,force,color);
  },110);
}
// The last hit on a boss gets a show of its own.
function takeLastHit(){
  const total=Math.round(hitTotal);
  clearTimeout(hitTimer);
  hitTimer=null;
  hitTotal=0;
  return total;
}
function hitNumber(point,total,force){
  // On a phone the enemy may be scrolled away. Then the number waits at the top edge.
  const seen=point.y>30&&point.y<viewHeight()-30;
  const x=seen?Math.min(viewWidth()-46,point.x+point.size*.62):viewWidth()/2;
  const y=(seen?point.y-point.size*.12:44)-hitCount++%3*30;
  const still=calmScreen();
  spark('hit-number',{x,y},{'font-size':1.7+force*1.5+'rem'},still?[{transform:'translate(-50%,-50%)'},{transform:'translate(-50%,-50%)'}]:[
    {transform:'translate(-50%,-50%) scale(.3)',opacity:0},
    {transform:'translate(-50%,-60%) scale(1.45)',opacity:1,offset:.1},
    {transform:'translate(-50%,-60%) scale(1)',opacity:1,offset:.2},
    {transform:'translate(-50%,-75%) scale(1)',opacity:1,offset:.78},
    {transform:'translate(-50%,-150%) scale(.9)',opacity:0}
  ],{duration:HIT_TIME,easing:'ease-out'}).textContent='−'+total;
}
function blast(point,force,color){
  const size=point.size*(1.5+force*1.5),spin=Math.random()*360;
  spark('hit-flash',point,{'--glow':color,'--size':size+'px'},[
    {transform:`translate(-50%,-50%) rotate(${spin}deg) scale(.2)`,opacity:1},
    {transform:`translate(-50%,-50%) rotate(${spin+25}deg) scale(1)`,opacity:1,offset:.35},
    {transform:`translate(-50%,-50%) rotate(${spin+40}deg) scale(1.25)`,opacity:0}
  ],{duration:420+force*160,easing:'ease-out'});
  // One slash for a small hit, a cross for a big one.
  for(let i=0;i<(force>.45?2:1);i++){
    const tilt=(i?52:-38)+Math.random()*16-8;
    spark('hit-slash',point,{'--glow':color,'--size':size*1.15+'px'},[
      {transform:`translate(-50%,-50%) rotate(${tilt}deg) scaleX(0)`,opacity:1},
      {transform:`translate(-50%,-50%) rotate(${tilt}deg) scaleX(1)`,opacity:1,offset:.35},
      {transform:`translate(-50%,-50%) rotate(${tilt}deg) scaleX(1.1) scaleY(.2)`,opacity:0}
    ],{duration:360,delay:60+i*90,easing:'ease-out'});
  }
  burst(point,color,Math.round(10+force*16),point.size*(.8+force*.8));
  if(force>.45)setTimeout(()=>burst(enemySpot(),'#fff0c4',10,point.size*1.5),110);
  // The whole portrait flinches, on top of what the face is doing.
  const push=5+force*17,face=byId('e-art').parentElement;
  face.animate([{transform:'none',filter:'none'},
    {transform:`translate(${-push}px,${push*.25}px) rotate(${-3-force*9}deg) scale(${1-force*.1})`,filter:'brightness(2.2) saturate(.6)',offset:.14},
    {transform:`translate(${push*.55}px,0) rotate(${2+force*4}deg)`,filter:'brightness(1.2)',offset:.42},
    {transform:`translate(${-push*.25}px,0)`,offset:.7},{transform:'none',filter:'none'}],{duration:380+force*240,easing:'ease-out'});
  if(force>=1&&preferences.shake)byId('enemy-card').animate([{transform:'none'},{transform:'translate(-5px,2px)'},{transform:'translate(5px,-2px)'},{transform:'translate(-2px,1px)'},{transform:'none'}],{duration:300});
}
