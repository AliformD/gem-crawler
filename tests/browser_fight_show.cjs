'use strict';
// The place behind a fight, its light and sparks, how fights end, the shard gem and the dragon's fire.
// Run against the README server: node tests/browser_fight_show.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2];
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1911,1061,false],['phone',390,844,true],['calm',1366,900,false]].map(async([name,width,height,phone])=>{
    const calm=name==='calm';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:shots?2:1,reducedMotion:calm?'reduce':'no-preference'})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',line=>line.type()==='error'&&/Error:/.test(line.text())&&errors.push(line.text()));
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    const shot=async part=>{if(shots)await page.screenshot({path:`${shots}/${part}-${name}.png`});};
    const lit=()=>page.evaluate(()=>{const canvas=document.querySelector('#fight-scene canvas');
      return !canvas.hidden&&canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(Boolean);});
    const fight=type=>page.evaluate(type=>{
      if(!document.getElementById('screen-game').classList.contains('active')){startGame('warlord',1,'7KQ3XC');preferences.taunts=false;document.querySelector('.map-node.open').click();}
      spawnEnemy(type,type==='boss'?14:1);clearEnd();transitioning=resolving=false;buildBoard();renderAll();
    },type);

    // Every world has a picture of its own.
    assert.equal(await page.evaluate(()=>getComputedStyle(fightScene()).display),'none');
    await fight('basic');
    const pictures=await page.evaluate(()=>Object.keys(WORLDS).map(number=>{world=Number(number);showScene();return getComputedStyle(fightScene()).backgroundImage.match(/caves\/[\w-]+/)[0];}));
    assert.equal(new Set(pictures).size,8,pictures.join());
    await page.evaluate(()=>{world=1;showScene();});

    // A clear lights it up, unless the player turned that off, and it goes dark again.
    const glow=async on=>{
      await page.evaluate(on=>{preferences.lights=on;sceneClear([{color:'R',cells:[[4,1],[4,2],[4,3],[4,4]]}],3);},on);
      // The light grows over a few pictures. A busy computer needs longer for those.
      for(let tries=0;tries<(on&&!calm?12:2);tries++){await page.waitForTimeout(75);if(await lit())return true;}
      return false;
    };
    assert.equal(await glow(false),false);
    assert.equal(await glow(true),!calm);
    await page.waitForFunction(()=>document.querySelector('#fight-scene canvas').hidden,null,{timeout:8000});

    // The shard gem is a picture, and its rainbow is there.
    const shard=await page.evaluate(()=>{board[2][2]='D';renderBoard();const gem=byId('cell-2-2');
      return {prism:!!gem.querySelector('.gem-shine.prism'),sheet:getComputedStyle(gem,'::before').backgroundImage,color:getComputedStyle(gem).color};});
    assert.ok(shard.prism&&/gems\.webp/.test(shard.sheet)&&shard.color==='rgba(0, 0, 0, 0)',JSON.stringify(shard));

    // The dragon's fire really empties and fills a line, and leaves nothing behind.
    await fight('boss');
    const fire=await page.evaluate(async()=>{
      player.hp=player.maxHp=9999;enemy.breath=1;enemy.timer=1;enemy.eggTimer=99;movesLeft=0;resolving=true;
      let puffs=0,runs=0;
      const look=new MutationObserver(list=>list.forEach(({addedNodes})=>addedNodes.forEach(node=>{
        if(node.className==='fire-puff')puffs++;if(node.classList?.contains('fire-run'))runs++;})));
      look.observe(byId('board'),{childList:true});
      await enemyTurn();
      look.disconnect();
      renderAll();
      const drawn=[...document.querySelectorAll('#board>.gem')].map(gem=>gem.dataset.t).join(''),real=board.flat().map(tile=>typeof tile==='object'?tile.type:baseGem(tile)).join('');
      resolving=false;
      return {puffs,runs,same:drawn===real,log:logLines.some(line=>/burns away a (row|column)/.test(line))};
    });
    assert.ok(fire.same&&fire.log,JSON.stringify(fire));
    assert.equal(fire.runs,calm?0:1);
    assert.ok(calm?!fire.puffs:fire.puffs>=11);

    // A normal enemy falls in about a second, a boss takes longer and plays at half speed.
    const end=async type=>{
      await fight(type);
      await page.evaluate(()=>{window.ended=0;window.began=performance.now();leaveFight=()=>{ended=performance.now()-began;};
        player.xpNext=99999;enemy.hp=5;dealEnemyDmg(40);updateUI();checkEnemyDead();});
      if(calm)await page.waitForTimeout(100);
      else if(type==='boss'){
        await page.waitForTimeout(600);
        const slow=await page.evaluate(()=>{const test=byId('board').animate([{opacity:1},{opacity:1}],5000);return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>{done(test.playbackRate);window.slowed=test;})));});
        assert.equal(slow,.5);
        await page.waitForTimeout(700);await shot('boss-hit');
        await page.waitForTimeout(1200);await shot('boss-falls');
        assert.match(await page.textContent('.end-words'),/is defeated!/);
      }else{await page.waitForTimeout(600);await shot('foe-falls');assert.match(await page.textContent('.end-words'),/falls!/);}
      await page.waitForFunction(()=>ended>0,null,{timeout:9000});
      const time=await page.evaluate(()=>ended);
      if(calm)assert.ok(time<700,`${type} ${time}`);
      else assert.ok(type==='boss'?time>3500:time>1000&&time<1900,`${type} ${time}`);
    };
    await end('basic');
    await end('boss');
    if(!calm)assert.equal(await page.evaluate(()=>slowed.playbackRate),1);
    // The next enemy stands again.
    await fight('basic');
    const next=await page.evaluate(()=>({left:document.querySelectorAll('.end-shade,.end-stage,.end-words,.end-orb').length,seen:getComputedStyle(byId('e-art')).opacity,speed:sceneSpeed}));
    assert.deepEqual(next,{left:0,seen:'1',speed:1});
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
