'use strict';
// ═══════════════════════════════════════════════════════
//  WHAT THE BOARD POWERS LOOK LIKE
// ═══════════════════════════════════════════════════════
// Looks only. src/board-powers.js calls showPower(), which ends here in powerEffect().
// Every power has an entry in POWER_LOOKS:
//   life   how long the drawing lasts, in ms
//   hit    when the power lands. The rules wait for this and then change the board.
//          Powers that repaint gems have none: showChange() lights the squares
//          first, so those land at SPOT_TIME.
//   start  moves the gems on the page, called once
//   draw   paints one picture on a canvas that lies over the board
// The canvas is measured in gems: the gem in row r and column c stands at x=c, y=r.
const STAGE_ROOM={left:2.5,right:2.5,top:3,bottom:2.5};   // how far it reaches past the board, in gems
const STAGE_PIXELS=1600;                                  // the longest side, so a 4K screen stays smooth
const ROUND=Math.PI*2;
const partOf=(ms,from,to)=>Math.max(0,Math.min(1,(ms-from)/(to-from)));
const slowEnd=t=>1-(1-t)**3,slowStart=t=>t*t*t,thereAndBack=t=>Math.sin(Math.PI*t);
const mixOf=(a,b,t)=>a+(b-a)*t;
const spread=size=>(Math.random()-.5)*size;
const fewer=count=>preferences.graphics==='high'?count:Math.ceil(count/2);
const makeMany=(count,make)=>Array.from({length:fewer(count)},(_,i)=>make(i));
const gemAt=([r,c])=>byId('board').children[r*COLS+c];

// ── PAINTING HELPERS ─────────────────────────────────
function paintGlow(pen,x,y,size,color,strength=1){
  if(strength<=0||size<=0)return;
  pen.globalAlpha=Math.min(1,strength);
  pen.drawImage(glowSpot(color),x-size,y-size,size*2,size*2);
}
function paintRing(pen,x,y,size,width,color,strength=1,flat=1){
  if(strength<=0||size<=0)return;
  pen.globalAlpha=Math.min(1,strength);
  pen.strokeStyle=color;
  pen.lineWidth=width;
  pen.beginPath();
  pen.ellipse(x,y,size,size*flat,0,0,ROUND);
  pen.stroke();
}
// A glowing line: wide and colored below, thin and white on top.
function paintBeam(pen,points,width,color,strength=1){
  if(strength<=0||points.length<2)return;
  pen.lineCap=pen.lineJoin='round';
  pen.beginPath();
  points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));
  for(const [wide,tone,share] of [[2.6,color,.3],[1.3,color,.8],[.5,'#fff',1]]){
    pen.globalAlpha=Math.min(1,strength*share);
    pen.strokeStyle=tone;
    pen.lineWidth=width*wide;
    pen.stroke();
  }
}
// Bits that fly off a place and fall. `born` is the time they start.
const makeBits=(count,[r,c],{speed=5,up=4,size=.12,born=0,last=600}={})=>makeMany(count,()=>{
  const angle=Math.random()*ROUND,force=speed*(.35+Math.random()*.65);
  return {x:c,y:r,dx:Math.cos(angle)*force,dy:Math.sin(angle)*force*.7-up*Math.random(),size:size*(.6+Math.random()*.8),born,last:last*(.6+Math.random()*.4),turn:Math.random()*ROUND,spin:spread(16)};
});
function paintBits(pen,bits,ms,color,{pull=14,shape='glow'}={}){
  for(const bit of bits){
    const t=(ms-bit.born)/bit.last;
    if(t<0||t>=1)continue;
    const age=(ms-bit.born)/1000,x=bit.x+bit.dx*age,y=bit.y+bit.dy*age+pull*age*age/2;
    const tone=Array.isArray(color)?color[bits.indexOf(bit)%color.length]:color;
    if(shape==='glow'){paintGlow(pen,x,y,bit.size*2.2,tone,1-t);paintGlow(pen,x,y,bit.size*.8,'#ffffff',1-t);continue;}
    pen.globalAlpha=Math.min(1,(1-t)*2.5);
    pen.fillStyle=tone;
    pen.save();
    pen.translate(x,y);
    pen.beginPath();
    if(shape==='drop')pen.arc(0,0,bit.size*(1-t*.4),0,ROUND);
    else{
      // A chip of stone with one flat side.
      pen.rotate(bit.turn+bit.spin*age);
      const s=bit.size;
      pen.moveTo(-s,-s*.5);pen.lineTo(s*.2,-s);pen.lineTo(s,0);pen.lineTo(s*.3,s*.9);pen.lineTo(-s*.8,s*.6);
    }
    pen.fill();
    pen.restore();
  }
}
// A zigzag from one place to another, the same each time for the same list of numbers.
const zigzag=([x1,y1],[x2,y2],jumps,wide)=>jumps.map((jump,i)=>{
  const t=i/(jumps.length-1),side=i&&i<jumps.length-1?jump*wide:0;
  return [mixOf(x1,x2,t)+side,mixOf(y1,y2,t)+side*.25];
});
// The first part of a line, from 0 to 1.
function partOfLine(points,t){
  const at=t*(points.length-1),whole=Math.floor(at);
  if(t>=1)return points;
  const [a,b]=[points[whole],points[whole+1]];
  return [...points.slice(0,whole+1),[mixOf(a[0],b[0],at-whole),mixOf(a[1],b[1],at-whole)]];
}
const curve=([x1,y1],[x2,y2],bend,steps=14)=>Array.from({length:steps+1},(_,i)=>{
  const t=i/steps,lift=Math.sin(Math.PI*t)*bend;
  return [mixOf(x1,x2,t)+lift*(y2-y1)*.3,mixOf(y1,y2,t)-lift*(x2-x1)*.3];
});
function shakeBoard(push,time=260){
  if(preferences.shake)byId('board').animate([{transform:'none'},{transform:`translate(${push*.3}px,${push}px)`},{transform:`translate(${-push*.5}px,${-push*.5}px)`},
    {transform:`translate(${push*.25}px,${push*.3}px)`},{transform:'none'}],{duration:time});
}
const flashScene=(cell,color,power=1,sparks=12)=>{
  const point=centerOf(gemAt(cell));
  if(!point)return;
  lightScene(point,color,power);
  shedSparks([point],color,sparks);
};

// ── THE CANVAS ───────────────────────────────────────
let actingUntil=0;   // while a power acts, its own picture replaces the lights from the hand
const powerActs=()=>performance.now()<actingUntil;

function powerEffect(id,{cells=[],color}={}){
  const look=POWER_LOOKS[id];
  if(!look||calmScreen()||!byId('board')?.children.length)return 0;
  const button=byId('bp-'+id);
  glowBox(button,look.glow);
  const first=centerOf(gemAt([0,0])),pitch=centerOf(gemAt([0,1])).x-first.x;
  const show={cells,color:GLOW[color]||look.glow,pitch,...look.plan?.({cells,color})};
  look.start?.(show);
  const canvas=document.createElement('canvas');
  const wide=COLS-1+STAGE_ROOM.left+STAGE_ROOM.right,high=ROWS-1+STAGE_ROOM.top+STAGE_ROOM.bottom;
  const sharp=Math.min(pitch*Math.min(2,(devicePixelRatio||1)*uiScale),STAGE_PIXELS/Math.max(wide,high));
  canvas.width=Math.ceil(wide*sharp);
  canvas.height=Math.ceil(high*sharp);
  canvas.className='fx power-stage';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{left:first.x-STAGE_ROOM.left*pitch+'px',top:first.y-STAGE_ROOM.top*pitch+'px',width:wide*pitch+'px',height:high*pitch+'px'});
  document.body.append(canvas);
  const pen=canvas.getContext('2d'),began=performance.now();
  actingUntil=began+look.life;
  const frame=now=>{
    const ms=Math.max(0,now-began);
    if(ms>=look.life||!fightShown()){canvas.remove();return;}
    requestAnimationFrame(frame);
    pen.setTransform(1,0,0,1,0,0);
    pen.globalAlpha=1;
    pen.globalCompositeOperation='source-over';
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.setTransform(sharp,0,0,sharp,STAGE_ROOM.left*sharp,STAGE_ROOM.top*sharp);
    look.draw(pen,ms,show);
  };
  requestAnimationFrame(frame);
  return look.hit||0;
}

// A gem jumps off the board, turns over and falls out of sight.
function popGem(cell,pitch){
  const gem=gemAt(cell),from=centerOf(gem);
  if(!from)return;
  const copy=gem.cloneNode(true),side=cell[1]<COLS/2?-1:1;
  copy.removeAttribute('id');
  copy.className='gem';
  copy.style.setProperty('--gs',gem.offsetWidth+'px');
  gem.style.visibility='hidden';
  const drop=viewHeight()-from.y+pitch*2,across=side*pitch*(2.2+Math.random()*1.4);
  const frames=[];
  for(let i=0;i<=12;i++){
    const t=i/12,up=-pitch*9*t+(drop+pitch*9)*t*t;   // thrown up, then pulled down
    frames.push({transform:`translate(-50%,-50%) translate(${across*t}px,${up}px) scale(${1+.45*thereAndBack(Math.min(1,t*1.6))}) rotate(${side*430*t}deg)`,opacity:1});
  }
  const time=Math.max(800,Math.min(1250,650+drop*.6));
  spark('gem-pop',from,{},frames,{duration:time,easing:'linear'}).append(copy);
}

// ── THE POWERS ───────────────────────────────────────
// A power that repaints gems. Each chosen gem gets its own little show, one after the other.
const LANDS=SPOT_TIME;
const eachGem=(cells,gap,make)=>cells.map(([r,c],i)=>({r,c,at:LANDS-120+(i-(cells.length-1)/2)*gap,...make?.(r,c,i)}));

const POWER_LOOKS={
  // The gem rises, slams down through the column and knocks the last gem off the board.
  gravity:{life:1250,hit:660,glow:'#a06bff',
    plan:({cells})=>({bits:makeBits(26,cells.at(-1),{speed:8,up:7,born:470,last:620}),
      dust:makeMany(20,()=>({angle:Math.random()*ROUND,far:1.2+Math.random()*1.3,wait:Math.random()*120}))}),
    start({cells,pitch}){
      const gem=gemAt(cells[0]),down=(cells.length-1)*pitch;
      gem.style.zIndex=9;
      gem.animate([
        {transform:'none',filter:'none',easing:'ease-out'},
        {transform:`translateY(${-pitch*.5}px) scale(1.35)`,filter:'brightness(1.7)',offset:.36},
        {transform:`translateY(${-pitch*.58}px) scale(1.38)`,filter:'brightness(1.9)',offset:.46,easing:'cubic-bezier(.7,0,1,.6)'},
        {transform:`translateY(${down}px) scale(.95,1.35)`,filter:'brightness(1.9)',offset:.71,easing:'ease-out'},
        {transform:`translateY(${down}px) scale(1.4,.68)`,filter:'brightness(2.4)',offset:.78},
        {transform:`translateY(${down}px) scale(.94,1.08)`,filter:'brightness(1.3)',offset:.9},
        {transform:`translateY(${down}px)`,filter:'none'}
      ],{duration:660,fill:'forwards'});
      // The gems it rides over duck out of the way for a moment.
      cells.slice(1,-1).forEach((cell,i)=>gemAt(cell).animate([{transform:'none'},{transform:'scale(1.25,.5)',filter:'brightness(.6)',offset:.3},{transform:'scale(.92,1.1)',offset:.65},{transform:'none'}],
        {duration:300,delay:340+120*(i+1)/cells.length}));
      setTimeout(()=>{
        popGem(cells.at(-1),pitch);
        shakeBoard(8,300);
        flashScene(cells.at(-1),'#a06bff',1.3,18);
        playSound('bomb');
      },470);
    },
    draw(pen,ms,{cells,bits,dust}){
      const [[r,c],[to]]=[cells[0],cells.at(-1)],rise=partOf(ms,0,300),fall=slowStart(partOf(ms,300,470)),after=partOf(ms,470,1250);
      pen.globalCompositeOperation='lighter';
      if(ms<470){
        // Weight gathers around the gem.
        for(let i=0;i<3;i++){const t=(rise*1.6+i/3)%1;paintRing(pen,c,r-.5*rise,1.9*(1-t)+.35,.07,'#c9a4ff',t*rise*(1-fall));}
        paintGlow(pen,c,mixOf(r-.5*rise,to,fall),1.5,'#a06bff',rise);
        for(const {angle,far,wait} of dust){
          const t=partOf(ms,wait,wait+240);
          if(t<1)paintGlow(pen,c+Math.cos(angle)*far*(1-t),r-.4+Math.sin(angle)*far*(1-t),.16,'#dcc2ff',t);
        }
      }
      if(fall>0)paintBeam(pen,[[c,r-.6],[c,mixOf(r-.5,to,fall)]],.34*(1-partOf(ms,470,760)),'#a06bff',1-partOf(ms,470,760));
      if(!after)return;
      const wave=slowEnd(after);
      paintGlow(pen,c,to,2.6,'#a06bff',1-after*2.2);
      paintGlow(pen,c,to,1.2,'#ffffff',1-after*4);
      paintRing(pen,c,to+.3,.4+wave*3.6,.2*(1-after),'#e2cfff',1-after*1.3,.38);
      paintRing(pen,c,to+.3,.2+wave*2.3,.12*(1-after),'#a06bff',1-after*1.3,.38);
      paintBits(pen,bits,ms,['#a06bff','#dcc2ff','#7a4dff'],{pull:20});
    }},

  // A heavy hammer swings down and the stone flies apart.
  smash:{life:1150,hit:400,glow:'#ffc46b',
    plan:({cells})=>({chips:makeBits(20,cells[0],{speed:7,up:8,size:.26,born:400,last:700}),bits:makeBits(14,cells[0],{speed:7,up:4,born:400,last:420}),
      cracks:makeMany(8,i=>({angle:i/fewer(8)*ROUND+spread(.5),far:.9+Math.random()*.8,bend:spread(.5)}))}),
    start({cells}){
      const stone=gemAt(cells[0]);
      stone.animate([{transform:'none'},{transform:'scale(1.05)',offset:.8},{transform:'scale(1.3,.6)',filter:'brightness(2.5)'}],{duration:410});
      setTimeout(()=>{shakeBoard(10,300);flashScene(cells[0],'#ffc46b',1,12);},400);
    },
    draw(pen,ms,{cells:[[r,c]],chips,bits,cracks}){
      const swing=partOf(ms,0,400),after=partOf(ms,400,1150);
      if(after<.45){
        // Pulled back first, then down hard. The head lands on the stone.
        const back=slowEnd(partOf(swing,0,.5)),down=slowStart(partOf(swing,.5,1));
        const tilt=mixOf(mixOf(.5,1.5,back),-.06,down)+(after?.1*Math.sin(after*25)*(1-after*2):0);
        pen.save();
        pen.globalAlpha=Math.min(1,swing*5)*(1-partOf(after,.25,.45));
        pen.translate(c+2.1,r-.25);
        pen.rotate(tilt);
        const wood=pen.createLinearGradient(0,-.13,0,.13);
        wood.addColorStop(0,'#c98a4a');wood.addColorStop(1,'#5f3517');
        pen.fillStyle=wood;
        pen.fillRect(-2.1,-.13,2.5,.26);
        const iron=pen.createLinearGradient(-2.6,0,-1.6,0);
        iron.addColorStop(0,'#8e9bb5');iron.addColorStop(.4,'#f1f5ff');iron.addColorStop(1,'#566079');
        pen.fillStyle=iron;
        pen.strokeStyle='#1b2133';
        pen.lineWidth=.07;
        pen.beginPath();
        pen.roundRect(-2.55,-.78,.98,1.5,.14);
        pen.fill();pen.stroke();
        pen.fillStyle='#e0ab4b';
        pen.fillRect(-2.55,-.5,.98,.12);pen.fillRect(-2.55,.3,.98,.12);
        pen.restore();
      }
      if(!after)return;
      paintBits(pen,chips,ms,['#8b93a8','#5d6478','#b5bccd'],{pull:26,shape:'chip'});
      pen.globalCompositeOperation='lighter';
      paintGlow(pen,c,r,2,'#ffc46b',1-after*3.5);
      paintGlow(pen,c,r,1,'#ffffff',1-after*5);
      paintRing(pen,c,r,.4+slowEnd(after)*2.1,.14*(1-after),'#ffe2a8',1-after*1.6);
      for(const {angle,far,bend} of cracks){
        const reach=far*slowEnd(partOf(after,0,.15));
        paintBeam(pen,[[c,r],[c+Math.cos(angle+bend)*reach*.55,r+Math.sin(angle+bend)*reach*.55],[c+Math.cos(angle)*reach,r+Math.sin(angle)*reach]],.05,'#ffb84d',1-after*2);
      }
      paintBits(pen,bits,ms,'#ffc46b');
    }},

  // The two gems leap over each other in wide arcs.
  extend:{life:720,hit:400,glow:'#ff9f43',
    start({cells:[a,b],pitch}){
      const [dx,dy]=[(b[1]-a[1])*pitch,(b[0]-a[0])*pitch];
      [[a,1],[b,-1]].forEach(([cell,way])=>{
        const gem=gemAt(cell),frames=[];
        for(let i=0;i<=10;i++){
          const t=i/10,ease=t*t*(3-2*t),lift=thereAndBack(ease)*.35;
          frames.push({transform:`translate(${way*(dx*ease-dy*lift)}px,${way*(dy*ease+dx*lift)}px) scale(${1+.4*thereAndBack(ease)}) rotate(${way*360*ease}deg)`,filter:`brightness(${1+.7*thereAndBack(ease)})`});
        }
        gem.style.zIndex=9;
        gem.animate(frames,{duration:400,fill:'forwards'});
      });
      setTimeout(()=>{flashScene(a,'#ff9f43',.6,5);flashScene(b,'#ff9f43',.6,5);},380);
    },
    draw(pen,ms,{cells:[a,b]}){
      pen.globalCompositeOperation='lighter';
      const go=partOf(ms,0,400),ease=go*go*(3-2*go),fade=1-partOf(ms,400,720);
      for(const [[r1,c1],[r2,c2],color] of [[a,b,'#ff9f43'],[b,a,'#5ad1ff']]){
        // The same arc as the gem above.
        const arc=Array.from({length:17},(_,i)=>{const t=i/16,lift=thereAndBack(t)*.35;return [c1+(c2-c1)*t-(r2-r1)*lift,r1+(r2-r1)*t+(c2-c1)*lift];});
        const line=partOfLine(arc,ease);
        paintBeam(pen,line,.16*fade,color,fade*.9);
        paintGlow(pen,...line.at(-1),1,color,fade);
        const done=partOf(ms,370,720);
        if(done)paintRing(pen,c2,r2,.4+slowEnd(done)*1.1,.13*(1-done),color,1-done);
      }
    }},

  // A fat drop of paint falls on the gem and splashes.
  recolor:{life:1250,glow:'#ffffff',
    plan:({cells})=>({bits:makeBits(20,cells[0],{speed:6,up:6,size:.15,born:LANDS-70,last:620}),
      blob:makeMany(18,()=>.72+Math.random()*.55)}),
    start:({cells,color})=>{setTimeout(()=>flashScene(cells[0],color,.9,10),LANDS-70);},
    draw(pen,ms,{cells:[[r,c]],color,bits,blob}){
      const lands=LANDS-70,fall=slowStart(partOf(ms,60,lands)),after=partOf(ms,lands,1250);
      if(!after){
        const y=mixOf(-2.3,r,fall),long=.45+fall*.5;
        pen.globalAlpha=partOf(ms,0,120);
        pen.fillStyle=color;
        pen.beginPath();
        pen.moveTo(c,y-long*1.5);
        pen.bezierCurveTo(c+.1,y-long*.7,c+.42,y-.3,c+.42,y);
        pen.arc(c,y,.42,0,Math.PI);
        pen.bezierCurveTo(c-.42,y-.3,c-.1,y-long*.7,c,y-long*1.5);
        pen.fill();
        pen.globalAlpha*=.75;
        pen.fillStyle='#fff';
        pen.beginPath();pen.ellipse(c-.15,y-.08,.08,.15,.4,0,ROUND);pen.fill();
        return;
      }
      // The splash: an uneven blot that spreads, and runs down while it fades.
      const size=1.15*slowEnd(partOf(after,0,.22)),fade=1-partOf(after,.3,.75);
      if(fade>0){
        pen.globalAlpha=fade*.92;
        pen.fillStyle=color;
        pen.beginPath();
        blob.forEach((reach,i)=>{
          const angle=i/blob.length*ROUND,next=(i+.5)/blob.length*ROUND,far=size*reach;
          const [x,y]=[c+Math.cos(angle)*far,r+Math.sin(angle)*far+Math.max(0,Math.sin(angle))*after*.7];
          if(!i)pen.moveTo(x,y);
          const after2=blob[(i+1)%blob.length]*size,end=(i+1)/blob.length*ROUND;
          pen.quadraticCurveTo(c+Math.cos(next)*size*.62,r+Math.sin(next)*size*.62,c+Math.cos(end)*after2,r+Math.sin(end)*after2+Math.max(0,Math.sin(end))*after*.7);
        });
        pen.fill();
      }
      paintBits(pen,bits,ms,color,{pull:22,shape:'drop'});
      pen.globalCompositeOperation='lighter';
      paintRing(pen,c,r,.5+slowEnd(after)*1.5,.1*(1-after),color,1-after*1.5);
    }},

  // A needle goes in, and the color runs through veins to the other gems.
  inject:{life:1200,glow:'#7dffb0',
    plan:({cells})=>({veins:cells.slice(1).map(([r,c])=>curve([cells[0][1],cells[0][0]],[c,r],spread(2.4))),
      bits:cells.flatMap((cell,i)=>makeBits(8,cell,{speed:3.5,up:3,size:.11,born:LANDS+i*60,last:500}))}),
    start:({cells,color})=>{setTimeout(()=>flashScene(cells[0],color,.9,8),LANDS);},
    draw(pen,ms,{cells,color,veins,bits}){
      const [[r,c]]=cells,enter=slowEnd(partOf(ms,0,170)),press=partOf(ms,170,LANDS-60),leave=slowStart(partOf(ms,LANDS,LANDS+260));
      pen.globalCompositeOperation='lighter';
      paintGlow(pen,c,r,1.2*press,color,press*(1-partOf(ms,800,1200)));
      const run=partOf(ms,230,LANDS),fade=1-partOf(ms,700,1100);
      for(const vein of veins){
        if(run)paintBeam(pen,partOfLine(vein,run),.11*fade,color,fade);
        if(run&&run<1)paintGlow(pen,...partOfLine(vein,run).at(-1),.6,color);
      }
      cells.forEach(([y,x],i)=>{
        const t=partOf(ms,LANDS-40+i*60,LANDS+440+i*60);
        if(t&&t<1)paintRing(pen,x,y,.35+slowEnd(t)*.9,.14*(1-t),color,1-t);
      });
      paintBits(pen,bits,ms,color,{pull:-5});   // bubbles rise
      if(leave>=1)return;
      pen.globalCompositeOperation='source-over';
      pen.save();
      pen.globalAlpha=enter*(1-leave);
      pen.translate(c+(1-enter+leave*.8)*1.5,r-(1-enter+leave*.8)*1.5);
      pen.rotate(-Math.PI/4);
      pen.fillStyle='#dfe8f5';
      pen.fillRect(0,-.035,.75,.07);
      pen.fillStyle='#26334fdd';
      pen.strokeStyle='#e9f1ff';
      pen.lineWidth=.06;
      pen.beginPath();pen.roundRect(.75,-.26,1.5,.52,.1);pen.fill();
      pen.fillStyle=color;
      const full=1.3*(1-press);
      pen.fillRect(.83,-.19,full,.38);
      pen.stroke();
      pen.fillStyle='#e9f1ff';
      pen.fillRect(.83+full,-.2,.09,.4);
      pen.fillRect(.9+full,-.05,1.35,.1);
      pen.fillRect(2.22+full,-.28,.1,.56);
      pen.fillRect(2.2,-.36,.1,.72);
      pen.restore();
    }},

  // All gems of the color are torn loose, whirl to the middle and burst there.
  delete:{life:1500,hit:820,glow:'#ffce43',
    plan:({cells})=>({middle:[(ROWS-1)/2,(COLS-1)/2],tones:cells.map(([r,c])=>GLOW[baseGem(board[r][c])]||'#ffce43'),
      bits:makeBits(46,[(ROWS-1)/2,(COLS-1)/2],{speed:13,up:4,size:.16,born:800,last:680})}),
    start({cells,pitch,middle:[my,mx],tones}){
      for(const [i,cell] of cells.entries()){
        const gem=gemAt(cell),[r,c]=cell,frames=[{transform:'none',filter:'none'},
          {transform:`translate(${spread(6)}px,${spread(6)}px) scale(1.15)`,filter:'brightness(1.5)',offset:.1},
          {transform:`translate(${spread(8)}px,${spread(8)}px) scale(1.2)`,filter:'brightness(1.7)',offset:.25}];
        const far=Math.hypot(r-my,c-mx),angle=Math.atan2(r-my,c-mx);
        for(let n=1;n<=7;n++){
          const t=n/7,out=far*(1-slowStart(t)),turn=angle+t*t*3.4;
          frames.push({transform:`translate(${(mx+Math.cos(turn)*out-c)*pitch}px,${(my+Math.sin(turn)*out-r)*pitch}px) scale(${1.2-t*.85}) rotate(${t*300}deg)`,filter:`brightness(${1.7+t})`,offset:.25+t*.75});
        }
        gem.style.zIndex=9;
        gem.animate(frames,{duration:800-i%5*12,fill:'forwards'});
      }
      setTimeout(()=>{shakeBoard(12,380);flashScene([Math.floor(my),Math.floor(mx)],tones[0]||'#ffce43',1.6,40);},800);
    },
    draw(pen,ms,{middle:[my,mx],tones,bits}){
      pen.globalCompositeOperation='lighter';
      const color=tones[0]||'#ffce43',pull=partOf(ms,160,800),after=partOf(ms,800,1500);
      if(!after){
        paintGlow(pen,mx,my,1+pull*2,color,pull);
        for(let i=0;i<10;i++){
          const lag=(pull*1.5+i/10)%1,far=6.5*(1-lag),turn=i/10*ROUND+lag*3.4;
          const tail=Array.from({length:6},(_,n)=>{const out=far+n*.28,at=turn-n*.13;return [mx+Math.cos(at)*out,my+Math.sin(at)*out];});
          paintBeam(pen,tail,.07,tones[i%tones.length]||color,pull*lag*.9);
        }
        return;
      }
      const wave=slowEnd(after);
      paintGlow(pen,mx,my,7,color,1-after*1.8);
      paintGlow(pen,mx,my,3,'#ffffff',1-after*4);
      paintRing(pen,mx,my,.5+wave*7,.4*(1-after),color,1-after);
      paintRing(pen,mx,my,.3+wave*4.6,.22*(1-after),'#ffffff',1-after*1.4);
      paintBits(pen,bits,ms,tones.slice(0,4).concat('#fff3c4'),{pull:10});
    }},

  // A burning fuse runs in from the side. The bomb does the rest.
  detonate:{life:1000,hit:950,glow:'#ff7a2c',
    plan({cells:[[r,c]]}){
      const left=c<COLS/2,line=curve([left?-2.2:COLS+1.2,Math.min(ROWS-1,r+2.2)],[c,r],left?.9:-.9,22)
        .map(([x,y],i,all)=>[x,y+Math.sin(i*1.1)*.16*(1-i/all.length)]);
      return {line,sparks:makeMany(44,()=>({at:Math.random(),dx:spread(4),dy:-Math.random()*3.4,size:.07+Math.random()*.08,last:180+Math.random()*220}))};
    },
    start({cells}){setTimeout(()=>{if(gemAt(cells[0]))lightFuses(cells);},420);},
    draw(pen,ms,{line,sparks,cells:[[r,c]]}){
      const run=partOf(ms,0,420),rest=partOf(ms,420,1000);
      if(run<1){
        // The part that has not burned yet is still a dark cord.
        pen.globalAlpha=1;
        pen.strokeStyle='#d9b98a';
        pen.lineWidth=.1;
        pen.lineCap='round';
        pen.beginPath();
        line.slice(Math.floor(run*(line.length-1))).forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));
        pen.stroke();
      }
      pen.globalCompositeOperation='lighter';
      const [x,y]=run<1?partOfLine(line,run).at(-1):[c,r];
      paintGlow(pen,x,y,run<1?1:.8+rest*1.5,'#ff7a2c',run<1?1:.4+.5*Math.abs(Math.sin(rest*20)));
      paintGlow(pen,x,y,.34,'#ffffff',1-rest);
      for(const {at,dx,dy,size,last} of sparks){
        const t=(ms-at*420)/last;
        if(t<0||t>=1)continue;
        const [px,py]=partOfLine(line,at).at(-1);
        paintGlow(pen,px+dx*t*.3,py+dy*t*.3+t*t*.7,size*2,'#ffc04a',1-t);
      }
    }},

  // Three claws tear across the board, and every red gem beats like a heart.
  rage:{life:1150,glow:'#ff3b2e',
    plan(){
      const red=board.flatMap((row,r)=>row.flatMap((gem,c)=>baseGem(gem)==='R'?[[r,c]]:[]));
      return {red,embers:makeMany(40,i=>{const [r,c]=red[i%red.length]||[ROWS-1,i%COLS];return {x:c+spread(.7),y:r,rise:1.5+Math.random()*2.5,sway:Math.random()*ROUND,at:200+Math.random()*400,last:400+Math.random()*250,size:.09+Math.random()*.1};})};
    },
    start({red}){
      for(const cell of red)gemAt(cell).animate([{transform:'none',filter:'none'},{transform:'scale(1.3)',filter:'brightness(1.8) drop-shadow(0 0 5px #ff3b2e)',offset:.14},{transform:'scale(.97)',offset:.34},
        {transform:'scale(1.22)',filter:'brightness(1.6) drop-shadow(0 0 5px #ff3b2e)',offset:.5},{transform:'none',filter:'none'}],{duration:950,delay:160});
      shakeBoard(7,320);
      flashScene([Math.floor(ROWS/2),Math.floor(COLS/2)],'#ff3b2e',1.5,24);
    },
    draw(pen,ms,{embers}){
      pen.globalCompositeOperation='lighter';
      // The board breathes red from its edges.
      const beat=Math.max(thereAndBack(partOf(ms,100,480)),.8*thereAndBack(partOf(ms,480,1000)));
      for(const [x,y] of [[1,1],[COLS-2,1],[1,ROWS-2],[COLS-2,ROWS-2]])paintGlow(pen,x,y,3.4,'#ff2a1e',beat*.6);
      for(let i=0;i<3;i++){
        const go=partOf(ms,i*55,i*55+190),fade=1-partOf(ms,260+i*55,700);
        if(!go||fade<=0)continue;
        const top=(COLS-1)/2+1.6+(i-1)*2,end=top-3.6;
        // A wide red wound with a thin hot middle.
        for(const [tone,share,blend] of [['#c20d12',1,'source-over'],['#ff4a2c',.62,'source-over'],['#ffe3b8',.2,'lighter']]){
          const edge=[[],[]];
          for(let n=0;n<=12;n++){
            const t=n/12*slowEnd(go),y=mixOf(ROWS*.12,ROWS*.84,t),x=mixOf(top,end,t)-Math.sin(t*Math.PI)*.9,wide=.32*share*thereAndBack(n/12)*fade;
            edge[0].push([x-wide,y]);edge[1].unshift([x+wide,y]);
          }
          pen.globalCompositeOperation=blend;
          pen.globalAlpha=fade;
          pen.fillStyle=tone;
          pen.beginPath();
          [...edge[0],...edge[1]].forEach(([x,y],n)=>n?pen.lineTo(x,y):pen.moveTo(x,y));
          pen.fill();
        }
      }
      pen.globalCompositeOperation='lighter';
      for(const {x,y,rise,sway,at,last,size} of embers){
        const t=(ms-at)/last;
        if(t>0&&t<1)paintGlow(pen,x+Math.sin(sway+t*6)*.25,y-rise*t,size*2.2,t<.4?'#ffb04a':'#ff4a1e',1-t);
      }
    }},

  // Drops of blood fall and splash on each gem.
  blood:{life:1250,glow:'#ff2f3d',
    plan:({cells})=>({drops:eachGem(cells,45,(r,c,i)=>({bits:makeBits(12,[r,c],{speed:3.5,up:5,size:.12,born:LANDS-120+(i-(cells.length-1)/2)*45,last:520})}))}),
    draw(pen,ms,{drops}){
      for(const {r,c,at,bits} of drops){
        const fall=slowStart(partOf(ms,at-330,at)),after=partOf(ms,at,at+520);
        if(fall&&!after){
          const y=r-3.4*(1-fall);
          pen.globalAlpha=Math.min(1,fall*12);
          pen.fillStyle='#d3122a';
          pen.beginPath();pen.moveTo(c,y-.95);pen.quadraticCurveTo(c+.34,y-.15,c+.3,y+.05);pen.arc(c,y+.05,.3,0,Math.PI);pen.quadraticCurveTo(c-.34,y-.15,c,y-.95);pen.fill();
          pen.fillStyle='#ff9aa6';
          pen.beginPath();pen.ellipse(c-.1,y,.06,.11,.3,0,ROUND);pen.fill();
        }
        if(!after)continue;
        paintBits(pen,bits,ms,['#d3122a','#ff4355','#8f0a1c'],{pull:24,shape:'drop'});
        pen.globalCompositeOperation='lighter';
        paintGlow(pen,c,r,1.2,'#ff2f3d',(1-after)*.9);
        paintRing(pen,c,r+.15,.3+slowEnd(after)*.9,.12*(1-after),'#ff6573',1-after,.5);
        pen.globalCompositeOperation='source-over';
      }
    }},

  // Thorny vines climb up from the bottom of the board.
  thorn:{life:1350,glow:'#4bffa5',
    plan:({cells})=>({vines:eachGem(cells,40,(r,c)=>{
      const sway=.3+Math.random()*.3,turn=Math.random()*ROUND,start=ROWS+.6,steps=Math.max(6,Math.ceil((start-r)*3));
      return {line:Array.from({length:steps+1},(_,i)=>{const t=i/steps;return [c+Math.sin(turn+t*(start-r)*1.1)*sway*(1-t),mixOf(start,r,t)];}),
        bits:makeBits(7,[r,c],{speed:3,up:2.5,size:.1,born:LANDS-80,last:600})};
    })}),
    draw(pen,ms,{vines}){
      const fade=1-partOf(ms,820,1300);
      for(const {r,c,at,line,bits} of vines){
        const grown=slowEnd(partOf(ms,at-360,at)),part=grown&&partOfLine(line,grown);
        if(!part||part.length<2)continue;
        pen.lineCap=pen.lineJoin='round';
        for(const [width,tone] of [[.24,'#0d3a1c'],[.15,'#2f9a4c'],[.05,'#a6f5b0']]){
          pen.globalAlpha=fade;
          pen.strokeStyle=tone;
          pen.lineWidth=width;
          pen.beginPath();part.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.stroke();
        }
        pen.fillStyle='#d8ffd0';
        part.forEach(([x,y],i)=>{
          if(i%2||!i)return;
          const side=i%4?1:-1;
          pen.beginPath();pen.moveTo(x+side*.05,y-.1);pen.lineTo(x+side*.34,y-.16);pen.lineTo(x+side*.05,y+.08);pen.fill();
        });
        // A ring of thorns closes around the gem.
        const close=partOf(ms,at-40,at+160);
        if(close){
          const size=.62+.5*(1-slowEnd(close));
          for(let i=0;i<8;i++){
            const angle=i/8*ROUND+close,x=c+Math.cos(angle)*size,y=r+Math.sin(angle)*size;
            pen.globalAlpha=fade*close;
            pen.beginPath();pen.moveTo(x+Math.cos(angle)*.3,y+Math.sin(angle)*.3);pen.lineTo(x+Math.cos(angle+1.6)*.1,y+Math.sin(angle+1.6)*.1);pen.lineTo(x+Math.cos(angle-1.6)*.1,y+Math.sin(angle-1.6)*.1);pen.fill();
          }
        }
        pen.globalCompositeOperation='lighter';
        paintGlow(pen,c,r,1.2,'#4bffa5',thereAndBack(partOf(ms,at-60,at+500)));
        paintBits(pen,bits,ms,['#ff8fc2','#4bffa5'],{pull:5});
        pen.globalCompositeOperation='source-over';
      }
    }},

  // A dark hole opens over each gem, swallows light and snaps shut.
  void:{life:1250,glow:'#a24dff',
    plan:({cells})=>({holes:eachGem(cells,35,()=>({turn:Math.random()*ROUND}))}),
    draw(pen,ms,{holes}){
      for(const {r,c,at,turn} of holes){
        const open=slowEnd(partOf(ms,at-360,at-60)),shut=slowStart(partOf(ms,at,at+150)),after=partOf(ms,at+130,at+620),size=.72*open*(1-shut);
        pen.globalCompositeOperation='lighter';
        if(open&&!after){
          paintGlow(pen,c,r,size*2.7,'#8a35ff',1);
          for(let i=0;i<7;i++){
            const t=(ms/420+i/7)%1,far=.5+1.4*(1-t),angle=turn+i/7*ROUND+t*3;
            const tail=Array.from({length:5},(_,n)=>{const out=far+n*.12,a=angle-n*.2;return [c+Math.cos(a)*out*open,r+Math.sin(a)*out*open*.8];});
            paintBeam(pen,tail,.055,'#c58bff',t*(1-shut));
          }
          pen.globalCompositeOperation='source-over';
          pen.globalAlpha=1;
          const dark=pen.createRadialGradient(c,r,0,c,r,Math.max(.01,size));
          dark.addColorStop(0,'#05010c');dark.addColorStop(.72,'#14042b');dark.addColorStop(1,'#14042b00');
          pen.fillStyle=dark;
          pen.beginPath();pen.arc(c,r,size,0,ROUND);pen.fill();
          pen.globalCompositeOperation='lighter';
          paintRing(pen,c,r,size*.86,.07,'#e6c8ff',open*(1-shut));
        }
        if(after&&after<1){
          paintGlow(pen,c,r,1.7,'#a24dff',1-after*1.4);
          paintGlow(pen,c,r,.7,'#ffffff',1-after*3);
          paintRing(pen,c,r,.2+slowEnd(after)*1.4,.13*(1-after),'#d9b0ff',1-after);
        }
      }
      pen.globalCompositeOperation='source-over';
    }},

  // Golden light falls on each gem, and coins spin out of it.
  jewel:{life:1350,glow:'#ffce43',
    plan:({cells})=>({rays:eachGem(cells,50,(r,c,i)=>({coins:makeBits(7,[r,c],{speed:3.4,up:8,size:.2,born:LANDS-120+(i-(cells.length-1)/2)*50,last:720})}))}),
    draw(pen,ms,{rays}){
      for(const {r,c,at,coins} of rays){
        const shine=slowEnd(partOf(ms,at-300,at-40))*(1-partOf(ms,at+220,at+560)),after=partOf(ms,at,at+620);
        pen.globalCompositeOperation='lighter';
        if(shine){
          const light=pen.createLinearGradient(0,-2.8,0,r+.5);
          light.addColorStop(0,'#ffce4300');light.addColorStop(.5,'#ffce4366');light.addColorStop(1,'#fff0b0cc');
          pen.globalAlpha=shine*.5;
          pen.fillStyle=light;
          pen.beginPath();pen.moveTo(c-.16,-2.8);pen.lineTo(c+.16,-2.8);pen.lineTo(c+.56,r+.5);pen.lineTo(c-.56,r+.5);pen.fill();
          paintGlow(pen,c,r,1.3,'#ffce43',shine*.8);
        }
        if(!after||after>=1)continue;
        // A star that turns on the gem, and coins that show their edge as they spin.
        const star=thereAndBack(after)*1.15;
        for(const angle of [after*1.2,after*1.2+Math.PI/2])
          paintBeam(pen,[[c-Math.cos(angle)*star,r-Math.sin(angle)*star],[c+Math.cos(angle)*star,r+Math.sin(angle)*star]],.05,'#ffe28a',1-after);
        pen.globalCompositeOperation='source-over';
        for(const coin of coins){
          const t=(ms-coin.born)/coin.last;
          if(t<0||t>=1)continue;
          const age=(ms-coin.born)/1000,x=coin.x+coin.dx*age,y=coin.y+coin.dy*age+11*age*age,turn=Math.abs(Math.cos(coin.turn+age*14));
          pen.globalAlpha=Math.min(1,(1-t)*3);
          pen.fillStyle=turn>.5?'#ffd34d':'#c98a1a';
          pen.strokeStyle='#7c4d08';
          pen.lineWidth=.035;
          pen.beginPath();pen.ellipse(x,y,Math.max(.03,coin.size*turn),coin.size,0,0,ROUND);pen.fill();pen.stroke();
        }
      }
    }},

  // A white ray enters a prism over the board and leaves it in every color.
  prism:{life:1250,glow:'#ffffff',
    plan:({cells})=>({from:[(COLS-1)/2,-1.3],goals:eachGem(cells,50),bits:cells.flatMap(cell=>makeBits(12,cell,{speed:5,up:2,size:.11,born:LANDS-100,last:600}))}),
    draw(pen,ms,{from:[px,py],goals,bits}){
      const show=partOf(ms,0,160),fade=1-partOf(ms,760,1100),tones=['#ff5a5a','#ffb03c','#fff06a','#5dff8f','#4fb8ff','#b57bff'];
      pen.globalCompositeOperation='lighter';
      paintBeam(pen,[[-2.4,py-.9],[mixOf(-2.4,px,slowEnd(partOf(ms,40,220))),mixOf(py-.9,py,slowEnd(partOf(ms,40,220)))]],.09,'#ffffff',fade);
      for(const {r,c,at} of goals){
        const reach=slowEnd(partOf(ms,at-190,at));
        if(!reach)continue;
        const long=Math.hypot(c-px,r-py)||1,[nx,ny]=[-(r-py)/long,(c-px)/long];
        tones.forEach((tone,i)=>{
          const side=(i-2.5)*.13,[x,y]=[mixOf(px,c+nx*side,reach),mixOf(py,r+ny*side,reach)];
          pen.globalAlpha=fade*.85;
          pen.strokeStyle=tone;
          pen.lineWidth=.14;
          pen.lineCap='butt';
          pen.beginPath();pen.moveTo(px+nx*side*.2,py+ny*side*.2);pen.lineTo(x,y);pen.stroke();
        });
        const after=partOf(ms,at,at+560);
        if(after&&after<1)tones.forEach((tone,i)=>paintRing(pen,c,r,.25+slowEnd(after)*(1.2-i*.1),.07,tone,1-after));
      }
      paintBits(pen,bits,ms,tones,{pull:5});
      pen.globalCompositeOperation='source-over';
      pen.globalAlpha=show*fade;
      const glass=pen.createLinearGradient(px-.8,py-.7,px+.8,py+.6);
      glass.addColorStop(0,'#ffffffee');glass.addColorStop(.5,'#b9dcff88');glass.addColorStop(1,'#f4d6ffdd');
      pen.fillStyle=glass;
      pen.strokeStyle='#ffffff';
      pen.lineWidth=.07;
      pen.lineJoin='round';
      pen.beginPath();pen.moveTo(px,py-.95*show);pen.lineTo(px+.9*show,py+.6*show);pen.lineTo(px-.9*show,py+.6*show);pen.closePath();pen.fill();pen.stroke();
    }},

  // Clouds gather over the board and lightning strikes gem after gem.
  storm:{life:1300,glow:'#6fd6ff',
    plan:({cells})=>({puffs:makeMany(22,i=>({x:(i/fewer(22))*(COLS+1)-1+spread(.8),y:-1.3+spread(1),size:1.3+Math.random()*.9})),
      bolts:eachGem(cells,70,(r,c)=>({from:[c+spread(2.5),-1],shapes:[0,1].map(()=>Array.from({length:Math.max(5,Math.round(r*1.3)+4)},()=>spread(1))),
        bits:makeBits(9,[r,c],{speed:6,up:3,size:.1,born:0,last:380})}))}),
    start({cells,bolts}){bolts.forEach(({r,c,at})=>setTimeout(()=>{if(gemAt([r,c]))flashScene([r,c],'#6fd6ff',.9,3);},at));setTimeout(()=>shakeBoard(6,420),bolts[0]?.at);},
    draw(pen,ms,{puffs,bolts}){
      const gather=slowEnd(partOf(ms,0,300)),fade=1-partOf(ms,820,1300);
      const lit=Math.max(0,...bolts.map(({at})=>ms>=at?1-(ms-at)/160:0));
      for(const {x,y,size} of puffs)paintGlow(pen,x+(1-gather)*(x<COLS/2?-2:2),y,size,lit>.3?'#8fb8e8':'#3a4a70',gather*fade*.95);
      pen.globalCompositeOperation='lighter';
      for(const {r,c,at,from,shapes,bits} of bolts){
        const t=(ms-at)/300;
        if(t<0)continue;
        if(t<1){
          // It flickers between two shapes before it is gone.
          const line=zigzag(from,[c,r],shapes[Math.floor(t*4)%2],1.1);
          paintBeam(pen,line,.17*(1-t*.6),'#58c4ff',t>.25&&t<.4?.35:1-t*t);
          paintGlow(pen,c,r,1.8,'#58c4ff',1-t);
          paintGlow(pen,c,r,.8,'#ffffff',1-t*1.5);
        }
        paintBits(pen,bits,ms-at,'#bdeaff');
      }
    }}
};
