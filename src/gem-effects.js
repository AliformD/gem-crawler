'use strict';
// ═══════════════════════════════════════════════════════
//  GEM EFFECT SUB-HANDLERS
//  One function per gem colour, called from applyEffects().
//  Keeping each handler isolated makes bugs easier to find.
// ═══════════════════════════════════════════════════════

function talentMana(amount){
  if(manaDrainTurns<=0)player.mp=Math.min(player.maxMp,player.mp+amount);
}

// Mana from gems. What doesn't fit is not lost with the right talents.
function bankMana(gain){
  if(manaDrainTurns>0)return;
  const banked=Math.min(gain,player.maxMp-player.mp),spare=gain-banked;
  player.mp+=banked;
  if(spare<=0)return;
  if(skillsTaken.has('reservoir'))talentShield(Math.floor(spare/2));
  if(skillsTaken.has('spill'))talentHeal(Math.round(spare*TALENT.spill));
  if(skillsTaken.has('t_discharge'))talentHit(spare*TALENT.discharge);
}

// Damage of a talent, which grows with the combo so that it still counts late in a run.
function talentHit(amount){dealEnemyDmg(Math.round(amount*comboBonus()));}

function talentXp(amount){
  player.xp+=amount;
  recordClassXP(amount);
  checkLevelUp();
}

// Some cards may go `over` the maximum. That part stays until it is hit away, and
// other shield adds nothing until there is room again.
function talentShield(amount,over=false){
  pShield=over?pShield+amount:Math.max(pShield,Math.min(maxShield,pShield+amount));
}
const shieldLimit=()=>Math.max(maxShield,pShield);

const GOLD_ARMOR=3;   // gold for each hit it blocks
// Only one delay counts for every few attacks, or an enemy would never get to act.
// The repeats of a Triple Cast add up.
let recasting=false;
const canDelay=()=>recasting||!enemy.delayed;
// `waiting` counts the extra turns before the next attack, for showing them.
function holdEnemy(turns){
  enemy.waiting=(enemy.waiting||0)+turns;
  enemy.timer+=turns*PACE;
}
function delayEnemy(turns=1){
  if(!canDelay())return false;
  enemy.delayed=(enemy.delayed||0)+turns;
  enemy.restDue=delayRest();   // attacks until it can be delayed again
  holdEnemy(turns);
  return true;
}

function talentHeal(amount){
  const before=player.hp;
  player.hp=Math.min(player.maxHp,player.hp+amount);
  countHeal(before);
}
// The Sentinel turns healing past full health into shield. Talents that several heroes
// share heal with this one.
function healOver(amount){
  const spare=Math.max(0,player.hp+amount-player.maxHp);
  talentHeal(amount);
  if(classKey==='sentinel'&&spare)overheal(spare);
}
function overheal(spare){
  const before=pShield;
  talentShield(Math.round(spare*(homeHas('bs_roots')?1+DEEP_ROOTS:1)));
  const gained=pShield-before;
  if(gained<=0)return;
  addLog(`🛡️ Overheal → +${gained} shield`,'heal');
  if(typeof overhealEffect==='function')overhealEffect(gained);
}

// The Sentinel hurts the enemy and heals with every stone that breaks. The lower
// the stone lies, the more it does: the top row counts as 1, the bottom row as 12.
const STONE_HIT=4,STONE_HEAL=2;   // for each row
let keystoneUsed=false;   // this turn
// What the damage talents have saved up for the next Shield Bash. It lasts until then, or until the fight ends.
let bashCharge=0;
function chargeBash(amount){bashCharge=Math.min(TALENT.chargeMost,bashCharge+amount);}
// With a shield up, the Sentinel gets a green gem out of a stone that a card or power breaks.
const stoneLeaves=()=>classKey==='sentinel'&&pShield>0?'G':null;
const isStone=([r,c])=>board[r]?.[c]==='S';
function stonesBroken(stones){
  if(classKey!=='sentinel'||!stones.length)return;
  const depth=stones.reduce((sum,[r])=>sum+r+1,0)*(homeHas('bs_quarry')?1+QUARRY:1);
  const has=id=>skillsTaken.has(id);
  const damage=Math.round(boosted(depth*STONE_HIT)*(has('s_quake')?1+TALENT.quake:1));
  const healing=boosted(depth*STONE_HEAL)+(has('s_moss')?TALENT.moss*stones.length:0);
  dealEnemyDmg(damage);
  healOver(healing);
  if(has('s_quake'))chargeBash(TALENT.quakeCharge*stones.length);
  if(has('s_prospect')){
    player.gold+=TALENT.prospect*stones.length;
    talentXp(TALENT.prospect*stones.length);
  }
  if(has('s_keystone')&&!keystoneUsed){
    keystoneUsed=true;
    drawCards(1);
  }
  addLog(`🪨 ${stones.length>1?stones.length+' stones':'Stone'} broken: ${damage} dmg, +${healing} HP`,'heal');
  floatTxt(`🪨 ${damage} damage, +${healing} HP`,'#6fe08a');
  updateUI();
}

// Colors made stronger by an elixir. A boost waits until something clears, then
// covers that match and everything that falls after it.
const BOOST_POWER=2;
const gemBoosts=new Set();
let boostsUsed=false;
const gemBoost=color=>gemBoosts.has(color)?BOOST_POWER:1;
const breaksRow=({color,cells,shiny=0})=>color==='N'&&cells.length+shiny>=(gemBoosts.has('N')?3:4);
function boostGems(color){gemBoosts.add(color);}
function clearGemBoosts(){
  gemBoosts.clear();
  boostsUsed=false;
}
// Runs when the board has come to rest.
function endGemBoosts(){if(boostsUsed)clearGemBoosts();}

// How many gems a clear pays for. A shiny gem pays twice.
const worthOf=(tally,color)=>tally[color]+(tally.shiny||0);

// Savage Swing turns half the red damage of one clear into health. A clear that an
// enemy blocks completely does not use it up.
let redDamage=0;
function collectSavageSwing(){
  const card=lasting.savage_swing;
  if(!card||!redDamage)return;
  const healed=Math.round(redDamage/2);
  talentHeal(healed);
  retireCard('savage_swing');
  addLog(`🩸 Savage Swing: +${healed} HP`,'heal');
  floatTxt(`+${healed} HP`,'#6fe08a');
}

const frenzyPower=()=>skillsTaken.has('w_splash')?TALENT.cleave:3;
// What red gems bring the Warlord besides damage.
function warlordGains(gems,big,frenzy){
  const has=id=>skillsTaken.has(id);
  const heal=(has('w_bloodlust')?TALENT.bloodlust:0)+(has('w_thirst')?TALENT.thirst*gems:0)
    +(big&&has('w_harvest')?TALENT.harvest:0)+(frenzy&&has('w_blood')?TALENT.pact:0);
  const gold=(has('w_plunder')?TALENT.plunder*gems:0)+(big&&has('w_triumph')?TALENT.triumph:0)+(frenzy&&has('w_spoils')?TALENT.spoils:0);
  const xp=(has('w_lessons')?TALENT.lessons*gems:0)+(frenzy&&has('w_spoils')?TALENT.spoils:0);
  if(heal)talentHeal(heal);
  if(big&&has('w_triumph'))talentMana(TALENT.triumph);
  if(frenzy&&has('w_spoils'))talentMana(TALENT.spoils);
  if(gold){player.gold+=gold;addLog(`✨ Red gems → +${gold} gold`,'gold');}
  if(xp){talentXp(xp);addLog(`🔮 Red gems → +${xp} XP`,'xp');}
  if(frenzy&&has('w_council'))drawCards(TALENT.council);
}

// A Frenzy that comes while one is ready waits for the red match after that one.
function addFrenzy(){
  if(frenzyReady)frenzyStored++;
  frenzyReady=true;
}
function nextFrenzy(){
  frenzyReady=frenzyStored>0;
  if(frenzyReady)frenzyStored--;
}
function applyRedGems(tally, dmgMult){
  if(!tally.R) return;
  const gems=worthOf(tally,'R');
  dmgMult*=gemBoost('R');
  if(tally.R>=4 && relics.some(r=>r.id==='cascade'))dmgMult*=1.5;
  let dmg = gems * (6 + (skillsTaken.has('w_dmg1') ? TALENT.honing : 0) + metaAtk + titanDamage());
  if(relics.some(r=>r.id==='power')) dmg += gems * 2;
  dmg += gems * (lasting.war_banner?.value||0);
  if(skillsTaken.has('duelist')&&tally.R===3)dmg+=12;
  if(skillsTaken.has('w_vanguard'))talentShield(4);
  if(skillsTaken.has('bounty')&&combo>=2)player.gold+=3;
  let frenzyFired = false;
  if(classKey === 'warlord'){
    const threshold = skillsTaken.has('w_frenzy2') ? 3 : 4;
    frenzyCount++;
    if(frenzyCount % threshold === 0){ addFrenzy(); addLog('😤 Frenzy charged!','sys'); }
    if(frenzyReady){ dmg *= frenzyPower()*(1+homeValue('wl_ready')/100); nextFrenzy(); frenzyFired = true; addLog('⚡ FRENZY!','shape'); floatTxt('FRENZY!','#e84545'); }
    if(skillsTaken.has('w_berserker') && player.hp / player.maxHp < 0.5) dmg = Math.floor(dmg * 1.5);
  }
  if(tally.R >= 5 && skillsTaken.has('w_critmass')) dmg *= 1.5;
  if(homeHas('wl_finish')&&enemy.hp<enemy.maxHp*FINAL_BLOW.below)dmg*=1+FINAL_BLOW.more;
  dmg += lasting.heavy_strike?.value||0;
  dmg = Math.round(dmg * dmgMult);
  const drink=gems*(perk('vampirism')*LEECH+(lasting.blood_feast?.value||0));
  if(drink){talentHeal(drink);addLog(`🧛 ${tally.R} red gems → +${drink} HP`,'heal');}
  if(homeHas('wl_thirst')&&tally.R>=5)talentHeal(Math.round(player.maxHp*THIRST));
  if(skillsTaken.has('s_ram'))dmg+=pShield;
  if(skillsTaken.has('reversal')&&player.hp<player.maxHp/2)healOver(10);
  const before=enemy.hp+enemy.eShield;
  dealEnemyDmg(dmg);
  redDamage+=Math.max(0,before-enemy.hp-enemy.eShield);
  addLog(`⚔️ ${tally.R} Attack → ${dmg} dmg` + (dmgMult > 1 ? ` ×${dmgMult.toFixed(1)}` : ''), 'atk');
  if(classKey==='warlord')warlordGains(gems,tally.R>=5,frenzyFired);
  score += dmg * 10;
}

const blueHit=()=>(skillsTaken.has('t_blueatkbonus')?9:6)+perk('zeal');   // the Templar's damage for each blue gem
function applyBlueGems(tally, dmgMult=1){
  if(!tally.B) return;
  const gems=worthOf(tally,'B');
  dmgMult*=gemBoost('B');
  const manaGain = (gems * (blueMana(classKey) + metaMana)
    + (relics.some(r=>r.id==='fountain') ? gems * 2 : 0)) * gemBoost('B');
  bankMana(manaGain);
  if(skillsTaken.has('well'))healOver(TALENT.well);
  if(skillsTaken.has('t_grace'))talentHeal(5);
  if(classKey === 'templar'){
    const bd = Math.round(blueHit() * gems * dmgMult * avenge());
    if(homeHas('ch_armor')&&tally.B>=4)talentShield(SHINING);
    dealEnemyDmg(bd); addLog(`⚡ Blue: +${bd} dmg`,'atk');
  }
  if(skillsTaken.has('t_thunder') && tally.B >= 4)talentHit(TALENT.thunder);
  if(skillsTaken.has('t_absolve')&&tally.B>=4)talentHeal(TALENT.absolve);
  if(skillsTaken.has('t_tithe')&&tally.B>=4){player.gold+=TALENT.tithe;talentXp(TALENT.tithe);}
  addLog(`💧 ${tally.B} Mana → +${manaGain} MP` + (manaDrainTurns > 0 ? ' (blocked!)' : ''), 'mana');
  score += manaGain * 5;
}

function applyGreenGems(tally, mult=1){
  if(!tally.G) return;
  const gems=worthOf(tally,'G');
  if(skillsTaken.has('s_briar')&&pShield>=maxShield)chargeBash(TALENT.briarCharge*gems);
  if(classKey==='sentinel')dealEnemyDmg((skillsTaken.has('s_briar')?6:3)*gems*gemBoost('G'));
  if(homeHas('ch_fire'))dealEnemyDmg(Math.round(HOLY_FIRE*gems*mult*gemBoost('G')));
  if(skillsTaken.has('s_fortress'))talentShield(5);
  let heal = gems * ((skillsTaken.has('s_regen1') ? 9 : 6) + boostHeal) * gemBoost('G');
  if(skillsTaken.has('s_worldtree'))heal+=Math.round(gems*player.maxHp*TALENT.worldtree);
  if(skillsTaken.has('s_desperation') && player.hp / player.maxHp < 0.3){ heal *= 2; }
  healOver(heal);
  // Each green gem removes one player poison stack, and a shiny one two
  if(playerPoison > 0){ playerPoison = Math.max(0, playerPoison - gems); addLog(`💚 Poison reduced to ${playerPoison} stacks`,'heal'); }
  addLog(`💚 ${tally.G} Heal → +${heal} HP`,'heal');
  score += heal * 8;
}

const MERCHANT_HIT=3;   // damage of each yellow gem, before the combo bonus
function applyYellowGems(tally, mult){
  if(!tally.Y) return;
  const gems=worthOf(tally,'Y');
  let gold = gems * (relics.some(r=>r.id==='greed') ? 3 : 1)
    + (skillsTaken.has('m_goldbonus') ? gems * 2 : 0)
    + gems * (metaGold + (lasting.golden_hour?.value||0));
  if(classKey === 'merchant'){
    dealEnemyDmg(Math.round(gems * (MERCHANT_HIT + goldenEdge()) * mult * gemBoost('Y')));
    mult = Math.min(mult, 1.5); // cap so late combos don't explode gold
    gold = Math.round(gold * mult);
    if(skillsTaken.has('m_treasure') && tally.Y >= 5) gold += 15;
  }
  if(perk('gilded'))talentShield(gems*perk('gilded'));
  gold *= gemBoost('Y');
  if(consumableBonuses.goldBoost) gold = Math.floor(gold * 1.5);
  if(tally.Y>=4&&skillsTaken.has('mint'))gold+=5;
  player.gold += gold;
  if(skillsTaken.has('m_toll'))talentHit(TALENT.toll);
  if(skillsTaken.has('m_credit'))talentMana(TALENT.credit);
  if(skillsTaken.has('m_business'))talentHeal(TALENT.business);
  if(skillsTaken.has('m_harvest')&&tally.Y>=5)talentHeal(TALENT.goldharvest);
  if(skillsTaken.has('m_interest'))talentHit(Math.min(40,Math.floor(player.gold/4)));
  addLog(`✨ ${tally.Y} Gold → +${gold}` + (mult > 1 ? ` ×${mult.toFixed(1)}` : '') + (consumableBonuses.goldBoost?' ✨':''), 'gold');
  score += gold * 6;
}

function applyPurpleGems(tally, dmgMult){
  if(!tally.P) return;
  // BALANCE: base XP 5→3, wisdom relic 1.6→1.4 (was levelling too fast)
  const gems=worthOf(tally,'P');
  let xp = (gems * 2 + gems * (metaXp + (lasting.candle?.value||0))) * (relics.some(r=>r.id==='wisdom') ? 1.4 : 1) * gemBoost('P');
  dmgMult*=gemBoost('P');
  if(consumableBonuses.xpBoost) xp = Math.floor(xp * 1.5);
  if(tally.P>=4&&skillsTaken.has('study'))xp+=6;
  if(tally.P>=5&&homeHas('st_sight'))drawCards(1);
  if(classKey === 'arcanist'){
    const burn = Math.round(gems * purpleHit() * cardPower() * dmgMult);
    dealEnemyDmg(burn); addLog(`💜 Purple: ${burn} dmg`,'atk');
    purpleTalents(gems*gemBoost('P'),tally.P>=4);
  }
  player.xp += xp;
  if(typeof recordClassXP==='function')recordClassXP(xp);
  addLog(`🔮 ${tally.P} XP → +${Math.round(xp)}` + (consumableBonuses.xpBoost?' 📖':''),'xp');
  score += xp * 4;
  checkLevelUp();
}

function applyWhiteGems(tally, rowBreak){
  if(!tally.N) return;
  if(skillsTaken.has('ice'))talentHit(tally.N*TALENT.ice);
  if(!rowBreak) addLog(`❄️ ${tally.N} White (need ${gemBoosts.has('N')?3:4} for row break) — no bonus`,'sys');
  else addLog(`❄️ White row-break triggered!`,'shape');
  if(relics.some(r=>r.id==='icepick') && rowBreak){
    const swept = Object.values(tally).reduce((a,b) => a+b, 0);
    dealEnemyDmg(swept); addLog(`🧊 Ice Pick: +${swept} dmg from row break!`,'atk');
  }
}

function applyWildGems(tally){
  if(!tally.W) return;
  if(skillsTaken.has('wc_bite'))talentHit(TALENT.bite);
  if(skillsTaken.has('wc_patch'))talentHeal(TALENT.patch);
  if(skillsTaken.has('wc_fortune'))player.gold+=2*tally.W;
  if(homeHas('hc_fury'))dealEnemyDmg(Math.round(WILD_FURY*tally.W*comboBonus()));
  if(skillsTaken.has('wc_charm'))talentHeal(TALENT.charm*tally.W);
  if(skillsTaken.has('wc_jackpot')&&tally.W>=2)talentHit(TALENT.jackpot);
  if(relics.some(r=>r.id==='volatile')){ dealEnemyDmg(tally.W * 7); addLog(`💥 Volatile: ${tally.W * 7} dmg`,'atk'); }
  if(skillsTaken.has('wc_wildpower'))talentHit(TALENT.wildpower*tally.W);
}

function applyEggClear(tally){
  if(!tally.egg) return;
  addLog(`🥚 Eggs cleared: ${tally.egg}!`,'shape');
  dealEnemyDmg(tally.egg * 5);
}

function applyMageShieldTracking(tally){
  if(!enemy.mageShield || enemy.mageShieldOpen) return;
  const cleared = tally[enemy.mageShieldColor] || 0;
  if(cleared <= 0) return;
  enemy.mageShieldProgress += cleared;
  addLog(`🔵 Shield progress: ${enemy.mageShieldProgress}/${enemy.mageShieldGoal}`,'sys');
  if(enemy.mageShieldProgress >= enemy.mageShieldGoal){
    enemy.mageShieldOpen = true; enemy.mageShieldOpenTurns = 3;
    addLog(`💥 Color Shield BROKEN! ${enemy.name} is vulnerable for 3 turns!`,'shape');
    floatTxt('SHIELD BROKEN!','#f5c842');
    foeShow('talk','foiled');
  }
}

// ─────────────────────────────────────────────────────
//  APPLY EFFECTS  (dispatches to per-gem sub-handlers)
// ─────────────────────────────────────────────────────
function spreadContagion(r,c){
  if(chance()>=0.4)return;
  const colors=['R','B','G','Y','P','N'];
  const neighbors=[[r-1,c],[r+1,c],[r,c-1],[r,c+1]]
    .filter(([y,x])=>isPlain(board[y]?.[x]));
  if(!neighbors.length)return;
  const [y,x]=neighbors[Math.floor(chance()*neighbors.length)];
  const choices=colors.filter(color=>color!==baseGem(board[y][x]));
  board[y][x]=repaint(board[y][x],choices[Math.floor(chance()*choices.length)]);
  changedLate.push([y,x]);
  addLog('🌀 Wild contagion spreads!','shape');
}

// The first group in a combo pays normally. Each later one adds this much.
const COMBO_STEP=.5;
function comboBonus(){
  const steps=Math.max(0,combo-1),full=LONG_COMBO-1;
  return Math.round((1+Math.min(full,steps)*COMBO_STEP+Math.max(0,steps-full)*COMBO_STEP/10)*100)/100;
}

// What charged gems do on top of their color. Blood Gems triple the damage of
// their own group, so here they only collect their price.
function applyHeroGems(count,comboMult,shiny=0){
  if(!count)return;
  const gem=HERO_GEMS[classKey];
  const {icon,name}=BP_DATA[gem.power];
  if(gem.power==='blood'){
    const price=count*BLOOD_PRICE;
    const blocked=Math.min(pShield,price);
    pShield-=blocked;
    player.hp=Math.max(1,player.hp-(price-blocked));
    addLog(`${icon} ${count} Blood Gems take ${price} of your ${blocked===price?'shield':'health'}.`,'warn');
    return;
  }
  // A shiny charged gem gives twice as much.
  const damage=Math.round((count+shiny)*(gem.hoard?voidDamage(gem):gem.damage)*comboMult);
  dealEnemyDmg(damage);
  if(gem.shield)talentShield(gem.shield*(count+shiny));
  if(gem.gold)player.gold+=gem.gold*(count+shiny);
  if(gem.combo)addCombo(gem.combo*(count+shiny));
  addLog(`${icon} ${count} ${name}: ${damage} dmg`,'atk');
}

function applyEffects(tally, groups, sweepTally, bigMatch, wildOrigins=[], charged=0, sweptShine={}, shinyCharged=0){
  if(gemBoosts.size)boostsUsed=true;
  // Consume once per match resolution, independent of color or group count.
  if(spellChainBonus && groups.length){
    spellChainBonus=false;
    if(manaDrainTurns<=0){
      player.mp=Math.min(player.maxMp,player.mp+3);
      score+=15;
      addLog('📖 Grimoire: +3 MP','mana');
    }
  }
  const comboMult = comboBonus();
  const focus = relics.some(r=>r.id==='focus') && combo >= 3 ? 2 : 1;

  // Preserve color order. Swept gems earn base effects without borrowing a shape.
  const handlers={R:applyRedGems,B:applyBlueGems,G:applyGreenGems,Y:applyYellowGems,P:applyPurpleGems};
  const startingGold=player.gold;
  redDamage=0;
  for(const [color,apply] of Object.entries(handlers)){
    const mult=comboMult*(color==='R'?focus:1);
    for(const group of groups){
      if(group.color!==color)continue;
      const glancing=color==='R'&&enemy.hardBones&&group.cells.length<4?.5:1;
      const bloody=1+2*(group.charged||0)/(group.cells.length+(group.shiny||0));
      apply({[color]:group.cells.length,shiny:group.shiny},mult*(group.shape?.mult??1)*glancing*bloody);
    }
    if(sweepTally[color])apply({...sweepTally,shiny:sweptShine[color]},mult);
  }
  collectSavageSwing();
  applyHeroGems(charged,comboMult,shinyCharged);
  applyWhiteGems(tally,groups.some(breaksRow));
  applyWildGems  (tally);
  applyEggClear  (tally);
  if(player.gold>startingGold)playSound('gold');

  if(classKey==='arcanist')mixColors(tally);
  const signatureCount=tally[classData?.color]||0;
  if(signatureCount){
    const worth=signatureCount*signWorth(classKey);
    if(skillsTaken.has('attune'))talentMana(3);
    if(skillsTaken.has('nova'))talentHit(TALENT.nova*worth);
    if(skillsTaken.has('bloom'))healOver(TALENT.bloom*worth);
    if(skillsTaken.has('sanctum'))talentShield(TALENT.sanctum*worth);
  }
  if(bigMatch&&lasting.gem_heart){
    talentHeal(lasting.gem_heart.value*3);
    talentMana(lasting.gem_heart.value);
  }
  if(bigMatch&&lasting.ember_aura)dealEnemyDmg(lasting.ember_aura.value);
  if(bigMatch&&skillsTaken.has('ward'))talentShield(5);
  if(groups.length>=2&&skillsTaken.has('echo'))talentHit(TALENT.echo);
  if(skillsTaken.has('mosaic')){
    const shapes=groups.filter(group=>group.shape).length;
    healOver(10*shapes);
    talentMana(5*shapes);
  }

  // BUG FIX: reset enemy colossus heal streak on any 4+ match (was using orphaned global)
  if(bigMatch) enemy.colossusNoHitTurns = 0;

  if(skillsTaken.has('wc_contagion')){
    for(const [r,c] of wildOrigins)spreadContagion(r,c);
  }

  if(tally[enemy.feedsOn]&&enemy.hp>0){
    const meal=Math.ceil(enemy.maxHp*enemy.feedHeal*tally[enemy.feedsOn]);
    enemy.hp=Math.min(enemy.maxHp,enemy.hp+meal);
    addLog(`${GEM_ICONS[enemy.feedsOn]} ${enemy.name} feeds and heals ${meal} HP.`,'warn');
  }
  if(groups.some(group=>group.color==='R'&&group.cells.length>=4))enemy.burned=true;
  applyMageShieldTracking(tally);
  // playSound removed — sound is called in resolveMatches where cascadeDepth is in scope
  updateUI();
  checkEnemyDead();
}

// `most` is a limit for the whole hit, after everything that makes it stronger.
function dealEnemyDmg(dmg,most=Infinity){
  if(lasting.devote)dmg=Math.round(dmg*(1+devoted(lasting.devote.value)));
  if(lasting.marked)dmg=Math.round(dmg*(1+lasting.marked.value/100));
  if(enemy.mageShield&&!enemy.mageShieldOpen&&dmg>0){addLog('🔵 Shield blocks all damage!','sys');return;}
  if(enemy.hurt&&dmg>0)dmg=Math.max(0,Math.round(enemy.hurt(dmg)));
  dmg=Math.min(dmg,most);
  if(enemy.eShield>0){const a=Math.min(enemy.eShield,dmg);enemy.eShield-=a;dmg-=a;if(a)addLog(`🛡 Armor absorbed ${a}`,'sys');}
  if(dmg>0&&typeof popDamage==='function')popDamage(dmg);
  enemy.hp=Math.max(0,enemy.hp-dmg);
  countDamage(dmg);
}

// One hit of a card. Cards that hit several times get all of this for every hit.
const hasRelic=id=>relics.some(relic=>relic.id===id);
function cardHit(damage,most){
  if(lasting.whetstone)damage+=sharper(lasting.whetstone.value);
  dealEnemyDmg(damage,most);
  if(skillsTaken.has('w_drinker'))talentHeal(TALENT.drinker);
  if(skillsTaken.has('t_fervor'))talentMana(TALENT.fervor);
  if(hasRelic('coin_knife'))player.gold+=HIT_PAY.gold;
  if(hasRelic('spiked_glove'))talentShield(HIT_PAY.shield);
  if(hasRelic('old_dummy')){player.xp+=HIT_PAY.xp;recordClassXP(HIT_PAY.xp);}
  const rhythm=lasting.battle_rhythm;
  if(!rhythm)return;
  rhythm.hits=(rhythm.hits||0)+1;
  if(rhythm.hits<rhythm.value)return;
  rhythm.hits=0;
  addLog('🥁 Battle Rhythm draws a card.','shape');
  drawCards(1);
}

// A foe's own onDeath can return true to get back up.
function foeDies(){
  if(enemy.hp>0)return false;
  if(!enemy.onDeath?.())return true;
  enemy.hp=Math.max(1,enemy.hp);
  updateUI();
  return false;
}

function checkEnemyDead(){
  if(!transitioning&&foeDies()){
    transitioning=true;
    resolving=false; // clear immediately so no concurrent chain races enemyDefeated
    clearTimeout(stuckTimer);
    const btn=document.getElementById('unlock-btn');if(btn)btn.style.display='none';
    (typeof gameDelay==='function'?gameDelay:setTimeout)(enemyDefeated,typeof finishFight==='function'?finishFight():350);
  }
}

