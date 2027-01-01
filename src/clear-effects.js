'use strict';

// A wave shares one small canvas. It never delays gravity or consumes game RNG.
function playClearEffects(groups, cascadeDepth=0){
  if(typeof window==='undefined'||!groups.length||document.documentElement.classList.contains('no-particles')||
      document.documentElement.classList.contains('reduce-motion')||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;

  sceneClear(groups,cascadeDepth);
  const grid=document.getElementById('board');
  const unit=grid.firstElementChild?.offsetWidth;
  if(!unit)return;
  const colors={R:'#ff6545',G:'#4bffa5',B:'#43cbff',P:'#cb83ff',Y:'#ffce43',N:'#c5f4ff',W:'#ff973a'};
  const waves=groups.map(({cells,color,shape})=>{
    const points=cells.map(([r,c])=>{
      const tile=grid.children[r*COLS+c];
      return {x:tile.offsetLeft+unit/2,y:tile.offsetTop+unit/2,r,c};
    });
    // Trace only actual connections. This outlines T, L and plus intersections
    // even when several shapes of different colors burst together.
    const trace=new Path2D();
    if(shape||isDeep(cascadeDepth)){
      const byCell=new Map(points.map(p=>[p.r*COLS+p.c,p]));
      for(const p of points){
        for(const next of [byCell.get((p.r+1)*COLS+p.c),p.c+1<COLS&&byCell.get(p.r*COLS+p.c+1)]){
          if(!next)continue;
          trace.moveTo(p.x,p.y);
          trace.lineTo(next.x,next.y);
        }
      }
    }
    return {points,color,glow:colors[color]||'#ffdeb0',shape,trace};
  });

  const points=waves.flatMap(w=>w.points);
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const margin=unit*1.55;
  const left=Math.max(0,Math.min(...xs)-margin),top=Math.max(0,Math.min(...ys)-margin);
  const width=Math.min(grid.clientWidth,Math.max(...xs)+margin)-left;
  const height=Math.min(grid.clientHeight,Math.max(...ys)+margin)-top;
  const canvas=document.createElement('canvas');
  const high=preferences.graphics==='high';
  const scale=Math.min(window.devicePixelRatio*uiScale,high?2:1);
  canvas.width=Math.ceil(width*scale);
  canvas.height=Math.ceil(height*scale);
  canvas.className='clear-effects';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.scale(scale,scale);
  ctx.translate(-left,-top);
  ctx.lineCap='round';
  grid.appendChild(canvas);

  const depth=Math.min(6,cascadeDepth);
  const density=Math.min(high?6+depth:3,Math.floor(135/points.length));
  const start=performance.now(),life=paced(CLEAR_TIME),deep=isDeep(cascadeDepth);
  function frame(time){
    if(!canvas.isConnected)return;
    const t=Math.max(0,(time-start)/life);
    if(t>=1){canvas.remove();return;}
    const spread=1-(1-t)**2;
    const pulse=Math.sin(Math.PI*t);
    ctx.clearRect(left,top,width,height);
    for(const {points,color,glow,shape,trace} of waves){
      if(shape||deep){
        ctx.globalAlpha=pulse*.7;
        ctx.strokeStyle=glow;
        ctx.lineWidth=unit*.22*pulse;
        ctx.stroke(trace);
        ctx.strokeStyle='#fff';
        ctx.lineWidth=unit*.07*pulse;
        ctx.stroke(trace);
      }
      for(const {x,y,r,c} of points){
        const radius=unit*(.43+.37*spread);
        const light=ctx.createRadialGradient(x,y,0,x,y,radius);
        light.addColorStop(0,'#fff');
        light.addColorStop(.36,glow+'ab');
        light.addColorStop(1,glow+'00');
        ctx.globalAlpha=pulse;
        ctx.fillStyle=light;
        ctx.fillRect(x-radius,y-radius,2*radius,2*radius);

        if(color==='B'||shape){
          ctx.globalAlpha=pulse*.85;
          ctx.lineWidth=unit*.035;
          ctx.strokeStyle=color==='B'?'#b8f4ff':glow;
          ctx.beginPath();
          ctx.arc(x,y,unit*(.14+spread*.59),0,Math.PI*2);
          ctx.stroke();
        }
        for(let i=0;i<density;i++){
          // Fixed phase per cell avoids a synchronized grid of identical sparks.
          const angle=(r*7+c*13+i)*2.4+(color==='P'?spread*1.4:0);
          const length=unit*spread*(.60+.2*(i%3)+depth*.06);
          const lift=color==='G'?-.42*unit*spread:unit*t*t*.19;
          const dx=Math.cos(angle)*length,dy=Math.sin(angle)*length+lift;
          const size=unit*pulse*(i%2?.047:.067);
          ctx.globalAlpha=Math.min(1,pulse*1.55);
          ctx.strokeStyle=glow;
          ctx.lineWidth=size*.73;
          ctx.beginPath();
          ctx.moveTo(x+dx*.68,y+dy*.68);
          ctx.lineTo(x+dx,y+dy);
          ctx.stroke();
          ctx.fillStyle=i%2?glow:'#fff';
          ctx.save();
          ctx.translate(x+dx,y+dy);
          if(color==='G'){
            ctx.fillRect(-size,-size*.3,2*size,size*.6);
            ctx.fillRect(-size*.3,-size,size*.6,2*size);
          }else{
            ctx.rotate(color==='R'?angle:Math.PI*t);
            ctx.scale(size*(color==='R'?2:1),size);
            ctx.beginPath();
            ctx.moveTo(-1,0);ctx.lineTo(0,-.58);ctx.lineTo(1,0);ctx.lineTo(0,.58);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
