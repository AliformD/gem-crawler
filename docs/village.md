# Village rules and numbers

The lists are in `src/camp-data.js`, the rules in `src/camp.js`. One finished map row is one step, and the player sees it as one day.

## What work is worth

One untrained worker is worth 6 gold for one step in the wilds (`WORK_GOLD`). `GOOD_WORTH` says what one piece of each good is worth, so that worker brings, per step:

| Food, wood or stone | Hides | Iron ore or small gems | Shards | Gold |
| ---: | ---: | ---: | ---: | ---: |
| 3 | 2 | 1 | 0.6 | 6 |

`spotPay` turns that into the pay of a place:

- Each friend makes everybody in the group bring 15% more. Two workers bring 2.3 times as much as one, three 3.9 times, four 5.8 times and five 8 times. The trip takes the same time.
- Gold places (Trade Caravan, Sunken Wreck, Buried Hoard) pay half of that (`GOLD_PLACE_PAY`). Fights pay their gold in full, because they are risky.
- Uncommon places pay 15% more, rare ones 45%, epic ones 90%. Places that ask for a skill pay 25% more.
- Regions pay 1, 1.05, 1.1, 1.15 and 1.25 times. The goods a region is good for pay 25% more on top. The Homelands are the safest and best for food.
- Two goods from one place are rare and take three workers: the Great Hunt and the rich version of a common place. A Bandit Camp, which is a fight, takes two.
- Basic places have 1 or 2 seats. Iron Seams and Gem Veins have 4.
- A skill adds a third for each rank, and every level 10%.
- A rich place pays 0.9 of its main good and half of a second one. For each worker that is about 5 wood a step, against 3.5 for a pair in a new Lumber Yard and 5.5 for three in a level 5 one.
- Work in the wilds gives 1.5 XP for each step (`WILD_XP`), more for rarer places. A keeper gets 1 in 3 steps.

To add a place, give it rows, need, seats, rarity and `goods` with shares that add up to 1. The amounts follow. A test compares every place with the fair wage.

## Food and energy

- A job costs each worker 1 food, or 2 when it takes 4 rows or more. Gathering food costs none, so a hungry village can always recover.
- A keeper stays at a farm, yard or pasture, uses no energy, and eats 1 food in 3 steps (none on a farm). Two fit from level 1, three at level 5. Each keeper brings what a common place in the wilds pays, and every level of the building 10% more. The village is steady and needs no energy, the wilds teach more and have the rich places. What a building makes by itself (`GROWS`) stays at or below what one worker brings; a test checks it. Friends help each other as in the wilds.
- An idle tired worker eats 1 food for 1 energy per step. Without food it takes two steps. Inn guests eat nothing and recover 2 to 5.
- At the start and the end of every step, everybody at home who is not fully rested takes a free bed in an inn, the most tired first (`goToBed`). Guests count as free workers and can be sent to work at any time.
- Hurt workers heal at home on their own, 1 of 4 parts per step, faster with a Healer's House.
- Energy and food are taken when a worker is placed and come back in full until time moves, also when the worker goes straight to another place (`costBack`).
- Food can always be gathered in the Homelands, and wood or stone somewhere.

## Who can stand at a place

- A place that asks for a skill first takes somebody who has it (`placeProblem`). After that anyone may join, unless `everyone` is set.
- `need` counts workers of any kind. `crewLacks` says what a group is still missing; the spot, its card and the worker list show it, and those workers count as Waiting, not Working.
- A group that can't leave is sent home with its energy and food when the player leaves the village, and at the latest when a day passes (`sendShortHome`).

## Names, faces and death

- `WORKER_NAMES` has a list for men and one for women. Even faces are men and odd ones women. A new worker gets any free name and any of the least used faces of that kind.
- Only a fight of the highest rarity (`isDeadly`, now the Monster Den) can kill: `DEATH_RISK`, 1% for each worker. The last worker of a village never dies. The dead are kept in `camp().fallen`.
- With three level 6 fighters a Monster Den pays about 37 gold worth of shards per worker and day in the Homelands and 57 in the Lost Kingdom, plus a sure rare item. The best safe place for shards, the Old Mine, pays 23 and 35. Dens start at Great Hall 7 and are 4 of 100 fights there.
- `src/trophies.js` shows a monument for each boss in `profile.trophies`, once the painted sheet is cut (`python tools/village_new_sheets.py cut trophies sheet.png`). A win from before January 2027 has no date.

## Places come and go

4 places plus 0.4 for each worker wait at once. They wait 12 to 20 steps and stay when a new run starts. Gold clears one, and another is found there on the next step.

## More of the same building

`COPIES` lists the Great Hall levels that allow the first, second and third building of a kind. Each copy has its own plot, level, workers and order. Every item order makes `BATCH` (2) pieces, but ink and gear are made one by one. There are 49 plots next to the hall and 43 buildings, homes included. A plot costs `PLOT_PRICE`: gold, wood and stone, more for each one bought.

## Gems in prices

`gemsFor(colors, hall)` adds gems of two colors to every building level: small ones from Great Hall 4, big ones from 6, giant ones from 8. `BUILD_COLORS` says which colors. The Great Hall itself takes them from level 6 (`HALL_GEMS`).

## Runs and the village

- A run can take 6 items (`PACK_ITEMS`), plus 1 for each of the first four levels of the Great Monument.
- When a run ends, half of the items (the best ones first) and a quarter of the gold go to the storage: `bringHome` in `src/storage.js`. With the finished monument two thirds of the items.
- Monster Bait only works in the newest world and never on a boss, so it can't be farmed in an easy world.

## Late game

- **Big orders** (`src/orders.js`) come from Great Hall 3 with a Market, one at a time. They ask for 2 or 3 goods, and sometimes gems, worth `ORDER_SIZE × hall ^ ORDER_GROWS` gold, and wait 26 to 36 days. A quarter of the worth comes back in gold, the rest is something rare from `ORDER_PAY`.
- **The Shard Furnace** turns goods worth 120, 300 or 700 gold into 3, 8 or 22 shards. A shard costs 32 to 40 gold worth of goods here, against 10 when a worker finds it in the wilds.
- **Foil cards** (`src/foils.js`): every card but a hero's own four has a challenge picked from its kind. Finished, the Card Workshop can make it foil, if the card itself was made. A foil card adds `FOIL_COMBO` (0.5) to the combo when it is played, in every run but the daily one.
- **The Great Monument** has 5 levels, from Great Hall 5, 6, 7, 8 and 10.

## Pace

12 test villages, 14 steps per run, `node tools/village-income.cjs 12 60`. Goods are per run.

| Run | Great Hall | Workers | Average level | Food | Wood | Stone | Ore | Hides | Gems | Shards |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1.0 | 2 | 1.2 | 18 | 10 | 9 | 1 | 1 | 2 | 0 |
| 4 | 1.0 | 5 | 2.1 | 48 | 52 | 43 | 5 | 1 | 3 | 1 |
| 8 | 2.4 | 10 | 2.9 | 77 | 157 | 82 | 4 | 36 | 10 | 5 |
| 13 | 3.2 | 16 | 4.2 | 216 | 203 | 124 | 9 | 120 | 6 | 27 |
| 20 | 5.0 | 24 | 5.0 | 253 | 328 | 320 | 50 | 148 | 49 | 76 |
| 30 | 6.1 | 30 | 6.7 | 459 | 516 | 422 | 81 | 232 | 81 | 110 |
| 40 | 7.8 | 38 | 7.9 | 588 | 690 | 709 | 148 | 302 | 160 | 327 |
| 60 | 10.0 | 50 | 9.2 | 725 | 847 | 1,153 | 231 | 560 | 240 | 605 |

Great Hall 2 to 10 come at about run 5, 9, 15, 19, 26, 32, 39, 49 and 55. Workers are busy 91 to 96% of the time. A bot that never thinks about food still had none left on only a few steps in the first runs, and always recovered.

The table is from a village without trade, and it piled up food from about run 13 (489 by run 13, 2,375 by run 30). A village that trades keeps 80 to 260 food from run 13 on: it sells the rest to neighbors and buys the wood or stone its next building is short of, about 420 wood and 220 stone per run at run 30. Great Hall 2 to 10 then come at about run 5, 9, 13, 17, 23, 29, 33, 40 and 45.

The tables here are from before December 30. Now 8 villages reached Great Hall 2 to 10 at about run 4, 7, 12, 15, 20, 25, 29, 33 and 37, trade included. Everything is built around run 50 to 55. By run 60 such a village owns 21 to 31 of the 160 cards, has made 7 to 12 foils and filled 23 to 39 big orders. Until then goods and gold stay low: usually 500 to 1,500 of each good and under 3,000 gold.

Whole games, policy `smart`, median run of the first win (goal for boss 1 and 2: run 5 to 6 and 13 to 14):

| Heroes, seeds | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before, 48, 100 to 107 | 6 | 13 | | | | | | |
| Now, 48, 100 to 107 | 5 | 13 | | | | | | |
| Before, 12, 200 to 201 | 6 | 13 | 20 | 29 | 37 | 41 | 59 | 63 |
| Now, 24, 200 to 203 | 5 | 13 | 22 | 28 | 41 | 50 | 58 | 67 |
