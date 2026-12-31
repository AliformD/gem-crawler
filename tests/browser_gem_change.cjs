'use strict';
// Changed gems: the squares light up while the old gems are still there, then the swap.
// Run against the README server: node tests/browser_gem_change.cjs [folder for pictures] [port]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [,,shots,port=8765]=process.argv;
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,900,false],['phone',390,844,true],['calm',1366,900,false]].map(async([name,width,height,phone])=>{
    const calm=name==='calm';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:calm?'reduce':'no-preference'})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',line=>line.type()==='error'&&/Error:/.test(line.text())&&errors.push(line.text()));
    await page.route('https://**',route=>route.abort());
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(()=>{
      profile.unlocked=Object.keys(CLASSES);
      startGame('wildcard',1,'7KQ3XC');preferences.taunts=false;document.querySelector('.map-node.open').click();
    });
    await page.waitForTimeout(1200);
    await page.evaluate(()=>{
      document.getElementById('board').scrollIntoView({block:'center'});
      window.shown=()=>[...document.querySelectorAll('#board>.gem[id]')].map(gem=>gem.dataset.t).join('');
      window.real=()=>board.flat().map(tile=>typeof tile==='object'?tile.type:baseGem(tile)).join('');
      window.spots=()=>document.querySelectorAll('.gem-spot').length;
    });
    const ways={
      wild:"playCard(hand[0])",
      stones:"breakStones(3,'W')",
      power:"activateBP('prism')",
      recolor:"(baState={mode:'recolor',pick:[5,5]},renderBoard(),paintPicked('N'))",
      shiny:"CARDS.polishing_cloth.play(8)",
      reroll:"(skillsTaken.add('wc_reroll'),rerollAvail=true,rerollBoard())"
    };
    for(const [way,code] of Object.entries(ways)){
      const start=await page.evaluate(code=>{
        board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYP'[(c+2*r)%5]));
        for(const [r,c] of [[1,1],[4,9],[9,3],[10,10]])board[r][c]='S';
        settleBoard=async()=>{};
        enemy.hp=enemy.maxHp=99999;movesLeft=3;player.mp=player.maxMp=99;combo=0;resolving=transitioning=false;
        hand=[newCard('wild_touch',4)];bpUnlocked.add('prism');bpCharges.prism=99;bpCharges.recolor=99;
        renderAll();
        const before=shown();
        window.done=false;
        Promise.resolve(eval(code)).then(()=>{done=true;});
        clickGem(0,0);
        return {before,after:real(),picked:selected};
      },code);
      assert.notEqual(way==='shiny'?'':start.before,start.after,way);
      assert.equal(start.picked,null,`${way}: the board is locked`);
      if(way!=='reroll'){
        await page.waitForTimeout(200);
        const lit=await page.evaluate(()=>({shown:shown(),spots:spots()}));
        assert.equal(lit.shown,start.before,`${name} ${way}: old gems stay while lit`);
        assert.ok(lit.spots>0,`${name} ${way}`);
        if(way==='recolor')assert.equal(await page.locator('.color-picker').count(),0);
        if(shots&&way==='wild'){
          await page.waitForTimeout(80);await page.screenshot({path:`${shots}/spots-${name}.png`});
        }
      }
      await page.waitForFunction(()=>done);
      await page.waitForTimeout(700);
      const end=await page.evaluate(()=>({same:shown()===real(),spots:spots(),gone:document.querySelectorAll('.gem-gone').length,locked:resolving}));
      if(way!=='shiny')assert.deepEqual(end,{same:true,spots:0,gone:0,locked:false},`${name} ${way}`);
      else assert.ok(end.same);
    }
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
