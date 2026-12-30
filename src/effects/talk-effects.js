'use strict';
// ═══════════════════════════════════════════════════════
//  SPEECH BUBBLES
// ═══════════════════════════════════════════════════════
// The game reports a moment with foeShow('talk','hurt'). Most of the time the enemy
// stays silent, so that a line is a small surprise. Like all effects, this never
// changes the fight, never uses its luck and never makes it wait.
{
  const QUIET_TURNS=2;                   // enemy turns between two lines
  const MOST_LINES={BOSS:6,strong:4,basic:3};
  const NEARLY_BEATEN=.3;                // of full health, for both sides
  const BIG_HIT=.16;                     // of its full health in one move
  const HIGH_COMBO=4;
  const readingTime=text=>Math.min(6000,1900+text.length*50);

  let fight=null,lastWinner='',bubble=null,fading=null;
  const allowed=()=>preferences.taunts&&!inTutorial;
  function startFight(){
    const strong=mapData?.nodes.find(node=>node.id===currentNodeId)?.type==='elite';
    fight={foe:enemy,hp:enemy.hp,turn:-Infinity,lines:0,said:new Set(),most:enemy.isBoss?MOST_LINES.BOSS:strong?MOST_LINES.strong:MOST_LINES.basic};
  }

  // True if it said something.
  function speak(moment){
    const {chance,urgent,once}=TAUNT_MOMENTS[moment];
    if(!TAUNTS[enemy.id]?.[moment]||once&&fight.said.has(moment))return false;
    if(fight.lines>=fight.most+(urgent?1:0))return false;
    if(moment!=='wait'&&enemy.turnsAlive-fight.turn<(urgent?1:QUIET_TURNS))return false;
    if(Math.random()>=chance)return false;
    const line=pickTaunt(enemy,moment,Math.random());
    fight.said.add(moment);
    fight.lines++;
    fight.turn=enemy.turnsAlive;
    showBubble(line);
    addLog(`💬 ${enemy.name}: “${line}”`,'talk');
    return true;
  }

  // After a move or a card: what stands out most?
  function judgeMove(){
    const lost=(fight.hp-enemy.hp)/enemy.maxHp;
    fight.hp=enemy.hp;
    const fits=[
      ['low',enemy.hp<enemy.maxHp*NEARLY_BEATEN],
      ['winning',player.hp<player.maxHp*NEARLY_BEATEN],
      ['big',lost>=BIG_HIT],
      ['combo',combo>=HIGH_COMBO],
      ['weak',lost<=0&&combo<1]
    ];
    fits.some(([moment,fit])=>fit&&speak(moment));
  }
  function talk(moment){
    if(!enemy||!player||transitioning||enemy.hp<=0||player.hp<=0||!allowed())return;
    if(fight?.foe!==enemy)startFight();
    if(moment==='move')judgeMove();
    else if(moment==='start'){
      if(lastWinner!==enemy.id||!speak('again'))speak('start');
      lastWinner='';
    }else if(moment!=='hurt'||player.hp>=player.maxHp*NEARLY_BEATEN||!speak('winning'))speak(moment);
  }

  // ── DRAWING ──────────────────────────────────────────
  function hush(){
    if(fading)cancelStep(fading);
    fading=null;
    bubble?.remove();
    bubble=null;
  }
  // Under the portrait. On a phone that can be scrolled away, so then it is above the turn track.
  function showBubble(text){
    hush();
    const face=byId('e-art').getBoundingClientRect();
    const near=face.top>=0&&face.bottom<innerHeight-60;
    bubble=document.createElement('div');
    bubble.className='foe-bubble'+(near?'':' loose');
    bubble.setAttribute('aria-hidden','true');   // the battle log has the same words
    if(!near)bubble.innerHTML=foeFace(enemy);
    const words=document.createElement('p');
    words.textContent=text;
    bubble.append(words);
    if(near)byId('e-art').closest('.portrait').append(bubble);
    else{
      const below=byId('turn-badge').parentElement.getBoundingClientRect();
      document.body.append(bubble);
      bubble.style.top=Math.max(8,Math.min(innerHeight-120,below.top-bubble.offsetHeight-8))+'px';
    }
    fading=gameDelay(()=>{
      bubble?.classList.add('gone');
      fading=gameDelay(hush,300);
    },readingTime(text));
  }

  Object.assign(FOE_SHOWS,{
    talk,hush,
    // What it says on the screen after a fight. The same words if the screen opens again.
    lastWords(foe,won){
      if(!allowed())return '';
      lastWinner=won?'':foe.id;
      return foe.lastWords??=pickTaunt(foe,won?'dead':'win',Math.random());
    }
  });
}
