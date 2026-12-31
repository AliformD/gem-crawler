'use strict';
// ═══════════════════════════════════════════════════════
//  CARD SYMBOLS
// ═══════════════════════════════════════════════════════
// Cards are written in plain words, in `text` of each card. The front of a card shows
// those words as symbols: "Deal 12 damage." becomes 12 and a red coin with a sword.
// The line under the hand, the battle log and screen readers keep the words.
//
//   round coin   something the hero or the enemy has, such as damage, health or gold
//   gem          gems on the board, in their own color and shape
//
// The top left corner of a card shows its mana. The top right shows everything else it
// takes: `gold`, `hp` (health) and `needs`, what has to happen before it can be played:
//   needs:{color:'R',gems:3}   the last move cleared 3 red gems
//   needs:{color:'BR',gems:4}  4 blue or 4 red gems
//   needs:{gems:12}            the last move cleared 12 gems of any color
//   needs:{wild:true}          the last move cleared a wild gem
//   needs:{combo:3}            a combo of 3
// These fields are only for showing. `can` in the card holds the rule itself.
const SYMBOLS={
  damage:{name:'Damage',about:'Hurts the enemy'},
  health:{name:'Health',about:'Your health'},
  shield:{name:'Shield',about:'Takes hits before your health does'},
  mana:{name:'Mana',about:'Pays for cards. The number top left is the price'},
  gold:{name:'Gold',about:'Buys things in shops. Some cards cost gold'},
  xp:{name:'XP',about:'Raises your level'},
  card:{name:'Card',about:'Draw that many cards'},
  combo:{name:'Combo',about:'Added to your combo, which makes gems and cards stronger'},
  turn:{name:'Turn',about:'One turn is 3 moves'},
  move:{name:'Move',about:'Swapping two gems uses one move'},
  foe:{name:'Enemy attack',about:'−40% means it hits 40% weaker. +1 turn means it attacks 1 turn later'},
  poison:{name:'Poison',about:'Damage every turn'}
};
const GEM_WORDS={red:'R',green:'G',blue:'B',yellow:'Y',purple:'P',white:'N',wild:'W'};
const NEXT_MARK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h9V3l10 9-10 9v-6H3Z"/></svg>';

function coin(id,title=SYMBOLS[id].name){
  return paintedIcon('signs','sign_'+id,'sym painted',`data-sym="${id}" title="${title}"`);
}
// `next` marks "the next match of this color".
function gemSign(letter,next=false){
  if(letter==='any')return '<i class="sym gem-sign any" title="Any gem"></i>';
  return `<i class="sym gem-sign gem${next?' next':''}" data-t="${letter}" title="${next?'Next match':'Gem'}">${GEM_ICONS[letter]}${next?`<u>${NEXT_MARK}</u>`:''}</i>`;
}

// ── FROM WORDS TO SYMBOLS ────────────────────────────
// Each row is a phrase and what takes its place. {damage} is a coin, {R} a gem and
// {next R} the next match of that color. Longer phrases stand first.
const N='(\\d+(?:\\.\\d+)?)',COLOR='(red|green|blue|yellow|purple|white|wild)';
const GEM_MARK=(_,...found)=>`{${GEM_WORDS[found[0].toLowerCase()]}}`;
const SYMBOL_RULES=[
  // The enemy waits, or hits weaker
  [`[Tt]he enemy waits ${N} more turns?`,'{foe} +$1{turn}'],
  [`[Dd]elay(?:s)? the enemy's attack by ${N} turns?`,'{foe} +$1{turn}'],
  [`Once every ${N} attacks`,'Once every $1 {foe}'],
  [`[Tt]he enemy hits ${N}% weaker for ${N} turns?`,'{foe} −$1% for $2{turn}'],
  [`[Tt]he enemy hits ${N}% weaker`,'{foe} −$1%'],
  [`Take ${N}% less damage from attacks`,'{foe} −$1%'],
  [`The enemy takes ${N}% more damage`,'+$1% {damage}'],
  [`next ${N} attacks`,'next $1 {foe}'],
  // Changing gems
  [`[Tt]urn (up to )?${N} (?:random )?stones? into (?:a )?${COLOR} gems?`,(_,upTo,count,color)=>`${upTo||''}${count}{S} {to} {${GEM_WORDS[color]}}`],
  [`([Tt]urn|Convert) (up to )?${N} (?:random )?(?:gems?|of them) (?:into )?${COLOR}(?: gems?)?`,(_,verb,upTo,count,color)=>`${upTo||''}${count}{any} {to} {${GEM_WORDS[color.toLowerCase()]}}`],
  [`Next turn: ${N}`,'Next: $1'],
  [`Stones change first`,'{S} first'],
  [`Turn ${N} random gems into bombs`,'$1{any} {to} {K}'],
  [`Turn (up to )?${N} stones? ${COLOR}, with (up to )?${N} gems? around each`,(_,upTo,count,color,also,more)=>`${upTo||''}${count}{S} {to} {${GEM_WORDS[color]}}, with ${also||''}${more}{any} around each`],
  [`Stones and bombs in it turn wild, and ${N} more gems?`,'{S} and {K} in it, and $1{any}, {to} {W}'],
  [`Gain ${N}% of your maximum mana`,'+$1% of max {mana}'],
  [`Break (up to )?${N} stones?`,'Break $1$2{S}'],
  [`${N}% (?:more|of) new gems are bombs(, on top of the usual ones)?`,'+$1% new {K}'],
  [`${N}% (?:more|of) new gems are ${COLOR}(, on top of the usual ones)?`,(_,share,color)=>`+${share}% new {${GEM_WORDS[color]}}`],
  // Matches of one color
  [`[Yy]our next ${COLOR} match`,(_,color)=>`{next ${GEM_WORDS[color]}}`],
  [`[Nn]ext ${COLOR} match`,(_,color)=>`{next ${GEM_WORDS[color]}}`],
  [`[Ii]f you just cleared ${COLOR} gems`,(text,color)=>`${text[0]==='I'?'After':'after'} {${GEM_WORDS[color]}}`],
  [`After ${COLOR}(?=:)`,(_,color)=>`After {${GEM_WORDS[color]}}`],
  // Taking and giving
  [`(Red|Green|Blue|Yellow|Purple|White|Wild) gems (?:deal|give) ${N} more (damage|gold|XP|health|mana|shield) each`,
    (_,color,count,what)=>`Each {${GEM_WORDS[color.toLowerCase()]}} +${count}{${what.toLowerCase()}}`],
  [`([Cc]ures?|[Rr]emoves?) (?:your |all )?[Pp]oison`,'$1 {poison}'],
  [`(?:Deal|deals?) ${N} extra damage`,'+$1{damage}'],
  [`(?:Deal|deals?) ${N} more damage`,'+$1{damage}'],
  [`[Dd]eal ${N} to ${N} damage`,'$1–$2{damage}'],
  [`(?:Every other card you play) gives ${N} shield`,'Each other card you play: +$1{shield}'],
  [`[Dd]eal your shield as damage`,'{shield} as {damage}'],
  [`(?:Lose|lose|costs you) ${N} health`,'−$1{health}'],
  [`(?:each )?(?:[Hh]eals?|[Gg]ains?) ${N} (?:more )?health`,'+$1{health}'],
  [`[Hh]eals? ${N}% of your (maximum|missing) health`,'+$1% of your $2 {health}'],
  [`(?:[Gg]ains?|gives?) ${N} (?:more )?shield`,'+$1{shield}'],
  [`(?:[Gg]ains?|gives?) ${N} (?:more )?mana`,'+$1{mana}'],
  [`(?:[Gg]ains?|gives?) ${N}% (?:more )?mana`,'+$1%{mana}'],
  [`(?:[Gg]ains?|gives?) ${N} (?:more )?gold`,'+$1{gold}'],
  [`(?:[Gg]ains?|gives?) ${N} (?:more )?XP`,'+$1{xp}'],
  [`[Dd]raw a card|[Dd]raw 1 card`,'+1{card}'],
  [`[Dd]raw ${N} cards?`,'+$1{card}'],
  [`[Aa]dds? ${N} (?:to your combo|combo)`,'+$1{combo}'],
  [`Get ${N} extra moves? this turn`,'+$1{move} this {turn}'],
  [`[Dd]eals? ${N} damage`,'$1{damage}'],
  [`${N} more poison damage`,'+$1{poison}'],
  [`(?:The enemy takes )?${N} poison damage`,'$1{poison}'],
  // What is left: single words
  [`each of the (?=next)`,'the '],
  [`${N} (?:more )?turns?\\b`,'$1{turn}'],
  [`(each|this|next|every) turn\\b`,'$1 {turn}'],
  [`${COLOR} gems?\\b`,GEM_MARK],
  [`\\b(?:a |the )?(?<=Set off a )bomb\\b`,'{K}'],
  [`\\bbombs\\b`,'{K}'],
  [`\\b[Ss]tones?(?= (?:on the board|next to))|(?<=every )stone\\b`,'{S}'],
  [`${N} (?:points? of )?damage`,'$1{damage}'],
  [`as damage`,'as {damage}'],
  [`${N} shield`,'$1{shield}'],
  [`${N} (?:more )?gold`,'$1{gold}'],
  [`${N} health\\b`,'$1{health}'],
  [`${N} mana\\b`,'$1{mana}'],
  [`${N} moves\\b`,'$1{move}'],
  [`${N} XP\\b`,'$1{xp}'],
  [`${N} combo\\b`,'$1{combo}'],
  [`(?<=below (?:half|${N}%) )health\\b`,'{health}'],
  [`(?<=each |your )gold\\b`,'{gold}'],
  [`(?<=your (?:whole |maximum |missing )?)(?:max )?health\\b`,'{health}'],
  [`(?<=your (?:whole |maximum )?)shield\\b`,'{shield}'],
  [`(?<=your (?:whole |maximum )?)mana\\b`,'{mana}'],
  [`\\bcombo point\\b`,'{combo}'],
  [`(?<=your )combo\\b`,'{combo}'],
  [`(?<=enemy's )poison\\b`,'{poison}'],
  [`\\bmaximum\\b`,'max'],
  [`\\brandom \\{any\\}`,'{any}']
].map(([phrase,sign])=>[new RegExp(phrase,'g'),sign]);

function drawSign(name){
  if(name==='to')return '<i class="turns-into" title="becomes">➜</i>';
  if(name.startsWith('next '))return gemSign(name.slice(5),true);
  return name in SYMBOLS?coin(name):gemSign(name);
}
// The words of a card as symbols. Each sentence gets its own line.
function symbols(words){
  let text=words;
  for(const [phrase,sign] of SYMBOL_RULES)text=text.replace(phrase,sign);
  // A number, its symbol and the comma behind it never end up on two lines.
  const draw=part=>part.replace(/([+−]?\d[\d.,–%]*)? ?((?:\{[^}]+\})+)([,:]?)/g,(all,count,signs,stop)=>{
    const drawn=signs.replace(/\{([^}]+)\}/g,(_,name)=>drawSign(name));
    return count||stop?`${!count&&all[0]===' '?' ':''}<span class="amount">${count?`<b>${count}</b>`:''}${drawn}${stop}</span>`:all.replace(signs,drawn);
  });
  const lines=text.split(/(?<=\.)\s+(?=[^a-z(])/).map(line=>line.replace(/\.$/,'')).filter(Boolean).map(line=>({now:line.startsWith('Now: '),html:draw(line)}));
  // With three lines or more, two short ones share a line.
  for(let i=1;lines.length>2&&i<lines.length;i++){
    if(lines[i].now||symbolRoom(lines[i-1].html)>7||symbolRoom(lines[i].html)>7)continue;
    lines[i-1].html+=' &nbsp;'+lines[i].html;
    lines.splice(i--,1);
  }
  return lines.map(({now,html})=>`<span class="line${now?' now':''}">${html}</span>`).join('');
}
// How much room a line of symbols takes, in letters.
const symbolRoom=html=>html.replace(/<i class="turns-into.*?<\/i>/g,'>').replace(/<i .*?<\/i>/g,'oo').replace(/<.*?>/g,'').replace('&nbsp;',' ').length;

// ── WHAT A CARD TAKES BESIDES MANA ───────────────────
function cardExtras(card){
  const {hp,needs}=CARDS[card.id],gold=shownGold(card),list=[];
  if(gold)list.push({kind:'pay',signs:coin('gold'),count:gold,words:`Costs ${gold} gold.`});
  if(hp)list.push({kind:'pay',signs:coin('health'),count:hp,words:`Costs ${hp} health.`});
  if(needs?.combo)list.push({kind:'need',signs:coin('combo'),count:needs.combo,words:`Needs a combo of ${needs.combo}.`});
  else if(needs){
    // Two letters mean that either color will do.
    const letters=needs.wild?['W']:needs.color?[...needs.color]:['any'];
    list.push({kind:'need',signs:letters.map(letter=>gemSign(letter)).join('<i class="or">/</i>'),count:needs.gems||1,words:`Play after clearing ${needsText(needs)}.`});
  }
  return list;
}
function extraCorner(card,ready=false){
  const list=cardExtras(card);
  if(!list.length)return '';
  return `<span class="card-extra">${list.map(({kind,signs,count,words})=>
    `<span class="${kind}${kind==='need'&&ready?' met':''}${count>9?' wide':''}${count>99?' very':''}" title="${words}">${signs}<b>${count}</b></span>`).join('')}</span>`;
}

// The whole card in words: what it takes, what it does and how long it lasts.
let hideNow=false;   // the binder leaves out what a card would do right now
const withoutNow=text=>hideNow?text.replace(/ Now: .*?\.(?=\s|<|$)/g,''):text;
const cardWords=card=>[cardRules(card),withoutNow(cardText(card))+lastingNote(card)].filter(Boolean).join(' ');
const cardSymbols=card=>symbols(withoutNow(cardText(card)));

// ── THE KEY ──────────────────────────────────────────
function symbolKeyHtml(){
  const row=(sign,name,about)=>`<li>${sign}<span><b>${name}</b><small>${about}</small></span></li>`;
  const corner=(html,name,about)=>`<li><span class="key-corner">${html}</span><span><b>${name}</b><small>${about}</small></span></li>`;
  const pay=(sign,count)=>`<span class="card-extra"><span class="pay">${coin(sign)}<b>${count}</b></span></span>`;
  const need=(sign,count)=>`<span class="card-extra"><span class="need">${sign}<b>${count}</b></span></span>`;
  return `<h3>Corners of a card</h3><ul>
      ${corner('<span class="card-cost">8</span>','Top left: mana','What the card costs')}
      ${corner(pay('gold',8),'Top right, round: also pay','Gold or health on top of the mana')}
      ${corner(need(gemSign('R'),3),'Top right, gem: clear first','Clear 3 red gems with your last move')}
      ${corner(need(coin('combo'),3),'Top right, arrows: combo first','Have a combo of 3')}</ul>
    <h3>Coins</h3><ul>${Object.entries(SYMBOLS).map(([id,{name,about}])=>row(coin(id),name,about)).join('')}</ul>
    <h3>Gems</h3><ul>
      ${row(gemSign('R')+gemSign('G')+gemSign('B'),'Gems of a color','Red, green, blue, yellow, purple, white')}
      ${row(gemSign('W'),'Wild gem','Counts as any color')}
      ${row(gemSign('any'),'Any gem','Picked at random')}
      ${row(gemSign('S')+gemSign('K'),'Stone and bomb','')}
      ${row('<i class="turns-into">➜</i>','Becomes','The gems on the left turn into the ones on the right')}
      ${row(gemSign('R',true),'Next match','Works on your next match of that color')}</ul>`;
}
function symbolButton(){
  const button=document.createElement('button');
  button.type='button';
  button.className='pause-button';
  button.textContent='What the symbols mean';
  button.onclick=showSymbolKey;
  return button;
}
function showSymbolKey(){
  const box=document.getElementById('symbols-menu');
  document.getElementById('symbols-list').innerHTML=symbolKeyHtml();
  box.showModal();
  box.scrollTop=0;
}
