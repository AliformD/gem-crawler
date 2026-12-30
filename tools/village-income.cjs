'use strict';
// Plays only the village, 14 rows for each run, and prints what it earns.
// Usage: node tools/village-income.cjs [villages] [runs]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { wantWithHome, villageBot } = require('./village-bot.cjs');

const wanted = /src\/(seed|daily|data|state|map|cards|gem-effects|matching|bag|worlds|worlds\/world-\d|aim|boss-cards|draw-cards|earned-cards|camp-data|camp|made-cards|hero-stat-cards|upgrades|gems|hero-homes|workshop|foils|storage|trade|orders|career|saves|run)\.js/;
const files = [...fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').matchAll(/src="src\/([\w/-]+)\.js/g)].map(([, file]) => file).filter((file) => wanted.test(`src/${file}.js`));
const source = files.map((file) => fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8')).join('\n');
const noop = () => {};
const element = () => ({ style: {}, dataset: {}, classList: { contains: () => false }, addEventListener: noop, append: noop });

function play(runs) {
  const context = vm.createContext({ ART: {}, structuredClone, document: { getElementById: element, createElement: element }, localStorage: { getItem: () => null, setItem: noop },
    toasts: [], addLog: noop, logLines: [], playSound: noop, toast: noop, announceHero: noop, art: () => '', itemArt: () => '', lastingNote: () => '' });
  const run = (code) => vm.runInContext(code, context);
  context.shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
  run(source);
  run(`classKey='warlord';classData=CLASSES.warlord;gcMeta=loadMeta();player={hp:50,maxHp:100,gold:0,level:1};profile.run={shardsSince:0};runShardPay=1;mapData={nodes:[]};
    var bot=${villageBot};var want=${JSON.stringify(wantWithHome('warlord'))};var earned={},kinds={},shown={},waiting=[];
    const track=(name,old)=>function(...all){const [first]=all;earned[first.kind]=(earned[first.kind]||0)+first.amount;return old(...all);};
    payOut=track('payOut',payOut);
    const oldMake=makeSpot;var foes={};`);
  const rows = [];
  for (let i = 0; i < runs; i++)
    rows.push(JSON.parse(run(`(()=>{earned={};for(const {id} of madeList().filter(({id})=>!foilReady(id)).slice(0,cardSlots())){const tests=madeCards().tests??={};tests[id]=(tests[id]||0)+4;}let open=0,busy=0,tired=0,hungry=0,team=0,crews=0;if(${i})campNewRun();
      for(let row=0;row<14;row++){const known=new Set(camp().spots.map(s=>s.key));bot(want,'R');open+=camp().spots.filter(s=>!s.left).length;
        const all=camp().workers,part=1/all.length/14;for(const w of all){const post=postOf(w.id);if(post&&post.order!=='rest')busy+=part;else if(!post&&w.energy<1)tired+=part;}
        for(const post of allPosts(camp()))if(post.type&&post.crew.length){crews++;team+=post.crew.length;}
        if(camp().food<1)hungry+=1/14;
        for(const [id,site] of Object.entries(camp().sites))if(ORDERS[site.order]?.crew){const {kind,amount}=postPlan(site,site.crew.map(workerById)).gains[0];earned[kind]=(earned[kind]||0)+amount;}
        for(const id of Object.keys(camp().built))if(growsNow(id)){const {kind}=GROWS[kindOf(id)];earned[kind]=(earned[kind]||0)+growsNow(id);}
        campStep();
        for(const s of camp().spots)if(!known.has(s.key)){const tier=JOB_TYPES[s.type].tier||0;foes[tier]=(foes[tier]||0)+1;}}
      store().gear=[];store().items=[];
      const traded=bot.traded;bot.traded=undefined;return JSON.stringify({made:{...bot.made},traded,earned,open:open/14,busy,tired,hungry,team:team/(crews||1),level:camp().workers.reduce((a,w)=>a+w.level,0)/camp().workers.length,plots:camp().cleared.length,hall:buildingLevel('hall'),workers:camp().workers.length,food:camp().food,cards:Object.keys(madeCards().cards).length,ranks:Object.values(madeCards().cards).reduce((a,b)=>a+b,0),slots:cardSlots(),shop:buildingLevel('workshop'),built:Object.values(camp().built).reduce((a,b)=>a+b),energy:camp().workers.reduce((a,w)=>a+w.energy,0)/camp().workers.length});})()`)));
  return { rows, foes: JSON.parse(run('JSON.stringify(foes)')) };
}

if (require.main === module) {
  const villages = Number(process.argv[2] || 40), runs = Number(process.argv[3] || 60);
  const all = Array.from({ length: villages }, () => play(runs));
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const show = (value) => value.toFixed(0).padStart(6);
  console.log('   run  hall crew steps  open  food  wood stone   ore hides  gems  gold shards larder cards slots  busy tired hungry team level');
  for (const at of [0, 1, 2, 3, 5, 7, 9, 12, 15, 19, 24, 29, 39, 49, 59].filter((n) => n < runs)) {
    const now = all.map(({ rows }) => rows[at]);
    console.log(show(at + 1), mean(now.map((r) => r.hall)).toFixed(1).padStart(5), show(mean(now.map((r) => r.workers))).slice(2), show(mean(now.map((r) => r.built))).slice(1), show(mean(now.map((r) => r.open))).slice(1),
      ...['food', 'wood', 'stone', 'ore', 'hides', 'gems', 'gold', 'shards'].map((kind) => show(mean(now.map((r) => r.earned[kind] || 0))).slice(1)), show(mean(now.map((r) => r.food))),
      ...['cards', 'slots', 'busy', 'tired', 'hungry', 'team', 'level'].map((name) => mean(now.map((r) => r[name])).toFixed(name === 'busy' || name === 'tired' || name === 'hungry' ? 2 : 1).padStart(5)));
  }
  console.log('Traded per run (sold / bought):');
  for (const at of [7, 12, 19, 29, 39, 59].filter((n) => n < runs))
    console.log(show(at + 1), ['food', 'wood', 'stone', 'ore', 'hides'].map((kind) => `${kind} ${['sold', 'bought'].map((way) => mean(all.map(({ rows }) => rows[at].traded?.[way][kind] || 0)).toFixed(0)).join(' / ')}`).join('   '));
  for (const level of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    const when = all.map(({ rows }) => rows.findIndex((r) => r.hall >= level) + 1 || Infinity).sort((a, b) => a - b);
    console.log(`Great Hall ${level}: run ${when[villages >> 1]}`);
  }
  for (const [name, level, text] of [['cards', 1, 'First made card'], ['shop', 2, 'Card Workshop 2'], ['shop', 3, 'Card Workshop 3'], ['slots', 2, '2 cards a run'], ['slots', 3, '3 cards a run'], ['slots', 4, '4 cards a run']]) {
    const when = all.map(({ rows }) => rows.findIndex((r) => r[name] >= level) + 1 || Infinity).sort((a, b) => a - b);
    console.log(`${text}: run ${when[villages >> 1]}`);
  }
  const foes = {};
  for (const one of all) for (const [tier, count] of Object.entries(one.foes)) foes[tier] = (foes[tier] || 0) + count;
  const fights = foes[1] + foes[2] + foes[3] + foes[4];
  console.log('Fights among new places:', ((fights / (fights + foes[0])) * 100).toFixed(1) + '%', 'by strength:', [1, 2, 3, 4].map((tier) => ((foes[tier] / fights) * 100).toFixed(0) + '%').join(' '));
}
module.exports = play;
