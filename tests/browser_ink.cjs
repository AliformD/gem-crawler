'use strict';
// Upgrades of every hero's own cards last into the next run, ink that is not enough is
// kept and explained, and a window that can't save any more says so.
// Run against the README server: node tests/browser_ink.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
const GAME='http://127.0.0.1:8765/';
(async()=>{
  const browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1366,height:768},reducedMotion:'reduce',deviceScaleFactor:shots?2:1});
  await context.route('https://**',route=>route.abort());
  const errors=[];
  const open=async()=>{
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror',error=>errors.push(String(error)));
    await page.goto(GAME);
    return page;
  };
  const page=await open();
  const shot=async name=>{if(shots){await page.waitForTimeout(400);await page.screenshot({path:`${shots}/${name}.png`});}};
  // Clicks through a campsite with this much ink in the bag.
  const upgrade=async(name,ink)=>{
    await page.evaluate(ink=>{
      bag=Array(ink).fill('ink');
      const camp=mapData.nodes.find(node=>node.type==='rest');
      currentNodeId=camp.id;
      camp.rewardClaimed=false;
      showStopScreen();
    },ink);
    await page.locator('#ov-grid button',{hasText:'Upgrade a card'}).click();
    await page.locator('#ov-grid button',{hasText:name}).click();
  };
  const nextRun=async hero=>{
    await page.evaluate(()=>returnToTitle());
    await page.reload();
    await page.evaluate(hero=>startGame(hero,1),hero);
    return page.evaluate(()=>Object.fromEntries(classCards.map(card=>[card.id,[card.rank,card.ink]])));
  };
  // Every hero has beaten two worlds, so all four cards of each are open.
  await page.evaluate(()=>{profile.unlocked=Object.keys(CLASSES);for(const hero of profile.unlocked)loadMeta(hero).bestWorld=2;saveMeta();});
  const heroes=await page.evaluate(()=>Object.keys(CLASSES).map(hero=>[hero,Object.values(CARDS).filter(card=>card.hero===hero).map(({id,name})=>({id,name}))]));
  for(const [hero,cards] of heroes){
    for(const {id,name} of cards){
      await page.evaluate(hero=>startGame(hero,1),hero);
      await upgrade(name,2);
      assert.match(await page.textContent('#ov-sub'),/is now rank 2/);
      assert.deepEqual((await nextRun(hero))[id],[2,0],name);
    }
  }
  // One ink is not enough: the card keeps it and says so.
  await page.evaluate(()=>{profile.heroes={};loadMeta('warlord').bestWorld=2;profile.run=null;startGame('warlord',1);});
  await upgrade('Savage Swing',1);
  assert.match(await page.textContent('#ov-sub'),/Savage Swing is still rank 1\. It has 1 of the 2 ink/);
  await shot('half-paid');
  assert.deepEqual((await nextRun('warlord')).savage_swing,[1,1]);
  await upgrade('Savage Swing',1);
  assert.deepEqual((await nextRun('warlord')).savage_swing,[2,0]);
  assert.ok(await page.locator('#save-status').isHidden());
  // A second window saves, so this one stops and warns on the screen that is open.
  const other=await open();
  await other.evaluate(()=>earnShards(1));
  await upgrade('War Cry',2);
  await page.locator('#save-status').waitFor({state:'visible'});
  assert.match(await page.textContent('#save-status'),/another window/);
  await shot('other-window');
  await page.evaluate(()=>showMapScreen());
  assert.ok(await page.locator('#save-status').isVisible());
  await other.close();
  assert.equal((await nextRun('warlord')).savage_swing[0],2);
  assert.ok(await page.locator('#save-status').isHidden());
  assert.deepEqual(errors,[]);
  console.log('ok');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
