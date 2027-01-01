'use strict';
// ═══════════════════════════════════════════════════════
//  FRENZY FIRE
// ═══════════════════════════════════════════════════════
// Flames on the Warlord's Frenzy tile. They start small and dark red and grow with
// every red match, until the next one sets Frenzy off. Purely decoration, so it may
// use Math.random(). feedFrenzyFire(tile, heat) is called whenever the tile is drawn.
//
// heat    0 cold, 1 a few flames, 2 a good fire, 3 ready
const FRENZY_FIRE=[null,
  {flames:34,height:32,size:13,embers:0,colors:['#ff5a1e','#d92a10','#7a0f08']},
  {flames:56,height:46,size:15,embers:.05,colors:['#ff7a22','#f0400f','#8f140a']},
  {flames:170,height:66,size:18,embers:.3,colors:['#ff8f2a','#ff4a0c','#c41c06']}
];
const FIRE_ROOM=52;     // how far the flames may reach above the tile, in px
let frenzyFire=null;    // the fire that burns now

function feedFrenzyFire(tile,heat){
  let canvas=tile.querySelector('.frenzy-fire');
  if(!heat||calmScreen()){canvas?.remove();return;}
  if(!canvas){
    canvas=document.createElement('canvas');
    canvas.className='frenzy-fire';
    canvas.setAttribute('aria-hidden','true');
    tile.append(canvas);
  }
  if(frenzyFire?.canvas===canvas){frenzyFire.heat=heat;return;}
  const fire=frenzyFire={canvas,heat,bits:[],last:performance.now()};
  requestAnimationFrame(()=>burnFrenzy(fire));
}

// One soft spot of light for each color, drawn once and then copied.
const fireSpots={};
function fireSpot(color){
  if(fireSpots[color])return fireSpots[color];
  const spot=fireSpots[color]=document.createElement('canvas'),pen=spot.getContext('2d');
  spot.width=spot.height=32;
  const glow=pen.createRadialGradient(16,18,0,16,16,16);
  glow.addColorStop(0,color);
  glow.addColorStop(.35,color+'a0');
  glow.addColorStop(1,color+'00');
  pen.fillStyle=glow;
  pen.fillRect(0,0,32,32);
  return spot;
}

function newFlame({heat},width,floor){
  const {height,size}=FRENZY_FIRE[heat];
  // Until it is ready only the picture burns, then the whole tile does.
  const onIcon=heat<3||Math.random()<.36;
  const x=onIcon?25+(Math.random()+Math.random()-1)*20:Math.random()*(width-20)+10;
  const lift=(onIcon?1:.62)*(.45+Math.random()*.75);
  return {x,y:floor-(onIcon?10:3)-Math.random()*5,rise:height*lift,size:size*(.7+Math.random()*.6)*(onIcon?1:.85),
    pull:onIcon?(25-x)*.5:0,sway:Math.random()*6.3,age:0,life:.4+Math.random()*.4};
}

function burnFrenzy(fire){
  // A new tile, a new fight or another screen puts it out.
  if(fire!==frenzyFire||!fire.canvas.isConnected){if(fire===frenzyFire)frenzyFire=null;return;}
  requestAnimationFrame(()=>burnFrenzy(fire));
  const {canvas,bits}=fire,now=performance.now(),step=Math.min(.05,(now-fire.last)/1000);
  fire.last=now;
  // Asking the page for a size makes it lay everything out again, so not on every frame.
  if(!(now-fire.measured<500)||!fire.width){
    fire.measured=now;
    fire.width=canvas.clientWidth;
    fire.height=canvas.clientHeight;
  }
  const {width,height}=fire;
  if(!width)return;
  const sharp=Math.min(2,(devicePixelRatio||1)*uiScale);
  if(canvas.width!==Math.round(width*sharp)||canvas.height!==Math.round(height*sharp)){
    canvas.width=Math.round(width*sharp);
    canvas.height=Math.round(height*sharp);
  }
  const look=FRENZY_FIRE[fire.heat],pen=canvas.getContext('2d');
  const wanted=look.flames*(preferences.graphics==='high'?1:.5);
  for(let i=0;i<8&&bits.length<wanted;i++)bits.push(newFlame(fire,width,height));
  if(Math.random()<look.embers)bits.push({...newFlame(fire,width,height),ember:true,rise:FIRE_ROOM*1.3,size:1.6,life:.9});
  pen.setTransform(sharp,0,0,sharp,0,0);
  pen.clearRect(0,0,width,height);
  pen.globalCompositeOperation='lighter';
  const gust=Math.sin(now/170)*3+Math.sin(now/67)*1.5;
  for(let i=bits.length-1;i>=0;i--){
    const bit=bits[i];
    bit.age+=step/bit.life;
    if(bit.age>=1){bits.splice(i,1);continue;}
    const t=bit.age;
    const x=bit.x+bit.pull*t+(Math.sin(bit.sway+t*6)*3+gust)*t,y=bit.y-bit.rise*t;
    if(bit.ember){
      pen.globalAlpha=1-t;
      pen.fillStyle='#ffc46b';
      pen.fillRect(x,y,bit.size,bit.size);
      continue;
    }
    // Wide and bright below, then narrow, tall and dark red.
    const wide=bit.size*(1.25-t*.95),tall=bit.size*(1.5+t*1.1);
    pen.globalAlpha=Math.min(1,t*7)*(1-t)*.5;
    pen.drawImage(fireSpot(look.colors[t<.28?0:t<.65?1:2]),x-wide/2,y-tall*.6,wide,tall);
  }
}
