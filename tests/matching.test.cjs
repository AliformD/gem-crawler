const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const engine=fs.readFileSync(path.join(__dirname,'../src/matching.js'),'utf8');
function run(expression){const ctx=vm.createContext({});vm.runInContext("const ROWS=5,COLS=5; let board=Array.from({length:ROWS},()=>Array(COLS).fill('S'));",ctx);vm.runInContext(engine,ctx);return JSON.parse(vm.runInContext("JSON.stringify("+expression+")",ctx));}
test('horizontal match',()=>assert.deepEqual(run("(()=>{board[1]=['S','R','R','R','S'];return findMatches()})()"),[[1,1],[1,2],[1,3]]));
test('static wild is inert',()=>assert.deepEqual(run("(()=>{board[1]=['S','R','W','R','S'];return findMatches()})()"),[]));
test('wild adoption creates a run',()=>assert.deepEqual(run("(()=>{board[1]=['S','R','W','R','S'];return [adoptWildColorInPlace(1,2),board[1][2],findMatches()]})()"),[true,'R',[[1,1],[1,2],[1,3]]]));
test('cascade excludes unrelated static run',()=>assert.deepEqual(run("(()=>{board[0]=['R','R','R','S','S'];board[2]=['B','B','B','S','S'];return findTriggeredMatches(new Set(['0,1']))})()"),[[0,0],[0,1],[0,2]]));
