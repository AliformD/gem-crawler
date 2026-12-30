'use strict';
// ═══════════════════════════════════════════════════════
//  WHAT ENEMIES SAY
// ═══════════════════════════════════════════════════════
// The lines themselves are in src/taunts/, one file per world. docs/taunts.md explains
// how to write them. src/effects/talk-effects.js decides when one is said and draws it.
const TAUNTS={};   // {slime:{start:['...','...'],hurt:['...'],...},...}

// When a line fits. `chance` is how often the enemy speaks up at all. An `urgent` one
// does not wait as long after the last line, and `once` is once per fight.
const TAUNT_MOMENTS={
  start:{chance:.7,once:true},      // the fight begins
  again:{chance:1,once:true},       // the fight begins, and this enemy beat you last time
  hurt:{chance:.35},                // its attack took health
  blocked:{chance:.45},             // your shield stopped its whole attack
  trick:{chance:.3},                // it just did something to the board
  foiled:{chance:.8,urgent:true},   // you beat its trick
  rise:{chance:1,urgent:true},      // it came back from the dead
  big:{chance:.6},                  // one move took a lot of its health
  combo:{chance:.5},                // your combo is high
  weak:{chance:.2},                 // your move did nothing to it
  card:{chance:.15},                // you played a card
  low:{chance:.9,urgent:true,once:true},       // it is nearly beaten
  winning:{chance:.9,urgent:true,once:true},   // you are nearly beaten
  wait:{chance:1,urgent:true,once:true},       // you have not moved for a while
  dead:{},                          // its last words, on the screen after the fight
  win:{}                            // it beat you, on the screen after the run
};
const AFTER_FIGHT=['dead','win'];

function addTaunts(lines){
  for(const [id,moments] of Object.entries(lines))
    TAUNTS[id]=Object.fromEntries(Object.entries(moments).map(([moment,said])=>[moment,[said].flat()]));
}

// A line for this moment, or ''. It prefers one the player has not heard in a while.
// `roll` is from 0 to 1. It must not come from the luck of a run, because this is only for looks.
const heardTaunts=new Set();
function pickTaunt(foe,moment,roll){
  const lines=TAUNTS[foe.id]?.[moment]||[];
  let fresh=lines.filter(line=>!heardTaunts.has(line));
  if(!fresh.length){
    lines.forEach(line=>heardTaunts.delete(line));
    fresh=lines;
  }
  const line=fresh[Math.floor(roll*fresh.length)]||'';
  if(line)heardTaunts.add(line);
  return line;
}
