'use strict';
// ═══════════════════════════════════════════════════════
//  SOUND SYSTEM  (Web Audio API — no external files)
// ═══════════════════════════════════════════════════════
let _audioCtx=null;
let masterVol=0.4;
function _ctx(){
  if(!_audioCtx){try{_audioCtx=new(window.AudioContext||window.webkitAudioContext)();}catch(e){}}
  return _audioCtx;
}
function playSound(type, cascadeDepth=0){
  const ctx=_ctx();if(!ctx||masterVol===0)return;
  if(ctx.state==='suspended')ctx.resume();
  const g=ctx.createGain();g.gain.setValueAtTime(masterVol*0.6,ctx.currentTime);g.connect(ctx.destination);
  const o=ctx.createOscillator();o.connect(g);
  const now=ctx.currentTime;
  switch(type){
    case 'match': { // gem clear — bright chime, pitch rises one semitone per cascade level
      // Each cascade level multiplies all frequencies by 2^(1/12) ≈ 1.0595
      const shift=Math.pow(2,cascadeDepth/12);
      const dur=Math.min(0.35, 0.22+cascadeDepth*0.025); // slightly longer at deeper cascades
      o.type='sine';
      o.frequency.setValueAtTime(520*shift,now);
      o.frequency.exponentialRampToValueAtTime(880*shift,now+0.12);
      g.gain.setValueAtTime(Math.min(0.95, masterVol*0.6+cascadeDepth*0.05), now); // slightly louder
      g.gain.exponentialRampToValueAtTime(0.001,now+dur);
      o.start(now);o.stop(now+dur);break;
    }
    case 'hit': // player takes damage — low thud
      o.type='sawtooth';
      o.frequency.setValueAtTime(180,now);
      o.frequency.exponentialRampToValueAtTime(60,now+0.35);
      g.gain.setValueAtTime(masterVol*0.8,now);
      g.gain.exponentialRampToValueAtTime(0.001,now+0.4);
      o.start(now);o.stop(now+0.4);break;
    case 'spell': // spell cast — ascending whoosh
      o.type='sine';
      o.frequency.setValueAtTime(440,now);
      o.frequency.exponentialRampToValueAtTime(1200,now+0.18);
      g.gain.exponentialRampToValueAtTime(0.001,now+0.28);
      o.start(now);o.stop(now+0.28);break;
    case 'defeat': // enemy defeated — victory notes
      [0,0.12,0.26].forEach((t,i)=>{
        const oo=ctx.createOscillator();const gg=ctx.createGain();
        oo.connect(gg);gg.connect(ctx.destination);
        oo.type='square';
        oo.frequency.setValueAtTime([330,440,660][i],now+t);
        gg.gain.setValueAtTime(masterVol*0.4,now+t);
        gg.gain.exponentialRampToValueAtTime(0.001,now+t+0.18);
        oo.start(now+t);oo.stop(now+t+0.2);
      });return;
    case 'egg': // egg crack
      o.type='triangle';
      o.frequency.setValueAtTime(300,now);
      o.frequency.exponentialRampToValueAtTime(150,now+0.2);
      g.gain.exponentialRampToValueAtTime(0.001,now+0.25);
      o.start(now);o.stop(now+0.25);break;
    case 'gold': // gold collected — coin ting
      o.type='sine';
      o.frequency.setValueAtTime(1200,now);
      o.frequency.exponentialRampToValueAtTime(900,now+0.15);
      g.gain.exponentialRampToValueAtTime(0.001,now+0.2);
      o.start(now);o.stop(now+0.2);break;
    case 'bomb': // deep explosion
      o.type='sawtooth';
      o.frequency.setValueAtTime(110,now);
      o.frequency.exponentialRampToValueAtTime(28,now+0.55);
      g.gain.setValueAtTime(Math.min(0.9,masterVol*1.3),now);
      g.gain.exponentialRampToValueAtTime(0.001,now+0.65);
      o.start(now);o.stop(now+0.65);break;
  }
}
