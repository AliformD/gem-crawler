'use strict';
// ═══════════════════════════════════════════════════════
//  THE SAME SAVES ON EVERY DEVICE
// ═══════════════════════════════════════════════════════
// The game keeps its saves in the browser (localStorage), and a phone may throw
// those away. This copies them to private storage on the player's Claude account
// and brings the newest ones back when the game opens.
const Cloud=(()=>{
  const SLOTS=['gc_classes_v1','gc_slot_2','gc_slot_3'];   // same names as in src/state.js
  const KEYS=[...SLOTS,'gc_dev_profile'];
  const MARKS_KEY='gc_cloud_marks';   // what this device and the account last agreed on
  const WAIT=12000,PAUSE=8000;
  const me=Math.random().toString(36).slice(2);
  let saves=null,busy=false,stopped=false,lastPush=0,news='Saves stay on this device only for now.';

  // Some private windows have no storage. The game can then use this one.
  try{localStorage.getItem('');}
  catch{
    const kept=new Map();
    Object.defineProperty(window,'localStorage',{value:{
      getItem:key=>kept.get(key)??null,
      setItem:(key,value)=>void kept.set(key,String(value)),
      removeItem:key=>void kept.delete(key)
    }});
  }

  let marks={};
  try{marks=JSON.parse(localStorage.getItem(MARKS_KEY))||{};}catch{/* start over */}
  function mark(key,at,text){
    marks[key]={at,print:print(text)};
    try{localStorage.setItem(MARKS_KEY,JSON.stringify(marks));}catch{/* checked again next time */}
  }
  // A short fingerprint, to see whether a save has changed.
  function print(text){
    if(text==null)return '';
    let sum=0;
    for(let i=0;i<text.length;i++)sum=Math.imul(sum,31)+text.charCodeAt(i)|0;
    return text.length+':'+sum;
  }
  const changedHere=key=>print(localStorage.getItem(key))!==(marks[key]?.print??'');
  const changedThere=(key,copy)=>Boolean(copy)&&copy.at!==marks[key]?.at;

  async function pack(text){
    const bytes=new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let letters='';
    for(const byte of bytes)letters+=String.fromCharCode(byte);
    return btoa(letters);
  }
  function unpack(letters){
    const bytes=Uint8Array.from(atob(letters),letter=>letter.charCodeAt(0));
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  const inTime=promise=>Promise.race([promise,new Promise((done,fail)=>setTimeout(()=>fail(Error('Too slow')),WAIT))]);

  async function readAll(){
    const answer=await saves.get();
    if(answer.metadata.fromCache)throw Error('Not the newest saves');
    return new Map(answer.docs.map(doc=>[doc.id,doc.data()]));
  }
  // An erased save is kept as an empty one, so other devices erase it too.
  async function push(key){
    const text=localStorage.getItem(key),at=Date.now();
    await saves.doc(key).set({save:text==null?'':await pack(text),at,by:me});
    mark(key,at,text);
  }
  function put(key,copy,text){
    if(text==null)localStorage.removeItem(key);
    else localStorage.setItem(key,text);
    mark(key,copy.at,text);
  }

  function describe(text){
    if(text==null)return 'Empty';
    try{
      const {heroes,unlocked,run}=JSON.parse(text);
      const all=Object.values(heroes);
      const shards=all.reduce((sum,hero)=>sum+hero.shards,0);
      const best=Math.max(0,...all.map(hero=>hero.bestWorld));
      const count=unlocked?.length??1;
      return `${count} hero${count===1?'':'es'}, ${shards} shards, ${best?`World ${best} cleared`:'World 1 not cleared'}${run?`\nRun: World ${run.world}, level ${run.player.level}`:''}`;
    }catch{return 'This save can\'t be read';}
  }

  // Runs before the game starts. `choose(text,labels)` shows buttons and returns the index.
  async function open(choose){
    for(;;){
      try{
        const [db,user]=await inTime(Promise.all([window.claude?.use('db'),window.claude?.use('user')]));
        const id=await inTime(user?.id());
        if(!db||!id)return;   // not signed in: play with what this device has
        saves=db.collection('data/users/'+id);
        const copies=await inTime(readAll());
        for(const key of KEYS)await agree(key,copies.get(key),choose);
        news='Saved to your account.';
        watch();
        return;
      }catch{
        saves=null;
        if(await choose('Your saves can\'t be reached right now.',['Try again','Play with what is on this device']))return;
      }
    }
  }
  async function agree(key,copy,choose){
    if(!changedThere(key,copy)){
      if(changedHere(key))await inTime(push(key));
      return;
    }
    const here=localStorage.getItem(key),there=copy.save?await unpack(copy.save):null;
    if(here!==there&&changedHere(key)){
      const slot=SLOTS.indexOf(key);
      const name=slot<0?'your dev mode save':`Save ${slot+1}`;
      const when=new Date(copy.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'});
      const keepHere=!await choose(`There are two versions of ${name}. Which one do you want to keep?`,
        [`This device\n${describe(here)}`,`Other device, ${when}\n${describe(there)}`]);
      // The game's Saves screen can bring this one back.
      const lost=keepHere?there:here;
      try{if(slot>=0&&lost!=null)localStorage.setItem('gc_before_load',JSON.stringify({slot,save:JSON.parse(lost)}));}
      catch{/* a damaged save can't be brought back */}
      if(keepHere){await inTime(push(key));return;}
    }
    put(key,copy,there);
  }

  // ── WHILE PLAYING ──────────────────────────────────
  function playedElsewhere(copies){
    return KEYS.some(key=>{
      const copy=copies.get(key);
      return changedThere(key,copy)&&copy.by!==me;
    });
  }
  function stop(){
    if(stopped)return;
    stopped=true;
    Cover.ask('You played on another device since then.',['Load the newest save']).then(()=>location.reload());
  }
  async function send(){
    if(busy||stopped||!saves)return;
    const waiting=KEYS.filter(changedHere);
    if(!waiting.length)return;
    busy=true;
    lastPush=Date.now();
    try{
      // Never write over progress from another device.
      if(playedElsewhere(await inTime(readAll())))stop();
      else{
        for(const key of waiting)await inTime(push(key));
        news='Saved to your account.';
      }
    }catch{news='Not saved to your account yet. Trying again soon.';}
    busy=false;
    showNews();
  }
  function watch(){
    setInterval(()=>{if(Date.now()-lastPush>PAUSE)send();},2000);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)send();
    });
    saves.onSnapshot(answer=>{
      if(!busy&&!answer.metadata.fromCache&&playedElsewhere(new Map(answer.docs.map(doc=>[doc.id,doc.data()]))))stop();
    },()=>{});
  }
  function showNews(){
    const list=document.getElementById('save-list');
    let line=document.getElementById('cloud-news');
    if(!line){
      line=document.createElement('p');
      line.id='cloud-news';
      line.setAttribute('role','status');
      list.before(line);
    }
    line.textContent=news;
  }
  return {open,showNews};
})();
