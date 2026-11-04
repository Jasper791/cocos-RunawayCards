// Try to figure out Cocos Creator componentId encoding
const targets = [
  { uuid: '585a1ef7-c51e-43b6-b9b4-daa47e475c1c', expected: '585a173xR5Dtrm02qR+R1wc', name: 'TipDialog' },
  { uuid: 'f293dd99-c8ef-4c9e-8b5d-0d9401158321', expected: 'f293d2ZyO9MnotdDZQBFYMh', name: 'LoadingCircleDialog' },
  { uuid: '8e46cd23-a895-41ac-9ec9-8372e4cf1cf1', expected: '8e46c0jqJVBrJ7Jg3Lkzxzx', name: 'DialogActionWidgetCtrl' },
  { uuid: '529c6798-7fdd-464e-b980-9d8e7ddeea9a', expected: '529c6eYf91GTrmAnY593uqa', name: 'MainScene' },
  { uuid: 'fd9ce8bb-45b2-4094-88b4-9d482779ac61', expected: 'fd9cei7RbJAlIi0nUgneaxh', name: 'PopDialog' },
];

for (const t of targets) {
  const hex = t.uuid.replace(/-/g, '');
  const buf = Buffer.from(hex, 'hex');
  const b64 = buf.toString('base64');
  const b64url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  
  // Also try substring variations
  const hex22 = hex.substring(0, 22);
  const b64_no_pad = b64.replace(/=+$/, '');
  
  console.log(`\n${t.name}:`);
  console.log(`  uuid hex:  ${hex}`);
  console.log(`  expected:  ${t.expected}  (len=${t.expected.length})`);
  console.log(`  b64 (std): ${b64}`);
  console.log(`  b64 nopad: ${b64_no_pad}  (len=${b64_no_pad.length})`);
  console.log(`  b64url:    ${b64url}  (len=${b64url.length})`);
  console.log(`  hex[0:22]: ${hex22}`);
  console.log(`  match b64? ${b64_no_pad === t.expected}`);
  console.log(`  match url? ${b64url === t.expected}`);
}

// Also: Maybe componentId uses cc.js._idToUuid style
// Let's try uuid.replace(/-/g,'').substring(0, 22)
console.log('\n=== Try hex substring ===');
for (const t of targets) {
  const hex = t.uuid.replace(/-/g, '');
  const substr = hex.substring(0, t.expected.length);
  console.log(`${t.name}: ${substr} vs expected ${t.expected} - match? ${substr === t.expected}`);
}

// Maybe it's a different algorithm - let's check Cocos Creator's actual getId function
// In Cocos Creator 2.x, getId() does: 
//   return uuid.replace(/-/g,'').substring(0, 22)
console.log('\n=== Cocos getId() (hex remove dash, first 22) ===');
for (const t of targets) {
  const id = t.uuid.replace(/-/g, '').substring(0, 22);
  console.log(`${t.name}: calc=${id} expected=${t.expected} match=${id === t.expected}`);
}

// Wait maybe it's cc.Editor.serialize.getId - let me look at different approach
// The __type__ in .fire files uses componentId, which is generated from uuid
// Let me check if maybe there are TWO different encoding formats - one for __type__ 
// and one for _componentId (in ClickEvent etc.)
console.log('\n=== _componentId vs __type__ ===');
console.log('In MainScene.fire:');
console.log('  __type__: "585a173xR5Dtrm02qR+R1wc" (24 chars)');
console.log('  _componentId: "fd9cei7RbJAlIi0nUgneaxh" (24 chars)');
console.log('Both have special chars like + which is base64');
