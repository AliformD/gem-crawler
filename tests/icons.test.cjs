'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name));

test('every app icon exists in the size the manifest promises', () => {
  const {icons, start_url} = JSON.parse(read('manifest.json'));
  assert.ok(fs.existsSync(path.join(root, start_url)));
  for (const {src, sizes} of icons) {
    const png = read(src);
    assert.equal(png.toString('latin1', 1, 4), 'PNG', src);
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), sizes, src);
  }
});

test('the page points to icons that exist', () => {
  const links = [...read('index.html').toString().matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*? href="([^"]+)"/g)];
  assert.equal(links.length, 4);
  for (const [, href] of links) assert.ok(fs.existsSync(path.join(root, href)), href);
});
