'use strict';
// Highlighting one kind of gem: by resting the mouse, by key and by a long press.
// Run against the README server: node tests/browser_find_gems.cjs [folder for pictures] [port]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [,,shots,port=8765]=process.argv;
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['big',3823,2123,false],['phone',390,844,true]].map(async([name,width,height,phone])=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone&&shots?2:1})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.addInitScript(()=>{
      // Buttons the player chose before this key existed: F already means Info.
      if(!localStorage.gc_buttons)localStorage.gc_buttons=JSON.stringify({info:{pad:3,key:'f'}});
    });
    await page.goto(`http://127.0.0.1:${port}/`);
    assert.deepEqual(await page.evaluate(()=>[bindings.info.key,bindings.find.key]),['f','g']);
    await page.evaluate(()=>{
      bindings=startButtons();
      profile.unlocked=Object.keys(CLASSES);
      startGame('wildcard',1,'7KQ3XC');preferences.taunts=false;document.querySelector('.map-node.open').click();
    });
    await page.waitForTimeout(1500);
    const reset=()=>page.evaluate(()=>{
      board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYP'[(c+2*r)%5]));
      board[1][1]='S';board[2][7]='K';board[3][3]='R+';board[5][5]='B+';board[6][1]='D';board[7][7]='N';
      board[4][4]='R';board[4][5]='r';board[8][2]={special:'egg',type:'X',counter:3};squares={};
      settleBoard=async()=>{};enemy.onMove=null;enemy.hp=enemy.maxHp=99999;enemy.timer=99;movesLeft=3;selected=null;resolving=transitioning=false;
      renderAll();stopFinding();
      boardElement.scrollIntoView({block:'center'});
    });
    const at=(r,c)=>page.evaluate(([r,c])=>{const b=document.getElementById(`cell-${r}-${c}`).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];},[r,c]);
    const lit=()=>page.evaluate(()=>boardElement.classList.contains('finding')?
      {kind:finding,right:[...document.querySelectorAll('#board>.gem[id]')].every(gem=>gem.hasAttribute('data-found')===(findKind(gem.dataset.r,gem.dataset.c)===finding)),
        count:document.querySelectorAll('[data-found]').length}:null);
    const snap=async what=>{if(shots)await page.screenshot({path:`${shots}/${name}-${what}.png`});};
    await reset();
    if(phone){
      const cdp=await page.context().newCDPSession(page);
      const hold=async([x,y],time)=>{
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        await page.waitForTimeout(time);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await page.waitForTimeout(350);
      };
      await hold(await at(3,3),1000);
      assert.equal(await lit(),null,'one second is too short');
      await page.evaluate(()=>{selected=null;renderAll();});
      await hold(await at(3,3),2300);
      assert.equal((await lit()).kind,'R');
      assert.equal(await page.evaluate(()=>selected),null,'letting go picks nothing');
      await snap('red');
      await page.touchscreen.tap(...await at(5,5));
      assert.deepEqual(await page.evaluate(()=>selected),[5,5],'a tap still picks');
      assert.equal((await lit()).kind,'R','picking a gem keeps the light');
      await page.evaluate(()=>{selected=null;renderAll();});
      await hold(await at(3,3),2300);
      assert.equal(await lit(),null,'hold again to stop');
    }else{
      await snap('before');
      await page.mouse.move(...await at(3,3));
      await page.waitForTimeout(3200);
      assert.equal(await lit(),null,'not before 4 seconds');
      await page.waitForTimeout(1200);
      let now=await lit();
      assert.equal(now.kind,'R');
      assert.ok(now.right&&now.count>20);
      assert.ok(await page.evaluate(()=>document.getElementById('cell-4-5').hasAttribute('data-found')&&tipBox.hidden),'charged red gems count, no tip in the way');
      await page.waitForTimeout(300);
      await snap('red');
      // Looking around and picking a gem keep it. Leaving the board ends it.
      await page.mouse.move(...await at(5,5),{steps:4});
      await page.mouse.click(...await at(5,5));
      assert.equal((await lit()).kind,'R');
      assert.ok((await lit()).right);
      await page.evaluate(()=>{selected=null;renderAll();});
      await page.mouse.move(2,2);
      assert.equal(await lit(),null);
      // The key: on, over to another kind, off.
      for(const [spot,kind] of [[[1,1],'S'],[[8,2],'egg'],[[2,7],'K'],[[7,7],'N'],[[5,5],'B']]){
        await page.mouse.move(...await at(...spot));
        await page.keyboard.press('f');
        now=await lit();
        assert.equal(now.kind,kind);
        assert.ok(now.right);
        if(kind==='egg')await snap('egg');
      }
      await page.keyboard.press('f');
      assert.equal(await lit(),null);
      // An undone swap keeps it, a real move ends it.
      await page.keyboard.press('f');
      await page.evaluate(()=>doSwap(5,5,5,6));
      await page.waitForTimeout(100);
      assert.equal((await lit())?.kind,'B','undone swap');
      await page.evaluate(async()=>{board[9]=[...'RRBRYGPYGPYG'];board[8][2]='R';renderAll();finding='R';foundBoard=boardKinds();showFound();await doSwap(8,2,9,2);});
      assert.equal(await lit(),null,'a move ends it');
      // Hidden gems don't give their color away.
      await page.evaluate(()=>{board=board.map(row=>row.map(tile=>typeof tile==='string'?tile:'G'));squares={'3,3':{kind:'sea_ink',count:1}};board[3][3]='R';renderAll();});
      assert.equal(await page.evaluate(()=>findKind(3,3)),'sea_ink');
      // Arrow keys choose the gem too.
      await page.evaluate(()=>{cursorRow=0;cursorCol=0;boardElement.focus();});
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('f');
      assert.equal(await page.evaluate(()=>finding===findKind(0,1)),true);
      // A menu in front stops the waiting.
      await page.evaluate(()=>{stopFinding();openGameMenu();toggleFinding();});
      assert.equal(await lit(),null);
    }
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
