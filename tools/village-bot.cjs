'use strict';
// One turn of the village bot, for tools/simulate.cjs and tools/village-income.cjs.
// Its source runs inside the game, so it only uses names from src/.
const STAGES = [
  'farm sawmill stoneyard lodge farm hall',
  'sawmill stoneyard prospector scriptorium pasture lodge hall',
  'farm farm#2 sawmill#2 market workshop pasture farm#2 sawmill stoneyard smithy infirmary hall',
  'farm#2 sawmill#2 stoneyard#2 tannery watchtower stables lodge workshop prospector pasture hall',
  'lodge#2 scriptorium sawmill#2 stoneyard#2 sawmill stoneyard farm farm#2 crystal_spring lodge#2 pasture#2 infirmary hall',
  'farm#3 farm#3 farm#3 sawmill#2 stoneyard#2 prospector workshop pasture pasture#2 lodge smithy hall',
  'watchtower stables lodge#2 sawmill#2 stoneyard#2 farm#3 crystal_spring market yard hall',
  'farm farm#2 farm#3 sawmill stoneyard lodge lodge#2 hall',
  'sawmill#2 stoneyard#2 pasture pasture#2 crystal_spring yard hall',
  'pasture#2 lodge#2',
];
const WANT = STAGES.join(' ').split(' ');
// The same order with the home of the hero in it, once per level.
function wantWithHome(hero) {
  const stages = STAGES.map((stage) => stage.split(' '));
  for (const at of [2, 4, 6]) stages[at].splice(-1, 0, 'home_' + hero);
  return stages.flat();
}
// With craft it also makes cards. villageBot.made counts what it made.
function villageBot(want, color, craft = true) {
  const madeCount = (villageBot.made ||= {});
  const place = camp();
  // Somebody in bed can go to work too.
  const free = () => place.workers.filter((w) => !w.hurt && (postOf(w.id)?.order ?? 'rest') === 'rest');
  const bySkill = (skill) => free().sort((x, y) => (y.skills[skill] || 0) - (x.skills[skill] || 0));
  const order = (id) => bySkill(ORDERS[id].skill).some((w) => startWork(ORDERS[id].at, id, w.id));
  // Keepers can go somewhere better.
  for (const site of Object.values(place.sites)) if (ORDERS[site.order]?.crew) for (const id of [...site.crew]) takeBack(id);
  // Everything that is not in the list comes at the end: more copies, the furnace, the monument.
  const listed = (id) => want.filter((other) => other === id).length;
  want = [...want, ...Object.keys(BUILDINGS).filter((id) => !id.startsWith('home_')).flatMap(copyKeys).flatMap((id) => Array(Math.max(0, buildingOf(id).levels.length - listed(id))).fill(id))];
  // Combines small gems until there is enough of a bigger one.
  const combineFor = (key, amount) => {
    if (key in GEMS && GEMS[key].color) for (let size = 2; size <= GEMS[key].size; size++) {
      const goal = GEMS_EACH ** (GEMS[key].size - size) * amount, step = gemKey(GEMS[key].color, size);
      while (inStock(step) < goal && combineGems(step)) madeCount.combined = (madeCount.combined || 0) + 1;
    }
  };
  // Small gems the next building takes, also those that will be combined.
  const smallNeed = (color) => [2, 3].reduce((sum, size) => sum + Math.max(0, (price[color + size] || 0) - inStock(color + size)) * GEM_WORTH[size - 1], price[color] || 0);
  const big = typeof orderNow === 'function' ? orderNow() : null;
  // Build in a fixed order and save for the next step. The hall goes ahead when it can.
  const seen = { hall: 1 };
  let price = {}, gemSaving = null;
  for (const id of want) {
    if (id === 'workshop' && !craft) continue;
    seen[id] = (seen[id] || 0) + 1;
    if (buildingLevel(id) >= seen[id] || buildSite(id) || !buildPrice(id)) continue;
    price = buildPrice(id);
    for (const [key, amount] of Object.entries(price)) combineFor(key, amount);
    if (!place.plots[id] && !freePlots().length) {
      const plot = plotsInReach().find((plot) => !plotOpen(plot));
      if (!plot) continue;
      if (!openPlot(plot)) {
        price = { ...price };
        for (const [key, amount] of Object.entries(plotPrice())) price[key] = (price[key] || 0) + amount;
        break;
      }
    }
    if (buildProblem(id)) {
      if (canPay(price)) continue;
      // Only gems are missing: save for it, but build something else meanwhile.
      if (Object.entries(price).every(([key, amount]) => key in GEMS || inStock(key) >= amount)) {
        gemSaving ||= price;
        continue;
      }
      break;
    }
    const crew = bySkill('building').filter((w) => w.energy >= BUILD_ENERGY);
    if (crew.length && startBuilding(id, crew[0].id))
      for (const w of crew.slice(1, 1 + Math.min(buildingLevel(id), Math.floor(place.workers.length / 4)))) placeWorker(w.id, 'build:' + id);
    break;
  }
  if (gemSaving) price = { ...price, ...gemSaving };
  // Trade: sell what is far more than needed and buy what the next building is short of.
  const pantry = 6 + 4 * place.workers.length;
  if (big) {
    for (const [key, amount] of Object.entries(big.want)) combineFor(key, amount);
    const spare = Object.entries(big.want).every(([key, amount]) => inStock(key) >= amount + (big.left > 6 ? price[key] || 0 : 0));
    if (spare && fillOrder()) madeCount.orders = (madeCount.orders || 0) + 1;
    else if (big.left < 2) madeCount.missed = (madeCount.missed || 0) + 1;
  }
  if (typeof openNeighbors === 'function' && openNeighbors().length) {
    const traded = (villageBot.traded ||= { sold: {}, bought: {} });
    const keep = (key) => (key === 'food' ? pantry + (price.food || 0) : (price[key] || 0) + 40 + 25 * buildingLevel('hall')) + (orderNow()?.want[key] || 0);
    const deal = (key, amount, better, list) => {
      const id = openNeighbors().sort((x, y) => better(x, y, key))[0];
      while (amount >= 1 && !makeDeal(id, { [key]: list === 'sold' ? -amount : amount })) amount >>= 1;
      if (amount >= 1) traded[list][key] = (traded[list][key] || 0) + amount;
    };
    for (const key of Object.keys(GOODS)) {
      const spare = Math.floor(inStock(key) - keep(key));
      if (spare >= 10) deal(key, spare, (x, y, k) => sellRate(y, k) - sellRate(x, k), 'sold');
    }
    for (const key of [...Object.keys(GOODS), ...Object.keys(CAMP_COLORS)]) {
      const short = Math.ceil((key in GEMS ? smallNeed(key) : price[key] || 0) - inStock(key));
      const spareGold = store().gold - (price.gold || 0);
      if (short > 0 && spareGold > 10) deal(key, Math.min(short, Math.floor(spareGold / buyRate(openNeighbors()[0], key) / 1.4)), (x, y, k) => buyRate(x, k) - buyRate(y, k), 'bought');
    }
  }
  if (place.food > ORDERS.recruit.cost().food + place.workers.length * 1.5) order('recruit');
  // The Card Workshop works on the best card it has a blueprint for, or on the next
  // Card Case. The Scriptorium makes whatever is missing for it.
  if (craft) for (const shop of workshops()) {
    if (place.sites[shop]) continue;
    const works = makeable().filter((card) => hasPlan(card.id) && madeRank(card.id) < VILLAGE_RANK && !(card.only && card.only !== classKey)).map((card) => cardWork(card.id))
      .filter((work) => recipeLevel(work.card, work.rank) <= buildingLevel(shop) && !inTheWorks(work));
    works.push(...makeable().filter((card) => foilReady(card.id) && madeRank(card.id) && !madeCards().foils?.includes(card.id)).map((card) => foilWork(card.id)).filter((work) => !inTheWorks(work) && FOIL_COST[CARDS[work.card].rarity].level <= buildingLevel(shop)));
    const owned = Object.keys(madeCards().cards).length;
    if (cardCase() < MOST_CASES && owned >= cardSlots() + 1 && CASES[cardCase() + 1].level <= buildingLevel('workshop')) works.push(caseWork());
    const value = (work) => (work.order === 'cardcase' ? 60 : work.order === 'foil' ? 15 : { attack: 30, lasting: 12, trick: 12 }[CARDS[work.card].kind] || 5) + (work.card ? (owned < 4 ? -8 : 4) * CARDS[work.card].rarity - (work.rank > 1 && owned < 4 ? 20 : 0) : 0);
    // Gems come in one color at a time, so a card whose gems are there goes first.
    const hasGems = (work) => Object.entries(ORDERS[work.order].cost(work)).every(([key, amount]) => (key === 'rainbow' ? inStock(key) >= amount : !(key in GEMS)) || GEM_SIZES.reduce((sum, size) => sum + (GEMS[key].size >= size && GEMS[key].color ? inStock(gemKey(GEMS[key].color, size)) * GEM_WORTH[size - 1] : 0), 0) >= amount * GEM_WORTH[GEMS[key].size - 1]);
    const work = works.sort((x, y) => hasGems(y) - hasGems(x) || value(y) - value(x))[0];
    if (work) {
      const cost = ORDERS[work.order].cost(work);
      for (const [key, amount] of Object.entries(cost)) {
        combineFor(key, amount);
        if (key in MATERIALS && inStock(key) < amount) {
          if (key === 'seal') for (const gem of ['B2', 'P2']) if (!inStock(gem)) combineGems(gem);
          order(key);
        }
      }
      if (canPay(cost) && bySkill('scribing').some((w) => startCardWork(work, w.id))) {
        const name = work.order === 'foil' ? 'foils' : work.card ? 'cards' : 'cases';
        madeCount[name] = (madeCount[name] || 0) + 1;
      }
    }
    if (inStock('paper') > 5 && inStock('leaf') > 3) order('study');
  }
  if (craft && cardCase() === 3 && !inStock('rainbow')) combineGems('rainbow');
  // The furnace burns what lies around, down to a good reserve.
  if (buildingLevel('furnace')) for (const key of ['food', 'wood', 'stone', 'hides'])
    if (inStock(key) > 2 * ORDERS['burn_' + key].cost({ at: 'furnace' })[key] + (price[key] || 0) + (big?.want[key] || 0) && order('burn_' + key)) madeCount.burns = (madeCount.burns || 0) + 1;
  order('boost' + color);
  order('boostR');
  order('plate');
  order('coat');
  const saving = place.sites.scriptorium || (craft && buildingLevel('workshop') && Object.keys(madeCards().cards).length < 12);
  if (!saving && store().items.filter((id) => id === 'ink').length < 6) order('ink');
  for (const c of 'RGBYP') {
    if (price[c] || price[c + 2] || price[c + 3]) continue;
    while (place.gems[c] > 21 && combineGems(c + 2));
    while (place.gems[c + 2] > 6 && combineGems(c + 3));
    // The giant gems of the next Card Case are kept.
    if (craft && buildingLevel('workshop') > 1 && (cardCase() === 3 || (cardCase() === 2 && c === 'G'))) continue;
    if (!order('grand' + c) && place.gems[c + 2] > 3) order(buildingLevel('prospector') > 1 && Math.random() < 0.3 ? 'elixir' + c : 'cut' + c);
  }
  const value = ({ kind, amount, color, size = 1, chance = 1 }) =>
    chance *
    ({ worker: place.workers.length < workerRoom() ? 24 : 4, card: 14, ink: 12, loot: 14, herb: 3, shards: amount * 3, gems: amount * GEM_WORTH[size - 1] * (color && (price[color] || price[color + 2] || price[color + 3]) ? 4 : 2.2), rainbow: 90, gold: amount * (store().gold < (price.gold || 0) + 15 ? 0.6 : 0.1) }[kind] ??
      ((amount * GOOD_WORTH[kind]) / 3) * (kind === 'food' ? (place.food < 4 + 1.3 * place.workers.length ? 2 : place.food < pantry ? 0.2 : 0.02) : place[kind] < (price[kind] || 12) + (big?.want[kind] || 0) ? 1.5 : 0.3));
  // Send the group that brings most for the time and energy it takes, then look again.
  for (;;) {
    let best = null;
    const works = Object.keys(ORDERS)
      .filter((id) => ORDERS[id].crew)
      .flatMap((id) => copyKeys(ORDERS[id].at).filter((key) => buildingLevel(key) && !place.sites[key]).map((key) => ({ key, at: key, order: id, crew: [], left: 0 })));
    for (const post of [...place.spots.filter((p) => !p.left && !p.crew.length), ...works]) {
      const rules = postRules(post);
      const crew = [];
      const first = Object.keys(rules.needs || {})[0] || rules.skill;
      for (const w of bySkill(first)) {
        if (crew.length >= rules.seats) break;
        if (w.energy < rules.energy || placeProblem(w, { ...post, crew: crew.map((other) => other.id) })) continue;
        crew.push(w);
        if (crew.length < rules.need || !meetsNeeds(crew, rules.needs)) continue;
        const plan = postPlan(post, crew);
        const gain = plan.gains.reduce((sum, g) => sum + value(g), 0) - rules.food * crew.length * 0.7;
        const rate = (gain * (1 - plan.risk * 0.8)) / (crew.length * (plan.rows + rules.energy * 0.7));
        if (!best || rate > best.rate) best = { rate, post, crew: crew.map((other) => other.id) };
      }
    }
    if (!best || best.rate <= 0) break;
    const { post, crew } = best;
    if (post.order) startWork(post.key, post.order, crew.shift());
    if (!crew.map((id) => placeWorker(id, post.key)).every(Boolean)) break;
  }
  for (const w of free().sort((x, y) => x.energy - y.energy)) if (w.energy < 4 && !postOf(w.id)) copyKeys('lodge').some((key) => startWork(key, 'rest', w.id));
}
module.exports = { WANT, wantWithHome, villageBot };
