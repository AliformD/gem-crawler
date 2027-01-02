// Test bots that play the real game scripts: cards, powers, stops, talents and shard upgrades.
// Usage: node tools/simulate.cjs '{"mode":"campaign","seeds":[1,2],"max":30,"stop":2}'
//   mode "campaign" buys upgrades between runs and stops after beating world `stop`.
//   policy "planner" plays each likely move out on a copy of the board, with the real damage, healing and
//   combo rules of the hero, and also uses "tricks". It is slower, and closest to a person who knows the hero.
//   "tricks":true lets the bot use Recolor, Inject and Extended Swap, and value each hero's own color. Older tables in docs/simulation.md did not.
//   "audit":true adds where damage, health and shield came from in every fight.
//   "ranks":3 starts the hero's own four cards at that rank. "byCard":true splits the audit by card.
//   "starters":2 gives the four simple cards that rank.
//   "heroInk":true spends Arcane Ink on the hero's own cards first.
//   "bring":[["fireball",3]] brings these cards every run, "craft":false leaves the Card Workshop unbuilt.
//   "home":2 gives the hero a home of that level, with "picks":["wl_grit"] or else the first of each pair.
//   "slop":0.5 makes that share of the moves at random. The planner is far quicker than a person, so use it for how long fights feel.
//   "bringGold":500 is the most gold the bot takes along from the village (100 if left out).
//   "relic":"focus" starts every run with that relic.
//   "buyCombo":false keeps the Merchant from buying combo.
//   "earned":true opens every achievement card. Other options: classes, policies, world, level, upg, fights, force (talents to pick when offered), patch (text swaps to try a number).
// Prints one JSON line per hero. `boss` holds the run that first beat each world.
const fs = require('fs'),
  vm = require('vm');
const G = (process.env.GAME || require('path').join(__dirname, '..')) + '/';
const src = [...fs.readFileSync(G + 'index.html', 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)]
  .map((m) => m[1])
  .filter((f) => !/bootstrap|hud|menu|controller|dev|effects\.js$|effects\/fight-|fight-layout|find-gems|audio|music|tips|hints|village-|storage-screen|workshop-screen/.test(f) || /gem-effects/.test(f))
  .map((f) => fs.readFileSync(G + f, 'utf8'))
  .join('\n');
const { wantWithHome, villageBot } = require('./village-bot.cjs');
async function play(seed, cls, o) {
  let st = (seed * 7919 + 13 + cls.length * 104729 + cls.charCodeAt(1) * 31) >>> 0;
  Math.random = () => {
    st = (st + 0x6d2b79f5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const noop = () => {};
  let clock = 0;
  renderAll =
    renderBoard =
    renderMap =
    renderHand =
    buildBPList =
    updateBPUI =
    updateUI =
    updateShardUI =
    flashPlayerHit =
    showShape =
    addLog =
    floatTxt =
    watchForStuck =
    updateComboBadge =
    showNextSkillTier =
    showShopScreen =
    showMapScreen =
    showRewardScreen =
    showStopScreen =
    toast =
    announceHero =
    saveRun =
    finishRun =
      noop;
  playSound = cardEffect = restartHint = kitTile = noop;
  checkAchievements = noop;
  let shuf = 0;
  setTurn = (t) => {
    if (t === 'your' && checkForDeadBoard()) shuf++;
  };
  sleep = (ms) => {
    clock += ms;
  };
  const el = () => ({
    style: {},
    classList: { add: noop, remove: noop, toggle: noop },
    dataset: {},
    children: [],
    appendChild: noop,
    append: noop,
    remove: noop,
    setAttribute: noop,
  });
  document.getElementById = document.createElement = el;
  profile.unlocked = Object.keys(CLASSES);
  if (o.earned) profile.career = { stats: {}, done: allAchievements().map((item) => item.id) };
  const hero = loadMeta(cls);
  Object.assign(hero.upg, o.upg || {});
  if (o.starters) for (const id of STARTERS) madeCards().cards[id] = o.starters;
  if (o.ranks) hero.ranks = Object.fromEntries(Object.keys(CARDS).filter((id) => CARDS[id].hero === cls).map((id) => [id, o.ranks]));
  if (o.home) {
    camp().built['home_' + cls] = o.home;
    camp().homes = { [cls]: Object.fromEntries((o.picks || HOMES[cls].talents.filter((t) => t.tier > 1 && !(HOMES[cls].talents.find((x) => x.tier === t.tier) !== t)).map((t) => t.id)).map((id) => [HOME_TALENTS[id].tier, id])) };
  }
  if (o.world) hero.bestWorld = o.best ?? o.world - 1;
  const smart = o.policy !== 'largest';
  const planner = o.policy === 'planner';
  if (planner) o = { ...o, tricks: true };
  // Notes for "audit". Each source is the color, card or talent that caused it.
  let source = 'other',
    notes;
  const freshNotes = () => (notes = { damage: {}, heal: {}, shield: {}, cleared: {}, redOnBoard: 0 });
  const note = (list, amount, key = source) => amount > 0 && (notes[list][key] = (notes[list][key] || 0) + amount);
  freshNotes();
  if (o.audit) {
    const from = (key, run) => (...args) => {
      const old = source;
      source = key;
      const [shield] = [pShield];
      try {
        return run(...args);
      } finally {
        if (key === 'green') note('shield', pShield - shield);
        source = old;
      }
    };
    applyRedGems = from('red', applyRedGems);
    applyBlueGems = from('blue', applyBlueGems);
    applyGreenGems = from('green', applyGreenGems);
    applyYellowGems = from('yellow', applyYellowGems);
    applyPurpleGems = from('purple', applyPurpleGems);
    const hit = dealEnemyDmg;
    dealEnemyDmg = (amount, most) => {
      const before = enemy.hp + enemy.eShield;
      hit(amount, most);
      note('damage', before - enemy.hp - enemy.eShield);
    };
    const healed = countHeal;
    countHeal = (before) => {
      healed(before);
      note('heal', player.hp - before);
    };
    const shielded = talentShield;
    talentShield = (amount, over) => {
      const before = pShield;
      shielded(amount, over);
      if (source !== 'green') note('shield', pShield - before);
    };
    const play1 = playCard;
    playCard = async (...args) => {
      source = o.byCard ? args[0].id : 'cards';
      await play1(...args);
      source = 'other';
    };
    const cleared = noteCleared;
    noteCleared = (tally) => {
      cleared(tally);
      for (const color of 'RBGYPWN') note('cleared', tally[color], color);
    };
  }
  const w = (t) => {
    if (!smart) return 1;
    const tgt = enemy.mageShield && !enemy.mageShieldOpen ? enemy.mageShieldColor : 'R';
    const own =
      cls === 'templar' && t === 'B'
        ? 1.3
        : cls === 'merchant' && t === 'Y'
          ? 1.4
          : cls === 'sentinel' && t === 'G'
            ? 0.6
            : o.tricks && cls === 'arcanist' && t === 'P'
              ? 1.5
            : cls === 'arcanist' && t === 'B'
              ? 0.6
              : 0;
    return (
      own +
      (t === tgt
        ? 3
        : t === 'G'
          ? player.hp < player.maxHp * 0.5
            ? 3
            : player.hp < player.maxHp * 0.8
              ? 1.8
              : 0.8
          : t === 'B'
            ? 1.6
            : t === 'P'
              ? 1.4
              : t === 'Y'
                ? 1.2
                : 1)
    );
  };
  function val(r, c) {
    const me = baseGem(board[r][c]);
    let s = 0,
      len = 0;
    for (const t of me === 'W' ? MATCH_COLORS : [me]) {
      let sum = 0,
        extra = 0;
      for (const [dr, dc] of [
        [1, 0],
        [0, 1],
      ]) {
        let n = 1,
          shiny = isShiny(board[r][c]) ? 1 : 0,
          real = me === t ? 1 : 0;
        for (const d of [-1, 1])
          for (let i = d; ; i += d) {
            const tile = board[r + i * dr]?.[c + i * dc];
            const g = baseGem(tile);
            if (g === t) real++;
            else if (g !== 'W') break;
            if (isShiny(tile)) shiny++;
            n++;
          }
        if (n >= 3 && real) {
          sum += n;
          extra += shiny;
        }
      }
      if (sum) {
        s += (sum + extra) * w(t);
        len += sum;
      }
    }
    return [s, len];
  }
  // What a clear is worth, counted in damage. `cells` are taken off the board first, then
  // everything that falls into a match by itself is added. New gems are not known, so they stay empty.
  function worth(groups, removed) {
    const kept = [board, combo];
    board = board.map((row) => row.slice());
    let total = 0, dealt = 0, reds = frenzyCount, ready = frenzyReady, hp = player.hp, shield = pShield, mana = player.mp;
    const closed = enemy.mageShield && !enemy.mageShieldOpen;
    const need = player.hp / player.maxHp;
    const care = need < 0.4 ? 1.6 : need < 0.7 ? 1.1 : 0.5;
    const pow = (id) => skillsTaken.has(id);
    for (let depth = removed ? 1 : 0; ; depth++) {
      if (!removed) {
        const cells = uniqueCells(groups), gain = groups.reduce((sum, g) => sum + comboWorth(g), 0);
        combo = depth ? combo + gain : cells.length >= 4 ? combo + Math.max(1, gain) : 0;
        const mult = comboBonus();
        for (const { color, cells: line, shape } of groups) {
          const n = line.length + shinyCount(line), grow = mult * (shape?.mult ?? 1);
          let hit = 0;
          if (closed && color === enemy.mageShieldColor) total += n * 9;
          if (color === 'R') {
            hit = n * (6 + metaAtk + titanDamage() + (pow('w_dmg1') ? TALENT.honing : 0)) * grow;
            const drink = Math.min(player.maxHp - hp, n * perk('vampirism') * LEECH);
            hp += drink;
            total += drink * care;
            if (cls === 'warlord') {
              if (++reds % (pow('w_frenzy2') ? 3 : 4) === 0) ready = true;
              if (ready) hit *= frenzyPower();
              ready = false;
            }
            const back = lasting.savage_swing;
            hit += (lasting.heavy_strike?.value || 0) * grow;
            if (back && !depth) total += Math.min(player.maxHp - hp, hit / 2) * care;
          } else if (color === 'B') {
            const got = Math.min(player.maxMp - mana, n * (blueMana(classKey) + metaMana));
            mana += got;
            total += got * 0.9;
            if (cls === 'templar') hit = n * blueHit() * grow;
          } else if (color === 'G') {
            const healed = n * ((pow('s_regen1') ? 9 : 6) + boostHeal), got = Math.min(player.maxHp - hp, healed);
            hp += got;
            total += got * care;
            if (cls === 'sentinel') {
              const over = Math.min(maxShield - shield, healed - got);
              shield += over;
              total += over * 0.5;
              hit = n * (pow('s_briar') ? 6 : 3);
            }
          } else if (color === 'Y') {
            total += n;
            if (cls === 'merchant') {
              hit = n * (MERCHANT_HIT + goldenEdge()) * grow;
              const plate = Math.min(maxShield - shield, n * perk('gilded'));
              shield += plate;
              total += plate * 0.6;
              total += n;
              if (line.length >= 4 && !enemy.delayed) total += attackPart(enemy.atk) * 0.7;
            }
          } else if (color === 'P') {
            total += n * 1.5;
            if (cls === 'arcanist') {
              hit = n * purpleHit() * cardPower() * grow;
              const got = Math.min(player.maxMp - mana, n * purpleMana());
              mana += got;
              total += got * 0.9;
            }
          } else if (breaksRow({ color, cells: line })) total += 14 * mult;
          if (!closed) dealt += hit;
        }
        const seen = new Set();
        for (const [r, c] of cells)
          for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
            const tile = board[y]?.[x];
            if (tile?.counter === undefined || seen.has(tile)) continue;
            seen.add(tile);
            total += tile.counter <= 1 ? 30 : 10;
          }
        removed = cells;
      }
      for (const [r, c] of removed) board[r][c] = null;
      removed = null;
      for (let c = 0; c < COLS; c++) {
        let to = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--)
          if (board[r][c] !== null) {
            const tile = board[r][c];
            board[r][c] = null;
            board[to--][c] = tile;
          }
        // An egg or another special tile that reaches the last row hurts.
        if (board[ROWS - 1][c]?.counter !== undefined) total -= enemy.atk;
      }
      groups = findMatchGroups();
      if (!groups.length || depth > 7) break;
    }
    total += dealt + (comboBonus() - 1) * (30 + 4 * metaAtk);
    if (dealt >= enemy.hp + enemy.eShield) total += 1000;
    [board, combo] = kept;
    return total;
  }
  const mvb = (t) => typeof t === 'string' && t !== 'S' && t !== 'K';
  function choose(range = getSwapRange()) {
    let top = 0,
      mv;
    const likely = [];
    const steps = [];
    for (let dr = 0; dr <= range; dr++)
      for (let dc = -range; dc <= range; dc++) if (dr || dc > 0) steps.push([dr, dc]);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const a = board[r][c];
        if (!mvb(a) || isHeld(r, c)) continue;
        for (const [dr, dc] of steps) {
          const y = r + dr,
            x = c + dc,
            b = board[y]?.[x];
          if (!mvb(b) || a === b || isHeld(y, x)) continue;
          board[r][c] = b;
          board[y][x] = a;
          const [s1, l1] = val(r, c),
            [s2, l2] = val(y, x);
          board[r][c] = a;
          board[y][x] = b;
          let s = s1 + s2;
          if (!s) continue;
          if (smart && l1 + l2 >= 4) s += 6 + 2 * combo;
          if (a === 'D' || b === 'D') s += 2;
          if (planner) likely.push([s, r, c, y, x]);
          if (s > top) {
            top = s;
            mv = [r, c, y, x];
          }
        }
      }
    if (o.slop && likely.length && Math.random() < o.slop) return likely[Math.floor(Math.random() * likely.length)].slice(1);
    if (planner) {
      top = -Infinity;
      for (const [, r, c, y, x] of likely.sort((p, q) => q[0] - p[0]).slice(0, 16)) {
        const swap = () => ([board[r][c], board[y][x]] = [board[y][x], board[r][c]]);
        swap();
        const s = worth(findTriggeredGroups(new Set([r + ',' + c, y + ',' + x])));
        swap();
        if (s > top) {
          top = s;
          mv = [r, c, y, x];
        }
      }
    }
    return mv;
  }
  // Recolor and Inject: paint the gem that makes the best group.
  async function paintBest(power) {
    let top = 4 * w('R'), best;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const old = board[r][c];
        if (!isColored(old) || isHeld(r, c)) continue;
        for (const t of MATCH_COLORS) {
          if (t === baseGem(old)) continue;
          board[r][c] = repaint(old, t);
          const [s, len] = val(r, c);
          if (len >= 4 && s > top) { top = s; best = [r, c, t]; }
        }
        board[r][c] = old;
      }
    if (!best) return;
    baState = { mode: power, pick: best.slice(0, 2) };
    await paintPicked(best[2]);
  }
  // Elixirs wait for a move that clears their color during a good combo.
  function useElixirs([r, c, y, x]) {
    [board[r][c], board[y][x]] = [board[y][x], board[r][c]];
    const colors = findTriggeredGroups(new Set([r + ',' + c, y + ',' + x])).map((group) => group.color);
    [board[r][c], board[y][x]] = [board[y][x], board[r][c]];
    for (const id of new Set(bag)) {
      if (!colors.includes(ITEMS[id].color) || !ITEMS[id].can()) continue;
      dropItem(id);
      ITEMS[id].use();
      elixirsUsed++;
    }
  }
  const casts = {};
  let elixirsUsed = 0;
  // Where to aim: try the places and keep the one that lines up the most gems.
  function aimFor(card) {
    const v = cardValue(card);
    const places = [];
    board.forEach((row, r) => row.forEach((g, c) => places.push([r, c, g])));
    if (card.id === 'light_fuse') {
      const [r, c] = places.find(([, , g]) => g === 'K');
      return { r, c };
    }
    if (card.id === 'shuffle_up') {
      const count = ([r, c]) => blockCells(r, c, SHUFFLE_SIZE).filter(([y, x]) => 'SK'.includes(board[y][x])).length;
      const [r, c] = places.sort((x, y) => count(y) - count(x))[0];
      return { r, c, choice: 0 };
    }
    if (card.id === 'dust_devil' || card.id === 'stir') return { r: 6, c: 6, choice: 'row' };
    const colored = places.filter(([, , g]) => isColored(g));
    if (card.id === 'lodestone') {
      const [r, c] = colored.sort((x, y) => w(baseGem(y[2])) - w(baseGem(x[2])))[0];
      return { r, c };
    }
    if (card.id === 'pocket_star') {
      const [r, c] = colored.sort((x, y) => sameColor(y[0], y[1]).length - sameColor(x[0], x[1]).length)[0];
      return { r, c, choice: 0 };
    }
    if (['thunder_step', 'grave_lantern', 'dragon_breath', 'gem_cutter', 'twin_stars'].includes(card.id)) {
      const [r, c] = pickOne(colored.filter(([y, x]) => y > 0 && y < ROWS - 1 && x > 0 && x < COLS - 1));
      return { r, c, choice: CARDS[card.id].aim.choices?.[0]?.[2] ?? 0 };
    }
    let top = -1, best;
    if (card.id === 'magnet_pull')
      for (const [r, c, g] of colored)
        for (const choice of ['row', 'column']) {
          const n = slideCells(r, c, 1, choice).filter(([y, x]) => baseGem(board[y][x]) === baseGem(g)).length;
          const s = n < 3 ? 0 : n * w(baseGem(g));
          if (s > top) { top = s; best = { r, c, choice }; }
        }
    else
      for (const [r, c] of places)
        for (const choice of [1, 2, 3]) {
          const cells = blockCells(r, c, v), old = cells.map(([y, x]) => board[y][x]);
          const [t, l] = cells[0];
          cells.forEach(([y, x], i) => {
            let to = [y - t, x - l];
            for (let q = 0; q < choice; q++) to = [to[1], v - 1 - to[0]];
            board[to[0] + t][to[1] + l] = old[i];
          });
          const s = findMatches().length;
          cells.forEach(([y, x], i) => (board[y][x] = old[i]));
          if (s > top) { top = s; best = { r, c, choice }; }
        }
    return best;
  }
  // What a card is worth right now, counted in mana. 1 mana buys about 8 printed damage or 3 health,
  // which is 11.6 damage or 4.35 health at a combo of 3. Then it is divided by what the card costs.
  const DAMAGE = 11.6,
    HEALTH = 4.35;
  const GEM_MANA = { R: 1.5, G: 1.25, B: 2, P: 1.5, Y: 1.2, N: 2, W: 5.8, K: 3.4 };
  function cardScore(card) {
    const i = CARDS[card.id],
      v = cardValue(card),
      miss = player.maxHp - player.hp,
      low = player.hp < player.maxHp * 0.55;
    const closed = enemy.mageShield && !enemy.mageShieldOpen,
      due = turnsToAttack() <= 1;
    // Gems hit harder with Strength, so cards for the board are worth more too.
    const strong = (6 + metaAtk) / 6,
      gems = (color, count) => count * GEM_MANA[color] * (0.5 + strong / 2) * (color === classData.color ? 1.3 : 1);
    const health = (amount) => (Math.min(miss, amount) / HEALTH) * (low ? 1.5 : 0.7);
    const shield = (amount) => (due ? Math.min(maxShield - pShield, amount) / HEALTH : 0);
    const weaker = (turns) => ((attackPart(enemy.atk) * 0.4 * turns) / HEALTH) * 0.6,
      wait = (turns) => (due ? (attackPart(enemy.atk) * turns) / HEALTH / 1.5 : 0);
    const hits = (damage) => (closed ? 0 : damage / DAMAGE);
    // What a card does besides its damage.
    const more = {
      daggers: 3, knife_storm: 5, smite: health(boosted(v / 2, card)), arcane_bolt: 4, small_bomb: 8, wolf_pack: 3, avalanche: 8, forge_hammer: 6, mammoth_stomp: 6,
      bull_rush: weaker(2), petrify: wait(1), violet_flame: justCleared('P') ? weaker(2) : 0, snap_freeze: justCleared('N') ? wait(1) : 0,
      crimson_feast: health(cardDamage(v) / 2), wyrm_fang: justCleared('G') ? 6 : 0,
    }[card.id] || 0;
    let x = 0;
    if (i.kind === 'attack') {
      let damage;
      if (card.id === 'finisher') damage = finisherDamage(v);
      else if (card.id === 'shield_bash') damage = Math.min(bashDamage(v, card), bashLimit());
      else if (card.id === 'buyout') damage = cardDamage(v * buyoutPoints(card), card);
      else if (card.id === 'lucky_shot') damage = cardDamage((v + luckyLow(v)) / 2, card);
      else if (card.id === 'daggers') damage = 2 * cardDamage(v);
      else if (card.id === 'knife_storm') damage = 3.5 * cardDamage(v);
      else if (i.hero) damage = cardDamage(v, card);
      else {
        // The text always shows what an attack would deal right now.
        const text = cardText(card),
          now = text.match(/Now: (\d+)/);
        damage = now ? +now[1] : +(text.match(/(\d+) damage/) || [0, cardDamage(v)])[1];
        if (i.after && justCleared(i.after) && /ouble| 2x|or \d+|: \d+/.test(text)) damage = Math.max(damage, cardDamage(v * 2));
      }
      if (!closed && damage >= enemy.hp + enemy.eShield) return 99;
      // Spending the combo costs the bonus of every later gem, so it has to be a real hit.
      if (card.id === 'buyout' && (combo < 3 || (damage < enemy.hp * 0.2 && !due))) return 0;
      if (card.id === 'finisher' && combo < 3) return 0;
      // Wait for a full shield and a combo, unless the hit is big anyway or mana goes to waste.
      if (planner && card.id === 'shield_bash' && !(shieldFull() && combo >= 2) && damage < enemy.hp * 0.25 && player.mp < player.maxMp * 0.95) return 0;
      x = hits(damage) + more;
    } else if (i.kind === 'heal') {
      const text = cardText(card),
        now = text.match(/Now: (\d+)/) || text.match(/Heal (\d+) health/);
      x = card.id === 'purify' ? 4 * v : now ? health(+now[1]) : health(boosted(v, card));
      if (card.id === 'soul_bread' && !low) x = 0;
      // Held, it pays every turn. So it is only played to stay alive.
      if (card.id === 'greedy_business' && !low) x = 0;
    } else if (i.kind === 'guard') {
      const over = card.id === 'raise_shield' && combo >= 2 && hand.some((c) => c.id === 'shield_bash');
      x = planner && over ? boosted(v, card) / HEALTH : shield(boosted(v, card));
      if (card.id === 'ink_cloud' || card.id === 'yeti_roar') x += weaker(2);
      if (card.id === 'heart_of_oak' || card.id === 'blubber') x += health(boosted(v));
      if (card.id === 'magma_plate') x += hits(cardDamage(v));
    } else {
      // Lasting damage pays off only while the enemy lives long enough.
      const long = enemy.hp > enemy.maxHp * 0.3 ? 1 : 0.3;
      x =
        {
          heavy_strike: () => hits(cardDamage(byRank(card, STRIKE_HIT), card) + v * (1 + combo * 0.3) * 2),
          whetstone: () => hits(sharper(v) * 5) * long, battle_rhythm: () => 8 * long,
          savage_swing: () => (player.hp < 40 ? 0 : hits(cardDamage(v, card)) + health(50) - i.hp / HEALTH),
          battle_trance: () => 4 * byRank(card, TRANCE_CARDS) + v * 0.3,
          devote: () => (closed ? 0 : devoted(v) * 25 * strong * (combo >= 2 ? 1.5 : 1)),
          radiance: () => weaker(v), hex: () => weaker(v), final_act: () => weaker(v) + 8,
          time_slip: () => wait(v), bribe: () => wait(v) + 4,
          mana_weave: () => Math.min(player.maxMp - player.mp, manaPart(v)) * 1.5,
          double_down: () => 4 + v * (combo >= 2 ? 3 : 1.5),
          living_stone: () => v * 11, wild_touch: () => gems('W', v) + 4 * touchCards(), shuffle_up: () => 12 + 5.8 * v, war_cry: () => gems('R', v),
          // Buy early, sell after 2 steps.
          corner_market: () => !card.market ? (player.gold >= 25 ? 14 : 0) : marketFull(card) || card.market.day >= 2 || (due && low) ? 2 * marketGems(card) : 0,
          focus: () => Math.min(player.maxMp - player.mp, v), deep_gulp: () => Math.min(player.maxMp - player.mp, v), tide_pearl: () => Math.min(player.maxMp - player.mp, grownPower(card.id, v)),
          blood_ink: () => (player.hp > 80 && player.mp < player.maxMp * 0.5 ? v : 0), sleepless: () => (player.hp > 90 ? v : 0),
          mana_spring: () => v * 4, regrowth: () => (Math.min(miss, v * 4) / HEALTH), stone_skin: () => (v / 40) * weaker(3), thorn_coat: () => hits(v * 2),
          anchor: () => (combo >= 2 ? 4 + 2 * v : 0), domino: () => 8, last_stand: () => (player.hp < enemy.atk * 0.8 ? 40 : 0), golden_hour: () => 6 * v, candle: () => 6 * v,
          venom: () => hits(v * 12) * long, ember_aura: () => v * 0.4 * long, rain_dance: () => v * 0.77 * long, war_banner: () => v * 3.75 * long, brittle: () => 5 + hits(v * 2) * long,
          lizard_brew: () => hits(v * 9) * long, fester: () => hits((festered(v) - poisonStacks) * 9 + festered(v) * 2) * long, bone_ward: () => (v * 3) / HEALTH, gem_heart: () => v * 5,
          blood_feast: () => (Math.min(miss, v * 12) / HEALTH), hide_drum: () => (v * 4) / HEALTH, warm_hearth: () => 4 * v, encore: () => 14, marked: () => v * 0.4 * strong * long,
          puppet_strings: () => (due ? ((enemy.atk * v) / 100) * (1 / HEALTH + 1 / DAMAGE) : 0), bomb_walk: () => 7 * v, powder_rain: () => 7 + v * 1.8,
          red_moon: () => gems('R', v * 0.6), green_season: () => gems('G', v * 0.4), high_tide: () => gems('B', v * 0.5), gold_rush: () => v * 0.4, violet_dusk: () => v * 0.5, wild_wind: () => v * 4.9,
          red_dye: () => gems('R', v), green_dye: () => gems('G', v), blue_dye: () => gems('B', v), royal_dye: () => gems('P', v), bomb_kit: () => gems('K', v), first_snow: () => gems('N', v),
          wild_seed: () => gems('W', v), pickaxe: () => 4 * Math.min(v, stoneCount()), witch_brew: () => 8 * Math.min(v, stoneCount()), frost_breath: () => 5.5 * Math.min(v, stoneCount()), stone_throne: () => 7 * stoneCount(),
          light_fuse: () => 5 + hits(cardDamage(v)), turntable: () => 18, stir: () => 13, dust_devil: () => 3 + 3 * v, magnet_pull: () => 16, lodestone: () => 5.5 * v, gem_cutter: () => 1 + 5 * v, polishing_cloth: () => v,
          dragon_breath: () => 13 + hits(cardDamage(v)), thunder_step: () => 10 + hits(cardDamage(v)), grave_lantern: () => 10 + hits(cardDamage(v)), pocket_star: () => 16 + hits(cardDamage(v * 22)), twin_stars: () => 3 + 5 * v,
          bramble_cage: () => gems('G', v) + shield(boosted(v * 5)), spring_bloom: () => gems('G', v) + health(boosted(v * 4)), siren_song: () => gems('B', v) + 4, fae_dust: () => gems('W', v) + 3,
          haste: () => 11 * v, moon_howl: () => 11 + 3 * v, echo_screech: () => 4 + 3 * v, sleeping_book: () => 8 + 3 * v, golden_touch: () => v, care_package: () => 9,
          quick_draw: () => 4 * v, chain_reaction: () => 4 * v, big_haul: () => 4 * v, undertow: () => 4 * (justCleared('B') ? v : 1), trade_route: () => (hand.length > 2 ? 0 : 4 * v + 2),
          red_rally: () => 8 + hits(cardDamage(v)), green_gift: () => 8 + health(boosted(v)), white_flurry: () => 8 + shield(boosted(v)), blue_insight: () => 8 + v, golden_deal: () => 8 + v * 0.6, violet_vision: () => 8 + v * 0.6,
          open_chest: () => 8 + v * 0.6, genie_favor: () => 8 + v * 0.6, war_council: () => 8 + v, second_draft: () => 9, old_tricks: () => (discardPile.length > 3 ? 6 : 0),
        }[card.id]?.() || 0;
    }
    x *= tripleTurns > 0 && !i.aim ? castTimes() : 1;
    return x / (cardCost(card) + 2 + (i.hp || 0) / HEALTH) - ((shownGold(card) + goldForMana(card)) / 150) * (enemy.isBoss || player.gold > 80 ? 0.3 : 1);
  }
  const stoneCount = () => board.flat().filter((gem) => gem === 'S').length;
  const answerFor = (card) => card.id === 'corner_market' && !card.market ? { choice: player.hp < player.maxHp * 0.5 ? 'G' : 'R' } : undefined;
  // A person who knows the Arcanist saves mana for Triple Cast, unless in danger.
  const lethal = (card) => CARDS[card.id].kind === 'attack' && cardScore(card) === 99;
  async function useCards() {
    const saving = planner && cls === 'arcanist' && !o.spend && !tripleTurns && player.hp > player.maxHp * 0.4 && player.mp > player.maxMp * 0.5;
    for (let n = 0; n < 14 && !transitioning; n++) {
      // A nearly full pool goes to waste, so then a weaker card will do.
      let top = player.mp > player.maxMp * 0.8 ? 0.25 : 0.45,
        pick;
      for (const card of hand) {
        if (cardBlocked(card) || (saving && cardCost(card) && !lethal(card))) continue;
        if (!smart && player.mp < player.maxMp * 0.5 && cardCost(card)) continue;
        const s = cardScore(card);
        if (s > top) {
          top = s;
          pick = card;
        }
      }
      if (!pick) return;
      casts[pick.id] = (casts[pick.id] || 0) + 1;
      clock += 500;
      await playCard(pick, CARDS[pick.id].aim ? aimFor(pick) : answerFor(pick));
    }
  }
  function talents() {
    while (pendingSkillTiers.length) {
      const ops = SKILL_TREES[cls][pendingSkillTiers.shift()];
      let k = pickOne(ops);
      if (o.force) {
        const f = ops.find((t) => o.force.includes(t.id));
        if (f) k = f;
      }
      skillsTaken.add(k.id);
      applySkill(k.id);
    }
  }
  const campGems = () => Object.entries(camp().gems).reduce((sum, [key, count]) => sum + count * GEM_WORTH[GEMS[key].size - 1], 0);
  const runs = [],
    boss = {};
  for (let run = 1; run <= (o.max || 1); run++) {
    const sh0 = hero.shards,
      gems0 = campGems();
    // The bot takes everything from the storage that fits, but leaves most gold for the village.
    const BRING_GOLD = o.bringGold ?? 100;
    if (o.bring) {
      // Try fixed cards from the collection, without the village work for them.
      madeCards().slots = o.bring.length;
      madeCards().cards = Object.fromEntries(o.bring);
      madeCards().last = o.bring.map(([id]) => id);
    }
    const pack = freshStore();
    const things = packable(cls);
    const cardWorth = ({ id, rank }) => ({ attack: 3, trick: 1, lasting: 1 }[CARDS[id].kind] || 0) * 10 + CARDS[id].rarity * 4 + rank * 5;
    if (!o.bring) things.cards.sort((x, y) => cardWorth(y) - cardWorth(x));
    for (const { kind, key, amount } of thingsIn(things))
      for (let i = 0; i < amount && moveThing(things, pack, kind, key, kind === 'gold' ? BRING_GOLD - pack.gold : packRoom(pack, kind)); i++);
    startGame(cls, o.world, undefined, '', pack);
    profile.run = { shardsSince: 0 };
    if (o.relic) relics.push({ id: o.relic });
    if (o.power) bpUnlocked.add(o.power);
    let maxCombo = 0,
      acts = 0,
      goldIn = 0,
      c0 = clock,
      win = false,
      last;
    for (let i = 0; i < (o.level || 0); i++) {
      player.xp = player.xpNext;
      checkLevelUp();
      talents();
    }
    if (o.level) player.hp = player.maxHp;
    if (o.levelCards) for (const c of randomCards(o.levelCards)) deck.push(c);
    let node = pickOne(mapData.nodes.filter((n) => n.layer === 0));
    const fights = [];
    // The bot sends everyone out, builds what it can afford and spends its gems.
    const runCamp = () => {
      if (o.camp === false) return;
      if (currentNodeId !== null && mapData.nodes[currentNodeId].layer > campRow) {
        campRow = mapData.nodes[currentNodeId].layer;
        passRow();
      }
      villageBot(want, classData.color === 'W' ? 'R' : classData.color, o.craft !== false);
    };
    runCamp();
    for (const talent of HOMES[cls].talents) if (talent.tier > 1 && !homePicks(cls)[talent.tier]) pickHomeTalent(talent.id);
    if (o.bossOnly) node = mapData.nodes.at(-1);
    while (node) {
      last = node;
      if (node.type === 'rest' || node.type === 'mystery') {
        currentNodeId = node.id;
        const s = node.type === 'rest' ? CAMPSITE : pickMystery();
        const c = s.choices();
        const hp = player.hp / player.maxHp;
        let k =
          s === CAMPSITE
            ? hp < 0.7
              ? 0
              : holding('ink')
                ? 2
                : 1
            : ({
                'Quiet Shrine': hp < 0.8 ? 0 : 1,
                'Lost Trader': player.gold >= 30 ? 0 : 1,
                'Torn Spellbook': 0,
                'Old Master': hp > 0.6 && !c[0].blocked ? 0 : 1,
              }[s.title] ?? (player.hp > 40 ? 0 : 1));
        if (k === 2) {
          {
            const up = [...classCards, ...deck]
              .filter((x) => x.rank < MAX_RANK)
              .sort((x, y) => (o.heroInk ? !!CARDS[y.id].hero - !!CARDS[x.id].hero : 0) || inkLeft(x) - inkLeft(y) || !!CARDS[y.id].hero - !!CARDS[x.id].hero);
            while (up.length && holding('ink')) {
              if (addInk(up[0])) break;
              up.shift();
            }
          }
        } else {
          player.gold -= c[k].cost || 0;
          c[k].act();
        }
        talents();
      } else if (node.type === 'shop') {
        travelToNode(node.id);
        let stock = shopStock();
        const buy = (f) => {
          const it = stock.find((i) => i.cost <= player.gold && f(i));
          if (it) {
            player.gold -= it.cost;
            stock = stock.filter((x) => x !== it);
            it.grant();
          }
        };
        for (const id of bag.slice()) if (['tooth', 'idol', 'goblet'].includes(id)) (dropItem(id), (player.gold += ITEMS[id].sale));
        buy((i) => i.id === 'ink');
        if (player.hp < player.maxHp - 35) buy((i) => ['hpot', 'tonic'].includes(i.id));
        buy((i) => i.tone === 'relic');
        buy((i) => i.tone === 'power' && /Purge|Smash/.test(i.name));
        buy((i) => i.card && ['attack', 'heal', 'lasting'].includes(CARDS[i.card.id].kind));
        buy((i) => i.card);
      } else {
        travelToNode(node.id);
        const hp0 = player.hp,
          g0 = player.gold;
        let a = 0;
        freshNotes();
        const ehp = enemy.maxHp;
        while (!transitioning && enemy.hp > 0 && player.hp > 0 && a < 400) {
          // Frenzies that wait are not lost, so there is no reason to hold Bloodrage back.
          while (bpUnlocked.has('rage') && bpCharges.rage >= BP_DATA.rage.threshold)
            activateBP('rage');
          const heroGem = HERO_GEMS[cls].power;
          if (bpUnlocked.has(heroGem) && bpCharges[heroGem] >= BP_DATA[heroGem].threshold && player.hp > player.maxHp * 0.3)
            activateBP(heroGem);
          if (bpUnlocked.has('delete') && deletePurgeAvail > 0 && (!planner || combo >= 2 || a >= 5)) {
            deletePurgeAvail--;
            const n = {};
            for (const g of board.flat()) if (isPlain(g)) n[baseGem(g)] = (n[baseGem(g)] || 0) + 1;
            const cs = Object.keys(n)
              .sort((x, y) => n[y] - n[x])
              .slice(0, skillsTaken.has('m_purge2') ? 2 : 1);
            for (const row of board)
              row.forEach((g, i) => {
                if (isPlain(g) && cs.includes(baseGem(g))) row[i] = null;
              });
            if (skillsTaken.has('m_purge2')) dealEnemyDmg(cs.reduce((sum, c) => sum + n[c], 0) * TALENT.purge);
            await settleAfterPower();
            if (transitioning) break;
          }
          if (bpUnlocked.has('detonate') && bpCharges.detonate >= BP_DATA.detonate.threshold && bombsOnBoard().length) {
            await activateBP('detonate');
            if (transitioning) break;
          }
          if (bpUnlocked.has('smash') && bpCharges.smash >= 4) {
            const s = [];
            board.forEach((row, r) =>
              row.forEach((g, c) => {
                if (g === 'S') s.push([r, c]);
              }),
            );
            if (s.length) {
              const [r, c] = planner ? s.map((cell) => [worth(null, [cell]) + (cell[0] + 1) * (cls === 'sentinel' ? 3 : 0.1), cell]).sort((x, y) => y[0] - x[0])[0][1] : pickOne(s);
              board[r][c] = stoneLeaves();
              bpCharges.smash -= BP_DATA.smash.threshold;
              stonesBroken([[r, c]]);
              checkEnemyDead();
              if (transitioning) break;
              await settleAfterPower();
              if (transitioning) break;
            }
          }
          for (const id of bag.slice()) {
            const it = ITEMS[id];
            if (!it.use || it.color || (it.can && !it.can())) continue;
            if (it.where === 'any' && player.hp > player.maxHp * 0.65) continue;
            if (it.where === 'fight' && (id === 'smoke' ? turnsToAttack() > 1 : combo < 2)) continue;
            dropItem(id);
            it.use();
          }
          if (cls === 'merchant') {
            const spare = enemy.isBoss ? 0 : 150;
            if (!growBlocked() && player.gold >= growPrice(openMarket()) + spare / 2) growMarket();
            // Combo is worth buying right before it is spent.
            while (o.buyCombo !== false && hand.some((c) => c.id === 'buyout') && combo >= 4 && !comboBlocked() && player.gold >= comboFee() + spare + BUYOUT_GOLD * (combo + 1)) {
              const had = comboBought;
              buyCombo();
              if (had === comboBought) break;   // not this moment
              notes.bought = (notes.bought || 0) + 1;
            }
            if (transitioning || enemy.hp <= 0) break;
          }
          await useCards();
          if (transitioning || enemy.hp <= 0) break;
          if (o.tricks)
            for (const power of ['recolor', 'inject'])
              if (!transitioning && bpUnlocked.has(power) && bpCharges[power] >= BP_DATA[power].threshold) await paintBest(power);
          if (transitioning || enemy.hp <= 0) break;
          notes.redOnBoard += board.flat().filter((g) => baseGem(g) === 'R').length;
          const reach = o.tricks && bpUnlocked.has('extend') && bpCharges.extend >= BP_DATA.extend.threshold;
          const mv = choose(reach ? 3 : undefined);
          if (reach) bpCharges.extend -= BP_DATA.extend.threshold;
          if (!mv) break;
          if (combo >= 2) useElixirs(mv);
          await doSwap(...mv);
          maxCombo = Math.max(maxCombo, combo);
          a++;
        }
        acts += a;
        const ok = enemy.hp <= 0 && player.hp > 0;
        fights.push([
          node.layer,
          node.type,
          enemy.id,
          ok ? 1 : 0,
          a,
          Math.round(hp0 - player.hp),
          ehp,
          enemy.turnsAlive,
          ...(o.audit ? [notes] : []),
        ]);
        if (!ok) break;
        enemyDefeated();
        goldIn += player.gold - g0;
        if (node.type === 'boss') {
          win = true;
          boss[world] ??= run;
          break;
        }
        talents();
        if (node.loot?.card) deck.push(newCard(node.loot.card));
        const sp = spoils(node.type === 'elite');
        const cardIt = sp.find((i) => i.card);
        const it =
          node.type === 'elite'
            ? pickOne(sp)
            : (player.hp < player.maxHp * 0.7 && sp.find((i) => i.tone === 'health')) ||
              cardIt ||
              sp.find((i) => i.tone === 'xp') ||
              sp[0];
        it.grant();
        talents();
      }
      runCamp();
      const ed = node.edges.map((i) => mapData.nodes[i]);
      const hp = player.hp / player.maxHp;
      const pref = (n) =>
        (n.type === 'rest'
          ? hp < 0.6
            ? 5
            : 1
          : n.type === 'elite'
            ? hp > 0.8
              ? 1.6
              : 0.2
            : n.type === 'shop'
              ? player.gold > 30
                ? 2
                : 0.8
              : 1.2) +
        Math.random() * 0.1;
      node = ed.sort((x, y) => pref(y) - pref(x))[0];
    }
    if (!win) forgetRun();
    if (o.camp !== false) bringHome(bag, player.gold);
    profile.run = null;
    mapData = null;
    runs.push({
      world,
      layer: last.layer,
      win,
      earned: hero.shards - sh0,
      campGems: campGems() - gems0,
      hall: buildingLevel('hall'),
      stored: Math.floor(store().shards),
      lvl: player.level,
      gold: goldIn,
      acts,
      sec: Math.round((clock - c0) / 1000),
      maxCombo,
      tal: [...skillsTaken],
      cards: deck.length,
      made: { ...villageBot.made, kinds: Object.keys(madeCards().cards).length, slots: cardSlots(), shop: buildingLevel('workshop'), known: makeable().filter((card) => hasPlan(card.id)).length },
      ranks: classCards.map((card) => card.rank).join(''),
      relics: relics.length,
      hp: Math.round((player.hp / player.maxHp) * 100),
      fights: o.fights ? fights : undefined,
      left: win ? 0 : enemy.hp / enemy.maxHp,
    });
    if (o.mode === 'campaign')
      for (;;) {
        const u = upgradesFor(cls).map((u) => [
          upgradeCost(u, hero.upg[u.id] || 0) /
            ({ atk: 1.6, mana: 0.9, xp: 0.8, gold: 0.5 }[u.id] || 5),
          u,
        ]).sort((x, y) => x[0] - y[0])[0][1];
        const c = upgradeCost(u, hero.upg[u.id] || 0);
        if (hero.shards < c) break;
        hero.shards -= c;
        hero.upg[u.id] = (hero.upg[u.id] || 0) + 1;
      }
    if (o.stop && boss[o.stop]) break;
  }
  return { seed, cls, policy: o.policy, boss, runs, casts, shuf, elixirs: elixirsUsed };
}
const ctxOf = () => ({
  document: { getElementById: () => ({ addEventListener() {} }) },
  localStorage: { getItem: () => null, setItem() {} },
  clearTimeout() {},
  setTimeout() {},
  structuredClone,
  console: {
    error(...a) {
      throw a.at(-1);
    },
    log: console.log,
  },
});
module.exports = async (seed, cls, o) => {
  let s = src;
  for (const [a, b] of o.patch || []) {
    if (!s.includes(a)) throw Error('patch ' + a);
    s = s.replace(a, b);
  }
  return vm.runInNewContext(`(async(seed,cls,o)=>{${s}\n${villageBot}\nconst want=${JSON.stringify(wantWithHome(cls))};\nreturn (${play})(seed,cls,o);})`, ctxOf())(
    seed,
    cls,
    o,
  );
};
if (require.main === module)
  (async () => {
    const a = JSON.parse(process.argv[2] || '{"mode":"campaign","seeds":[1],"max":25,"stop":2}');
    for (const seed of a.seeds)
      for (const policy of a.policies || ['largest', 'smart'])
        for (const cls of a.classes || ['warlord', 'sentinel', 'arcanist', 'merchant', 'wildcard', 'templar'])
          console.log(JSON.stringify(await module.exports(seed, cls, { ...a, policy })));
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
