# How the worlds work

Each world has its own files, so several people can work on different worlds without touching the same lines.

| File | What goes in it |
|---|---|
| `src/worlds/world-N.js` | The enemies, stronger enemies, boss, cards, icons and special board pieces |
| `styles/world-N.css` | One line per picture, and the look of its board pieces |
| `styles/foes/<id>.webp` | One square picture per enemy, 313 by 313 or a bit larger |
| `tests/world-N.test.cjs` | Tests for its special rules |

| World | Theme | Boss now | Own enemies now |
|---|---|---|---|
| 1 | Classic, stays as it is | Dragon | 8 normal, 11 stronger |
| 2 | Fire and volcano | Basalt King | 8 normal, 5 stronger |
| 3 | Aquatic | Tide Queen | 8 normal, 6 stronger |
| 4 | Forest, elves and spirits | Briar Wyrm | 8 normal, 5 stronger |
| 5 | Ice | Yeti | 8 normal, 5 stronger |
| 6 | Dinosaurs | Old Tyrant | 8 normal, 5 stronger |
| 7 | Classic horror | Vampire Lord | 8 normal, 5 stronger |
| 8 | Aliens and space | The Hollow Star | 8 normal, 5 stronger |

A world with no boss borrows the dragon. Every world needs at least eight normal and five stronger enemies of its own, each with its own trick. A test checks the numbers. `placeFoes` in `src/map.js` spreads them over the map, so a choice of road is a choice of enemies. Theme words such as "fire world" never appear in the game. The place name does.

## A world file

```js
addWorld(2,{
  name:'Ashfall Steps',   // the place name on the map
  cave:'world-2',         // map picture, a [data-cave=...] rule in css
  strength:2.55,          // how tough, see docs/simulation.md
  boss:{...}, basic:[...], strong:[...],
  cards:{...}, icons:{...}, marks:{...}, covers:{...}, tiles:{...}   // all optional
});
```

An enemy needs `id`, `name`, `art` (an emoji), `maxHp`, `atk`, `turns` (enemy turns between attacks), `gold`, `xp` and a short `tip` for the player. `type` is the small label under the name. Health and attack grow with the world and row, so compare with World 1 and keep to its range: normal 80 to 240 health and 40 to 70 attack, stronger 250 to 500 and 60 to 88, bosses 320 to 355 and 41 to 45. Ids must be unique across all worlds. `loot:'idol'` names a favorite item from `bag.js`, and `card:'some_card'` a rare card for a stronger enemy.

`turns` and `atk` keep the old, slower scale, so enemies stay easy to compare. `PACE` in `src/state.js` is 2: in a fight an enemy attacks twice as often as `turns` says, each time for half of `atk` (`attackPart`). An enemy with `turns:1` attacks twice in one enemy turn. `volley:2` makes every attack two hits, such as `turns:4,volley:2` for a rest and then two hits. Two helpers go with it:

- `turnsToAttack()` is how many enemy turns are left. Do not read `enemy.timer` for that, it counts in half steps.
- `secondHit(this)` in `onHit` or `onAttack` is true every second time. Use it for a trick that cannot be halved, such as losing a move or a card. Halve numbers instead where you can.

Tricks on their own clock (`onTurn` with `turnsAlive`) are not sped up.

Traits that already work: `shield`, `petrify`, `berserk`, `poisonPlayer`, `manaDrain`, `mageShield`, `colossus` (heals), `regrow`, `feedsOn`, `hardBones`, `steals`, `drinks` and `bolder`. Search for an example in the other world files.

`cards` uses the same shape as `cards.js`. Give a card `from:'<enemy id>'` to keep it out of normal rewards. `icons` maps an id to a game-icons.net name. A new name also has to be collected with `tools/icons.cjs`. Do not commit `src/icons.js` on a world branch, because every branch would change it. List the names in your hand-off instead, and until then the emoji is shown.

## Rules for one enemy

Write these as functions on the enemy. Inside, `this` and `enemy` are the live foe, so keep its own numbers there, such as `this.charge`. Any of them may be left out. `onTurn`, `afterAttack`, `onClear` and `onMove` may be async.

| Function | When it runs |
|---|---|
| `onStart()` | The fight begins, after the board is built |
| `onTurn()` | Every enemy turn, before a possible attack |
| `attack(damage)` | Returns the damage of its attack. Also used for the number on screen, so it must not change anything |
| `onAttack(damage)` | After an attack. `damage` is what got past the shield, maybe 0 |
| `onHit(damage)` | After an attack that took health |
| `afterAttack()` | At the end of every enemy turn, when all hits have landed. May be async, such as the dragon's fire |
| `hurt(damage)` | Returns how much damage it really takes. Poison skips this |
| `onClear({tally,groups,cells,marks})` | After every wave of cleared gems. `tally` counts colors, `marks` counts marks by sign |
| `onMove()` | After each move of the player, once the board is still |
| `onYourTurn()` | The player's next turn begins, with 3 moves |
| `onCard(card)` | The player plays a card |
| `onDeath()` | Health reached 0. Set `this.hp` and return true to stay alive |
| `status()` | Returns a short line for the enemy panel, such as "Charging: 2 turns". Its drawing is picked from its words by `STATUS_ART` in `src/fight-states.js` |

Tools from `enemies.js`: `cellsWhere(fits)`, `randomCells(count,fits)`, `markGems(sign,count)`, `coverSquares(kind,cells,count)`, `placeTiles(special,count,counter,type)`, `hurtPlayer(damage,text)` and `healFoe(amount,text)`. The board redraws by itself after `onTurn`, `onClear` and `onMove`. Anything random uses `chance()`, `pickOne` or `shuffle`, never `Math.random()`.

`status()`, `attack()` and anything else that only looks at the board must use `cellsWhere`. `randomCells` uses up luck, so a run code would play differently after a mere look.

## Special board pieces

- **Marks travel with a gem.** A marked gem is its letter plus a sign, such as `'R*'`. It moves, falls and matches as its color. Use `baseGem(tile)` to read the color. Define with `marks:{'*':{id:'burning',icon:'🔥'}}`. Style with `.gem[data-mark=burning] .gem-mark`. A shiny gem has a `+` at the end, such as `'R+'` or `'R*+'`. So never write a letter over a gem or compare one with `'R'`: use `repaint(tile,'B')`, `addMark`, `withoutMark`, `isPlain(tile)` and `baseGem(tile)`.
- **Covers stay on a square** while gems fall through. `squares['r,c']` holds `{kind,count}`, and each clear on that square lowers the count until it is free. Define with `covers:{vine:{icon:'🌿'}}`. Style with `.gem[data-cover=vine] .gem-cover`.
- Both take `held:true`, so the gem can't be moved but still matches where it is, and `cleared(r,c)`, which runs when one is cleared by a match, a row sweep or a bomb.
- **Tiles replace a gem**, like the dragon's eggs. `tiles:{meteor:{icon,name,tip,cracked(count),landed(column)}}`. Clearing gems beside one lowers its counter, and `cracked` runs when it reaches 0. With `landed`, it goes off on the last row. Without it, it stays there. Style with `.gem[data-special=meteor]`.

Signs in use, so two worlds never pick the same: `*`, `=` and `-` World 2, `#` World 5, `%` World 3, `&` World 4, `!` World 6, `?` World 7, `^` World 8. Also start names of covers and tiles with something of your own.

## Show what an enemy does

A player must see who did it, which squares changed and what that means. `src/effects/foe-effects.js` compares the board before and after an enemy acts, so new marks, covers, tiles, stones and recolored gems get an entrance by themselves. Every mark, cover and tile needs two things beside its icon. A test checks both.

- `tip:'<b>Lava</b>Burns you every enemy turn.'` is read by hovering or holding the gem.
- `look:{color,says}` is how it arrives. `says` is the few words by the enemy's face, or a function of the number of squares.

More parts a `look` can have:

| Part | What it does |
|---|---|
| `enter` | `drop`, `land`, `grow`, `splash`, `rise`, `wrap`, `swirl`, `zap`, `flip` or `swell` |
| `order` | Which square goes first: `down`, `up`, `left`, `right` or `out` |
| `thing` | An emoji or bit of HTML the enemy throws at the square |
| `dust` | Dust when it lands |
| `creeps` | It grows out of the nearest one that is already there |
| `from` | The cover it grew from, so that one does not count as gone |
| `leave:'snap'` | It snaps shut when its gem is cleared |
| `freed`, `gone` | Lights run to `'hp'`, `'mp'` or `'foe'` when it is cleared, or when it leaves by itself |
| `quiet` | No words or lights |

For the rest, call `foeShow` from the enemy's own function: `foeShow('say',words)`, `foeShow('drain',cells,to,color,words)`, `foeShow('slide',moves)`, `foeShow('creep')`, `foeShow('jolt',row)` and `foeShow('pulse',color)`. These only draw. They must never change the board or use luck, and `tests/browser_foe_effects.py` plays every enemy with and without them to check that.

## What it says

Every enemy needs lines in `src/taunts/world-N.js`, see [taunts.md](taunts.md). A test checks it. When the player beats its trick, call `foeShow('talk','foiled')` there, and `foeShow('talk','rise')` when it gets back up.

## Pictures

How a portrait should look, and how to get one, is in [enemy-portraits.md](enemy-portraits.md).

Save `styles/foes/<id>.webp` and add this line to your css file. A test checks both.

```css
[data-enemy=hell_hound]{--face:url(foes/hell_hound.webp)}
```

`portrait:'witch'` borrows a picture of World 1 until the real one exists. Remove it, and any color filter for that id in your css file, when you add the picture. For a new map picture, save it as `styles/caves/world-2.webp` and add `[data-cave=world-2]{--art:url(caves/world-2.webp)}`, then set `cave:'world-2'`. What it has to look like is in [backgrounds.md](backgrounds.md).
