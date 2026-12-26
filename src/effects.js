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
  const box=element?.getBoundingClientRect();
  if(!box?.width)return null;
  return {x:box.left+box.width/2,y:box.top+box.height/2,size:box.width};
}
const onScreen=point=>point&&point.x>-40&&point.y>-40&&point.x<innerWidth+40&&point.y<innerHeight+40;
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
  const tint=GLOW[color]||'#ffdf9a';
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
  }else if(kind==='paint'||kind==='smash'){
    cells.slice(0,40).forEach(([r,c],i)=>{
      const point=centerOf(byId(`cell-${r}-${c}`));
      if(!onScreen(point))return;
      if(kind==='smash')setTimeout(()=>burst(point,GLOW[color]||'#aab6dd',cells.length>9?4:9,point.size*1.1),i*12);
      else{
        fly(handSpot(),point,tint,{size:12,delay:i*35,time:300});
        setTimeout(()=>burst(point,tint,6,point.size),300+i*35);
      }
    });
  }else if(kind==='slide'){
    // The board is already in its new order, so each gem glides in from its old place.
    for(const [[r,c],[y,x]] of moves){
      const gem=byId(`cell-${y}-${x}`),old=byId(`cell-${r}-${c}`);
      if(!gem||!old||gem===old)continue;
      gem.animate([{transform:`translate(${old.offsetLeft-gem.offsetLeft}px,${old.offsetTop-gem.offsetTop}px)`},{transform:'none'}],
        {duration:300,easing:'cubic-bezier(.3,.8,.4,1)'});
    }
  }else if(kind==='lasting'){
    glowBox(byId('in-play')?.closest('.card'),'#e3b5ff');
    glowBox(hero,'#e3b5ff');
  }else if(kind==='trick'){
    glowBox(byId('hand'),'#cb9dff');
  }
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
function matchEffect(groups,comboBefore=combo){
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
  if(Math.floor(combo/5)>Math.floor(comboBefore/5)){
    const point=centerOf(byId('board'));
    if(onScreen(point))spark('combo-call',point,{},[
      {transform:'translate(-50%,-50%) scale(.4) rotate(-4deg)',opacity:0},
      {transform:'translate(-50%,-50%) scale(1.15) rotate(-4deg)',opacity:1,offset:.25},
      {transform:'translate(-50%,-50%) scale(1) rotate(-4deg)',opacity:1,offset:.7},
      {transform:'translate(-50%,-70%) scale(.95) rotate(-4deg)',opacity:0}
    ],{duration:1000}).textContent=`Combo ${Math.floor(combo)}!`;
  }
}

// Hits that land together show up as one number over the enemy.
let hitTotal=0,hitTimer=null;
function popDamage(amount){
  if(calmScreen())return;
  hitTotal+=amount;
  hitTimer??=setTimeout(()=>{
    const total=Math.round(hitTotal);
    hitTotal=0;
    hitTimer=null;
    const point=enemySpot();
    if(!onScreen(point))return;
    const size=Math.min(2.6,1.15+total/110);
    spark('hit-number',{x:point.x+(Math.random()-.5)*30,y:point.y-10},{'font-size':size+'rem'},[
      {transform:'translate(-50%,0) scale(.5)',opacity:0},
      {transform:'translate(-50%,-22px) scale(1.2)',opacity:1,offset:.25},
      {transform:'translate(-50%,-58px) scale(1)',opacity:0}
    ],{duration:900,easing:'ease-out'}).textContent='-'+total;
  },110);
}
