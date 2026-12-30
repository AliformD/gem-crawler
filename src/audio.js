'use strict';
// Every sound goes through its own group, and every group through the master
// volume, so moving a slider also reaches notes that are still ringing.
const volumes={master:.4,music:.45,effects:1,menus:.6};
let soundContext=null,soundOutput=null,musicOutput=null,effectsOutput=null,menusOutput=null;

function setVolume(group,value){
  if(!Number.isFinite(value))return;
  volumes[group]=Math.max(0,Math.min(1,value));
  const output={master:soundOutput,music:musicOutput,effects:effectsOutput,menus:menusOutput}[group];
  if(output)output.gain.setTargetAtTime(volumes[group],soundContext.currentTime,0.006);
}
function setMasterVolume(value){setVolume('master',value);}

function openSound(){
  if(!soundContext){
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const group=(name,target)=>{
        const output=ctx.createGain();
        output.gain.setValueAtTime(volumes[name],ctx.currentTime);
        output.connect(target);
        return output;
      };
      soundOutput=group('master',ctx.destination);
      musicOutput=group('music',soundOutput);
      effectsOutput=group('effects',soundOutput);
      menusOutput=group('menus',soundOutput);
      soundContext=ctx;
    }catch{/* This browser has no sound. */}
  }
  return soundContext;
}
function unlockSound(){
  if(!volumes.master||!openSound())return;
  if(soundContext.state==='suspended')soundContext.resume().catch(()=>{});
}

// Browsers only allow sound after a tap or key press. On mobile a delayed
// match sound may fall outside that moment.
if(typeof window!=='undefined' && window.addEventListener){
  // A mouse counts when it goes down, a finger when it lets go. A finger that scrolls
  // may not count, so this keeps trying until the sound really runs.
  const presses=['pointerdown','pointerup','click','keydown'];
  const firstPress=()=>{
    unlockSound();
    if(typeof startMusic==='function')startMusic();
    if(soundContext?.state==='running')for(const type of presses)window.removeEventListener(type,firstPress,true);
  };
  for(const type of presses)window.addEventListener(type,firstPress,true);
}

function soundNote(start,hz,duration,level,wave='sine',endHz=hz,output=effectsOutput){
  const voice=soundContext.createOscillator();
  const envelope=soundContext.createGain();
  voice.type=wave;
  voice.frequency.setValueAtTime(hz,start);
  if(endHz!==hz)voice.frequency.exponentialRampToValueAtTime(endHz,start+duration*0.7);
  // Round the attack and fade to silence to avoid a click at either end.
  envelope.gain.setValueAtTime(0,start);
  envelope.gain.linearRampToValueAtTime(level,start+0.004);
  envelope.gain.exponentialRampToValueAtTime(0.0001,start+duration);
  voice.connect(envelope);
  envelope.connect(output);
  voice.start(start);
  voice.stop(start+duration+0.01);
}

// D-major pentatonic pitches, upper partial ratio, ring duration.
const gemVoices={
  R:[293.66,2.02,0.29], G:[369.99,1.5,0.46], B:[440,2.01,0.42],
  P:[493.88,2.5,0.48], Y:[587.33,2,0.31], W:[659.26,1.51,0.43],
  N:[739.99,2.03,0.52]
};
const shapeMelodies={
  '4-MATCH':  [1.5,2],
  'T-SHAPE':  [2,1.5,1],
  'L-SHAPE':  [1.25,1.5,2],
  'PLUS SHAPE':[1.25,1.5,2,3],
  'H-SHAPE':  [1,1.5,1.25,2],
  'E-SHAPE':  [1,1.25,1.5,2],
  'LONG CHAIN':[1.5,2,2.5,3]
};

function soundMatch(now,depth,groups){
  const shift=2**(Math.min(12,depth)/12);
  // A crowded cascade gets one short chord. Give special shapes priority.
  const notes=groups.length ? [...groups].sort((a,b)=>(b.shape?.mult||1)-(a.shape?.mult||1)).slice(0,4)
                            : [{color:'B'}];
  const volume=0.27/Math.sqrt(notes.length);
  notes.forEach(({color,shape},i)=>{
    const [base,partial,ring]=gemVoices[color]||gemVoices.B;
    const hz=base*shift;
    const start=now+i*0.027;
    soundNote(start,hz,ring,volume,color==='R'?'triangle':'sine');
    soundNote(start,hz*partial,0.14,volume*0.42);
    const melody=shapeMelodies[shape?.name];
    melody?.forEach((ratio,j)=>{
      soundNote(start+0.055*(j+1),hz*ratio,0.3,volume*0.65);
    });
  });
}

function playSound(type,cascadeDepth=0,groups=[]){
  if(!volumes.master)return;
  unlockSound();
  if(!soundContext)return;
  const now=soundContext.currentTime;
  switch(type){
    case 'match': soundMatch(now,cascadeDepth,groups);break;
    case 'hit': soundNote(now,180,0.4,0.38,'triangle',60);break;
    case 'spell': soundNote(now,440,0.28,0.25,'sine',1200);break;
    case 'attack': soundNote(now,320,0.22,0.3,'sawtooth',70);break;
    case 'guard': soundNote(now,220,0.35,0.3,'triangle',330);break;
    case 'heal': [523,659].forEach((hz,i)=>soundNote(now+i*0.09,hz,0.35,0.22,'sine'));break;
    // Healing that turns into shield: a rising shimmer that lands on a deep ring of metal.
    case 'overheal':
      [392,523,659,880].forEach((hz,i)=>soundNote(now+i*0.07,hz,0.4,0.17,'sine',hz*1.03));
      soundNote(now+0.3,147,0.9,0.36,'triangle',98);
      [588,883,1319].forEach((hz,i)=>soundNote(now+0.31,hz,1.1-i*0.2,0.15-i*0.03,'sine'));
      break;
    case 'lasting': [262,392].forEach(hz=>soundNote(now,hz,0.7,0.2,'sine'));break;
    case 'shape': [523,659,784].forEach((hz,i)=>soundNote(now+i*0.08,hz,0.4,0.22,'triangle'));break;
    case 'defeat':
      [330,440,660].forEach((hz,i)=>soundNote(now+i*0.13,hz,0.32,0.3,'triangle'));
      break;
    case 'click': soundNote(now,660,0.09,0.2,'sine',880,menusOutput);break;
    case 'egg': soundNote(now,300,0.25,0.26,'triangle',150);break;
    case 'gold': soundNote(now,1200,0.2,0.12,'sine',900);break;
    case 'bomb': soundNote(now,110,0.65,0.47,'sawtooth',28);break;
  }
}
