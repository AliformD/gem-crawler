'use strict';
// ═══════════════════════════════════════════════════════
//  WHAT A FOE DOES TO THE BOARD
// ═══════════════════════════════════════════════════════
// Purely decoration, like effects.js. The rules call foeShow('name',...) and this
// file draws it. Nothing in here may use chance() or change the board.
//
// Most of it works by itself: photo() remembers the board before a foe acts, and
// changes() compares, so every new trap, vine or stone gets its entrance. How each
// piece looks is the `look` beside it in src/worlds/. docs/worlds.md lists the parts.
let FOE_SHOWS;
{   // keeps the helpers below out of the other files
  const FOE_WAIT=1000;       // the longest a turn ever waits for an entrance, in ms
  const FOE_SPOT=400;        // squares light up this long before their gem is replaced
  const DRAIN_TIME=260;      // new things wait this long when old ones hurt you first
  const SLIDE_TIME=560;
  const MOST_FLYING=6;       // things in the air at once

  const STONE={color:'#c3bccd',enter:'drop',order:'down',dust:true,says:n=>`Turns ${n>1?n+' gems':'a gem'} to stone`};
  const GEM_CHANGE={enter:'flip',order:'out'};

  // How something arrives on its square.
  const ENTRANCES={
    drop:[{transform:'translateY(-150%) scale(1.5)',opacity:0},{opacity:1,offset:.3},
      {transform:'translateY(5%) scale(1.12,.86)',offset:.72},{transform:'none'}],
    land:[{transform:'scale(1.9)',opacity:0},{transform:'scale(.84)',opacity:1,offset:.55},{transform:'none'}],
    grow:[{transform:'scale(0) rotate(-60deg)',opacity:0},{transform:'scale(1.22) rotate(6deg)',opacity:1,offset:.7},{transform:'none'}],
    splash:[{transform:'scale(.1)',opacity:0},{transform:'scale(1.35)',opacity:1,offset:.6},{transform:'none'}],
    rise:[{transform:'translateY(90%)',opacity:0},{transform:'translateY(-8%)',opacity:1,offset:.7},{transform:'none'}],
    wrap:[{transform:'scaleX(0) rotate(-25deg)',opacity:0},{transform:'scaleX(1.2)',opacity:1,offset:.7},{transform:'none'}],
    swirl:[{transform:'rotate(-300deg) scale(0)',opacity:0},{transform:'rotate(20deg) scale(1.2)',opacity:1,offset:.75},{transform:'none'}],
    zap:[{opacity:0,filter:'brightness(5)'},{opacity:1,filter:'brightness(5)',offset:.3},{opacity:.2,offset:.5},{opacity:1,filter:'none'}],
    flip:[{transform:'rotateY(90deg) scale(1.25)',filter:'brightness(2.4)'},{transform:'none',filter:'none'}],
    swell:[{transform:'scale(.7)'},{transform:'scale(1.3)',filter:'brightness(1.6)',offset:.55},{transform:'none'}]
  };
  // Which square goes first.
  const ORDERS={
    down:([r])=>r,up:([r])=>-r,right:([,c])=>c,left:([,c])=>-c,
    out:([r,c],[y,x])=>Math.hypot(r-y,c-x)
  };
  const SPOTS={hp:'p-hp-bar',mp:'p-mp-bar',foe:'e-art'};

  // ── WHERE THINGS ARE ─────────────────────────────────
  const gemAt=(r,c)=>byId('board').children[r*COLS+c];
  const cellSpot=([r,c])=>centerOf(gemAt(r,c));
  function meterSpot(to){
    const element=byId(SPOTS[to]);
    return centerOf(element?.closest('.bar-track')||element);
  }
  // The portrait can be scrolled away on a phone. The name plate is always in view.
  function foeSpot(){
    const face=enemySpot();
    if(face&&face.y>0&&face.y<viewHeight())return face;
    const box=boxOnPage(byId('board'));
    return {x:box.left+box.width/2,y:Math.max(24,box.top),size:40};
  }
  const quietScreen=()=>typeof document==='undefined'||!document.body?.animate;

  // ── THE NAME PLATE ───────────────────────────────────
  // The foe's face with a few words, on the top edge of the board.
  let platesUntil=0,plates=0;
  function namePlate(text){
    const box=boxOnPage(byId('board'));
    if(!box.width)return;
    const now=performance.now();
    plates=now<platesUntil?plates+1:0;
    platesUntil=now+1100;
    const point={x:box.left+box.width/2,y:Math.max(26,box.top)+plates%3*38};
    const still=calmScreen();
    const plate=spark('foe-plate',point,{},[
      {transform:`translate(-50%,-80%) scale(${still?1:.6})`,opacity:0},
      {transform:'translate(-50%,-80%) scale(1)',opacity:1,offset:.12},
      {transform:'translate(-50%,-80%) scale(1)',opacity:1,offset:.82},
      {transform:'translate(-50%,-80%) scale(1)',opacity:0}
    ],{duration:1500});
    plate.innerHTML=foeFace(enemy)+'<b></b>';
    plate.lastChild.textContent=text;
  }

  // ── PIECES OF AN EFFECT ──────────────────────────────
  function outline(cell,color,delay=0,time=620){
    const point=cellSpot(cell);
    if(!onScreen(point))return;
    spark('foe-square',point,{'--glow':color,'--size':point.size+'px'},
      [{opacity:0},{opacity:1,offset:.15},{opacity:1,offset:.6},{opacity:0}],{duration:time,delay});
  }
  // Something is thrown in an arc and lands when `delay` is over.
  function throwThing(cell,html,color,delay,time){
    const from=foeSpot(),to=cellSpot(cell);
    if(!onScreen(to))return;
    const dx=to.x-from.x,dy=to.y-from.y,high=70+Math.abs(dx)*.12;
    const at=t=>`translate(-50%,-50%) translate(${dx*t}px,${dy*t-Math.sin(Math.PI*t)*high}px) rotate(${t*360}deg) scale(${1.5-t*.5})`;
    spark('foe-thrown',from,{'--size':to.size+'px','--glow':color},
      [0,.02,.25,.5,.75,.98,1].map(t=>({transform:at(t),opacity:t%1?1:0,offset:t})),{duration:time,delay}).innerHTML=html;
  }
  function dust(cell,color,delay=0){
    const point=cellSpot(cell);
    if(!onScreen(point))return;
    for(let i=0;i<4;i++){
      const side=(i-1.5)*point.size*.42;
      spark('foe-dust',{x:point.x,y:point.y+point.size*.35},{'--glow':color},[
        {transform:'translate(-50%,-50%) scale(.3)',opacity:0},{opacity:.9,offset:.05},
        {transform:`translate(calc(-50% + ${side}px),calc(-50% - ${4+Math.random()*10}px)) scale(1.3)`,opacity:0}
      ],{duration:380,delay,easing:'ease-out'});
    }
  }
  // Lights run from squares to whoever wins or loses by them: 'hp', 'mp' or 'foe'.
  let drainedAt=-Infinity;
  function drain(cells,to,color,words){
    if(quietScreen()||!cells.length)return;
    color=GLOW[color]||color;   // a gem's letter works too
    if(words)namePlate(words);
    drainedAt=performance.now();
    if(calmScreen()){
      cells.forEach(cell=>outline(cell,color,0,900));
      return;
    }
    const goal=meterSpot(to);
    const step=Math.max(1,cells.length/MOST_FLYING);
    cells.slice(0,36).forEach(cell=>outline(cell,color,0,460));
    for(let i=0;i<cells.length;i+=step){
      const from=cellSpot(cells[Math.floor(i)]);
      if(onScreen(from)&&onScreen(goal))fly(from,goal,color,{size:14,delay:i/step*25,time:380,
        landed:i?null:()=>burst(meterSpot(to),color,7,30)});
    }
  }

  // ── PIECES THAT LEAVE ────────────────────────────────
  // A trap closes over its gem.
  function snapTrap(cell){
    const point=cellSpot(cell);
    if(!onScreen(point))return;
    const trap=spark('foe-snap',point,{'--size':point.size*1.25+'px'},
      [{opacity:1},{opacity:1,offset:.75},{opacity:0}],{duration:520});
    trap.innerHTML='<b></b><b></b>';
    [...trap.children].forEach((jaw,i)=>{
      const flip=i?' scaleY(-1)':'',way=i?1:-1;
      jaw.animate([{transform:`translateY(${way*34}%)${flip}`},{transform:`translateY(${way*-22}%)${flip}`,offset:.2},
        {transform:`translateY(${way*-12}%)${flip}`,offset:.32},{transform:`translateY(${way*-18}%)${flip}`}],{duration:460,fill:'both',easing:'ease-in'});
    });
    setTimeout(()=>burst(point,'#ff5a3c',7,point.size*.9),95);
  }
  function breakPiece(cell,look){
    if(look.leave==='snap')snapTrap(cell);
    else burst(cellSpot(cell),look.color,5,(cellSpot(cell)?.size||30)*.8);
  }

  const tileLook=(kind,book)=>({color:'#ffd98c',enter:'land',...book[kind]?.look});
  function lookOf(id){
    const [sort,kind]=id.split(':');
    if(sort==='stone')return STONE;
    if(sort==='gem')return {...GEM_CHANGE,color:GLOW[kind]||'#fff'};
    if(sort==='mark')return tileLook(kind,GEM_MARKS);
    return tileLook(kind,sort==='cover'?COVERS:TILES);
  }

  // ── BEFORE AND AFTER ─────────────────────────────────
  let slides=null,joltRow=null,pulseColor='',saidText='',creeping=false,shot=null;
  function tileKind(tile){
    if(tile===null||tile===undefined)return {};
    if(typeof tile==='object')return {special:tile.special};
    return {color:baseGem(tile),mark:markOf(tile)?tile.charAt(1):''};
  }
  const boardNow=()=>({
    tiles:board.map(row=>row.map(tileKind)),
    squares:Object.fromEntries(Object.entries(squares).map(([key,square])=>[key,square.kind]))
  });
  function photo(){
    if(quietScreen())return null;
    slides=joltRow=null;
    saidText=pulseColor='';
    creeping=false;
    shot=boardNow();
    shot.gems=[...byId('board').children];
    return shot;
  }
  // Lists what came and what left as {'cover:trap':[[r,c],...]}.
  function compare(before){
    const after=boardNow();
    const came={},left={};
    const add=(list,id,cell)=>(list[id]??=[]).push(cell);
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      const cell=[r,c],key=`${r},${c}`;
      const was=before.tiles[r]?.[c]||{},now=after.tiles[r][c];
      if(!slides?.all){
        const old=before.squares[key],next=after.squares[key];
        if(old!==next){
          if(next)add(came,'cover:'+next,cell);
          // A mushroom that grows has not left its square.
          if(old&&COVERS[next]?.look?.from!==old)add(left,'cover:'+old,cell);
        }
      }
      if(slides?.moves.has(key)||joltRow===r)continue;
      if(now.special!==was.special){
        if(now.special)add(came,'tile:'+now.special,cell);
        if(was.special)add(left,'tile:'+was.special,cell);
      }else if(now.color&&was.color){
        if(now.color!==was.color)add(came,now.color==='S'?'stone':'gem:'+now.color,cell);
        if(now.mark!==was.mark){
          if(now.mark)add(came,'mark:'+now.mark,cell);
          if(was.mark&&now.color===was.color)add(left,'mark:'+was.mark,cell);
        }
      }
    }
    return {came,left};
  }

  // Gems glide from their old place. One that leaves the board comes in on the other side.
  function playSlides(){
    const unit=gemAt(0,1).offsetLeft-gemAt(0,0).offsetLeft;
    for(const [key,[r,c]] of slides.moves){
      const [y,x]=key.split(',').map(Number);
      const across=c-x,up=r-y;
      const wraps=!slides.all&&(Math.abs(across)>COLS/2||Math.abs(up)>ROWS/2);
      const dx=wraps&&across?across-Math.sign(across)*COLS:across;
      const dy=wraps&&up?up-Math.sign(up)*ROWS:up;
      if(slides.moves.size<=2*COLS)outline([y,x],'#9fd8ff');
      gemAt(y,x).animate([{transform:`translate(${dx*unit}px,${dy*unit}px)`,opacity:wraps?0:1},{transform:'none',opacity:1}],
        {duration:SLIDE_TIME-90,delay:90,fill:'backwards',easing:'cubic-bezier(.4,0,.3,1)'});
    }
  }
  // Something heavy runs along a row and throws the gems about.
  function playJolt(row){
    const first=cellSpot([row,0]),last=cellSpot([row,COLS-1]);
    if(onScreen(first)&&onScreen(last)){
      const runner=spark('foe-runner',first,{'--size':first.size*1.9+'px'},
        [{transform:'translate(-140%,-55%)'},{transform:`translate(calc(${last.x-first.x}px + 40%),-55%)`}],{duration:430,easing:'linear'});
      runner.innerHTML=foeFace(enemy);
    }
    for(let c=0;c<COLS;c++)gemAt(row,c).animate([{transform:'none'},
      {transform:`translateY(${c%2?-60:55}%) rotate(${c%2?28:-28}deg)`},{transform:'none'}],{duration:300,delay:c*30});
  }
  function playPulse(color){
    board.forEach((row,r)=>row.forEach((tile,c)=>{
      if(baseGem(tile)===color)gemAt(r,c).animate([{transform:'none'},
        {transform:'scale(1.2)',filter:'brightness(1.6)'},{transform:'none'}],{duration:420});
    }));
  }

  // Fire, vines and the like start from the nearest one that was already there.
  function originFor(id,look){
    const [sort,kind]=id.split(':');
    if(!look.creeps&&!creeping)return foeSpot;
    const old=[];
    shot.tiles.forEach((row,r)=>row.forEach((tile,c)=>{
      if(sort==='cover'?shot.squares[`${r},${c}`]===kind:tile[sort==='mark'?'mark':'special']===kind)old.push([r,c]);
    }));
    if(!old.length)return foeSpot;
    return cell=>cellSpot(old.reduce((best,next)=>ORDERS.out(next,cell)<ORDERS.out(best,cell)?next:best));
  }
  // The old gem stays in sight until the new thing takes its place.
  function keepOld([r,c],time){
    const old=shot.gems[r*COLS+c],gem=gemAt(r,c);
    if(!old||old.isConnected||!time)return;
    old.removeAttribute('id');
    old.className='gem foe-old';
    Object.assign(old.style,{left:gem.offsetLeft+'px',top:gem.offsetTop+'px'});
    byId('board').append(old);
    old.animate([{opacity:1},{opacity:1,offset:.99},{opacity:0}],{duration:time,fill:'both'}).finished.then(()=>old.remove(),()=>{});
  }
  function enter(id,cells,start){
    const look=lookOf(id);
    const middle=[0,1].map(i=>cells.reduce((sum,cell)=>sum+cell[i],0)/cells.length);
    const order=ORDERS[look.order];
    if(order)cells=[...cells].sort((a,b)=>order(a,middle)-order(b,middle));
    const gap=Math.min(55,260/cells.length);
    const origin=originFor(id,look);
    const thrown=look.thing&&cells.length<=MOST_FLYING&&origin===foeSpot;
    const replaces=!id.startsWith('cover:')&&!id.startsWith('mark:');   // the gem itself goes
    const air=replaces?FOE_SPOT:thrown?320:look.from?0:200;
    // Without a thing to throw, a few lights still lead the eye from the foe to the squares.
    if(!thrown&&!look.from){
      const step=Math.max(1,cells.length/4);
      for(let i=0;i<cells.length;i+=step)fly(origin(cells[Math.floor(i)]),cellSpot(cells[Math.floor(i)]),look.color,{size:15,delay:start+i*gap,time:air||200});
    }
    cells.forEach((cell,i)=>{
      const gem=gemAt(...cell),delay=start+i*gap;
      const piece=id.startsWith('cover:')?gem.querySelector('.gem-cover'):id.startsWith('mark:')?gem.querySelector('.gem-mark'):gem;
      if(!piece)return;
      if(thrown)throwThing(cell,look.thing,look.color,delay,air);
      if(piece===gem)keepOld(cell,delay+air);
      if(cells.length<=12)outline(cell,look.color,replaces?delay:delay+air,replaces?air+420:620);
      if(look.dust&&cells.length<=12)dust(cell,look.color,delay+air+190);
      // Last, because the lines above measure where the gem is.
      piece.animate(ENTRANCES[look.enter],{duration:300,delay:delay+air,fill:'backwards',easing:'ease-out'});
    });
    return start+gap*cells.length+air+300;
  }

  // Shows what is different since `before`. Returns how long that takes.
  // `falling` means gems are about to fall, so only what left the board is shown.
  function changes(before,{falling=false,delay=0}={}){
    if(quietScreen()||!before)return 0;
    const {came,left}=compare(before);
    const news=Object.keys(came),gone=Object.keys(left);
    const moved=slides||joltRow!==null||pulseColor;
    if(!moved&&!news.length&&!gone.length&&!saidText)return 0;
    if(!falling)renderBoard();
    if(!falling&&!delay)FOE_SHOWS.talk?.('trick');
    if(delay)shot.gems=[];   // a new fight: the gems on screen were from the last one

    const words=saidText||(news.length&&!falling?said(news.map(id=>[lookOf(id),came[id].length])):'');
    if(words)namePlate(words);
    if(calmScreen()){
      if(!falling)for(const id of news)came[id].forEach(cell=>outline(cell,lookOf(id).color,0,1100));
      return 0;
    }

    let start=delay+(performance.now()-drainedAt<60?DRAIN_TIME:0),end=0;
    for(const id of gone){
      const look=lookOf(id),cells=left[id];
      const to=falling?'':typeof look.gone==='function'?look.gone(cells.length):look.gone;
      if(to)drain(cells,to,look.color);
      if(!look.quiet)cells.slice(0,14).forEach(cell=>breakPiece(cell,{...look,leave:''}));
      if(!look.quiet||to)start=delay+DRAIN_TIME;
      end=Math.max(end,start+120);
    }
    if(falling)return 0;
    if(slides)playSlides();
    if(joltRow!==null)playJolt(joltRow);
    if(pulseColor)playPulse(pulseColor);
    if(moved)end=Math.max(end,joltRow===null?SLIDE_TIME:620);
    for(const id of news)end=Math.max(end,enter(id,came[id],start));
    return Math.min(FOE_WAIT,end);
  }
  function said(list){
    for(const [look,count] of list){
      const words=typeof look.says==='function'?look.says(count):look.says;
      if(words)return words;
    }
    return '';
  }

  // ── WHILE GEMS CLEAR ─────────────────────────────────
  // Called just before `cells` leave the board.
  function clearing(cells){
    if(quietScreen()||!enemy||calmScreen())return;
    const sent={};
    const send=(to,color,cell)=>(sent[to+color]??={to,color,cells:[]}).cells.push(cell);
    let pieces=0;
    for(const cell of cells){
      const [r,c]=cell,tile=board[r][c],square=squares[`${r},${c}`];
      const mark=markOf(tile)?tileLook(tile.charAt(1),GEM_MARKS):null;
      const cover=square?tileLook(square.kind,COVERS):null;
      for(const look of [mark,cover]){
        if(!look)continue;
        const to=typeof look.freed==='function'?look.freed():look.freed;
        if(to)send(to,look.color,cell);
        if((look===mark||square.count<=1)&&!look.quiet&&pieces++<12)breakPiece(cell,look);
      }
      const color=baseGem(tile);
      if(enemy.feedsOn&&color===enemy.feedsOn)send('foe',GLOW[color],cell);
    }
    for(const {to,color,cells:from} of Object.values(sent)){
      const goal=meterSpot(to);
      from.slice(0,5).forEach((cell,i)=>{
        const spot=cellSpot(cell);
        if(onScreen(spot)&&onScreen(goal))fly(spot,goal,color,{size:15,delay:140+i*45,time:380,landed:i?null:()=>burst(meterSpot(to),color,7,30)});
      });
    }
  }
  // Clearing gems beside a special tile, such as an egg, cracks it.
  function chipped(cells){
    if(quietScreen()||calmScreen())return;
    for(const [r,c] of cells){
      const tile=board[r][c],look=tileLook(tile.special,TILES);
      gemAt(r,c).animate([{transform:'none'},{transform:'translateX(-9%) rotate(-7deg)'},{transform:'translateX(9%) rotate(7deg)'},{transform:'none'}],{duration:170,iterations:2});
      burst(cellSpot([r,c]),look.color,tile.counter<=0?10:4,tile.counter<=0?48:26);
      if(tile.counter<=0&&look.freed)drain([[r,c]],look.freed,look.color);
    }
  }
  // A special tile goes off on the last row.
  function landed(column,kind){
    if(quietScreen()||calmScreen())return;
    const cell=[ROWS-1,column],{color}=tileLook(kind,TILES);
    burst(cellSpot(cell),color,16,70);
    drain([cell],'hp',color);
  }

  // ── AN ATTACK ────────────────────────────────────────
  // A panel over the board: who attacks and how hard, then what it did to the hero.
  // The number is big at first, then waits above the board so the gems can be seen.
  const WINDUP=650,HIT_BIG=1250,HIT_STAYS=2700;
  let hitPanel=null,hitTimers=[];
  function closeHit(){
    hitTimers.forEach(clearTimeout);
    hitTimers=[];
    hitPanel?.remove();
    hitPanel=null;
  }
  function pose(name){
    const face=byId('e-art');
    face.classList.remove('enemy-winding','enemy-lunging','reeling');
    if(!name)return;
    void face.offsetWidth;
    face.classList.add(name);
  }
  function strike(damage){
    if(quietScreen())return 0;
    closeHit();
    const box=boxOnPage(byId('board'));
    if(!box.width)return 0;
    const panel=hitPanel=document.createElement('div');
    panel.className='hit-call';
    panel.setAttribute('aria-hidden','true');
    const middle=Math.max(150,Math.min(viewHeight()-150,box.top+box.height*.4));
    panel.style.left=box.left+box.width/2+'px';
    panel.style.top=middle+'px';
    panel.style.setProperty('--rise',Math.max(44,box.top+18)-middle+'px');
    panel.innerHTML=`${foeFace(enemy)}<div><small><b></b> attacks!</small><strong>${art('sign_foe')} ${damage}</strong><em></em></div>`;
    panel.querySelector('small b').textContent=enemy.name;
    document.body.append(panel);
    pose('enemy-winding');
    hitTimers=[setTimeout(closeHit,4000)];   // if the player leaves before it lands
    return WINDUP;
  }
  // `kind` is 'hurt' or 'safe'. True if there was an attack to finish.
  function finishStrike(kind,text,note=''){
    const panel=hitPanel;
    if(!panel||panel.dataset.kind)return false;
    panel.dataset.kind=kind;
    panel.querySelector('strong').textContent=text;
    panel.querySelector('em').innerHTML=note;
    pose('enemy-lunging');
    if(kind==='hurt'&&!calmScreen())clawMarks();
    hitTimers.forEach(clearTimeout);
    hitTimers=[
      setTimeout(()=>pose(),480),
      setTimeout(()=>panel.classList.add('parked'),HIT_BIG),
      setTimeout(()=>panel.classList.add('gone'),HIT_STAYS-250),
      setTimeout(closeHit,HIT_STAYS)
    ];
    return true;
  }
  function clawMarks(){
    const box=boxOnPage(byId('board')),size=Math.min(box.width,420);
    for(let i=0;i<3;i++)spark('foe-claw',{x:box.left+box.width/2+(i-1)*size*.24,y:Math.max(160,Math.min(viewHeight()-160,box.top+box.height*.4))},{'--size':size+'px'},[
      {transform:'translate(-50%,-50%) rotate(24deg) scaleY(0)',opacity:1},{transform:'translate(-50%,-50%) rotate(24deg) scaleY(1)',opacity:1,offset:.3},
      {transform:'translate(-50%,-50%) rotate(24deg) scaleY(1.05)',opacity:0}],{duration:620,delay:i*50,easing:'ease-out'});
  }

  FOE_SHOWS={
    strike,
    landedHit:(damage,blocked)=>finishStrike('hurt',`−${damage} HP`,blocked?`${coin('shield')} ${blocked} blocked`:''),
    blocked:()=>finishStrike('safe','Blocked!'),
    photo,changes,clearing,chipped,landed,drain,
    // For the plate, when the words beside the piece do not fit.
    say(text){saidText=text;},
    // The same plate, but right now.
    words(text){if(!quietScreen())namePlate(text);},
    // The number of a hit moves out of the way early, because something else happens on the board.
    park(){hitPanel?.classList.add('parked');},
    // [[from,to],...]. `all` is for a move of the whole board, covers too.
    slide(moves,all=false){
      const before=slides?.moves??new Map();   // two slides in one turn add up
      slides={all,moves:new Map([...before,...moves.map(([from,to])=>[to.join(),before.get(from.join())??from])])};
    },
    // New pieces spread from old ones, not from the foe.
    creep(){creeping=true;},
    jolt(row){joltRow=row;},
    pulse(color){pulseColor=color;}
  };
}
