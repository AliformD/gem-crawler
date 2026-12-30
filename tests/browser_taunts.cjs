// Speech bubbles in a real fight, on a computer and a phone. Run against the README server.
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');

const START=([id,world])=>{
  openProfile(0,true);
  profile.openAll=true;
  startGame('warlord',world,'7KQ3XC');
  const node=reachableNodes()[0];
  Object.assign(node,{enemyId:id,type:foeById(id).isBoss?'boss':'basic'});
  showMapScreen();
  document.querySelector('.map-node.open').click();
};
const inside=page=>page.evaluate(()=>{
  const box=document.querySelector('.foe-bubble').getBoundingClientRect(),board=document.getElementById('board').getBoundingClientRect();
  return box.left>=0&&box.right<=innerWidth&&box.top>=0&&(box.bottom<=board.top||box.right<=board.left);
});

(async()=>{
  const browser=await chromium.launch();
  const errors=[];
  await Promise.all([['computer',{viewport:{width:1280,height:860}}],['phone',devices['iPhone 13']]].map(async([name,options])=>{
    const page=await(await browser.newContext(options)).newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(`${name}: ${error}`));
    await page.goto('http://127.0.0.1:8765/');
    for(const scrolled of [false,true]){
      await page.evaluate(START,['slime',1]);
      await page.evaluate(scrolled=>{
        if(scrolled)document.getElementById('board').scrollIntoView({block:'end'});
        else scrollTo(0,0);
        enemy.turnsAlive=9;
        const real=Math.random;
        Math.random=()=>0;
        FOE_SHOWS.talk('hurt');
        Math.random=real;
      },scrolled);
      await page.waitForTimeout(400);
      assert.ok(await inside(page),`${name}: the bubble is cut off or covers the board, scrolled ${scrolled}`);
    }

    // Whole fights: never more than allowed, never two lines close together.
    const said=await page.evaluate(async()=>{
      sleep=async()=>{};
      const lines=[];
      for(let fight=0;fight<2;fight++){
        startGame('warlord',1,'7KQ3XC');
        showMapScreen();
        document.querySelector('.map-node.open').click();
        enemy.hp=enemy.maxHp=99999;
        const before=logLines.filter(line=>line.startsWith('💬')).length;
        for(let move=0;move<15;move++){
          player.hp=player.maxHp;
          const next=findHint();
          if(!next)break;
          await doSwap(...next.flat());
        }
        lines.push(logLines.filter(line=>line.startsWith('💬')).length-before);
      }
      return lines;
    });
    assert.ok(Math.max(...said)<=4,`${name}: too chatty, ${said}`);

    // Last words after a win, then silence with the setting off.
    await page.evaluate(START,['slime',1]);
    await page.evaluate(()=>{player.xpNext=99999;enemy.hp=0;checkEnemyDead();});
    await page.locator('#ov-words:not([hidden])').waitFor();
    assert.equal(await page.locator('.foe-bubble').count(),0);
    await page.evaluate(START,['slime',1]);
    await page.evaluate(()=>{
      FOE_SHOWS.hush();
      preferences.taunts=false;
      enemy.turnsAlive=99;
      const real=Math.random;
      Math.random=()=>0;
      FOE_SHOWS.talk('low');
      FOE_SHOWS.talk('hurt');
      Math.random=real;
    });
    assert.equal(await page.locator('.foe-bubble').count(),0);
    await page.evaluate(()=>{player.xpNext=99999;enemy.hp=0;checkEnemyDead();});
    await page.waitForFunction(()=>overlayMode==='reward');
    assert.ok(await page.locator('#ov-words').isHidden());
  }));
  assert.deepEqual(errors,[]);
  console.log('Taunts passed on a computer and a phone');
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
