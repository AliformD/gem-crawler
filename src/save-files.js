'use strict';
// ═══════════════════════════════════════════════════════
//  MOVING A SAVE TO ANOTHER DEVICE
// ═══════════════════════════════════════════════════════
// A file holds the whole profile of one save slot, so anything new that is
// kept in `profile` comes along without a change here.
const SAVE_FILE_MARK='gem-crawler-save';
const BEFORE_LOAD_KEY='gc_before_load';   // the save that the last loaded file replaced

// ── WRITING AND READING ──────────────────────────────
const packSave=save=>JSON.stringify({file:SAVE_FILE_MARK,made:new Date().toISOString(),save});

// Copied text is plain letters and digits, because phones change the quote marks
// of ordinary text on the way.
async function squeeze(text){
  const stream=new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  let letters='';
  for(const byte of bytes)letters+=String.fromCharCode(byte);
  return btoa(letters);
}
async function unsqueeze(letters){
  const bytes=Uint8Array.from(atob(letters),letter=>letter.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

// A run can only go on if this copy of the game knows everything in it.
function knowsRun(run){
  return Boolean(CLASSES[run.hero])&&[run.world,run.player.level].every(Number.isFinite)
    &&run.nodes.every(node=>Number.isFinite(node.layer))
    &&run.nodes.every(node=>!node.enemyId||foeById(node.enemyId))
    &&run.relics.every(id=>allRelics().some(relic=>relic.id===id))
    &&[...run.deck,...run.classCards].every(card=>CARDS[card.id]);
}

// Returns {save,made}. Throws an Error with a message for the player.
async function unpackSave(text){
  let data;
  try{
    const clean=text.trim();
    data=JSON.parse(clean.startsWith('{')?clean:await unsqueeze(clean.replace(/\s/g,'')));
  }catch{throw Error('This is not a complete Gem Crawler save.');}
  if(data?.file!==SAVE_FILE_MARK||!validProfile(data.save))throw Error('This is not a Gem Crawler save.');
  const save=fillUnlocks(data.save);
  let known=Object.keys(save.heroes).every(hero=>CLASSES[hero]);
  try{known&&=!save.run||knowsRun(save.run);}
  catch{throw Error('This save is damaged and can\'t be loaded.');}
  if(!known)throw Error('This save is from a different version of the game. Load it in the newest version.');
  return {save,made:new Date(data.made)};
}

// ── THE SAVE A FILE REPLACED ─────────────────────────
function replacedSave(){
  try{
    const kept=JSON.parse(localStorage.getItem(BEFORE_LOAD_KEY));
    return SLOT_KEYS[kept?.slot]&&validProfile(kept.save)?{slot:kept.slot,save:fillUnlocks(kept.save)}:null;
  }catch{return null;}
}
function keepReplaced(text){
  if(text==null)localStorage.removeItem(BEFORE_LOAD_KEY);
  else localStorage.setItem(BEFORE_LOAD_KEY,text);
}

// Puts a save in a slot and opens it. What was there is kept first, and if the
// browser has no room for both, nothing changes.
function putSave(slot,save){
  const kept=localStorage.getItem(BEFORE_LOAD_KEY);
  try{
    const old=peekProfile(SLOT_KEYS[slot]);
    if(old)keepReplaced(JSON.stringify({slot,save:old}));
    localStorage.setItem(SLOT_KEYS[slot],JSON.stringify(save));
  }catch{
    keepReplaced(kept);
    return false;
  }
  openProfile(slot,false);
  return true;
}

// The two saves trade places, so progress made since the load is not lost either.
async function bringBack(){
  const {slot,save}=replacedSave();
  const current=peekProfile(SLOT_KEYS[slot]);
  if(current&&!await ask(`Swap Save ${slot+1}?\n\nNow\n${saveLine(current)}\n\nAfter\n${saveLine(save)}`,'Swap'))return;
  if(putSave(slot,save)&&!current)keepReplaced(null);
}

// ── SCREENS ──────────────────────────────────────────
const saveLine=save=>describeSave(save)+(save?.run?`\nRun: ${describeRun(save.run)}`:'');

function openMove(title,...parts){
  menuElement('move-heading').textContent=title;
  menuElement('move-body').replaceChildren(...parts);
  const dialog=menuElement('move-menu');
  if(!dialog.open)dialog.showModal();
}
function moveText(text,role=''){
  const line=document.createElement('p');
  line.textContent=text;
  if(role)line.setAttribute('role',role);
  return line;
}
function moveButton(label,action,kind=''){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.className=kind;
  button.onclick=action;
  return button;
}

function downloadFile(file){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);
  link.download=file.name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
// A phone opens its share sheet, which can send the file or store it.
async function sendFile(file){
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return 'Done.';}
    catch(error){if(error.name==='AbortError')return '';}
  }
  downloadFile(file);
  return `Look for ${file.name} in your downloads.`;
}

// The two ways to get a file out of the game, and a line that says how it went.
function exportParts(file,letters){
  const news=moveText('','status');
  const box=document.createElement('textarea');
  box.readOnly=true;
  box.hidden=true;
  box.setAttribute('aria-label','Text to copy');
  return [
    moveButton('Save as a file',async()=>{
      news.textContent='Making the file…';
      news.textContent=await sendFile(file);
    },'main'),
    moveButton('Copy as text',async()=>{
      box.value=letters;
      if(await copyText(letters)){news.textContent='Copied. Paste it into a message.';return;}
      // Some browsers only let the player copy by hand.
      box.hidden=false;
      box.select();
      news.textContent='Copy all of this text.';
    }),
    box,news];
}

async function showExport(slot,save){
  const now=new Date();
  const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].map(part=>String(part).padStart(2,'0')).join('-');
  const text=packSave(save);
  const letters=await squeeze(text);   // ready before the press, or a phone refuses to copy
  const file=new File([text],`Gem-Crawler-Save-${slot+1}-${day}.json`,{type:'application/json'});
  openMove(`Move Save ${slot+1}`,
    moveText(saveLine(save)),
    ...exportParts(file,letters),
    moveText('On the other device, open Saves and press Load a save file.'));
}

function showImport(){
  const picker=document.createElement('input');
  picker.type='file';
  picker.accept='.json,.txt,application/json,text/plain';
  picker.hidden=true;
  const box=document.createElement('textarea');
  box.placeholder='Or paste copied text here';
  box.setAttribute('aria-label','Copied text');
  box.spellcheck=false;
  const news=moveText('','status');
  const read=async text=>{
    try{showSlotChoice(await unpackSave(text));}
    catch(error){news.textContent=error.message;}
  };
  picker.onchange=async()=>{
    const file=picker.files[0];
    picker.value='';   // the same file can be picked again
    if(file)read(await file.text().catch(()=>''));
  };
  box.oninput=()=>{
    news.textContent='';
    if(box.value.trim())read(box.value);
  };
  openMove('Load a Save File',moveButton('Choose a file',()=>picker.click(),'main'),picker,box,news);
}

function showSlotChoice({save,made}){
  const news=moveText('','status');
  const day=Number.isNaN(made.getTime())?'':`Saved ${made.toLocaleString([],{dateStyle:'medium',timeStyle:'short'})}\n`;
  const slots=SLOT_KEYS.map((key,slot)=>{
    let old=null,broken=false;
    try{old=peekProfile(key);}catch{broken=true;}
    const button=moveButton(`Put in Save ${slot+1}\n${broken?'This save can\'t be read':saveLine(old)}`,async()=>{
      if(old&&!await ask(`Replace Save ${slot+1}?\n\nNow\n${saveLine(old)}\n\nAfter\n${saveLine(save)}`,'Replace'))return;
      if(!putSave(slot,save)){news.textContent='There is no room for this save. Nothing was changed.';return;}
      menuElement('move-menu').close();
      updateClassCards();
      showSaves();
    });
    button.disabled=broken;
    return button;
  });
  openMove('Load This Save?',moveText(day+saveLine(save)),...slots,news);
}
