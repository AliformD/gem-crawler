# Village rules and numbers

The lists are in `src/camp-data.js`, the rules in `src/camp.js`. One finished map row is one step, and the player sees it as one day.

## What work is worth

One untrained worker is worth 6 gold for one step in the wilds (`WORK_GOLD`). `GOOD_WORTH` says what one piece of each good is worth, so that worker brings, per step:

| Food, wood or stone | Hides | Iron ore or small gems | Shards | Gold |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 1.5 | 1 | 0.6 | 6 |

`spotPay` turns that into the pay of a place:

- Each friend makes everybody in the group bring 15% more. Two workers bring 2.3 times as much as one, three 3.9 times, four 5.8 times and five 8 times. The trip takes the same time.
- Uncommon places pay 15% more, rare ones 45%, epic ones 90%. Places that ask for a skill pay 25% more.
- Regions pay 1, 1.05, 1.1, 1.15 and 1.25 times. The goods a region is good for pay 25% more on top. The Homelands are the safest and best for food.
- Two goods from one place are rare and take three workers: the Great Hunt and the rich version of a common place. A Bandit Camp, which is a fight, takes two.
- Basic places have 1 or 2 seats. Iron Seams and Gem Veins have 4.
- A skill adds 25, 50 or 75%, and every level 10%.

To add a place, give it rows, need, seats, rarity and `goods` with shares that add up to 1. The amounts follow. A test compares every place with the fair wage.

## Food and energy

- A job costs each worker 1 food, or 2 when it takes 4 rows or more. Gathering food costs none, so a hungry village can always recover.
- A keeper stays at a farm, yard or pasture, uses no energy, and eats 1 food in 3 steps (none on a farm). Two fit from level 1, three at level 5. Each keeper brings 3 a step (`KEEPER_PAY`), and every level of the building 10% more. The right skill adds a third for each rank (`KEEPER_SKILL`), so 4, 5 or 6 at level 1. That is more than a common place in the wilds pays, on purpose: basic goods come from the village, and the wilds are for ore, gems, shards and rare finds. Friends help each other as in the wilds.
- An idle tired worker eats 1 food for 1 energy per step. Without food it takes two steps. Inn guests eat nothing and recover 2 to 5.
- Food can always be gathered in the Homelands, and wood or stone somewhere.

## Places come and go

4 places plus 0.4 for each worker wait at once. They wait 12 to 20 steps and stay when a new run starts. Gold clears one, and another is found there on the next step.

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

The tables here are from before December 30, when keepers brought 1 and only one fit at first. With 3 each, 12 villages reached Great Hall 2 to 10 at about run 4, 7, 11, 14, 18, 24, 27, 33 and 37, trade included. Whole games with 48 heroes (seeds 104 to 107) first won boss 1 on run 3 and boss 2 on run 9, against 3 and 8 with a pay of 2.

Whole games, policy `smart`, median run of the first win (goal for boss 1 and 2: run 5 to 6 and 13 to 14):

| Heroes, seeds | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before, 48, 100 to 107 | 6 | 13 | | | | | | |
| Now, 48, 100 to 107 | 5 | 13 | | | | | | |
| Before, 12, 200 to 201 | 6 | 13 | 20 | 29 | 37 | 41 | 59 | 63 |
| Now, 24, 200 to 203 | 5 | 13 | 22 | 28 | 41 | 50 | 58 | 67 |
