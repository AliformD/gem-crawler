'use strict';
// Swap goods with a neighbor, by mouse and by touch.
// Run against the README server: node tests/browser_trade.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
const setup=()=>{
  const place=camp();
  Object.assign(place.built,{hall:5,market:1});
  for(const id in place.built)place.plots[id]??=homePlot(id);
  for(const key of TRADE_GOODS)addStock(key,120-inStock(key));
  store().gold=300;
  const {towns}=tradeState();
  for(const id in towns)for(const key of TRADE_GOODS)towns[id].stock[key]=restLevel(id,key);
  towns.stonehollow.rush={key:'stone',push:RUSH_PUSH,left:6};
  towns.stonehollow.stock.stone=1.95;
  towns.stonehollow.stock.P=.02;
  saveMeta();
  showCamp();
  campView='village';
  campPick='market';
  renderCamp();
};
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['phone',390,844,true],['small-phone',360,640,true]].map(async([name,width,height,phone])=>{
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:'reduce'})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    await page.evaluate(setup);
    await page.click('.open-trade');
    assert.equal(await page.locator('[data-town]').count(),3,'two neighbors are still closed');
    await page.click('[data-town=stonehollow]');
    assert.match(await page.textContent('#trade-news'),/far more stone/);
    assert.ok(await page.isDisabled('#trade-go'));
    await page.click('[data-more=stone]');
    await page.click('[data-more=stone]');
    await page.click('[data-less=wood]');
    assert.equal(await page.evaluate('document.activeElement.dataset.less'),'wood','the focus stays on the button');
    if(shots){await page.waitForTimeout(400);await page.screenshot({path:`${shots}/trade-${name}.png`});}
    // Everything fits, and the big button can be pressed.
    assert.ok(await page.evaluate('tradeMenu.scrollWidth<=tradeMenu.clientWidth+1&&tradeMenu.scrollHeight<=tradeMenu.clientHeight+1'),name);
    assert.ok(await page.evaluate(`document.getElementById('trade-goods').clientHeight>=${height>700?250:110}`),name);
    const gold=await page.evaluate(`dealValue('stonehollow',tradeDeal).gold`);
    await page.click('#trade-go');
    assert.equal(await page.evaluate('[inStock("stone"),inStock("wood"),store().gold].join()'),`140,110,${300+gold}`);
    // Passing zero always stops there.
    await page.click('[data-more=food]');
    await page.click('[data-step="50"]');
    await page.click('[data-less=food]');
    assert.equal(await page.evaluate('tradeDeal.food'),0);
    await page.click('#trade-menu .trade-head button');
    await page.reload();
    assert.equal(await page.evaluate('[inStock("stone"),store().gold].join()'),`140,${300+gold}`,'the trade is saved');
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
