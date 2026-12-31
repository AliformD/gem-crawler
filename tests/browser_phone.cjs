// The phone copy: loads in parts, and keeps one set of saves on two devices.
// Usage: node tests/browser_phone.cjs [folder for pictures]
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const http=require('node:http');
const os=require('node:os');
const path=require('node:path');
const {chromium,devices}=require('playwright');

const folder=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'phone-')),'game');
execFileSync(process.execPath,[path.join(__dirname,'../tools/phone.cjs'),folder]);
const pictures=process.argv[2];
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json'};
const server=http.createServer((request,response)=>{
  const name=request.url==='/'?'index.html':path.basename(request.url);
  const file=path.join(folder,name);
  if(!fs.existsSync(file)){response.writeHead(404).end();return;}
  response.writeHead(200,{'content-type':types[path.extname(name)]});
  fs.createReadStream(file).pipe(response);
});

// A stand-in for the storage of a claude.ai page, shared by every device in the test.
const store=new Map();
let online=true;
async function device(browser,options){
  const context=await browser.newContext(options);
  await context.exposeFunction('storeRead',()=>online?[...store]:null);
  await context.exposeFunction('storeWrite',(id,data)=>{store.set(id,data);});
  await context.addInitScript(()=>{
    const answer=async()=>{
      const rows=await storeRead();
      if(!rows)throw {code:'unavailable'};
      return {metadata:{fromCache:false},docs:rows.map(([id,data])=>({id,data:()=>data}))};
    };
    window.savedFiles=[];
    const parts={
      downloads:{save:async({filename,data})=>{savedFiles.push([filename,await data.text()]);}},
      user:{id:async()=>'someone'},
      db:{collection:()=>({get:answer,doc:id=>({set:data=>storeWrite(id,data)}),
        onSnapshot:next=>{setInterval(()=>answer().then(next,()=>{}),500);return()=>{};}})}
    };
    window.claude={use:async name=>parts[name]??null};
  });
  const page=await context.newPage();
  page.problems=[];
  page.on('pageerror',error=>page.problems.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  return page;
}
const ready=page=>page.waitForFunction(()=>!document.body.classList.contains('loading')&&document.getElementById('cover').hidden);
const shards=page=>page.evaluate(()=>loadMeta('warlord').shards);
const earn=(page,amount)=>page.evaluate(amount=>{loadMeta('warlord').shards+=amount;saveMeta();},amount);
const copied=async page=>{
  const before=store.get('gc_classes_v1')?.at;
  for(let tries=0;tries<150&&store.get('gc_classes_v1')?.at===before;tries++)await page.waitForTimeout(100);
  assert.notEqual(store.get('gc_classes_v1')?.at,before,'The save was not copied');
};

(async()=>{
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const browser=await chromium.launch();
  const phoneLook={...devices['iPhone 14']};
  const picture=(page,name)=>pictures&&page.screenshot({path:path.join(pictures,name+'.png')});
  try{
    // A save made on the computer turns up on the phone.
    const computer=await device(browser,{viewport:{width:1280,height:800}});
    await ready(computer);
    await earn(computer,120);
    await copied(computer);
    const phone=await device(browser,phoneLook);
    await ready(phone);
    assert.equal(await shards(phone),120);
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
    await picture(phone,'title');

    // A run started on the phone is copied too, and the computer notices.
    await phone.evaluate(()=>startGame('warlord'));
    await copied(phone);
    await computer.getByRole('button',{name:'Load the newest save'}).waitFor();
    await picture(computer,'newer');
    await computer.getByRole('button',{name:'Load the newest save'}).click();
    await computer.waitForLoadState();
    await ready(computer);
    assert.equal(await computer.locator('#continue-run').isVisible(),true);

    // A phone that threw its storage away gets everything back.
    await phone.evaluate(()=>localStorage.clear());
    await phone.goto('about:blank');
    await phone.goto(`http://127.0.0.1:${server.address().port}/`);
    await ready(phone);
    assert.equal(await shards(phone),120);
    assert.equal(await phone.locator('#continue-run').isVisible(),true);
    await phone.evaluate(()=>showSaves());
    assert.match(await phone.locator('#cloud-news').textContent(),/Saved to your account/);
    await picture(phone,'saves');
    await phone.evaluate(()=>document.getElementById('saves-menu').close());

    // Progress on both sides while the phone was offline: the player decides.
    online=false;
    await phone.reload();
    await phone.getByRole('button',{name:'Play with what is on this device'}).click();
    await ready(phone);
    await earn(phone,5);
    online=true;
    await earn(computer,50);
    await copied(computer);
    await phone.reload();
    await phone.getByRole('button',{name:/^This device/}).waitFor();
    await picture(phone,'two-versions');
    await phone.getByRole('button',{name:/^Other device/}).click();
    await ready(phone);
    assert.equal(await shards(phone),170);
    assert.equal(await phone.evaluate(()=>replacedSave().save.heroes.warlord.shards),125);

    // The dev save travels too, and never into a real save on either device.
    const real=store.get('gc_classes_v1').save;
    await phone.evaluate(()=>{openProfile(0,true);loadMeta('warlord').shards=999;saveMeta();});
    for(let tries=0;tries<150&&!store.get('gc_dev_profile');tries++)await phone.waitForTimeout(100);
    await computer.getByRole('button',{name:'Load the newest save'}).click();
    await computer.waitForLoadState();
    await ready(computer);
    assert.equal(await shards(computer),170);
    assert.equal(await computer.evaluate(()=>{openProfile(0,true);return loadMeta('warlord').shards;}),999);
    assert.equal(await computer.evaluate(()=>{openProfile(0,false);return loadMeta('warlord').shards;}),170);
    await phone.evaluate(()=>openProfile(0,false));
    assert.equal(await shards(phone),170);
    assert.equal(store.get('gc_classes_v1').save,real);

    // A fight can be started and a gem picked by touch.
    await phone.evaluate(()=>resumeRun());
    await phone.locator('.map-node').nth(await phone.evaluate(()=>mapData.nodes.find(node=>node.layer===0).id)).tap();
    await phone.locator('#map-go').tap();
    await phone.locator('.gem[data-r="3"][data-c="3"]').tap();
    // The battle log leaves the page through claude.ai, because plain downloads are blocked there.
    await phone.evaluate(()=>{devMode=true;updateUI();addLog('A line for the test');});
    await phone.locator('#save-log').tap();
    await picture(phone,'log');
    await phone.getByRole('button',{name:'Save as a file'}).tap();
    await phone.locator('#move-body [role=status]').filter({hasText:'Done.'}).waitFor();
    const [[name,log]]=await phone.evaluate(()=>savedFiles);
    assert.match(name,/^gem-crawler-log-row-\d+\.txt$/);
    assert.match(log,/^Gem Crawler battle log\n[^]*A line for the test/);
    // When copying is blocked, the text is shown to copy by hand.
    await phone.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject();document.execCommand=()=>false;});
    await phone.getByRole('button',{name:'Copy as text'}).tap();
    assert.equal(await phone.locator('#move-body textarea').inputValue(),log);
    await phone.evaluate(()=>document.getElementById('move-menu').close());
    // Only the song that plays is loaded.
    await phone.waitForFunction(()=>songPlaying);
    assert.ok(await phone.evaluate(()=>Object.keys(MUSIC).length)<=3);
    await picture(phone,'fight');
    assert.deepEqual([...phone.problems,...computer.problems],[]);
    console.log('Phone copy checks passed');
  }finally{await browser.close();server.close();fs.rmSync(path.dirname(folder),{recursive:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
