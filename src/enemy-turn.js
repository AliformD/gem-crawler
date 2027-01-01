'use strict';
// ═══════════════════════════════════════════════════════
//  ENEMY TURN
// ═══════════════════════════════════════════════════════
function schedulePlayerDeath(){
  if(transitioning)return;
  if(lasting.last_stand){
    retireCard('last_stand');
    player.hp=1;
    addLog('🪽 Last Stand! You stay alive with 1 health.','heal');
    floatTxt('LAST STAND!','#ffe28c');
    updateUI();
    return;
  }
  if(angelSaves())return;
  transitioning=true;
  resolving=false;
  clearTimeout(stuckTimer);
  updateUI();
  (typeof gameDelay==='function'?gameDelay:setTimeout)(playerDied,typeof finishHero==='function'?finishHero():350);
}

// Shows what the foe changed on the board and waits until the player has seen it.
async function showFoeWork(before){
  const time=foeShow('changes',before);
  if(time&&!transitioning)await sleep(time);
}

const UNHURT=4;   // Unbreakable works on turns with less damage than this
async function enemyTurn(){
  if(transitioning)return;
  watchForStuck(); // reset timer — enemy turn is legitimate activity
  setTurn('enemy');addLog(`— ${enemy.name}'s turn —`,'sys');await sleep(450);
  if(transitioning)return;
  enemy.turnsAlive++;
  // berserk
  if(enemy.berserk&&!enemy.berserkTriggered&&enemy.turnsAlive>=enemy.berserkAt){
    enemy.berserkTriggered=true;enemy.atk+=enemy.berserkBonus;enemy.turns=Math.max(1,enemy.turns-1);
    addLog(`💢 ${enemy.name} BERSERK! ATK +${enemy.berserkBonus}!`,'shape');
  }
  // poison tick on enemy
  const venom=poisonStacks*2+(lasting.venom?.value||0)*4;
  if(venom>0){
    enemy.hp-=venom;countDamage(venom);if(typeof popDamage==='function')popDamage(venom,'#a6e34f');addLog(`☠️ Poison: -${venom} HP to enemy`,'atk');
    if(foeDies()){
      enemy.hp=0;transitioning=true;resolving=false;clearTimeout(stuckTimer);
      (typeof gameDelay==='function'?gameDelay:setTimeout)(enemyDefeated,typeof finishFight==='function'?finishFight():200);
      return;
    }
  }
  const before=foeShow('photo');
  // Dragon: lay eggs
  if(enemy.id==='dragon'&&enemy.turnsAlive%enemy.eggTimer===0){
    layEggs(Math.min(5,1+Math.floor(enemy.eggBonus||0)));
  }
  // Bat: column corruption
  if(enemy.id==='bat'&&enemy.turnsAlive%3===0){
    batCorruptColumn();
  }
  // Stone Shaper: converts random gems to stones every 2 turns
  if(enemy.petrify&&enemy.turnsAlive%enemy.petrifyEvery===0){
    let petrified=0;
    for(let attempt=0;attempt<80&&petrified<enemy.petrifyCount;attempt++){
      const pr=Math.floor(chance()*ROWS),pc=Math.floor(chance()*COLS);
      if(typeof board[pr][pc]==='string'&&board[pr][pc]!=='S'&&board[pr][pc]!=='W'+SHINE&&board[pr][pc]!=='W'){
        board[pr][pc]='S';petrified++;
      }
    }
    if(petrified){addLog(`⛰️ ${enemy.name} petrifies ${petrified} gems! Use Smash Stone to clear them.`,'warn');renderBoard();}
  }
  // Rules from the foe's own file
  if(enemy.onTurn){
    await enemy.onTurn();
    renderBoard();updateUI();checkEnemyDead();
  }
  // Mage shield refresh
  if(enemy.mageShield&&enemy.mageShieldOpen){
    enemy.mageShieldOpenTurns--;
    if(enemy.mageShieldOpenTurns<=0){pickNewMageColor();addLog(`🔵 ${enemy.name}'s shield returns as a new color!`,'warn');}
  }
  await showFoeWork(before);
  if(transitioning)return;
  // Colossus heal
  if(enemy.colossus){
    enemy.colossusNoHitTurns=(enemy.colossusNoHitTurns||0)+1;
    if(enemy.colossusNoHitTurns>=enemy.healThreshold){
      const healAmt=Math.floor(enemy.maxHp*enemy.healAmt);
      enemy.hp=Math.min(enemy.maxHp,enemy.hp+healAmt);
      enemy.colossusNoHitTurns=0;
      addLog(`🗿 ${enemy.name} heals for ${healAmt} HP!`,'warn');floatTxt(`+${healAmt} HP!`,'#4ecb71');
    }
  }
  // Forest Troll: a big red group keeps its wounds open for one turn
  if(enemy.regrow){
    const heal=Math.floor(enemy.maxHp*enemy.regrow);
    if(!enemy.burned&&enemy.hp<enemy.maxHp){
      enemy.hp=Math.min(enemy.maxHp,enemy.hp+heal);
      addLog(`🧌 ${enemy.name} heals ${heal} HP. A red group of 4 or more would stop it.`,'warn');
    }
    enemy.burned=false;
  }
  // Count this turn before expiring Weaken, even if no attack is due.
  const weakened=enemy.weakenTurns>0;
  if(weakened)enemy.weakenTurns--;
  // attack
  // playerTookDmg tracks net HP damage this turn for the Sentinel 'Unbreakable' passive
  let playerTookDmg = 0;
  enemy.timer-=PACE;
  while(enemy.timer<=0){   // a very fast foe attacks twice in one turn
    enemy.waiting=0;
    const beforeHit=foeShow('photo');
    let dmg=enemy.atk;
    if(enemy.attack)dmg=enemy.attack(dmg);
    dmg=attackPart(dmg);
    if(weakened)dmg=Math.floor(dmg*0.6);
    if(lasting.stone_skin)dmg=Math.floor(dmg*Math.max(.2,1-lasting.stone_skin.value/100));
    // Puppet Strings may turn the whole attack around. It works for the next PACE attacks.
    let turned=false;
    if(lasting.puppet_strings){
      const strings=lasting.puppet_strings;
      turned=chance()*100<strings.value;
      strings.pulls=(strings.pulls||0)+1;
      if(strings.pulls>=PACE)retireCard('puppet_strings');
      addLog(turned?`🎎 The strings pull! ${enemy.name} hits itself for ${dmg}.`:'🎎 The strings slip.','shape');
      if(turned){dealEnemyDmg(dmg);floatTxt('PUPPET!','#e3b5ff');dmg=0;}
    }
    if(!turned&&attackMisses()){turned=true;dmg=0;}
    if(!turned)dmg=firstHit(lessDamage(dmg));
    // Show who attacks and how hard, just before it lands.
    const windup=turned?0:foeShow('strike',dmg);
    if(windup)await sleep(windup);
    if(transitioning)return;
    let blocked=0;
    // Poison Lizard: apply player poison
    if(!turned&&(enemy.id==='lizard'||enemy.poisonPlayer)){
      playerPoison=Math.min(8,playerPoison+enemy.poisonAmt);
      addLog(`🦎 ${enemy.name} poisons you! +${enemy.poisonAmt} stacks (${playerPoison} total)`,'warn');
    }
    // Mana Fish: drain mana with every second hit
    if(!turned&&(enemy.id==='fish'||enemy.manaDrain)&&secondHit(enemy)){
      player.mp=Math.floor(player.mp/2);manaDrainTurns=enemy.drainTurns;
      addLog(`🐟 Mana Drain! Mana halved, blocked ${manaDrainTurns} turns!`,'warn');
    }
    // Gold armor
    if(!turned&&goldArmorAvail>0&&classKey==='merchant'&&player.gold>=GOLD_ARMOR){goldArmorAvail--;spendGold(GOLD_ARMOR);addLog('🥇 Gold Armor absorbs the hit!','sys');dmg=0;}
    if(homeHas('bs_spikes')&&pShield>0&&!turned)dealEnemyDmg(Math.round(pShield*SPIKES));
    if(skillsTaken.has('s_thorn')&&!turned){const sting=Math.round(player.maxHp*TALENT.thorns);dealEnemyDmg(sting);addLog(`🌹 Thorn Armor: ${sting} dmg back`,'atk');}
    // pShield absorb
    if(pShield>0){
      const absorbed=Math.min(pShield,dmg);
      if(classKey==='sentinel'){
        const sd=Math.round((skillsTaken.has('s_shieldburst')?absorbed*TALENT.burstback:absorbed)*(1+perk('fortitude')*SHIELD_BACK));
        if(sd>0){dealEnemyDmg(sd);addLog(`💥 Shield shatters → ${sd} dmg back!`,'atk');}
      }
      pShield-=absorbed;dmg-=absorbed;blocked=absorbed;count('blocked',absorbed);
      if(absorbed)addLog(`🛡️ Shield absorbed ${absorbed}!`,'sys');
    }
    dmg-=manaBlocks(dmg);
    const thorns=relics.some(r=>r.id==='thorn')?2:0;
    if(lasting.thorn_coat&&dmg>0)dealEnemyDmg(lasting.thorn_coat.value);
    if(thorns&&dmg>0){dealEnemyDmg(thorns);addLog('🌹 Thorn: '+thorns+' dmg back','atk');}
    if(dmg>0){
      player.hp=Math.max(0,player.hp-dmg);
      count('hurt',dmg);
      vengeful=true;
      playerTookDmg=dmg; // record for sentinel passive
      playerHitsThisFight++;
      flashPlayerHit(dmg,blocked);addLog(`💥 ${enemy.name} hits for ${dmg}!`,'atk');
      foeShow('talk','hurt');
      if(enemy.steals){
        const taken=Math.min(player.gold,enemy.steals);
        player.gold-=taken;
        enemy.stolen=(enemy.stolen||0)+taken;
        if(taken)addLog(`🐀 ${enemy.name} steals ${taken} gold! Beat it to win back double.`,'warn');
      }
      if(enemy.drinks){
        enemy.hp=Math.min(enemy.maxHp,enemy.hp+dmg);
        addLog(`🧛 ${enemy.name} drinks ${dmg} HP!`,'warn');
      }
      if(enemy.bolder){
        enemy.atk=Math.ceil(enemy.atk*(1+enemy.bolder));
        addLog(`👹 ${enemy.name} gets bolder and hits harder.`,'warn');
      }
      enemy.onHit?.(dmg);
      if(enemy.id==='dragon')enemy.eggBonus=Math.min(4,(enemy.eggBonus||0)+1/PACE);
    } else if(!turned){foeShow('blocked');foeShow('talk','blocked');addLog(`🛡️ Hit fully blocked!`,'sys');}
    if(!turned)enemy.onAttack?.(dmg);
    // A `volley` is several attacks at once.
    enemy.volleyed=(enemy.volleyed||0)+1;
    if(enemy.volleyed>=(enemy.volley||1)){enemy.volleyed=0;enemy.timer+=enemy.turns;}
    if(enemy.delayed&&--enemy.restDue<=0)enemy.delayed=false;
    if(player.hp<=0){schedulePlayerDeath();if(!transitioning)drawForTurn();return;}
    await showFoeWork(beforeHit);
    if(enemy.hp<=0)break;   // its own hit came back at it
  }
  if(enemy.afterAttack&&enemy.hp>0){
    await enemy.afterAttack();
    if(transitioning)return;
  }
  drawForTurn();
  // player poison tick
  if(playerPoison>0){
    const sting=lessDamage(playerPoison);
    player.hp=Math.max(0,player.hp-sting);
    count('hurt',sting);
    playerTookDmg+=sting; // poison also breaks the no-hit streak
    addLog(`🤢 Poison: -${sting} HP`,'atk');
    if(relics.some(r=>r.id==='poison_res'))playerPoison=Math.max(0,playerPoison-1);
    if(player.hp<=0){schedulePlayerDeath();return;}
  }
  // Finish incoming damage and poison before resolving a reflected kill.
  if(enemy.hp<=0){updateUI();checkEnemyDead();return;}
  // mana drain countdown
  if(manaDrainTurns>0)manaDrainTurns--;
  if(skillsTaken.has('s_colossus_passive')&&playerTookDmg<UNHURT){
    const healed=Math.round(player.maxHp*TALENT.unbreakable);
    healOver(healed);
    addLog(`🛡️ Unbreakable: +${healed} HP`,'heal');
  }
  updateUI();
}

// ── Dragon Eggs ───────────────────────────────────────
function eggStartCounter(){
  if(!enemy||enemy.id!=='dragon')return 3;
  const pct=enemy.hp/enemy.maxHp;
  if(pct>0.65)return 2;
  if(pct>0.35)return 3;
  return 4;
}
function layEggs(count){
  let placed=0;
  for(let attempt=0;attempt<80&&placed<count;attempt++){
    const r=Math.floor(chance()*ROWS),c=Math.floor(chance()*COLS);
    if(typeof board[r][c]==='string'&&board[r][c]!=='S'){
      board[r][c]={special:'egg',type:'Y',counter:eggStartCounter()};placed++;
    }
  }
  if(placed)addLog(`🥚 Dragon lays ${placed} egg(s)! Clear adjacent gems to crack them!`,'warn');
  renderBoard();
}
function tickEggs(){
  let hatched=0;
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(typeof board[r][c]==='object'&&board[r][c]?.special==='egg'){
      board[r][c].timer--;
      if(board[r][c].timer<=0){
        hatched++;
        player.hp=Math.max(0,player.hp-15);
        // convert neighbors to eggs
        [[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([nr,nc])=>{
          if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&typeof board[nr][nc]==='string'&&board[nr][nc]!=='S'&&chance()<0.5){
            board[nr][nc]={special:'egg',type:'Y',timer:3};
          }
        });
        board[r][c]=randGem();
      }
    }
  }
  if(hatched){flashPlayerHit(hatched*15);addLog(`💥 ${hatched} egg(s) hatched! -${hatched*15} HP!`,'atk');}
}

function checkEggsAtBottom(moved){
  if(transitioning)return;
  let hit=false;
  for(let c=0;c<COLS;c++){
    const cell=board[ROWS-1][c];
    if(typeof cell==='object'&&cell?.special==='egg'){
      foeShow('landed',c,'egg');
      board[ROWS-1][c]=null;
      moved?.delete(`${ROWS-1},${c}`);
      player.mp=Math.floor(player.mp/2);
      const dmg=lessDamage(enemy?enemy.atk:10);
      player.hp=Math.max(0,player.hp-dmg);
      flashPlayerHit(dmg);
      addLog(`💥 Egg reached the bottom! Dragon strikes! -${dmg} HP, mana halved!`,'atk');
      floatTxt('EGG ESCAPED!','#e84545');
      hit=true;
    }
  }
  // Other special tiles choose for themselves what happens on the last row.
  for(let c=0;c<COLS;c++){
    const cell=board[ROWS-1][c],landed=TILES[cell?.special]?.landed;
    if(!landed)continue;
    foeShow('landed',c,cell.special);
    board[ROWS-1][c]=null;
    moved?.delete(`${ROWS-1},${c}`);
    landed(c,cell);
    if(transitioning)return;
  }
  // renderBoard intentionally removed — resolveMatches calls it after fillBoard() runs
  if(hit&&player.hp<=0)schedulePlayerDeath();
}
function checkEggClusters(){
  if(transitioning||!enemy||enemy.id!=='dragon')return;
  const eggCells=[];
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)
    if(typeof board[r][c]==='object'&&board[r][c]?.special==='egg')eggCells.push([r,c]);
  if(eggCells.length<3)return;
  const eggSet=new Set(eggCells.map(([r,c])=>`${r},${c}`));
  const visited=new Set();
  let clusters=0;
  const calling=[];
  for(const[r,c]of eggCells){
    const key=`${r},${c}`;
    if(visited.has(key))continue;
    const cluster=[];const q=[[r,c]];visited.add(key);
    while(q.length){
      const[cr,cc]=q.shift();cluster.push([cr,cc]);
      for(const[nr,nc]of[[cr-1,cc],[cr+1,cc],[cr,cc-1],[cr,cc+1]]){
        const nk=`${nr},${nc}`;
        if(!visited.has(nk)&&eggSet.has(nk)){visited.add(nk);q.push([nr,nc]);}
      }
    }
    if(cluster.length>=3){clusters++;calling.push(...cluster);}
  }
  if(clusters>0){
    foeShow('drain',calling,'hp','#ffd24a','The eggs call the dragon');
    // Eggs stay until they are cracked, so each group bites for half a hit.
    const dmg=lessDamage(enemy.atk*clusters/2);
    player.hp=Math.max(0,player.hp-dmg);
    flashPlayerHit(dmg);
    addLog(`🐉 The egg cluster calls the dragon! -${dmg} HP!`,'atk');
    floatTxt(`-${dmg} HP`,'#e84545');
    if(player.hp<=0)schedulePlayerDeath();
    else updateUI();
  }
}
// ── Cave Bat corruption ───────────────────────────────
function batCorruptColumn(){
  const col=Math.floor(chance()*COLS);
  addLog(`🦇 Cave Bat targets column ${col+1}! Every other gem turns to stone!`,'warn');
  for(let r=0;r<ROWS;r+=2){
    if(typeof board[r][col]==='string'&&board[r][col]!=='S')board[r][col]='S';
  }
  renderBoard();
}

