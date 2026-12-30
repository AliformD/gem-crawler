'use strict';
// The first song starts right with the first press, or by itself where the browser allows it,
// and the tutorial keeps one song. Run against the README server: node tests/browser_first_song.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL='http://127.0.0.1:8765/';
(async()=>{
  const open=async args=>{
    const browser=await chromium.launch({args}),page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.route('https://**',route=>route.abort());
    await page.goto(URL);
    return {browser,page,errors};
  };
  await Promise.all([(async()=>{
    const {browser,page,errors}=await open(['--autoplay-policy=document-user-activation-required']);
    await page.evaluate("readySongs.get('title')");
    assert.equal(await page.evaluate('soundContext.state+!!songPlaying'),'suspendedfalse');
    await page.evaluate("window.pressed=0;addEventListener('pointerdown',()=>{pressed=performance.now();const wait=()=>songPlaying?window.took=performance.now()-pressed:requestAnimationFrame(wait);wait();},true)");
    await page.mouse.click(5,5);
    await page.waitForFunction('window.took!==undefined');
    const took=await page.evaluate('took');
    console.log('music',Math.round(took),'ms after the press');
    assert.ok(took<700,String(took));
    // Every chapter of the tutorial, on whatever screen it plays.
    await page.evaluate('void startTutorial()');
    for(const index of [0,1,2,3,4,5]){
      await page.evaluate(index=>{LESSONS[index]?.start();},index);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate('songName'),'village');
    }
    await page.evaluate('leaveTutorial()');
    await page.waitForFunction("songName==='title'");
    assert.deepEqual(errors,[]);
    await browser.close();
  })(),(async()=>{
    const {browser,page,errors}=await open(['--autoplay-policy=no-user-gesture-required']);
    await page.waitForFunction("songPlaying&&songName==='title'&&soundContext.state==='running'",null,{timeout:8000});
    assert.deepEqual(errors,[]);
    await browser.close();
  })()]);
  console.log('first song ok');
})().catch(error=>{console.error(error);process.exit(1);});
