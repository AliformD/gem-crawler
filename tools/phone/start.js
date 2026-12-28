'use strict';
// Loads the parts of the game behind a cover, then runs them in their usual order.
const Cover={
  box:document.getElementById('cover'),
  text:document.getElementById('cover-text'),
  bar:document.getElementById('cover-bar'),
  // Shows one button per label and returns the index of the pressed one.
  ask(text,labels){
    const place=document.getElementById('cover-buttons');
    this.box.hidden=false;
    // An open dialog lies above everything else, so close them first.
    document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
    this.bar.hidden=true;
    this.text.textContent=text;
    return new Promise(done=>place.replaceChildren(...labels.map((label,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.onclick=()=>{
        place.replaceChildren();
        this.bar.hidden=false;
        this.text.textContent='Loading';
        done(index);
      };
      return button;
    })));
  }
};

(async()=>{
  const total=PHONE_FILES.parts.reduce((sum,part)=>sum+part.size,0);
  let loaded=0;
  async function load({name}){
    const answer=await fetch(name);
    if(!answer.ok)throw Error(name);
    const reader=answer.body.getReader(),pieces=[];
    let mine=0;
    try{
      for(;;){
        const {done,value}=await reader.read();
        if(done)return await new Blob(pieces).text();
        pieces.push(value);
        mine+=value.length;
        loaded+=value.length;
        Cover.bar.value=loaded/total;
      }
    }catch(error){loaded-=mine;throw error;}
  }
  const texts=new Map();
  async function loadAll(){
    await Promise.all(PHONE_FILES.parts.map(async part=>{
      if(!texts.has(part.name))texts.set(part.name,await load(part));
    }));
  }
  const loading=loadAll().catch(error=>error);
  await Cloud.open((text,labels)=>Cover.ask(text,labels));
  let problem=await loading;
  while(problem){
    await Cover.ask('The game could not be loaded. Check your connection.',['Try again']);
    problem=await loadAll().then(()=>null,error=>error);
  }

  const run=code=>{
    const script=document.createElement('script');
    script.textContent=code;
    document.body.append(script);
  };
  for(const {name} of PHONE_FILES.parts){
    if(!name.endsWith('.css'))continue;
    const style=document.createElement('style');
    style.textContent=texts.get(name);
    document.head.append(style);
  }
  for(const code of JSON.parse(texts.get('scripts.json')))run(code);

  // This page may not start downloads by itself.
  const downloads=window.claude?.use('downloads');
  sendFile=async file=>{
    try{
      await (await downloads).save({filename:file.name,data:file});
      return 'Done.';
    }catch(error){return error?.code==='declined'?'':'This device can\'t save the file. Use Copy as text.';}
  };
  const openSaves=showSaves;
  showSaves=()=>{openSaves();Cloud.showNews();};

  document.body.classList.remove('loading');
  Cover.box.hidden=true;
  // Songs come last: the game can be played while they load.
  for(const name of PHONE_FILES.songs){
    const script=document.createElement('script');
    script.src=name;
    script.async=false;
    document.body.append(script);
  }
})();
