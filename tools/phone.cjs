'use strict';

// Build the copy that runs as a private claude.ai page, so the game can be played
// on a phone. It is a folder of a few large files, because that page takes
// neither hundreds of files nor one file of 45 MB.
const fs = require('node:fs');
const path = require('node:path');
const {root, localFile, styleText} = require('./pack.cjs');
const PART_SIZE = 8e6;   // small enough that the loading bar keeps moving

const read = (directory, name) => fs.readFileSync(path.join(directory, name), 'utf8');

function build(output) {
  if (process.argv.length !== 3) throw Error('Usage: node tools/phone.cjs <new-folder>');
  fs.mkdirSync(output);   // fails on a folder that exists, so nothing is overwritten
  const page = read(root, 'index.html');
  const names = pattern => [...page.matchAll(pattern)].map(match => match[1]);
  const parts = [];
  const write = (name, text) => {
    fs.writeFileSync(path.join(output, name), text);
    parts.push({name, size: Buffer.byteLength(text)});
  };

  // Styles keep their order. Each part ends between two stylesheets.
  let styles = '';
  const flush = () => {
    if (styles) write(`styles-${parts.length + 1}.css`, styles);
    styles = '';
  };
  const fonts = new Set();
  for (const href of names(/<link rel="stylesheet" href="([^"]+)">/g)) {
    for (const [, url] of read(root, href).matchAll(/^@import url\(['"](https:\/\/fonts\.googleapis\.com\/[^'"]+)['"]\);/gm)) fonts.add(url);
    const text = styleText(href);
    if (styles.length + text.length > PART_SIZE) flush();
    styles += text + '\n';
  }
  flush();

  // Every script stays a script of its own, so they run just as they do on a server.
  const scripts = names(/<script src="([^"]+)"><\/script>/g);
  const music = scripts.filter(name => name.startsWith('music/'));
  write('scripts.json', JSON.stringify(scripts.filter(name => !music.includes(name))
    .map(name => fs.readFileSync(localFile(root, name), 'utf8'))));
  const songs = music.map(name => {
    const copy = name.replace('/', '-');
    fs.copyFileSync(localFile(root, name), path.join(output, copy));
    return copy;
  });

  const inline = text => {
    if (/<\/(script|style)/i.test(text)) throw Error('Unsafe inline text');
    return text;
  };
  const html = page
    .replace(/<link rel="(?:stylesheet|manifest|icon|apple-touch-icon)"[^>]*>\n/g, '')
    .replace(/<script src="[^"]+"><\/script>\n/g, '')
    .replace('</title>', () => `</title>
<meta name="claude:search" content="Gem Crawler, a gem matching dungeon game in the style of Puzzle Quest. Pick a hero, match gems to fight, play cards, choose a path on the map and build a village. Works on a phone and a computer with the same saves.">
${[...fonts].map(url => `<link rel="stylesheet" href="${url}">`).join('\n')}
<style>\n${inline(read(__dirname, 'phone/cover.css'))}</style>`)
    .replace('<body>', () => `<body class="loading">\n${read(__dirname, 'phone/cover.html')}`)
    .replace('</body>', () => `<script>
const PHONE_FILES=${JSON.stringify({parts, songs})};
${inline(read(__dirname, 'phone/cloud.js'))}</script>
<script>\n${inline(read(__dirname, 'phone/start.js'))}</script>
</body>`);
  if (/<script\b[^>]*\bsrc\s*=/i.test(html)) throw Error('A script was left out of the parts');
  fs.writeFileSync(path.join(output, 'index.html'), html);
  for (const name of fs.readdirSync(output)) console.log(path.resolve(output, name));
}

try {
  build(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
