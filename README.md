# Gem Crawler

Browser-based match-3 roguelike RPG. The original `gem-crawler-v16.html` is an immutable reference; use `index.html` for active development.

## Run locally

From the repository root, run `python -m http.server 8765` and open http://localhost:8765. No build step required. Google Fonts are optional external styling.

## Development

- `src/`: 20 focused classic JavaScript scripts, loaded in order by index.html. Shared globals remain intentionally during extraction; later PRs isolate state and pure rules.
- `styles/game.css`: existing presentation.
- `docs/ROADMAP.md`: agreed goals and dependency order.
- Keep the archived original unchanged. Keep refactoring, bug fixes, visual changes and tuning separate. Test before merging.

## Checks

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Use the browser checks below for release validation.

With the server running on port 8765, run `python tests/browser_smoke.py` using Python Playwright and Chromium. This compares seeded opening states against the archive for all six classes and checks desktop and mobile input. The test controls randomness and animation waits in isolated browser contexts. It never uses an existing browser profile.

## Playing the revival

Choose a board size and class, then follow the glowing map nodes. Click or tap two neighboring tiles, including diagonals, to swap. On a keyboard, Tab to the board, navigate with arrows and select with Enter or Space. Plan ahead. A board with no legal swap ends the run. Defeat the dragon to win. Shards carry over in this browser.

## Release checks

With the server running, run these commands from the repository root.

```sh
for f in src/*.js tools/*.cjs; do node --check "$f" || exit 1; done
node --test tests/*.test.cjs
python tests/browser_smoke.py
python tests/browser_caves.py
python tests/browser_deadboard.py
python tests/browser_run.py
node tools/simulate.cjs
```

The complete browser run uses seeded choices and accelerated animation waits. The separate death test injects a lethal enemy attack. See the [release notes](docs/CHANGELOG.md), [balance study](docs/simulation.md) and [cave gallery](docs/screenshots/caves.jpg).
