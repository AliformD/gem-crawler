'use strict';
// ═══════════════════════════════════════════════════════
//  MUSIC
// ═══════════════════════════════════════════════════════
// Each song is a script in the music folder that adds itself to MUSIC. It is large, so
// it is loaded when it is first needed. fight-1, fight-2 and so on are several songs for
// the same moment. map-3 and boss-3 belong to World 3, and so do fight-w3-1 and hard-w3-1.
const SONGS=['title','village','shop','rest',
  'fight-1','fight-2','fight-3','hard-1','hard-2','hard-3',
  'fight-w1-1','fight-w1-2','hard-w1-1','fight-w2-1','fight-w2-2','hard-w2-1',
  'fight-w3-1','fight-w3-2','hard-w3-1','fight-w4-1','fight-w4-2','hard-w4-1',
  'map-1','map-2','map-3','map-4','map-5','map-6','map-7','map-8',
  'boss-1','boss-2','boss-3','boss-4','boss-5','boss-6','boss-7','boss-8'];
const MUSIC={};
let songAddress=name=>`music/${name}.js`;
const SONG_FADE=1.2,FIRST_FADE=.3;
let songName='',songPlaying=null,songTimer=null;
const readySongs=new Map();   // the last few songs, ready to play

const songOfWorld=kind=>SONGS.includes(`${kind}-${world}`)?`${kind}-${world}`:`${kind}-1`;
// One song for the whole fight. Most fights play a song of their own world, the others
// one of the songs that all worlds share.
const OWN_SONG_CHANCE=.7;
const fightSong={foe:null,kind:'',name:''},lastSongs={};
function pickFightSong(kind){
  const own=SONGS.filter(name=>name.startsWith(`${kind}-w${world}-`));
  const shared=SONGS.filter(name=>/^[a-z]+-\d+$/.test(name)&&name.startsWith(kind+'-'));
  const songs=own.length&&Math.random()<OWN_SONG_CHANCE?own:shared;
  // Another song than last time, unless there is only one.
  const fresh=songs.length>1?songs.filter(name=>name!==lastSongs[kind]):songs;
  return fresh[Math.floor(Math.random()*fresh.length)];
}
function songOfFight(){
  if(enemy?.isBoss)return songOfWorld('boss');
  const strong=Object.values(WORLDS).some(place=>place.strong.some(foe=>foe.id===enemy?.id));
  const kind=strong?'hard':'fight';
  if(fightSong.foe!==enemy||fightSong.kind!==kind){
    const name=pickFightSong(kind);
    Object.assign(fightSong,{foe:enemy,kind,name});
    lastSongs[kind]=name;
  }
  return fightSong.name;
}
function currentSong(){
  if(inTutorial)return 'village';   // one calm song for all lessons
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
function loadSong(name){
  if(MUSIC[name])return Promise.resolve();
  return new Promise((done,fail)=>{
    const script=document.createElement('script');
    script.src=songAddress(name);
    script.onload=done;
    script.onerror=()=>fail(Error('No song '+name));
    document.body.append(script);
  });
}
async function unpackSong(name){
  await loadSong(name);
  const bytes=Uint8Array.from(atob(MUSIC[name].sound),letter=>letter.charCodeAt(0));
  return soundContext.decodeAudioData(bytes.buffer);
}
function readSong(name){
  if(!readySongs.has(name)){
    const song=unpackSong(name);
    readySongs.set(name,song);
    song.catch(()=>readySongs.delete(name));   // try again the next time it is needed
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
  const fade=songPlaying?SONG_FADE:FIRST_FADE;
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
  fadeSong(songPlaying,1,fade);
}
function checkSong(){
  if(soundContext?.state!=='running'||!volumes.master||!volumes.music)return;
  const name=currentSong();
  if(name!==songName)playSong(name);
}
function startMusic(){
  songTimer??=setInterval(checkSong,250);
}
// The first song is made ready before the first press, so it starts right with it. Where the
// browser allows sound without a press, such as an installed app, it starts by itself.
function readyMusic(){
  if(!volumes.master||!volumes.music||!openSound())return;
  soundContext.addEventListener('statechange',checkSong);
  if(document.hidden)soundContext.suspend();
  startMusic();
  readSong(currentSong()).catch(()=>{});
}
if(typeof window!=='undefined'&&window.addEventListener){
  if(document.readyState==='complete')setTimeout(readyMusic);
  else window.addEventListener('load',readyMusic);
}
// Silence while the page is out of sight.
document.addEventListener?.('visibilitychange',()=>{
  if(document.hidden)soundContext?.suspend();
  else soundContext?.resume();
});
