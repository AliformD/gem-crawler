'use strict';
// Look at the map from the shop, and find cards in the binder.
// Run against the README server: node tests/browser_peek.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['phone',390,844,true]].map(async([name,width,height,phone])=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[],press=place=>phone?page.tap(place):page.click(place);
    page.on('pageerror',error=>errors.push(error.stack));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    await page.evaluate(()=>{
      startGame('warlord',1,'7KQ3XC');
      bag=['trail_rope'];
      travelToNode(mapData.nodes.find(node=>node.type==='shop').id);
    });
    const state=()=>page.evaluate(()=>JSON.stringify([currentNodeId,bag,player.gold,profile.run,mapData.nodes[currentNodeId].stock.map(item=>item.name)]));
    const before=await state();
    await press('#shop-map');
    assert.equal(await page.evaluate(()=>document.getElementById('screen-map').classList.contains('active')),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'the map fits');
    for(const id of ['map-deck','map-camp','map-bag'])assert.equal(await page.isVisible('#'+id),false,id);
    // The next stop can be read, but not entered, and the village stays shut.
    await press('.map-node.open');
    assert.equal(await page.isVisible('#map-look'),true);
    assert.equal(await page.locator('#map-go').count(),0);
    await page.keyboard.press('v');
    assert.equal(await page.evaluate(()=>!!document.querySelector('dialog[open]')),false);
    await press('#map-back');
    assert.equal(await page.isVisible('#shop-map'),true);
    assert.equal(await state(),before,'the shop is as it was');
    // Leaving the run from the map leaves nothing behind.
    await press('#shop-map');
    await page.evaluate(()=>{leaveRun();resumeRun();});
    assert.equal(await page.isVisible('#map-back'),false);
    assert.equal(await page.isVisible('#map-deck'),true);

    await page.evaluate(()=>{Object.assign(profile.made,{seen:['hex','venom']});showBinder();});
    const found=()=>page.evaluate(()=>[...document.querySelectorAll('[data-pocket]')].map(pocket=>pocket.dataset.pocket));
    await page.fill('#binder-search','firbal');
    assert.deepEqual(await found(),['fireball']);
    await page.fill('#binder-search','shield');
    assert.ok((await found()).includes('iron_wall'),'by what it does');
    await page.fill('#binder-search','lightning');
    assert.deepEqual(await found(),[],'an unknown card stays a secret');
    assert.equal(await page.isVisible('.no-card'),true);
    await page.press('#binder-search','Escape');
    assert.equal(await page.isVisible('#binder-menu'),true);
    assert.ok((await found()).length>4);
    await page.fill('#binder-search','mend');
    await press('[data-part=heroes]');
    assert.equal(await page.inputValue('#binder-search'),'');
    assert.equal(await page.evaluate(()=>{const box=document.getElementById('binder-menu');return box.scrollWidth<=box.clientWidth+1&&box.scrollHeight<=box.clientHeight+1;}),true);
    assert.deepEqual(errors,[]);
    console.log(name,'map and search passed');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
