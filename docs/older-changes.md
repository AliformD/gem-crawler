<!-- Finished list, up to December 27, 2026. New changes go in CHANGELOG.md in the top folder. -->

# The village and fight update, joined

- The new village screen and rules, trading, the painted market stall and the faster fights work together in one build.
- The Merchant got too strong with the faster fights: enemies hardly ever got to act, and gold paid for every extra card. An enemy now waits for the Merchant once every 4 attacks, not 2. Missing mana costs 3 gold each, not 2. The first bought card of a fight costs 10 gold, not 6, and each one after it 6 more, not 3. Side Deal costs 8 mana and 6 gold and heals 10, 22, 40 or 66. Golden Streak adds at most 4, 6, 10 or 15.
- A young village with one region fills the whole board, and the Market shows its trade button first.
- The test village now trades, and the `planner` test bot works again in campaigns. New numbers are in `docs/simulation.md` and `docs/village.md`.

# Painted market stall and hero icons

- The trade screen has its own painted market: a trader for each neighbor, crates of goods, brass scales, hanging signs and a market square at dusk. Crates run empty with the stock.
- All 30 home talents and the cards from hero homes and the Card Workshop have painted icons. `itemArt()` now shows the painted icon wherever there is one, so lasting cards have theirs in the hand too.
- `tools/trade_sheets.py` holds the words for the pictures and cuts them. The villages and the icons are in `tools/village_new_sheets.py`.

# One big village screen

- The village fills the whole window and has three pages: Village, Wilds and Workers. All regions stand under each other, side by side on wide screens. The area buttons and the keys 1 to 9 jump to one.
- Every spot shows its pay, rarity, time left, room for workers and needed skill. Press it for XP, danger and what 1, 2 or 3 workers would bring. The row of goods shows only the spots that pay one of them.
- Workers have a colored border: green free, yellow low energy, red tired, brown working, blue resting. The Workers page shows level, XP, skills and energy, and can sort and filter.
- The inn shows its beds. A press on a free bed sends the most tired free worker, a press on a guest wakes them up.
- Keys: W Village or Wilds, C Workers, S Storage, V leave. The controller has a button for each, and all of them can be changed.
- `src/village-card.js` draws the card of the picked spot or building, `src/village-crew.js` the workers. `src/village-board.js` holds the page, clicks and dragging.

# Trade with neighboring villages

- The Market opens trade with Millbrook. Stonehollow, Fernwick, Saltmere and Emberfall follow at Great Hall 3, 5, 7 and 9.
- Every neighbor has its own stock of goods and small gems. What they have plenty of is cheap, what they lack is dear, and every piece traded moves the price. Stocks drift, and now and then a village has far too much or too little of something for 6 to 10 steps.
- The screen is a market stall: the trader and their crates above, your cart below, the deal on the scales between. A tap on a crate lays 1, 10 or 50 on the scales.
- One deal can hold any mix of goods to give and to get. Gold fills the gap.
- Buying costs about 1.25 times what a good is worth and selling brings about three quarters. Bargains come and go. Trading the same goods back always loses.
- `node tools/trade-check.cjs` measures the prices. A perfect trader without workers earns about 4 gold per step with all five neighbors open, less than one worker. Stocks grow with the Great Hall as fast as building prices do.

# Fair village work

- Every place pays by one rule: a fair wage for each worker and row. More hands bring more each, rare places pay better, and only rare places give two goods. The Great Hunt is now rare. See `docs/village.md`.
- Places wait 12 to 20 rows and stay between runs. Their number follows the size of the crew. Gold clears one that is not wanted.
- Every region is good for something. The Homelands are the safest and best for food.
- Jobs cost food for each worker, except gathering food. The Hearth Inn has open beds, 3 at first and 2 more per level up to 11, and guests eat nothing. Work inside a building goes on while it is improved.
- Workers can stay at a farm, yard or pasture and add to what it makes.
- Levels go to 10, take many more jobs and add 10% each. The wilds teach much more than the village. Skills need levels: one more at levels 3, 5 and 7. The Training Yard can make a worker forget one.
- The Great Hall goes to level 10, with 5 more workers each time. Bigger halls allow a second or third farm, and a second Lumber Yard, Stonecutter, Pasture and Hearth Inn. A worker at the hall can look for a new one.
- Plots, later building levels, gear and cards cost gold.
- A small village only meets regular enemies. An enemy in the wilds can leave the blueprint of its own card.
- Old villages open: the hall moves up so that no land closes, and groups on the road come home.

# Painted art for the bigger village

- Every new building and all six hero homes have their own painted pictures, three sizes for most. The Farm, the Jeweler, the Great Hall and the Smithy got a bigger look.
- Eight painted grounds without roads, one for each part of the village and of the wilds.
- Painted icons for the wild places, the shard upgrades, card materials, goods and all gem sizes.
- The scaffold stands behind a building that is being improved, so the building stays in view.
- The sheets were painted by the owner in ChatGPT. `tools/village_new_sheets.py` holds the words and cuts the sheets.

# A logo for the game

- The logo is the dragon in front of a purple gem, put together from the painted art by `tools/logo.py`.
- It shows in the browser tab, on the taskbar and on a phone's home screen. Chrome and Edge can install the game as an app with its own window.
- `icons/cover.jpg` is a wide picture with the name for game launchers.
- The single offline file carries the icon too.

# The big village update, joined

- All parts below up to "A bigger village", plus the hero upgrades, now work together in one build.
- Hero-only cards get their blueprint from that hero's home, one more card for each level. They show the hero's name and can only come along with that hero.
- Every world is tougher, because the new upgrades, the village and made cards had brought the bosses 2 to 5 runs too early. Strengths went from 1.6, 1.75, 1.95, 1.95, 1.5, 1.34, 1.19, 0.93 to 1.75, 2.4, 2.95, 3.2, 2.6, 2.4, 2.2, 1.8. Test heroes now beat boss 1 around run 6 and boss 2 around run 13.
- The daily run lends more upgrade levels to match: 5, 10, 14, 22, 25, 35, 38 and 43 by world.
- Blood Price has a shorter text, and card texts are a little smaller on the narrowest phones, so every card keeps its shape.

# Faster fights and more cards

- Enemies attack about twice as often, each time for half the damage. "×2" beside the damage means two attacks in the next enemy turn.
- Tricks that come with an attack are halved too, or come with every second attack. Shields against hits, thorns, delays and curses count the new attacks, so they are worth about the same as before.
- You draw a card every enemy turn, also when the attack misses, is blocked or is delayed.
- Clearing 4 gems of the hero's own color draws a card, once for each move, card or power. For the Wildcard that is a group of 4 or more with a wild gem in it.
- The used pile is shuffled into the deck the moment the deck is empty. Before, the shuffle could take the place of a draw. Cards in hand stay out. When nearly all cards are in hand, the shuffle waits for 3 used cards.
- Eight new cards for any hero: Red Rally, Green Gift, Blue Insight, Golden Deal, Violet Vision, White Flurry, Chain Reaction and Big Haul. They draw 2 to 4 cards after the right move.
- Purple gems deal 6.5 damage for the Arcanist, up from 5.5, and 9 with Mana Burn.
- Every world is tougher, because the extra cards made heroes stronger. See [the simulation notes](simulation.md).

# Saves that move between devices

- Saves has "Move to another device" on every save. It makes a file, or text to copy and paste. On a phone the file opens the share sheet.
- "Load a save file" shows what is in the file and asks which slot it goes in. A slot that is in use shows both saves before it is replaced.
- The replaced save is kept under `gc_before_load` and can be brought back. The two then trade places, so nothing played since is lost.
- A file holds the whole profile of one slot. Anything new kept in `profile` is included without changing `src/save-files.js`. Settings and buttons stay on the device.
- The file has no save key names in it, so it works between any two copies of the game.

# Cards from blueprints

- New building, the Card Workshop. It makes cards from blueprints. A made card stays for good, and a copy can come along on every run.
- A run starts with 1 made card in the deck. A bigger Card Case, made in the workshop, brings that to 2, 3 and 4.
- The Scriptorium makes card paper, gold leaf and rune seals, which every card needs together with gems. Rarer cards take more of them, and big or giant gems.
- Workshop level 1 makes bronze cards, level 2 silver ones and rank 2, level 3 gold and violet ones and rank 3.
- An achievement now gives a blueprint. Its card joins shops and rewards once it was made. Cards an older save already had open stay open.
- Ruins, rare enemies and dens in the wilds bring blueprints (was a card for one run). Taking a rare card in a run also gives its blueprint, and so does a card a boss drops. The Scriptorium can draw a random one from level 2.
- 11 new cards only the workshop makes. Most village buildings bring the blueprint of one. Masterwork Blade, Gem Heart and War Council are now made here too.
- Prices follow the income of the bigger village. In a village played by bots the first card comes on run 7 and 12 are made by run 30.
- The goods at the top of the village take a second line when there are many, so Storage, Back and the workers stay in view.
- Cards in the storage of an older save moved to the collection, so they no longer get used up. A card that was being made is finished.

# Bigger village gems

- At the Jeweler, 5 small gems make a big one, 5 big ones make a giant one, and one giant gem of every color makes a rainbow gem. It is instant and needs no worker. Level 1 makes big gems, level 2 giant ones and the new level 3 rainbow ones.
- The Jeweler shows one color at a time, with everything that color can become.
- Shards now come from bigger gems: 2 big gems give 8, a giant one gives 25, whoever does the cutting. A skilled jeweler used to get twice as many from small gems.
- A big gem becomes the elixir of its color. A giant gem buys a random rare card. A rainbow gem buys a random rare card at rank 3, or a Rainbow Setting: +1 for every color in one run.
- Two rare places in the hills. The Giant Gem Vein takes 4 or 5 workers who all know Jewelcraft. The Rainbow Cave takes 5, one of them skilled. A normal Gem Vein has a 2% chance of a rainbow gem.
- A skilled crafter who saves half of a single big gem gets smaller gems back. Cutting gems into shards no longer saves any.
- Rules are in `src/gems.js`, the screen in `src/village-gems.js`. The pictures in `styles/village/big-gems.webp` are stand-ins.
- Bots, 24 heroes with 22 runs each: shards per run went from 98 / 128 / 146 to 91 / 141 / 150 (runs 1 to 8, 9 to 15, 16 to 22). Boss 1 falls at run 4 to 5 before and after, boss 2 around run 8 before and 10 after.
- Bots, 12 villages: a full village makes about 500 shards per run (runs 30 to 40), roughly half of it from gems. The Giant Gem Vein shows up about once per run, the Rainbow Cave once in four. The bots never had enough jewelers to work in either.

# A bigger village

- The land has 5 regions with 36 places: Homelands, Far Wilds, River Valley, High Peaks and Lost Kingdom. The Great Hall opens 8, 20, 28 and then 36 of them. About 7 in 10 have something to do at one time. Regions further out pay up to half as much again and have more rare places.
- 11 new kinds of places, among them the Giant Tree, Granite Cliff and Great Hunt for 3 to 5 workers. Several more places pay shards.
- Every worker adds a full share of their own, and each extra pair of hands also saves time. Two workers together always do more than the same two apart.
- Fights are about 6% of new places, never more than 3 at once. 55% are regular enemies, 30% strong, 11% rare and 4% epic.
- The Quiet Lake needs a fisher.
- Wood, stone and food in the wild come and go. At least two of the three can always be found somewhere.
- New buildings: Lumber Yard, Stonecutter, Pasture, Watchtower, Stables and Crystal Spring. The first three and the Farm have 5 levels and make a little on every step without a worker. The Crystal Spring makes shards.
- Buildings cost much more, and later levels need a bigger Great Hall. Up to 4 builders can share the work. Room for 3, 6, 9, 12 and 16 workers.
- The village has two more parts, the Hillside and the Old Square, for 29 free plots in all.
- Villages from older saves keep everything they have. The places that were always open now move on.

# Upgrades and a home for every hero

- Shard upgrades are now different for each hero. Strength, Insight, Attunement and Fortune stay for everyone, with the same prices.
- Warlord: Vampirism heals for every red gem. Iron Hide takes a share off all damage and starts at 2%.
- Sentinel: Vitality gives 60 starting health. Fortitude raises the maximum shield by 25, starts fights with 15 more and makes blocked hits hurt the enemy more.
- Arcanist: Spellpower makes cards and purple gems 20% stronger. Mana Shield blocks hits with mana.
- Merchant: Polish brings more shiny gems. Gilded Armor turns yellow gems into shield.
- Wildcard: Wild Blood brings more wild gems. Dumb Luck makes attacks miss.
- Templar: Zeal adds damage to blue gems. Renewal heals after every enemy turn.
- The two own upgrades cost 120 shards, and 120 more for each level. Every level of any upgrade also adds 8 health.
- Older saves: Vitality and Fortitude are paid back in full, to the hero who bought them. The other four keep their levels.
- Six homes in the village, one for each hero: War Lodge, Bastion, Star Tower, Trading House, House of Cards and Chapel of Light. Each has 3 levels and 5 talents. The first talent grows. At levels 2 and 3 you pick one of two, and can change it.
- The Chapel of Light can turn 12 blue gems into a rare item.
- 8 new cards that only one hero can find, such as Titan Slam, which hits for a share of your maximum health.
- Daily runs give everyone the same levels of the new upgrades. Homes don't count there.

# Hero card ranks worth the ink

- The next rank of a hero's own card takes 1, 4 and then 10 Arcane Ink (was 1, 2 and 3). Ink can be put in bit by bit at any campsite. It stays in the card for later runs, and only a finished rank uses up the campsite. Ranks already earned stay.
- Every rank is a big step. Attacks go from about 13 to 40, 90 and 170 damage. Healing and shields about double each time.
- Each combo point makes a hero card 15%, 20%, 25% or 30% stronger, by rank (was always 15%). Other cards stay at 15%.
- Shield Bash deals 10, 40, 100 or 190 damage plus your whole shield. The limit is gone.
- Cards without damage grow too: more gems recolored or turned wild, longer delays, cheaper costs. Frost Ward also weakens the enemy from rank 3, and Shuffle Up turns gems wild from rank 2.
- Other cards still take 1 ink for each rank.

# Sentinel, Wildcard and Merchant

- Sentinel: every stone broken hurts the enemy and heals the Sentinel, however it breaks. It is 4 damage and 2 health in the top row and 12 times that at the bottom. In the dragon's fight the Sentinel gets more stones.
- Wildcard: each wild gem in a group of 4 or more adds 1 combo. Health is 120 (was 105).
- Merchant: yellow gems deal 3 damage (was 2), and it now grows with the combo. About 27% of new gems are yellow (was 22%).
- Merchant: Buy a Card in a fight costs 6 gold, and 3 more each time in the same fight. Missing mana can be paid with 2 gold each.
- New Merchant card, Golden Streak: only right after clearing yellow gems. Adds 1 combo for each of them, falling gems included, up to 6 at rank 1. Coin Toss is now a card any hero can find. Ink spent on it counts for Golden Streak.

# A stronger Warlord

- Blood Price costs 5 health (was 9) and deals 18 damage (was 13). The next red match also heals half the damage it deals, up to 27 health at rank 1.
- New Warlord card, Battle Trance, in the place of Battle Guard. It can only be played right after 4 or more red gems were cleared, and glows when it can. It draws a card, and 30% of new gems are red for the rest of the turn. Ink spent on Battle Guard counts for it.
- Battle Guard is now a card any hero can find. It gives 20 shield (was 10) for 10 mana (was 6).
- The Templar's Holy Light sign now shows the real damage of blue gems, 5.5 or 8.

# A painted village

- Every village building and every land around it is repainted in the style of the monsters. They stand in the same places as before.
- On a phone, the three village tabs no longer run into each other once the Far Wilds are open.

# A farm worth building, and free plots

- The farm grows food without a worker: 1 every row, 2 at level 2. In an older world it takes more rows, like all village work.
- Working the fields brings 8 and 10 food instead of 6 and 7, and two skilled farmers get the team bonus.
- Every building except the Great Hall can go on any of the nine plots. Pick an empty plot to see what can be built there.
- "Move this building" takes a building to another plot for free. If the plot is taken, the two trade places.
- Buildings in older saves stay where they stood.
- The Healer's House now says that workers get hurt less often. It always did that.

# Effects you can see

- Everything that lasts now has its own picture beside the one it works on: Frenzy, poison, weaken, elixirs, lasting cards and what the enemy is up to. Hover, hold or highlight it to read what it does.
- Good effects are round, harmful ones have eight sides. With more than three effects, the harmless ones shrink to a picture and a number.
- Painted frames, bars, signs and icons for the whole fight screen. Board powers, the bag and the numbers on top have painted icons too.
- Red gems glow while the next red match deals triple damage.
- Its code is in `src/fight-states.js` and `styles/fight-states.css`. The painted art is in `styles/fight` and `styles/fight-art.css`. `tools/ui_sheets.py` holds the words for it and cuts the sheets.

# Monsters and maps that match

- Every enemy outside the first 16 has a new painted portrait in the same style as the originals. The 25 newest enemies have their own pictures too.
- The map pictures of Worlds 6 and 7 are now crystal caves in the style of the others.
- The boss picture on the map no longer covers the campfires below it.

# New painted backgrounds

- The title screen, the shop and all eight world maps have new paintings that match the monsters. Every world is now a place of its own.
- Rewards, campfires, mysteries, talents, your cards and the end of a run use them too.
- On a phone, long place names no longer push the Menu button onto two lines.
- Choices you can't pick yet are easier to read.

# Shortcuts for the controller and keyboard

- One button or key opens the Village, Upgrades, Run Code or Settings, and closes it again.
- In a fight, one button or key goes straight to the board, your cards or the board powers.
- With a controller or keyboard, the highlight moves to the suggested move. After you pick the first gem, the second keeps flashing.
- Settings has a Buttons and Keys screen to change them. If a button is taken, the two actions trade.
- Board powers that are not charged yet can be highlighted to read what they do.

# A new Upgrades screen

- The Upgrades screen has a new look. The hero stands in the middle of their own cave with six cut gems around them. A gem is dull until its first level, then it lights up.
- Heroes are picked from tabs instead of a dropdown list, which also work with LB and RB on a controller.
- Each upgrade shows what it adds up to so far. Prices and effects are the same as before.
- Its code is in `src/upgrades-screen.js` and `styles/upgrades.css`.

# More enemies, and roads that differ

- Every world now has at least eight normal and five stronger enemies of its own. 25 are new, each with its own trick.
- The map spreads them out. A fork never offers the same enemy twice if it can be helped, and one road rarely repeats an enemy.
- The same run code gives a different map than before this change.

# See what every enemy does

- Every enemy that changes the board now shows it. Its face and a few words appear above the board, and each changed gem lights up.
- The Kobold Trapper throws open jaws onto a gem. They stay around it with a red glow and snap shut when the gem is cleared.
- Things that hurt you or heal an enemy send lights from their gems to the health bar they change.
- Hover or hold a marked gem to read what the mark does.
- Small hits on you, such as burning gems, use a smaller number.
- With Reduce motion, only still outlines and the words show.
- Looking at an enemy in Worlds 2 and 7 no longer changes the luck of a run code. An old run code can play differently there.

# Shiny gems

- 2 in 100 new gems are shiny. A shiny gem counts double for whatever its color gives, and the combo bonus applies on top. It still counts as one gem for shapes, combos and "4 or more".
- A shiny white gem counts as two whites, so three whites with a shiny one clear the row. A shiny wild counts double for the color it joins.
- The shine stays when a gem moves, falls, is recolored, or gets fire, ice or another mark.
- Enemies are 3% stronger to keep the pace, see [simulation.md](simulation.md).
- The same run code gives different gems than before this change.

# New faces for the village

- All 20 villagers have a new painted face that matches the monsters. Each name keeps its own face, also in villages that were saved before.
- A hurt villager's face turns pale with a red edge, in place of the old bandage.

# Eight worlds

- There are now eight worlds. Each one has its own file for its enemies and boss, see [worlds.md](worlds.md).
- The Vampire Lord left World 1 for World 7, and the Mana Fish left for World 3. Basalt King is now the boss of World 2 and Tide Queen of World 3.
- Every world now has its own boss, at least five normal and four stronger enemies with their own pictures and rules, and rare cards to win from them.
- World 1 gets a Mimic and a Minotaur in place of the two foes that left.
- World 2: gems burn, and Basalt King floods the board with rising lava. He no longer petrifies.
- World 3: ink, stings and charged squares. The Tide Queen raises the water row by row. Flood Wight is gone.
- World 4: roots, flowers and stars. Briar Wyrm spreads vines that hold gems, and no longer heals.
- World 5: frozen gems, and a Yeti whose avalanche hits for each of them.
- World 6: packs, armor and venom. Old Tyrant stomps where its shadow falls.
- World 7: bandages, masks and pumpkins. The Vampire Lord rises from every coffin that still stands.
- World 8: spores, pods and floating rocks. The Hollow Star opens a black hole on the board.
- Enemies can have their own rules, mark gems, cover squares and add special tiles.
- Worlds 1 to 8 and the daily run were tuned again with the test bots. Boss 1 falls around run 6 and boss 2 around run 14, see [simulation.md](simulation.md).

# Cards that only bosses drop

- Every boss now has two cards of its own. A win has a 40% chance to drop one you have not seen yet. From then on that card can turn up in shops, rewards and packs, for every hero.
- The end screen shows the dropped card. The world picker shows how many cards of each boss you found, and the Cards tab under Career lists them all.
- Drops belong to the boss, not the world, so they move along with it. New ones go in `src/boss-cards.js`.
- Daily runs drop no boss cards and never offer them. A drop does not follow the run code.

# The village is slower in old worlds

- Village time no longer rushes by when a strong hero replays an easy world. One world back it takes 2 map rows to move the village one step, two worlds back 3 rows, and so on. The newest open world is unchanged, so nothing is slower for a hero still in World 1.
- This covers everything that uses village time: work, building, training, food, rest and healing.
- The village shows how many map rows are really left in the world being played. Rows that are left over count in the next run.

# Campfires across the map

- Campfires now show up most often in rows 6 to 10, so cards can be upgraded earlier. The row before the boss still always has them.
- Every start can reach a campfire before that last row. No road has more than two of them on the way.
- An old run code gives a different map than before.

# Village storage

- Shards, gold, items, cards and gear from the village go into a storage that belongs to the save, instead of straight to the hero being played. Wood, stone and other goods stay in the village as before.
- When a run starts and there is something in the storage, the player picks what to bring. A run can bring 10 items, 3 cards, 100 gold and the 2 pieces of each kind of gear the village can hold. Shards go to the hero for good. The rest lasts for that run.
- Between runs, a button on the Upgrades screen sends the stored shards to a hero right away.
- During a run the storage can be looked at, but nothing can be taken out.
- Run codes and "Play this run again" ask too. A code gives the same map and gems, and what you bring comes on top. The daily run never asks, so it stays the same for everyone.
- Goods can be sold at any time. The gold goes into the storage.
- Older saves keep their run, village and shards. Their storage starts empty.
- Test bots (60 campaigns for each way of playing, all heroes): the first boss still falls in run 7 to 8. The second falls in run 16 to 21 instead of 14 to 18, because village goods now help the next run instead of the current one.

# Elixirs: one-use boosts for one gem color

- Six new bag items, one per gem color. Ruby, Sapphire, Emerald, Topaz and Amethyst Elixirs double what red, blue, green, yellow and purple gems give. With a Diamond Elixir, 3 white gems are enough to clear a row.
- The boost lasts for the next match and everything that falls after it, then it is gone. Moves, cards and board powers all count. A swap that is undone, or a power that clears nothing, keeps it. A boost that is still waiting ends with the fight.
- Drinking one costs no move. Different colors can be active together. The boosted gems glow on the board.
- Shops sell them, enemies drop them, and the village can find them as a rare item.

# Repeats and old worlds pay less

- Playing the same run code again pays half as many shards as the time before: 100%, 50%, 25% and so on. The end screen and the Run Code screen show the pay. The first prize for beating a boss is always paid in full.
- Shards from village work follow the worlds in which the work was done. Work started in an old world could be finished in the newest one for full pay.

# Six features in one build

- Color picking, run codes, new gems, village work, achievement cards and controller support now work together.
- New gems, card effects and enemy tricks from every feature follow the run code.
- The daily run leaves out achievement cards, so it stays the same for everyone.
- With a controller, choosing a card or power that needs a place moves the highlight to the board, and the tiles a card would touch light up. Letters on the screen let you enter a run code.

# Pick the color with Inject Color

- Inject Color opens the same six colors as Recolor Gem, for every hero. It used to paint a random color, or always red for the Warlord and blue for the Templar.
- The gems around it that may also change are outlined. Each still has an 11% chance.
- A line it makes clears right away.

# Run codes and a daily run

- Every run has a code, such as W1-PWT9VW: the hero, the world and a seed. The pause menu and the end screen show it with a Copy button. Type a code under Run code on the title screen to play that run.
- The same code with the same hero upgrades, cards, village and moves gives the same map, enemies, shops, rewards and falling gems. The end screen can start the same run again.
- The daily run is one run per day with a fixed hero, world and upgrade levels, so it is the same for everyone. The first try each day pays shards, and the best result of the day is kept. It opens no heroes or worlds and leaves the village alone.
- A fight that starts over after a reload now has the same board as before.
- New code that affects a run must use `chance()` from `src/seed.js` instead of `Math.random()`. A test checks this.
- A code only gives the same run in the same version of the game.

# New gems keep the board moving

- New gems are 15% more likely to have the hero's own color. The Wildcard gets 15% more wild gems.
- Fewer stones fall as they pile up, and none fall once the board holds 10. Stones made by enemies are not limited.

# Steady work and fights in the village

- Wood, stone and food can always be gathered: the Old Forest, the Quarry and the Wild Wheat never leave the map. While one group is out, the next can already leave from the same place.
- Every other place comes and goes a little faster, and shows when it is about to leave. Gems, shards, iron and hides pay more per trip, because they are around less often.
- Workers can fight. Regular enemies pay a little gold and rarely an item. Rare ones pay better and can drop their own card. Epic ones pay shards and a sure item, and need a rank 2 fighter and a second worker.
- Fights hurt workers far more often than gathering, and pay nothing if the whole group gets hurt. They teach a worker 2 to 4 times as much.
- A village without a fighter always finds one with its next worker.

# 41 cards to unlock

- 41 of the 50 achievements now unlock a card. It joins the shops, packs and rewards from then on. Achievements you already have count right away.
- Career has a Cards tab with every unlockable card and how to get it.
- Some cards are aimed: pick a place on the board, then turn a square, mix a row, pull gems together or set off a bomb. Choosing the card again puts it back for free.
- Bomb Runner lets you swap a bomb with a gem beside it from your next turn. The gem has to match, or the bomb goes back. It uses a move like any other swap.
- Some cards are better if you wait: right after a color was cleared, for every turn in your hand, at a high combo, or after 40 gems of one color in a run. A card at its best glows.
- Season cards make one kind of gem fall more often for 3 turns.

# Controller support

- The whole game can be played with a controller, from picking a hero to the village. A small guide in the corner shows the buttons.
- Moving the mouse, touching the screen or pressing a key switches back at once.
- Questions such as "Start a new run?" now open inside the game, because a controller can't press the browser's own box.

# Pick the color with Recolor Gem

- Recolor Gem opens all six colors beside the gem you choose, and you pick one. It used to move to the next color in a hidden order.
- A line made by the new color clears right away, as it already did for cards that repaint gems.
- Choosing the same gem again, Escape or Cancel closes the colors without using the charge.

# A painted village

- The Wilds, the Far Wilds and the Village are painted in the same dark fantasy style as the monsters. Every place and building keeps its spot, colors and shape.
- A night valley with the lights of the village lies behind the boards.
- The top bar matches the rest of the game. Each board's button shows a picture of it, and food, wood, stone, ore, hides, gems, gold and shards have painted pictures everywhere in the village.
- Workers have painted portraits. Skin, hair, coat, hat and beard are the same as before.
- Chimneys smoke, the smithy's fire flickers and the mill turns, unless reduce motion is on.
- The pictures come from `tools/paint_village.py` and `tools/paint_faces.py`.

# Shop offers with their own looks

- Relics stand in a stone alcove with a gold rim. Things that get used up come in a leather pouch with a colored bottle. The same looks appear, smaller, on the relics you own and in your bag.
- The Merchant has a painted portrait and a wide poster on its own row, with the hero's power and cards.
- Fixed: the Sell Items screen showed the buying price next to the selling price, and refused items you could not afford to buy.

# Cards that look like cards

- Cards for your deck now have a playing card's shape, a metal frame, a painted picture, a name strip and a paper text box. They look the same in your hand, the shop, rewards and the deck screens.
- The frame shows where a card comes from: black iron for hero cards, then bronze, silver and gold by rarity, and violet for rare drops.
- Relics, supplies and other offers stay plain panels, and are shorter than the cards beside them.
- The price sits under a card, not on it.

# The village board shows the real reward

- The reward under a place now changes as soon as workers are put there or taken away. A raised reward turns green.

# A calmer end-of-run screen

- The summary is one panel in the middle: shards and career XP first, then new heroes, then achievements, then the run's numbers in one line.
- The layout fits any number of unlocks. Empty parts are left out, and after 6 achievements the rest wait behind a "Show more" button.
- Each achievement also says what it was for.
- Unlock pop-ups no longer cover this screen, because it lists every unlock itself.

# Orchestra music

- All seven songs are new. They are played by recordings of real strings, brass, woodwinds, harp and drums instead of a small sound bank.
- A new theme runs through every song. It is slower and led by strings on the title, map and village. The boss song has restless high strings, low brass and a quiet break in the middle.
- Songs are 88 to 128 seconds long before they repeat, up from 45 to 70, with several different parts each.
- Songs wind down before they repeat, so there is no jump from full orchestra to quiet.
- Regular fights have a lighter song than bosses, led by horns and trumpets, and the village has a slow, quiet one.

# Achievements survive a break

- Achievements earned before closing the game in the middle of a run are listed when that run ends.

# Cards come in during a fight

- The first group of 4 or more between enemy attacks draws 1 extra card. Fights still start with 2.

# A growing village

- The first finished job brings a second worker.
- Each extra worker at a place lowers the chance to get hurt. Extra workers now add 20% to the reward, not 50%.
- A team where everyone has the place's skill gets a bonus.
- Some places turn up as rare: they need 3 workers and pay 3.5 times as much.
- Great Hall levels 4 and 5 open the Far Wilds, a second map with 4 and then 6 places.

# Fewer injuries

- The chance for a worker to get hurt is halved at every place.

# Step 4: the village board

## Village

- The Command Table is now the Village: a painted map with places to send workers to, and a second view of the village itself. Workers are dragged onto a place, or tapped and then placed.
- Each place has room for a few workers. Finished places disappear, and new ones appear somewhere else.
- Workers have energy. Sending one costs a little, and idle rows, the inn and food bring it back.
- 14 skills, such as mining, fishing, smithing, healing and charm. Some places need one, and all pay more with one. Workers gain experience and ranks.
- Dangerous places can hurt a worker, who then needs time to heal. The Healer's House makes that faster.
- 10 buildings, each drawn on the village view and changing as it grows. They make food, gear, tonics, ink and boosts for the next fights, and teach new skills slowly.
- Workers can be hired in shops, found in lonely villages, and dismissed.
- Older saves keep their workers, supplies and buildings.
- What other games do, and what was used from it, is in [the research log](village-research.md).

## Music

- New music with sampled lute, harp, recorder, fiddle and horn. One theme runs through the title, map, village, shop, campsite, fight and boss songs. Details are in [the music notes](music.md).

## Messages and text

- Achievement messages are bigger, nearer the middle and a little see-through. Several wait their turn, and they also show over an open window.
- Goals of 20 or more also get a message with a progress bar halfway.
- Text that explained design decisions instead of helping the player was removed across the game.

# Step 3: the big playtest list

## Combos and enemies

- Clears set off by cards and powers now build the combo, even as the first action of a fight. Before, they only counted if a combo was already running.
- A group of 3 that falls into place adds 0.25. A group of 4 adds 1, and each gem past the fourth adds 0.25 more. Moving a gem for only 3 still ends the old combo, but what falls after it starts a new one.
- A white row clear sets off the bombs in its path. Only stone stops it.
- All enemies have 12% more health and 8% more attack.
- Six enemies got their own behavior. Green Slime feeds on green gems, Cave Rat steals gold, Skeleton Warrior shrugs off small red groups, Forest Troll heals unless burned, Goblin Scout gets bolder with each hit, and Vampire Lord drinks blood. The fight and map both explain it.
- A fresh board can no longer start with a finished line on it.

## Draw and discard

- All of your cards are now one deck: 4 hero cards plus the ones you find. You start a fight with 2 cards and draw 1 each time the enemy attacks. Bosses deal 2 extra cards at the start and 2 per attack.
- Played cards go to the used pile. Once every card has been used, they are shuffled into a new deck.
- Fireball, Mend and Iron Wall are no longer free at the start. You find them during a run.
- Cards are about a quarter weaker, but attack, heal and shield cards grow 15% per combo point.
- Two types. Instant cards work once. Lasting cards stay in play for some turns. 12 new cards bring the deck pool to 32.
- Cards have ranks 1 to 4. Old upgraded cards become rank 2.
- Two new talents (Quick Hands, Good Omen) and a relic (Loaded Sleeve) draw more cards.

## Hero gems

- Every hero can learn to charge gems of their own color, as a fourth choice in the level 9 talent. It is a board power that charges like Bloodrage.
- Blood Gems (Warlord) triple their damage and cost 3 health each. Thorn, Void, Crown Jewel, Prism and Storm Gems do the same job for the other heroes.
- A charged gem still counts as its normal color everywhere. Its bonus stacks with combos, shapes and Frenzy.

## Clearer screens

- **Turns:** the row above the board shows one gem for every move until the enemy hits, and the damage it will do. The next gem to be used pulses when you pick a gem to move.
- **What a gem does:** hover, or press and hold on a phone. The side legend is gone. The numbers include your upgrades and talents.
- **Art:** cards, talents, relics, powers, shop items, map stops and heroes have drawings instead of emoji. Credits are in docs/CREDITS.md.
- **Pause menu:** new look, with your talents, relics and powers as picture tiles.
- **Battle log:** bigger, and it fills the column. In dev mode it can be saved as a file, with the whole run in it.
- **Options:** master, music, battle and menu volume, three graphics levels, screen shake and move hints.
- **Music:** quiet music for the title, map, fights and bosses. The game plays it from notes, so there are no sound files.
- **Hint:** after 45 seconds without input a good move flashes. It looks for 4 or more gems first, then for moves in the bottom third.
- **Board size:** the option is gone. The board is always 12 by 12.

## Achievements and career stats

- **42 achievements:** big damage in one move or turn, combos, healing, clean wins, bosses, heroes and more. They pay nothing yet. Each one shows how far along you are.
- **Career stats:** totals and records over every run of a save, such as total score, most damage in a run, health healed, gold, gems by color and combos of 5, 10 and 20 or more.
- Open them from the title screen, from the pause menu during a run, or for any save in the save slots.
- The end screen of a run shows its damage, best combo, best turn, gems cleared and new achievements.
- Stats of a run join the career when the run ends. Replaying a fight after a reload never counts twice. Older saves start at zero, apart from bosses beaten and heroes unlocked.

## Items, shops, card ranks and strong enemies

- **Bag:** room for 10 items. Use them in a fight or on the map. They never cost a move.
- **Drops:** normal enemies drop an item in 4 of 10 fights: a herb that heals 4 to 6, Spark Dust for 0.25 combo (0.5 from level 6, 0.75 from level 12), or something to sell. Strong enemies always drop something better, and each kind favors its own item.
- **Rare cards:** each strong enemy has one card only it can drop, in about 1 of 8 wins. There are 11. Point at the enemy on the map to see its card.
- **Arcane Ink:** needed to raise a card's rank at a campsite. Strong enemies drop it and shops sell it. Upgrading used to be free.
- **Hero cards keep their rank forever.** They cost 1, 2 and then 3 ink. Other cards cost 1 ink and keep their rank for the run.
- **Shops:** 5 offers instead of about 10, picked from 10 kinds, with one on sale. Cards sometimes come at rank 2. You can sell items from your bag.

## Command Table

- **Workers** go out on jobs while you climb. Each row you finish on the map is one step of time. You start with one worker and a Great Hall.
- **Jobs** bring wood, stone, colored gems, gold, shards, a card, Arcane Ink or a new worker. The best ones take longer and are riskier. A hurt worker brings back half and rests for 4 rows.
- **Six buildings:** Great Hall (more workers and jobs), Gem Workshop, Card Workshop, Lodge, Infirmary and Market Stall.
- **Colored gems** boost a color for the run (+1 per gem, twice at most), become permanent shards, or sell for gold.
- **Three handmade cards** that exist nowhere else: Masterwork Blade, Gem Heart and War Council.
- Shops sometimes have a worker for hire.
- The camp belongs to the save. Losing a run keeps all of it. Boosts, gold and cards belong to the run.

## Hero balance

- Purple gems now hurt the enemy for the Arcanist, and yellow gems do for the Merchant. The Templar's blue gems hit harder. Arcanist and Templar damage grows with the combo.
- The Arcanist has 130 health, up from 115, and the Templar 145, up from 135.
- World 2 is a little easier than it was, to make up for the +12% health and +8% damage and keep the wait for boss 2 fair.

# Step 2: cards, new screens and saves

- Wild gems count as any color in every line they touch, for two colors at once if needed. A swap needs one real gem plus wilds. Falling gems need two, so a pair of wilds waits for the player.
- Every way up the map now has at least three forks.
- Cards replace spells. Each hero has 4 permanent cards and there are 20 deck cards. Cards cost mana, never a move. They come from strong enemies, shops, packs, mystery squares and sometimes normal wins. Campsites upgrade them and shops buy them back.
- Each hero starts with one board power. The rest stay hidden until a shop or the rare Old Master teaches them.
- Only the Warlord is open at first. Heroes unlock by progress, by hiring, or by a long combo.
- Three save slots, runs that resume from the map, and a dev mode with a separate save. Practice is gone.
- New map, reward, shop, campsite, talent, world and summary screens with enemy portraits and cave art. New effects for matches, cards and powers. They respect Reduce motion.
- Normal wins pay less: 3 to 6 gold, 5 to 9 XP, 10 health or 8 mana.
- Balance: combos past 9 grow a tenth as fast, delays count once per enemy attack, egg clusters bite for half a hit, and heroes, talents and enemies were retuned. See [the bot results](simulation.md).

Old saves become slot 1 under the same `gc_classes_v1` name. They keep every hero already played, plus those their boss wins had opened. Opening that save in an older build still works, but the older build ignores unlocks and saved runs. Revert the step 2 commits to roll back.

# Step 1: fifteen-row map and new balance

- The map has 15 rows. Rows 1 to 14 mix enemies, strong enemies, campsites, shops and mystery squares. Row 14 is always a campsite and row 15 is the boss. Paths join and split but never cross.
- A run covers one world. Beating its boss opens the next, up to World 5. Players pick any open world before a run. Each world back from the newest halves shards. Practice opens every world.
- Beating a boss for the first time pays 60 shards times the world number. Later wins pay 10 times the world number, before the older-world cut.
- A board with no legal swap is reshuffled for free instead of ending the run.
- The default board is 12 by 12. Each group in a combo after the first adds 50% instead of 100%. The combo readout shows the real multiplier.
- Enemy strength is set per world in `WORLD_STRENGTH`. See [the bot results](simulation.md).

World 5 borrows the World 1 boss for now. Saves need no migration. The saved board size is stored under a new name, so everyone starts at 12 once. Revert the step 1 commits to roll back.

# Shape and cascade matching

- Lines of one color that touch now clear and score as one shape of any size. Before, only the line through the moved gem cleared, so joining the middle of an H left its sides behind. This applies to swaps and cascades.
- H and E shapes have names and sounds, at any size and rotation. They pay the same as a plus: ×2.5 and 5 shards.
- After gravity, every finished line clears, including lines made only of new gems. This replaces the earlier rule that excluded fresh spawns.
- Smash Stone and Purge now cascade after their gems fall. They still cost no move. A cascade adds to a running combo but cannot start one.
- A wild that falls beside new gems can match them. A leftover shard gem that turns into the matched color joins that shape.

Random-swap measurements over 3,000 swaps on 13×13: boards left with a finished line fell from 35% to 0%, and damage per swap rose from 9.2 to 11.4. Combo bonuses, board size, enemies and saves are unchanged. Revert this change to roll back.

# Expedition playtest

Added a pause menu, practice, class wallets and refunds, career ranks, three boss-based hero unlocks and nine three-way talent tiers. Spells preserve combos and mana carries forward. Shop purchases are separate from free battle rewards, with a 2% chance of an extra trade. Four regions repeat with progressively stronger enemies.

The previous shared save remains under `gc_meta`. Class records use `gc_classes_v1`. Reopening an older build reads its original save and cannot see new progress.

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

## Combat interface and home playtest

- Class art follows hover and keyboard focus at the entrance. The map and battle use a quieter backdrop. New illustrated portraits cover all 16 enemies.
- Rebuilt the [combat HUD](screenshots/combat.png) with grouped stats, mute and volume controls, animated meters, clearer ability costs, a combo readout and a more legible log.
- Connected groups now count separately toward a combo after a four-gem opening. A gravity triple adds one. The timer is gone. A spent move that does not qualify resets the display to zero.
- Each gem color has a distinct sound. Four-matches, long chains, L, T and plus shapes have musical accents. Colored bursts trace connected matches and respect reduced motion.
- [Smash Stone](screenshots/smash.png) marks all legal stones and can be canceled without paying. Invalid targets no longer consume charges. A terminal match cannot detonate bombs in the next fight.
- The optional standalone file embeds the assets and scripts. The save format and original archive are unchanged. Roll back by reverting the merge or using the previous build. Keep existing browser data.
