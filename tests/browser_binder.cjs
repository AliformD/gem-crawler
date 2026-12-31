'use strict';
// Look through the Card Binder: unknown, met and owned cards, all ranks up close, the way
// to the workshop, and permanent upgrades at a campsite.
// Run against the README server: node tests/browser_binder.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
const setup=()=>{
  Object.assign(camp().built,{hall:4,workshop:3,smithy:1});
  profile.career={stats:{},done:['wins1','combo5']};
  profile.unlocked=['warlord','sentinel'];
  profile.bossCards=['dragon_breath'];
  Object.assign(profile.made,{seen:['mend','hex','lightning','venom','haste'],plans:['hex'],slots:2,
    cards:{fireball:3,drawn_bow:2,masterwork:1,regrowth:4,quick_draw:1},ink:{masterwork:0,drawn_bow:1}});
  loadMeta('warlord').ranks={heavy_strike:2};
  loadMeta('warlord').ink={heavy_strike:3};
  saveMeta();
};
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['phone',390,844,true]].map(async([name,width,height,phone])=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:'reduce'})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>{errors.push(String(error));console.error(name,error.stack);});
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    const shot=async part=>{if(shots){await page.waitForTimeout(400);await page.screenshot({path:`${shots}/${part}-${name}.png`});}};
    const fits=()=>page.evaluate(()=>{const box=document.getElementById('binder-menu');return box.scrollWidth<=box.clientWidth+1&&box.scrollHeight<=box.clientHeight+1;});
    // A new player knows only the Warlord's cards.
    await page.evaluate(()=>{if(!gameMenu.open)openGameMenu();showMenuTab('settings');});
    await page.click('#open-binder');
    assert.equal(await page.locator('.pocket.own').count(),2,name);
    assert.ok(await page.locator('.pocket.unknown').count()>=5);
    await page.click('[data-part=mine]');
    assert.equal(await page.locator('.pocket.own').count(),4,'the simple cards');
    if(phone)await page.click('#binder-next');
    assert.match(await page.textContent('.binder-note'),/Card Workshop/);
    await shot('empty');
    await page.click('.binder-note [data-look=village]');
    assert.equal(await page.evaluate('campBox.open&&campView'),'village');
    await page.evaluate('closeCamp()');
    await page.evaluate(()=>{if(!gameMenu.open)openGameMenu();showMenuTab('settings');});
    await page.click('#open-binder');
    await page.click('#binder-close');
    await page.evaluate(setup);
    await page.evaluate(()=>{if(!gameMenu.open)openGameMenu();showMenuTab('settings');});
    await page.click('#open-binder');
    assert.equal(await page.locator('.pocket.own').count(),8);
    assert.ok(await fits(),name);
    await shot('mine');
    await page.click('[data-pocket=drawn_bow]');
    assert.equal(await page.locator('.look-rank').count(),4);
    assert.match(await page.textContent('.look-rank.now'),/Yours/);
    assert.match(await page.textContent('[data-rank-of="3"]'),/1 \/ 2 ink/);
    await page.click('[data-rank-of="4"]');
    assert.equal(await page.getAttribute('[data-rank-of="4"]','aria-pressed'),'true');
    await shot('close');
    // Escape goes back to the page, not out of the binder.
    await page.keyboard.press('Escape');
    assert.ok(await page.evaluate('document.getElementById("binder-menu").open&&!binderPick'));
    await page.click('[data-part=earned]');
    // An unknown card gives away nothing but the way to it.
    const hidden=await page.locator('.pocket.unknown').first().getAttribute('data-pocket');
    assert.ok(!(await page.locator(`[data-pocket=${hidden}]`).innerHTML()).includes(await page.evaluate(id=>CARDS[id].name,hidden)));
    await shot('achievements');
    await page.click(`[data-pocket=${hidden}]`);
    assert.match(await page.textContent('.look-side'),/Unknown card/);
    await shot('unknown');
    await page.click('.look-back');
    await page.click('[data-part=found]');
    await shot('found');
    const before=await page.textContent('#binder-page');
    await page.click('#binder-next');
    assert.notEqual(await page.textContent('#binder-page'),before);
    assert.ok(await fits(),name);
    await page.click('#binder-prev');
    for(const part of ['heroes','drops','handmade']){await page.click(`[data-part=${part}]`);assert.ok(await fits(),part);await shot(part);}
    // From a card straight to the workshop.
    await page.click('[data-part=mine]');
    await page.click('[data-pocket=masterwork]');
    await page.click('[data-look=workshop]');
    assert.match(await page.textContent('#workshop-pick'),/Masterwork Blade/);
    await page.click('#workshop-binder');
    assert.ok(await page.evaluate('document.getElementById("binder-menu").open'));
    await page.click('#binder-close');
    await page.click('#workshop-menu > button');
    await page.click('#camp-close');
    // A brought card is upgraded for good, a found one for this run.
    await page.evaluate(()=>{
      startGame('warlord',1,'7KQ3XC','',{...freshStore(),cards:[newCard('drawn_bow',2)]});
      deck.push(newCard('hex'));
      bag=Array(2).fill('ink');
      saveRun();
      showDeckScreen('upgrade',()=>showMapScreen());
    });
    assert.equal(await page.locator('.keep-tag.mine:visible').count(),6);
    assert.equal(await page.locator('.keep-tag:not(.mine):visible').count(),1);
    await shot('campsite');
    await page.locator('#ov-grid .game-card',{hasText:'Drawn Bow'}).click();
    if(await page.locator('#up-confirm').isVisible())await page.click('#up-confirm');
    assert.equal(await page.evaluate('[madeRank("drawn_bow"),bag.length].join()'),'3,1');
    await shot('map');
    await page.click('#map-binder');
    assert.equal(await page.getAttribute('[data-pocket=drawn_bow]','data-rank'),'3');
    await page.reload();
    assert.equal(await page.evaluate('madeRank("drawn_bow")'),3);
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
