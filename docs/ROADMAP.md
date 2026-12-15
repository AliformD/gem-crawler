# Revival roadmap

## Approved direction

Preserve the match-3 roguelike identity and six classes. Break the monolith into focused files; fix matching interactions, improve menus, UI, gem artwork and effects; revisit weaker classes, enemy and boss damage and rewards, runaway player scaling, and run pacing. Explore 12x12 first, then compare with 11x11 and the original 13x13. No final size or balance numbers approved yet.

## Dependencies / pull requests

1. Foundation: behavior-preserving extraction and baseline tests.
2. Board rules: reproduce matching bugs, specify wild adoption, connected shapes, cascade provenance and special tiles; fix one verified behavior per change. Add regression tests.
3. Combat and progression: fix turn-state and effect lifetime bugs, reconcile descriptions, then collect baseline metrics.
4. Board-size experiment: compare legal moves, cascades, duration, special-tile frequency and touch usability on 13, 12 and 11. Balance after matching rules stabilize.
5. Balance: measure class win rates, damage, rewards, level and permanent power growth, fight and run length; preserve distinct class identities.
6. Visual work: clearer gem shapes and colors, combat feedback and menus; avoid changing rules in visual PRs. Mobile and accessibility checks.
7. Integration: full run, regression and browser checks before release.

## Branch policy

Use main for stable builds. Create independent branches only when changes do not overlap; otherwise stack dependent PRs against their prerequisite branch. Merge prerequisites first, rebase/retarget dependents and rerun checks. Review before merging. Never force-push main.

## Initial bug candidates (not all playtested)

- Next-fight consumable flags cleared at travel; mana draught overwritten by mana reset.
- Wild Contagion handled twice; shape detection receives a flat set of potentially unrelated colors; cascade coordinates can go stale after bombs/gravity.
- Turn locks, death/victory transitions and emergency unlock need regression coverage.
- Weaken duration and text/value inconsistencies; final boss map completion needs review.

## Design questions to resolve with owner

Diagonal swaps and match geometry, intended white sweep behavior, new gem cascade behavior, desired run length, difficulty and metaprogression caps. Do not silently change rules before confirming intent.
