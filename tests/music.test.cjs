'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

test('every song the game asks for is loaded and holds a whole loop',()=>{
  const context=vm.createContext({...require('./no-homes.cjs'),document:{}});
  vm.runInContext(read('src/music.js'),context);
  const songs=fs.readdirSync(path.join(root,'music'));
  const page=read('index.html');
  for(const song of songs){
    assert.ok(page.includes(`<script src="music/${song}"></script>`),song);
    vm.runInContext(read('music/'+song),context);
  }
  assert.equal(vm.runInContext('Object.keys(MUSIC).sort().join()',context),'boss,boss-1,fight-1,fight-2,fight-3,hard-1,hard-2,hard-3,map,rest,shop,title,village');
  for(const [name,{loop,pad,intro=0,sound}] of Object.entries(vm.runInContext('MUSIC',context))){
    const seconds=Buffer.from(sound,'base64').length*8/128000;
    assert.ok(Math.abs(seconds-loop-intro-2*pad)<.2,`${name} is ${seconds} seconds long`);
  }
});

test('each fight keeps one song, and the next one gets another',()=>{
  const context=vm.createContext({Math,document:{}});
  vm.runInContext(`${read('src/music.js')}
    var world=1,enemy=null;
    const WORLDS={1:{strong:[{id:'orc'}]}};
    for(const name of ['map','map-2','boss','boss-1','fight-1','fight-2','fight-3','hard-1','hard-2'])MUSIC[name]={};`,context);
  const run=code=>vm.runInContext(code,context);
  for(const [id,kind] of [['slime','fight'],['orc','hard']]){
    let before='';
    for(let fight=0;fight<30;fight++){
      run(`enemy={id:'${id}'}`);
      const song=run('songOfFight()');
      assert.match(song,new RegExp(`^${kind}-`));
      assert.notEqual(song,before);
      assert.equal(run('songOfFight()'),song);
      before=song;
    }
  }
  run('enemy={isBoss:true}');
  assert.equal(run('songOfFight()'),'boss-1');
  assert.equal(run("songOfWorld('map')"),'map');
  run('world=2');
  assert.equal(run('songOfFight()'),'boss');
  assert.equal(run("songOfWorld('map')"),'map-2');
});
