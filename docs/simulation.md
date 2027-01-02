# Seeded combat study

## Small mana numbers that grow with Strength, Dec 31, 2026

Every hero starts with 18 to 25 maximum mana, plus 3 or 4 a level and 4 for each Attunement. All cards cost 15% less. Each level of Strength adds 13% to the damage of attack cards (`CARD_STRENGTH`, was 1/6) and half as much to their cost (`COST_SPEED`). Attunement gives 2 more mana per blue gem, then 1 for each level up to 5, then 1 every second level (`blueBonus`). `planner`, `"slop":0.5`, full health before each fight, 10 seeds, all six heroes, no cards from the village. Fights won:

| | Before | Cost half as fast as damage | Just as fast |
| --- | ---: | ---: | ---: |
| World 1, no upgrades | 85% | 85% | 85% |
| World 4, Strength 5, Attunement 3 | 54% | 55% | 52% |
| World 6, Strength 7, Attunement 4 | 57% | 55% | 57% |
| World 8, Strength 10, Attunement 5 | 30% | 24% | 26% |
| World 8, Strength 14, Attunement 15 | 53% | 47% | 46% |
| World 8, Strength 20, no Attunement | 25% | 24% | 24% |

- Turns in which the bot could not pay for a card it held, World 8 with Strength 14 and Attunement 15: 3% before, 15% at half speed, 32% just as fast.
- Average maximum mana in that World 8: 176 before, 112 now.
- A start at 20 mana does not make the first three rows harder: bots won 100% of those fights.
- Levers: `CARD_STRENGTH`, `COST_SPEED` and `ATTUNED` in `src/upgrades.js`, `mp` and `mpLevel` in `CLASSES`.

What a hero usually has on the first visit to row 6 of each world, from `smart` campaigns with the village (12 heroes, the median). Fireball is rank 1 in World 1 and rank 2 later, its damage is before combo:

| World | Enemy health | Strength | Maximum mana | Fireball costs | Fireball deals | Damage per mana | Fireballs in full mana | Full mana to beat the enemy with Fireballs alone |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1,262 | 0 | 32 | 10 | 80 | 8.0 | 3.2 | 5 times |
| 2 | 2,363 | 1 | 43 | 16 | 147 | 9.2 | 2.7 | 6 |
| 3 | 4,011 | 2 | 53 | 17 | 164 | 9.6 | 3.1 | 8 |
| 4 | 7,840 | 4 | 66 | 19 | 198 | 10.4 | 3.5 | 11 |
| 5 | 11,539 | 5 | 69 | 20 | 215 | 10.8 | 3.5 | 16 |
| 6 | 14,042 | 7 | 83 | 22 | 248 | 11.3 | 3.8 | 15 |
| 7 | 14,378 | 9 | 85 | 24 | 282 | 11.8 | 3.5 | 14 |
| 8 | 19,649 | 12 | 93 | 27 | 333 | 12.3 | 3.4 | 17 |

Median run of the first win in those campaigns, at most 70 runs. 12 heroes, so off by a few runs:

| | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 5 | 10 | 17 | 25 | 32 | 41 | 50 | 57 |
| Now | 6 | 9 | 17 | 23 | 33 | 36 | 47 | 51 |

## New card prices, mana pools and starting deck, Dec 31, 2026

1 mana buys about 8 damage, 3 health or 3 shield (printed number, before combo). Common cards start a little under that and are about even at rank 4, rare and boss cards start near it and end above it. Maximum mana was then 40 for the Warlord, 36 for the Sentinel and Merchant, 50 for the Arcanist and Templar and 45 for the Wildcard, and grows by 4 to 6 a level. Enemies did not change. `planner`, 6 seeds, all six heroes, no cards from the village. World 1 has no upgrades, World 4 and 8 have some and rank 2 and 3 cards:

| | World 1 | World 4 | World 8 |
| --- | ---: | ---: | ---: |
| Fights won, before | 86% | 60% | 39% |
| Fights won, after | 83% | 55% | 30% |
| Cards played a turn, after | 2.4 | 2.8 | 3.1 |
| Mana full, before | 23% | 43% | 54% |
| Mana full, after | 14% | 31% | 36% |

- The Heavy Strikes of the Warlord went up a little after this table was made.
- Median run of the first win, 2 seeds for each hero: boss 1, 2 and 3 on run 5, 11 and 17 (before: 3, 10 and 16). Few seeds, so off by a run or two.
- The Arcanist is the strongest hero, the Merchant the weakest in World 8.
- Levers: `mp` and `mpLevel` in `CLASSES`, `ATTUNED` in `src/upgrades.js`, `GOLD_PER_MANA`, `DECK_LEAST` and `DECK_LATE` in `src/cards.js`.

## Daily runs with fewer upgrades, Dec 31, 2026

The daily run lent far more than a player has. A World 6 daily gave 92 upgrade levels to the Wildcard, whose `smart` campaigns first reached World 6 with about 21. `DAILY_LEVEL` went from 4, 8, 12, 18, 25, 35, 38, 43 to 2, 3, 5, 10, 15, 20, 22, 30. The Wildcard gets 60% of that (`DAILY_HERO`), because it won all 16 of its daily runs before, and still nearly all of them in worlds 4 to 8 with the lower levels.

Daily runs won, no village. The first row has the new mana numbers, the others also have the cards that hit several times:

| World | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | All |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Old levels, `planner` (96 runs) | 100% | 92% | 92% | 92% | 83% | 83% | 92% | 75% | 89% |
| New levels, `planner` (384 runs) | 85% | 58% | 67% | 63% | 54% | 56% | 29% | 38% | 56% |
| New levels, `planner`, `"slop":0.5` (192 runs) | 42% | 13% | 17% | 17% | 21% | 8% | 4% | 8% | 16% |

By hero with the new levels, `planner`: Sentinel 71%, Wildcard 66%, Merchant 63%, Warlord 55%, Templar 47%, Arcanist 38%. World 7 was won 50% of the time in two earlier sets of 60 and 30 runs, so single worlds are off by up to 10 to 20 points. The levels stay above those of a usual first visit, because the daily run has no village, no made cards and only rank 1 cards.

## Shield Bash with a cap and dearer cards, Dec 30, 2026

Shield Bash costs 20 (was 6), needs a shield and takes at most 33% of the enemy's full health. Raise Shield costs 16 after a green gem, Living Stone 8 after 3 green gems for 1 stone (was 2), Second Wind 12, maximum mana 20 (was 18). Shield over the maximum counts 4 times too, because the cap now does the limiting. `planner` with rank 1 cards. "Slow" is `"slop":0.5`:

| | Runs | Won, before | after | Moves per won fight, before | after | Usual Bash, after | Hits held back by the cap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| World 1, slow | 160 | 19% | 12% | 10 | 13 | 299 | 43% |
| World 1, expert | 96 | 64% | 55% | 6 | 8 | 418 | 61% |
| World 2, slow | 128 | 3% | 4% | 16 | 20 | 394 | 35% |
| World 3, slow | 128 | 0% | 0% | 21 | 27 | 504 | 23% |
| World 4, slow, some upgrades | 128 | 1% | 2% | 27 | 32 | 345 | 11% |
| World 4, expert, some upgrades | 64 | 22% | 16% | 15 | 17 | 866 | 22% |

- Before this, the simulator dropped the part of Raise Shield and Frost Ward that goes over the maximum. Both columns are measured with that fixed, older tables are not.
- Levers: `BASH_MOST`, `BASH_FULL` and the costs in `src/cards.js`.

## The Merchant's gold, Dec 30, 2026

Angel's log: 3,078 gold in World 4, and Buyout was about 4% of the damage in the Dryad fight. `planner`, World 4, rank 1 cards, some shard upgrades (gold 4). "Slow" is `"slop":0.5`, "expert" is without it:

| | Slow, before (160 runs) | after (96) | Expert, before (64) | after (64) |
| --- | ---: | ---: | ---: | ---: |
| Moves per won fight, rows 4 to 11 | 56 | 33 | 35 | 19 |
| Runs won | 21% | 13% | 45% | 36% |
| Gold at the end | 2,984 | 204 | 4,766 | 208 |
| Moves to beat the Dryad | 131 | 85 | 98 | 32 |

- Without Buy a Card the slow bot won only 5 to 8%. Bribe draws a card now, which brought most of that back. More health (150) or more yellow damage changed little.
- Bought combo did not raise the wins of the bots. They buy it only right before a Buyout, with 150 gold to spare.
- A Bribe that starts at 30 gold killed bots by row 4, because there is little gold at the start.
- Rank 4 cards (64 slow runs): 50% won, 10 moves in rows 4 to 11. Hired Blades: 27 moves instead of 33.
- World 1, no upgrades: expert 52% before and after, slow 17% before and 9% after.
- Levers: the damage of Buyout, `BUYOUT_GOLD`, `BRIBE_GOLD`, `COMBO_FEE` and `COMBO_LIMIT` in `src/cards.js`.

## New talents for every hero, Dec 29, 2026

Every level of every hero now has one talent for damage, one for healing and one for utility. `planner` bots, 30 runs in each cell (before: 40 runs), share of runs won. One cell can be off by 9 to 18 points:

| | World 2, 1,200 shards, before | after | World 4, before (5,000 shards) | after (4,000 shards) |
| --- | ---: | ---: | ---: | ---: |
| Warlord | 70% | 70% | 68% | 50% |
| Sentinel | 63% | 83% | 20% | 63% |
| Arcanist | 78% | 93% | 50% | 93% |
| Merchant | 53% | 57% | 63% | 53% |
| Wildcard | 83% | 97% | 100% | 93% |
| Templar | 33% | 40% | 43% | 37% |

The two World 4 columns used different shard counts, so only big differences between them mean something.

- Late enemies have 4,000 to 22,000 health and bosses up to 51,000. The first new Meteor (once your maximum mana) took about 1.6% of that, so talents with a fixed number felt weak late. Most damage talents now grow with the combo (`talentHit`), and Meteor deals 4 times the maximum mana at the start of each turn at full mana.
- Random talents, 90 Sentinels in World 4 and 100 Arcanists in World 5, give or take 7 to 10 points a talent: the choices of one level are mostly within that luck. Keystone drew too many cards and now draws once a turn. It still won 62% beside 48%. Sanctum won 61% beside 42 and 44%.
- Purple gems at 3, 4 or 5 damage each made no difference for the Arcanist (72 to 80%), so they deal 5.
- Titan is not weak. World 5, 448 health at the start, 40 runs each: Titan won 33% in 181 moves, no home 30% in 255, Spiked Shield 25% in 282. It gives 1 damage per red gem for every 50 health, so +8 there. Only its text changed.
- World strengths stay the same. In a campaign before the last talent changes, 48 heroes with the `smart` bot beat boss 1, 2 and 3 on run 4, 9 and 13 (before: 6, 11 and 17).

## The hero rework, Dec 29, 2026

New hero cards, 15 health per level, combo cap 10, new talents and hero card ink 2, 5, 10. World strengths went up by about half: 3.7, 5.6, 7.2, 7.8, 6.4, 5.9, 5.1 and 4.4. Median run of the first win, `smart`, 18 heroes, seeds 5 to 7:

| | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| All | 5 | 9 | 17 | 23 | 36 | 38 | 44 | 62 |
| Merchant, new cards | 6 | 10 | 14 | 16 | 26 | 50 | 53 | over 60 |
| Wildcard | 2 | 5 | 9 | 12 | 14 | 15 | 18 | 22 |
| Templar | 12 | 26 | 41 | 65 | 71 | over 90 | | |

- The Merchant won all worlds in 8 runs with Nepotism and Appraise, which fed each other. Buyout and Corner the Market replace them. Median run of the first win, `smart`, 8 Merchants (seeds 1 to 8), at most 60 runs, by the gold Buyout takes for each combo point. The game uses 4:

| Buyout | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 gold | 4 | 8 | 13 | 18 | 27 | 54 | 55 | over 60 |
| 4 gold | 6 | 10 | 14 | 16 | 26 | 50 | 53 | over 60 |
| 5 gold | 5 | 9 | 14 | 18 | 29 | 48 | 51 | over 60 |
| 6 gold | 6 | 12 | 16 | 19 | 25 | 41 | 42 | over 60 |

- Differences of a few runs are luck with 8 Merchants, so the price matters little for the bots. A first Buyout also grew with the combo bonus of cards, so its damage grew twice with the combo. Now each point is worth the same.
- `planner`, 3 of each hero, before that last fix: boss 1 to 4 on runs 3, 6, 9 and 11 for the Merchant, 2, 5, 8 and 13 for all.
- Shuffle Up went from 5 mana to 9, because it won too much for the Wildcard at 5.
- The Templar is slow with the `smart` bot only. The `planner` beats boss 1 to 3 on runs 3, 5 and 9 with it, as with the others.
- Warlord talents measured again (World 3, 3,000 shards, 400 runs): choices of one level are within 11 points, except Quick Fury at 73% beside 60 and 60%. Red Thirst, Rally and War Drums have too few runs to judge.

## Warlord talents and the level 9 picks

Each `planner` bot took random talents, so every choice of a level can be compared with the two beside it. World 3 with 3,000 shards spent, no village. Share of runs won, give or take 4 to 5 points for the Warlord (400 runs):

| Warlord level | Damage | Healing | Utility |
| --- | ---: | ---: | ---: |
| 3 | Blade Honing 56% | Bloodlust 58% | Battle Lessons 52% |
| 5 | Quick Fury 57% | Execute 55% | Plunder 54% |
| 7 | Berserker 58% | Reversal 56% | Attunement 54% |
| 9 | Cleave 62% | Blood Pact 55% | Spoils of War 55% |
| 11 | Brand 58% | War Rations 56% | Quick Hands 63% |
| 13 | Duelist 57% | Mosaic 65% | Good Omen 56% |

- Levels 15 to 19 have too few runs to judge here. In World 4, starting at level 14, their choices were between 53 and 79%. War Drums, the 79%, was then cut from two cards to one and not measured again.
- In World 1 the Warlord ends a run around level 8 or 9, so many runs there do not reach level 9.
- Level 9 of the other heroes was tested with 180 to 200 runs each, about 6 points either way. The choices of one hero won within 7 to 18 points of each other, and the order changed between seeds. Thorn Armor started far behind (19%) because shields kept it from working, so it now answers every attack: 36%, beside 30% for Desperation and 48% for Fortress. Tithe went from 3 to 4 afterwards and was not measured again.
- Without Trophies the Warlord earns about 178 shards a run in World 3. The others earn 209 to 275.
- These numbers are from before the new hero cards, 15 health per level and combo cap 10. Newer ones are above.

## Less health in worlds 1 to 5, and shards by world

The `smart` bots with all six heroes, whole campaigns. `fight-rows.cjs` in the balance lab prints how fights go by map row. This is World 2 before the change, normal enemies, 143 runs:

| Map rows | Enemy health | Hero damage a move | Moves to win | Fights won |
|---|---|---|---|---|
| 1 to 3 | 1,715 | 190 | 9 | 98% |
| 4 to 7 | 2,835 | 209 | 14 | 93% |
| 8 to 11 | 4,269 | 255 | 17 | 82% |
| 12 to 14 | 5,618 | 329 | 17 | 92% |

Health grew 3.3 times over the map and damage 1.7 times, so late fights could be won but took twice as long. Heroes who reach the last rows are the stronger ones, so 92% is a little flattering.

Enemies of worlds 1 to 5 now have 30% less health (`EASED_HEALTH`), bosses too. Worlds 6 to 8 are unchanged. Each step back no longer halves the shards. Worlds 1, 2 and 3 pay a fixed share (`WORLD_PAY`), the first boss prize always pays in full, and village shards do not depend on the world. Run on which half of 60 heroes had beaten each boss:

| | Boss 1 | Boss 2 | Boss 3 |
|---|---|---|---|
| Before | 4 | 9 | 11 |
| Less health, all shards | 3 | 6 | 10 |
| Less health, 75, 85 and 95% | 3 | 7 | 12 |
| Less health, 60, 70 and 80% | 3 | 8 | 13 |

The game uses 70, 80 and 90%. Differences of one run are within the noise.

A hero with World 6 open and upgrades around level 25 (24 runs a world, at 75, 85 and 95%) won World 1 every time and earned 40 shards a run there, about 13 a minute. World 6 gave about 180 a run without its first prize, about 12 a minute.

With the final numbers, 18 heroes over whole campaigns beat bosses 1 to 8 on runs 3, 8, 14, 18, 26, 32, 44 and 59. Before, 24 heroes needed 4, 9, 12, 15, 27, 33, 39 and 52. So single fights are much shorter, but the number of tries is about the same: the smaller shard pay takes back what the lower health gives.

Daily levels for worlds 1 to 5 went down with the health, so that bots still win about three quarters.

## The village and fight update, joined

New village, trading and faster fights together, strengths unchanged from the section below. Median run of the first win:

| Bot, heroes, seeds | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `smart`, 84, 1 to 14 | 6 | 13 | | | | | | |
| `smart`, 30, 200 to 204 | 6 | 12 | 18.5 | 28 | 40 | 47.5 | 56 | 73 |
| `planner`, 36, 300 to 305 | 2 | 6 | | | | | | |

By hero, 84 heroes, boss 1 and 2: Warlord 3 and 11.5, Sentinel 5 and 12.5, Arcanist 9 and 23, Merchant 6.5 and 11.5, Wildcard 7.5 and 11, Templar 6 and 17.5. Six of the 84 had not beaten boss 2 after 26 runs.

Two readings. The goal (boss 1 on run 5 to 6, boss 2 on run 13 to 14) is set for `smart`. The `planner`, which plays every move out first, is about twice as fast, and was so before this update too (2 and 7). It beats boss 2 with the Arcanist on run 6.5 and with the Templar on run 7, so the slow numbers of `smart` with these two come mostly from the bot.

The Merchant before its changes: boss 1 and 2 on runs 3 and 7 (`smart`, 24 heroes) and 2.5 and 5 (`planner`, 6 heroes). No single change was enough. What helped most, on top of others, was fewer waits for the enemy, then the price of bought cards and Side Deal.

## Faster fights and more cards

Enemies attack twice as often for half the damage, a card is drawn every enemy turn, and 4 gems of the hero's color draw one more. Bots now draw 50 to 100% more cards per turn. Median run of the first win over each boss, `smart` bots:

| Heroes, seeds | Strengths | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 24, 200 to 203 | before the change | 6 | 12 | 20 | 27 | 34 | 41 | 49 | 63 |
| 48, 1 to 8 | new, World 7 at 3.6 | 6 | 13 | 19 | 26 | 35 | 43 | 55 | 69 |
| 30, 9 to 13 | new | 4 | 11 | 18 | 25 | 34 | 49 | 56 | 65 |

The new strengths are 2.45, 3.5, 4.6, 5.1, 4.2, 3.9, 3.4 and 2.9. With the old ones the first three bosses fell on runs 3, 8 and 11. First runs with a new save end on the same rows as before (72 heroes). Daily runs with the same upgrade levels are won 50% of the time (288 runs).

Before the update was joined the Merchant beat boss 2 around run 8, before the change around run 12. It draws the most cards, because yellow gems are more common for it and gold pays for missing mana. Dearer cards, dearer mana and weaker yellow hits did not change that much. The Arcanist and the Templar are still the slowest.

## The big village update, joined

Whole campaigns with the bigger village, homes, big gems and made cards together. Median run of the first win:

| Bot, heroes, seeds | Strengths | Boss 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `smart`, 24, 0 to 3 | old | 5 | 8 | 13 | 18 | 23 | 28 | 33 | 38 |
| `smart`, 24, 200 to 203 | now | 6 | 12 | 20 | 27 | 34 | 41 | 49 | 63 |
| `smart`, 48, 100 to 107 | now | 6 | 13 | | | | | | |
| `largest`, 36, 100 to 105 | now | 8 | 14 | | | | | | |

"Now" (before the faster fights) was 1.75, 2.4, 2.95, 3.2, 2.6, 2.4, 2.2 and 1.8. The goal is boss 1 on run 5 to 6 and boss 2 on run 13 to 14. The pace of the later bosses is our own choice. The bots still take much longer with the Arcanist and the Templar (boss 2 on run 15 to 23) than with the Warlord (9 to 11).

Village only, 20 villages, 40 runs, a home for one hero included, shards per run: 71 at run 16, 88 at run 20, 249 at run 30 and 549 at run 40. A hero's own upgrade costs 120 for the first level, 1,200 for the tenth and 2,400 for the twentieth.

Daily runs with 5, 10, 14, 20, 25, 35, 38 and 43 levels, policy `smart`, no village, seeds 301 to 308, 384 runs: 51% won, by world 65, 63, 58, 35, 54, 50, 44 and 42%. World 4 then went up to 22. With the levels from before, 21% of 96 runs were won.

## The bigger village

`node tools/village-income.cjs 14 50` plays only the village: 14 villages, 14 steps per run, a bot that builds in a fixed order and picks the group with the best pay for its time. What came in per run, at full shard pay:

| Run | Great Hall | Workers | Open places | Food | Wood | Stone | Ore | Hides | Colored gems | Shards |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1.0 | 2 | 6 | 12 | 25 | 27 | 2 | 3 | 3 | 0 |
| 4 | 2.0 | 3 | 14 | 18 | 85 | 55 | 5 | 2 | 2 | 0 |
| 8 | 3.0 | 7 | 23 | 32 | 204 | 204 | 6 | 21 | 21 | 3 |
| 13 | 3.7 | 10 | 28 | 60 | 339 | 302 | 53 | 31 | 82 | 79 |
| 20 | 4.5 | 13 | 33 | 71 | 493 | 578 | 93 | 45 | 179 | 186 |
| 30 | 5.0 | 16 | 34 | 109 | 429 | 486 | 59 | 97 | 374 | 385 |

The bot has built everything by about run 30. Shards at that point include cut gems. The bot sends people for the good it needs next, so a player who wants more hides or ore gets more of them. The first tuning paid 1,100 shards per run at the end, which was far more than a run itself.

Whole campaigns, 48 heroes, policy `smart`, seeds 71 to 78: half had beaten boss 1 by run 4 before and after. Boss 2 fell on run 10.2 on average before and 9.0 after, and 11.1 with no village at all. The village bot is also cleverer than the old one, so part of that is the bot. Shard prices are due to change in the same update.

## Hero upgrades and homes

Policy `planner`, no homes, 32 runs for each number, so each can be off by about 15 points. "Old" is 60 runs with the six upgrades every hero used to have. The Sentinel, Arcanist and Merchant were changed after a first round, so their row is 40 runs with nearly the final numbers (Mana Shield 10, now 12).

| Runs won, % | Warlord | Sentinel | Arcanist | Merchant | Wildcard | Templar |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| World 5, 3,500 shards, old | 40 | 20 | 40 | 35 | 35 | 25 |
| World 5, 3,500 shards, new | 47 | 48 | 55 | 48 | 28 | 31 |
| World 7, 7,000 shards, old | 18 | 15 | 15 | 20 | 23 | 10 |
| World 7, 7,000 shards, new | 31 | 30 | 8 | 28 | 22 | 22 |

A home at level 3 (30 runs a hero, before the last changes) brought World 5 to 67, 53, 47, 67, 67 and 37.

Whole campaigns with the bigger village and homes, seeds 71 to 78, 48 heroes each, before the last small changes. Mean run of the first win, then the median:

| Bot | Boss 1 before | Boss 1 now | Boss 2 before | Boss 2 now |
| --- | ---: | ---: | ---: | ---: |
| `smart` | 4.6 (4) | 4.7 (5) | 10.2 (10) | 9.7 (9) |
| `largest` | 5.7 (6) | 6.1 (6) | 11.3 (10) | 10.7 (9) |

The goal is boss 2 around run 13 to 14. Prices are not what decides this: three times the price growth moved boss 2 by only 1 to 2 runs. The strength of World 2 is the better place to change it, once every part of the update is joined.

Daily levels, policy `smart`, no village, seeds 201 to 208, 384 runs: 50% won, from 40% in World 7 to 60% in World 1. With the old levels it was 76%. The bot plays the Arcanist (16%) and Templar (25%) badly in these runs.

## Hero card ranks

All four hero cards at one rank, policy `planner`, 40 runs for each number at new ranks 3 and 4 and 20 at the others. Each can be off by 10 to 20 points. "Old 4" is rank 4 before the change. Damage is what the hero's own damage cards dealt in one boss fight, out of the boss's full health.

World 3, 3,000 shards, boss health 7,733:

| Hero | Damage at rank 1 | Old 4 | New 2 | New 3 | New 4 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Warlord | 78 | 174 | 397 | 597 | 1,129 |
| Sentinel | 72 | 75 | 424 | 841 | 1,785 |
| Arcanist | 145 | 332 | 287 | 464 | 986 |
| Wildcard | 70 | 75 | 319 | 810 | 1,014 |
| Templar | 101 | 173 | 315 | 578 | 1,266 |

The Merchant has no damage card. Runs won over all six heroes went from 69% at rank 1 to 81%, 84% and 91% at ranks 2, 3 and 4 (80% at the old rank 4). The Warlord at rank 4 was measured with Blood Price at 160 in half of the runs, and it is 135 now (rank 3: 85, now 75).

Whole campaigns, 24 heroes, policy `smart` with `"heroInk":true`: half had beaten boss 1 by run 3 (4 before), boss 2 by run 7 (8) and boss 3 by run 12 (13). After 30 runs a hero had bought 7.2 of the 12 ranks (8.0 before). No bot had a rank 4 card by then, because these bots spread their ink. 15 ink takes one card to rank 4.

## Sentinel, Wildcard and Merchant, with a bot that plans

The older bots played these three heroes badly. The policy `planner` plays each move out on a copy of the board with the hero's real rules before it chooses. Numbers from it do not compare with the older tables below. "Now" is with the changes to the three heroes.

Runs won, rank 1 cards, single runs, 80 for each number (40 in the middle row, so those are rougher). Each number can be off by about 10 points, or 15 in the middle row.

| | Warlord | Arcanist | Templar | Sentinel | Wildcard | Merchant |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| World 1, no shards, before | 54% | 48% | 55% | 19% | 28% | 20% |
| World 1, no shards, now | | | | 26% | 34% | 51% |
| World 1, 1,500 shards, before | 98% | 95% | 85% | 70% | 100% | 80% |
| World 3, 3,000 shards, before | 64% | 70% | 60% | 66% | 73% | 58% |
| World 3, 3,000 shards, now | | | | 68% | 76% | 61% |

With 3,000 shards the heroes were already close. The gap is at the start.

- Merchant: more yellow, Golden Streak and spending gold won 20% with the old yellow damage, the same as before. With 3 damage that grows with the combo they won 51%. Yellow 5% more often in the relative sense, not 5 points, won 43%.
- Golden Streak was played about 0.8 times a fight. The cap and the slower growth after a combo of 9 keep it from running away.
- Gold spent in fights did not empty the shop: in 60 runs, Merchants at the boss had 1.25 relics (was 1.22) and 5.3 deck cards (was 5.2). The bot keeps 60 gold back until the boss, so a player who spends it all will have less.
- Sentinel: 6 damage and 3 health for each row won 26% and 31% with the extra stones, but 80% in World 3, so it stays at 4 and 2.

## The six heroes side by side, and the Warlord's cards

Earlier bots never used Recolor, Inject or Extended Swap and hardly valued purple for the Arcanist, which hid how strong those heroes are. `"tricks":true` fixes both, and `"audit":true` writes down where damage and health came from. All numbers here use it, rank 1 cards, both policies, single runs.

World 1 without shards, seeds 401 to 520, 240 runs for each hero. The middle columns are per move, in rows 1 to 5.

| | Damage | From red | From own color | From cards | Red gems cleared | Won | Reached the boss |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Templar | 109 | 45 | 60 | 3 | 2.5 | 35% | 75% |
| Arcanist | 102 | 46 | 53 | 3 | 2.5 | 33% | 71% |
| Warlord before | 93 | 88 | | 5 | 3.1 | 23% | 51% |
| Wildcard | 77 | 74 | | 3 | 3.4 | 6% | 31% |
| Merchant | 57 | 48 | 6 | 2 | 2.4 | 8% | 31% |
| Sentinel | 53 | 37 | 8 | 3 | 2.0 | 5% | 53% |
| Warlord now | 116 | 108 | | 8 | 3.9 | 34% | 63% |

The Templar and the Arcanist hit with two colors, the Warlord only with red.

Won with shards, 240 runs for the Warlord and 120 for the others (80 each in World 5):

| | Warlord before | Warlord now | Sentinel | Arcanist | Merchant | Wildcard | Templar |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| World 1, 1,500 shards | 79% | 82% | 46% | 79% | 45% | 70% | 74% |
| World 3, 3,000 shards | 42% | 58% | 25% | 53% | 25% | 49% | 41% |
| World 5, 10,000 shards | | 68% | | 56% | | 53% | 40% |

Battle Trance for one more turn won 46%, 88% and 68% in the first three settings, so it lasts one turn. Blood Price without a limit on its healing won 45% against 35% in World 3 (older bot, first version of the card), so it has one.

## Shiny gems

2% of new gems are shiny and pay twice. The careful bot counts a shiny gem as two when it picks a move, but does not save it for a long combo. Campaigns of up to 26 runs, seeds 71 to 94, 288 heroes on each side. The mean counts a hero who never won as run 27.

| | Before | Shiny gems | Shiny gems, foes 3% stronger (now) |
| --- | ---: | ---: | ---: |
| Boss 1, median run (mean) | 6 (6.4) | 6 (5.8) | 6 (6.3) |
| Boss 2, median run (mean) | 14 (14.3) | 13 (13.3) | 13 (13.5) |
| Never beat boss 2 | 9 | 5 | 1 |

The strengths are now 1.6, 1.75, 1.95, 1.95, 1.5, 1.34, 1.19 and 0.93. Bosses 3 to 8 were not measured again in campaigns.

Daily levels, careful bot, no village, seeds 201 to 212, 288 runs for each number:

| Won | World 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 47% | 50% | 44% | 55% | 36% | 44% | 41% | 46% |
| Now | 51% | 54% | 44% | 60% | 40% | 45% | 44% | 45% |

The daily levels were not changed.

## A farm that grows food by itself

Campaigns of up to 26 runs with the village and all achievement cards, seeds 71 to 78, 96 heroes on each side. The bots build the farm first. The mean counts a hero who never won as run 27.

| | Before | After |
| --- | ---: | ---: |
| Boss 1, median run (mean) | 6 (6.0) | 6 (6.4) |
| Boss 2, median run (mean) | 13 (13.7) | 13 (13.5) |

The extra food does not change the pace. The bots don't sell food at the Market, so what a player earns that way was not measured.

## Eight normal and five stronger enemies in every world

25 new enemies, and `placeFoes` spreads them over the map. 1,500 maps for each world, five random roads on each. The numbers hardly differ between worlds, so this shows the lowest and highest.

| | Before | After |
| --- | ---: | ---: |
| Fights on one road | 8.5 | 8.5 |
| Different enemies on one road | 4.7 to 5.5 | 7.3 to 7.4 |
| Repeats on one road | 3.1 to 3.9 | 1.1 to 1.2 |
| Same enemy twice in a row, per road | 0.9 to 1.3 | 0.02 |
| Forks that offer the same enemy twice | 22 to 29% | 0.01% |

Campaigns of up to 26 runs, seeds 71 to 82, 144 heroes on each side: boss 1 falls on run 6 and boss 2 on run 14, the same as before.

Daily levels, careful bot, no village, seeds 201 to 212, 288 runs for each number:

| Won | World 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 46% | 51% | 46% | 52% | 41% | 45% | 41% | 48% |
| After | 47% | 50% | 44% | 55% | 36% | 44% | 41% | 46% |

The differences are small enough to be luck, so no world or daily level was changed. The bots do not work around traps or nests and do not hold back cards.

## Eight worlds together

Campaigns with the village, storage, slower village time, campfires and elixirs all in one build. Each cell is the median run in which a boss first falls.

Bosses 1 and 2, up to 26 runs. A hero who never wins counts as later than run 26.

| Strength of World 1 and 2 | Seeds | Heroes | Boss 1 | Boss 2 | Never beat boss 2 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1.7 and 2.55, before | 61 to 72 | 144 | 7 | 23 | 54 |
| 1.55 and 1.7, after | 71 to 82 | 144 | 6 | 14 | 9 |

All worlds with the strengths of that time (1.55, 1.7, 1.9, 1.9, 1.45, 1.3, 1.15, 0.9), seeds 73 and 74, 24 heroes, up to 120 runs:

| Boss | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Median run | 6 | 14 | 23 | 32 | 44.5 | 60.5 | 78 | 95 |

The strength number falls in later worlds because health also grows by 1.32 and attack by 1.17 with every world. The total still rises each time. With the old strengths, boss 3 fell on run 45 and most heroes never beat boss 5 in 110 runs (seeds 71 and 72).

Daily runs, careful bot, 144 runs for each world at the levels in `src/daily.js`:

| World | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Upgrade level | 5 | 10 | 13 | 19 | 21 | 28 | 33 | 36 |
| Won | 40% | 48% | 52% | 52% | 40% | 47% | 46% | 50% |

The bots do not aim at coffins, lava, vines or the black hole, so a player who does should win a little sooner. The tables further down were measured with older strengths.

## Does an old world speed up the village?

Goods (food, wood, stone, ore, hides and colored gems) per minute with a full village: 10 workers, level 5 hall. Six heroes, 4 seeds and 4 runs each, 96 runs per number. Minutes are counted as in the next section.

| Newest world | Upgrades | Old world | Old world, before | Old world, now | Newest world |
| --- | ---: | --- | ---: | ---: | ---: |
| 2 | 20 | World 1 | 38.3 | 19.1 | 23.5 |
| 3 | 28 | World 1 | 43.8 | 14.4 | 20.2 |
| 3 | 28 | World 2 | 26.2 | 14.4 | 20.2 |
| 5 | 60 | World 1 | 60.5 | 9.9 | 23.3 |
| 5 | 60 | World 4 | 24.9 | 13.8 | 23.3 |
| 5 | 110 | World 1 | 71.7 | 12.3 | 27.6 |
| 5 | 110 | World 3 | 41.7 | 13.2 | 27.6 |
| 5 | 110 | World 4 | 34.4 | 17.2 | 27.6 |

Before, World 1 was the fastest place for the village at every stage. Now the newest world is. The bots spend one minute per run on the map and the village; a faster player gains a little more from old worlds.

Since December 30, 2026 every old world takes 2 rows a step, not one more for each world back. Angel chose this. A hero with World 6 open passes about 5 times as many rows a minute in World 1 as in World 6, so the village now grows about 2.5 times as fast there. Arcane Ink and the better cards take longer in return.

## Campfires in the middle of the map

20,000 maps on each side. The row before the boss always has campfires and is not counted here.

| | Before | After |
| --- | ---: | ---: |
| Campfires per map | 2.5 | 3.4 |
| A road picked blindly has no campfire | 40% | 21% |
| Starts that cannot reach any campfire | 9% | 0% |
| Most campfires on one road | 4 | 2 |

Campaigns of up to 26 runs, seeds 61 to 68, 71 to 78 and 81 to 84, 240 heroes on each side:

| | Before | After |
| --- | ---: | ---: |
| Boss 1, median run | 7 | 7 |
| Boss 2, median run | 18 | 17 |
| Beat boss 2 | 210 | 211 |
| Level at the end of a run | 11.5 | 11.3 |
| Has ink at an early campfire | 42% | 39% |

One world at a time with fixed upgrades (the daily levels, no village, careful bot), 192 runs per number:

| Won | World 1 | World 2 | World 3 | World 4 | World 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before | 41% | 18% | 21% | 10% | 13% |
| After | 37% | 23% | 24% | 10% | 10% |

The differences go both ways and are small enough to be luck, so no enemy or daily level was changed.

## Elixirs

Campaigns of up to 26 runs, seeds 61 to 84, six heroes, two policies, 288 heroes on each side.

| | Before | With elixirs |
| --- | ---: | ---: |
| Median run of the first boss 1 win | 7 | 7 |
| Boss 1 beaten by run 4 | 76 | 73 |
| Median run of the first boss 2 win | 17 | 16 |
| Beat boss 2 | 253 | 253 |

With the boost set to 1, so elixirs do nothing, boss 2 also falls on run 16, so that change does not come from the boost. The bots drink only about one elixir every three runs, at a combo of 2 or more, and never buy one. A person who saves several for a boss gets more out of them, which this does not measure.

## Is an old world worth farming?

Shards per minute for a strong hero, six heroes, 3 seeds and 3 runs each, every achievement card open. A minute counts 2.5 seconds per move, the animations and one minute per run for the map. "Upgrades" is the level of Strength and Vitality.

| Newest world | Upgrades | World 1 | Newest world |
| --- | ---: | ---: | ---: |
| 2 | 13 | 6.5 | 13.2 |
| 4 | 31 | 1.9 | 16.8 |
| 5 | 60 | 0.9 | 13.9 |
| 5 | 110 | 1.0 | 20.9 |

With a full village (10 workers, level 5 hall) the last row becomes 4.2 against 41.6. World 1 then also brings about 55 colored gems per run, the same as any world. Colored gems do not follow the pay of a world, and 8 of them can be cut into 6 shards.

## All six features together

Inject colors, village work and fights, run codes, achievement cards, hero colors and controller support in one build. 48 heroes each, seeds 61 to 64, up to 26 runs.

| Build | Boss 1, median run | Boss 2, median run | Beat boss 2 |
| --- | --- | --- | --- |
| Before these features | 7 | 19.5 | 36 of 48 |
| Together, no achievement cards open | 6 | 17.5 | 44 of 48 |
| Together, every achievement card open | 7 | 15 | 43 of 48 |

A hero who has not beaten the boss counts as later than run 26. Daily runs were won 47% of the time over 240 tries, from 33% in World 5 to 56% in World 3, so the daily upgrade levels stay as they are.

## Achievement cards

Campaigns of up to 18 runs with the careful bot, seeds 61 to 84, six heroes, 144 heroes on each side. `"earned":true` opens all 41 cards from the first run, which is more than a real player has.

| | Cards closed | Cards open |
| --- | ---: | ---: |
| Median run of the first boss win | 8 | 7 |
| Boss wins in runs 1 to 4 | 6.5% | 5.8% |

Every new card was played by the bots. They aim simply and do not hold cards on purpose, so a person can get more out of them. Bots never move a bomb with Bomb Runner.

## Step 4: the village

Same command as step 3. Bots send workers, build and craft in the new village. A dash means half of those heroes had not done it yet when the test stopped, after 14 runs for the first row and 26 for the others.

| Median run of the first win | All | Warlord | Sentinel | Arcanist | Merchant | Wildcard | Templar |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boss 1, seeds 61 to 64 | 10 | 11.5 | 9.5 | 9 | 11.5 | 8 | - |
| Boss 1, seeds 71 on | 10 | 9.5 | 8.5 | 11.5 | 12.5 | 8.5 | 18.5 |
| Boss 2, seeds 71 on | 23 | 19.5 | 19.5 | - | - | 16 | - |

The step 3 build beat boss 1 at run 11 on seeds 61 to 64, so the village did not change the overall pace. The Templar is slower than the others in both tests (12 in step 3). There are only a few heroes in each cell, so single numbers move around a lot.

## Step 3: all systems together

`node tools/simulate.cjs '{"mode":"campaign","seeds":[61,62,63,64],"max":26,"stop":2}'` plays heroes that keep their shards, card ranks and camp between runs. Six heroes, two policies, 48 heroes in all. The bots use items, ink, loot, hero gems and the Command Table.

| Median run of the first win | All | Warlord | Sentinel | Arcanist | Merchant | Wildcard | Templar |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boss 1 | 11 | 9.5 | 10 | 17.5 | 9 | 7.5 | 12 |
| Boss 2 | 22.5 | 22.5 | 13.5 | over 26 | 22.5 | 16.5 | over 26 |

- Each hero has only 8 results here, so one hero's number can move by several runs. With other seeds boss 1 fell on run 9 for the middle hero, and every hero was between 7 and 12.
- After this table the Arcanist's purple gems went from 4 to 5.5 damage. On the same seeds that moved the Arcanist's first win to run 14.5.
- Boss 1 used to fall around run 5. It was moved back on purpose.
- Worlds 3 to 5 were not measured again after these changes.
- Bots never use Extended Swap, Recolor or Inject. They do not show how hard the game feels to a person.

## Step 2: cards

`node tools/simulate.cjs '{"mode":"campaign","seeds":[61,62,63],"max":24,"stop":2}'` plays heroes that keep their shards between runs. Six heroes, two policies (a careful player and one that just takes the largest match).

| Median run of the first win | All | Warlord | Sentinel | Arcanist | Merchant | Wildcard | Templar |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Boss 1 | 5 | 3.5 | 7 | 7 | 6.5 | 4 | 5.5 |
| Boss 2 | 13 | 15 | 14.5 | 11 | 13 | 11 | 13 |

- Before retuning, cards and wild gems let most bots win on their first or second run. Combos of 40 multiplied damage by 20, so growth slows past Combo 9.
- Unlimited delays let the Merchant and Arcanist stop enemies from ever acting. One delay per attack cut the Arcanist's test wins from 65% to 12%, level with the others.
- Talents were compared by giving heroes random ones. With 180 runs per hero, no talent moved the average result by more than about half a row. Later tiers have fewer samples.

The bots do not use Extended Swap, Recolor or Inject, and they count moves faster than people do. Worlds 3 to 5 have only light testing.

## Expedition playtest

The comparison used `node tools/simulate.cjs 3` with three seeds, six classes, two policies, three board sizes and two upgrade states. It stops at the first boss. The previous local build included spell combo retention. Its bots bought between fights. Expedition bots choose healing first, then the first free card, and buy the first affordable relic at each shop. These are comparisons of the whole builds. The three Expedition trials isolate the damage curve.

| Build | Fresh clears / 108 | Upgraded clears / 108 | Mean actions per encounter |
| --- | ---: | ---: | ---: |
| Previous | 15 | 21 | 12.51 |
| 35% extra HP | 22 | 30 | 14.72 |
| Extra HP and 2% additional attack per map step | 15 | 23 | 14.16 |
| Extra HP and 3% additional attack per map step | 13 | 24 | 13.64 |

The selected 2% curve gives the first boss 16% more attack, leaving the opening encounters at the original attack. World transitions compound health by 32% and attack by 17%. The selected build averaged 36.5 simulated seconds per encounter including 1.5 seconds per decision. Human timing and later-world balance need playtesting. Wildcard cleared only 2 of 36 starts with a policy that cannot use its extended range. Arcanist cleared 4 of 36 with limited spell usage.

## Earlier revival study

Run `node tools/simulate.cjs` for CSV summaries or append `--raw` for a JSON array of fights. The optional integer argument sets the number of seeds (default 8, starting at 1). Append `--baseline` to run exactly the same harness against PR #2 at 77fb926. That option requires the Git object locally. A shallow checkout may need `git fetch origin 77fb92659a7d747c7225d922cc7a360b76e25048`. The normal run needs only Node and the working tree.

Each sweep covers sizes 12, 11, 13 in that order, six classes, no permanent bonuses or one of each, and two policies per seed. The harness loads the real scripts into an isolated Node VM, overrides dimensions, seeds Math.random with a 32-bit linear congruential generator and replaces rendering, sound and timers. Each run takes the leftmost starting node and first outgoing edge, passes through shops, takes the first available skill per offered tier and buys the first affordable relic card if offered. No consumables or board powers. After each ordinary route, a separate stress test starts directly at the depth-eight dragon with no acquired items or levels. These stress tests never enter route summaries.

- Both policies scan adjacent pairs in row order, including diagonals and excluding identical tiles. They rank swaps by total lengths of lines through the two endpoints, with the first tie winning. Swapped wilds adopt in game order. Neither policy plans ahead or uses extra swap range. Both use Fireball to finish at 20 HP or less, or if no swap exists, with at least 10 MP.
- **Largest** weights all colors equally.
- **Combat** weights attack gems (or the required shield color while blocked) ×6, green below half health ×4 and blue ×2. Other colors count once.

The harness uses actual swaps, gravity, cascades, enemy turns and victory rewards. A fight ends on death, defeat, no chosen action or 100 actions. Time estimates include requested animation waits and 1.5 seconds per decision, with the four-second combo timeout simulated only for the historical baseline. They exclude navigation, real thinking time and rendering. The seed set samples only eight map layouts. These policies measure sensitivity to rules and pacing, not human skill or enjoyment.

## Reading the output

Runs count depth-zero starts. Clears count defeated dragons. Fights and wins are encounter counts. Other columns are per-fight means except choices, which counts candidate swaps per action. Special counts opening stones, bombs, shards and wilds. Cascades exclude the initial match. Damage is net enemy HP reduction per action including enemy healing. Received, healed and mana measure changes between actions, so simultaneous gains and losses can cancel. Gold is net of rewards and purchases. XP includes kill rewards. Skills, relics and level are cumulative at fight end. Compare depth groups for the power curve, with survivorship bias. For run totals or first skill timing, group non-bossOnly JSON rows by size, class (cls), seed, policy and upgraded, then sum per-fight flows or locate the first positive skill count.

## Trials on Node 24.22.3

The PR #2 baseline cleared 0/576 routes. After the stability fixes the same policies cleared 1/576, and only 9 runs reached the dragon. Trying progressively less punishing encounter numbers in memory yielded the following results. Each row includes the preceding changes. These are experimental values, independent of which settings ship.

| Trial | Change before normal depth scaling | Clears out of 576 |
| --- | --- | ---: |
| 1 | Elite HP ×0.70 and ATK ×0.55, dragon HP 550→330 and ATK 145→45, Colossus heal 25%→5%, mage shield goal 18 + 2×floor → 6 + floor | 46 |
| 2 | Colossus HP 700→480, ATK 65→60, interval 1→2. Orc HP 550→425, ATK 90→82, berserk bonus 40→15 | 65 |
| 3 | Both casters attack every 2 turns instead of every turn | 74 |

### Trial 3

| Grid | Route clears | Choices per action | Cascades per fight | Opening specials | Actions per fight | Estimated fight seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 24/192 | 53.18 | 6.62 | 17.31 | 16.76 | 43.55 |
| 11 | 10/192 | 40.84 | 5.81 | 14.63 | 18.05 | 46.17 |
| 13 | 40/192 | 67.45 | 7.14 | 20.16 | 14.64 | 38.94 |

Caster fights improved from 13/75 Witch and 0/23 Mage in trial 2 to 47/90 and 11/23. Dragon wins were 74/185 encounters. Across 96 starts per class, Warlord cleared 22 and Merchant 16. Sentinel, Arcanist, Wildcard and Templar each cleared 9. Combat cleared 34/288 and Largest 40/288. One upgrade in every category increased clears from 20/288 to 54/288. Class comparisons are sensitive to omitted powers, spells and shopping decisions.

The trial averaged 81 actions and about 211 simulated seconds per start, including losses. Mean levels at depths 0, 4 and 8 were 1.69, 4.40 and 5.86. At those depths mean skills rose from 0 to 0.78 to 1.04 and relics from 0.13 to 1.16 to 2.08. More routes surviving longer raised average net gold per fight from 21.29 to 36.93, XP from 34.47 to 54.06 and shards from 4.90 to 6.52 compared with the stable untuned build. Test longer runs and intentional shopping before changing prices or progression caps.

## Release comparison

The final [CSV](balance.csv) includes the connected white sweep, no-swap defeat, skill fixes and reward purchases after skill selection. Earlier trials skipped the reward on skill floors. Use the final CSV for current values. The legacy baseline simulates continuing past the skill screen to compare combat despite the original progression bug.

- All three encounter trials were retained. Across 576 routes, clears increased from 0 on the merged foundation and stability build to 79. Of 197 dragon encounters, 79 ended in victory. Fresh runs cleared 20/288 and upgraded runs cleared 59/288. The separate dragon stress test cleared 49/576.
- The final default is 13×13. It offered 67 candidate swaps per action, averaged 38 simulated seconds per fight and cleared 43/192 routes. The 12×12 option averaged 54 candidates, 42 seconds and 22 clears. The 11×11 option averaged 41 candidates, 44 seconds and 14 clears. Smaller grids offer larger touch targets and fewer escape routes. Spawn rates are unchanged.
- A class trial tested 135 starting HP instead of 120 for Arcanist, Wildcard and Templar, plus a Merchant gold multiplier cap of 1.5 instead of 2.5. Templar clears rose from 6 to 10 of 96. Merchant clears fell from 21 to 14 and net gold per encounter from 92 to 66. Those two changes shipped. Extra HP did not improve Arcanist or Wildcard results and was dropped. The final Contagion fix also restricts conversion to ordinary neighbors.
- Final class clears per 96 starts were Warlord 22, Sentinel 14, Arcanist 4, Merchant 14, Wildcard 15 and Templar 10. Arcanist merits human testing with intentional spell use. Neither bot exploits triple casting well. There is no evidence here for changing permanent upgrade caps.


## Home playtest

Run `node tools/simulate.cjs` to regenerate [the current CSV](home-balance.csv). The earlier [release CSV](balance.csv) remains available for comparison. The two policies and eight seeds are the same. Ending a fight immediately on a lethal wave changes subsequent random draws, so these are aggregate comparisons.

| Measure | Before | Home build |
| --- | ---: | ---: |
| Route clears | 79/576 | 210/576 |
| Fresh clears | 20/288 | 84/288 |
| Upgraded clears | 59/288 | 126/288 |
| 13×13 clears | 43/192 | 100/192 |
| 12×12 clears | 22/192 | 63/192 |
| 11×11 clears | 14/192 | 47/192 |
| Mean actions per encounter | 15.91 | 10.93 |
| Estimated seconds per encounter | 41.44 | 28.35 |

The combo now includes connected clears across cascades and continues across qualifying swaps regardless of elapsed time. These changes increase damage and interact with class passives. The home build keeps the existing enemy and class numbers. The bot policies never exploit extended range. Watch for long early streaks and whether upgraded characters bypass too many enemy actions in human play.

## Step 1 campaign pacing

Bots played whole campaigns on a 12 by 12 board, starting each hero with nothing and buying shard upgrades between runs. They used the real map, stops, prizes and shard pay. Two swap policies and all six heroes were tested. The numbers show the run on which half of the heroes had beaten each boss.

| Heroes | Boss 1 | Boss 2 | Boss 3 | Boss 4 | Boss 5 |
|---|---|---|---|---|---|
| 48, used for tuning | 5 | 14 | 26 | 44 | 59 |
| 24, fresh seeds, stopped at boss 3 | 5 | 15 | 30 | | |

Thirteen of the 48 had not beaten boss 5 after 75 runs. The spread is wide: the middle half beat boss 1 on runs 3 to 10, and the slowest hero needed 24. Wildcard and Arcanist are slower than the others.

A hero with World 3 open earned 12 shards per ten minutes in World 1, 23 in World 2 and 52 in World 3, so the newest world is the best place to earn.

Enemies are softer than the final plan because cards and the camp do not exist yet. Bots do not show how hard the game feels to a person.

## New gem odds

Bots played fights that could not end, to see how the board ages. Averages over moves 41 to 50, for the Warlord, Sentinel, Arcanist, Merchant and Templar, 30 fights each:

| | Before | 15% hero color, stones slow down toward 10 |
|---|---|---|
| Stones on the board | 11.8 | 6.9 |
| Swaps that match | 25.7 | 31.2 |
| Swaps that clear 4 or more | 1.25 | 1.57 |
| Hero gems cleared per move | 0.94 | 1.24 |

The color boost alone did not stop the board from drying up. The stones were a large part of it.

Bots also played 1,080 single runs per version in each of the first two worlds, with a few upgrades and none bought between runs. World 1 wins went from 4.2% to 7.0% and the average run ended 0.65 rows later. World 2 wins went from 0.6% to 1.2%. A 20% boost gave nearly the same result as 15%.

Whole campaigns, 72 heroes per version, kept their pace: half had beaten boss 1 by run 7 both before and after, and the middle half took 5 to 10 runs both times.

## Cards brought from the Card Workshop

Bots played whole campaigns, 36 heroes per row, always bringing the same cards. The numbers are the run on which half of the heroes had beaten each boss.

| Brought every run | Boss 1 | Boss 2 | Boss 3 |
|---|---|---|---|
| Nothing | 4 | 9 | 15 |
| Fireball, rank 1 | 4 | 10 | 15 |
| Lightning, rank 3 | 4 | 10 | 14.5 |
| 2 attacks, rank 2 | 4.5 | 10.5 | 16 |
| 4 attacks, rank 3 | 4 | 11 | 17.5 |

Brought cards do not speed bots up. They play every attack they draw, so four extra ones push out their hero cards and use up the mana. A person who builds around the cards will gain more than this shows.

The table is from before the bigger village. With that village doing the work, 48 heroes owned no made card by run 5, 1.5 by run 8, 3 by run 12 and 4 by run 16, out of more than 130. Bosses fell on runs 4, 10 and 17.

`node tools/village-income.cjs` plays only the village and also shows the cards. In 20 villages the first card came on run 7 and 12 were made by run 30. A run could bring 2 cards from run 11, 3 from run 20 and 4 from run 25.

## Shield Bash and a full shield

Shield Bash counts a full shield 4 times, and the combo makes the whole hit stronger. Bots played single runs with the same upgrades before and after. `slop` 0.5 makes half of the moves at random, because the planner is about twice as fast as a person. Moves are per won fight.

| World, card rank, player | Moves before | Moves after | Wins before | Wins after |
|---|---|---|---|---|
| 4, rank 1, slop 0.5 (80 runs) | 40 | 23 | 4% | 1% |
| 4, rank 1, planner (60 runs) | 24 | 14 | 25% | 22% |
| 4, rank 4, planner with Battle Focus and Color Purge (48 runs) | 10 | 7 | 71% | 90% |
| 1, no upgrades, planner (160 runs) | 9 | 5 | 59% | 75% |
| 7, rank 3, planner (40 runs) | 27 | 13 | 18% | 33% |

Gold per fight in World 4 fell from about 200 to 120 and the final level from 20 to 16, because shorter fights clear fewer gems.

Two limits keep the top end in check. Only the maximum shield is multiplied, and a combo point adds 30% at every rank. Without them, a rank 4 Raise Shield and Shield Bash at a combo of 26.5 took about 83% of the World 4 boss in one hit. With them it is about a quarter.

## Dearer Sentinel cards and a tougher World 5

The Sentinel's own cards cost 6, 6, 6 and 9 mana (before 5, 5, 5 and 7), and the three cards of the Bastion 12, 12 and 10 (before 10, 10 and 8). World 5 no longer has 30% less health (`EASED_WORLDS`), and its daily level went from 21 back to 25: 73% of 150 daily runs won, 70% before both changes.

| World, card rank, hero, player | Moves before | Moves after | Wins before | Wins after |
|---|---|---|---|---|
| 4, rank 1, Sentinel, slop 0.5 (100 runs) | 23 | 27 | 1% | 1% |
| 4, rank 1, Sentinel, planner (60 runs) | 14 | 17 | 22% | 22% |
| 5, rank 2, Sentinel, planner (40 runs) | 11 | 15 | 35% | 28% |
| 5, rank 2, Warlord, planner (40 runs) | 6 | 7 | 48% | 40% |

With half of the moves at random the Sentinel now gets about 2 rows less far in World 4.

## Cards that hit several times

Share of fights won by the planner bot, half of its moves at random, 14 runs per hero. World 4: Strength 5, Attunement 3, rank 2 cards. World 8: Strength 14, rank 3 cards.

| | World 1 | World 4 | World 8 |
| --- | ---: | ---: | ---: |
| Before these cards | 85% | 54% | 13% |
| With them in shops and rewards | 85% | 55% | 13% |
| Bringing Twin Daggers, Knife Storm, Whetstone and Battle Rhythm, with Blood Drinker or Holy Fervor | 81% | 41% | 6% |
| Bringing Coin Toss, Small Bomb, Ember Aura and Quick Draw | 83% | 44% | 5% |

The bot does not plan to play Whetstone before the cards with many hits, so a person gets more out of them.

## Saved charge for board powers

A board power now takes only its price, so charge above it pays for the next use. A second Frenzy waits behind the first. Planner bot, half of its moves at random, moves per 1,000 enemy health. World 4: Strength 5, Attunement 3, Health 4, rank 2 cards.

| Warlord, 150 runs each | World 1 | World 4 |
| --- | ---: | ---: |
| Before, Bloodrage at 5 | 8.4 | 2.2 |
| Saved charge, at 5 | 7.3 | 2.1 |
| Saved charge, at 6 | 7.5 | 2.2 |
| Saved charge, at 7 | 7.8 | 2.2 |
| Saved charge, at 8 | 8.4 | 2.2 |

At 8 the Warlord is as fast as before. The other five heroes (26 to 160 runs each) stayed within chance of their old results: the Arcanist won 63% of 160 runs in World 1, before 62%. The bot uses a power as soon as it can and never saves one for a good moment, and it does not use Gravity. A person gains more.
