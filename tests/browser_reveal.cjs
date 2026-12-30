'use strict';
// New cards are shown when a pack, a page or a campsite gives them.
// Run against the README server: node tests/browser_reveal.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768,false],['phone',390,844,true],['calm',1366,768,false]].map(async([name,width,height,phone])=>{
    const calm=name==='calm';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:calm?'reduce':'no-preference'})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    // Stops the animations at a moment, for a picture.
    const frame=async(part,time)=>{
      if(!shots||calm)return;
      await page.evaluate(at=>document.getAnimations().filter(({effect})=>effect.target.closest?.('.card-reveal')).forEach(item=>{item.pause();item.currentTime=at;}),time);
      await page.screenshot({path:`${shots}/${part}-${time}-${name}.png`});
    };
    // The right cards, face up, with the way on in view.
    const shown=async(part,count)=>{
      await page.evaluate(()=>document.getAnimations().filter(({effect})=>effect.target.closest?.('.card-reveal')).forEach(item=>item.finish()));
      const names=await page.locator('.card-reveal .card-name').allTextContents();
      assert.deepEqual(names,await page.evaluate(n=>deck.slice(-n).map(card=>CARDS[card.id].name),count),`${part} ${name}`);
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.reveal-card,.reveal-card .deck-card')].map(card=>getComputedStyle(card).opacity).filter(value=>value!=='1')),[]);
      assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.reveal-source,.reveal-back')].map(cover=>getComputedStyle(cover).opacity).filter(value=>value!=='0')),[]);
      assert.ok(await page.evaluate(()=>{const box=document.getElementById('overlay'),end=document.getElementById('ov-btn').getBoundingClientRect();
        return box.scrollWidth<=box.clientWidth+1&&end.bottom<=innerHeight&&end.top>=0;}),`${part} ${name} fits`);
      if(shots)await page.screenshot({path:`${shots}/${part}-end-${name}.png`});
    };
    await page.evaluate(()=>{
      startGame('warlord',1,'7KQ3XC');
      document.getElementById('screen-map').classList.remove('active');
      document.getElementById('screen-game').classList.add('active');
      const node=mapData.nodes[0];
      currentNodeId=node.id;player.gold=200;
      node.stock=[SHOP_OFFERS.pack(),SHOP_OFFERS.card()];
      showShopScreen();
    });
    await page.locator('#ov-grid .reward-card',{hasText:'Card Pack'}).click();
    for(const time of [500,900,1250,1720])await frame('pack',time);
    await shown('pack',2);
    await page.click('#ov-btn');
    assert.equal(await page.evaluate('overlayMode'),'shop');
    assert.equal(await page.locator('#ov-grid .reward-card').count(),1);

    await page.evaluate(()=>{const node=mapData.nodes[0];node.type='mystery';node.rewardClaimed=false;
      node.event=MYSTERIES.find(({art})=>art==='page');showStopScreen();});
    await page.locator('#ov-grid .reward-card').first().click();
    for(const time of [250,520,760])await frame('page',time);
    await shown('page',1);

    await page.evaluate(()=>{const node=mapData.nodes[0];node.type='rest';node.rewardClaimed=false;bag=Array(5).fill('ink');showStopScreen();});
    await page.locator('#ov-grid .reward-card',{hasText:'Upgrade a card'}).click();
    await page.locator('#ov-grid .reward-card').last().click();
    if(phone)await page.click('#up-confirm');
    await shown('upgrade',1);
    assert.equal(await page.evaluate('deck.at(-1).rank'),2);
    await page.click('#ov-btn');
    assert.ok(await page.locator('#screen-map.active').count());
    assert.deepEqual(errors,[]);
  }));
  await browser.close();
  console.log('New cards are shown on computer, phone and without motion');
})().catch(error=>{console.error(error);process.exit(1);});
