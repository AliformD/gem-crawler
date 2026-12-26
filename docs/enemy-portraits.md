# Enemy portraits

The 16 portraits in `styles/enemies.webp` set the look: Green Slime, Cave Rat, Skeleton Warrior, Forest Troll, Goblin Scout, Cave Bat, Stone Guardian, Skeleton Mage, Poison Lizard, Mana Fish, Orc Brute, Dark Witch, Stone Colossus, Vampire Lord, Stone Shaper and Dragon. They were painted together as one sheet and stay as they are.

The other portraits were 3D models with a paint filter, which look like clay beside the originals. They are being replaced with sheets that an image maker paints, one sheet per world, with the original sheet attached as the style to match.

- What each creature looks like: `tools/portrait-prompts.json`
- The style rules and the layout of a sheet: `tools/portrait_sheets.py`
- The words to paste for a world: `python tools/portrait_sheets.py prompt 2`
- Cut a finished sheet into `styles/foes`, add the css lines and drop the borrowed faces: `python tools/portrait_sheets.py cut 2 sheet.png`

For a new enemy, add its id and a description to the JSON file. The order there is the order on the sheet.

## The look

| | Do | Avoid |
|---|---|---|
| Paint | Painterly, dark outlines, sharp highlights | 3D render, clay, plastic, flat cartoon |
| Light | Warm from above, thin cool light on the edges, black shadows | Even, flat light |
| Color | One main color and one accent | Many bright colors at once |
| Eyes | Small, intense, under a heavy brow | Round toy eyes |
| Framing | Head and shoulders, big in the square, ragged lower edge | Whole bodies, small figures |
| Background | Plain, very dark navy blue | Scenery, frames, glow |
