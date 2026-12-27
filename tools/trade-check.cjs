'use strict';
// Watches the prices of the neighbors for a long time and lets a merchant with no
// workers trade back and forth as well as it can. Prints how often there are
// bargains and what the merchant earns.
// Usage: node tools/trade-check.cjs [steps]
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const files = ['seed', 'daily', 'data', 'upgrades', 'state', 'map', 'cards', 'gem-effects', 'matching', 'bag', 'worlds', ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'worlds/world-' + n), 'camp-data', 'camp', 'gems', 'storage', 'workshop', 'trade', 'career', 'saves', 'run'];
const noop = () => {};
const element = () => ({ style: {}, dataset: {}, classList: { contains: () => false }, addEventListener: noop, append: noop });
const context = vm.createContext({ ...require('../tests/no-homes.cjs'), ART: {}, structuredClone, document: { getElementById: element, createElement: element }, localStorage: { getItem: () => null, setItem: noop },
  shuffle: (list) => list.slice(), toasts: [], addLog: noop, logLines: [], playSound: noop, toast: noop, announceHero: noop, art: () => '', itemArt: () => '', lastingNote: () => '' });
const run = (code) => vm.runInContext(code, context);
for (const file of files) run(fs.readFileSync(path.join(__dirname, '../src', file + '.js'), 'utf8'));

// The merchant buys whatever another neighbor pays more for, and also stores
// what is very cheap until somebody pays well for it.
function watch(hall, market, steps) {
  return JSON.parse(run(`(()=>{
    profile.camp=null;camp();camp().built.hall=${hall};camp().built.market=${market};
    for(const key of TRADE_GOODS)if(key in GEMS)camp().gems[key]=0;else camp()[key]=0;
    store().gold=100000;
    const seen={cheap:0,dear:0,any:0,buy:0,sell:0,looks:0},towns=openNeighbors();
    for(let i=0;i<${steps};i++){
      tradeStep(camp());
      if(i%2===0&&i<${steps}/2)continue;
      if(i<${steps}/2){
        if(tradeNews())seen.any++;
        for(const id of towns)for(const key of TRADE_GOODS){seen.looks++;seen.buy+=buyRate(id,key);seen.sell+=sellRate(id,key);seen.cheap+=isCheap(id,key);seen.dear+=paysWell(id,key);}
        continue;
      }
      for(const key of TRADE_GOODS){
        for(let n=0;n<500;n++){
          const from=towns.filter(id=>canBuy(id,key)>0).sort((a,b)=>buyRate(a,key)-buyRate(b,key))[0];
          const to=towns.filter(id=>stockLevel(id,key)<1.99).sort((a,b)=>sellRate(b,key)-sellRate(a,key))[0];
          if(from&&(buyRate(from,key)<sellRate(to,key)||buyRate(from,key)<.88&&inStock(key)<400))store().gold-=loadPrice(from,key,1,false),addStock(key,1),tradeState().towns[from].stock[key]-=1/normalStock(key);
          else if(to&&inStock(key)&&sellRate(to,key)>.95)store().gold+=loadPrice(to,key,1,true),addStock(key,-1),tradeState().towns[to].stock[key]+=1/normalStock(key);
          else break;
        }
      }
    }
    const left=TRADE_GOODS.reduce((sum,key)=>sum+inStock(key)*WORTH[key]*.9,0);
    return JSON.stringify({...seen,earned:(store().gold-100000+left)/(${steps}/2)});
  })()`));
}
const steps = Number(process.argv[2] || 20000);
console.log('hall market towns  buy at  sell at  cheap  dear  any deal  merchant gold per step');
for (const [hall, market] of [[1, 1], [3, 1], [5, 1], [5, 2], [7, 2], [9, 2]]) {
  const now = watch(hall, market, steps), part = (value, of = now.looks) => ((value / of) * 100).toFixed(0).padStart(5) + '%';
  console.log(String(hall).padStart(4), String(market).padStart(6), String((hall + 1) >> 1).padStart(5), ' ', part(now.buy), ' ', part(now.sell), part(now.cheap), part(now.dear), '  ', part(now.any, steps / 4), '    ', now.earned.toFixed(1).padStart(8));
}
