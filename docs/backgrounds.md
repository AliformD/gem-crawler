# Background pictures

The pictures in `styles/caves` were painted in ChatGPT, with the 16 original portraits (`styles/enemies.webp`) attached as the style to match. They are 1672 by 941 pixels.

| File | Shows | Used for |
|---|---|---|
| `arcanist` | Mine gate | Title, Arcanist, cards, talents, mysteries, world choice, menu |
| `warlord` | Fortress | World 1, Warlord, rewards, campfires |
| `merchant` | Merchant's camp | Shop, Merchant |
| `world-2` | Volcano stairs | World 2, Wildcard |
| `templar` | Drowned cathedral | World 3, Templar |
| `sentinel` | Forest king | World 4, Sentinel, winning a run |
| `frost` | Winter shrine | World 5, losing a run |
| `world-6` | Jungle skull | World 6 |
| `world-7` | Haunted manor | World 7 |
| `world-8` | Alien wreck | World 8 |

Fights show the picture of their world too, in a dark copy. `styles/fight-scene.css` holds the darkness and `src/effects/fight-scene.js` the light.

- For a picture made only for fights, save it as `styles/caves/fight-1.webp` and add `#fight-scene[data-cave=warlord]{--scene:url(caves/fight-1.webp)}` to that css file. `data-cave` is the `cave` of the world file.
- `lightScene(point,color,power)` makes one flash, `shedSparks(points,color,count)` lets sparks fall off the board. Every `burst()` with more than 8 pieces already lights the scene.
- Both share one small canvas that is hidden while nothing glows. The player can turn it off in Settings (`preferences.lights`).

## Keeping a fight smooth

Measured with a big cascade on a 3822 by 2122 window, before and after January 1, 2027. Drawing took 7.2 and then 2.1 seconds of processor time, finding out what to paint 0.8 and 0.3, and the scripts 0.85 and 0.25. Making new gems ahead of time would not help: four new rows and the search for matches take about 0.3 thousandths of a second.

- Gems come from one picture, `styles/gems.webp`. `tools/gem_sheet.cjs` makes it from `stone-cuts.svg`. Before, the browser drew hundreds of little shapes for every gem that moved.
- In an animation only change `transform`, `opacity` and `filter`. A changing `box-shadow`, `clip-path` or size repaints everything around it on every frame.
- `#board` has `isolation:isolate`, so lights with `mix-blend-mode` mix with the board and not with the whole page. That alone halves the drawing.
- Do not ask for `clientWidth` or `getBoundingClientRect` on every frame.

## The layout

- The landmark fills the left third and also looks good alone. A phone only shows a strip there: `--framing` in `styles/scenery.css` picks it.
- The middle half is dark and calm, because text and buttons sit on it. The right side is a quiet frame.
- Nothing important in the top or bottom tenth.
- No people, monsters or text.

## The look

Ask for painterly dark fantasy art with crisp dark outlines and sharp highlights. Stone, wood and metal keep their own colors, with one main color and one accent. Only small things glow. Gem crystals are rough and small. Avoid tinting the whole picture in one neon color.
