// Test bots that play the real game scripts: cards, powers, stops, talents and shard upgrades.
// Usage: node tools/simulate.cjs '{"mode":"campaign","seeds":[1,2],"max":30,"stop":2}'
//   mode "campaign" buys upgrades between runs and stops after beating world `stop`.
//   policy "planner" plays each likely move out on a copy of the board, with the real damage, healing and
//   combo rules of the hero, and also uses "tricks". It is slower, and closest to a person who knows the hero.
//   "tricks":true lets the bot use Recolor, Inject and Extended Swap, and value each hero's own color. Older tables in docs/simulation.md did not.
//   "audit":true adds where damage, health and shield came from in every fight.
//   "ranks":3 starts the hero's own four cards at that rank. "byCard":true splits the audit by card.
//   "heroInk":true spends Arcane Ink on the hero's own cards first.
//   "bring":[["fireball",3]] brings these cards every run, "craft":false leaves the Card Workshop unbuilt.
//   "earned":true opens every achievement card. Other options: classes, policies, world, level, upg, fights, patch (text swaps to try a number).
// Prints one JSON line per hero. `boss` holds the run that first beat each world.
const fs = require('fs'),
  vm = require('vm');
const G = (process.env.GAME || require('path').join(__dirname, '..')) + '/';
const src = [...fs.readFileSync(G + 'index.html', 'utf8').matchAll(/<script src="(src\/[^"]+)"/g)]
  .map((m) => m[1])
  .filter((f) => !/bootstrap|hud|menu|controller|dev|effects\.js$|audio|music|tips|hints|village-|storage-screen|workshop-screen/.test(f) || /gem-effects/.test(f))
  .map((f) => fs.readFileSync(G + f, 'utf8'))
  .join('\n');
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
  if (o.ranks) hero.ranks = Object.fromEntries(Object.keys(CARDS).filter((id) => CARDS[id].hero === cls).map((id) => [id, o.ranks]));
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
    dealEnemyDmg = (amount) => {
      const before = enemy.hp + enemy.eShield;
      hit(amount);
      note('damage', before - enemy.hp - enemy.eShield);
    };
    const healed = countHeal;
    countHeal = (before) => {
      healed(before);
      note('heal', player.hp - before);
    };
    const shielded = talentShield;
    talentShield = (amount) => {
      const before = pShield;
      shielded(amount);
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
            hit = n * (6 + metaAtk + (pow('w_dmg1') ? 2 : 0)) * grow;
            if (cls === 'warlord') {
              if (++reds % (pow('w_frenzy2') ? 3 : 4) === 0) ready = true;
              if (ready) hit *= 3;
              ready = false;
            }
            const back = lasting.blood_price;
            if (back && !depth) total += Math.min(player.maxHp - hp, bloodReturn(back.value), hit / 2) * care;
          } else if (color === 'B') {
            const got = Math.min(player.maxMp - mana, n * (3 * classData.manaRate + metaMana));
            mana += got;
            total += got * 0.9;
            if (cls === 'templar') hit = n * (pow('t_blueatkbonus') ? 8 : 5.5) * grow;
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
              hit = n * MERCHANT_HIT * grow;
              total += n;
              if (line.length >= 4 && !enemy.delayed) total += enemy.atk * 0.4;
            }
          } else if (color === 'P') {
            total += n * 1.5;
            if (cls === 'arcanist') hit = n * (pow('a_manaburn') ? 8 : 5.5) * grow;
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
    if (card.id === 'dust_devil' || card.id === 'stir') return { r: 6, c: 6, choice: 'row' };
    const colored = places.filter(([, , g]) => isColored(g));
    if (card.id === 'lodestone') {
      const [r, c] = colored.sort((x, y) => w(baseGem(y[2])) - w(baseGem(x[2])))[0];
      return { r, c };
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
  function cardScore(card) {
    const i = CARDS[card.id],
      v = cardValue(card),
      cost = cardCost(card),
      miss = player.maxHp - player.hp,
      low = player.hp < player.maxHp * 0.55;
    const closed = enemy.mageShield && !enemy.mageShieldOpen,
      due = enemy.timer <= 1;
    let x = 0;
    if (i.kind === 'attack') {
      if (closed) return 0;
      const d =
        {
          daggers: 2 * v,
          lucky_shot: (v + luckyLow(v)) / 2,
          smite: v + byRank(card, SMITE_HEAL),
        }[card.id] ?? v;
      if (CARDS[card.id].earn || CARDS[card.id].craft) {
        // The text always shows what an attack would deal right now.
        const all = [...cardText(card).matchAll(/Now: (\d+)|(\d+) damage/g)].map((m) => +(m[1] || m[2]));
        x = card.id === 'follow_up' && justCleared('R') ? cardDamage(2 * v) : (cardText(card).match(/Now: (\d+)/) ? +cardText(card).match(/Now: (\d+)/)[1] : all[0]);
      } else x =
        card.id === 'finisher'
          ? finisherDamage(v)
          : cardDamage(d + (/fireball|arcane_bolt/.test(card.id) ? boltBonus() : 0), card) + (card.id === 'shield_bash' ? pShield : 0);
      if (x >= enemy.hp + enemy.eShield) return 99;
      if (card.id === 'finisher' && x < 40) return 0;
    } else if (i.kind === 'heal')
      x = card.id === 'purify' ? 5 : card.id === 'soul_bread' ? (low ? Math.min(miss, player.mp * v) : 0) : card.id === 'deep_breath' ? Math.min(miss, boosted(heldPower(v, card))) * (low ? 1.5 : 0.7) : card.id === 'young_oak' ? Math.min(miss, boosted(grownPower(card.id, v))) * (low ? 1.5 : 0.7) : Math.min(miss, boosted(v, card)) * (low ? 1.5 : 0.7);
    else if (i.kind === 'guard') x = due && pShield < enemy.atk ? Math.min(maxShield - pShield, boosted(v, card)) * 1.15 : 0;
    else if (i.kind === 'lasting')
      x =
        {
          regrowth: Math.min(miss, v * 4),
          battle_trance: v * 0.8,
          // Worth most right before a big red match.
          blood_price: closed || player.hp < 30 ? 0 : (cardDamage(v, card) + Math.min(miss, bloodReturn(v)) * 0.7) * (frenzyCount % 4 === 3 || frenzyReady || combo >= 2 ? 1 : 0.5) - BLOOD_COST,
          mana_spring: v * 3, gem_heart: v * 6, warm_hearth: 9 * v, hide_drum: v * 3,
          stone_skin: v,
          hex: due ? enemy.atk * 0.4 * v : 0,
          radiance: due ? enemy.atk * 0.4 * v : 0,
          thorn_coat: v * 2,
          anchor: combo >= 2 ? 15 : 0,
          domino: 25,
          last_stand: player.hp < enemy.atk * 1.2 ? 90 : 0,
          golden_hour: 10,
          candle: 10,
          encore: 15, puppet_strings: due ? enemy.atk * v / 60 : 0, marked: v, brittle: v * 3,
          red_moon: v * 1.5, green_season: v * 0.7, high_tide: v * 0.7, gold_rush: v * 0.6, violet_dusk: v * 0.6, wild_wind: v * 3, powder_rain: 8,
        }[card.id] ??
        (enemy.hp > enemy.maxHp * 0.3
          ? { venom: v * 12, ember_aura: v * 5, rain_dance: v * 4, war_banner: v * 15 }[card.id] || 0
          : 0);
    else if (i.kind === 'board')
      x = CARDS[card.id].aim
        ? { lodestone: 9 * (v + 1), magnet_pull: 18, turntable: 24, stir: 12, dust_devil: 12, light_fuse: 12 + v }[card.id]
        : /shuffle/.test(card.id)
        ? 7 * v
        : /pickaxe|living_stone/.test(card.id)
          ? 8
          : v * (/^wild/.test(card.id) ? 7 : 4);
    else
      x =
        {
          time_slip: due ? enemy.atk * 0.5 * v : 0,
          bribe: due ? enemy.atk * 0.5 * v - 6 : 0,
          double_down: combo >= 2 ? 14 * v : 0,
          focus: 9, war_council: 18, second_draft: 10, trade_route: hand.length > 2 ? 0 : 8,
          quick_draw: 14,
          haste: 20 * v,
          undertow: justCleared('B') ? 7 * v : 7, golden_touch: 8, blood_ink: player.hp > 60 && player.mp < 8 ? 9 : 0, sleepless: player.hp > 70 ? 10 : 0,
          tide_pearl: 9, sleeping_book: 14 * v, fester: poisonStacks ? 25 : 14, old_tricks: discardPile.length > 3 ? 9 : 0, care_package: 10,
        }[card.id] || 0;
    if (card.id === 'golden_streak') {
      const before = comboBonus();
      combo += streak(v, card);
      x = (comboBonus() - before) * (30 + 4 * metaAtk);
      combo -= streak(v, card);
    }
    return x / (cost + 2) - ((i.gold || 0) + goldForMana(card)) * (enemy.isBoss ? 0.01 : 0.05);
  }
  async function useCards() {
    for (let n = 0; n < 14 && !transitioning; n++) {
      let top = smart ? 1.1 : 0.9,
        pick;
      for (const card of hand) {
        if (cardBlocked(card)) continue;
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
      await playCard(pick, CARDS[pick.id].aim && aimFor(pick));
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
  const madeCount = {};
  const runs = [],
    boss = {};
  for (let run = 1; run <= (o.max || 1); run++) {
    const sh0 = hero.shards,
      gems0 = campGems();
    // The bot takes everything from the storage that fits.
    if (o.bring) {
      // Try fixed cards from the collection, without the village work for them.
      madeCards().slots = o.bring.length;
      madeCards().cards = Object.fromEntries(o.bring);
      madeCards().last = o.bring.map(([id]) => id);
    }
    const pack = freshStore();
    const things = packable(cls);
    const worth = ({ id, rank }) => ({ attack: 3, trick: 1, lasting: 1 }[CARDS[id].kind] || 0) * 10 + CARDS[id].rarity * 4 + rank * 5;
    if (!o.bring) things.cards.sort((x, y) => worth(y) - worth(x));
    packAll(things, pack);
    startGame(cls, o.world, undefined, '', pack);
    profile.run = { shardsSince: 0 };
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
      const place = camp();
      const free = () => place.workers.filter((w) => !w.hurt && !postOf(w.id));
      const used = (skill) => (w) => w.skills[skill] || 0;
      const bySkill = (skill) => free().sort((x, y) => used(skill)(y) - used(skill)(x));
      // Tired workers rest. Everyone else gets the best thing that is open to them.
      const order = (id) => bySkill(ORDERS[id].skill).some((w) => startWork(ORDERS[id].at, id, w.id));
      const want = ['farm', 'prospector', 'hall', 'lodge', 'scriptorium', 'smithy', 'tannery', 'hall', 'infirmary', 'prospector', 'scriptorium', 'market', 'farm', 'smithy', 'lodge', 'prospector'];
      if (o.craft !== false) want.splice(6, 0, 'workshop', 'workshop'), want.splice(12, 0, 'workshop');
      const seen = {};
      for (const id of want) {
        seen[id] = (seen[id] ?? (id === 'hall' ? 1 : 0)) + 1;
        if (buildingLevel(id) >= seen[id]) continue;
        if (!place.sites[id]) bySkill('building').some((w) => startBuilding(id, w.id));
        break;
      }
      const color = classData.color === 'W' ? 'R' : classData.color;
      // The Card Workshop works on the best card it has a blueprint for, or on the next
      // Card Case. The Scriptorium makes whatever is missing for it.
      if (o.craft !== false && buildingLevel('workshop') && !place.sites.workshop) {
        const works = makeable().filter((card) => hasPlan(card.id) && madeRank(card.id) < VILLAGE_RANK && !(card.only && card.only !== cls)).map((card) => cardWork(card.id))
          .filter((work) => recipeLevel(work.card, work.rank) <= buildingLevel('workshop'));
        const owned = Object.keys(madeCards().cards).length;
        if (cardSlots() < MOST_SLOTS && owned >= cardSlots() + 1 && CASES[cardSlots() + 1].level <= buildingLevel('workshop')) works.push(caseWork());
        const value = (work) => (work.order === 'cardcase' ? 60 : { attack: 30, lasting: 12, trick: 12 }[CARDS[work.card].kind] || 5) + (work.card ? (owned < 4 ? -8 : 4) * CARDS[work.card].rarity - (work.rank > 1 && owned < 4 ? 20 : 0) : 0);
        // Gems come in one color at a time, so a card whose gems are there goes first.
        const hasGems = (work) => Object.entries(ORDERS[work.order].cost(work)).every(([key, amount]) => !(key in GEMS) || GEM_SIZES.reduce((sum, size) => sum + (GEMS[key].size >= size && GEMS[key].color ? inStock(gemKey(GEMS[key].color, size)) * GEM_WORTH[size - 1] : 0), 0) >= amount * GEM_WORTH[GEMS[key].size - 1]);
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
      order('boost' + color);
      order('boostR');
      order('plate');
      order('coat');
      const saving = place.sites.scriptorium || (o.craft !== false && buildingLevel('workshop') && Object.keys(madeCards().cards).length < 12);
      if (!saving && holding('ink') + store().items.filter((id) => id === 'ink').length < 6) order('ink');
      for (const c of 'RGBYP') {
        while (place.gems[c] > 21 && combineGems(c + 2));
        while (place.gems[c + 2] > 6 && combineGems(c + 3));
        if (!order('grand' + c) && place.gems[c + 2] > 3) order(buildingLevel('prospector') > 1 && Math.random() < 0.3 ? 'elixir' + c : 'cut' + c);
      }
      if (place.food < 6) order('farm');
      const value = ({ kind, amount, size = 1, chance = 1 }) =>
        chance *
        (kind === 'gems' ? amount * GEM_WORTH[size - 1] * 1.6 : { worker: 24, card: 14, ink: 12, loot: 14, shards: amount * 1.6, rainbow: 90, gold: amount * 0.35 }[kind] ??
          amount * (kind === 'food' ? (place.food < 8 ? 2 : 0.4) : place[kind] < 20 ? 1.5 : 0.4));
      for (const w of free()) {
        const spots = place.spots
          .filter((p) => !p.left && !placeProblem(w, p))
          .map((p) => {
            const plan = postPlan(p, [...p.crew.map(workerById), w]);
            const rules = postRules(p);
            if (rules.need > p.crew.length + 1 && free().length < rules.need - p.crew.length) return [0, p];
            return [(plan.gains.reduce((sum, g) => sum + value(g), 0) * (1 - plan.risk)) / (plan.rows + rules.energy), p];
          })
          .sort((x, y) => y[0] - x[0]);
        if (spots.length && spots[0][0] > 0) placeWorker(w.id, spots[0][1].key);
        else if (w.energy < 3) startWork('lodge', 'rest', w.id);
      }
    };
    runCamp();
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
        while (!transitioning && enemy.hp > 0 && player.hp > 0 && a < 150) {
          if (bpUnlocked.has('rage') && bpCharges.rage >= BP_DATA.rage.threshold && !frenzyReady)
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
            await settleAfterPower();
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
              board[r][c] = null;
              bpCharges.smash = 0;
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
            if (it.where === 'fight' && (id === 'smoke' ? enemy.timer > 1 : combo < 2)) continue;
            dropItem(id);
            it.use();
          }
          if (cls === 'merchant' && !buyBlocked() && hand.length < 3 && player.gold >= cardFee() + (enemy.isBoss ? 0 : 60)) buyCard();
          await useCards();
          if (transitioning || enemy.hp <= 0) break;
          if (o.tricks)
            for (const power of ['recolor', 'inject'])
              if (!transitioning && bpUnlocked.has(power) && bpCharges[power] >= BP_DATA[power].threshold) await paintBest(power);
          if (transitioning || enemy.hp <= 0) break;
          notes.redOnBoard += board.flat().filter((g) => baseGem(g) === 'R').length;
          const reach = o.tricks && bpUnlocked.has('extend') && bpCharges.extend >= BP_DATA.extend.threshold;
          const mv = choose(reach ? 3 : undefined);
          if (reach) bpCharges.extend = 0;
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
    mapData = null;
    runs.push({
      world,
      layer: last.layer,
      win,
      earned: hero.shards - sh0,
      campGems: campGems() - gems0,
      lvl: player.level,
      gold: goldIn,
      acts,
      sec: Math.round((clock - c0) / 1000),
      maxCombo,
      tal: [...skillsTaken],
      cards: deck.length,
      made: { ...madeCount, kinds: Object.keys(madeCards().cards).length, slots: cardSlots(), shop: buildingLevel('workshop'), known: makeable().filter((card) => hasPlan(card.id)).length },
      ranks: classCards.map((card) => card.rank).join(''),
      relics: relics.length,
      hp: Math.round((player.hp / player.maxHp) * 100),
      fights: o.fights ? fights : undefined,
      left: win ? 0 : enemy.hp / enemy.maxHp,
    });
    if (o.mode === 'campaign')
      for (;;) {
        const u = META_UPGRADES.map((u) => [
          upgradeCost(u, hero.upg[u.id] || 0) /
            { atk: 1.6, hp: 1.5, lvlhp: 1.1, mana: 0.9, xp: 0.8, gold: 0.5 }[u.id],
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
  return vm.runInNewContext(`(async(seed,cls,o)=>{${s}\nreturn (${play})(seed,cls,o);})`, ctxOf())(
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
