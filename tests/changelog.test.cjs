'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = fs.readFileSync(path.resolve(__dirname, '../CHANGELOG.md'), 'utf8').split('\n');

// Launchers read this file, so its shape must not drift. The rules are in AGENTS.md.
test('the patch notes keep the shape launchers can read', () => {
  const kinds = ['Added', 'Changed', 'Removed', 'Fixed'];
  const days = [];
  let kind = -1;
  assert.equal(lines[0], '# Changelog');
  for (const line of lines.slice(lines.findIndex(line => line.startsWith('## ')))) {
    if (line.startsWith('## ')) {
      const [, version, date] = line.match(/^## \[(\d{4}\.\d{1,2}\.\d{1,2})\] - (\d{4}-\d\d-\d\d)$/) || assert.fail(line);
      assert.equal(version, date.split('-').map(Number).join('.'), line);
      days.push(date);
      kind = -1;
    } else if (line.startsWith('#')) {
      const next = kinds.indexOf(line.replace('### ', ''));
      assert.ok(next > kind, line);
      kind = next;
    } else if (line) {
      assert.ok(kind >= 0 && line.startsWith('- ') && line.length < 122, line);
    }
  }
  assert.ok(days.length);
  assert.deepEqual(days, [...new Set(days)].sort().reverse(), 'newest day first, each day once');
});
