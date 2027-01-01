'use strict';
// ═══════════════════════════════════════════════════════
//  HOW A CASCADE IS SHOWN
// ═══════════════════════════════════════════════════════
// Timing and looks only. Nothing in here changes the board or what a clear pays.
const SLOW_FROM=2;        // the third clear of a chain: 0 is the move itself
const CASCADE_PACE=.7;    // 1 is normal speed
const BOMB_PACE=.8;
const CLEAR_TIME=350,FALL_TIME=260,BLAST_TIME=420,FUSE_TIME=520,FLICKERS=7;
const HEAT=['#7fc4ff','#b48bff','#ff7be0','#ff9a3c','#ffd84a'];   // clear 3, 4, 5, 6, 7 and up
let pace=1;
const paced=ms=>ms/pace;
// Also true where there is no page to draw on, as in the tests.
const noShow=()=>typeof calmScreen!=='function'||calmScreen();
const isDeep=depth=>depth>=SLOW_FROM;
function setPace(value){
  pace=value;
  if(typeof document!=='undefined')document.getElementById('board')?.style?.setProperty?.('--clear-time',paced(CLEAR_TIME)+'ms');
}
const heatOf=depth=>HEAT[Math.min(HEAT.length-1,depth-SLOW_FROM)];

// Draws the board, then lets every gem fall in from where it was seen last.
// `spawned` holds the new gems. They wait above the board.
let fallTimer=null;
function drawFall(spawned=new Set()){
  const drops=new Map(fallen);
  fallen.clear();
  const added={};
  for(const key of spawned){const c=key.split(',')[1];added[c]=(added[c]||0)+1;}
  for(const key of spawned)drops.set(key,added[key.split(',')[1]]);
  renderBoard();
  if(noShow()||!drops.size)return;
  const grid=document.getElementById('board');
  const step=grid.children[COLS].offsetTop-grid.children[0].offsetTop;
  const time=paced(FALL_TIME);
  grid.classList.add('falling');
  clearTimeout(fallTimer);
  fallTimer=setTimeout(()=>grid.classList.remove('falling'),time);
  for(const [key,rows] of drops){
    const [r,c]=key.split(',').map(Number),gem=grid.children[r*COLS+c];
    if(board[r][c]===null)continue;
    // Short falls land sooner, so the eye can tell them apart.
    const land=Math.min(.8,.5+rows*.06);
    gem.animate([
      {transform:`translateY(${-rows*step}px)`,easing:'cubic-bezier(.45,.05,.85,.7)'},
      {transform:'translateY(0) scale(1.09,.88)',offset:land,easing:'ease-out'},
      {transform:'translateY(-2px) scale(.97,1.04)',offset:land+(1-land)*.5,easing:'ease-in-out'},
      {transform:'none'}
    ],{duration:time});
  }
}

// From the third clear on: the rest of the board goes dark, the frame glows
// hotter each time and a number counts the clears.
function showDeepClear(groups,depth){
  if(noShow())return;
  const grid=document.getElementById('board'),color=heatOf(depth),time=paced(CLEAR_TIME);
  const shade=document.createElement('div');
  shade.className='cascade-shade';
  grid.append(shade);
  shade.animate([{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.7},{opacity:0}],{duration:time,fill:'both'});
  const glow=12+Math.min(6,depth)*5;
  const halo=document.createElement('div');
  halo.className='board-glow';
  halo.style.boxShadow=`0 0 ${glow}px ${glow/4}px ${color}`;
  grid.append(halo);
  const lit=time+paced(FALL_TIME);
  halo.animate([{opacity:0},{opacity:1,offset:.25},{opacity:0}],{duration:lit,fill:'both'});
  const cells=uniqueCells(groups).map(([r,c])=>centerOf(grid.children[r*COLS+c]));
  const box=boxOnPage(grid);
  const middle={x:cells.reduce((sum,p)=>sum+p.x,0)/cells.length,y:Math.min(...cells.map(p=>p.y))-cells[0].size*.9};
  const point={x:Math.max(box.left+110,Math.min(box.right-110,middle.x)),y:Math.max(box.top+34,middle.y)};
  const size=1.5+Math.min(6,depth)*.22;
  spark('cascade-call',point,{'--glow':color,'font-size':size+'rem'},[
    {transform:'translate(-50%,-50%) scale(.4)',opacity:0},
    {transform:'translate(-50%,-50%) scale(1.18)',opacity:1,offset:.16},
    {transform:'translate(-50%,-50%) scale(1)',opacity:1,offset:.3},
    {transform:'translate(-50%,-62%) scale(1)',opacity:1,offset:.78},
    {transform:'translate(-50%,-110%) scale(.95)',opacity:0}
  ],{duration:time+paced(FALL_TIME)*.9,easing:'ease-out'}).textContent=`Cascade ${depth+1}!`;
}

// The bombs that are about to blow up swell and glow first.
function lightFuses(bombs){
  if(typeof calmScreen!=='function')return;
  const grid=document.getElementById('board');
  if(calmScreen()){   // without animations, a still frame marks them
    for(const [r,c] of bombs)grid.children[r*COLS+c]?.classList.add('fuse-lit');
    return;
  }
  for(const [r,c] of bombs){
    const gem=grid.children[r*COLS+c];
    gem.style.zIndex=5;
    // Dark, bright, dark, bright: one bright moment for each flicker, a little bigger each time.
    const frames=[{transform:'none',filter:'none',boxShadow:'0 0 0 0 #ff7a2c'}];
    for(let i=1;i<=FLICKERS;i++){
      const grow=i/FLICKERS;
      frames.push({transform:`scale(${1+grow*.3})`,filter:`brightness(${1.7+grow})`,boxShadow:`0 0 ${10+grow*14}px ${3+grow*6}px #ffb04a`});
      if(i<FLICKERS)frames.push({transform:`scale(${1+grow*.2})`,filter:'brightness(.75)',boxShadow:'0 0 5px 1px #ff7a2c'});
    }
    gem.animate(frames,{duration:paced(FUSE_TIME),fill:'forwards'});
  }
}

// The blast starts at the bombs and runs outward. `clusters` are bombs that touch,
// each with the round of the chain reaction it went off in.
const ROUND_WAIT=130,STEP_WAIT=20;
function showBlast(clusters,cells){
  if(noShow())return 0;
  const grid=document.getElementById('board'),rounds=Math.max(...clusters.map(({round})=>round));
  const spots=clusters.flatMap(({bombs,round})=>bombs.map(([r,c])=>({r,c,round})));
  for(const [r,c] of cells){
    const gem=grid.children[r*COLS+c];
    const wait=Math.min(...spots.map(spot=>spot.round*ROUND_WAIT+Math.max(Math.abs(spot.r-r),Math.abs(spot.c-c))*STEP_WAIT));
    gem.classList.add('blasted');
    gem.style.setProperty('--wait',paced(wait)+'ms');
    gem.style.setProperty('--blast-time',paced(BLAST_TIME*.62)+'ms');
  }
  const unit=grid.children[0].offsetWidth;
  for(const {bombs,round} of clusters){
    const points=bombs.map(([r,c])=>grid.children[r*COLS+c]);
    const x=points.reduce((sum,gem)=>sum+gem.offsetLeft+unit/2,0)/points.length;
    const y=points.reduce((sum,gem)=>sum+gem.offsetTop+unit/2,0)/points.length;
    const delay=paced(round*ROUND_WAIT);
    const add=(name,style,frames,time)=>{
      const piece=document.createElement('div');
      piece.className=name;
      Object.assign(piece.style,style);
      grid.append(piece);
      piece.animate(frames,{duration:paced(time),delay,fill:'both',easing:'ease-out'});
    };
    // A pair clears its whole row or column, so a beam shows which one.
    const pair=bombs.length===2,across=bombs[0][0]===bombs[1]?.[0];
    if(pair)add('blast-beam '+(across?'across':'down'),
      across?{left:0,width:'100%',top:y-unit*.5+'px',height:unit+'px',transformOrigin:x+'px 50%'}
            :{top:0,height:'100%',left:x-unit*.5+'px',width:unit+'px',transformOrigin:'50% '+y+'px'},
      across?[{transform:'scale(.05,1.2)',opacity:1},{transform:'scale(1,1)',opacity:1,offset:.45},{transform:'scale(1,.05)',opacity:0}]
            :[{transform:'scale(1.2,.05)',opacity:1},{transform:'scale(1,1)',opacity:1,offset:.45},{transform:'scale(.05,1)',opacity:0}],BLAST_TIME);
    const reach=unit*(pair?4.2:3.6);
    add('blast-flash',{left:x-reach/2+'px',top:y-reach/2+'px',width:reach+'px',height:reach+'px'},
      [{transform:'scale(.2)',opacity:1},{transform:'scale(1)',opacity:1,offset:.3},{transform:'scale(1.25)',opacity:0}],BLAST_TIME);
    const box=boxOnPage(grid),point={x:box.left+grid.clientLeft+x,y:box.top+grid.clientTop+y,size:unit};
    setTimeout(()=>{burst(point,'#ff9a3c',18,unit*2.6);lightScene(point,'#ff8a3c',1.1);shedSparks([point],'#ffb04a',14);},delay);
    spark('cascade-call',{x:Math.max(box.left+80,Math.min(box.right-80,point.x)),y:Math.max(box.top+30,point.y-unit*1.4)},{'--glow':'#ff7a2c','font-size':'2.3rem'},[
      {transform:'translate(-50%,-50%) scale(.3) rotate(-4deg)',opacity:0},
      {transform:'translate(-50%,-50%) scale(1.25) rotate(-4deg)',opacity:1,offset:.2},
      {transform:'translate(-50%,-50%) scale(1) rotate(-4deg)',opacity:1,offset:.7},
      {transform:'translate(-50%,-90%) scale(1) rotate(-4deg)',opacity:0}
    ],{duration:paced(700),delay,easing:'ease-out'}).textContent='BOOM!';
  }
  if(preferences.shake)grid.animate([{transform:'none'},{transform:'translate(-5px,3px)'},{transform:'translate(5px,-3px)'},{transform:'translate(-3px,-2px)'},{transform:'translate(2px,1px)'},{transform:'none'}],{duration:paced(300)});
  return rounds*ROUND_WAIT;
}
