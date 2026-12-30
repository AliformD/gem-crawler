"""Get a finished song file ready for the game: loop, loudness and size.

    pip install numpy soundfile        (and install ffmpeg)
    python tools/songs.py path/to/song.mp3 hard-2

Writes music/hard-2.js, an MP3 stored as text. A page opened straight from a
folder may load a script but may not read a sound file.

The song plays from its start. At `end` it goes over into the sound at `start`
and repeats from there. Without an entry in LOOPS the whole song repeats, with the
echo of its last notes running on under its first ones.

Some songs come ready to repeat: the end already runs on into the beginning. Add the
word ready for those, and the tool leaves both ends as they are:

    python tools/songs.py path/to/song.wav fight-w1-1 ready
"""
import base64
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile

ROOT = Path(__file__).resolve().parent.parent
RATE = 44100
PAD = .25      # seconds kept on both sides, because an MP3 is not exact at its edges
AFTER = 4      # seconds that play once more after the turn, so the echo is not cut
MIX = .4       # seconds in which one place goes over into the other
ECHO = 1.8     # seconds until the echo is gone

# Loudness in LUFS. The boss is the loudest, the village and the campsite are the softest.
LOUDNESS = {'title': -19.5, 'map': -20, 'village': -21.5, 'shop': -20.5, 'rest': -21.5, 'fight': -20, 'hard': -19.2, 'boss': -18.2}

# (start, end) in seconds, where the last part of a song plays an earlier part again.
LOOPS = {'fight-2': (11.85, 112.93), 'rest': (0, 108), 'shop': (0, 112.5), 'fight-3': (.39, 102.39)}


def ffmpeg(*words):
    return subprocess.run(['ffmpeg', '-hide_banner', '-y', *map(str, words)], check=True, capture_output=True, text=True).stderr


def loudness(file):
    report = ffmpeg('-i', file, '-af', 'ebur128', '-f', 'null', '-')
    return float(report.rsplit('I:', 1)[1].split()[0])


def line_up(sound, start, end):
    """Move the end a little, so both places hit their notes at the same moment."""
    step = 88    # 2 thousandths of a second
    loud = np.sqrt((sound[:len(sound) // step * step] ** 2).mean(1).reshape(-1, step).mean(1))
    soft = np.convolve(loud, np.ones(6) / 6, 'same')
    hits = np.maximum(np.diff(np.log(soft + 1e-4), prepend=0), 0)
    hits = np.convolve(hits, np.hanning(9), 'same')
    second = RATE / step
    size, reach = int(5 * second), int(.03 * second)
    first, other = int(start * second), int(end * second)
    here = hits[first:first + size]

    def alike(move):
        there = hits[other + move:other + move + size]
        return np.corrcoef(here[:len(there)], there)[0, 1]
    best = max(range(-reach, reach + 1), key=alike)
    print(f'the end moves by {best / second * 1000:+.0f} ms, notes are alike {alike(best):.2f}')
    return end + best / second


def echo(sound):
    """What a hall would still ring with after the last note."""
    count = int(ECHO * RATE)
    time = np.arange(count) / RATE
    noise = np.random.default_rng(1).standard_normal((count, 2))
    noise = (noise + np.roll(noise, 1, 0) + np.roll(noise, 2, 0) + np.roll(noise, 3, 0)) / 4
    hall = noise * 10 ** (-3 * time / ECHO)[:, None]
    last = sound[-2 * count:]
    size = 2 ** int(np.ceil(np.log2(len(last) + count)))
    wet = np.fft.irfft(np.fft.rfft(last, size, 0) * np.fft.rfft(hall, size, 0), size, 0)
    ring, before = wet[len(last):len(last) + count], wet[len(last) - RATE // 4:len(last)]
    dry = sound[-RATE // 4:]
    return ring * .4 * np.sqrt((dry ** 2).mean() / (before ** 2).mean())


def looped(sound, name, ready):
    after, mix = AFTER * RATE, int(MIX * RATE)
    if ready:
        start, end = 0, len(sound)
        again = sound[:after]
    elif name in LOOPS:
        start, end = LOOPS[name]
        end = line_up(sound, start, end)
        start, end = round(start * RATE), round(end * RATE)
        again = sound[start:start + after].copy()
        fade = np.linspace(0, 1, mix)[:, None]
        # Both places play the same music, so a plain mix keeps the loudness.
        again[:mix] = again[:mix] * fade + sound[end:end + mix] * (1 - fade)
    else:
        start, end = 0, len(sound)
        sound = sound.copy()
        sound[-RATE // 50:] *= np.linspace(1, 0, RATE // 50)[:, None]
        again = sound[:after].copy()
        ring = echo(sound)
        again[:len(ring)] += ring
    whole = np.concatenate([sound[:end], again])
    return whole, (start + after) / RATE, (end - start) / RATE


def read_ready(source, wave):
    """Change the rate with the neighbors in place, or both ends would get a tiny click."""
    sound, rate = soundfile.read(source, always_2d=True)
    soundfile.write(wave, np.concatenate([sound[-rate:], sound, sound[:rate]]), rate, subtype='FLOAT')
    ffmpeg('-i', wave, '-ar', RATE, '-ac', 2, '-c:a', 'pcm_f32le', wave.with_name('turned.wav'))
    turned, _ = soundfile.read(wave.with_name('turned.wav'))
    sound = turned[RATE:RATE + round(len(sound) * RATE / rate)]
    soundfile.write(wave, sound, RATE, subtype='FLOAT')
    return sound


def main(source, name, ready=''):
    with tempfile.TemporaryDirectory() as folder:
        wave, mp3 = Path(folder, 'song.wav'), Path(folder, 'song.mp3')
        if ready:
            sound = read_ready(source, wave)
        else:
            ffmpeg('-i', source, '-ar', RATE, '-ac', 2, wave)
            sound, _ = soundfile.read(wave)
        change = LOUDNESS[name.split('-')[0]] - loudness(wave)
        whole, intro, loop = looped(sound * 10 ** (change / 20), name, ready)
        # Silence before the start, and a little more of the music after the turn.
        begin = round(intro * RATE)
        whole = np.concatenate([np.zeros((round(PAD * RATE), 2)), whole, whole[begin:begin + round(PAD * RATE)]])
        soundfile.write(wave, whole, RATE, subtype='FLOAT')
        ffmpeg('-i', wave, '-map_metadata', -1, '-c:a', 'libmp3lame', '-b:a', '128k', mp3)
        text = base64.b64encode(mp3.read_bytes()).decode()
    (ROOT / f'music/{name}.js').write_text(
        "'use strict';\n// Made by tools/songs.py.\n"
        f"MUSIC['{name}']={{loop:{loop:.6f},intro:{intro:.6f},pad:{PAD},sound:'{text}'}};\n")
    print(f'{name}: repeats {loop:.2f} s, changed by {change:+.1f} dB, loudest point {abs(whole).max():.2f}, {len(text) / 1e6:.1f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:])
