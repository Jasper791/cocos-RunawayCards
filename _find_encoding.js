// Search Cocos Creator engine for componentId generation
const fs = require('fs');
const path = require('path');

// Try to find the getId/parseId function that generates componentId
const editorPath = 'C:\\ProgramData\\cocos\\editors\\Creator\\2.4.14';

const searchTerms = ['componentId', '_componentId', 'getId', 'parseId', 'uuidToId', 'idForUuid'];

function walk(dir, depth = 0) {
  if (depth > 5) return [];
  const results = [];
  try {
    if (!fs.existsSync(dir)) return results;
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      try {
        const stat = fs.statSync(p);
        if (stat.isDirectory()) {
          results.push(...walk(p, depth + 1));
        } else if (/\.(js|ts)$/.test(f)) {
          try {
            const c = fs.readFileSync(p, 'utf8');
            for (const t of searchTerms) {
              if (c.includes(t)) {
                // Find relevant lines
                const lines = c.split('\n');
                for (let i = 0; i < lines.length; i++) {
                  if (lines[i].includes(t)) {
                    results.push({ file: p, line: i + 1, content: lines[i].trim().substring(0, 200) });
                  }
                }
                break;
              }
            }
          } catch(e) {}
        }
      } catch(e) {}
    }
  } catch(e) {}
  return results;
}

// Let's search in the Cocos Creator resources/builder directory
const searchDirs = [
  path.join(editorPath, 'resources', 'builder'),
  path.join(editorPath, 'resources'),
  path.join(editorPath, 'bin'),
];

console.log('Searching Cocos Creator for componentId generation...');
for (const d of searchDirs) {
  if (fs.existsSync(d)) {
    console.log(`\nSearching: ${d}`);
    const results = walk(d);
    if (results.length > 0) {
      for (const r of results.slice(0, 30)) {
        console.log(`  ${r.file}:${r.line} -> ${r.content.substring(0, 150)}`);
      }
    }
  }
}

// Alternative: just try brute force reverse engineering
// uuid: 585a1ef7-c51e-43b6-b9b4-daa47e475c1c
// compId: 585a173xR5Dtrm02qR+R1wc
// Both start with 585a1

// Let's see if compId is the first 22 chars of some encoding
// Actually wait - let me check the __qc_bundle__.js for the actual uuid->id mapping
console.log('\n=== Check __qc_bundle__.js ===');
const bundlePath = 'temp/quick-scripts/dst/__qc_bundle__.js';
if (fs.existsSync(bundlePath)) {
  const content = fs.readFileSync(bundlePath, 'utf8');
  // Search for uuid pattern
  const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  const uuids = content.match(uuidPattern) || [];
  console.log(`Found ${uuids.length} UUIDs in bundle`);
  if (uuids.length > 0) {
    console.log(`Sample: ${uuids[0]}`);
  }
  // Also look for cc._RF
  const rfLines = content.match(/cc\._RF\.push[^)]+\)/g) || [];
  console.log(`cc._RF.push calls: ${rfLines.length}`);
  // Show a few
  for (const line of rfLines.slice(0, 3)) {
    console.log(`  ${line}`);
  }
} else {
  console.log('__qc_bundle__.js not found');
}
