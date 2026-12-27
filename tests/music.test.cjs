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
  assert.equal(vm.runInContext('Object.keys(MUSIC).sort().join()',context),'boss,fight,map,rest,shop,title,village');
  for(const [name,{loop,pad,sound}] of Object.entries(vm.runInContext('MUSIC',context))){
    const seconds=Buffer.from(sound,'base64').length*8/128000;
    assert.ok(Math.abs(seconds-loop-2*pad)<.2,`${name} is ${seconds} seconds long`);
  }
});
