'use strict';
// One turn of the village bot, for tools/simulate.cjs and tools/village-income.cjs.
// Its source runs inside the game, so it only uses names from src/.
const WANT = ['sawmill', 'stoneyard', 'farm', 'hall', 'prospector', 'lodge', 'farm', 'sawmill', 'stoneyard', 'pasture', 'scriptorium', 'workshop', 'hall',
  'smithy', 'tannery', 'watchtower', 'workshop', 'sawmill', 'stoneyard', 'infirmary', 'stables', 'prospector', 'pasture', 'farm', 'hall', 'lodge', 'prospector', 'workshop', 'crystal_spring',
  'market', 'yard', 'sawmill', 'stoneyard', 'farm', 'scriptorium', 'smithy', 'watchtower', 'pasture', 'crystal_spring', 'hall', 'stables', 'sawmill', 'stoneyard',
  'farm', 'crystal_spring', 'infirmary', 'pasture', 'lodge', 'market', 'yard', 'pasture'];
// The same order with the home of the hero in it, once per level.
function wantWithHome(hero) {
  const list = [...WANT];
  for (const at of [39, 26, 9]) list.splice(at, 0, 'home_' + hero);
  return list;
}
// With craft it also makes cards. villageBot.made counts what it made.
function villageBot(want, color, craft = true) {
  const madeCount = (villageBot.made ||= {});
  const place = camp();
  const free = () => place.workers.filter((w) => !w.hurt && !postOf(w.id));
  const bySkill = (skill) => free().sort((x, y) => (y.skills[skill] || 0) - (x.skills[skill] || 0));
  const order = (id) => bySkill(ORDERS[id].skill).some((w) => startWork(ORDERS[id].at, id, w.id));
  // Build in a fixed order and save for the next step. The hall goes ahead when it can.
  const seen = { hall: 1 };
  let price = {};
  for (const id of want) {
    if (id === 'workshop' && !craft) continue;
    seen[id] = (seen[id] || 0) + 1;
    if (buildingLevel(id) >= seen[id] || place.sites[id]) continue;
    price = buildPrice(id);
    if (buildProblem(id)) {
      if (canPay(price)) continue;
      break;
    }
    const crew = bySkill('building').filter((w) => w.energy >= BUILD_ENERGY);
    if (crew.length && startBuilding(id, crew[0].id))
      for (const w of crew.slice(1, 1 + Math.min(buildingLevel(id), Math.floor(place.workers.length / 4)))) placeWorker(w.id, id);
    break;
  }
  // The Card Workshop works on the best card it has a blueprint for, or on the next
  // Card Case. The Scriptorium makes whatever is missing for it.
  if (craft && buildingLevel('workshop') && !place.sites.workshop) {
    const works = makeable().filter((card) => hasPlan(card.id) && madeRank(card.id) < VILLAGE_RANK && !(card.only && card.only !== classKey)).map((card) => cardWork(card.id))
      .filter((work) => recipeLevel(work.card, work.rank) <= buildingLevel('workshop'));
    const owned = Object.keys(madeCards().cards).length;
    if (cardSlots() < MOST_SLOTS && owned >= cardSlots() + 1 && CASES[cardSlots() + 1].level <= buildingLevel('workshop')) works.push(caseWork());
    const value = (work) => (work.order === 'cardcase' ? 60 : { attack: 30, lasting: 12, trick: 12 }[CARDS[work.card].kind] || 5) + (work.card ? (owned < 4 ? -8 : 4) * CARDS[work.card].rarity - (work.rank > 1 && owned < 4 ? 20 : 0) : 0);
    // Gems come in one color at a time, so a card whose gems are there goes first.
    const hasGems = (work) => Object.entries(ORDERS[work.order].cost(work)).every(([key, amount]) => (key === 'rainbow' ? inStock(key) >= amount : !(key in GEMS)) || GEM_SIZES.reduce((sum, size) => sum + (GEMS[key].size >= size && GEMS[key].color ? inStock(gemKey(GEMS[key].color, size)) * GEM_WORTH[size - 1] : 0), 0) >= amount * GEM_WORTH[GEMS[key].size - 1]);
    const work = works.sort((x, y) => hasGems(y) - hasGems(x) || value(y) - value(x))[0];
    if (work) {
      const cost = ORDERS[work.order].cost(work);
      for (const [key, amount] of Object.entries(cost)) {
        if (key in GEMS) for (let size = 2; size <= GEMS[key].size; size++) {
          const goal = (GEMS[key].size > size ? GEMS_EACH : 1) * amount, step = gemKey(GEMS[key].color, size);
          while (GEMS[key].color && inStock(step) < goal && combineGems(step)) madeCount.combined = (madeCount.combined || 0) + 1;
        }
        if (key in MATERIALS && inStock(key) < amount) {
          if (key === 'seal') for (const gem of ['B2', 'P2']) if (!inStock(gem)) combineGems(gem);
          order(key);
        }
      }
      if (canPay(cost) && bySkill('scribing').some((w) => startCardWork(work, w.id))) {
        const name = work.card ? 'cards' : 'cases';
        madeCount[name] = (madeCount[name] || 0) + 1;
      }
    }
    if (inStock('paper') > 5 && inStock('leaf') > 3) order('study');
  }
  if (craft && cardSlots() === 3 && !inStock('rainbow')) combineGems('rainbow');
  order('boost' + color);
  order('boostR');
  order('plate');
  order('coat');
  const saving = place.sites.scriptorium || (craft && buildingLevel('workshop') && Object.keys(madeCards().cards).length < 12);
  if (!saving && store().items.filter((id) => id === 'ink').length < 6) order('ink');
  for (const c of 'RGBYP') {
    while (place.gems[c] > 21 && combineGems(c + 2));
    while (place.gems[c + 2] > 6 && combineGems(c + 3));
    // The giant gems of the next Card Case are kept.
    if (craft && buildingLevel('workshop') > 1 && (cardSlots() === 3 || (cardSlots() === 2 && c === 'G'))) continue;
    if (!order('grand' + c) && place.gems[c + 2] > 3) order(buildingLevel('prospector') > 1 && Math.random() < 0.3 ? 'elixir' + c : 'cut' + c);
  }
  const value = ({ kind, amount, size = 1, chance = 1 }) =>
    chance *
    ({ worker: place.workers.length < workerRoom() ? 24 : 4, card: 14, ink: 12, loot: 14, herb: 3, shards: amount * 1.6, gems: amount * GEM_WORTH[size - 1] * 1.2, rainbow: 90, gold: amount * 0.3 }[kind] ??
      amount * (kind === 'food' ? (place.food < 4 + 2 * place.workers.length ? 2 : 0.2) : place[kind] < (price[kind] || 12) ? 1.5 : 0.3));
  // Send the group that brings most for the time and energy it takes, then look again.
  for (;;) {
    let best = null;
    const works = Object.keys(ORDERS)
      .filter((id) => ORDERS[id].crew && buildingLevel(ORDERS[id].at) && !place.sites[ORDERS[id].at])
      .map((id) => ({ key: ORDERS[id].at, order: id, crew: [], left: 0 }));
    for (const post of [...place.spots.filter((p) => !p.left && !p.crew.length), ...works]) {
      const rules = postRules(post);
      const crew = [];
      const first = Object.keys(rules.needs || {})[0] || rules.skill;
      for (const w of bySkill(first)) {
        if (crew.length >= rules.seats) break;
        if (w.energy < rules.energy || placeProblem(w, post)) continue;
        crew.push(w);
        if (crew.length < rules.need || !meetsNeeds(crew, rules.needs)) continue;
        const plan = postPlan(post, crew);
        const gain = plan.gains.reduce((sum, g) => sum + value(g), 0) - (rules.food || 0);
        const rate = (gain * (1 - plan.risk * 0.8)) / (crew.length * (plan.rows + rules.energy * 0.7));
        if (!best || rate > best.rate) best = { rate, post, crew: crew.map((other) => other.id) };
      }
    }
    if (!best || best.rate <= 0) break;
    const { post, crew } = best;
    if (post.order) startWork(post.key, post.order, crew.shift());
    if (!crew.map((id) => placeWorker(id, post.key)).every(Boolean)) break;
  }
  for (const w of free()) if (w.energy < 3) startWork('lodge', 'rest', w.id);
}
module.exports = { WANT, wantWithHome, villageBot };
