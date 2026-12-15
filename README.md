# Gem Crawler

Browser-based match-3 roguelike RPG. The original `gem-crawler-v16.html` is an immutable reference; use `index.html` for active development.

## Run locally

From the repository root, run `python -m http.server 8000` and open http://localhost:8000. No build step required. Google Fonts are optional external styling.

## Development

- `src/`: 20 focused classic JavaScript scripts, loaded in order by index.html. Shared globals remain intentionally during extraction; later PRs isolate state and pure rules.
- `styles/game.css`: existing presentation.
- `docs/ROADMAP.md`: agreed goals and dependency order.
- Keep the archived original unchanged. Keep refactoring, bug fixes, visual changes and tuning separate. Test before merging.

## Checks

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Browser smoke tests and complete runs still required before release.
