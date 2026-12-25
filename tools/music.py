"""Write the game's music: one theme, arranged for an orchestra.

    pip install numpy scipy soundfile        (and install ffmpeg)
    Download https://github.com/sgossner/VSCO-2-CE (branch SFZ) and unpack it.
    python tools/music.py path/to/VSCO-2-CE            every song
    python tools/music.py path/to/VSCO-2-CE title boss only these

Each song becomes music/<name>.js, an MP3 stored as text. A page opened straight
from a folder may load a script but may not read a sound file, so this keeps the
music working without a server. --keep=folder also saves plain MP3 files.

Tunes are written in scale steps: 1 is the home note, 8 the same note an octave
up, 0 the step below home. "5:1.5" holds step 5 for one and a half beats, "r:1"
is silence and "#7" is a half step higher. Chords are written as their notes and
the lowest note: "5.7.2/7".
"""
import base64
import re
import subprocess
import sys
import tempfile
from itertools import product
from pathlib import Path

import numpy as np
import soundfile

from orchestra import RATE, Hall

ROOT = Path(__file__).resolve().parent.parent
PAD = .25          # seconds kept on both sides of the loop
MODES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10]}

# ── THE THEME ────────────────────────────────────────
# Three steps up, a leap to the top, and a gentle fall: 3 4 5, 8 7 5.
# The bass walks down under it, one step per bar.
THEME = ['3:1.5 4:.5 5:2', '8:1.5 7:.5 5:2', '6:1.5 7:.5 8:1 6:1', '5:3 3:1', '4:1.5 5:.5 6:1 4:1', '5:1 3:1 8:2', '7:1.5 6:.5 5:1 4:1', '3:1 2:3']
THEME_END = THEME[:4] + ['4:1 6:1 8:1.5 7:.5', '10:2 9:1 8:1', '9:1.5 8:.5 7:1 5:1', '8:4']
THEME_CHORDS = ['1.3.5/1', '5.7.2/7', '6.1.3/6', '1.3.5/5', '2.4.6/4', '1.3.5/3', '5.7.2.4/2', '5.1.2/5:1 5.7.2/5:3']
END_CHORDS = THEME_CHORDS[:4] + ['4.6.1/4', '6.1.3/6', '5.7.2.4/5', '1.3.5/1']
UNDER = ['1:2 3:2', '2:3 0:1', '1:2 3:2', '3:2 5:2', '6:2 4:2', '5:2 3:2', '2:2 4:2', '1:2 0:2']
UNDER_END = UNDER[:4] + ['4:2 6:2', '6:2 3:2', '2:2 4:2', '3:4']
SKY = ['6:1 5:.5 6:.5 8:2', '7:1 6:.5 7:.5 5:2', '6:1 5:.5 4:.5 3:1 6:1', '4:1 3:1 2:2', '3:1 4:.5 5:.5 6:2', '7:1 8:.5 9:.5 10:2', '11:1 10:.5 9:.5 8:1 6:1', '7:2 9:1 5:1']
SKY_CHORDS = ['4.6.1/4', '3.5.7/3', '6.1.3/6', '2.4.6/2', '6.1.3/1', '1.3.5/3', '4.6.1/4', '5.7.2/5']
SKY_UNDER = ['4:2 1:2', '0:2 3:2', '1:2 3:2', '6:2 4:2', '3:2 1:2', '3:2 5:2', '6:2 4:2', '2:2 4:2']


def step_of(text):
    mark, number = re.fullmatch(r'([#b]?)(-?\d+)', text).groups()
    return int(number), {'#': 1, 'b': -1, '': 0}[mark]


class Song:
    def __init__(self, tempo, beats, tonic, bars, mode='major', slow=0., seed=1):
        self.beats, self.tonic, self.mode, self.bars = beats, tonic, mode, bars
        # A living beat: every eight bars the music breathes out a little.
        pulse = np.full(bars * beats, 60 / tempo)
        for bar in range(7, bars, 8):
            last = (bar + 1) * beats
            pulse[last - beats:last] *= np.linspace(1 + slow * .3, 1 + slow, beats)
        self.clock = np.concatenate([[0], np.cumsum(pulse)])
        self.random = np.random.default_rng(seed)
        self.notes, self.hits = [], []
        self.last_low = {}

    @property
    def seconds(self):
        return round(float(self.clock[-1]), 6)

    def at(self, beat):
        return float(np.interp(beat, np.arange(len(self.clock)), self.clock))

    def pitch(self, text):
        step, shift = step_of(text)
        octave, index = divmod(step - 1, 7)
        return self.tonic + 12 * octave + MODES[self.mode][index] + shift

    def play(self, who, beat, length, pitch, strength, way='long', tied=False):
        start = self.at(beat)
        end = self.at(min(beat + length, len(self.clock) - 1)) + max(0, beat + length - len(self.clock) + 1) * .5
        self.notes.append((who, pitch, start, end - start, float(np.clip(strength, .05, 1)), way, tied))

    # ── Tunes ──
    def tune(self, who, bar, bars, strength=.6, octave=0, way='long', grow=0.):
        """A melody. Phrases of four bars swell towards their third bar."""
        beat, before = bar * self.beats, False
        for number, line in enumerate(bars):
            here = beat
            for token in line.split():
                text, length = token.split(':')
                length = float(length)
                if text != 'r':
                    pitch = self.pitch(text) + 12 * octave
                    phrase = (number % 4 + (beat - here) / self.beats) / 4
                    shade = strength + .1 * np.sin(np.pi * min(1, phrase * 1.15)) - .04 + grow * number / max(1, len(bars) - 1)
                    shade += .04 if beat == here else 0
                    for name in who.split():
                        self.play(name, beat, length * (.97 if way == 'long' else .8), pitch, shade, way, before and way == 'long')
                before = text != 'r'
                beat += length
            assert abs(beat - here - self.beats) < 1e-6, (line, beat - here)

    # ── Chords ──
    def read(self, bar, chords):
        """Every chord as (start beat, length, tones, lowest)."""
        out = []
        for number, line in enumerate(chords):
            beat = (bar + number) * self.beats
            for part in line.split():
                name, _, length = part.partition(':')
                length = float(length or self.beats)
                tones, _, low = name.partition('/')
                out.append((beat, length, [self.pitch(tone) % 12 for tone in tones.split('.')], self.pitch(low) % 12))
                beat += length
        return out

    def voices(self, chords, ranges):
        """Gives every player the nearest note of the next chord, so the harmony glides."""
        before, out = None, []
        for beat, length, tones, low in chords:
            choices = [[pitch for pitch in range(bottom, top + 1) if pitch % 12 in tones] for bottom, top in ranges]
            best = None
            for pick in product(*choices):
                if any(one <= other for one, other in zip(pick, pick[1:])):
                    continue
                price = 6 * len(set(tones[:3]) - {pitch % 12 for pitch in pick} - {low}) + 9 * (tones[1] not in {pitch % 12 for pitch in pick} | {low})
                if before:
                    price += sum(abs(one - other) for one, other in zip(pick, before))
                    for i in range(len(pick)):
                        for j in range(i + 1, len(pick)):
                            if (pick[i] - pick[j]) % 12 in (0, 7) and (before[i] - before[j]) % 12 == (pick[i] - pick[j]) % 12 and pick[i] != before[i]:
                                price += 5
                else:
                    price += sum(abs(pitch - (bottom + top) / 2) for pitch, (bottom, top) in zip(pick, ranges)) * .4
                if best is None or price < best[0]:
                    best = (price, pick)
            before = best[1]
            out.append((beat, length, before))
        return out

    def pad(self, who, bar, chords, strength=.4, ranges=((62, 74), (57, 69), (50, 62)), way='long', grow=0.):
        """Held chords. A note that stays the same is held instead of played again."""
        names = who.split()
        held = [None] * len(names)
        steps = self.voices(self.read(bar, chords), ranges[:len(names)])
        for index, (beat, length, pick) in enumerate(steps + [(None, 0, [None] * len(names))]):
            shade = strength + grow * index / len(steps)
            for number, pitch in enumerate(pick):
                now = held[number]
                if now and now[2] == pitch and now[1] < self.beats * 1.6:
                    now[1] += length
                    continue
                if now:
                    self.play(names[number], now[0], now[1], now[2], now[3], way, now[4])
                held[number] = [beat, length, pitch, shade, now is not None] if pitch else None

    def figure(self, who, bar, chords, pattern, size=.5, strength=.35, ranges=((62, 76), (57, 69), (50, 64)), way='long', grow=0.):
        """Broken chords. The pattern counts from the lowest voice, + is a scale step above it."""
        steps = self.voices(self.read(bar, chords), ranges)
        scale = {(self.tonic + step) % 12 for step in MODES[self.mode]}
        for number, (beat, length, pick) in enumerate(steps):
            low = pick[::-1]
            for index in range(int(length / size)):
                code = pattern[int((beat % self.beats) / size + index) % len(pattern)]
                if code == '.':
                    continue
                pitch = low[int(code[0]) % len(low)] + 12 * (int(code[0]) // len(low))
                if code.endswith('+'):
                    pitch += next(up for up in (1, 2, 3) if (pitch + up) % 12 in scale)
                shade = strength + grow * number / len(steps) + (.05 if index * size % 1 == 0 else 0) + self.random.normal(0, .015)
                for name in who.split():
                    if pitch < 55 and name.startswith('violins'):
                        pitch += 12
                    self.play(name, beat + index * size, size * (1.02 if way == 'long' else .8), pitch, shade, way, way == 'long')

    def bass(self, who, bar, chords, rhythm='0:1', strength=.45, way='long', floor=36, top=54):
        """The lowest line. Rhythm: "start:length" as a share of the chord, 5 for its fifth."""
        for beat, length, tones, low in self.read(bar, chords):
            for name in who.split():
                shift = -12 if name in ('basses', 'tuba') and floor >= 36 else 0
                before = self.last_low.get(name, floor + 8 + shift)
                lowest = {'basses': 28, 'tuba': 29, 'cellos': 36}.get(name, 34)
                pitch = min((pitch for pitch in range(max(lowest, floor + shift), top + shift + 1) if pitch % 12 == low), key=lambda pitch: abs(pitch - before))
                self.last_low[name] = pitch
                for mark in rhythm.split():
                    start, span = mark.split(':')
                    fifth = start.startswith('v')
                    note = pitch
                    if fifth:
                        note = min((other for other in range(max(lowest, pitch - 7), pitch + 8) if other % 12 == tones[2] and other != pitch), key=lambda other: abs(other - pitch), default=pitch)
                    start = float(start.lstrip('v'))
                    if start < length:
                        self.play(name, beat + start, min(float(span) * (length if span == '1' else 1), length - start) * .98, note, strength, way, way == 'long')

    def drums(self, name, bar, bars, beats, strength=.5):
        for number in range(bars):
            for beat in beats:
                self.hits.append((name, self.at((bar + number) * self.beats + beat), strength + self.random.normal(0, .03)))

    def timpani(self, bar, bars, beats, step='1', strength=.5):
        pitch = 42 + (self.pitch(step) - 42) % 12
        for number in range(bars):
            for beat in beats:
                self.play('timpani', (bar + number) * self.beats + beat, 1, pitch, strength, 'pluck')

    def roll(self, bar, beats, step='5', strength=.4):
        """A quiet roll that grows, as quick single strokes."""
        pitch = 42 + (self.pitch(step) - 42) % 12
        for index in range(int(beats * 8)):
            self.play('timpani', bar * self.beats + self.beats - beats + index / 8, .2, pitch, strength * (.35 + .65 * index / beats / 8), 'pluck')

    def key(self, up):
        self.tonic += up

    def render(self, folder):
        hall = Hall(folder, self.seconds)
        for note in self.notes:
            hall.note(*note[:2], note[2], note[3], note[4], note[5], note[6])
        for hit in self.hits:
            hall.drum(*hit)
        return hall.finish()


# ── THE SONGS ────────────────────────────────────────
STRINGS3 = 'violins2 violas cellos'


def title():
    """A hero comes home. Warm strings lead, horns answer, brass only at the top."""
    song = Song(80, 4, 62, 36, slow=.1, seed=3)
    song.pad(STRINGS3, 0, ['1.3.5/1', '4.6.1/1', '1.3.5/1', '5.1.2/5:2 5.7.2/5:2'], .3)
    song.bass('basses', 0, ['1.3.5/1', '4.6.1/1', '1.3.5/1', '5.7.2/5'], strength=.32)
    song.figure('harp', 0, ['1.3.5/1', '4.6.1/1', '1.3.5/1', '5.1.2/5:2 5.7.2/5:2'], '0 1 2 3 4 3 2 1'.split(), way='pluck', strength=.45)
    song.tune('horns', 0, ['r:4', 'r:2 3:1.5 4:.5', '5:2 8:2', '7:1 6:1 5:2'], .38, -1)
    song.tune('violins', 4, THEME, .5)
    song.pad(STRINGS3, 4, THEME_CHORDS, .34, ((57, 69), (54, 64), (48, 59)))
    song.bass('basses', 4, THEME_CHORDS, strength=.36)
    song.figure('harp', 4, THEME_CHORDS, '0 1 2 3 4 3 2 1'.split(), way='pluck', strength=.36)
    song.tune('violins', 12, THEME_END, .6)
    song.tune('flute', 12, THEME_END, .42, 1)
    song.tune('horns', 12, UNDER_END, .42, -1)
    song.figure('violas', 12, END_CHORDS, '0 1 2 1 0 1 2 1'.split(), strength=.34)
    song.pad('violins2 cellos', 12, END_CHORDS, .36, ((57, 69), (48, 59)))
    song.bass('basses cellos', 12, END_CHORDS, strength=.42)
    song.tune('oboe', 20, SKY[:4], .5)
    song.tune('violins', 24, SKY[4:], .56, grow=.14)
    song.tune('clarinet', 20, SKY_UNDER[:4], .4)
    song.tune('horns', 24, SKY_UNDER[4:], .42, -1, grow=.14)
    song.figure('harp', 20, SKY_CHORDS, '0 1 2 3 4 3 2 1'.split(), way='pluck', strength=.42)
    song.pad(STRINGS3, 20, SKY_CHORDS, .3, ((57, 69), (54, 64), (48, 59)), grow=.16)
    song.bass('basses', 20, SKY_CHORDS, strength=.34)
    song.roll(27, 3, '5', .42)
    song.hits.append(('swell', song.at(112), .55))
    song.tune('violins', 28, THEME_END, .72)
    song.tune('cellos', 28, THEME_END, .6, -1)
    song.tune('flute', 28, THEME_END, .5, 1)
    song.tune('horns', 28, UNDER_END, .55, -1)
    song.tune('trumpets', 32, ['r:4', '3:2 5:2', '5:2 4:2', '3:4'], .42)
    song.pad('trombones trombones', 28, END_CHORDS, .36, ((50, 62), (45, 57)))
    song.figure('violas violins2', 28, END_CHORDS, '0 1 2 1 0 1 2 1'.split(), strength=.42)
    song.bass('basses tuba', 28, END_CHORDS, strength=.46)
    song.timpani(28, 1, [0], '1', .45)
    song.timpani(34, 1, [0, 2], '5', .4)
    song.timpani(35, 1, [0], '1', .42)
    return song


COURT = ['5:1 3:.5 4:.5 5:1 8:1', '7:1.5 8:.5 5:2', '6:1 4:.5 5:.5 6:1 9:1', '8:1.5 7:.5 7:2', '10:1 9:.5 8:.5 9:1 7:1', '8:1 7:.5 6:.5 7:1 5:1', '6:1 5:.5 4:.5 5:.5 4:.5 3:1', '4:1 2:1 1:2']
COURT_CHORDS = ['1.3.5/1:2 1.3.5/3:2', '5.7.2/7:2 3.5.7/3:2', '4.6.1/4:2 2.4.6/2:2', '5.1.2/5:2 5.7.2/5:2', '1.3.5/1:2 5.7.2/7:2', '6.1.3/6:2 3.5.7/5:2', '4.6.1/4:2 1.3.5/3:2', '2.4.6/4:1 5.7.2/5:1 1.3.5/1:2']
COURT_UNDER = ['3:2 5:2', '2:2 5:2', '4:2 6:2', '5:3 5:1', '5:2 5:2', '3:2 3:2', '4:2 5:2', '2:1 0:1 1:2']
DUSK = ['8:1 10:1.5 9:.5 8:1', '7:1.5 8:.5 9:2', '8:1 6:1 10:1.5 9:.5', '9:1 8:1 7:2', '6:1 8:1.5 7:.5 6:1', '5:1.5 6:.5 7:2', '8:1 7:.5 6:.5 5:1 4:1', '4:1 3:1 2:2']
DUSK_CHORDS = ['6.1.3/6', '3.#5.7/#5', '6.1.3/6', '2.4.6/4:2 3.#5.7/3:2', '4.6.1/4', '5.7.2/7', '6.1.3/6:2 2.4.6/4:2', '5.7.2.4/5']


def map_():
    """A palace hall: strings in long lines over a walking bass."""
    song = Song(76, 4, 58, 34, slow=.08, seed=5)
    walk = '0:1 v1:1'
    song.pad('violins2 violas', 0, COURT_CHORDS, .3, ((58, 69), (51, 63)))
    song.tune('violins', 0, COURT, .46)
    song.bass('cellos', 0, COURT_CHORDS, walk, .36)
    song.bass('basses', 0, COURT_CHORDS, '0:1', .3, 'pluck')
    song.tune('violins', 8, COURT, .54)
    song.tune('oboe', 8, COURT_UNDER, .38, 1)
    song.figure('violins2', 8, COURT_CHORDS, '0 1 2 1'.split(), strength=.32, ranges=((65, 74), (60, 69), (57, 65)))
    song.pad('violas', 8, COURT_CHORDS, .32, ((52, 64),))
    song.bass('cellos', 8, COURT_CHORDS, walk, .42)
    song.bass('basses', 8, COURT_CHORDS, '0:1', .36)
    song.tune('oboe', 16, DUSK[:4], .46)
    song.tune('violins', 20, DUSK[4:], .52)
    song.pad(STRINGS3, 16, DUSK_CHORDS, .3, ((58, 69), (53, 64), (46, 58)), grow=.1)
    song.figure('harp', 16, DUSK_CHORDS, '0 1 2 3 4 3 2 1'.split(), way='pluck', strength=.38)
    song.bass('basses', 16, DUSK_CHORDS, '0:1', .34)
    song.tune('violins', 24, THEME_END, .62, grow=.04)
    song.tune('violas', 24, THEME_END, .5, -1 + 1)
    song.tune('horns', 24, UNDER_END, .46, 0)
    song.figure('violins2', 24, END_CHORDS, '0 1 2 1 0 1 2 1'.split(), strength=.36, ranges=((65, 74), (60, 69), (57, 65)))
    song.pad('trombones', 28, END_CHORDS[4:], .3, ((46, 58),))
    song.bass('cellos basses', 24, END_CHORDS, '0:2 v2:2', .44)
    song.timpani(24, 1, [0], '1', .32)
    song.timpani(31, 1, [0], '1', .32)
    tail = ['4.6.1/1', '5.1.2/1:2 5.7.2/7:2']
    song.pad(STRINGS3, 32, tail, .32)
    song.bass('basses', 32, tail, '0:1', .32)
    song.tune('clarinet', 32, ['6:1.5 7:.5 8:2', '9:1.5 8:.5 7:2'], .4)
    return song


def in_three(bars):
    """The theme as a slow dance: long notes lose a beat."""
    return [bar.replace('5:2', '5:1').replace('8:2', '8:1') for bar in bars]


VILLAGE = ['3:1.5 4:.5 5:1', '8:1.5 7:.5 5:1', '6:1 7:.5 8:.5 6:1', '5:2 3:1', '4:1 5:.5 6:.5 4:1', '5:1 3:1 8:1', '7:1 6:.5 5:.5 4:1', '3:.5 2:2.5']
VILLAGE_END = VILLAGE[:4] + ['4:1 6:1 8:1', '10:1.5 9:.5 8:1', '9:1 8:.5 7:.5 5:1', '8:3']
VILLAGE_CHORDS = THEME_CHORDS[:7] + ['5.7.2/5']
GREEN = ['6:1 5:.5 6:.5 8:1', '7:1 6:.5 7:.5 5:1', '6:1 5:.5 4:.5 3:1', '4:1 3:1 2:1', '3:1 4:.5 5:.5 6:1', '7:1 8:.5 9:.5 10:1', '11:1 10:.5 9:.5 8:1', '7:1 9:1 5:1']
SLOW3 = ['3:3', '2:3', '3:3', '5:3', '6:3', '5:3', '4:3', '2:3']
SLOW3_END = SLOW3[:4] + ['6:3', '6:3', '4:3', '3:3']


def village():
    """The same homecoming as a country dance."""
    song = Song(104, 3, 67, 52, slow=.08, seed=7)
    low = ((62, 74), (57, 67), (50, 60))

    def dance(bar, chords, strength=.36):
        song.bass('basses cellos', bar, chords, '0:1.2', strength + .06, 'pluck')
        song.figure('violas', bar, chords, '. 0 1'.split(), 1, strength, low, 'pluck')
        song.figure('violins2', bar, chords, '. 2 2'.split(), 1, strength - .04, low, 'pluck')
    opening = ['1.3.5/1', '4.6.1/1', '1.3.5/1', '5.7.2/5']
    dance(0, opening)
    song.figure('harp', 0, opening, '0 1 2 3 4 3'.split(), way='pluck', strength=.4)
    song.tune('clarinet', 4, VILLAGE, .5)
    dance(4, VILLAGE_CHORDS)
    song.tune('violins', 12, VILLAGE_END, .54)
    song.tune('flute', 12, VILLAGE_END, .4)
    song.tune('horns', 12, SLOW3_END, .34, -1)
    dance(12, END_CHORDS)
    song.tune('oboe', 20, GREEN[:4], .48)
    song.tune('flute', 24, GREEN[4:], .5)
    song.pad(STRINGS3, 20, SKY_CHORDS, .3, low)
    song.figure('harp', 20, SKY_CHORDS, '0 1 2 3 4 3'.split(), way='pluck', strength=.42)
    song.bass('basses', 20, SKY_CHORDS, '0:1', .32)
    song.tune('violins', 28, GREEN, .58, grow=.08)
    song.tune('cellos', 28, SLOW3, .46, -1)
    song.pad('violins2 violas horns', 28, SKY_CHORDS, .34, low, grow=.08)
    song.bass('basses', 28, SKY_CHORDS, '0:1', .38)
    song.tune('violins', 36, VILLAGE, .62)
    song.tune('oboe', 36, VILLAGE, .44)
    song.tune('horns', 36, SLOW3, .42, -1)
    dance(36, VILLAGE_CHORDS, .42)
    song.tune('violins', 44, VILLAGE_END, .64)
    song.tune('flute', 44, VILLAGE_END, .46)
    song.tune('trumpets', 48, ['6:1 r:2', '3:1.5 4:.5 5:1', '4:3', '3:3'], .32, -1 + 1)
    song.tune('horns', 44, SLOW3_END, .46, -1)
    dance(44, END_CHORDS, .44)
    song.drums('triangle', 36, 16, [0], .4)
    song.timpani(44, 1, [0], '1', .32)
    song.timpani(51, 1, [0], '1', .32)
    return song


MARKET = ['3:.5 4:.5 5:.5 5:.5 8:1 5:1', '6:.5 7:.5 8:.5 6:.5 5:2', '4:.5 5:.5 6:.5 6:.5 8:1 6:1', '5:.5 4:.5 3:.5 4:.5 2:2', '3:.5 4:.5 5:.5 5:.5 8:1 10:1', '9:.5 8:.5 7:.5 8:.5 6:2', '4:.5 6:.5 8:.5 6:.5 5:.5 7:.5 9:.5 7:.5', '8:1 5:1 1:1 r:1']
MARKET_CHORDS = ['1.3.5/1', '4.6.1/4:2 1.3.5/3:2', '4.6.1/4', '1.3.5/5:2 5.7.2/5:2', '1.3.5/1', '5.7.2/7:2 6.1.3/6:2', '4.6.1/4:2 5.7.2/5:2', '1.3.5/1']
STALL = ['6:.5 6:.5 7:.5 8:.5 7:1 3:1', '6:.5 5:.5 4:.5 5:.5 6:2', '5:.5 5:.5 6:.5 7:.5 8:1 5:1', '4:.5 3:.5 2:.5 3:.5 2:2', '6:.5 6:.5 7:.5 8:.5 7:1 3:1', '6:.5 5:.5 4:.5 5:.5 6:2', '4:.5 4:.5 5:.5 6:.5 8:1 6:1', '7:1 6:.5 7:.5 9:1 5:1']
STALL_CHORDS = ['6.1.3/6:2 3.5.7/3:2', '4.6.1/4', '1.3.5/3', '2.4.6/4:2 5.7.2/5:2', '6.1.3/6:2 3.5.7/3:2', '4.6.1/4', '4.6.1/6', '5.7.2/5']


def shop():
    """A friendly trader: plucked strings and woodwinds."""
    song = Song(104, 4, 65, 34, slow=.05, seed=11)
    low = ((60, 72), (55, 66), (50, 60))

    def bounce(bar, chords, strength=.38):
        song.bass('basses cellos', bar, chords, '0:.8 v2:.8', strength + .04, 'pluck')
        song.figure('violas violins2', bar, chords, '. 1 . 2'.split(), 1, strength - .03, low, 'pluck')
        song.figure('violins2', bar, chords, '. 0 . 1'.split(), 1, strength - .06, low, 'pluck')
    bounce(0, ['1.3.5/1', '5.7.2/5'])
    song.tune('clarinet', 2, MARKET, .48)
    bounce(2, MARKET_CHORDS)
    song.tune('flute', 10, MARKET, .5)
    song.tune('violins', 10, MARKET, .42, 0, 'pluck')
    song.pad('horns', 10, MARKET_CHORDS, .24, ((53, 65),))
    bounce(10, MARKET_CHORDS)
    song.tune('bassoon', 18, STALL, .56, -1)
    song.pad(STRINGS3, 18, STALL_CHORDS, .28, low)
    song.bass('basses', 18, STALL_CHORDS, '0:.8', .4, 'pluck')
    song.tune('oboe', 26, MARKET, .46)
    song.tune('violins', 26, MARKET, .46)
    song.tune('clarinet', 26, ['3:2 5:2', '4:2 3:2', '6:2 4:2', '3:2 0:2', '3:2 5:2', '5:2 3:2', '4:2 4:2', '3:3 r:1'], .36, 0)
    song.pad('horns', 26, MARKET_CHORDS, .28, ((53, 65),))
    bounce(26, MARKET_CHORDS, .42)
    song.drums('triangle', 26, 8, [0, 2], .34)
    return song


def rest():
    """A fire in the dark: harp, one violin and very quiet strings."""
    song = Song(66, 4, 65, 26, slow=.12, seed=13)
    low = ((60, 70), (55, 65), (48, 58))
    harp = '0 1 2 3 4 3 2 1'.split()
    start = ['1.3.5/1', '4.6.1/1']
    song.figure('harp', 0, start, harp, way='pluck', strength=.46)
    song.pad(STRINGS3, 0, start, .2, low)
    song.tune('clarinet', 2, THEME, .42)
    song.figure('harp', 2, THEME_CHORDS, harp, way='pluck', strength=.42)
    song.pad(STRINGS3, 2, THEME_CHORDS, .22, low)
    song.bass('basses', 2, THEME_CHORDS, strength=.24)
    song.tune('solo', 10, SKY, .46)
    song.figure('harp', 10, SKY_CHORDS, harp, way='pluck', strength=.4)
    song.pad(STRINGS3, 10, SKY_CHORDS, .24, low)
    song.bass('basses', 10, SKY_CHORDS, strength=.26)
    song.tune('violins', 18, THEME_END, .4)
    song.tune('flute', 18, THEME_END, .32)
    song.tune('horns', 18, UNDER_END, .28, -1)
    song.figure('harp', 18, END_CHORDS, harp, way='pluck', strength=.4)
    song.pad(STRINGS3, 18, END_CHORDS, .26, low)
    song.bass('basses', 18, END_CHORDS, strength=.28)
    return song


CHARGE = ['3:.5 4:.5 5:1 8:2', '7:.5 8:.5 7:.5 5:.5 6:2', '4:.5 5:.5 6:1 8:1.5 6:.5', '5:3 r:1', '3:.5 4:.5 5:1 10:2', '9:.5 10:.5 9:.5 8:.5 b7:2', '6:1 8:1 9:1.5 8:.5', '8:3 r:1']
CHARGE_CHORDS = ['1.3.5/1', '5.7.2/7:2 4.6.1/6:2', '4.6.1/4', '1.3.5/5:2 5.7.2/5:2', '1.3.5/1', 'b7.2.4/b7', '4.6.1/4:2 5.7.2/5:2', '1.3.5/1']
CLASH = ['6:1 8:.5 7:.5 6:1 3:1', '6:1 8:.5 9:.5 8:2', '10:1 9:.5 8:.5 5:2', '9:1 8:.5 7:.5 7:2', '6:1 8:.5 7:.5 6:1 10:1', '11:1 10:.5 9:.5 8:2', '9:.5 8:.5 6:1 4:1 6:1', '7:1.5 8:.5 9:2']
CLASH_CHORDS = ['6.1.3/6', '4.6.1/4', '1.3.5/3', '5.7.2/5', '6.1.3/6', '4.6.1/4', '2.4.6/2', '5.7.2/5']
GALLOP = '0 1 1 2 0 1 1 2'.split()


def fight():
    """Swords out, spirits high. Busy strings under a broad horn call."""
    song = Song(126, 4, 62, 52, seed=17)
    low = ((62, 74), (57, 67), (50, 62))

    def drive(bar, chords, strength=.36, grow=0.):
        song.figure('violas', bar, chords, GALLOP, .5, strength, low, 'short', grow)
        song.figure('violins2', bar, chords, '2 1 2 1 2 1 2 1'.split(), .5, strength - .06, low, 'short', grow)
        song.bass('cellos basses', bar, chords, '0:.8 1.5:.4 2:.8 3:.8', strength + .08, 'short')
    drive(0, ['1.3.5/1'] * 4, .28, .1)
    song.timpani(0, 4, [0, 2.5], '1', .3)
    song.tune('horns', 4, CHARGE, .56, -1)
    drive(4, CHARGE_CHORDS)
    song.timpani(4, 8, [0], '1', .3)
    song.tune('violins', 12, CHARGE, .6)
    song.tune('trumpets', 16, CHARGE[4:], .4)
    song.tune('horns', 12, ['1:2 3:2', '2:2 1:2', '1:4', '3:2 2:2', '3:2 5:2', '4:4', '4:2 5:2', '3:3 r:1'], .42, -1)
    drive(12, CHARGE_CHORDS, .4)
    song.drums('snare', 12, 8, [1, 3, 3.5], .32)
    song.tune('violins', 20, CLASH, .58)
    song.tune('cellos', 20, CLASH, .5, -1)
    song.pad('horns trombones', 20, CLASH_CHORDS, .34, ((55, 66), (47, 59)))
    song.figure('violas violins2', 20, CLASH_CHORDS, '0 1 2 1 0 1 2 1'.split(), .5, .34, low, 'short')
    song.bass('basses', 20, CLASH_CHORDS, '0:.8 2:.8', .44, 'short')
    # The fight holds its breath.
    calm = ['4.6.1/4', '1.3.5/3', '2.4.6/2', '6.1.3/6', '4.6.1/4', '1.3.5/3', '2.4.6/4', '5.1.2/5:2 5.7.2/5:2']
    song.pad(STRINGS3, 28, calm, .26, low, grow=.14)
    song.tune('oboe', 28, ['6:2 8:2', '7:1 6:1 5:2', '4:2 6:2', '5:1 4:1 3:2'], .44)
    song.tune('flute', 32, ['6:2 8:2', '10:1 9:1 8:2', '9:2 11:2', '9:2 7:2'], .46, grow=.1)
    song.bass('cellos basses', 28, calm, '0:.8 2:.8', .34, 'pluck')
    song.figure('harp', 28, calm, '0 1 2 3 4 3 2 1'.split(), way='pluck', strength=.4)
    song.figure('violas', 34, calm[6:], GALLOP, .5, .26, low, 'short', .14)
    song.roll(35, 4, '5', .4)
    song.hits.append(('swell', song.at(144), .5))
    song.tune('violins', 36, CHARGE, .66)
    song.tune('horns', 36, CHARGE, .56, -1)
    song.tune('trumpets', 36, ['r:4', 'r:4', '4:2 6:2', '5:3 r:1', '3:2 5:2', '4:4', '4:2 5:2', '5:3 r:1'], .42)
    song.pad('trombones', 36, CHARGE_CHORDS, .36, ((47, 59),))
    drive(36, CHARGE_CHORDS, .44)
    song.drums('snare', 36, 8, [1, 3, 3.5], .36)
    song.timpani(36, 8, [0, 2.5], '1', .36)
    song.tune('violins', 44, CLASH, .6)
    song.tune('horns', 44, ['1:4', '1:2 4:2', '3:2 5:2', '5:2 2:2', '3:4', '4:4', '2:2 4:2', '5:4'], .44, -1)
    song.pad('trombones trombones', 44, CLASH_CHORDS, .32, ((52, 62), (45, 55)))
    drive(44, CLASH_CHORDS, .4)
    song.timpani(51, 1, [0, 1, 2, 3], '5', .34)
    return song


DREAD = ['3:1.5 4:.5 5:2', '8:1.5 7:.5 5:2', '6:1.5 7:.5 8:1 6:1', '5:4', '4:1.5 5:.5 6:1 4:1', '5:1 3:1 8:2', '6:1 4:1 2:2', '2:2 5:2']
DREAD_CHORDS = ['1.3.5/1', '3.5.7/7', '6.1.3/6', '5.#7.2/5', '4.6.1/4', '1.3.5/3', '2.4.6/4', '5.#7.2/5']
PLEA = ['10:2 9:.5 8:.5 7:1', '8:3 5:1', '6:1 7:.5 8:.5 9:1 10:1', '9:4', '11:2 10:.5 9:.5 8:1', '10:1.5 9:.5 8:2', '9:1 8:1 6:1 9:1', '#7:2 9:2']
PLEA_CHORDS = ['6.1.3/6', '1.3.5/5', '4.6.1/4', '5.#7.2/5', '4.6.1/4', '1.3.5/3', '2.4.6/2', '5.#7.2/5']
NEEDLES = '2 1 2 2+ 2 1 1+ 1'.split()


def boss():
    """High strings that never rest, low brass that means it, and one moment of silence."""
    song = Song(146, 4, 62, 60, 'minor', seed=19)
    high = ((74, 84), (69, 77), (62, 72))
    low = ((60, 72), (55, 66), (50, 60))
    pulse = '0:.8 1:.4 1.5:.4 2:.8 3:.8'
    still = ['1.3.5/1', '1.3.5/1', '6.1.3/1', '5.#7.2/1']
    song.figure('violins', 0, still, NEEDLES, .5, .36, high, 'short', .08)
    song.bass('cellos basses', 0, still, '0:.8 3:.8', .4, 'short')
    song.timpani(0, 4, [0, 3], '1', .38)
    song.tune('trombones tuba', 4, DREAD, .6, -1)
    song.figure('violins', 4, DREAD_CHORDS, NEEDLES, .5, .30, high, 'short')
    song.figure('violas', 4, DREAD_CHORDS, '0 1 0 1 0 1 0 1'.split(), .5, .32, low, 'short')
    song.bass('cellos basses', 4, DREAD_CHORDS, pulse, .44, 'short')
    song.timpani(4, 8, [0], '1', .36)
    song.tune('trombones', 12, DREAD, .62, -1)
    song.tune('horns', 12, DREAD, .54)
    song.figure('violins violins2', 12, DREAD_CHORDS, NEEDLES, .5, .32, high, 'short')
    song.bass('cellos basses', 12, DREAD_CHORDS, pulse, .48, 'short')
    song.bass('tuba', 12, DREAD_CHORDS, '0:1', .4)
    song.timpani(12, 8, [0, 2.5], '1', .4)
    song.drums('snare', 16, 4, [1, 3, 3.5], .32)
    # A plea in the middle of the storm.
    song.tune('violins', 20, PLEA, .64)
    song.tune('violas', 20, PLEA, .5, -1)
    song.pad('horns trombones trombones', 20, PLEA_CHORDS, .36, ((57, 67), (50, 60), (45, 55)))
    song.figure('violins2', 20, PLEA_CHORDS, '0 1 2 1 0 1 2 1'.split(), .5, .36, low, 'short')
    song.bass('cellos basses', 20, PLEA_CHORDS, '0:.8 2:.8 3:.8', .46, 'short')
    # Everything drops away. Something moves in the dark.
    dark = ['1.3.5/1', 'b2.4.6/1', '1.3.5/1', '#4.6.1/1', '4.6.1/4', 'b2.4.6/4', '5.1.2/5', '5.#7.2/5']
    song.pad('violins2 violas', 28, dark, .3, ((62, 72), (55, 66)), 'shake', .22)
    song.bass('cellos basses', 28, dark, '0:.8 2:.8', .36, 'pluck')
    song.tune('bassoon', 28, ['r:2 3:1.5 4:.5', '5:3 r:1', 'r:2 3:1.5 4:.5', '#4:3 r:1'], .5, 0 - 1)
    song.tune('clarinet', 32, ['r:2 6:1.5 5:.5', '4:3 r:1'], .46)
    song.figure('violins', 34, dark[6:], NEEDLES, .5, .3, high, 'short', .16)
    song.tune('horns', 34, ['5:4', '5:4'], .36, -1, grow=.2)
    song.roll(35, 4, '5', .5)
    song.hits.append(('swell', song.at(144), .6))
    # One step higher, with everybody playing.
    song.key(2)
    song.tune('horns', 36, DREAD, .64)
    song.tune('trombones', 36, DREAD, .64, -1)
    song.tune('trumpets', 40, ['4:2 6:2', '5:2 8:2', '6:2 4:2', '5:4'], .46)
    song.figure('violins violins2', 36, DREAD_CHORDS, NEEDLES, .5, .36, high, 'short')
    song.figure('violas', 36, DREAD_CHORDS, '0 1 0 1 0 1 0 1'.split(), .5, .38, low, 'short')
    song.bass('cellos basses', 36, DREAD_CHORDS, pulse, .52, 'short')
    song.bass('tuba', 36, DREAD_CHORDS, '0:1', .46)
    song.timpani(36, 8, [0, 2.5], '1', .44)
    song.drums('snare', 36, 8, [1, 3, 3.5], .36)
    song.hits.append(('crash', song.at(144), .45))
    song.tune('violins', 44, PLEA, .72)
    song.tune('violas', 44, PLEA, .56, -1)
    song.tune('trumpets', 48, PLEA[4:6] + ['r:4', 'r:4'], .4, -1 + 0)
    song.pad('horns trombones trombones', 44, PLEA_CHORDS, .42, ((57, 67), (50, 60), (45, 55)))
    song.figure('violins2', 44, PLEA_CHORDS, '0 1 2 1 0 1 2 1'.split(), .5, .4, low, 'short')
    song.bass('cellos basses', 44, PLEA_CHORDS, '0:.8 2:.8 3:.8', .5, 'short')
    song.bass('tuba', 44, PLEA_CHORDS, '0:1', .42)
    song.timpani(44, 8, [0], '1', .4)
    song.key(-2)
    # Sinks back to the needles, ready to begin again.
    down = ['6.1.3/6', '4.6.1/4', '2.4.6/2', '5.#7.2/5', '1.3.5/1', '6.1.3/1', '1.3.5/1', '5.#7.2/5']
    song.figure('violins', 52, down, NEEDLES, .5, .42, high, 'short', -.08)
    song.pad('horns trombones violas', 52, down[:4], .4, ((57, 67), (48, 59), (45, 55)), grow=-.12)
    song.tune('trombones tuba', 56, ['3:1.5 4:.5 5:2', '6:4', '5:1.5 4:.5 3:2', '2:4'], .46, -1)
    song.bass('cellos basses', 52, down, '0:.8 2:.8 3:.8', .44, 'short')
    song.timpani(52, 8, [0], '1', .34)
    return song


SONGS = {'title': title, 'map': map_, 'village': village, 'shop': shop, 'rest': rest, 'fight': fight, 'boss': boss}


def render(name, samples, folder):
    song = SONGS[name]()
    loop = song.render(samples)
    seconds, pad = len(loop) / RATE, int(PAD * RATE)
    wave, sound = folder / (name + '.wav'), folder / (name + '.mp3')
    loop *= .5 / np.abs(loop).max()
    soundfile.write(wave, np.concatenate([loop[-pad:], loop, loop[:pad]]), RATE, subtype='PCM_24')
    report = subprocess.run(['ffmpeg', '-hide_banner', '-i', wave, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    loudness = float(report.rsplit('I:', 1)[1].split('LUFS')[0])
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wave, '-af', f'volume={-19 - loudness:.2f}dB,alimiter=limit=.89:level=false', '-ar', '44100', '-b:a', '128k', sound], check=True)
    out = ROOT / 'music' / (name + '.js')
    out.write_text(f"'use strict';\n// Made by tools/music.py.\nMUSIC.{name}={{loop:{seconds:.6f},pad:{PAD},sound:'{base64.b64encode(sound.read_bytes()).decode()}'}};\n")
    return f'{name}: {seconds:.1f} s, {len(song.notes)} notes, {out.stat().st_size // 1024} KB'


if __name__ == '__main__':
    words = [word for word in sys.argv[1:] if not word.startswith('--')]
    keep = next((Path(word.split('=')[1]) for word in sys.argv if word.startswith('--keep=')), None)
    with tempfile.TemporaryDirectory() as scratch:
        folder = keep or Path(scratch)
        folder.mkdir(exist_ok=True)
        for name in words[1:] or SONGS:
            print(render(name, Path(words[0]), folder), flush=True)
