const fs = require('fs');

// Current uuids from .meta files
const currentUuids = {
  TipDialog: '585a1ef7c51e43b6b9b4daa47e475c1c',
  LoadingCircleDialog: 'f293dd99c8ef4c9e8b5d0d9401158321',
  DialogActionWidgetCtrl: '8e46cd23a89541ac9ec98372e4cf1cf1',
  MainScene: '529c67987fdd464eb9809d8e7ddeea9a',
  PopDialog: 'fd9ce8bb45b2409488b49d482779ac61',
};

// MainScene.fire content
const fire = fs.readFileSync('assets/MainScene.fire', 'utf8');

console.log('=== Searching current uuids in MainScene.fire ===');
for (const [name, hex] of Object.entries(currentUuids)) {
  // Search for partial matches - first 8 chars should always match in uuid evolution?
  const first8 = hex.substring(0, 8);
  const found = fire.includes(first8);
  console.log(`${name}: uuid[0:8]=${first8} found=${found}`);
  // Also search full uuid segments
  const segments = hex.match(/.{1,8}/g); // split into chunks
  for (const seg of segments) {
    if (fire.includes(seg)) {
      // don't log too many
    }
  }
}

// Now let's search MainScene.fire for old uuid patterns matching the componentId prefix
// The componentIds all start with the first few chars of their uuid hex
console.log('\n=== componentId prefix matches uuid hex prefix ===');
const pairs = [
  { name: 'TipDialog', compId: '585a173xR5Dtrm02qR+R1wc', uuidHex: '585a1ef7c51e43b6b9b4daa47e475c1c' },
  { name: 'LoadingCircleDialog', compId: 'f293d2ZyO9MnotdDZQBFYMh', uuidHex: 'f293dd99c8ef4c9e8b5d0d9401158321' },
  { name: 'DialogActionWidgetCtrl', compId: '8e46c0jqJVBrJ7Jg3Lkzxzx', uuidHex: '8e46cd23a89541ac9ec98372e4cf1cf1' },
  { name: 'MainScene', compId: '529c6eYf91GTrmAnY593uqa', uuidHex: '529c67987fdd464eb9809d8e7ddeea9a' },
  { name: 'PopDialog', compId: 'fd9cei7RbJAlIi0nUgneaxh', uuidHex: 'fd9ce8bb45b2409488b49d482779ac61' },
];

for (const p of pairs) {
  // Take first 5 chars of both - they should match if componentId is uuid-derived
  const compPrefix = p.compId.substring(0, 5);
  const uuidPrefix = p.uuidHex.substring(0, 5);
  const match = compPrefix === uuidPrefix;
  console.log(`${p.name}: compPrefix=${compPrefix} uuidPrefix=${uuidPrefix} MATCH=${match}`);
}

// So componentId starts with uuid hex chars... 
// Let's search the OLD uuid by looking at what MainScene.fire references
// Maybe we can find it in the library or temp directories
console.log('\n=== Searching for componentId in temp/library ===');
try {
  const files = [];
  function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const f of fs.readdirSync(d)) {
      const p = d + '/' + f;
      try {
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (f.endsWith('.json') || f.endsWith('.js')) files.push(p);
      } catch(e) {}
    }
  }
  walk('temp');
  let found = 0;
  for (const fp of files) {
    try {
      const c = fs.readFileSync(fp, 'utf8');
      for (const p of pairs) {
        if (c.includes(p.compId)) {
          console.log(`  Found '${p.compId}' in ${fp}`);
          found++;
        }
      }
    } catch(e) {}
  }
  if (found === 0) console.log('  Not found in temp/');
} catch(e) { console.log('  No temp dir'); }

// Let's also try to figure out: is there a library/imports directory?
console.log('\n=== Check library directory ===');
if (fs.existsSync('library')) {
  console.log('library exists');
} else {
  console.log('library NOT found');
}
