const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const engine=fs.readFileSync(path.join(__dirname,'../src/matching.js'),'utf8');
function run(expression){const ctx=vm.createContext({...require('./no-homes.cjs'),});vm.runInContext("const ROWS=5,COLS=5; let board=Array.from({length:ROWS},()=>Array(COLS).fill('S'));",ctx);vm.runInContext(engine,ctx);return JSON.parse(vm.runInContext("JSON.stringify("+expression+")",ctx));}
test('horizontal match',()=>assert.deepEqual(run("(()=>{board[1]=['S','R','R','R','S'];return findMatches()})()"),[[1,1],[1,2],[1,3]]));

const lines=(rows,call)=>run(`(()=>{const rows=${JSON.stringify(rows)};
  for(let r=0;r<5;r++)board[r]=[...(rows[r]??'').padEnd(5,'S')];
  return ${call}.map(g=>g.color+g.cells.length);})()`);

test('two gems and a wild clear on their own, in any order',()=>{
  for(const row of ['RRW','RWR','WRR'])assert.deepEqual(lines([row],'findMatchGroups()'),['R3']);
});
test('two wilds beside one gem wait for the player',()=>{
  assert.deepEqual(lines(['WWG'],'findMatchGroups()'),[]);
  assert.deepEqual(lines(['WWW'],'findMatchGroups(PLAYER_MATCH)'),[]);
});
test('a moved gem uses wilds that never moved: two wilds, a green, then a green',()=>{
  const column=['W','W','G','G'];
  assert.deepEqual(lines(column,"findTriggeredGroups(new Set(['3,0']))"),['G4']);
  assert.deepEqual(lines(['WWG'],"findTriggeredGroups(new Set(['0,2']))"),['G3']);
});
test('one wild joins two colors at once',()=>{
  assert.deepEqual(lines(['RRWGG'],'findMatchGroups()'),['R3','G3']);
  assert.equal(run("(()=>{board[0]=[...'RRWGG'];return findMatches().length})()"),5);
});
test('stones, bombs and shard gems never take a wild',()=>{
  for(const tile of 'SKD')assert.deepEqual(lines([tile+tile+'W'],'findMatchGroups(PLAYER_MATCH)'),[]);
});
test('a move only triggers shapes it touches',()=>{
  assert.deepEqual(lines(['RRR','SSS','BBB'],"findTriggeredGroups(new Set(['0,1']))"),['R3']);
});
test('the legal swap check agrees with real swaps, wilds included',()=>{
  const differences=run(`(()=>{
    let seed=5,bad=0,legal=0;
    const next=n=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)%104729%n;
    for(let round=0;round<400;round++){
      for(let r=0;r<5;r++)for(let c=0;c<5;c++)board[r][c]='RBGYPNWSKDSS'[next(12)];
      let real=false;
      const movable=t=>t!=='S'&&t!=='K';
      for(let r=0;r<5;r++)for(let c=0;c<5;c++)for(const [y,x] of [[r,c+1],[r+1,c-1],[r+1,c],[r+1,c+1]]){
        if(x<0||x>4||y>4||!movable(board[r][c])||!movable(board[y][x]))continue;
        [board[r][c],board[y][x]]=[board[y][x],board[r][c]];
        real||=findTriggeredGroups(new Set([r+','+c,y+','+x])).length>0;
        [board[r][c],board[y][x]]=[board[y][x],board[r][c]];
      }
      legal+=real;
      if(real!==hasLegalSwap(1))bad++;
    }
    return [bad,legal>20,legal<400];
  })()`);
  assert.deepEqual(differences,[0,true,true]);
});
