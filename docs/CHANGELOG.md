# Revival stability pass

- Score orthogonally connected matches of one color separately. Each group gets its own shape, shards and color effects. A wave advances combo once if any group qualifies. Swept gems get base effects. White sweep obstacle geometry is unchanged.
- Apply next-fight purchases once, including a full mana bar for Mana Draught. Repeated purchases of the same effect still do not stack.
- Stop input and enemy actions after lethal egg clusters. Roll Contagion once per cleared wild. Target selection is unchanged.
- Handle map and gem clicks once on desktop and touch. Keep the board and upgrade controls within narrow screens.

No save migration, board-size change, or balance tuning. Revert the relevant commits in reverse order to roll back. Full-run testing, keyboard gameplay and balance experiments remain outstanding.
