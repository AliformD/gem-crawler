'use strict';
// Make a card, a better rank and a bigger case in the Card Workshop, then bring cards
// on a run. Run against the README server: node tests/browser_workshop.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
const setup=()=>{
  const place=camp();
  Object.assign(place.built,{hall:4,scriptorium:2,workshop:2,smithy:1});
  store().gold=2000;
  place.cleared=plotsInReach().slice(1);
  for(const id in place.built)place.plots[id]??=homePlot(id);
  for(const good in GOODS)place[good]=400;
  Object.assign(place,{paper:20,leaf:12,seal:4});
  for(const key in place.gems)place.gems[key]=GEMS[key].size===1?30:5;
  hire(place,{name:'Mora',skills:{scribing:2}});
  hire(place,{name:'Bram',skills:{leather:1}});
  profile.career={stats:{},done:['wins1','combo5']};
  profile.made.plans=['hex','haste','war_banner'];
  Object.assign(profile.made.cards,{mend:1,fireball:2,masterwork:1});
  saveMeta();
  showCamp();
  campView='village';
  renderCamp();
};
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['phone',390,844,true]].map(async([name,width,height,phone])=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:'reduce'})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    const shot=async part=>{if(shots){await page.waitForTimeout(400);await page.screenshot({path:`${shots}/${part}-${name}.png`});}};
    // The big button must be in view and not covered by anything.
    const inView=selector=>page.evaluate(selector=>{
      const button=document.querySelector(selector),box=button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
    },selector);
    const pass=()=>page.evaluate(()=>{for(let i=0;i<6;i++)campStep();for(const worker of camp().workers){worker.energy=5;worker.hurt=0;}renderCamp();renderWorkshop();});
    await page.evaluate(setup);
    await page.evaluate(()=>{campPick='workshop';renderCamp();});
    await page.click('.open-workshop');
    // An achievement card is among the blueprints.
    await page.click('[data-pick=drawn_bow]');
    assert.ok(await inView('#workshop-go'),name);
    await shot('blueprints');
    await page.click('#workshop-go');
    assert.match(await page.textContent('#workshop-now'),/Make Drawn Bow/);
    assert.ok(await page.isDisabled('#workshop-go'));
    await pass();
    await page.click('[data-made=made]');
    await page.click('[data-pick=drawn_bow]');
    assert.match(await page.textContent('#workshop-pick'),/Rank 2/);
    await page.click('#workshop-go');
    await pass();
    await page.click('[data-pick=cardcase]');
    assert.ok(await inView('#workshop-go'),name);
    await page.click('#workshop-go');
    await pass();
    await shot('my-cards');
    assert.equal(await page.evaluate('[madeRank("drawn_bow"),cardSlots()].join()'),'2,5');
    // Cards without a blueprint are in the binder.
    assert.equal(await page.locator('[data-pick=stir]').count(),0);
    assert.ok(await page.evaluate('workshopMenu.scrollWidth<=workshopMenu.clientWidth+1'));
    await page.click('#workshop-menu > button');
    await page.click('#camp-close');
    // The simple cards are packed already. A better card takes the place of the last one.
    await page.evaluate(()=>showTitlePage('heroes'));
    await page.locator('.cc[data-c=R]').first().click();
    if(await page.locator('#hero-play').isVisible())await page.locator('#hero-play').click();
    const pick=key=>page.click(`[data-shelf=left] .thing[data-key="${key}"]`);
    await pick('drawn_bow 2');
    await pick('masterwork 1');
    assert.equal(await page.evaluate('packing.pack.cards.map(card=>card.id).join()'),'fireball,mend,iron_wall,drawn_bow,masterwork');
    // Too few cards: the button says what to do.
    await page.click('[data-shelf=pack] .thing[data-key="mend 1"]');
    await page.click('[data-shelf=pack] .thing[data-key="masterwork 1"]');
    assert.ok(await page.isDisabled('#pack-start'));
    assert.match(await page.textContent('#pack-start'),/Pick 1 more card/);
    assert.match(await page.textContent('#store-note'),/World 1 needs a deck of at least 6 cards/);
    await shot('too-few');
    await pick('masterwork 1');
    await shot('packing');
    await page.click('#pack-start');
    assert.equal(await page.evaluate('deck.map(card=>card.id+card.rank).join()'),'fireball2,iron_wall1,drawn_bow2,masterwork1');
    // After a reload both sides still have them, and next time they are packed already.
    await page.reload();
    assert.equal(await page.evaluate('[profile.run.deck.length,madeRank("fireball")].join()'),'4,2');
    await page.evaluate('forgetRun()');
    await page.evaluate(()=>showTitlePage('heroes'));
    await page.locator('.cc[data-c=R]').first().click();
    if(await page.locator('#hero-play').isVisible())await page.locator('#hero-play').click();
    assert.equal(await page.locator('[data-shelf=pack] .thing-card').count(),4);
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
