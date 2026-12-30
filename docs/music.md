# Music

The direction is Dragon Quest XI: a real orchestra, strings in front, brass for the big moments, and nothing tiring when it repeats. The songs take the style, never the tunes.

All songs were made with ChatGPT.

| File in `music/` | Where it plays |
| --- | --- |
| title | Title screen |
| village | Village |
| shop | Shops |
| rest | Campsites and upgrades |
| fight-1 to fight-3 | Regular enemies in every world |
| hard-1 to hard-3 | Strong enemies in every world |
| fight-w1-1, fight-w1-2 | Regular enemies in World 1, and the same for Worlds 2 to 4 |
| hard-w1-1 | Strong enemies in World 1, and the same for Worlds 2 to 4 |
| map-1 to map-8 | The map of each world, and menus |
| boss-1 to boss-8 | The boss of each world |

## How the game picks a song

`currentSong` in `src/music.js` decides. A fight picks one song and keeps it until the end. In 70% of the fights (`OWN_SONG_CHANCE`) it is a song of that world, otherwise one that all worlds share. The same song never plays twice in a row, except a world's only song for strong enemies. Worlds without songs of their own play the shared ones. A song named `boss-3` or `map-3` plays only in World 3.

The tutorial plays `village` from start to end.

Browsers allow no sound before the first click, tap or key press, unless the game is installed as an app. `readyMusic` loads the first song ahead of that press, so it starts right with it (`node tests/browser_first_song.cjs` checks this).

A song is about 2.7 MB, so the game loads one when it is first needed. The one-file copy holds them all.

## Add or replace a song

1. `python tools/songs.py path/to/song.mp3 map-2` makes `music/map-2.js`. The first lines of the tool say what to install.
2. For a new name, add it to `SONGS` in `src/music.js`.

The tool sets the loudness, so every song sits right: the boss is the loudest, strong enemies come next, then regular ones, and the village and campsite are the softest. The numbers are in `LOUDNESS`.

For a song that is already made to repeat, add `ready`: `python tools/songs.py path/to/song.wav fight-w1-1 ready`. The songs of Worlds 1 to 4 for fights are like that.

## Loops

ChatGPT makes songs of 2 minutes that stop at the last note. Most of them repeat as a whole, and the tool lets the last notes ring on under the first ones. When the last part of a song plays an earlier part again, it is better to jump there. Those places are in `LOOPS`.

A song file holds the length of the part that repeats (`loop`), the part before it that plays only once (`intro`), the silence at the start (`pad`), all in seconds, and the MP3 as base64 text (`sound`). `loop` counts from the end of the intro.

## The older songs

`tools/music.py` and `tools/orchestra.py` made the songs the game had before. None of them is in the game now.
