'use strict';
// ═══════════════════════════════════════════════════════
//  THE PLACE BEHIND A FIGHT
// ═══════════════════════════════════════════════════════
// Looks only. Every world shows its own picture behind the fight, darkened so the gems
// stay easy to read. What happens on the board lights up that picture, and sparks fall
// off the board into it.
//
// lightScene(point,color,power) is one flash of light, and shedSparks(points,color,count)
// lets sparks fall. Both share one small canvas that only works while something glows.
const SCENE_WIDTH=640;      // the canvas is small and gets stretched, soft light needs no more
const LIGHT_TIME=850;       // how long a flash takes to fade, in ms
const SCENE_STEP=30;        // ms between two pictures. Soft light looks the same at half the work
const MOST_LIGHTS_LIT=18,MOST_SPARKS=90;
const SPARK_FALL=620;       // page pixels per second, every second
let sceneLights=[],sceneSparks=[],sceneFrame=0,sceneDrawn=0,scenePicture=null;
let sceneSpeed=1;           // below 1 while a boss falls in slow motion

const fightScene=()=>document.getElementById('fight-scene');
const fightShown=()=>document.getElementById('screen-game').classList.contains('active');
const sceneLit=()=>!calmScreen()&&preferences.lights&&fightShown();

// Called when a fight begins.
function showScene(){
  const scene=fightScene(),{cave}=WORLDS[world];
  sceneLights=[];
  sceneSparks=[];
  if(scene.dataset.cave===cave&&scenePicture)return;
  scene.dataset.cave=cave;
  scenePicture=null;
  const url=getComputedStyle(scene).backgroundImage.match(/url\("(.+?)"\)/)?.[1];
  if(!url)return;
  const picture=new Image();
  picture.onload=()=>{if(scene.dataset.cave===cave)scenePicture=picture;};
  picture.src=url;
}

// One soft spot of light for each color, drawn once and then copied.
const glowSpots={};
function glowSpot(color){
  if(glowSpots[color])return glowSpots[color];
  const spot=glowSpots[color]=document.createElement('canvas'),pen=spot.getContext('2d');
  spot.width=spot.height=128;
  const glow=pen.createRadialGradient(64,64,0,64,64,64);
  glow.addColorStop(0,color);
  glow.addColorStop(.35,color+'90');
  glow.addColorStop(.7,color+'28');
  glow.addColorStop(1,color+'00');
  pen.fillStyle=glow;
  pen.fillRect(0,0,128,128);
  return spot;
}

function wakeScene(){
  if(sceneFrame)return;
  sceneDrawn=performance.now();
  sceneFrame=requestAnimationFrame(drawScene);
}
// `power` is about .3 for a small match and 1 or more for a blast.
function lightScene(point,color,power=.4){
  if(!point||!sceneLit())return;
  if(sceneLights.length>=MOST_LIGHTS_LIT)sceneLights.shift();
  sceneLights.push({x:point.x,y:point.y,color,power:Math.min(1.6,power),age:0});
  wakeScene();
}
// Sparks leave the board at the side nearest to where they came from.
function shedSparks(points,color,count){
  if(!points.length||!sceneLit())return;
  const box=boxOnPage(byId('board')),far=viewWidth()/1000;
  const room=Math.min(count*(preferences.graphics==='high'?1:.5),MOST_SPARKS-sceneSparks.length);
  for(let i=0;i<room;i++){
    const from=points[Math.floor(Math.random()*points.length)];
    const side=Math.random()<(from.x-box.left)/box.width?1:-1;
    sceneSparks.push({x:side<0?box.left+20:box.right-20,y:from.y,
      across:side*(200+Math.random()*430)*far,down:-90-Math.random()*300,
      floor:viewHeight()*(.84+Math.random()*.14),size:2.2+Math.random()*2.6,
      age:0,life:1.5+Math.random()*1.3,turn:Math.random()*6.3,color});
  }
  wakeScene();
}

function drawScene(now){
  if(now-sceneDrawn<SCENE_STEP){sceneFrame=requestAnimationFrame(drawScene);return;}
  const step=Math.min(.07,(now-sceneDrawn)/1000)*sceneSpeed;
  sceneDrawn=now;
  const canvas=fightScene().querySelector('canvas'),pen=canvas.getContext('2d');
  if(!sceneLit())sceneLights=sceneSparks=[];
  const width=Math.min(SCENE_WIDTH,Math.ceil(viewWidth()*1.5)),scale=width/viewWidth(),height=Math.ceil(viewHeight()*scale);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  pen.globalCompositeOperation='source-over';
  pen.globalAlpha=1;
  pen.clearRect(0,0,width,height);
  sceneLights=sceneLights.filter(light=>(light.age+=step*1000/LIGHT_TIME)<1);
  sceneSparks=sceneSparks.filter(spark=>(spark.age+=step/spark.life)<1);
  if(!sceneLights.length&&!sceneSparks.length){sceneFrame=0;canvas.hidden=true;return;}
  canvas.hidden=false;
  sceneFrame=requestAnimationFrame(drawScene);

  // First the light itself, then the picture wherever that light falls.
  pen.globalCompositeOperation='lighter';
  const wide=Math.max(width,height);
  for(const {x,y,color,power,age} of sceneLights){
    const reach=wide*(.2+.17*power)*(1+age*.25);
    pen.globalAlpha=Math.min(1,age*9)*(1-age)**1.6*Math.min(1,power);
    pen.drawImage(glowSpot(color),x*scale-reach,y*scale-reach,reach*2,reach*2);
  }
  for(const spark of sceneSparks){
    spark.down+=SPARK_FALL*step;
    spark.x+=spark.across*step;
    spark.y+=spark.down*step;
    if(spark.y>spark.floor&&spark.down>0){
      spark.y=spark.floor;
      spark.down*=-.38;
      spark.across*=.55;
    }
    // A little light travels with every spark.
    const reach=wide*.035;
    pen.globalAlpha=(1-spark.age)*.5;
    pen.drawImage(glowSpot(spark.color),spark.x*scale-reach,spark.y*scale-reach,reach*2,reach*2);
  }
  if(scenePicture){
    // The same crop as the css: the middle, or the left side on a tall phone, filling the window.
    const {naturalWidth,naturalHeight}=scenePicture,fill=Math.max(width/naturalWidth,height/naturalHeight);
    pen.globalCompositeOperation='source-atop';
    pen.globalAlpha=.62;
    pen.drawImage(scenePicture,(width-naturalWidth*fill)*(width>height?.5:.08),(height-naturalHeight*fill)*.5,naturalWidth*fill,naturalHeight*fill);
  }
  pen.globalCompositeOperation='lighter';
  for(const {x,y,size,age,turn,across,down,color} of sceneSparks){
    const twinkle=.65+.35*Math.sin(turn+age*40),r=size*scale*(1-age*.5);
    pen.globalAlpha=Math.min(1,(1-age)*1.6)*twinkle;
    const reach=r*4.5;
    pen.drawImage(glowSpot(color),x*scale-reach,y*scale-reach,reach*2,reach*2);
    pen.strokeStyle='#fff';
    pen.lineWidth=r*.9;
    pen.lineCap='round';
    pen.beginPath();
    pen.moveTo(x*scale,y*scale);
    pen.lineTo((x-across*.022)*scale,(y-down*.022)*scale);
    pen.stroke();
  }
}

// ── WHAT LIGHTS IT ───────────────────────────────────
function sceneClear(groups,depth){
  if(!sceneLit())return;
  for(const {cells,color} of groups.slice(0,6)){
    const points=cells.map(([r,c])=>centerOf(byId(`cell-${r}-${c}`))).filter(Boolean);
    if(!points.length)continue;
    const middle={x:points.reduce((sum,p)=>sum+p.x,0)/points.length,y:points.reduce((sum,p)=>sum+p.y,0)/points.length};
    lightScene(middle,GLOW[color]||'#ffdeb0',.4+cells.length*.08+Math.min(6,depth)*.1);
    if(cells.length>3||depth)shedSparks(points,GLOW[color]||'#ffdeb0',cells.length+Math.min(6,depth)*3);
  }
}
