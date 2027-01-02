# AGENTS.md — Gem Crawler Revival

## Mission
Revive the existing browser-based match-3 roguelike RPG, preserving its identity while improving maintainability, reliability, visuals, tactical depth, balance and replayability. Owner Daniel is the game director. Use GitHub as source of truth.

## Starting point
- Repository: AliformD/gem-crawler (private).
- Original: gem-crawler-v16.html (in-game label v15), baseline commit 4cce7e93616e3971e45c215b65b9f2029caa310c.
- Previous session reported draft PR #1, refactor/foundation, head 7528fa6ff832a5d6e02ab9b268162d9d7b538d35, with 20 ordered classic scripts, CSS, README, roadmap and four matching tests. A subsequent connector check returned no open user PRs and could not resolve that branch. Verify actual remote refs and PR state before relying on it; recover/recreate extraction if missing. Do not duplicate existing work.
- Browser smoke testing remains unverified. No confirmed consumable-fix commit or merged refactor.
- Six classes: Warlord, Sentinel, Arcanist, Merchant, Wildcard, Templar. Existing 13x13 board, branching dungeon map, spells, board powers, relics, shops, skill trees, shards and dragon boss. Preserve original file unchanged.

## Owner-approved direction
1. Split code into small, direct, cohesive groups; reduce shared state coupling incrementally. Keep browser-based architecture unless a migration is justified and discussed.
2. Fix matching interactions and other bugs, including subtle ones not yet reproduced.
3. Refresh menus, game UI, gem artwork, matching/cascade effects and feedback. Improve mobile usability and readability. Preserve distinguishable color-independent gem symbols; use original or appropriately licensed assets.
4. Rebalance weaker classes, enemy and boss damage/rewards, runaway player power, economy and run pacing. Keep classes meaningfully different and avoid a dominant strategy.
5. Explore a slightly smaller grid: 12x12 first, then compare 11x11 and legacy 13x13. Final size is not decided. Adjust spawn rates and encounter tuning only with evidence.
6. Ask the owner when consequential design rules are unclear; proceed independently on reversible engineering work.

## Player text
What the owner explains about how the game works is for the builder. Never turn it into on-screen text, such as "Everything here stays when a run ends" or "Free, never uses a move". Show only what a player needs to act.

## Patch notes
`CHANGELOG.md` in the top folder is what players and game launchers read. Every pull request that changes something a player can see or feel adds to it, in the same pull request.
- One section per day, newest first: `## [2026.12.27] - 2026-12-27`. If today already has a section, add to it. The heading is the date twice, so keep that shape: tools look for `## [version] - date`.
- Under it only these headings, in this order, and only the ones needed: `### Added` (new things), `### Changed`, `### Removed`, `### Fixed` (bugs).
- One line per change, starting with `- `. Say what the player gets, in plain words and under 120 characters. No file names, test results or long lists of numbers.
- Only what the player notices. Work on code, tests or tools gets no line. Details go in the pull request or the file in `docs/` for that subject.
- Never change a day that is over, except to correct a mistake.
- When joining branches, keep the lines of both and merge the sections of the same day.
- Write commit titles in the same plain words, because some launchers show those instead.
- `node --test tests/changelog.test.cjs` checks the shape. `docs/older-changes.md` is finished, don't add to it.

## Luck
Anything random that affects a run uses `chance()` (or `gemChance()` for new gems) from `src/seed.js`, never `Math.random()`. Otherwise the same run code stops giving the same run. Looks and the village may use `Math.random()`.

## Gems that change
A card, power or talent that puts new gems on the board never picks a gem that already is that kind. After writing `board`, it awaits `showChange(cells)` from `src/matching.js`, so the player sees the spots before the swap. `node tests/browser_gem_change.cjs` checks it.

## Board powers
A power pays with `spendPower(id)`, never by setting its charge to 0, because what is left over counts for the next use. `powerUses(id)` says how often it can be used now. Every power has its own picture in `src/effects/power-effects.js`: a new one needs an entry in `POWER_LOOKS`. `node tests/browser_powers.cjs` checks all of them.

## Screen size
The whole page is enlarged on big screens (`src/screen-size.js`).
- In styles write a part of the window as `calc(50vw/var(--ui))`, never plain `vw`, `vh` or `dvh`, except inside `@media`. A test checks it.
- In scripts, a place from `getBoundingClientRect`, `clientX`, `innerWidth` or `innerHeight` goes through `boxOnPage()`, `pointOnPage()`, `viewWidth()` or `viewHeight()` before it is used in `style.left`, `style.top` or `translate()`.
- Panels of a fight can stand anywhere (`src/fight-layout.js`). Find them by `data-panel-id`, not by their column. Each has a big and a small version, and its width is that of the container `side`, so write `@container side (min-width:…)`, not `@media`. `fitFight()` decides how big the board, the columns and the strip below are.
- Look at 3823 by 2123 pixels, 1366 by 768 and 390 by 844.

## Agent coordination
Use dedicated subagents if the environment actually supports them. Lead agent owns integration and resolves shared contracts. Suggested roles: architecture, matching/board rules, combat/progression, balance/simulation, visual/UI, and independent QA. Parallelize read-only audits first and implementation only across disjoint file ownership. Give each agent its exact base SHA, scope, dependencies, tests, expected deliverables and prohibited edits. Agents report evidence, risks and changed files; do not allow parallel edits to the same path. If subagents are unavailable, disclose and execute sequentially.

## Git and pull requests
- Keep main stable, original baseline immutable. No force-push to main or unreviewed merge.
- Inspect remote branches, open PRs and recent commits before every task. Fetch latest base before branching; avoid duplicates.
- Independent PRs may branch from main only if genuinely nonoverlapping. Dependent PRs stack against prerequisite branch, explicitly note dependency, and retarget/rebase after prerequisite merges. Run checks again after integration.
- Small coherent commits, descriptive PRs, exact tests and results, known gaps, migration/rollback notes, screenshots for visual changes when available. Draft if runtime verification is missing. Never claim tests or agent work not actually performed.
- Keep changes to rules, presentation, and numerical tuning separate. Record design decisions and changelog; do not silently change intended mechanics.

## Execution phases
A. Verify repo state and prior PR; preserve baseline, complete behavior-preserving extraction, add local run instructions and automated checks. Compare legacy and refactor under identical inputs.
B. Stabilize board engine and combat. Create failing regression tests before bug fixes where possible. Add deterministic injectable RNG and controllable animation timing to support reproduction, without altering default gameplay.
C. Experiment with board sizes and measure the effects. Build headless simulations with multiple fixed seeds and documented player policies. Compare metrics by class and encounter, with/without permanent upgrades; supplement simulation with manual playtests.
D. Tune balance using metrics: win rates, turns/actions and time per fight/run, damage, healing, mana, gold, XP, relics, skill timing, shard gains and power curve. Document before/after values and assumptions. Do not claim simulations measure fun directly.
E. Visual overhaul: responsive layouts, readable HUD, distinctive gems, polished menus and combat feedback; reduced-motion option and accessible controls. Keep presentation independent of game rules.
F. Integration: run regression suite, browser smoke tests, mobile/desktop checks and complete runs; review and prepare release notes.

## Initial bug hypotheses to investigate
- Next-fight consumable flags cleared at travel; mana draught overwritten by fight reset.
- Wild Contagion appears twice; arcanist spell-chain bonus consumption warrants review.
- Flat match-cell sets may award shapes or long-chain bonuses to unrelated matches; wild adoption, simultaneous matches and swap rollback need fixtures.
- Cascade coordinates may become stale after bomb-induced gravity; verify intended treatment of freshly spawned gems, which original code deliberately excludes from automatic cascades.
- White row sweep may stop at an unrelated obstacle; establish intended sweep geometry before changing.
- Turn locks, death/victory race conditions, enemy reflection kills, emergency unlock, egg lifecycle and map completion need regression coverage.
- Weaken duration, descriptions versus implementation, shop rerolls, save robustness and mobile overflow warrant review.
These are hypotheses, not confirmed playtested bugs. Preserve intentionally unusual rules until owner clarifies.

## Quality gates
Run syntax checks on all scripts, node --test tests/*.test.cjs (or documented replacement), deterministic unit and integration tests, and actual browser smoke tests where possible. Cover legal/illegal swaps, wilds, bombs, stones, shapes, cascade provenance, no-move boards, turn accounting, class passives, spell and consumable lifetime, shops, victory/death, boss and persistence. Verify no uncaught errors or stuck inputs; test keyboard/touch and desktop/mobile layouts. Preserve existing localStorage data or document safe migrations. Report exact commands, results and unavailable checks.

## Immediate task
Act as lead engineer. Inspect remote, report verified state, recover or validate foundation PR first, then start narrowly scoped stability fixes. Coordinate subagents and PR dependencies as above. Do not rush into sweeping balance changes before matching and turn behavior are reliable. Keep owner informed with concrete PR links and design questions.
