# Gem Crawler

Browser-based match-3 roguelike RPG. The original `gem-crawler-v16.html` is an immutable reference; use `index.html` for active development.

## Play offline

Open **index.html** directly in a browser. Keep the src and styles folders alongside it. To make a single offline file, run `node tools/pack.cjs ../Gem-Crawler.html` from this directory with Node installed. Choose a fresh output filename. The packer skips the optional web fonts.

An iPhone only previews an HTML file. To play on a phone, run `node tools/phone.cjs ../phone-copy` (a new folder) and put the files on the private claude.ai page. `tools/phone/cloud.js` copies the saves to the player's account there, so a phone and a computer share them. The page declares `db`, `user`, `downloads` and `ui`.

Keep the file in one location and use the same browser profile for repeat sessions. Shard storage for local files depends on the browser and is separate from play on a website. A run is saved every time the map opens, so leaving during a fight brings you back to the map before that fight.

## Run locally

From the repository root, run `python -m http.server 8765` and open http://localhost:8765. No build step required. Google Fonts are optional external styling.

In Chrome or Edge, choose Install in the address bar to open the game in its own window with its own taskbar icon.

## Make a release

Open [Make a release](https://github.com/AliformD/gem-crawler/actions/workflows/release.yml), press **Run workflow**, pick how big the update is and press the green button. It picks the next version number, lists the merged pull requests as notes, packs the zip and publishes it. The code is in `tools/release.cjs`; running that by hand only practices.

## Logo

`icons/logo.png` is the logo, `icons/cover.jpg` a wide picture for game launchers. The other sizes in `icons/` and `favicon.ico` are for the browser tab, the taskbar and phones, listed in `manifest.json`. `tools/logo.py` makes all of them.

## Development

- `src/` contains classic JavaScript scripts loaded in order by index.html. Cards live in `cards.js`, saves in `state.js` and `saves.js`, choice screens in `screens.js`.
- `styles/game.css`: base presentation. The other stylesheets cover the HUD, scenery and effects.
- `src/worlds/`: one file per world with its enemies and boss. [docs/worlds.md](docs/worlds.md) explains how to add to one.
- `docs/ROADMAP.md`: agreed goals and dependency order.
- `docs/art/official-art.png`: the official art of the game, "Arcane Gems Against the Crimson Dragon" (3840 by 2160). The game does not load it. It is kept for the launcher background and maybe a credits screen later.
- Keep the archived original unchanged. Keep refactoring, bug fixes, visual changes and tuning separate. Test before merging.

## Checks

Run `node --check src/matching.js` (and the other scripts) and `node --test tests/*.test.cjs`. Use the browser checks below for release validation.

With the server running on port 8765, run `python tests/browser_smoke.py` using Python Playwright and Chromium. This checks the opening fight of all six classes and desktop and mobile input. The test controls randomness and animation waits in isolated browser contexts. It never uses an existing browser profile.

## Playing the revival

Choose a class and follow the glowing map nodes. Click or tap two neighboring tiles, including diagonals, to swap. On a keyboard, Tab to the board, navigate with arrows and select with Enter or Space. A board with no legal swap is reshuffled for free. Each run covers one world: 15 rows, with the boss at the top. Beating a boss opens the next world.

- A controller works on every screen. The D-pad or left stick moves the highlight, A picks, B goes back or cancels, Y explains, LB and RB switch tabs or areas, and the right stick scrolls. The guide in the corner shows the buttons that work right now, with PlayStation and Nintendo names when it knows the controller.
- Shortcuts, controller and keyboard: Village X or V, Upgrades LT or U, Run code RT or R, Settings View or O. Press again to close. In a fight: board LT or 1, cards X or 2, board powers RT or 3. Settings, Buttons and keys changes any of them, and the choice is stored in this browser.
- The page grows with the window (`src/screen-size.js`), and Settings, Screen makes it smaller or bigger. A fight has four ready-made layouts (`src/fight-layout.js`). Drag a corner of the board to change its size. Click the title of a panel three times, or press Move the panels in the pause menu, to drag the panels and make them small or big. Phones keep one fixed order.
- Press Escape or Pause to inspect your build, change settings or end the run.
- Settings on the title screen has a dev mode with its own save. It is off again every time the game is opened. Its tools open every hero and world, set upgrades, start on any row and level, reset to a brand-new player in one press, and move the village forward (`dev-village.js`). There is one dev save, shared by all three save slots and never mixed with them. A run banks shards, career XP and boss records for that hero. Career ranks track milestones. Run levels and talents restart on defeat.
- Under Upgrades, select a hero to buy or refund its bonuses. An existing shared save becomes a one-time claim for one unlocked hero, including the original cost of purchased upgrades. The previous save stays in browser storage.
- Each hero has four shared upgrades and two of their own (`upgrades.js`). Every level also adds 8 health. Each hero has a home in the village with talents (`hero-homes.js`), and cards only that hero finds (`hero-stat-cards.js`).
- Three save slots hold separate games. The title screen can load, copy or erase them. Move to another device turns a save into a file or text, and Load a save file reads either one (`src/save-files.js`). Keep new save data in `profile`, so it moves along.
- The Warlord is open from the start. Reach row 10 of World 1 for the Sentinel, beat its boss for the Arcanist, and beat 3 strong enemies in World 2 for the Templar. Hire the Merchant in a shop, and reach a combo of 20 for the Wildcard. A new player only reads "Keep playing to unlock" until the second hero is open.
- The title screen has three pages (`src/title-menu.js`): start, play and heroes. A new save is offered the tutorial once. `profile.lessons` remembers the answer.
- Every run has a code in the pause menu and on the end screen. Enter it under Run code to play the same run. Each repeat pays half the shards of the one before. Daily run is one shared run per day.
- Pick any open world before a run. Worlds 1, 2 and 3 pay 70, 80 and 90% of the shards, the others all of them. The first win over a boss pays a large prize.
- Campsites let you rest, train or upgrade a card. Mystery squares offer a small choice with some risk, but can never end a run.
- Mana carries across encounters. Choose one free reward after a fight or take a rare paid offer. Strong enemies offer a card instead. Shops sell cards, relics, supplies and one board power, and buy cards you do not want. Board powers stay hidden until learned.
- Each hero has four cards of its own that are always in hand, once per turn, and cannot be sold. Two are there from the start, the bosses of World 1 and World 2 open the others for that hero (`opens` in `src/cards.js`). Every hero also owns the same four simple cards (`starter`). A run needs a deck of 6 cards, and of 8 from World 5 on (`deckLeast`). The other cards are drawn from your deck: one every enemy turn, and one for clearing 4 gems of the hero's color. Cards cost mana and never a move. Talents arrive every two levels from 3 through 19.

### Combat feedback

- Lines of three or more that touch and share a color clear together as one shape. A gem that joins two lines clears both. T, L, plus, H and E shapes pay a bonus at any size. After gems fall, every finished line clears.
- A swap that immediately clears four or more gems starts or extends the combo. A group of four adds 1 and every extra gem adds 0.25. A group of three only adds 0.25, and only when it falls into place or a card made it. Four reds followed by three falling greens show Combo 1 then Combo 1.25. The first group pays normally and each later one adds half again, so Combo 3 multiplies gem effects by 2. Past Combo 9 each group adds a tenth as much. Wild gems count as any color in every line they touch. A lone opening triple resets the streak. Playing a card keeps your combo. An undone swap preserves it. Take as long as you like between moves.
- Press Smash Stone to outline valid targets. Press it again to cancel for free. Only a valid stone spends the charge.
- Hover over a gem, or press and hold it on a touch screen, to see what it does. Relics, talents and powers explain themselves the same way.
- The gems above the board count your moves until the enemy hits. Only moving a gem uses a move. Cards and board powers are free, except Extended Swap.
- Enemies drop items for your bag. Using one never costs a move. Strong enemies always drop an item, and rarely a card nobody else has.
- An elixir makes one gem color stronger for your next match and all that falls after it. The boosted gems glow until then.
- Bring Arcane Ink to a campsite to raise a card's rank, up to 4. A hero's own cards and the cards brought from the village keep their rank in every later run.
- A shop has 5 offers, one of them on sale, and buys cards and items.
- Open the Village from the title screen or the map. Drag a worker onto a place, or tap the worker and then the place. Each finished row moves the work along. In an older world each step takes two rows. Food, wood, stone, ore and hides build and feed the village. A plot costs a little gold, any building fits on it, and buildings can be moved for free. Jobs cost food and energy. The Farm, Lumber Yard, Stonecutter, Pasture and Crystal Spring make a little without a worker. A bigger Great Hall opens more land and more plots. [The village numbers](docs/village.md) explain what everything pays. The Jeweler combines gems into bigger ones, which buy shards, elixirs and rare cards.
- Every world has its own map song and boss song, and other fights take turns with several. See [the music notes](docs/music.md) to add or replace one.
- Career on the title screen, or Stats and Achievements in the pause menu, shows your records and 50 achievements. Every save has its own.
- The Card Workshop in the village makes cards from blueprints (`src/workshop.js`). Made cards stay for good, and 4 to 7 cards come along on a run, the simple ones included. Cards only made there are in `src/made-cards.js`.
- Cards show symbols (`src/card-symbols.js`). Write a card's `text` in plain words and the game turns them into symbols; what a card takes besides mana goes in `gold`, `hp` or `needs`. The words still show under the hand and in the log. "What the symbols mean" on the deck screen opens the key.
- On a touch screen, a tap on a map square opens a panel with what waits there and a button to go in. A mouse shows it by pointing.
- The Card Binder (`src/binder.js`) has a pocket for every card, sorted by where it comes from. It hides cards the player never met: `isMet()` in `src/workshop.js` decides, and `profile.made.seen` remembers. Open it from Settings on the title screen, the map, the Card Workshop or with B.
- 41 achievements each give the blueprint of a card (`src/earned-cards.js`). Once made, it can also turn up in shops, packs and rewards. A card with `aim` lets you pick a place on the board first (`src/aim.js`).
- Each boss drops its own cards (`src/boss-cards.js`). A card with `boss: 'dragon'` stays closed until the boss with that id drops it.
- After 45 seconds without input, a good move flashes.
- Settings has separate volumes for music, battle and menus, three graphics levels, screen shake, reduce motion and move hints. Dev mode adds a button that saves the battle log as a text file.
- The village's faces, buildings and lands come from painted sheets, cut with `tools/village_sheets.py`. The ground, goods, scaffold and windmill sails in `styles/village` are made by `tools/paint_village.py`.
- Icons are from game-icons.net. See [the credits](docs/CREDITS.md).
- Hover over a class or focus it with the keyboard to preview its cavern. The map and battle share a quieter backdrop.

## Release checks

With the server running, run these commands from the repository root.

```sh
for f in src/*.js tools/*.cjs; do node --check "$f" || exit 1; done
node --test tests/*.test.cjs
python tests/browser_smoke.py
python tests/browser_caves.py
python tests/browser_deadboard.py
python tests/browser_foe_effects.py
python tests/browser_hud.py
python tests/browser_run.py
python tests/browser_saves.py
python tests/browser_save_files.py
python tests/browser_summary.py
node tests/browser_tutorial.cjs
python tests/browser_cards.py
python tests/browser_controller.py
python tests/browser_village.py
python tests/browser_gems.py
node tests/browser_workshop.cjs
node tests/browser_phone.cjs
node tests/browser_ink.cjs
node tests/browser_upgrade_list.cjs
node tests/browser_taunts.cjs
python tests/browser_storage.py
python tests/browser_upgrades.py
python tests/browser_music.py
python tests/browser_recolor.py
python tests/browser_seed.py
python tests/browser_aim.py
python tests/browser_states.py
node tests/browser_fight_show.cjs
node tools/simulate.cjs
```

Pass the path to a packed HTML file as the first argument to `browser_hud.py` or `browser_run.py` to test it with networking disabled. The tests serve the bytes from an isolated test origin and do not require a local server in that mode.

The full browser checks use two seeds and accelerated animation waits to exercise both victory and defeat. The separate death test injects a lethal enemy attack. See the [patch notes](CHANGELOG.md), [balance study](docs/simulation.md) and [cave gallery](docs/screenshots/caves.jpg).
