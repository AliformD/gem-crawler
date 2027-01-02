'use strict';
// Board powers: every one plays its own picture, keeps the board locked until it lands,
// leaves nothing behind and only takes its price.
// Run against the README server: node tests/browser_powers.cjs [folder for pictures] [port]
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [,,shots,port=8765]=process.argv;
const WAYS={
  gravity:['warlord',"activateBP('gravity');clickGem(4,4)"],
  smash:['sentinel',"activateBP('smash');clickGem(4,9)"],
  extend:['wildcard',"activateBP('extend');clickGem(5,4);clickGem(6,7)"],
  recolor:['arcanist',"activateBP('recolor');clickGem(5,5);paintPicked('G')"],
  inject:['templar',"activateBP('inject');clickGem(5,5);paintPicked('G')"],
  delete:['merchant',"activateBP('delete');purgeBoard()"],
  detonate:['warlord',"activateBP('detonate')"],
  rage:['warlord',"activateBP('rage')"],
  blood:['warlord',"activateBP('blood')"],thorn:['sentinel',"activateBP('thorn')"],void:['arcanist',"activateBP('void')"],
  jewel:['merchant',"activateBP('jewel')"],prism:['wildcard',"activateBP('prism')"],storm:['templar',"activateBP('storm')"]
};
(async()=>{
  const browser=await chromium.launch();
  await Promise.all([['computer',1366,900,false],['phone',390,844,true],['calm',1366,900,false]].map(async([name,width,height,phone])=>{
    const calm=name==='calm';
    const page=await (await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:calm?'reduce':'no-preference'})).newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    page.on('console',line=>line.type()==='error'&&/Error|powerEffect/.test(line.text())&&errors.push(line.text()));
    await page.route('https://**',route=>route.abort());
    await page.goto(`http://127.0.0.1:${port}/`);
    await page.evaluate(()=>{profile.unlocked=Object.keys(CLASSES);preferences.taunts=false;});
    for(const [id,[hero,code]] of Object.entries(WAYS)){
      await page.evaluate(([id,hero])=>{
        startGame(hero,1,'7KQ3XC');document.querySelector('.map-node.open').click();
        board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>'RBGYP'[(c+2*r)%5]));
        for(const [r,c] of [[1,1],[4,9],[9,3]])board[r][c]='S';
        board[7][7]='K';
        enemy.hp=enemy.maxHp=99999;movesLeft=3;combo=0;resolving=transitioning=false;
        bpUnlocked=new Set([id]);buildBPList();
        for(const key in bpCharges)bpCharges[key]=0;
        bpCharges[id]=2*BP_DATA[id].threshold+1;
        renderAll();
      },[id,hero]);
      if(id!=='delete')assert.match(await page.locator('#bp-'+id).innerText(),/×2/,id);
      const first=await page.evaluate(([id,code])=>{
        window.before=JSON.stringify(board);
        const settle=settleBoard;window.chargeThen=null;
        settleBoard=(...a)=>{chargeThen??=bpCharges[id];return settle(...a);};
        window.putBack=()=>{settleBoard=settle;};
        eval(code);
        return {locked:resolving,canvas:document.querySelectorAll('.power-stage').length,left:bpCharges[id]};
      },[id,code]);
      assert.equal(first.canvas,calm?0:1,`${name} ${id} shows a picture`);
      if(id!=='rage')assert.ok(first.locked,`${name} ${id} locks the board`);
      if(id!=='delete')assert.equal(first.left,await page.evaluate(id=>BP_DATA[id].threshold+1,id),`${name} ${id} keeps the rest`);
      if(shots&&!calm){await page.waitForTimeout(480);await page.screenshot({path:`${shots}/${id}-${name}.png`});}
      await page.waitForFunction(()=>!resolving&&!document.querySelector('.power-stage,.gem-pop,.gem-gone,.gem-spot'),null,{timeout:20000});
      const end=await page.evaluate(()=>{putBack();return {same:[...document.querySelectorAll('#board>.gem')].map(gem=>gem.dataset.t).join('')===board.flat().map(tile=>typeof tile==='object'?tile.type:baseGem(tile)).join(''),
        full:board.flat().every(Boolean),changed:JSON.stringify(board)!==before,hidden:[...document.querySelectorAll('#board>.gem')].filter(gem=>gem.style.visibility).length};});
      assert.ok(end.same&&end.full&&!end.hidden,`${name} ${id} ${JSON.stringify(end)}`);
      if(id!=='rage'&&id!=='extend')assert.ok(end.changed,`${name} ${id} changes the board`);
    }
    assert.deepEqual(errors,[]);
    console.log(name,'ok');
  }));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
