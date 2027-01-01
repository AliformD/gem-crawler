'use strict';
// Play the whole tutorial with real clicks, on a computer, a phone and with the keyboard.
// Run against the README server: node tests/browser_tutorial.cjs [folder for pictures] [first chapter, from 0]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const shots=process.argv[2],first=Number(process.argv[3]||0);

// What the current step waits for. The place is where a finger or mouse would go.
const look=()=>{
  if(!tutorial)return {over:true};
  if(!tutorial.finish||tutorial.moving||tutorial.placed===null||resolving)return {};
  const {step,chapter,box}=tutorial,middle=element=>{
    const {x,y,width,height}=element.getBoundingClientRect(),at=[x+width/2,y+height/2],top=document.elementFromPoint(...at);
    return {at,free:element.contains(top),top:top?.outerHTML.slice(0,120)};
  };
  const {left,top,right,bottom}=box.getBoundingClientRect();
  const area=step.free?null:stepArea(),hidden=!!area&&Math.min(right,area.right)-Math.max(left,area.left)>1&&Math.min(bottom,area.bottom)-Math.max(top,area.top)>1;
  const pointed=!!step.free||!step.show&&!step.press||findAll(step.press??step.show).some(element=>{
    const {top,bottom}=element.getBoundingClientRect();
    return isShown(element)&&bottom>0&&top<innerHeight&&(bottom-top>innerHeight/2||top>=0&&bottom<=innerHeight+1);
  });
  const spots=step.free?[]:step.swap?LESSON_BOARDS[tutorial.board].swap.map(([r,c])=>menuElement(`cell-${r}-${c}`)):step.press?findAll(step.press):[box.querySelector('.next')];
  return {id:`${chapter.id}-${String(chapter.steps.indexOf(step)).padStart(2,'0')}`,text:box.querySelector('.say').textContent,
    inside:left>=0&&top>=0&&right<=innerWidth+1&&bottom<=innerHeight+1,hidden,pointed,spots:spots.filter(Boolean).map(middle),swap:!!step.swap,press:!!step.press,free:!!step.free};
};

// A free step is played the way "Show me" shows, one press at a time.
const nextPress=()=>{
  if(!tutorial?.finish||!tutorial.step.free||resolving||transitioning)return null;
  tutorial.box.querySelector('.help').click();
  const {help}=tutorial;
  if(help.cells){
    const cells=help.cells.filter(cell=>String(cell)!==String(selected));
    return cells.length?{cell:cells[0],...spotOf(menuElement(`cell-${cells[0].join('-')}`))}:null;
  }
  const [element]=findAll(help.find);
  if(!element)return null;
  element.scrollIntoView({block:'center',behavior:'instant'});
  return spotOf(element);
  function spotOf(element){
    const {x,y,width,height}=element.getBoundingClientRect(),at=[x+width/2,y+Math.min(height/2,60)];
    const top=document.elementFromPoint(...at);
    return {at,free:element.contains(top),top:top?.outerHTML.slice(0,160)};
  }
};

(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,768],['phone',390,844],['keyboard',1366,768]].map(async([name,width,height])=>{
    const phone=name==='phone',keys=name==='keyboard';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',line=>{if(line.type()==='error'&&!/ERR_FAILED/.test(line.text()))errors.push(line.text());});
    await page.route('https://**',route=>route.abort());
    await page.goto('http://127.0.0.1:8765/');
    // A save with a run in it must come out exactly as it went in.
    const before=await page.evaluate(()=>{
      startGame('warlord',1,'7KQ3XC');
      leaveRun();
      return JSON.stringify(profile);
    });
    const go=({at})=>phone?page.touchscreen.tap(...at):page.mouse.click(...at);
    // The spots of a step that is ready. While the board or the box still moves, there are none.
    const spotsNow=async()=>{
      for(let tries=0;tries<200;tries++){
        const {spots}=await page.evaluate(look);
        if(spots)return spots;
        await page.waitForTimeout(50);
      }
      throw new Error(`${name}: the step never got ready`);
    };
    await page.click('#open-play');
    await page.click('#open-tutorial');
    await page.click(`#tutorial-list button:nth-child(${first+1})`);
    const seen=[];
    for(let waited=0;waited<400;){
      const now=await page.evaluate(look);
      if(now.over)break;
      if(!now.id||now.id===seen.at(-1)){waited++;await page.waitForTimeout(50);continue;}
      waited=0;
      await page.waitForTimeout(shots?550:60);
      const step=await page.evaluate(look);
      if(step.id!==now.id)continue;
      seen.push(step.id);
      if(shots)await page.screenshot({path:`${shots}/${name}-${step.id}.png`});
      const about=`${name} ${step.id}: ${step.text}`;
      assert.ok(step.inside,`the box is on the screen. ${about}`);
      assert.ok(step.pointed,`there is something to point at. ${about}`);
      assert.ok(!(step.swap||step.press)||!step.hidden,`the box covers the spot. ${about}`);
      assert.ok(step.free||step.spots.length&&step.spots.every(spot=>spot.free),`every spot can be clicked. ${about} ${JSON.stringify(step.spots)}`);
      if(step.free){
        let covered='';
        for(let tries=0;tries<400;tries++){
          const now=await page.evaluate(look);
          if(now.over||now.id&&now.id!==step.id)break;
          const press=await page.evaluate(nextPress);
          if(!press){await page.waitForTimeout(30);continue;}
          // Right after a match the step may be about to end. Keys pressed now would land in the next step.
          if(keys){await page.waitForTimeout(80);if((await page.evaluate(look)).id!==step.id)continue;}
          if(!press.free){covered=press.top;await page.waitForTimeout(40);continue;}
          covered='';
          if(keys&&press.cell){
            const [r,c]=press.cell;
            const [fromR,fromC]=await page.evaluate(()=>{boardElement.focus({preventScroll:true});return [cursorRow,cursorCol];});
            for(let i=0;i<Math.abs(r-fromR);i++)await page.keyboard.press(r>fromR?'ArrowDown':'ArrowUp');
            for(let i=0;i<Math.abs(c-fromC);i++)await page.keyboard.press(c>fromC?'ArrowRight':'ArrowLeft');
            // The step can end while the keys are pressed. Then Enter would press the next step's button.
            if((await page.evaluate(look)).id===step.id)await page.keyboard.press('Enter');
          }else await go(press);
          await page.waitForTimeout(50);
          if(shots&&tries===3)await page.screenshot({path:`${shots}/${name}-${step.id}-busy.png`});
        }
        assert.equal(covered,'',`"Show me" points at something covered. ${about}`);
        assert.notEqual((await page.evaluate(look)).id,step.id,`the free step ends. ${about}`);
        continue;
      }
      if(seen.length===2&&!first){   // another gem does nothing
        await page.click('#cell-0-0');
        assert.equal(await page.evaluate(()=>selected),null);
        await page.keyboard.press('v');
        assert.equal(await page.evaluate(()=>campBox.open),false);
      }
      if(keys&&step.swap){
        const [[r1,c1],[r2,c2]]=await page.evaluate(()=>LESSON_BOARDS[tutorial.board].swap);
        await page.keyboard.press('Enter');
        for(let i=0;i<Math.abs(r2-r1);i++)await page.keyboard.press(r2>r1?'ArrowDown':'ArrowUp');
        for(let i=0;i<Math.abs(c2-c1);i++)await page.keyboard.press(c2>c1?'ArrowRight':'ArrowLeft');
        await page.keyboard.press('Enter');
      }else if(keys&&!step.press)await page.keyboard.press('Enter');
      else for(const spot of step.spots){await go(spot);await page.waitForTimeout(40);}
      // On a phone a stop on the map opens a panel first, with a button to go there.
      if(phone&&await page.isVisible('#map-go'))await page.tap('#map-go');
      if(phone&&/Heavy Strikes once/.test(step.text)){await page.waitForTimeout(100);await go((await spotsNow())[0]);}
    }
    const total=await page.evaluate(first=>LESSONS.slice(first).reduce((sum,{steps})=>sum+steps.filter(step=>!step.when||step.when()).length,0),first);
    assert.equal(seen.length,total,`${name} stopped after ${seen.at(-1)}`);
    const after=await page.evaluate(()=>({save:JSON.parse(localStorage.getItem('gc_classes_v1')),now:JSON.stringify({...profile,lessons:undefined}),lessons:profile.lessons.length,
      waiting:waitingGems,title:titleScreen.classList.contains('active'),coach:!!document.querySelector('#coach,.coached'),resume:!menuElement('continue-run').hidden}));
    assert.equal(after.now,before,name);
    assert.equal(JSON.stringify({...after.save,lessons:undefined}),before,name);
    assert.deepEqual([after.lessons,after.waiting,after.title,after.coach,after.resume],[6-first,null,true,false,true]);

    // Leaving in the middle of a cascade, then playing the real run.
    await page.evaluate(()=>{startTutorial(1);});
    await page.click('#coach .next');
    for(const {at} of await spotsNow())await go({at});
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.click('#ask-yes');
    await page.waitForFunction(()=>!tutorial);
    await page.evaluate(()=>showTitlePage('start'));
    await page.click('#continue-run');
    await page.evaluate(()=>travelToNode(reachableNodes()[0].id));
    assert.deepEqual(await page.evaluate(()=>[inTutorial,resolving,movesLeft,enemy.hp===enemy.maxHp]),[false,false,3,true]);
    assert.deepEqual(errors,[],name);
    console.log(name,seen.length,'steps passed');
  }));
  await browser.close();
})().catch(error=>{console.error(error.message);process.exit(1);});
