"""Write the game's music: one theme, arranged for every screen.

Needs fluidsynth, ffmpeg and the MuseScore General soundfont (MIT):
    sudo apt install fluidsynth ffmpeg musescore-general-soundfont-small
    python tools/music.py            # every song
    python tools/music.py title boss # only these

Each song becomes music/<name>.js, an MP3 stored as text. A page opened straight
from a folder may load a script but may not read a sound file, so this keeps the
music working without a server.

Notes are scale steps: 1 is the home note, 8 the same note an octave up, 0 the
step below home. "5:1.5" holds step 5 for one and a half beats, "r:1" is silence.
"""
import array
import base64
import random
import struct
import subprocess
import sys
import tempfile
import wave as wavefile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONT = '/usr/share/sounds/sf3/MuseScore_General_Lite.sf3'
PAD = .25          # seconds kept on both sides of the loop
MODES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10]}
LUTE, HARP, DULCIMER, RECORDER, FLUTE, OBOE, FIDDLE = 24, 46, 15, 74, 73, 68, 40
CELLO, PLUCKED, STRINGS, HORN, TRUMPET, TIMPANI, CHOIR = 42, 45, 48, 60, 56, 47, 52
TAMBOURINE, FRAME_LOW, FRAME_HIGH, BASS_DRUM, TRIANGLE = 54, 64, 62, 36, 81

# The theme: a rising fifth like a small fanfare, then a gentle walk down.
WALTZ_A = ['1:1 5:1.5 6:.5', '5:1 3:2', '4:1 3:.5 4:.5 5:1', '2:3', '1:1 5:1.5 6:.5', '8:1 6:1 5:1', '4:.5 5:.5 4:1 2:1', '1:3']
WALTZ_B = ['6:1 6:.5 7:.5 8:1', '7:.5 6:.5 5:2', '6:1 5:.5 4:.5 3:1', '2:3', '3:1 5:1.5 4:.5', '3:.5 2:.5 1:2', '2:1 3:.5 2:.5 0:1', '1:3']
MARCH_A = ['1:1 5:1.5 6:.5 5:1', '3:1 4:.5 5:.5 3:2', '4:1 3:.5 4:.5 5:1 2:1', '2:3 r:1', '1:1 5:1.5 6:.5 5:1', '8:1.5 7:.5 6:1 5:1', '4:.5 5:.5 4:.5 3:.5 2:1 0:1', '1:3 r:1']
MARCH_B = ['6:1.5 7:.5 8:1 6:1', '5:1.5 6:.5 5:2', '4:1 5:.5 6:.5 5:1 3:1', '2:3 r:1', '6:1 8:1 9:1 8:1', '7:.5 6:.5 5:1 8:2', '4:.5 5:.5 6:1 5:.5 4:.5 2:1', '1:3 r:1']
JIG_A = ['1:1 5:.5 5:1 6:.5', '5:1 3:.5 3:1.5', '4:1 3:.5 4:.5 5:.5 4:.5', '2:2.5 r:.5', '1:1 5:.5 5:1 6:.5', '8:1 6:.5 5:1 3:.5', '4:.5 5:.5 4:.5 2:1 0:.5', '1:2.5 r:.5']
JIG_B = ['6:1 6:.5 7:.5 8:.5 6:.5', '5:1 6:.5 5:1.5', '4:1 6:.5 5:1 3:.5', '2:2.5 r:.5', '6:1 8:.5 9:1 8:.5', '7:.5 6:.5 5:.5 8:1.5', '4:.5 5:.5 6:.5 5:.5 4:.5 2:.5', '1:2.5 r:.5']
CHORDS_A = [1, 1, 4, 5, 1, 4, 5, 1]
CHORDS_B = [4, 1, 4, 5, 1, 6, 5, 1]
MARCH_CHORDS_B = [4, 1, 4, 5, 4, 1, 5, 1]


class Song:
    def __init__(self, tempo, beats, tonic, mode='major', seed=1):
        self.tempo, self.beats, self.tonic, self.mode = tempo, beats, tonic, mode
        self.notes = []            # channel, start beat, length, pitch, loudness
        self.channels = {}
        self.random = random.Random(seed)
        self.bar = 0
        self.length = 0

    def voice(self, name, program, volume=90, pan=64):
        self.channels[name] = (len([c for c in self.channels.values()]) + (len(self.channels) >= 9), program, volume, pan)

    def pitch(self, step, sharp7=False):
        octave, index = divmod(step - 1, 7)
        raised = 1 if sharp7 and self.mode == 'minor' and index == 6 else 0
        return self.tonic + 12 * octave + MODES[self.mode][index] + raised

    def play(self, voice, beat, length, pitch, loud):
        channel = 9 if voice == 'drum' else self.channels[voice][0]
        late = self.random.gauss(0, .007) * self.tempo / 60
        self.notes.append((channel, max(0, self.bar * self.beats + beat + late), length, pitch, max(1, min(127, int(loud + self.random.gauss(0, 3))))))

    def chord(self, root):
        return [self.pitch(root + step, sharp7=root == 5) for step in (0, 2, 4)]

    def melody(self, voice, bars, chords, loud=84, octave=0, third=None, start=0):
        for number, (bar, root) in enumerate(zip(bars, chords)):
            here, self.bar = self.bar, self.bar + start + number
            beat = 0
            for token in bar.split():
                step, length = token.split(':')
                length = float(length)
                if step != 'r':
                    step = int(step)
                    # Phrases swell towards their middle and lean on the first beat.
                    shade = loud + 7 * (1 - abs(number % 4 - 1.5) / 1.5) + (4 if beat == 0 else 0)
                    self.play(voice, beat, length * .95, self.pitch(step, root == 5) + 12 * octave, shade)
                    if third and length >= .5:
                        wanted = self.pitch(step - 2, root == 5) + 12 * octave
                        self.play(third, beat, length * .92, wanted, shade - 16)
                beat += length
            self.bar = here

    def back(self, bars, layers):
        """Accompaniment for a list of chord roots."""
        for root in bars:
            tones = self.chord(root)
            for layer in layers:
                getattr(self, 'layer_' + layer)(tones)
            self.bar += 1

    # ── Layers ──
    def rolling(self, voice, tones, pattern, loud, step=.5, octave=0):
        spread = tones + [tone + 12 for tone in tones]
        for index, tone in enumerate(pattern):
            if tone is not None:
                self.play(voice, index * step, step * 2.4, spread[tone] + 12 * octave, loud + (9 if index == 0 else 0))

    def layer_lute(self, tones):
        self.rolling('lute', tones, [0, 2, 3, 4, 3, 2] if self.beats == 3 else [0, 2, 3, 4, 5, 4, 3, 2], 62, octave=-1)

    def layer_harp(self, tones):
        self.rolling('harp', tones, [0, 1, 2, 3, 4, 5] if self.beats == 3 else [0, 2, 3, 4, 5, 4, 3, 2], 54)

    def layer_slowharp(self, tones):
        self.rolling('harp', tones, [0, 2, 4], 58, step=1, octave=-1)

    def layer_strum(self, tones):
        for beat in range(self.beats):
            up = beat % 2
            for index, tone in enumerate(tones + [tones[0] + 12]):
                self.play('lute', beat + index * .022, .8, tone - (0 if up else 0), 60 - 10 * up)
            if up:
                for index, tone in enumerate(reversed(tones)):
                    self.play('lute', beat + .5 + index * .02, .4, tone, 46)

    def layer_bass(self, tones):
        self.play('bass', 0, 1.6, tones[0] - 24 if tones[0] > 58 else tones[0] - 12, 74)
        self.play('bass', self.beats // 2 if self.beats == 4 else 2, .9, (tones[2] - 24) if tones[2] > 58 else tones[2] - 12, 60)

    def layer_jigbass(self, tones):
        self.play('bass', 0, .9, tones[0] - 12, 72)
        self.play('bass', 1.5, .9, tones[2] - 12, 60)

    def layer_oompah(self, tones):
        for beat in (.5, 1, 2, 2.5):
            for tone in tones[1:]:
                self.play('lute', beat, .35, tone, 48)

    def layer_pad(self, tones):
        for tone in tones:
            self.play('pad', 0, self.beats * .99, tone - 12, 46)

    def layer_choir(self, tones):
        for tone in tones:
            self.play('choir', 0, self.beats * .99, tone, 40)

    def layer_pulse(self, tones):
        low = tones[0] - 12
        for index in range(self.beats * 2):
            self.play('pulse', index * .5, .32, low if index % 4 != 3 else tones[2] - 12, 62 + (12 if index % 4 == 0 else 0))

    def layer_softdrum(self, tones):
        self.play('drum', 0, .4, FRAME_LOW, 46)
        self.play('drum', self.beats - 1, .3, FRAME_HIGH, 30)
        self.play('drum', self.beats - .5, .3, FRAME_HIGH, 24)

    def layer_jigdrum(self, tones):
        for beat, drum, loud in ((0, FRAME_LOW, 54), (1, FRAME_HIGH, 30), (1.5, FRAME_LOW, 44), (2.5, FRAME_HIGH, 32), (1.5, TAMBOURINE, 34)):
            self.play('drum', beat, .3, drum, loud)

    def layer_marchdrum(self, tones):
        for beat, drum, loud in ((0, BASS_DRUM, 62), (0, FRAME_LOW, 66), (1, TAMBOURINE, 40), (1.5, FRAME_HIGH, 44), (2, FRAME_LOW, 58), (2.5, FRAME_HIGH, 38), (3, TAMBOURINE, 44), (3.5, FRAME_HIGH, 46)):
            self.play('drum', beat, .3, drum, loud)

    def layer_timpani(self, tones):
        self.play('timpani', 0, 1, 38 + (tones[0] - 38) % 12, 72)
        self.play('timpani', 3, .5, 38 + (tones[0] - 38) % 12, 52)
        self.play('timpani', 3.5, .5, 38 + (tones[0] - 38) % 12, 60)

    # ── Rendering ──
    def midi(self, passes=3):
        tick = 480
        self.length = self.bar * self.beats
        events = []
        for _, (channel, program, volume, pan) in self.channels.items():
            events += [(0, 0, bytes([0xC0 | channel, program])), (0, 0, bytes([0xB0 | channel, 7, volume])), (0, 0, bytes([0xB0 | channel, 10, pan]))]
        for turn in range(passes):
            for channel, start, length, pitch, loud in self.notes:
                on = int((start + turn * self.length) * tick)
                events.append((on, 2, bytes([0x90 | channel, pitch, loud])))
                events.append((on + max(30, int(length * tick)), 1, bytes([0x80 | channel, pitch, 0])))
        track = b'\x00\xff\x51\x03' + int(60e6 / self.tempo).to_bytes(3, 'big')
        now = 0
        for when, _, data in sorted(events, key=lambda event: (event[0], event[1])):
            track += variable(when - now) + data
            now = when
        track += b'\x00\xff\x2f\x00'
        return b'MThd' + struct.pack('>IHHH', 6, 0, 1, tick) + b'MTrk' + struct.pack('>I', len(track)) + track


def variable(value):
    parts = [value & 127]
    while value > 127:
        value >>= 7
        parts.append(value & 127 | 128)
    return bytes(reversed(parts))


# ── THE SONGS ────────────────────────────────────────
def title():
    song = Song(96, 3, 62, seed=3)
    song.voice('lead', RECORDER, 84, 58)
    song.voice('lute', LUTE, 92, 44)
    song.voice('harp', HARP, 74, 84)
    song.voice('bass', CELLO, 66, 64)
    song.voice('pad', STRINGS, 58, 70)
    song.voice('horn', HORN, 76, 52)
    song.voice('fiddle', FIDDLE, 58, 80)
    song.melody('horn', WALTZ_A, CHORDS_A, 62, octave=-1)
    song.back(CHORDS_A, ['lute', 'pad'])
    song.melody('lead', WALTZ_A, CHORDS_A, 78)
    song.back(CHORDS_A, ['lute', 'bass', 'softdrum'])
    song.melody('lead', WALTZ_B, CHORDS_B, 80, third='fiddle')
    song.back(CHORDS_B, ['lute', 'harp', 'bass', 'pad', 'softdrum'])
    song.melody('horn', WALTZ_A, CHORDS_A, 66, octave=-1)
    song.melody('lead', WALTZ_A, CHORDS_A, 80)
    song.back(CHORDS_A, ['lute', 'harp', 'bass', 'pad', 'softdrum'])
    return song


def map_():
    song = Song(88, 4, 62, seed=5)
    song.voice('lute', LUTE, 74, 70)
    song.voice('lead', LUTE, 104, 54)
    song.voice('flute', FLUTE, 66, 76)
    song.voice('bass', PLUCKED, 84, 60)
    song.voice('pad', STRINGS, 50, 64)
    song.melody('lead', MARCH_A, CHORDS_A, 84)
    song.back(CHORDS_A, ['lute', 'bass'])
    song.melody('flute', MARCH_B, MARCH_CHORDS_B, 70, third='lead')
    song.back(MARCH_CHORDS_B, ['lute', 'bass', 'pad', 'softdrum'])
    song.melody('lead', MARCH_A, CHORDS_A, 86)
    song.melody('flute', ['r:4', '8:2 7:1 5:1', 'r:4', '5:1 6:1 7:2', 'r:4', '8:2 10:2', '9:2 7:2', '8:4'], CHORDS_A, 58)
    song.back(CHORDS_A, ['lute', 'bass', 'softdrum'])
    return song


def village():
    song = Song(108, 4, 67, seed=7)
    song.voice('lute', LUTE, 84, 44)
    song.voice('lead', OBOE, 66, 62)
    song.voice('fiddle', FIDDLE, 58, 84)
    song.voice('dulcimer', DULCIMER, 70, 76)
    song.voice('bass', PLUCKED, 90, 60)
    song.melody('dulcimer', MARCH_A, CHORDS_A, 74)
    song.back(CHORDS_A, ['strum', 'bass', 'softdrum'])
    song.melody('lead', MARCH_A, CHORDS_A, 76, third='dulcimer')
    song.back(CHORDS_A, ['strum', 'bass', 'softdrum'])
    song.melody('fiddle', MARCH_B, MARCH_CHORDS_B, 74, octave=-1)
    song.back(MARCH_CHORDS_B, ['lute', 'bass'])
    song.melody('lead', MARCH_B, MARCH_CHORDS_B, 76, third='fiddle')
    song.back(MARCH_CHORDS_B, ['strum', 'bass', 'softdrum'])
    return song


def shop():
    song = Song(132, 3, 60, seed=11)
    song.voice('lute', LUTE, 78, 44)
    song.voice('lead', DULCIMER, 88, 70)
    song.voice('recorder', RECORDER, 66, 56)
    song.voice('bass', PLUCKED, 96, 60)
    song.melody('lead', JIG_A, CHORDS_A, 78)
    song.back(CHORDS_A, ['jigbass', 'oompah'])
    song.melody('recorder', JIG_A, CHORDS_A, 74, octave=1, third='lead')
    song.back(CHORDS_A, ['jigbass', 'oompah', 'jigdrum'])
    song.melody('lead', JIG_B, MARCH_CHORDS_B, 78)
    song.back(MARCH_CHORDS_B, ['jigbass', 'oompah', 'jigdrum'])
    song.melody('recorder', JIG_B, MARCH_CHORDS_B, 74, octave=1, third='lead')
    song.back(MARCH_CHORDS_B, ['jigbass', 'oompah', 'jigdrum'])
    return song


def rest():
    song = Song(72, 3, 65, seed=13)
    song.voice('harp', HARP, 96, 56)
    song.voice('flute', FLUTE, 62, 72)
    song.voice('pad', STRINGS, 48, 64)
    song.voice('choir', CHOIR, 40, 64)
    song.back([1, 4], ['slowharp', 'pad'])
    song.melody('flute', WALTZ_A, CHORDS_A, 66)
    song.back(CHORDS_A, ['slowharp', 'pad'])
    song.melody('harp', WALTZ_B, CHORDS_B, 78)
    song.back(CHORDS_B, ['slowharp', 'choir'])
    return song


def fight():
    song = Song(120, 4, 62, seed=17)
    song.voice('lute', LUTE, 84, 42)
    song.voice('lead', FIDDLE, 74, 72)
    song.voice('horn', HORN, 86, 54)
    song.voice('recorder', RECORDER, 62, 84)
    song.voice('bass', CELLO, 76, 62)
    song.voice('pad', STRINGS, 56, 66)
    song.back([1, 1], ['strum', 'marchdrum'])
    song.melody('lead', MARCH_A, CHORDS_A, 80)
    song.back(CHORDS_A, ['strum', 'bass', 'marchdrum'])
    song.melody('horn', MARCH_A, CHORDS_A, 78, octave=-1)
    song.melody('recorder', ['r:4', '8:.5 9:.5 10:1 8:2', 'r:4', '9:.5 8:.5 7:1 5:2', 'r:4', '10:1 8:1 6:2', '7:1 9:1 7:1 5:1', '8:4'], CHORDS_A, 62)
    song.back(CHORDS_A, ['strum', 'bass', 'pad', 'marchdrum'])
    song.melody('lead', MARCH_B, MARCH_CHORDS_B, 82, third='horn')
    song.back(MARCH_CHORDS_B, ['strum', 'bass', 'pad', 'marchdrum'])
    return song


def boss():
    song = Song(132, 4, 62, 'minor', seed=19)
    song.voice('horn', HORN, 100, 50)
    song.voice('lead', FIDDLE, 82, 76)
    song.voice('pulse', CELLO, 88, 60)
    song.voice('pad', STRINGS, 74, 66)
    song.voice('timpani', TIMPANI, 88, 64)
    song.voice('trumpet', TRUMPET, 58, 80)
    song.voice('choir', CHOIR, 52, 64)
    song.voice('lute', LUTE, 80, 40)
    dark = [1, 1, 6, 5, 1, 4, 5, 1]
    dark_b = [6, 3, 4, 5, 6, 1, 5, 1]
    song.back([1, 1], ['pulse', 'timpani', 'marchdrum'])
    song.melody('horn', MARCH_A, dark, 84, octave=-1)
    song.back(dark, ['pulse', 'marchdrum', 'timpani'])
    song.melody('lead', MARCH_B, dark_b, 84)
    song.back(dark_b, ['pulse', 'pad', 'strum', 'marchdrum'])
    song.tonic += 2                 # one step higher, with everybody playing
    song.melody('horn', MARCH_A, dark, 88, octave=-1)
    song.melody('lead', MARCH_A, dark, 80, octave=0)
    song.back(dark, ['pulse', 'pad', 'choir', 'marchdrum', 'timpani'])
    song.mode, song.tonic = 'major', 65   # a few bars of hope before it starts over
    song.melody('trumpet', MARCH_A[:3], [1, 1, 4], 72, third='horn')
    song.back([1, 1, 4], ['strum', 'pad', 'marchdrum', 'timpani'])
    song.mode, song.tonic = 'minor', 62
    song.back([5], ['pulse', 'pad', 'marchdrum', 'timpani'])
    return song


SONGS = {'title': title, 'map': map_, 'village': village, 'shop': shop, 'rest': rest, 'fight': fight, 'boss': boss}


def close_loop(path, seconds, fade=.08):
    """Cut out one round that ends exactly where it starts, with PAD on both sides.

    The second round already holds the echo of the first. Its last moment fades
    into the moment before its start, so the join has no click.
    """
    with wavefile.open(str(path)) as file:
        kind, rate = file.getparams(), file.getframerate()
        sound = array.array('h', file.readframes(file.getnframes()))
    size, pad, blend = (round(part * rate) * kind.nchannels for part in (seconds, PAD, fade))
    loop = sound[size:2 * size]
    before = sound[size - blend:size]
    for index in range(blend):
        share = index / blend
        loop[size - blend + index] = round(loop[size - blend + index] * (1 - share) + before[index] * share)
    with wavefile.open(str(path), 'wb') as file:
        file.setparams(kind)
        file.writeframes((loop[-pad:] + loop + loop[:pad]).tobytes())


def render(name, folder):
    song = SONGS[name]()
    midi, wave, sound = (folder / (name + end) for end in ('.mid', '.wav', '.mp3'))
    midi.write_bytes(song.midi())
    seconds = song.length * 60 / song.tempo
    subprocess.run(['fluidsynth', '-ni', '-q', '-r', '44100', '-g', '.7', '-R', '1', '-C', '0', '-o', 'synth.reverb.room-size=.72', '-o', 'synth.reverb.level=.55',
                    '-o', 'synth.reverb.damp=.3', '-F', wave, FONT, midi], check=True, capture_output=True)
    close_loop(wave, seconds)
    report = subprocess.run(['ffmpeg', '-hide_banner', '-i', wave, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    loudness = float(report.rsplit('I:', 1)[1].split('LUFS')[0])
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wave, '-af', f'volume={-18 - loudness:.2f}dB,alimiter=limit=.89:level=false', '-ar', '44100', '-b:a', '96k', sound], check=True)
    out = ROOT / 'music' / (name + '.js')
    out.parent.mkdir(exist_ok=True)
    out.write_text(f"'use strict';\n// Made by tools/music.py.\nMUSIC.{name}={{loop:{seconds:.6f},pad:{PAD},sound:'{base64.b64encode(sound.read_bytes()).decode()}'}};\n")
    return f'{name}: {seconds:.1f} s, {loudness:.1f} LUFS before leveling, {out.stat().st_size // 1024} KB'


if __name__ == '__main__':
    keep = Path(sys.argv.pop(1).split('=')[1]) if len(sys.argv) > 1 and sys.argv[1].startswith('--keep=') else None
    with tempfile.TemporaryDirectory() as scratch:
        folder = keep or Path(scratch)
        folder.mkdir(exist_ok=True)
        for name in sys.argv[1:] or SONGS:
            print(render(name, folder))
