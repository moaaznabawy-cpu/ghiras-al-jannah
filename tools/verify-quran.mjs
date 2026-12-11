#!/usr/bin/env node
/**
 * Verifies the Quran text and the tafsir embedded in index.html.
 *
 * Default (offline): checks the surah and ayah counts and a SHA-256 hash for
 * every surah's text and tafsir against tools/quran-baseline.json. Any silent
 * edit to the text, an added or dropped ayah, or a shifted surah fails.
 *
 * --online: also downloads the reference Quran text (Tanzil Uthmani) and the
 * tafsir (Al-Muyassar) from api.alquran.cloud and compares ayah by ayah. The
 * only tolerated differences are the orthographic variants recorded in the
 * baseline; anything else fails.
 *
 * Usage:  node tools/verify-quran.mjs [--online]
 * Exit:   0 pass, 1 fail
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = JSON.parse(readFileSync(join(ROOT, 'tools', 'quran-baseline.json'), 'utf8'));
const ONLINE = process.argv.includes('--online');
const RATE_LIMIT_DELAY_MS = 700;

const sha256 = (value) => createHash('sha256').update(value).digest('hex');

function readApp() {
  const dataDir = join(ROOT, "data");
  const quranPath = join(dataDir, "quran.json");
  const tafsirPath = join(dataDir, "tafsir.json");
  if (existsSync(quranPath) && existsSync(tafsirPath)) {
    const quran = JSON.parse(readFileSync(quranPath, "utf8"));
    const tafsir = JSON.parse(readFileSync(tafsirPath, "utf8"));
    return { names: quran.names, pg: quran.pg, aya: quran.aya, tf: tafsir.tf };
  }
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const marker = "const DATA=";
  const start = html.indexOf(marker);
  if (start < 0) throw new Error("const DATA= not found in index.html and data/quran.json is missing");
  const end = html.indexOf("</script>", start);
  if (end < 0) throw new Error("no </script> after DATA in index.html");
  const raw = html.slice(start + marker.length, end).replace(/;\s*$/, "");
  return JSON.parse(raw);
}

const problems = [];
const notes = [];
const fail = (message) => problems.push(message);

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

/** Drops the basmalah that the reference API prepends to ayah 1 of every surah after the first. */
function stripBasmalah(referenceFirst, appFirst, basmalah) {
  const clean = referenceFirst.replace(/^\uFEFF/, '');
  if (basmalah && clean.startsWith(basmalah)) return clean.slice(basmalah.length).trimStart();
  return clean.endsWith(appFirst) ? appFirst : clean;
}

async function checkAgainstSource(D) {
  const variantKey = (s, a) => `${s}:${a}`;
  const variants = new Map(BASELINE.knownVariants.map((v) => [variantKey(v.surah, v.ayah), v]));
  const usedVariants = new Set();

  const basmalah = D.aya[0][0].replace(/^\uFEFF/, '');
  const reference = await fetchEdition('quran-uthmani');
  if (reference.length !== BASELINE.surahCount) fail(`reference has ${reference.length} surahs, expected ${BASELINE.surahCount}`);
  D.aya.forEach((appSurah, i) => {
    const refSurah = reference[i] || [];
    if (refSurah.length !== appSurah.length) {
      fail(`surah ${i + 1}: source has ${refSurah.length} ayahs, app has ${appSurah.length}`);
      return;
    }
    refSurah[0] = i === 0 ? refSurah[0].replace(/^\uFEFF/, '') : stripBasmalah(refSurah[0], appSurah[0], basmalah);
    appSurah.forEach((text, index) => {
      if (text === refSurah[index]) return;
      const variant = variants.get(variantKey(i + 1, index + 1));
      if (variant && variant.app === text && variant.ref === refSurah[index]) {
        usedVariants.add(variantKey(i + 1, index + 1));
        return;
      }
      fail(`surah ${i + 1} ayah ${index + 1} differs from the source\n    app: ${text}\n    ref: ${refSurah[index]}`);
    });
  });
  for (const key of variants.keys()) {
    if (!usedVariants.has(key)) notes.push(`known variant ${key} no longer differs from the source; update the baseline`);
  }

  const tafsir = await fetchEdition('ar.muyassar');
  if (tafsir.length !== BASELINE.surahCount) fail(`tafsir source has ${tafsir.length} surahs, expected ${BASELINE.surahCount}`);
  D.tf.forEach((appSurah, i) => {
    const refSurah = tafsir[i] || [];
    if (refSurah.length !== appSurah.length) {
      fail(`tafsir surah ${i + 1}: source has ${refSurah.length} entries, app has ${appSurah.length}`);
      return;
    }
    appSurah.forEach((text, index) => {
      if (text !== refSurah[index]) fail(`tafsir surah ${i + 1} ayah ${index + 1} differs from Al-Muyassar`);
    });
  });
}

const D = readApp();
checkStructure(D);
if (ONLINE) {
  console.log('Checking against the live source (this takes a few minutes)...');
  await checkAgainstSource(D);
}

const ayahTotal = (D.aya || []).reduce((sum, list) => sum + list.length, 0);
console.log(`Quran: ${(D.aya || []).length} surahs, ${ayahTotal} ayahs`);
console.log(`Tafsir: ${(D.tf || []).length} surahs`);
console.log(`Baseline source: ${BASELINE.source.name} (${BASELINE.source.url}), recorded ${BASELINE.source.retrieved}`);
notes.forEach((n) => console.log(`note: ${n}`));
if (problems.length) {
  console.error(`\nFAIL (${problems.length})`);
  problems.slice(0, 40).forEach((p) => console.error(`- ${p}`));
  if (problems.length > 40) console.error(`... and ${problems.length - 40} more`);
  process.exit(1);
}
console.log(`\nOK: text and tafsir match the baseline${ONLINE ? ' and the live source' : ''}.`);
