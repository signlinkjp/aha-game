// Local workspace helper (not used by CI): copies the web app from ../aha-mvp
// into www/ and rewrites tests/www-manifest.json so `npm test` can prove every
// shipped file is byte-identical to the latest aha-mvp sources.
//
//   npm run www:sync
//
// The aha-mvp folder itself is never modified.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(root, '../aha-mvp');
const dest = path.join(root, 'www');

// Web-root entries of aha-mvp. test/, *.md and dev tooling never ship in the app.
const ENTRIES = ['index.html', 'favicon.ico', 'css', 'js', 'vendor', 'assets'];

if (!fs.existsSync(path.join(src, 'index.html'))) {
  console.error(`aha-mvp not found at ${src}`);
  process.exit(1);
}

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

for (const entry of ENTRIES) {
  const from = path.join(src, entry);
  if (!fs.existsSync(from)) throw new Error(`missing aha-mvp entry: ${entry}`);
  fs.cpSync(from, path.join(dest, entry), { recursive: true });
}

const files = walk(dest)
  .map((p) => path.relative(dest, p).split(path.sep).join('/'))
  .sort();
const manifest = {
  source: 'work/aha-mvp',
  entries: ENTRIES,
  files: files.map((rel) => {
    const p = path.join(dest, rel);
    const data = fs.readFileSync(p);
    return { path: rel, bytes: data.length, sha256: sha256(p) };
  }),
};
fs.writeFileSync(path.join(root, 'tests/www-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`www synced from aha-mvp: ${files.length} files`);
