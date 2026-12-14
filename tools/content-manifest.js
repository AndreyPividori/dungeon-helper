'use strict';
/* Refresh src/data/builtin.json "files" (sha256 of every GIF the content uses).
   Run after changing content or GIFs: npm run content -- [--bump]
   --bump also raises "version", so every installed app downloads the new content. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const file = path.join(root, 'src', 'data', 'builtin.json');
const mediaDir = path.join(root, 'src', 'media');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

const used = new Set();
for (const d of data.dungeons) for (const b of d.bosses || []) for (const m of b.mechanics || []) if (m.media) used.add(m.media);
const files = {};
for (const name of [...used].sort()) {
  const p = path.join(mediaDir, name);
  if (!fs.existsSync(p)) { console.error(`Missing GIF: src/media/${name}`); process.exit(1); }
  files[name] = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}
for (const f of fs.readdirSync(mediaDir)) if (!used.has(f)) console.warn(`Not used by any mechanic: src/media/${f}`);
if (process.argv.includes('--check')) {
  const same = JSON.stringify(data.files || {}) === JSON.stringify(files);
  if (!same) { console.error('src/data/builtin.json "files" is out of date: run npm run content'); process.exit(1); }
  console.log(`Content manifest OK (version ${data.version}, ${Object.keys(files).length} GIF)`);
  process.exit(0);
}
if (process.argv.includes('--bump')) data.version += 1;
data.files = files;
fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(`builtin.json: content version ${data.version}, ${Object.keys(files).length} GIF`);
