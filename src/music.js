'use strict';
// ═══════════════════════════════════════════════════════
//  MUSIC
// ═══════════════════════════════════════════════════════
// The scripts in the music folder fill MUSIC after the game has loaded. A song named
// fight-1, fight-2 and so on is one of several for the same moment. A song named
// map-3 or boss-3 belongs to World 3, and a world without its own plays map or boss.
const MUSIC={};
const SONG_FADE=1.2;
let songName='',songPlaying=null,songTimer=null;
const readySongs=new Map();   // the last few songs, ready to play

const songOfWorld=kind=>MUSIC[`${kind}-${world}`]?`${kind}-${world}`:kind;
// One song for the whole fight, and another one the next time.
const fightSong={foe:null,kind:'',name:''},lastSongs={};
function songOfFight(){
  if(enemy?.isBoss)return songOfWorld('boss');
  const strong=Object.values(WORLDS).some(place=>place.strong.some(foe=>foe.id===enemy?.id));
  const kind=strong?'hard':'fight';
  if(!fightSong.name||fightSong.foe!==enemy||fightSong.kind!==kind){
    const all=Object.keys(MUSIC).filter(name=>name.startsWith(kind+'-'));
    const fresh=all.filter(name=>name!==lastSongs[kind]);
    const choices=fresh.length?fresh:all;
    const name=choices[Math.floor(Math.random()*choices.length)]||'';
    Object.assign(fightSong,{foe:enemy,kind,name});
    if(name)lastSongs[kind]=name;
  }
  return fightSong.name;
}
function currentSong(){
  const active=id=>document.getElementById(id).classList.contains('active');
  if(document.getElementById('camp-menu').open)return 'village';
  if(active('screen-title'))return 'title';
  if(document.getElementById('overlay').style.display!=='none'){
    const {scene}=document.getElementById('overlay').dataset;
    return {shop:'shop',rest:'rest'}[scene]||(active('screen-game')?songName||songOfWorld('map'):songOfWorld('map'));
  }
  if(active('screen-game'))return songOfFight();
  return songOfWorld('map');
}
function readSong(name){
  if(!readySongs.has(name)){
    const bytes=Uint8Array.from(atob(MUSIC[name].sound),letter=>letter.charCodeAt(0));
    readySongs.set(name,soundContext.decodeAudioData(bytes.buffer));
    // A minute of sound takes a lot of memory once it is unpacked.
    if(readySongs.size>3)readySongs.delete(readySongs.keys().next().value);
  }
  return readySongs.get(name);
}
function fadeSong(song,level,seconds){
  const now=soundContext.currentTime;
  song.level.gain.cancelScheduledValues(now);
  song.level.gain.setValueAtTime(song.level.gain.value,now);
  song.level.gain.linearRampToValueAtTime(level,now+seconds);
}
async function playSong(name){
  songName=name;
  let sound;
  try{sound=await readSong(name);}
  catch{return;}
  if(songName!==name)return;     // the player has moved on
  if(songPlaying){
    fadeSong(songPlaying,0,SONG_FADE);
    songPlaying.source.stop(soundContext.currentTime+SONG_FADE);
  }
  const {loop,pad,intro=0}=MUSIC[name];   // the intro plays only once
  const source=soundContext.createBufferSource(),level=soundContext.createGain();
  Object.assign(source,{buffer:sound,loop:true,loopStart:pad+intro,loopEnd:pad+intro+loop});
  level.gain.value=0;
  source.connect(level);
  level.connect(musicOutput);
  source.start(0,pad);
  songPlaying={source,level};
  fadeSong(songPlaying,1,SONG_FADE);
}
function checkSong(){
  if(soundContext?.state!=='running'||!volumes.master||!volumes.music)return;
  const name=currentSong();
  if(name!==songName&&MUSIC[name])playSong(name);
}
function startMusic(){
  songTimer??=setInterval(checkSong,250);
}
// Silence while the page is out of sight.
document.addEventListener?.('visibilitychange',()=>{
  if(document.hidden)soundContext?.suspend();
  else soundContext?.resume();
});
