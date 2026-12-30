'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { newestTag, nextTag, writeNotes, pullNumber } = require('../tools/release.cjs');

test('the next version follows the newest one', () => {
  assert.equal(newestTag(['v1.0.9-beta', 'v1.0.10-beta', 'v1.0.2', 'other']), 'v1.0.10-beta');
  assert.equal(newestTag(['v1.1.0', 'v1.1.0-beta']), 'v1.1.0');
  assert.equal(nextTag('v1.0.1-beta', '', true), 'v1.0.2-beta');
  assert.equal(nextTag('v1.0.1-beta', 'Medium (1.0.1 to 1.1.0)', true), 'v1.1.0-beta');
  assert.equal(nextTag('v1.4.1-beta', 'Big (1.0.1 to 2.0.0)', false), 'v2.0.0');
});

test('the notes list the merged pull requests, with your own words on top', () => {
  assert.equal(pullNumber('Merge pull request #63 from AliformD/branch'), '63');
  assert.equal(pullNumber('Paint the coins (#61)'), '61');
  assert.equal(pullNumber("Merge branch 'main' into other"), undefined);
  assert.equal(writeNotes(['New coins', 'New cards'], ' Hello ', 'LINK'), "Hello\n\n## What's Changed\n* New coins\n* New cards\n\n[Every change in detail](LINK)\n");
  assert.match(writeNotes([], '', 'LINK'), /^## What's Changed\n\* Small fixes/);
});
