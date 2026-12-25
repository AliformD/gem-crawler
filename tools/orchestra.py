"""A small orchestra made of recordings of real players.

It plays the VSCO 2 Community Edition samples (public domain, CC0): every note is
a recording of a string section, horn, flute and so on. This file decides how a
note is played. tools/music.py decides which notes.

The song is mixed on a loop of tape: whatever rings past the end lands on the
start again. That is why the finished songs repeat without a gap or a click.
"""
import re
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile
from scipy.ndimage import map_coordinates
from scipy.signal import butter, sosfilt

RATE = 44100

# How each instrument sits in the hall.
#   files:   recordings for long, short and plucked notes
#   gain:    decibels
#   pan:     -1 left to 1 right
#   far:     how much of the hall is heard, 0 to 1
#   players: how many recordings are stacked for one note
INSTRUMENTS = {
    'violins': dict(long='ViolinEnsSusVib', short='ViolinEnsSpic', pluck='ViolinEnsPizz', shake='ViolinEnsTrem', gain=0, pan=-.45, far=.42, players=3),
    'violins2': dict(long='ViolinEnsSusVib', short='ViolinEnsSpic', pluck='ViolinEnsPizz', shake='ViolinEnsTrem', gain=-5, pan=-.15, far=.48, players=2),
    'violas': dict(long='ViolaEnsSusVib', short='ViolaEnsSpic', pluck='ViolaEnsPizz', shake='ViolaEnsTrem', gain=-4, pan=.2, far=.48, players=2),
    'cellos': dict(long='CelloEnsSusVib', short='CelloEnsSpic', pluck='CelloEnsPizz', shake='CelloEnsTrem', gain=-2, pan=.42, far=.42, players=2),
    'basses': dict(long='ContrabassSusVB', short='ContrabassSpic', pluck='ContrabassPizz', shake='ContrabassTrem', gain=-3, pan=.55, far=.4, players=1),
    'solo': dict(long='SViolinVib', short='SViolinSpic', pluck='SViolinPizz', gain=-4, pan=-.2, far=.45, players=1),
    'flute': dict(long='FluteSusVib', short='FluteStac', gain=-3, pan=-.12, far=.5, players=1),
    'oboe': dict(long='OboeSusVib', short='OboeStac', gain=-4, pan=.08, far=.5, players=1),
    'clarinet': dict(long='ClarinetSus', short='ClarinetStac', gain=-3, pan=-.05, far=.5, players=1),
    'bassoon': dict(long='BassoonVib', short='BassoonStac', gain=-3, pan=.15, far=.5, players=1),
    'horns': dict(long='FHornSus', short='FHornStac', gain=-2, pan=-.35, far=.68, players=3),
    'trumpets': dict(long='TrumpetSus', short='TrumpetStac', gain=-4, pan=.3, far=.7, players=2),
    'trombones': dict(long='TromboneSus', short='TromboneStac', gain=-3, pan=.45, far=.66, players=2),
    'tuba': dict(long='TubaSus', short='TubaStac', gain=-5, pan=.5, far=.62, players=1),
    'harp': dict(pluck='Harp', gain=-3, pan=-.55, far=.45, players=1),
    'bells': dict(pluck='Glockenspiel', gain=-16, pan=.25, far=.6, players=1),
    'timpani': dict(pluck='Timpani', roll='TimpaniRolls', gain=1, pan=.1, far=.6, players=1),
}
DRUMS = {
    'swell': (['susCymb1-cresc-Median_v1'], -7, -.2), 'crash': (['cymbal-crash1_mf_rr1', 'cymbal-crash1_mf_rr2'], -6, .1),
    'boom': (['BDrumNewhit_v4_rr1_Sum', 'BDrumNewhit_v4_rr2_Sum'], -2, 0), 'triangle': (['Triangle3-Hit_v1_rr1_Sum', 'Triangle3-Hit_v1_rr2_Sum'], -17, .35),
    'snare': (['Snare2-HitSN_v5_rr1_Sum', 'Snare2-HitSN_v5_rr2_Sum'], -10, .15), 'tambourine': (['Tamb1-Hit_v1_rr1_Sum', 'Tamb1-Hit_v1_rr2_Sum'], -15, .3),
}


def loudness(sound):
    return float(np.sqrt(np.mean(sound ** 2)) + 1e-9)


def true_pitch(sound, key):
    """How many cents a recording is off, by looking for the strongest overtones."""
    mono = sound[int(.25 * RATE):int(1.6 * RATE)].mean(axis=1)
    if len(mono) < RATE * .3:
        mono = sound[:int(.6 * RATE)].mean(axis=1)
    spectrum = np.abs(np.fft.rfft(mono * np.hanning(len(mono)), 1 << 18))
    cents = np.arange(-70, 71, 2)
    base = 440 * 2 ** ((key - 69) / 12) * 2 ** (cents / 1200)
    total = sum(spectrum[np.minimum((base * part * (1 << 18) / RATE).round().astype(int), len(spectrum) - 1)] / part ** .5 for part in range(1, 7))
    return float(cents[int(np.argmax(total))])


class Recordings:
    """The recordings of one way to play one instrument."""

    def __init__(self, folder, name):
        self.folder, self.name = folder, name
        text = re.sub(r'//.*', '', (folder / (name + '.sfz')).read_text(encoding='latin1'))
        home = re.search(r'default_path=(.*)', text)[1].strip().replace('\\', '/')
        self.takes = []
        for body in re.findall(r'<region>([^<]*)', text):
            facts = dict(re.findall(r'(\w+)=(.*?)(?=\s+\w+=|\s*$)', body, re.M))
            self.takes.append((int(facts['pitch_keycenter']), int(facts.get('hivel', 127)), home + facts['sample'].strip().replace('\\', '/')))
        self.levels = sorted({top for _, top, _ in self.takes})
        self.keys = sorted({key for key, _, _ in self.takes})

    def pick(self, pitch, strength, turn):
        """The nearest recording. Another turn takes another one, so stacked players differ."""
        near = sorted(self.keys, key=lambda key: abs(key - pitch) + (.4 if key < pitch else 0))
        key = near[min(turn, len(near) - 1) if turn < 2 else 0]
        if abs(key - pitch) > 5:
            key = near[0]
        takes = [take for take in self.takes if take[0] == key]
        tops = sorted({top for _, top, _ in takes})
        top = tops[min(len(tops) - 1, int(strength * len(tops)))]
        takes = [take for take in takes if take[1] == top]
        return key, self.folder / takes[turn % len(takes)][2]


@lru_cache(maxsize=None)
def load(path, key, short):
    """A recording that starts on time, is in tune and has a known loudness."""
    sound, rate = soundfile.read(str(path), dtype='float32', always_2d=True)
    assert rate == RATE, path
    if sound.shape[1] == 1:
        sound = np.repeat(sound, 2, axis=1)
    step = 220
    level = np.sqrt(np.add.reduceat((sound ** 2).mean(axis=1), np.arange(0, len(sound), step)) / step)
    peak = level[:int(RATE * 1.5 / step)].max()
    start = max(0, int(np.argmax(level > peak * .04)) * step - 220)
    lead = max(0, int(np.argmax(level > peak * .5)) * step - start)
    sound = sound[start:]
    part = sound[:int(.25 * RATE)] if short else sound[lead:lead + int(1.5 * RATE)]
    # Drums have no clear pitch, and very short notes are hard to measure.
    off = 0 if not key or 'Timpani' in str(path) else np.clip(true_pitch(sound, key), -30, 30)
    return sound / loudness(part), lead / RATE, float(off)


@lru_cache(maxsize=3000)
def bend(path, key, short, ratio):
    sound, lead, _ = load(path, key, short)
    count = int(min(len(sound), RATE * 11) / ratio) - 2
    where = np.arange(count) * ratio
    return np.stack([map_coordinates(sound[:, side], [where], order=3, prefilter=False, mode='nearest') for side in (0, 1)], axis=1).astype('float32'), lead / ratio


class Hall:
    def __init__(self, folder, seconds, seed=1):
        self.folder = Path(folder)
        self.size = int(round(seconds * RATE))
        self.near = np.zeros((self.size, 2), 'float32')
        self.far = np.zeros((self.size, 2), 'float32')
        self.random = np.random.default_rng(seed)
        self.books = {}
        self.turn = 0

    def book(self, name):
        if name not in self.books:
            self.books[name] = Recordings(self.folder, name)
        return self.books[name]

    def put(self, sound, when, pan, far):
        """Adds a sound to the loop. Past the end means back at the start."""
        middle, side = sound.mean(axis=1), (sound[:, 0] - sound[:, 1]) * .15
        angle = (pan + 1) * np.pi / 4
        placed = np.stack([middle * np.cos(angle) + side, middle * np.sin(angle) - side], axis=1) * 1.2
        start = int(round(when * RATE)) % self.size
        while len(placed):
            piece = placed[:self.size - start]
            self.near[start:start + len(piece)] += piece * (1 - far * .55)
            self.far[start:start + len(piece)] += piece * far
            placed, start = placed[len(piece):], 0

    def note(self, name, pitch, when, length, strength, way='long', tied=False):
        """One note. `tied` slides in from the note before, like one bow stroke."""
        about = INSTRUMENTS[name]
        short = way in ('short', 'pluck')
        book = self.book(about[way])
        gain = about['gain'] + (3 if way == 'pluck' and 'long' in about else 0)   # plucked strings carry less
        level = 10 ** ((gain - 21 * (1 - strength)) / 20) * .1
        players = about['players']
        for player in range(players):
            self.turn += 1
            key, path = book.pick(pitch, strength, player if players > 1 and not short else self.turn % 2 * 2 if short else 0)
            off = load(path, key, short)[2]
            drift = self.random.normal(0, 4 if players > 1 else 2) + (player - (players - 1) / 2) * 5
            ratio = round(2 ** ((pitch - key) / 12 + (drift - off) / 1200), 5)
            sound, lead = bend(path, key, short, ratio)
            late = self.random.normal(0, .008 if players > 1 else .005) + player * .004
            if short:
                gone = min(len(sound), int((max(length, .3) + (1.6 if way == 'pluck' else .5)) * RATE))
                shape = np.ones(gone, 'float32')
                fade = min(gone, int(.35 * RATE))
                shape[-fade:] = np.linspace(1, 0, fade) ** 2
                begin = when - min(lead, .05) + late
                sound = sound[:gone]
            else:
                skip = int((lead + .05) * RATE) if tied else int(max(0, lead - .12) * RATE)
                rise, fall = (.09, .2) if tied else (.035, .28)
                gone = min(len(sound) - skip, int((length + fall) * RATE))
                shape = self.swell(gone, length, rise, fall)
                begin = when + late - (.045 if tied else min(lead, .12) * .75)
                sound = sound[skip:skip + gone]
            self.put(sound * (shape * level / players ** .6)[:, None], begin, about['pan'] + (player - (players - 1) / 2) * .16, about['far'])

    @staticmethod
    def swell(count, length, rise, fall):
        """Held notes open up a little and relax again. A flat line sounds like a machine."""
        time = np.arange(count) / RATE
        body = .86 + .14 * np.sin(np.pi * np.clip(time / max(length, .3), 0, 1)) ** .8
        opening = np.sin(np.clip(time / rise, 0, 1) * np.pi / 2)
        closing = np.cos(np.clip((time - (count / RATE - fall)) / fall, 0, 1) * np.pi / 2)
        return (body * opening * closing).astype('float32')

    def drum(self, name, when, strength):
        files, gain, pan = DRUMS[name]
        self.turn += 1
        path = self.folder / 'Percussion' / (files[self.turn % len(files)] + '.wav')
        sound, _, _ = load(path, 0, True)
        # A cymbal swell has to end on the beat, not start there.
        begin = when - (int(np.argmax(np.abs(sound).max(axis=1))) / RATE if name == 'swell' else 0)
        if name == 'swell':
            sound = sound / np.abs(sound).max() * 3
        self.put(sound[:RATE * 5] * 10 ** ((gain - 21 * (1 - strength)) / 20) * .1, begin, pan, .6)

    def finish(self):
        """Adds the hall itself: about two seconds of echo, darker as it fades."""
        count = min(self.size, int(3.2 * RATE))
        time = np.arange(count) / RATE
        noise = np.random.default_rng(7).normal(size=(count, 2))
        noise += .8 * noise.mean(axis=1, keepdims=True) * 2 ** .5     # both ears hear partly the same room
        room = np.zeros((count, 2))
        for low, high, last in ((60, 350, 2.3), (350, 2200, 2.1), (2200, 6500, 1.35), (6500, 14000, .7)):
            room += sosfilt(butter(2, (low, high), 'band', fs=RATE, output='sos'), noise, axis=0) * np.exp(-6.9 * time / last)[:, None]
        wait = int(.024 * RATE)
        room[wait:] = room[:-wait]
        room[:wait] = 0
        room *= np.clip(time / .05, .25, 1)[:, None]
        for tap, side in zip((.013, .019, .027, .036, .047, .061), (0, 1, 1, 0, 0, 1)):
            room[int(tap * RATE), side] += 2.2 * (1 - tap * 8)
        room /= np.sqrt((room ** 2).sum(axis=0))
        # Turning the tape into waves makes the echo wrap around as well.
        echo = np.fft.irfft(np.fft.rfft(self.far, axis=0) * np.fft.rfft(room, self.size, axis=0), self.size, axis=0)
        mix = np.fft.rfft(self.near + .85 * echo, axis=0)
        pitch = np.fft.rfftfreq(self.size, 1 / RATE)
        # Less rumble, and a gain top so that a long session stays easy on the ears.
        tone = 1 / (1 + (32 / np.maximum(pitch, 1)) ** 4) * (1 - .3 * np.clip(np.log2(np.maximum(pitch, 1) / 3500) / 2, 0, 1))
        return np.fft.irfft(mix * tone[:, None], self.size, axis=0)
