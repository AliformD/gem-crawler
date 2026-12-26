# World 6: Thunder Valley

Dinosaurs. Rules are in `src/worlds/world-6.js`, tests in `tests/world-6.test.cjs`. The portraits are described in [enemy-portraits.md](enemy-portraits.md), and the map picture in [backgrounds.md](backgrounds.md).

## Where the ideas come from

| Idea | Source | In this world |
|---|---|---|
| Dinosaurs get stronger when hurt | [Magic: Ixalan](https://magic.wizards.com/en/news/feature/how-build-dinosaurs-2017-09-29) gave them one shared "enrage" ability | Riverjaw and the boss's roar |
| Dinosaurs change during the fight | [Hearthstone: Un'Goro](https://hearthstone.blizzard.com/en-us/news/20659256) lets them adapt | The raptor's growing pack, the longneck's meals |
| Each kind fights its own way | [Fossil injuries](https://www.smithsonianmag.com/science-nature/busted-and-broken-fossils-show-how-dinosaurs-fought-180981443/): tail clubs, locked horns, head butts | Clubtail, Threehorn, Dome Basher |

No names or characters are taken from those games. Every enemy asks for a different way of playing: groups of 4, groups of 5, a high combo, blocking, or clearing certain gems.

## Bot results

720 to 792 runs per version in World 6 with strength 3.3, hero upgrades at level 34 and no village. "Lost" is the share of fights the bots lost.

| | Borrowed World 1 enemies | This world |
|---|---|---|
| Runs won | 8.2% | 7.3% |
| Average last row, counted from 0 | 10.4 | 11.2 |
| Normal enemies, lost | 2.5 to 12.8% | 3.4 to 9.7% |
| Stronger enemies, lost | 3.7 to 38.0% | 12.4 to 25.9% |
| Boss, lost | 78.9% | 84.6% |

The enemy rows come from the last run before the boss was made a little weaker. In the last boss test the bots leaned toward clearing the footprint, but they plan poorly for it, so a person should do better. The strength number still has to be tuned with all worlds joined.
