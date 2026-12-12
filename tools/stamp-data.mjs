#!/usr/bin/env node
/**
 * Stamps the data files with a content hash, so a corrected dataset always
 * reaches devices that already cached the old one.
 *
 * What it does:
 *   1. Reads data/quran.json and data/tafsir.json (the unversioned sources).
 *   2. Computes one hash over both files.
 *   3. Writes data/quran.<hash>.json and data/tafsir.<hash>.json, and removes
 *      any other data/quran.*.json or data/tafsir.*.json.
 *   4. Rewrites DVER in index.html and the data cache name in sw.js.
 *
 * Run after any change to the Quran text or the tafsir, then commit the result:
 *   node tools/stamp-data.mjs
 *
 * The user's own data (khatma, marks, settings) lives in localStorage under
 * ghiras_aljannah_v1 and is never touched by this or by the service worker.
 */
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');

/** Reads data/<prefix>.json, or the single stamped data/<prefix>.<hash>.json when that is all there is. */
function readSource(prefix) {
  const plain = join(DATA, `${prefix}.json`);
  if (existsSync(plain)) return readFileSync(plain);
  const stamped = readdirSync(DATA).filter((n) => new RegExp(`^${prefix}\\.[0-9a-f]{8}\\.json$`).test(n));
  if (stamped.length !== 1) throw new Error(`expected one ${prefix}.json or one stamped ${prefix}.<hash>.json, found ${stamped.length}`);
  return readFileSync(join(DATA, stamped[0]));
}

const quranRaw = readSource('quran');
const tafsirRaw = readSource('tafsir');
const ver = createHash('sha256').update(quranRaw).update(tafsirRaw).digest('hex').slice(0, 8);

writeFileSync(join(DATA, `quran.${ver}.json`), quranRaw);
writeFileSync(join(DATA, `tafsir.${ver}.json`), tafsirRaw);

for (const name of readdirSync(DATA)) {
  const stale = /^(quran|tafsir)(\.[0-9a-f]{8})?\.json$/.exec(name);
  if (!stale) continue;
  if (name === `quran.${ver}.json` || name === `tafsir.${ver}.json`) continue;
  unlinkSync(join(DATA, name));
  console.log(`removed ${name}`);
}

const indexPath = join(ROOT, 'index.html');
const html = readFileSync(indexPath, 'utf8');
if (!/const DVER='[0-9a-f]{8}';/.test(html)) throw new Error('DVER not found in index.html');
writeFileSync(indexPath, html.replace(/const DVER='[0-9a-f]{8}';/, `const DVER='${ver}';`));

const swPath = join(ROOT, 'sw.js');
const sw = readFileSync(swPath, 'utf8');
if (!/const DC='ghiras-data-[^']*';/.test(sw)) throw new Error('data cache name not found in sw.js');
writeFileSync(swPath, sw.replace(/const DC='ghiras-data-[^']*';/, `const DC='ghiras-data-${ver}';`));

console.log(`data version ${ver}: data/quran.${ver}.json, data/tafsir.${ver}.json, cache ghiras-data-${ver}`);
