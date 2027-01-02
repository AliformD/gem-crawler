'use strict';
// ═══════════════════════════════════════════════════════
//  AIMING A CARD AT THE BOARD
// ═══════════════════════════════════════════════════════
// A card with `aim` waits for a place on the board before it costs anything.
//   fits(gem)      which tiles can be picked
//   area(r,c,v,choice)  the tiles the card will touch, to light them up
//   choices        buttons beside the picked tile: [sign, label, value]
const LINE_CHOICES=[['↔','Row','row'],['↕','Column','column']];
const canSlide=([r,c])=>typeof board[r][c]==='string'&&board[r][c]!=='S'&&board[r][c]!=='K'&&!isHeld(r,c);

const isColored=gem=>MATCH_COLORS.includes(baseGem(gem));

// A square around the picked tile that never leaves the board.
function blockCells(r,c,size){
  const top=Math.max(0,Math.min(ROWS-size,r-Math.floor((size-1)/2)));
  const left=Math.max(0,Math.min(COLS-size,c-Math.floor((size-1)/2)));
  return Array.from({length:size*size},(_,i)=>[top+Math.floor(i/size),left+i%size]);
}
function lineCells(r,c,v,choice){
  const row=Array.from({length:COLS},(_,x)=>[r,x]);
  const column=Array.from({length:ROWS},(_,y)=>[y,c]);
  return choice==='row'?row:choice==='column'?column:[...row,...column];
}
// The part of the line around the picked gem, up to the first stone or bomb.
function slideCells(r,c,v,choice){
  if(!choice)return [...slideCells(r,c,v,'row'),...slideCells(r,c,v,'column')];
  const line=lineCells(r,c,v,choice);
  const at=choice==='row'?c:r;
  let from=at,to=at;
  while(from>0&&canSlide(line[from-1]))from--;
  while(to<line.length-1&&canSlide(line[to+1]))to++;
  return line.slice(from,to+1);
}

// ── MOVING GEMS ──────────────────────────────────────
// moves: [[from,to],...]. Every tile leaves before any tile lands.
async function moveGems(moves){
  const gems=moves.map(([[r,c]])=>board[r][c]);
  moves.forEach(([,[r,c]],i)=>{board[r][c]=gems[i];});
  renderBoard();
  cardEffect('slide',{moves});
  await sleep(320);
  await settleAfterPower();
}
// Mixing looks for an order that clears something, so it is rarely wasted.
function mixCells(cells){
  const places=cells.filter(canSlide);
  const gems=places.map(([r,c])=>board[r][c]);
  let order=places;
  for(let tries=0;tries<200;tries++){
    order=shuffle(places);
    order.forEach(([r,c],i)=>{board[r][c]=gems[i];});
    if(findMatches().length)break;
  }
  places.forEach(([r,c],i)=>{board[r][c]=gems[i];});
  return moveGems(places.map((from,i)=>[from,order[i]]));
}
function turnBlock(r,c,size,quarters){
  const cells=blockCells(r,c,size);
  const [top,left]=cells[0];
  return moveGems(cells.map(([y,x])=>{
    let to=[y-top,x-left];
    for(let i=0;i<quarters;i++)to=[to[1],size-1-to[0]];
    return [[y,x],[to[0]+top,to[1]+left]];
  }));
}
function pullLine(r,c,choice){
  const cells=slideCells(r,c,1,choice);
  const color=baseGem(board[r][c]);
  const at=cells.findIndex(([y,x])=>y===r&&x===c);
  const same=([y,x])=>baseGem(board[y][x])===color;
  const before=cells.slice(0,at),after=cells.slice(at+1);
  const order=[...before.filter(cell=>!same(cell)),...before.filter(same),[r,c],...after.filter(same),...after.filter(cell=>!same(cell))];
  return moveGems(order.map((from,i)=>[from,cells[i]]));
}
// The nearest gems of the color trade places with the tiles beside the picked one.
function gatherGems(r,c,count){
  const color=baseGem(board[r][c]);
  const near=([y,x])=>Math.hypot(y-r,x-c);
  const row=slideCells(r,c,1,'row'),column=slideCells(r,c,1,'column');
  const line=(row.length>=Math.min(count+1,column.length)?row:column).sort((a,b)=>near(a)-near(b)).slice(0,count+1);
  const inLine=([y,x])=>line.some(([a,b])=>a===y&&b===x);
  const isColor=([y,x])=>baseGem(board[y][x])===color;
  const sources=looseGems(gem=>baseGem(gem)===color).filter(cell=>!inLine(cell)&&!isHeld(...cell)).sort((a,b)=>near(a)-near(b));
  const moves=[];
  for(const place of line.filter(cell=>!isColor(cell))){
    const from=sources.shift();
    if(!from)break;
    moves.push([from,place],[place,from]);
  }
  return moveGems(moves);
}

// ── PICKING A PLACE ──────────────────────────────────
function startAim(card){
  selected=null;
  baState={mode:'aim',card,extSrc:null};
  setHandHint();
  renderAll();
}
// A card with `ask` opens buttons over the board first: [sign, label, value, closed].
function startAsk(card){
  selected=null;
  baState={mode:'aim',card,ask:CARDS[card.id].ask.choices(card),extSrc:null};
  setHandHint();
  renderAll();
}
function showAsk(el){
  const {card,ask}=baState;
  openPicker(el,Math.floor(ROWS/2),Math.floor(COLS/2),CARDS[card.id].name,ask.map(([sign,label,choice,closed])=>{
    const button=document.createElement('button');
    button.type='button';
    button.disabled=!!closed;
    button.innerHTML=`<span class="ask-sign" aria-hidden="true">${sign}</span>${label}`;
    button.onclick=()=>{
      el.focus({preventScroll:true});   // the button is about to disappear
      playAimed({choice});
    };
    return button;
  }),Math.floor(ROWS/2),Math.floor(ROWS/2),'ask-picker');
}
function cancelAim(){
  baState={mode:null,extSrc:null};
  renderAll();
}
function aimAt(r,c){
  if(baState.ask)return cancelAim();
  const {card,pick}=baState;
  const {aim}=CARDS[card.id];
  if(aim.fits&&!aim.fits(board[r][c])){shakeGem(r,c);addLog(aim.why);return;}
  if(!aim.choices)return playAimed({r,c});
  // Picking the same tile again closes the buttons.
  baState.pick=pick?.[0]===r&&pick[1]===c?null:[r,c];
  renderBoard();
}
function playAimed(target){
  const {card}=baState;
  baState={mode:null,extSrc:null};
  renderBoard();
  return playCard(card,target);
}
const showsReach=()=>(baState.mode==='aim'||baState.mode==='gravity')&&!baState.pick&&!baState.ask;
function markAim(r,c,choice){
  document.querySelectorAll('#board .aimed').forEach(gem=>gem.classList.remove('aimed','struck'));
  if(baState.mode==='gravity'){
    // Shows how far the gem would fall, and which gem it knocks off the board.
    const way=pullPath(r,c).slice(1);
    way.forEach(([y,x],i)=>document.getElementById(`cell-${y}-${x}`)?.classList.add('aimed',...(i===way.length-1?['struck']:[])));
    return;
  }
  if(baState.mode!=='aim')return;
  const {id}=baState.card;
  const {aim}=CARDS[id];
  if(!aim.area||aim.fits&&!aim.fits(board[r][c]))return;
  for(const [y,x] of aim.area(r,c,cardValue(baState.card),choice))document.getElementById(`cell-${y}-${x}`)?.classList.add('aimed');
}
function showAimChoices(el,r,c){
  const {name,aim}=CARDS[baState.card.id];
  const buttons=aim.choices.map(([sign,label,choice])=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML=`<span class="aim-sign" aria-hidden="true">${sign}</span>${label}`;
    button.onmouseenter=button.onfocus=()=>markAim(r,c,choice);
    button.onclick=()=>{
      el.focus({preventScroll:true});   // the button is about to disappear
      playAimed({r,c,choice});
    };
    return button;
  });
  // Keep a whole square in view. A full row and column cannot be kept clear.
  const rows=aim.area(r,c,cardValue(baState.card)).map(([y])=>y);
  const from=Math.min(...rows),to=Math.max(...rows);
  if(to-from<ROWS/2)openPicker(el,r,c,name,buttons,from,to);
  else openPicker(el,r,c,name,buttons);
}
