'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');

test('every song the game asks for exists and holds a whole loop',()=>{
  const context=vm.createContext({...require('./no-homes.cjs'),document:{}});
  vm.runInContext(read('src/music.js'),context);
  const songs=fs.readdirSync(path.join(root,'music'));
  for(const song of songs)vm.runInContext(read('music/'+song),context);
  const list=code=>[...vm.runInContext(code,context)].sort();
  assert.deepEqual(list('Object.keys(MUSIC)'),list('SONGS'));
  assert.deepEqual(songs.sort(),list('SONGS').map(name=>name+'.js').sort());
  for(const [name,{loop,pad,intro=0,sound}] of Object.entries(vm.runInContext('MUSIC',context))){
    const seconds=Buffer.from(sound,'base64').length*8/128000;
    assert.ok(Math.abs(seconds-loop-intro-2*pad)<.2,`${name} is ${seconds} seconds long`);
  }
});

test('each fight keeps one song, and the next one gets another',()=>{
  const context=vm.createContext({Math,document:{}});
  vm.runInContext(`${read('src/music.js')}
    var world=1,enemy=null;
    const WORLDS={1:{strong:[{id:'orc'}]}};`,context);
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
  for(let world=1;world<=8;world++){
    run('world='+world);
    assert.equal(run('songOfFight()'),'boss-'+world);
    assert.equal(run("songOfWorld('map')"),'map-'+world);
  }
});
