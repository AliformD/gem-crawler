# Music

Every song is an arrangement of one theme: a jump of a fifth, like a small fanfare, then a gentle walk back down. In scale steps it starts 1 5 6 5 3.

| File | Where it plays | Sound |
| --- | --- | --- |
| title | Title screen | Slow waltz: horn, recorder, lute, harp |
| map | Map and menus | Quiet lute, then flute |
| village | Village | Cheerful: lute, oboe, dulcimer, fiddle |
| shop | Shops | Bouncy jig: dulcimer and recorder |
| rest | Campsites and upgrades | Slow harp and flute |
| fight | Fights | Faster march: fiddle, horn, drums |
| boss | Bosses | Minor key, faster, and one step higher near the end |

## Change a song

`tools/music.py` holds the notes. Its first lines say what to install. `python tools/music.py fight` writes one song again.

## Use a song made somewhere else

Suno and ElevenLabs can both make a song from a description. Check these before using one, because the rules change:

- Suno: songs may be used in a sold game only if they were made on a paid plan.
- ElevenLabs: paid plans cover indie games. The free plan needs a credit to ElevenLabs.

A description to start from: "Relaxed medieval bard tune, lute, wooden recorder, soft harp, light hand drum, major key, simple warm melody, instrumental, loops, 100 bpm". For fights, ask for "a little faster, fiddle, horn and drums, 120 bpm". For bosses, "tense, minor key, low strings and war drums, 132 bpm". To keep one theme in every song, use the same uploaded melody as the starting point each time.

An MP3 has to be turned into a `music/<name>.js` file before the game can use it. Those files hold the length of the loop in seconds (`loop`), the seconds before the loop starts (`pad`) and the MP3 as base64 text (`sound`).
