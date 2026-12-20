#!/usr/bin/env node
/**
 * Verifies the Quran text and the tafsir that the app actually ships.
 *
 * The app loads data/quran.<version>.json and data/tafsir.<version>.json, where
 * <version> is a hash of the two files (see tools/stamp-data.mjs). This script
 * checks those files, not a copy inside index.html.
 *
 * Default (offline): checks the surah and ayah counts, and a SHA-256 hash for
 * every surah's text and tafsir, against tools/quran-baseline.json. Any silent
 * edit to the text, an added or dropped ayah, or a shifted surah fails.
 *
 * --online: also compares the Quran text ayah by ayah with the reference text in
 * tools/kfgqpc-hafs-v30.json — the text extracted from the King Fahd Complex's own
 * package (KFGQPC Hafs V3.0), not from Tanzil — and downloads the tafsir
 * (Al-Muyassar, Al Quran Cloud) to compare it entry by entry. Every ayah must match
 * the reference exactly; there is no normalisation, because the app's text is the
 * reference text.
 *
 * It also checks that the mushaf font the app ships is byte-identical to the font
 * inside the King Fahd package (sha256 in tools/quran-baseline.json): the Complex's
 * font licence allows use, copy and distribution but forbids modification, so a
 * subsetted or converted font must fail this check.
 *
 * It also checks the stamping: the data files named in index.html must exist,
 * and the data cache name in sw.js must carry the same version, so a corrected
 * dataset cannot sit behind a stale cache.
 *
 * Usage:  node tools/verify-quran.mjs [--online]
 * Exit:   0 pass, 1 fail
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = JSON.parse(readFileSync(join(ROOT, 'tools', 'quran-baseline.json'), 'utf8'));
const ONLINE = process.argv.includes('--online');

const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const problems = [];
const fail = (message) => problems.push(message);

/** The version stamped into the data file names, from index.html. */
function stampedVersion() {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const match = /const DVER='([0-9a-f]{8})';/.exec(html);
  if (!match) throw new Error("const DVER='<hash>' not found in index.html; run node tools/stamp-data.mjs");
  return match[1];
}

function readData(version) {
  const dataDir = join(ROOT, 'data');
  const quranPath = join(dataDir, `quran.${version}.json`);
  const tafsirPath = join(dataDir, `tafsir.${version}.json`);
  for (const path of [quranPath, tafsirPath]) {
    if (!existsSync(path)) throw new Error(`${path} is missing; run node tools/stamp-data.mjs`);
  }
  const quran = JSON.parse(readFileSync(quranPath, 'utf8'));
  const tafsir = JSON.parse(readFileSync(tafsirPath, 'utf8'));
  return { quranPath, tafsirPath, names: quran.names, pg: quran.pg, aya: quran.aya, tf: tafsir.tf };
}

function checkStamping(version) {
  const stamped = readdirSync(join(ROOT, 'data')).filter((n) => /^(quran|tafsir)\.[0-9a-f]{8}\.json$/.test(n));
  if (stamped.length !== 2) fail(`data/ holds ${stamped.length} stamped files, expected exactly 2 (${stamped.join(', ') || 'none'})`);
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const cache = /const DC='([^']+)';/.exec(sw);
  if (!cache) fail('data cache name not found in sw.js');
  else if (cache[1] !== `ghiras-data-${version}`) fail(`sw.js data cache is ${cache[1]}, index.html is stamped ${version}; run node tools/stamp-data.mjs`);
}

function checkStructure(D) {
  const aya = D.aya || [];
  const tf = D.tf || [];
  if (aya.length !== BASELINE.surahCount) fail(`surah count ${aya.length}, expected ${BASELINE.surahCount}`);
  if ((D.names || []).length !== BASELINE.surahCount) fail(`name count ${(D.names || []).length}, expected ${BASELINE.surahCount}`);
  if ((D.pg || []).length !== BASELINE.surahCount) fail(`page map count ${(D.pg || []).length}, expected ${BASELINE.surahCount}`);

  const total = aya.reduce((sum, list) => sum + list.length, 0);
  if (total !== BASELINE.ayahCount) fail(`ayah count ${total}, expected ${BASELINE.ayahCount}`);

  aya.forEach((list, i) => {
    const expected = BASELINE.perSurahCounts[i];
    if (list.length !== expected) fail(`surah ${i + 1}: ${list.length} ayahs, expected ${expected}`);
    if (list.some((a) => !a || !a.trim())) fail(`surah ${i + 1}: empty ayah text`);
    const hash = sha256(JSON.stringify(list));
    if (hash !== BASELINE.perSurahTextSha256[i]) fail(`surah ${i + 1}: text hash ${hash.slice(0, 12)} differs from baseline ${BASELINE.perSurahTextSha256[i].slice(0, 12)}`);
  });

  if (tf.length !== BASELINE.surahCount) fail(`tafsir surah count ${tf.length}, expected ${BASELINE.surahCount}`);
  tf.forEach((list, i) => {
    if (list.length !== aya[i].length) fail(`surah ${i + 1}: ${list.length} tafsir entries for ${aya[i].length} ayahs`);
    if (list.some((t) => !t || !t.trim())) fail(`surah ${i + 1}: empty tafsir entry`);
    const hash = sha256(JSON.stringify(list));
    if (hash !== BASELINE.perSurahTafsirSha256[i]) fail(`surah ${i + 1}: tafsir hash ${hash.slice(0, 12)} differs from baseline ${BASELINE.perSurahTafsirSha256[i].slice(0, 12)}`);
  });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchEdition(edition, attempt = 1) {
  const url = `https://api.alquran.cloud/v1/quran/${edition}`;
  const response = await fetch(url, { headers: { 'user-agent': 'ghiras-al-jannah-verify/1.0' } });
  const body = await response.json().catch(() => ({}));
  if (body && body.data && Array.isArray(body.data.surahs)) {
    return body.data.surahs.map((surah) => surah.ayahs.map((ayah) => ayah.text));
  }
  const rateLimited = /rate limit/i.test(JSON.stringify(body));
  if (attempt < 5 && (rateLimited || response.status >= 500)) {
    await sleep(3000 * attempt);
    return fetchEdition(edition, attempt + 1);
  }
  throw new Error(`${edition}: ${body.message || `HTTP ${response.status}`}`);
}

/** The King Fahd reference text, extracted from the Complex's own package. */
function readReference() {
  const path = join(ROOT, 'tools', 'kfgqpc-hafs-v30.json');
  if (!existsSync(path)) throw new Error('tools/kfgqpc-hafs-v30.json is missing');
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** The shipped mushaf font must be byte-identical to the one in the Complex's package. */
function checkFont() {
  const rel = 'fonts/KFGQPC Hafs V30.ttf';
  const path = join(ROOT, rel);
  if (!existsSync(path)) { fail(`${rel} is missing`); return; }
  const hash = sha256(readFileSync(path));
  const expected = BASELINE.fontSha256;
  if (!expected) fail('baseline has no fontSha256');
  else if (hash !== expected) fail(`${rel}: sha256 ${hash.slice(0, 12)} differs from the published ${expected.slice(0, 12)} — the font must ship unmodified`);
  else console.log(`Font: ${rel} is byte-identical to the King Fahd package`);
}

async function checkAgainstSource(D) {
  const reference = readReference();
  const refAya = reference.aya || [];
  if (refAya.length !== BASELINE.surahCount) fail(`reference has ${refAya.length} surahs, expected ${BASELINE.surahCount}`);

  let matched = 0;
  let total = 0;
  D.aya.forEach((appSurah, i) => {
    const refSurah = refAya[i] || [];
    if (refSurah.length !== appSurah.length) {
      fail(`surah ${i + 1}: reference has ${refSurah.length} ayahs, app has ${appSurah.length}`);
      return;
    }
    appSurah.forEach((text, index) => {
      total += 1;
      if (text === refSurah[index]) { matched += 1; return; }
      fail(`surah ${i + 1} ayah ${index + 1} differs from the King Fahd reference\n    app: ${text}\n    ref: ${refSurah[index]}`);
    });
  });
  console.log(`Quran text against the King Fahd reference: ${matched}/${total} ayahs match exactly`);

  const tafsir = await fetchEdition('ar.muyassar');
  if (tafsir.length !== BASELINE.surahCount) fail(`tafsir source has ${tafsir.length} surahs, expected ${BASELINE.surahCount}`);
  let tafsirMatched = 0;
  let tafsirTotal = 0;
  D.tf.forEach((appSurah, i) => {
    const refSurah = tafsir[i] || [];
    if (refSurah.length !== appSurah.length) {
      fail(`tafsir surah ${i + 1}: source has ${refSurah.length} entries, app has ${appSurah.length}`);
      return;
    }
    appSurah.forEach((text, index) => {
      tafsirTotal += 1;
      if (text === refSurah[index]) tafsirMatched += 1;
      else fail(`tafsir surah ${i + 1} ayah ${index + 1} differs from Al-Muyassar`);
    });
  });
  console.log(`Tafsir against the source: ${tafsirMatched}/${tafsirTotal} entries match exactly`);
}

const version = stampedVersion();
const D = readData(version);
checkStamping(version);
checkStructure(D);
checkFont();
if (ONLINE) {
  console.log('Checking against the live source (this takes a few minutes)...');
  await checkAgainstSource(D);
}

const ayahTotal = (D.aya || []).reduce((sum, list) => sum + list.length, 0);
console.log(`Data version: ${version}`);
console.log(`Quran: ${(D.aya || []).length} surahs, ${ayahTotal} ayahs (${D.quranPath.replace(ROOT + '/', '')})`);
console.log(`Tafsir: ${(D.tf || []).length} surahs (${D.tafsirPath.replace(ROOT + '/', '')})`);
console.log(`Baseline source: ${BASELINE.source.name} (${BASELINE.source.url}), recorded ${BASELINE.source.retrieved}`);
if (problems.length) {
  console.error(`\nFAIL (${problems.length})`);
  problems.slice(0, 40).forEach((p) => console.error(`- ${p}`));
  if (problems.length > 40) console.error(`... and ${problems.length - 40} more`);
  process.exit(1);
}
console.log(`\nOK: text and tafsir match the baseline${ONLINE ? ' and the live source, ayah for ayah' : ''}.`);
