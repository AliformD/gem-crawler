'use strict';
// The page grows on a big screen, the fight fits without scrolling in every layout, and
// panels can be dragged. Run against the README server: node tests/browser_big_screen.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
(async()=>{
  const browser=await chromium.launch();
  const open=async(width,height,phone=false)=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'})).newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    await page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(box=>box.close());pickHero('warlord');});
    if(await page.locator('#hero-play').isVisible())await page.click('#hero-play');
    await page.evaluate(()=>document.querySelector('.map-node.open').click());
    await page.waitForFunction(()=>document.getElementById('screen-game').classList.contains('active')&&document.querySelector('.hand-card'));
    return {page,errors};
  };
  // The board takes its size a moment after the panels moved.
  const fits=page=>page.waitForFunction(()=>document.documentElement.scrollHeight<=document.documentElement.clientHeight+1&&document.documentElement.scrollWidth<=document.documentElement.clientWidth,null,{timeout:4000}).then(()=>true,()=>false);
  await Promise.all([[3823,2123],[2549,1415],[1920,950],[1366,768]].map(async([width,height])=>{
    const {page,errors}=await open(width,height);
    for(const layout of ['big','cards','log','small']){
      await page.evaluate(layout=>chooseLayout(layout),layout);
      if(shots)await page.screenshot({path:`${shots}/${layout}-${width}.png`});
      assert.ok(await fits(page),`${layout} at ${width}`);
      const used=await page.evaluate(()=>document.querySelector('.main-area').getBoundingClientRect().width/innerWidth);
      assert.ok(used>.85||layout==='small',`${layout} at ${width} uses ${used}`);
    }
    // Tips stand at the gem they explain.
    await page.evaluate(()=>{chooseLayout('big');scrollTo(0,0);});
    await page.hover('#cell-5-5');
    await page.waitForFunction(()=>!tipBox.hidden);
    const gap=await page.evaluate(()=>{const tip=tipBox.getBoundingClientRect(),gem=document.getElementById('cell-5-5').getBoundingClientRect();return Math.abs(tip.left+tip.width/2-gem.left-gem.width/2)/gem.width;});
    assert.ok(gap<.3,`tip is ${gap} gems away`);
    assert.deepEqual(errors,[]);
  }));
  {
    const {page,errors}=await open(3823,2123);
    await page.click('.log-card .card-title',{clickCount:3});
    await page.waitForSelector('#move-bar:not([hidden])');
    const drag=async(panel,x,y)=>{
      const box=await page.locator(`[data-panel-id=${panel}]`).boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+20);
      await page.mouse.down();
      await page.mouse.move(x,y,{steps:5});
      await page.mouse.up();
      return page.evaluate(()=>preferences.fightLayout);
    };
    assert.equal(await drag('log',1900,2100),'enemy,hero,relics/powers,cards/log');
    assert.equal(await drag('cards',500,180),'cards,enemy,hero,relics/powers/log');
    // At the side of another panel both become small and share the row.
    const hero=await page.locator('[data-panel-id=hero]').boundingBox();
    assert.equal(await drag('enemy',hero.x+hero.width*.95,hero.y+hero.height/2),'cards,hero.s+enemy.s,relics/powers/log');
    await page.click('[data-resize=log]');
    await page.click('[data-step="-1"]');
    await page.click('#move-bar .main');
    await page.reload();
    assert.equal(await page.evaluate(()=>layoutText(readLayout(preferences.fightLayout))),'cards,hero.s+enemy.s,relics/powers/log.s');
    assert.equal(await page.evaluate(()=>preferences.boardSize),90);
    assert.deepEqual(errors,[]);
  }
  {
    // A corner of the board changes its size in steps, and the cards below grow.
    const {page,errors}=await open(3823,2123);
    await page.evaluate(()=>chooseLayout('cards'));
    const look=()=>page.evaluate(()=>({share:preferences.boardSize,board:boardElement.getBoundingClientRect().width,card:document.querySelector('.hand-card').getBoundingClientRect().width}));
    const big=await look(),corner=await page.locator('[data-corner=br]').boundingBox(),x=corner.x+corner.width/2,y=corner.y+corner.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x-130,y-200,{steps:5});
    await page.mouse.up();
    await page.waitForTimeout(200);
    const small=await look();
    assert.ok(small.share<100&&small.board<big.board&&small.card>big.card,JSON.stringify([big,small]));
    assert.ok(await fits(page));
    await page.mouse.move(x+300,y+300);
    assert.equal((await look()).share,small.share,'the drag has ended');
    assert.deepEqual(errors,[]);
  }
  {
    const {page,errors}=await open(390,844,true);
    assert.equal(await page.evaluate(()=>uiScale),1);
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('[data-panel-id]')].map(panel=>panel.dataset.panelId).join()),'enemy,hero,relics,cards,powers,log');
    await page.evaluate(()=>{openGameMenu();showMenuTab('settings');});
    for(const id of ['set-size','set-layout','move-panels'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
    assert.deepEqual(errors,[]);
  }
  await browser.close();
  console.log('big screen: ok');
})().catch(error=>{console.error(error);process.exit(1);});
