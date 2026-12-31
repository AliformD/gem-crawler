// What a new player sees first: the title screen, the offer of the tutorial, the heroes, and how heroes open.
// Run against the README server. A folder as the first argument also saves pictures.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];

(async()=>{
  const browser=await chromium.launch();
  for(const [name,width,height] of [['computer',1366,768],['phone',390,844],['small',360,640]]){
    const phone=name!=='computer';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1})).newPage();
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    const press=selector=>phone?page.tap(selector):page.click(selector);
    const shot=async id=>{if(shots){await page.waitForTimeout(600);await page.screenshot({path:`${shots}/${name}-${id}.png`});}};
    const place=()=>page.evaluate(()=>titleScreen.dataset.page);
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    const seen=()=>page.locator('#screen-title').innerText();
    await page.goto('http://127.0.0.1:8765/');

    // The first page is short.
    assert.equal(await page.locator('#screen-title button:visible').count(),4);
    assert.ok(await fits());
    await shot('1-start');

    // Play offers the tutorial until it is answered.
    await press('#open-play');
    await page.waitForSelector('#welcome-menu[open]');
    await shot('2-welcome');
    await page.keyboard.press('Escape');
    assert.equal(await place(),'play');
    await page.keyboard.press('Escape');
    assert.equal(await place(),'start');
    await press('#open-play');
    await press('#welcome-skip');
    assert.ok(await fits());
    await shot('3-play');
    await page.reload();
    await press('#open-play');
    assert.equal(await page.isVisible('#welcome-menu'),false,'it asks only once');
    await press('#new-run');
    assert.equal(await place(),'heroes');
    assert.ok(await fits());
    await shot('4-heroes');

    // A new player learns nothing about the locked heroes.
    assert.equal((await seen()).match(/Keep playing to unlock/g).length,5);
    assert.doesNotMatch(await seen(),/combo of|Hire|strong enemies|Shield Bash/);
    if(phone)await page.tap('.cc[data-c=G]',{force:true});
    else await page.hover('.cc[data-c=G]');
    const about=phone?'#hero-page':'#hero-side';
    assert.match(await page.innerText(about),/Keep playing to unlock/);
    assert.equal(await page.locator(`${about} .guide-kit`).count(),0);
    if(phone){
      assert.equal(await page.isDisabled('#hero-play'),true);
      await page.locator('#hero-menu footer button').first().tap();
      await press('.cc[data-c=R]');
    }else await page.hover('.cc[data-c=R]');
    // The details open and close, and stay that way.
    assert.equal(await page.locator(`${about} .guide-skills li`).count(),1);
    await press(`${about} .guide-more`);
    assert.equal(await page.locator(`${about} .guide-skills li`).count(),7);
    await page.reload();
    assert.equal(await page.evaluate(()=>heroDetails),true);

    // The second hero brings the hints.
    await page.evaluate(()=>{unlockHero('sentinel');updateClassCards();showTitlePage('heroes');});
    assert.match(await seen(),/Beat the boss of World 1[\s\S]*Hire the Merchant in a shop[\s\S]*combo of 20[\s\S]*Beat 3 strong enemies in World 2/);

    // A saved run waits on the first page. A finished one leads back to the heroes.
    await page.evaluate(()=>{startGame('warlord',1);leaveRun();});
    assert.equal(await place(),'start');
    assert.ok(await page.isVisible('#continue-run'));
    await shot('5-continue');
    await press('#continue-run');
    await page.evaluate(()=>{openGameMenu();menuElement('end-run').onclick();});
    assert.equal(await place(),'heroes');

    // The binder is in the settings.
    await page.evaluate(()=>openGameMenu());
    await press('#open-binder');
    await page.waitForSelector('#binder-menu[open]');
    await page.evaluate(()=>menuElement('binder-menu').close());

    // A new save starts the tutorial when asked, and leaving it asks nothing again.
    await page.evaluate(()=>{localStorage.clear();});
    await page.reload();
    await press('#open-play');
    await press('#welcome-learn');
    await page.waitForSelector('#coach');
    await press('#coach .leave');
    await press('#ask-yes');
    await page.waitForSelector('#coach',{state:'detached'});
    assert.equal(await place(),'play');
    assert.equal(await page.evaluate(()=>isNewPlayer()),false);

    // Meeting the dragon is not enough, beating it opens the Arcanist. World 2 opens the Templar.
    const has=hero=>page.evaluate(hero=>isHeroUnlocked(hero),hero);
    const beat=type=>page.evaluate(type=>{
      const node=mapData.nodes.find(node=>node.type===type);
      travelToNode(node.id);
      const before=profile.unlocked.join();
      enemy.hp=0;
      enemyDefeated();
      pendingSkillTiers=[];
      menuElement('overlay').style.display='none';
      return before;
    },type);
    await page.evaluate(()=>startGame('warlord',1));
    for(let i=0;i<3;i++)await beat('elite');
    assert.equal(await has('templar'),false,'strong enemies of World 1 do not count');
    assert.doesNotMatch(await beat('boss'),/arcanist/);
    assert.equal(await has('arcanist'),true);
    assert.equal(await has('templar'),false);
    // Two in one run and one in the next.
    for(const wins of [2,1]){
      assert.equal(await has('templar'),false);
      await page.evaluate(()=>startGame('warlord',2));
      for(let i=0;i<wins;i++)await beat('elite');
      await page.evaluate(()=>finishRun(false));
    }
    assert.equal(await has('templar'),true);
    assert.deepEqual(errors,[],name);
    console.log(name,'passed');
  }
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
