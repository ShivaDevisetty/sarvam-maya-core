const fs = require('fs');
const path = require('path');

const srcApp = path.resolve(__dirname, '../src/app');
const nextServerApp = path.resolve(__dirname, '../.next/server/app');
const nextTypesApp = path.resolve(__dirname, '../.next/types/app');
const nextStaticChunksApp = path.resolve(__dirname, '../.next/static/chunks/app');

function walk(dir, rel = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const subRel = path.join(rel, entry.name);
      const target1 = path.join(nextServerApp, subRel);
      const target2 = path.join(nextTypesApp, subRel);
      const target3 = path.join(nextStaticChunksApp, subRel);
      fs.mkdirSync(target1, { recursive: true });
      fs.mkdirSync(target2, { recursive: true });
      fs.mkdirSync(target3, { recursive: true });
      walk(path.join(dir, entry.name), subRel);
    }
  }
}

fs.mkdirSync(nextServerApp, { recursive: true });
fs.mkdirSync(nextTypesApp, { recursive: true });
fs.mkdirSync(nextStaticChunksApp, { recursive: true });
walk(srcApp);
console.log('prep-build: created all mirrored .next app directories.');
