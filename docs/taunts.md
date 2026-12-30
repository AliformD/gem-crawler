# What enemies say

Each enemy has lines of its own in `src/taunts/world-N.js`. They are rude, short and fit the creature and the place it lives in.

```js
addTaunts({
  slime:{
    start:["Blorp. That means you're ugly.","You're about to lose to a puddle."],
    hurt:["You've been slimed. Good luck washing that out."],
    dead:["Blorp... that one was a swear word."]
  }
});
```

The words before the lines are moments. `TAUNT_MOMENTS` in `src/taunts.js` says how often an enemy speaks up at each one.

| Moment | When |
|---|---|
| `start` | The fight begins |
| `again` | The fight begins, and this enemy beat you last time |
| `hurt`, `blocked` | Its attack hurt you, or your shield stopped all of it |
| `trick` | It just changed the board |
| `foiled` | You beat its trick, such as breaking an egg or tripping the stag |
| `rise` | It came back from the dead |
| `big`, `weak` | Your move took 16% of its health, or did nothing to it |
| `combo` | Your combo is 4 or higher |
| `card` | You played a card |
| `low`, `winning` | It has less than 30% health left, or you do |
| `wait` | You have not moved for 45 seconds |
| `dead`, `win` | Its last words on the reward screen, or its gloat after your run |

## Rules

- Every enemy needs `start`, `hurt`, `low`, `dead` and `win`, and at least five lines for the fight itself. A boss needs ten, and `again`.
- At most 70 letters. No two enemies share a line. `tests/taunts.test.cjs` checks both.
- No swearing, and nothing about the player's looks that would hurt a real person.
- Give an enemy `trick`, `foiled` or `rise` only if that can happen to it.

## How often

A line is a small surprise, so `src/effects/talk-effects.js` keeps enemies quiet most of the time: two enemy turns between lines, and at most 3 in a normal fight, 4 against a strong enemy and 6 against a boss, plus one more for a moment marked `urgent`. An enemy says all its lines for a moment before it repeats one. The bubble never makes the fight wait and never uses the luck of a run.
