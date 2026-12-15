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

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Browser smoke tests and complete runs still required before release.

With the server running on port 8765, run `python tests/browser_smoke.py` using Python Playwright and Chromium. This compares seeded opening states against the archive for all six classes and checks desktop and mobile input. The test controls randomness and animation waits in isolated browser contexts. It never uses an existing browser profile.
