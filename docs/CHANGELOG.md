# Revival stability pass

- Score orthogonally connected matches of one color separately. Each group gets its own shape, shards and color effects. A wave advances combo once if any group qualifies. Swept gems get base effects. White sweep obstacle geometry is unchanged.
- Apply next-fight purchases once, including a full mana bar for Mana Draught. Repeated purchases of the same effect still do not stack.
- Stop input and enemy actions after lethal egg clusters. Roll Contagion once per cleared wild. Target selection is unchanged.
- Handle map and gem clicks once on desktop and touch. Keep the board and upgrade controls within narrow screens.

No save migration, board-size change, or balance tuning. Revert the relevant commits in reverse order to roll back. Full-run testing, keyboard gameplay and balance experiments remain outstanding.

## Revival release candidate

- Choose a 13, 12 or 11 tile square board. The default remains 13. Losing all legal swaps ends a run even with health remaining. A white match of four or more sweeps both ways until a stone or bomb. Fresh spawns remain excluded from automatic cascades.
- Corrected post-bomb gravity, wild conversion, egg handling, reflection, spell timing, item effects, skill unlocks and enemy-turn locks. Completing a skill choice now continues to rewards. Defeating the dragon ends the run.
- Retuned elites, caster shields, dragon combat, Merchant income and Templar health. See [the balance study](simulation.md).
- Added keyboard controls, reduced motion, responsive layouts, original faceted gems and seven generated cave illustrations. The purple title returns after each run. Shard upgrades use the ice cavern.
- The existing gc_meta save format is unchanged. A malformed save remains untouched and play continues with temporary progress. No migration is needed. Roll back the release by reverting its merge commit. Keep existing player saves.
- Validation covers Chromium desktop and emulated mobile, including a seeded full Warlord victory. Physical phones, other browser engines and human difficulty testing remain outside this automated pass.
