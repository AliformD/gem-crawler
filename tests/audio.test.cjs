const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/audio.js'), 'utf8');

function synth() {
  const voices = [];
  const gains = [];
  const param = () => ({
    events: [],
    setValueAtTime(...args) { this.events.push(args); },
    linearRampToValueAtTime(...args) { this.events.push(args); },
    exponentialRampToValueAtTime(...args) { this.events.push(args); },
    setTargetAtTime(...args) { this.events.push(args); }
  });
  class AudioContext {
    currentTime = 1;
    createGain() {
      const node = {gain: param(), connect(output) { this.output = output; }};
      gains.push(node);
      return node;
    }
    createOscillator() {
      const node = {
        frequency: param(),
        connect(output) { this.output = output; },
        start(time) { this.startTime = time; },
        stop(time) { this.stopTime = time; }
      };
      voices.push(node);
      return node;
    }
  }
  const game = vm.createContext({...require('./no-homes.cjs'),window: {AudioContext}});
  vm.runInContext(source, game);
  return {game, voices, gains};
}

function chime(color, name, depth=0) {
  const {game, voices} = synth();
  game.playSound('match', depth, [{color, shape: name ? {name} : null}]);
  return voices.map(v => [v.frequency.events[0][0], v.startTime]);
}

test('Gem colors and named shapes have distinct pitch or timing patterns', () => {
  const colors = [...'RBGYPWN'].map(color => chime(color)[0][0]);
  assert.equal(new Set(colors).size, colors.length);
  const shapes = [null, '4-MATCH', 'T-SHAPE', 'PLUS SHAPE', 'L-SHAPE', 'LONG CHAIN'];
  const signatures = shapes.map(shape => JSON.stringify(chime('G', shape)));
  assert.equal(new Set(signatures).size, shapes.length);
});

test('Cascades rise without runaway pitch or unlimited simultaneous voices', () => {
  assert.ok(chime('R', null, 1)[0][0] > chime('R')[0][0]);
  const {game, voices} = synth();
  const groups = Array.from({length: 50}, () => ({color:'N', shape:{name:'PLUS SHAPE'}}));
  game.playSound('match', 99, groups);
  assert.ok(voices.length > 0 && voices.length <= 24);
  for (const voice of voices) {
    assert.ok(voice.frequency.events.every(([hz]) => hz > 0 && hz <= 5000));
    assert.ok(voice.stopTime > voice.startTime && voice.stopTime < 2);
  }
});

test('Mute suppresses new sounds and the slider controls ringing voices too', () => {
  const {game, voices, gains} = synth();
  game.setMasterVolume(0);
  game.playSound('match', 6);
  assert.equal(voices.length, 0);
  game.setMasterVolume(0.25);
  for (const sound of ['match', 'egg', 'gold', 'bomb', 'hit', 'defeat', 'spell']) {
    const before = voices.length;
    game.playSound(sound);
    assert.ok(voices.length > before, sound);
  }
  const master = gains[0];
  assert.equal(master.gain.events[0][0], 0.25);
  assert.ok(voices.every(v => v.output.output.output === master && v.stopTime > v.startTime));
  game.setMasterVolume(0);
  assert.equal(master.gain.events.at(-1)[0], 0);
  const count = voices.length;
  game.playSound('bomb');
  assert.equal(voices.length, count);
});

test('Missing Web Audio support leaves gameplay available', () => {
  const game = vm.createContext({...require('./no-homes.cjs'),window:{}});
  vm.runInContext(source, game);
  assert.doesNotThrow(() => game.playSound('match', 1, [{color:'B'}]));
});
