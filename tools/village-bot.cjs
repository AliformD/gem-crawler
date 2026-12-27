'use strict';
// One turn of the village bot, for tools/simulate.cjs and tools/village-income.cjs.
// Its source runs inside the game, so it only uses names from src/.
const WANT = ['sawmill', 'stoneyard', 'farm', 'hall', 'prospector', 'lodge', 'farm', 'sawmill', 'stoneyard', 'pasture', 'scriptorium', 'hall',
  'smithy', 'tannery', 'watchtower', 'sawmill', 'stoneyard', 'infirmary', 'stables', 'prospector', 'pasture', 'farm', 'hall', 'lodge', 'crystal_spring',
  'market', 'yard', 'sawmill', 'stoneyard', 'farm', 'scriptorium', 'smithy', 'watchtower', 'pasture', 'crystal_spring', 'hall', 'stables', 'sawmill', 'stoneyard',
  'farm', 'crystal_spring', 'infirmary', 'pasture', 'lodge', 'market', 'yard', 'pasture'];
// The same order with the home of the hero in it, once per level.
function wantWithHome(hero) {
  const list = [...WANT];
  for (const at of [36, 24, 9]) list.splice(at, 0, 'home_' + hero);
  return list;
}
function villageBot(want, color) {
  const place = camp();
  const free = () => place.workers.filter((w) => !w.hurt && !postOf(w.id));
  const bySkill = (skill) => free().sort((x, y) => (y.skills[skill] || 0) - (x.skills[skill] || 0));
  const order = (id) => bySkill(ORDERS[id].skill).some((w) => startWork(ORDERS[id].at, id, w.id));
  // Build in a fixed order and save for the next step. The hall goes ahead when it can.
  const seen = { hall: 1 };
  let price = {};
  for (const id of want) {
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
  order('boost' + color);
  order('boostR');
  order('plate');
  order('coat');
  if (store().items.filter((id) => id === 'ink').length < 6) order('ink');
  for (const id of ['gem_heart', 'masterwork', 'war_council']) if (ORDERS[id] && !store().cards.some((c) => c.id === id)) order(id);
  for (const c of 'RGBYP') if (place.gems[c] > 26) order('cut' + c);
  const value = ({ kind, amount, chance = 1 }) =>
    chance *
    ({ worker: place.workers.length < workerRoom() ? 24 : 4, card: 14, ink: 12, loot: 14, herb: 3, shards: amount * 1.6, gems: amount * 1.2, gold: amount * 0.3 }[kind] ??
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
