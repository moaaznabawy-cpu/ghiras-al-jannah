#!/usr/bin/env node
/* ينزّل ملفات التسميع مرة واحدة ويحطها في tasmee/ بنفس المسارات اللي المحرك بيدوّر بيها،
   ويتأكد من sha256 بتاع كل ملف. شغّله من جذر الريبو:  node scripts/tasmee-assets.mjs
   بعد كده مفيش أي اعتماد على سيرفر حد تاني: الملفات بقت في الريبو وبتتخدم من نفس الموقع. */
import { createHash } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const BASE = "https://tilawa.dev/v3/";
const FILES = [
  ["models/tilawa-v3-lite-c16-l256-int8/1/manifest.json", 12500, "4d1d829d57b9488701d7fe700f5e3ef7aa026df7c5053a7da1e67e62e5d840d1"],
  ["models/tilawa-v3-lite-c16-l256-int8/1/model.onnx", 24869045, "532f6195f75e4801ce4f99797de891debc5dc6bde27d9cfc4d9a8ab87409533a"],
  ["models/tilawa-v5-word-microscope-int8/1/model.onnx", 2293351, "419d9d508b8898e015043e64611961d63cbcee956f963f965b62f63827058013"],
  ["reference/ref-v3.json", 8517268, "9e9cdfa8e6cf394306b0980d9a0db33040aa187fbb1ad2c797271eaf555ed077"],
];
const ORT = "1.30.0";

const sha = b => createHash("sha256").update(b).digest("hex");
const root = process.cwd();

for (const [path, bytes, hash] of FILES) {
  const out = join(root, "tasmee", path);
  await mkdir(dirname(out), { recursive: true });
  let buf = null;
  try { buf = await readFile(out); } catch {}
  if (buf && buf.length === bytes && sha(buf) === hash) { console.log("موجود:", path); continue; }
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  buf = Buffer.from(await res.arrayBuffer());
  if (buf.length !== bytes) throw new Error(`حجم مختلف ${path}: ${buf.length}`);
  if (sha(buf) !== hash) throw new Error(`sha256 مختلف ${path}`);
  await writeFile(out, buf);
  console.log("اتنزّل:", path, buf.length);
}

/* ort: نفس النسخة اللي الحزمة اتبنت بيها (onnxruntime-web 1.30.0) */
for (const f of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
  const out = join(root, "tasmee/runtime/ort", ORT, f);
  await mkdir(dirname(out), { recursive: true });
  try { await readFile(out); console.log("موجود:", f); continue; } catch {}
  const res = await fetch(`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT}/dist/${f}`);
  if (!res.ok) throw new Error(`${res.status} ${f}`);
  await writeFile(out, Buffer.from(await res.arrayBuffer()));
  console.log("اتنزّل:", f);
}
console.log("خلص. الملفات كلها محلية الآن.");
