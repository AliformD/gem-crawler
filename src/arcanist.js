'use strict';
// ═══════════════════════════════════════════════════════
//  THE ARCANIST
// ═══════════════════════════════════════════════════════
// Purple gems pay three times: XP, a little mana and a little damage. The mana is
// saved up for the Triple Cast (see cards.js), and many talents reward holding it.
const PURPLE_HIT=5,PURPLE_MANA=1;   // for each purple gem
const purpleHit=()=>PURPLE_HIT+(skillsTaken.has('a_manaburn')?TALENT.manaburn:0);
const purpleMana=()=>PURPLE_MANA+(skillsTaken.has('a_flux')?TALENT.flux:0);
const manaFull=()=>player.mp>=player.maxMp;
const manaDamage=share=>Math.round(player.mp*share*cardPower());

// Each Void Gem deals more the more mana is held. It never takes any.
const voidDamage=({damage,hoard})=>damage+Math.floor(player.mp/hoard);

function purpleTalents(gems,big){
  const has=id=>skillsTaken.has(id);
  bankMana(gems*purpleMana());
  if(has('a_siphon'))talentHeal(TALENT.siphon);
  if(!big)return;
  if(has('a_burst'))talentHit(manaDamage(TALENT.burst));
  if(has('a_drink'))talentHeal(TALENT.drink);
  if(has('a_violet'))dyeGems('B',TALENT.violet);
}

// Red and blue make purple: clearing both in one turn sets off a talent, once a turn.
let mixed=new Set();
const MIX_TALENTS=['a_spark','a_balm','a_dye'];
const mixTalent=()=>MIX_TALENTS.find(id=>skillsTaken.has(id));
function mixColors(tally){
  const talent=mixTalent();
  if(!talent||mixed.has('done'))return;
  for(const color of 'RB')if(tally[color])mixed.add(color);
  if(mixed.size<2)return;
  mixed.add('done');
  addLog('🟣 Red and blue mix!','shape');
  if(talent==='a_spark')talentHit(TALENT.spark*cardPower());
  if(talent==='a_balm')talentHeal(TALENT.balm);
  if(talent==='a_dye')dyeGems('P',TALENT.dye);
}
// Paints random gems while a match is still falling. The lines they make clear with the next wave.
function dyeGems(color,count){
  const cells=looseGems(gem=>isPlain(gem)&&baseGem(gem)!==color).slice(0,count);
  for(const [r,c] of cells)board[r][c]=repaint(board[r][c],color);
  cardEffect('paint',{cells,color});
}

// ── THE TURN ─────────────────────────────────────────
// Full mana at the start of a turn pays right away, while the Triple Cast builds up.
function arcanistTurn(){
  mixed=new Set();
  if(!manaFull())return;
  if(skillsTaken.has('a_still'))talentHeal(TALENT.still);
  if(skillsTaken.has('a_bolt'))dropMeteor();
}
function dropMeteor(){
  const damage=Math.round(player.maxMp*TALENT.meteor*cardPower());
  dealEnemyDmg(damage);
  addLog(`☄️ A meteor falls: ${damage} dmg`,'atk');
  floatTxt('METEOR!','#ff9d5c');
  playSound('bomb');
}
// What else happens at the moment Triple Cast starts.
function tripleStarts(){
  if(skillsTaken.has('a_haven'))talentHeal(Math.round(player.maxHp*TALENT.haven));
}
