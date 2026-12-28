# Music

The direction is Dragon Quest XI: a real orchestra, strings in front, brass for the big moments, and nothing tiring when it repeats. The songs take the style, never the tunes.

| File in `music/` | Where it plays | Made with |
| --- | --- | --- |
| title | Title screen | ChatGPT |
| village | Village | ChatGPT |
| shop | Shops | ChatGPT |
| rest | Campsites and upgrades | ChatGPT |
| fight-1, fight-2, fight-3 | Regular enemies | ChatGPT |
| hard-1, hard-2, hard-3 | Strong enemies | ChatGPT |
| boss-1 | The Dragon, the boss of World 1 | ChatGPT |
| boss | Every boss without a song of its own | tools/music.py |
| map | Every map without a song of its own, and menus | tools/music.py |

## How the game picks a song

`currentSong` in `src/music.js` decides. A fight picks one of the `fight-` or `hard-` songs, never the same one twice in a row, and keeps it until the end. A song named `boss-3` or `map-3` plays only in World 3.

## Add or replace a song

1. `python tools/songs.py path/to/song.mp3 map-2` makes `music/map-2.js`. The first lines of the tool say what to install.
2. Add `<script src="music/map-2.js"></script>` near the end of `index.html`.
3. Add the name to the list in `tests/music.test.cjs`.

The tool sets the loudness, so every song sits right: the boss is the loudest, strong enemies come next, then regular ones, and the village and campsite are the softest. The numbers are in `LOUDNESS`.

## Loops

ChatGPT makes songs of 2 minutes that stop at the last note. Most of them repeat as a whole, and the tool lets the last notes ring on under the first ones. When the last part of a song plays an earlier part again, it is better to jump there. Those places are in `LOOPS`.

A song file holds the length of the part that repeats (`loop`), the part before it that plays only once (`intro`), the silence at the start (`pad`), all in seconds, and the MP3 as base64 text (`sound`). `loop` counts from the end of the intro.

## The songs from tools/music.py

`tools/music.py` holds the notes and `tools/orchestra.py` plays them with recordings of single instruments. The first lines of `tools/music.py` say what to download. `python tools/music.py path/to/VSCO-2-CE map` writes one song again. Always name the song: without a name it writes all seven, over the newer ones too.
