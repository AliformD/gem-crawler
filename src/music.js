'use strict';
// ═══════════════════════════════════════════════════════
//  MUSIC
// ═══════════════════════════════════════════════════════
// Quiet music played live from chords, so the game needs no sound files.
// Each place has its own chords, speed and instruments.
const SONGS={
  title:{beat:.62,wave:'sine',chords:[[50,57,62,65],[46,53,58,62],[48,55,60,64],[45,52,57,60]]},
  map:{beat:.5,wave:'triangle',chords:[[50,57,62,66],[47,54,59,62],[43,50,55,59],[45,52,57,61]]},
  fight:{beat:.34,wave:'triangle',bass:true,chords:[[50,57,62,65],[50,57,60,65],[46,53,58,62],[48,55,60,64]]},
  boss:{beat:.29,wave:'sawtooth',bass:true,chords:[[38,50,57,60],[39,51,58,63],[38,50,57,62],[36,48,55,60]]}
};
const ARPEGGIO=[0,2,1,3,2,1,3,2];
let songName='title',songBeat=0,nextBeat=0,musicTimer=null;
const noteHz=note=>440*2**((note-69)/12);

function currentSong(){
  const active=id=>document.getElementById(id).classList.contains('active');
  if(active('screen-title'))return 'title';
  if(active('screen-game')&&document.getElementById('overlay').style.display==='none')return enemy?.isBoss?'boss':'fight';
  return 'map';
}
function playBeat(song,beat,time){
  const chord=song.chords[Math.floor(beat/8)%song.chords.length];
  const step=beat%8;
  if(step===0){
    for(const note of chord.slice(1))soundNote(time,noteHz(note),song.beat*8.4,.05,'sine',noteHz(note),musicOutput);
    soundNote(time,noteHz(chord[0]),song.beat*7,.11,'triangle',noteHz(chord[0]),musicOutput);
  }
  if(song.bass&&step%2===0)soundNote(time,noteHz(chord[0]-(step===6?5:0)),song.beat*.9,.1,'triangle',noteHz(chord[0]-12),musicOutput);
  // Leave gaps so the tune breathes.
  if((beat*7+Math.floor(beat/8)*3)%5===0)return;
  const note=chord[ARPEGGIO[step]]+12;
  soundNote(time,noteHz(note),song.beat*1.7,song.wave==='sawtooth'?.022:.05,song.wave,noteHz(note),musicOutput);
}
// Queue a little ahead of the clock, because page timers are not exact.
function keepPlaying(){
  if(!soundContext||soundContext.state!=='running'||!volumes.master||!volumes.music||document.hidden)return;
  const now=soundContext.currentTime;
  const name=currentSong();
  if(name!==songName){songName=name;songBeat=0;}
  if(nextBeat<now)nextBeat=now+.08;
  while(nextBeat<now+.5){
    playBeat(SONGS[songName],songBeat++,nextBeat);
    nextBeat+=SONGS[songName].beat;
  }
}
function startMusic(){
  musicTimer??=setInterval(keepPlaying,200);
}
