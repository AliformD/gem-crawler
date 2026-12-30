'use strict';
// Upgrading a card on a phone: every card is a row that fits, a tap only picks a card, and
// the button at the bottom spends the ink. A computer keeps the one click.
// Run against the README server: node tests/browser_upgrade_list.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
(async()=>{
  const browser=await chromium.launch();
  for(const [name,width,height] of [['phone',390,664],['small',320,568],['sideways',844,390],['computer',1366,768]]){
    const phone=name!=='computer';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce',deviceScaleFactor:shots?2:1})).newPage();
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    const camp=(hero,ink,all)=>page.evaluate(([hero,ink,all])=>{
      if(hero){profile.heroes={};profile.run=null;startGame(hero,1);}
      if(all)deck.push(...Object.keys(CARDS).filter(id=>!CARDS[id].hero).map(id=>newCard(id)));
      bag=Array(ink).fill('ink');
      const camp=mapData.nodes.find(node=>node.type==='rest');
      currentNodeId=camp.id;camp.rewardClaimed=false;
      showStopScreen();
      [...document.querySelectorAll('#ov-grid button')].find(button=>button.textContent.includes('Upgrade a card')).click();
    },[hero,ink,all]);
    const press=selector=>phone?page.tap(selector):page.click(selector);
    const row=card=>`#ov-grid .game-card:has(.card-name:text-is("${card}"))`;
    const state=()=>page.evaluate(()=>[classCards[0].rank,classCards[0].ink||0,holding('ink')]);

    if(phone){
      // Every card in the game fits in its row, closed and opened.
      for(const hero of await page.evaluate(()=>Object.keys(CLASSES))){
        await camp(hero,3,hero==='warlord');
        const wide=await page.evaluate(()=>{
          const bad=[];
          for(const tile of document.querySelectorAll('#ov-grid .game-card')){
            tile.setAttribute('aria-pressed',true);
            const edge=tile.getBoundingClientRect();
            for(const part of tile.querySelectorAll('.up-side,.up-side *,.up-head,.up-more,.up-ink')){
              const box=part.getBoundingClientRect();
              const side=part.closest('.up-side')?.getBoundingClientRect()||edge;
              if(box.right>side.right+1||box.bottom>side.bottom+1){bad.push(tile.querySelector('.up-name').textContent);break;}
            }
          }
          const overlay=document.getElementById('overlay');
          return [bad,overlay.scrollWidth<=overlay.clientWidth,overlay.scrollTop];
        });
        assert.deepEqual(wide,[[],true,0],`${hero} ${name}`);
      }
    }
    await camp('warlord',3);
    if(shots)await page.screenshot({path:`${shots}/list-${name}.png`});
    if(phone){
      assert.ok(await page.locator('#up-confirm').isDisabled());
      await press(row('Heavy Strikes'));
      assert.deepEqual(await state(),[1,0,3],'A tap only picks the card');
      assert.equal(await page.textContent('#up-confirm'),'Upgrade for 2 ink');
      if(shots)await page.screenshot({path:`${shots}/picked-${name}.png`});
      // The last card is not hidden behind the bar.
      await page.evaluate(()=>{const overlay=document.getElementById('overlay');overlay.scrollTop=overlay.scrollHeight;});
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#ov-grid .game-card')].at(-1).getBoundingClientRect().bottom<=document.querySelector('.up-bar').getBoundingClientRect().top));
      await press('#up-confirm');
    }else{
      assert.ok(await page.locator('.up-bar').isHidden());
      await press(row('Heavy Strikes'));
    }
    assert.deepEqual(await state(),[2,0,1]);

    // Too little ink goes into the card, and nothing more can be paid.
    await camp('warlord',1);
    await press(row('Heavy Strikes'));
    if(phone){
      assert.match(await page.textContent('#up-confirm'),/^Put in 1 inkNot enough for rank 2 yet$/);
      if(shots)await page.screenshot({path:`${shots}/short-${name}.png`});
      await press('#up-confirm');
      assert.equal(await page.textContent('#up-confirm'),'No ink left');
      if(shots)await page.screenshot({path:`${shots}/none-${name}.png`});
    }
    assert.deepEqual(await state(),[1,1,0]);
    assert.match(await page.textContent('#ov-sub'),/still rank 1/);
    await press('#ov-btn');
    assert.equal(await page.evaluate('overlayMode'),'stop');
    assert.deepEqual(errors,[]);
  }
  await browser.close();
  console.log('Cards can be upgraded on phones and on a computer');
})().catch(error=>{console.error(error);process.exit(1);});
