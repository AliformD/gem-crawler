# Gem Crawler

Browser-based match-3 roguelike RPG. The original `gem-crawler-v16.html` is an immutable reference; use `index.html` for active development.

## Play offline

Open the standalone **Gem-Crawler.html** in a desktop browser. It contains all game logic, cave artwork, portraits and sound synthesis. To create your own copy, run `node tools/pack.cjs ../Gem-Crawler.html` from this directory with Node installed. Choose a fresh output filename. The packer skips the optional web fonts.

Keep the file in one location and use the same browser profile for repeat sessions. Shard storage for local files depends on the browser and is separate from play on a website. Runs are not saved midway through combat.

## Run locally

From the repository root, run `python -m http.server 8765` and open http://localhost:8765. No build step required. Google Fonts are optional external styling.

## Development

- `src/`: 22 focused classic JavaScript scripts, loaded in order by index.html. Shared globals remain intentionally during extraction; later PRs isolate state and pure rules.
- `styles/game.css`: base presentation. The other stylesheets cover the HUD, scenery and effects.
- `docs/ROADMAP.md`: agreed goals and dependency order.
- Keep the archived original unchanged. Keep refactoring, bug fixes, visual changes and tuning separate. Test before merging.

## Checks

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Use the browser checks below for release validation.

With the server running on port 8765, run `python tests/browser_smoke.py` using Python Playwright and Chromium. This compares seeded opening states against the archive for all six classes and checks desktop and mobile input. The test controls randomness and animation waits in isolated browser contexts. It never uses an existing browser profile.

## Playing the revival

Choose a board size and class, then follow the glowing map nodes. Click or tap two neighboring tiles, including diagonals, to swap. On a keyboard, Tab to the board, navigate with arrows and select with Enter or Space. Plan ahead. A board with no legal swap ends the run. Defeat the dragon to win. Shards carry over in this browser.

### Combat feedback

- A swap that immediately clears four or more gems starts or extends the combo. Each connected color group contributes one, including later triples in the same cascade. Four reds followed by three greens show ×1 then ×2. A lone opening triple or paid spell resets the streak. An undone swap preserves it. Take as long as you like between moves.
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
