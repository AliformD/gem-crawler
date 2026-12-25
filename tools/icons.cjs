'use strict';

// Collect the drawings that src/art.js names into src/icons.js.
// First: npm pack @iconify-json/game-icons, unpack it, then
//   node tools/icons.cjs path/to/package/icons.json
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../src/art.js'), 'utf8');
const names = [...new Set(Object.values(vm.runInNewContext(source + ';ART')))].sort();
const {icons} = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const shapes = names.map(name => {
  const paths = [...(icons[name]?.body ?? '').matchAll(/ d="([^"]+)"/g)];
  if (paths.length !== 1) throw Error('No single drawing called ' + name);
  return `  '${name}':'${paths[0][1]}'`;
});
fs.writeFileSync(path.join(__dirname, '../src/icons.js'),
  `'use strict';\n// Made by tools/icons.cjs. Drawings from game-icons.net, CC BY 3.0. See docs/CREDITS.md.\nconst ICON_SHAPES={\n${shapes.join(',\n')}\n};\n`);
console.log(shapes.length, 'drawings');
