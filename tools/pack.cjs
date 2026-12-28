'use strict';

// Build a standalone copy from the same entry point as the development server.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const formats = new Map([
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
]);

function localFile(directory, name) {
  const file = fs.realpathSync(path.resolve(directory, name));
  if (!file.startsWith(root + path.sep)) throw Error('Outside project: ' + name);
  return file;
}

function styleText(href) {
  const file = localFile(root, href);
  const css = fs.readFileSync(file, 'utf8')
    .replace(/^@import url\(['"]https:\/\/fonts\.googleapis\.com\/[^'"]+['"]\);/gm, '')
    .replace(/url\(\s*(['"]?)([^'")]+?)\1\s*\)/gi, (url, quote, name) => {
      if (name.startsWith('#') || name.startsWith('data:')) return url;
      const type = formats.get(path.extname(name).toLowerCase());
      if (!type) throw Error('Unsupported CSS asset: ' + name);
      const bytes = fs.readFileSync(localFile(path.dirname(file), name));
      return 'url("data:' + type + ';base64,' + bytes.toString('base64') + '")';
    });
  if (/@import|<\/style/i.test(css)) throw Error('Unsupported stylesheet: ' + href);
  return css;
}

const styleTag = (tag, href) => '<style>\n' + styleText(href) + '\n</style>';

function scriptTag(tag, src) {
  // Preserve classic script order, strict-mode boundaries and shared globals.
  const js = fs.readFileSync(localFile(root, src), 'utf8');
  if (/<\/script/i.test(js)) throw Error('Unsafe inline script: ' + src);
  return '<script>\n' + js + '\n</script>';
}

// One file keeps its own icons. The app manifest and the .ico only work next to a server.
function iconTag(tag, before, href) {
  const bytes = fs.readFileSync(localFile(root, href));
  return before + 'data:image/png;base64,' + bytes.toString('base64') + '">';
}

// The game loads these by itself when it needs them, so index.html does not name them.
const songFiles = () => fs.readdirSync(path.join(root, 'music')).filter(name => name.endsWith('.js'));

function build(output) {
  if (process.argv.length !== 3 || !/\.html$/i.test(output)) {
    throw Error('Usage: node tools/pack.cjs <new-output.html>');
  }
  if (/^(index|gem-crawler-v16)\.html$/i.test(path.basename(output))) {
    throw Error('Choose a name distinct from the source and archive.');
  }
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, styleTag)
    .replace(/<link rel="(?:manifest|icon)" href="[^"]+"[^>]*>\n/g, '')
    .replace(/(<link rel="(?:icon|apple-touch-icon)"[^>]* href=")([^"]+\.png)">/g, iconTag)
    .replace(/<script src="([^"]+)"><\/script>/g, scriptTag)
    .replace('</body>', () => songFiles().map(name => scriptTag('', 'music/' + name)).join('\n') + '\n</body>');
  if (/<link\b(?![^>]* href="data:)|<script\b[^>]*\bsrc\s*=/i.test(html)) {
    throw Error('External resources still referenced in index.html');
  }
  // Exclusive creation also rejects symlinks and protects unrelated files.
  fs.writeFileSync(output, html, {flag: 'wx'});
  console.log('Created', output, '(' + Buffer.byteLength(html) + ' bytes)');
}

if (require.main === module) {
  try {
    build(process.argv[2]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {root, localFile, styleText, songFiles};
