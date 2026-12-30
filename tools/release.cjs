'use strict';

// Makes a GitHub release: next version number, notes from the merged pull requests, zip of the game.
// Run by .github/workflows/release.yml. By hand it only practices: node tools/release.cjs
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const VERSION = /^v(\d+)\.(\d+)\.(\d+)(-beta)?$/;

const numbers = tag => tag.match(VERSION).slice(1, 4).map(Number);

// The highest version so far. A full version counts as newer than its own beta.
function newestTag(tags) {
  return tags.filter(tag => VERSION.test(tag)).sort((a, b) => {
    const x = numbers(a), y = numbers(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || b.endsWith('-beta') - a.endsWith('-beta');
  }).pop();
}

function nextTag(tag, size, beta) {
  let [big, medium, small] = numbers(tag);
  if (/^big/i.test(size)) [big, medium, small] = [big + 1, 0, 0];
  else if (/^medium/i.test(size)) [medium, small] = [medium + 1, 0];
  else small++;
  return `v${big}.${medium}.${small}${beta ? '-beta' : ''}`;
}

// One line per pull request, in the style of the releases Angel wrote by hand.
function writeNotes(titles, message, link) {
  const list = titles.length ? titles.map(title => `* ${title}`).join('\n') : '* Small fixes and improvements';
  return [message.trim(), `## What's Changed\n${list}`, `[Every change in detail](${link})`].filter(Boolean).join('\n\n') + '\n';
}

// "Merge pull request #63 from ..." or, for a squashed one, "Title (#63)".
function pullNumber(subject) {
  return (subject.match(/^Merge pull request #(\d+) /) || subject.match(/\(#(\d+)\)$/) || [])[1];
}

function main() {
  const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  const { SIZE = '', MESSAGE = '', BETA, DRAFT, PRACTICE } = process.env;
  const practice = PRACTICE !== 'false', beta = BETA !== 'false', draft = DRAFT === 'true';

  const last = newestTag(run('git', 'tag').split('\n'));
  if (!last) throw new Error('No earlier version found, such as v1.0.0-beta.');
  const tag = nextTag(last, SIZE, beta);
  const commit = run('git', 'rev-parse', 'HEAD');
  if (!practice) {
    if (run('git', 'rev-parse', `${last}^{commit}`) === commit) throw new Error(`Nothing has changed since ${last}, so there is nothing to release.`);
    // Drafts have no tag yet, so look for one that already uses this number.
    const used = run('gh', 'api', '--paginate', 'repos/{owner}/{repo}/releases', '--jq', '.[].tag_name').split('\n');
    if (used.includes(tag)) throw new Error(`There is already a draft for ${tag}. Publish or delete it on the Releases page, then press the button again.`);
  }

  // Only pull requests that added patch notes: the others changed nothing a player can see.
  const titles = [];
  for (const line of run('git', 'log', '--first-parent', '--reverse', '--format=%H %s', `${last}..HEAD`).split('\n').filter(Boolean)) {
    const [, hash, subject] = line.match(/^(\S+) (.*)$/);
    const number = pullNumber(subject);
    if (!number || !run('git', 'diff', '--name-only', `${hash}^1`, hash, '--', 'CHANGELOG.md')) continue;
    titles.push(run('gh', 'api', `repos/{owner}/{repo}/pulls/${number}`, '--jq', '.title'));
  }
  const body = writeNotes(titles, MESSAGE, `https://github.com/${process.env.GITHUB_REPOSITORY || 'AliformD/gem-crawler'}/blob/${tag}/CHANGELOG.md`);
  const title = `${beta ? 'Pre Release Beta Version' : 'Version'} ${numbers(tag).join('.')}`;

  // Same name and same folder inside as GitHub's own "Download ZIP".
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
  const zip = path.join(folder, 'gem-crawler-main.zip'), notesFile = path.join(folder, 'notes.md');
  run('git', 'archive', '--format=zip', '--prefix=gem-crawler-main/', '-o', zip, 'HEAD');
  fs.writeFileSync(notesFile, body);
  console.log(`${title} (${tag}), after ${last}\n${zip}: ${(fs.statSync(zip).size / 1e6).toFixed(1)} MB\n\n${body}`);

  if (practice) return console.log('Practice run: nothing was published.');
  const flags = [beta && '--prerelease', draft && '--draft'].filter(Boolean);
  const link = run('gh', 'release', 'create', tag, zip, '--target', commit, '--title', title, '--notes-file', notesFile, ...flags);
  console.log(link);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## ${title} is ${draft ? 'saved as a draft' : 'out'}\n\n${link}\n`);
}

module.exports = { newestTag, nextTag, writeNotes, pullNumber };
if (require.main === module) {
  try { main(); } catch (error) {
    console.log(`::error::${error.message.split('\n')[0]}`);
    console.error(error.stderr || '');
    process.exitCode = 1;
  }
}
