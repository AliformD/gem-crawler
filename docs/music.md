# Music

Every song grows from one theme: three steps up, a leap to the top, and a gentle fall. In scale steps it is 3 4 5, 8 7 5. The bass walks down under it, one step per bar.

The direction is Dragon Quest XI: a real orchestra, strings in front, brass for the big moments, and nothing tiring when it repeats. The songs take the style, never the tunes.

| File | Where it plays | Tempo | Key | Sound |
| --- | --- | ---: | --- | --- |
| title | Title screen | 80 | D major | Warm strings, horns that answer, brass only at the top |
| map | Map and menus | 76 | B flat major | Palace strings over a walking bass, oboe in the middle |
| village | Village | 104, in three | G major | Country dance with plucked strings, clarinet and flute |
| shop | Shops | 104 | F major | Plucked strings and woodwinds |
| rest | Campsites and upgrades | 66 | F major | Harp, clarinet and one violin |
| fight | Fights | 126 | D major | Busy strings under a horn call, with a calm middle |
| boss | Bosses | 146 | D minor | High strings that never rest, low brass, a quiet break, then one step higher |

## Change a song

`tools/music.py` holds the notes and `tools/orchestra.py` plays them. The first lines of `tools/music.py` say what to download. `python tools/music.py path/to/VSCO-2-CE fight` writes one song again.

## Make it sound even more real with Suno

Suno can take a song and play it again in another style while keeping the tune. It calls this a Cover. That way all songs keep the same theme.

1. Get the Pro plan. Covers need it, and so does using the songs in a game that is sold. It was $8 to $10 a month in December 2026, with 20 downloads a month.
2. Upload one of the MP3 files. `--keep=folder` saves them.
3. Choose Cover, turn on Instrumental, and paste a description from below.
4. Download the best one.

| Song | Description |
| --- | --- |
| title | Live symphony orchestra, warm lyrical strings lead, soft French horns, gentle brass swell at the climax, noble fantasy homecoming theme, flowing, 80 bpm, concert hall recording, instrumental |
| map | Live chamber string orchestra, stately baroque palace music, walking cello line, solo oboe, graceful, unhurried, 76 bpm, concert hall recording, instrumental |
| village | Live orchestra, gentle country waltz, pizzicato strings, clarinet and flute melody, light horns, peaceful village, 104 bpm, instrumental |
| shop | Live pizzicato strings, clarinet, bassoon and flute, playful and friendly, light, 104 bpm, instrumental |
| rest | Solo harp, solo violin and clarinet, very soft strings, calm night by a fire, 66 bpm, instrumental |
| fight | Live symphony orchestra, spirited fantasy battle, fast string figures, heroic horns, bright trumpets, timpani, 126 bpm, instrumental |
| boss | Live symphony orchestra, tense boss battle, relentless high string ostinato, powerful low brass, timpani, sudden quiet breakdown, minor key, 146 bpm, instrumental |

Leave the names of other games and composers out of the description.

An MP3 has to be turned into a `music/<name>.js` file before the game can use it. Those files hold the length of the loop in seconds (`loop`), the seconds before the loop starts (`pad`) and the MP3 as base64 text (`sound`).
