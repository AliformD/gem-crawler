// Cards and powers that change gems never pick one that already is what it would become.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {game}=require('./fight-fixture.cjs');

const setBoard=`settleAfterPower=async()=>{};drawCards=()=>{};enemy.hp=enemy.maxHp=99999;
  board=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>['R','B','G','Y','P','N','W','S','K','R+','B'][(r*3+c)%11]));
  before=board.map(row=>[...row]);`;
const changed=`board.flatMap((row,r)=>row.flatMap((gem,c)=>gem===before[r][c]?[]:[[before[r][c],gem]]))`;

test('painting cards change exactly as many gems as they say, never one of the same color',async()=>{
  const cards={war_cry:'R',red_dye:'R',green_dye:'G',blue_dye:'B',royal_dye:'P',first_snow:'N',wild_seed:'W',wild_touch:'W',bomb_kit:'K'};
  const replaced=new Set();
  for(const [id,color] of Object.entries(cards))for(let rank=1;rank<=4;rank++){
    const run=game('warlord');
    run('var before;'+setBoard);
    await run(`CARDS.${id}.play(CARDS.${id}.v[${rank-1}],newCard('${id}',${rank}))`);
    const list=run(changed);
    assert.equal(list.length,run(`CARDS.${id}.v[${rank-1}]`),id);
    for(const [old,now] of list){
      assert.equal(now[0],color,id);
      assert.notEqual(old[0],color,id);
      assert.notEqual(old,'W',id);
      replaced.add(old);
    }
  }
  assert.ok(replaced.has('S')&&replaced.has('K'),'stones and bombs can be replaced too');
});

test('Prism Gems are never made from wild gems',()=>{
  const run=game('wildcard');
  run(`var before;bpUnlocked.add('prism');for(let i=0;i<20;i++){${setBoard}resolving=false;bpCharges.prism=99;activateBP('prism');
    for(const [old,now] of ${changed})if(baseGem(old)==='W'||now[0]!=='w')throw Error(old+' became '+now);}`);
  assert.equal(run(changed).length,3);
});

test('Gem Cutter skips gems that have the color already',async()=>{
  const run=game('warlord');
  run(`var before;${setBoard}board[5]=[...'BYRRGRPYBGYB'];before=board.map(row=>[...row])`);
  await run(`CARDS.gem_cutter.play(3,newCard('gem_cutter'),{r:5,c:3,choice:'row'})`);
  assert.equal(run("board[5].join('')"),'RRRRRRPYBGYB');
});

test('a stone that a Sentinel paints over still counts as broken',async()=>{
  const run=game('sentinel');
  run(`var before;${setBoard}board=board.map(row=>row.map(()=>'S'));enemy.hp=enemy.maxHp=99999`);
  await run("paintGems('G',2)");
  assert.ok(run('enemy.hp')<99999);
});
