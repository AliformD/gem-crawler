'use strict';
// Long cascades and bombs: what is shown, that the board ends up right, and no errors.
// Run against the README server: node tests/browser_cascade.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,900,false],['phone',390,844,true],['calm',1366,900,false]].map(async([name,width,height,phone])=>{
    const calm=name==='calm';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:calm?'reduce':'no-preference'})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',line=>line.type()==='error'&&/Error:/.test(line.text())&&errors.push(line.text()));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    // `above` holds the gems that wait over each column, the next one last.
    const play=(rows,above,swap)=>page.evaluate(async([rows,above,swap])=>{
      const seen={calls:[],shade:0,fuse:0,blasted:0,falls:0,beam:0,still:0,flickers:0};
      const look=new MutationObserver(list=>list.forEach(({addedNodes})=>addedNodes.forEach(node=>{
        if(node.classList?.contains('cascade-call'))setTimeout(()=>seen.calls.push(node.textContent));
        if(node.classList?.contains('cascade-shade'))seen.shade++;
        if(node.classList?.contains('blast-beam'))seen.beam++;
      })));
      look.observe(document.body,{childList:true,subtree:true});
      const fuses=lightFuses,falls=drawFall,blast=showBlast;
      lightFuses=bombs=>{fuses(bombs);seen.fuse+=bombs.length;seen.still+=document.querySelectorAll('.fuse-lit').length;
        const [r,c]=bombs[0],flicker=byId(`cell-${r}-${c}`).getAnimations().find(item=>item.effect.getKeyframes().length>5);
        seen.flickers=flicker?.effect.getKeyframes().filter(({filter})=>Number(filter.match(/brightness\((.+)\)/)?.[1])>1).length??0;};
      drawFall=spawned=>{falls(spawned);if(document.querySelector('#board').classList.contains('falling'))seen.falls++;};
      showBlast=(...args)=>{const extra=blast(...args);seen.blasted+=document.querySelectorAll('.gem.blasted').length;return extra;};
      board=rows.map(row=>[...row]);waitingGems=board[0].map((_,c)=>[...(above[c]||'')]);
      enemy.hp=enemy.maxHp=99999;movesLeft=3;combo=0;resolving=transitioning=false;renderAll();
      const clean=!findMatches().length;
      await doSwap(...swap);
      const drawn=[...document.querySelectorAll('#board>.gem')].map(gem=>gem.dataset.t).join(''),real=board.flat().map(baseGem).join('');
      look.disconnect();lightFuses=fuses;drawFall=falls;showBlast=blast;waitingGems=null;
      const extras=()=>document.querySelectorAll('.cascade-shade,.blast-beam,.blast-flash,.fx.cascade-call').length;
      for(let i=0;extras()&&i<50;i++)await new Promise(done=>setTimeout(done,100));
      return {...seen,clean,same:drawn===real,bombs:real.split('K').length-1,left:extras(),pace};
    },[rows,above,swap]);
    await page.evaluate(()=>{startGame('warlord',1,'7KQ3XC');preferences.taunts=false;document.querySelector('.map-node.open').click();
      randGem=()=>'S';
    });
    await page.waitForTimeout(1200);
    await page.evaluate(()=>document.getElementById('board').scrollIntoView({block:'center'}));
    const plain=Array.from({length:12},(_,r)=>Array.from({length:12},(_,c)=>'RBGYP'[(c+2*r)%5]));
    const paint=changes=>{const rows=plain.map(row=>[...row]);for(const [r,c,gem] of changes)rows[r][c]=gem;return rows.map(row=>row.join(''));};

    // A bomb falls in beside another one: both light up, then clear their row.
    const picture=shots&&(async()=>{await page.waitForTimeout(1150);await page.screenshot({path:`${shots}/fuse-${name}.png`});await page.waitForTimeout(360);await page.screenshot({path:`${shots}/blast-${name}.png`});})();
    const pair=await play(paint([[2,9,'K'],[2,10,'B'],[3,10,'B'],[4,11,'B'],[4,10,'Y']]),{10:'PRK'},[4,10,4,11]);
    await picture;
    assert.ok(pair.clean&&pair.same,`${name} ${JSON.stringify(pair)}`);
    assert.equal(pair.bombs,0);
    assert.equal(pair.fuse,2);
    assert.equal(pair.left,0);
    assert.equal(pair.still,calm?2:0);
    assert.equal(pair.flickers,calm?0:7);
    assert.equal(pair.beam,calm?0:1);
    assert.equal(pair.blasted,calm?0:12);

    // Four clears in one column, each made of the gems that fell in.
    const deep=await play(paint([[0,10,'B'],[1,10,'B'],[2,11,'B'],[2,10,'Y']]),{10:'PRNNNGGGRRR'},[2,10,2,11]);
    assert.ok(deep.clean&&deep.same,`${name} ${JSON.stringify(deep)}`);
    assert.deepEqual(deep.calls,calm?[]:['Cascade 3!','Cascade 4!']);
    assert.equal(deep.shade,calm?0:2);
    assert.equal(deep.left,0);
    assert.ok(calm?!deep.falls:deep.falls>=4);
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
