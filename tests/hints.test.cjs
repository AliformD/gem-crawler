'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function hintOn(rows){
  const context=vm.createContext({...require('./no-homes.cjs'),
    ROWS:rows.length,COLS:rows[0].length,board:rows.map(row=>[...row]),
    document:{addEventListener(){}},gameDelay(){},cancelStep(){}
  });
  for(const file of ['matching','hints'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',file+'.js'),'utf8'),context);
  const before=JSON.stringify(context.board);
  const hint=JSON.stringify(vm.runInContext('findHint()',context));
  assert.equal(JSON.stringify(context.board),before,'looking for a hint never changes the board');
  return hint;
}

test('a hint prefers 4 or more gems over a low group of 3',()=>{
  assert.equal(hintOn([
    'RRGRB',
    'YBRBY',
    'GYBYG',
    'BGYGB',
    'GPYYB',
    'PYGBP'
  ]),'[[0,2],[1,2]]');
});

test('a hint prefers the bottom third when every group has 3 gems',()=>{
  // Swapping R into the top row also clears 3. This swap lines up blue in the last column.
  assert.equal(hintOn([
    'RRGPB',
    'YBRBY',
    'GYBPG',
    'BGPGB',
    'GPYYB',
    'PYGBP'
  ]),'[[1,3],[2,4]]');
});

test('no hint on a board without a match',()=>{
  assert.equal(hintOn(['RGB','BRG','SSS']),'null');
});
