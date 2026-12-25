# Gem Crawler

Browser-based match-3 roguelike RPG. The original `gem-crawler-v16.html` is an immutable reference; use `index.html` for active development.

## Play offline

Open **index.html** directly in a browser. Keep the src and styles folders alongside it. To make a single offline file, run `node tools/pack.cjs ../Gem-Crawler.html` from this directory with Node installed. Choose a fresh output filename. The packer skips the optional web fonts.

Keep the file in one location and use the same browser profile for repeat sessions. Shard storage for local files depends on the browser and is separate from play on a website. Runs are not saved midway through combat.

## Run locally

From the repository root, run `python -m http.server 8765` and open http://localhost:8765. No build step required. Google Fonts are optional external styling.

## Development

- `src/` contains classic JavaScript scripts loaded in order by index.html.
- `styles/game.css`: base presentation. The other stylesheets cover the HUD, scenery and effects.
- `docs/ROADMAP.md`: agreed goals and dependency order.
- Keep the archived original unchanged. Keep refactoring, bug fixes, visual changes and tuning separate. Test before merging.

## Checks

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Use the browser checks below for release validation.

With the server running on port 8765, run `python tests/browser_smoke.py` using Python Playwright and Chromium. This compares seeded opening states against the archive for all six classes and checks desktop and mobile input. The test controls randomness and animation waits in isolated browser contexts. It never uses an existing browser profile.

## Playing the revival

Choose a class and follow the glowing map nodes. Click or tap two neighboring tiles, including diagonals, to swap. On a keyboard, Tab to the board, navigate with arrows and select with Enter or Space. A board with no legal swap is reshuffled for free. Each run covers one world: 15 rows, with the boss at the top. Beating a boss opens the next world.

- Press Escape or Pause to inspect your build, change settings or end the run. Board size is in the title screen settings.
- Practice starts any class in any world without upgrades and discards the results. A regular run banks shards, career XP and boss records for that hero. Career ranks track milestones. Run levels and talents restart on defeat.
- Under Upgrades, select a hero to buy or refund its bonuses. An existing shared save becomes a one-time claim for one unlocked hero, including the original cost of purchased upgrades. The previous save stays in browser storage.
- Defeat the dragon as Warlord, Arcanist or Sentinel to unlock Merchant, Wildcard or Templar respectively.
- Pick any open world before a run. Each world back from the newest halves the shards you earn. The first win over a boss pays a large prize.
- Campsites let you rest or train. Mystery squares offer a small choice with some risk, but can never end a run.
- Mana carries across encounters. Choose one free reward after a fight or take a rare paid offer. Shops stock extra powers, relics and supplies. Talents arrive every two levels from 3 through 19.

### Combat feedback

- Lines of three or more that touch and share a color clear together as one shape. A gem that joins two lines clears both. T, L, plus, H and E shapes pay a bonus at any size. After gems fall, every finished line clears.
- A swap that immediately clears four or more gems starts or extends the combo. Each connected color group contributes one, including later triples in the same cascade. Four reds followed by three greens show Combo 1 then Combo 2. The first group pays normally and each later one adds half again, so Combo 3 multiplies gem effects by 2. A lone opening triple resets the streak. Casting a spell costs mana and a move while preserving your current combo. An undone swap preserves it. Take as long as you like between moves.
- Press Smash Stone to outline valid targets. Press it again to cancel for free. Only a valid stone spends the charge.
- Select the speaker to mute or restore sound. The slider changes volume during playback. Reduce motion disables particles and animations.
- Hover over a class or focus it with the keyboard to preview its cavern. The map and battle share a quieter backdrop.

## Release checks

With the server running, run these commands from the repository root.

```sh
for f in src/*.js tools/*.cjs; do node --check "$f" || exit 1; done
node --test tests/*.test.cjs
python tests/browser_smoke.py
python tests/browser_caves.py
python tests/browser_deadboard.py
python tests/browser_hud.py
python tests/browser_run.py
node tools/simulate.cjs
```

Pass the path to a packed HTML file as the first argument to `browser_hud.py` or `browser_run.py` to test it with networking disabled. The tests serve the bytes from an isolated test origin and do not require a local server in that mode.

The full browser checks use two seeds and accelerated animation waits to exercise both victory and defeat. The separate death test injects a lethal enemy attack. See the [release notes](docs/CHANGELOG.md), [balance study](docs/simulation.md) and [cave gallery](docs/screenshots/caves.jpg).
