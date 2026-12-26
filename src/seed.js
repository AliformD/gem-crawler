'use strict';
// ═══════════════════════════════════════════════════════
//  SEEDED LUCK
// ═══════════════════════════════════════════════════════
// A seed is a short text. The same seed always gives the same row of "random"
// numbers, so the same run can be played again.
//
//   chance()     use this instead of Math.random() for anything that changes a run
//   gemChance()  the same, but only for new gems. They have their own numbers, so
//                drawing one more card does not change which gems fall.
//
// Every place on the map starts its numbers over (see openDice). A fight that is
// played again after a reload is therefore the same fight.
// Math.random() is still right for looks, such as sparks, and for the village.
let runSeed='';
let daily='';        // the day of a daily run, such as '2026-12-26'. Empty in other runs.
let dice=null;       // the numbers in use. Without any, luck is truly random.

// Turns a text into a function that gives numbers from 0 up to 1.
function roller(text){
  let state=2166136261;
  for(const letter of text)state=Math.imul(state^letter.charCodeAt(0),16777619);
  return ()=>{
    state=(state+0x6d2b79f5)|0;
    let mixed=Math.imul(state^(state>>>15),1|state);
    mixed=(mixed+Math.imul(mixed^(mixed>>>7),61|mixed))^mixed;
    return ((mixed^(mixed>>>14))>>>0)/4294967296;
  };
}
// Opening the place you are already in changes nothing.
function openDice(place){
  if(dice?.place===place)return;
  dice={place,luck:roller(`${runSeed}/${place}/luck`),gems:roller(`${runSeed}/${place}/gems`)};
}
function closeDice(){dice=null;}
const chance=()=>dice?dice.luck():Math.random();
const gemChance=()=>dice?dice.gems():Math.random();
// The village goes on between runs, so it never uses the numbers of a run.
function freely(action){
  const kept=dice;
  dice=null;
  try{return action();}
  finally{dice=kept;}
}

// ── RUN CODES ────────────────────────────────────────
// A code such as T3-7KQ2XC holds the hero, the world and the seed.
// Letters and numbers that look alike are left out.
const SEED_LETTERS='CDFGHJKLNPQRTVWXY34679';
const SEED_LENGTH=6;
const HERO_LETTERS={warlord:'W',sentinel:'S',arcanist:'A',merchant:'M',wildcard:'C',templar:'T'};
function freshSeed(){
  return Array.from({length:SEED_LENGTH},()=>SEED_LETTERS[Math.floor(Math.random()*SEED_LETTERS.length)]).join('');
}
const runCode=(hero,number,seed)=>`${HERO_LETTERS[hero]}${number}-${seed}`;
// Spaces, dashes and small letters are all fine. Returns null for a wrong code.
function readRunCode(text){
  const code=text.toUpperCase().replace(/[^A-Z0-9]/g,'');
  const hero=Object.keys(HERO_LETTERS).find(key=>HERO_LETTERS[key]===code[0]);
  const number=Number(code[1]);
  const seed=code.slice(2);
  if(!hero||!(number>=1&&number<=LAST_WORLD)||seed.length!==SEED_LENGTH)return null;
  if([...seed].some(letter=>!SEED_LETTERS.includes(letter)))return null;
  return {hero,world:number,seed};
}

// ── PLAYING A CODE AGAIN ─────────────────────────────
// A run you already know is easier, so each time you play the same code it pays
// half as many shards as the time before.
const CODES_KEPT=500;   // older codes are forgotten, to keep the save small
const codePay=code=>.5**(profile.codes?.[code]||0);
function countCodePlay(code){
  const pay=codePay(code);
  const {[code]:plays=0,...others}=profile.codes??{};
  profile.codes=Object.fromEntries([...Object.entries(others),[code,plays+1]].slice(-CODES_KEPT));
  return pay;
}
