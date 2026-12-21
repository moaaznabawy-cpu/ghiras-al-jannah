/* التسميع — تتبع التلاوة على الجهاز (Tilawa v5، رخصة MIT).
   المستخدم بيقرأ الآيات اللي على الصفحة، والتطبيق بيعلّم الكلمة اللي محتاجة مراجعة.
   كل حاجة على الجهاز: مفيش رفع صوت، مفيش تسجيل محفوظ، والميكروفون مش بيفتح غير بزرار.
   النموذج بيسمع وبيحدد، والحكم هنا: إحنا اللي بنقرر يعني إيه «راجع». */
import { createTilawa, prepareMicrophone } from "./tasmee/tasmee.js";

const ASSET = new URL("tasmee/", location.href).href;
const KEY = "ghiras_tasmee_v1";
const AD = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);

/* أخطاء النطق أخف من أخطاء الحفظ: دي «خد بالك»، والتانية «راجع الكلمة دي». */
const PRON = new Set(["short_vowel", "long_vowel", "vowel_length", "missing_shadda", "madd_natural",
  "tafkheem", "ghunna", "qalqalah", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin",
  "consonant_dad_dal", "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin",
  "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin"]);

let engine = null, enginePromise = null, counts = null, view = null;

function cfg() {
  let c = { pron: 0 };
  try { const raw = localStorage.getItem(KEY); if (raw) c = Object.assign(c, JSON.parse(raw)); } catch (e) {}
  return c;
}
function saveCfg(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }

/* كلمات الآية كما هي معروضة في التطبيق. علامات الوقف اللي لوحدها مش كلمات. */
const STANDALONE = new Set("۞۩ۖۗۘۙۚۛۜ۝ۣ۟۠ۡۢۤۥۦ۪ۭۧۨ۫۬");
function splitWords(txt) {
  const out = [];
  String(txt || "").split(/\s+/).forEach(w => {
    if (!w) return;
    let all = true;
    for (const ch of w) if (!STANDALONE.has(ch)) { all = false; break; }
    if (!all) out.push(w);
  });
  return out;
}

function loadCounts() {
  if (counts) return Promise.resolve(counts);
  return fetch(ASSET + "wordcounts.json").then(r => r.ok ? r.json() : null)
    .then(j => { counts = j; return j; }).catch(() => null);
}

function ensureEngine(onProgress) {
  if (engine) return Promise.resolve(engine);
  if (!enginePromise) {
    enginePromise = createTilawa({
      assetBase: ASSET,
      tier: "lite",              // النموذج الأخف: ٢٤.٩ ميجا بدل ٦٨
      providers: ["wasm"],
      threads: 1,
      telemetry: false,          // مفيش أي إرسال لأي سيرفر
      recordEvidence: false,
      onProgress: onProgress
    }).then(t => { engine = t; return t; }).catch(e => { enginePromise = null; throw e; });
  }
  return enginePromise;
}

/* ===== الشاشة ===== */
function close() {
  if (!view) return;
  const v = view; view = null;
  try { hardStop(v); } catch (e) {}
  if (v.el && v.el.parentNode) v.el.parentNode.removeChild(v.el);
}

function passage() {
  const r = (typeof hfzPageAyahs === "function") ? hfzPageAyahs() : null;
  const c = (typeof hfzCfg === "function") ? hfzCfg() : null;
  if (!r || !c) return null;
  const from = Math.max(r.from, Math.min(c.from, c.to));
  const to = Math.min(r.to, Math.max(c.from, c.to));
  if (!(to >= from)) return null;
  return { s: r.s, from: from, to: to };
}

function ayahText(s, a) {
  if (typeof AY === "undefined" || !AY[s - 1]) return "";
  return AY[s - 1][a - 1] || "";
}
function surahName(s) {
  if (typeof NS !== "undefined" && NS[s - 1]) return NS[s - 1];
  return "سورة " + AD(s);
}

function open() {
  close();
  const p = passage();
  if (!p) { if (typeof toast === "function") toast("اختار آية واحدة على الأقل"); return; }

  const c = cfg();
  const el = document.createElement("div");
  el.id = "tsm";
  el.style.cssText = "position:fixed;inset:0;z-index:10002;background:rgba(20,15,5,.5);display:flex;align-items:flex-end;justify-content:center";
  el.innerHTML =
    '<div style="background:#fffdf7;color:#2b2350;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:16px 16px 0 0;padding:14px 16px 18px;font-family:system-ui,sans-serif">'
    + '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">'
    + '<b style="font-size:16px">التسميع</b><button class="btn2 sm" id="tsmx" style="font-size:15px">إغلاق</button></div>'
    + '<div style="font-size:13.5px;color:#7a6a4f;margin-bottom:10px">' + surahName(p.s) + " · الآيات " + AD(p.from) + "–" + AD(p.to) + "</div>"
    + '<div id="tsmbody"></div>'
    + '<div id="tsmfoot" style="margin-top:10px;font-size:13.5px;color:#7a6a4f;line-height:1.8"></div>'
    + "</div>";
  document.body.appendChild(el);

  const v = {
    el: el, body: el.querySelector("#tsmbody"), foot: el.querySelector("#tsmfoot"),
    p: p, words: [], nodes: {}, marks: new Map(), session: null, mic: null,
    pron: !!c.pron, started: false, ended: false, total: 0, onVis: null, heardTo: -1
  };
  view = v;

  el.addEventListener("click", ev => {
    if (ev.target === el || ev.target.id === "tsmx") { close(); return; }
    if (ev.target.id === "tsmdl") { download(v); return; }
    if (ev.target.id === "tsmgo") { start(v); return; }
    if (ev.target.id === "tsmstop") { stop(v); return; }
    if (ev.target.id === "tsmpr") { v.pron = !v.pron; saveCfg({ pron: v.pron ? 1 : 0 }); paintToggle(v); return; }
    if (ev.target.id === "tsmretry") {
      if (!engine) renderNeedDownload(v); else renderReady(v);
      return;
    }
    if (ev.target.id === "tsmagain") { v.ended = false; v.marks.clear(); renderReady(v); return; }
  });

  loadCounts();
  if (engine) renderReady(v);
  else modelsCached().then(ok => {
    if (view !== v) return;
    if (ok) autoInit(v); else renderNeedDownload(v);
  });
}

function paintToggle(v) {
  const b = v.el.querySelector("#tsmpr");
  if (!b) return;
  b.className = "btn2 sm" + (v.pron ? " on" : "");
  b.textContent = v.pron ? "تدقيق النطق: شغال" : "تدقيق النطق: مقفول";
}

/* ===== الحالات ===== */

/* النموذج بيتخزن في كاش اسمه tilawa-models. لو الملفات التلاتة موجودة، مفيش تنزيل تاني:
   بنشغّل على طول ونقول الحقيقة، بدل ما نقول «محتاج ينزّل» وهو مش محتاج. */
async function modelsCached() {
  try {
    if (!("caches" in window)) return false;
    const c = await caches.open("tilawa-models");
    const keys = (await c.keys()).map(r => new URL(r.url).pathname.slice(1));
    const has = s => keys.some(k => k.indexOf(s) === 0);
    return has("tilawa-v3-lite") && has("reference/ref-v3.json") && has("tilawa-v5-word-microscope");
  } catch (e) { return false; }
}

function renderChecking(v) {
  v.body.innerHTML =
    '<div style="font-size:14px;margin-bottom:8px">بيجهّز المحرك…</div>'
    + '<div style="height:8px;background:#eee3cc;border-radius:6px;overflow:hidden"><i id="tsmbar" style="display:block;height:100%;width:8%;background:#0f5456"></i></div>'
    + '<div style="font-size:13px;color:#7a6a4f;margin-top:8px" id="tsmmsg">الملفات محفوظة على الجهاز، مفيش تنزيل.</div>';
  v.foot.textContent = "";
}

async function autoInit(v) {
  renderChecking(v);
  try {
    await ensureEngine(p => {
      if (view !== v) return;
      const bar = v.el.querySelector("#tsmbar"), msg = v.el.querySelector("#tsmmsg");
      if (bar) bar.style.width = Math.max(8, Math.round((p.fraction || 0) * 100)) + "%";
      if (msg) msg.textContent = progressText(p);
    });
    if (view !== v) return;
    renderReady(v);
  } catch (e) {
    if (view !== v) return;
    const offline = (typeof navigator !== "undefined" && navigator.onLine === false);
    renderError(v, offline
      ? "الملفات على الجهاز، بس التشغيل لازم يتفتح مرة واحدة وهو على نت. وصّل الشبكة وجرّب تاني."
      : "مش عارف أشغّل التسميع. جرّب تاني.");
  }
}

function renderNeedDownload(v) {
  v.body.innerHTML =
    '<div style="font-size:14px;line-height:1.9;margin-bottom:8px">التسميع محتاج ينزّل ملفات الصوت مرة واحدة، حوالي <b>٤٨ ميجا</b>.</div>'
    + '<div style="font-size:13px;color:#7a6a4f;margin-bottom:10px">بعد التنزيل بيفضل على الجهاز ويشتغل من غير نت. التنزيل بيبدأ لما تضغط الزرار.</div>'
    + '<div style="margin-bottom:10px"><button class="btn2 sm" id="tsmpr" type="button"></button></div>'
    + '<button class="btn" id="tsmdl" style="width:100%">نزّل وابدأ</button>';
  paintToggle(v);
  v.foot.textContent = "";
}

function renderDownloading(v) {
  v.body.innerHTML =
    '<div style="font-size:14px;margin-bottom:8px">بيتم التنزيل…</div>'
    + '<div style="height:8px;background:#eee3cc;border-radius:6px;overflow:hidden;margin-bottom:8px"><i id="tsmbar" style="display:block;height:100%;width:0%;background:#0f5456"></i></div>'
    + '<div style="font-size:13px;color:#7a6a4f" id="tsmmsg"></div>';
}

function mb(n) { return Math.round(n / 1048576 * 10) / 10; }
function progressText(p) {
  if (p.fromCache) return "بيقرأ من الجهاز…";
  if (p.stage === "model") return "النموذج: " + mb(p.loaded) + " من " + mb(p.total) + " ميجا";
  if (p.stage === "reference") return "نص القرآن المرجعي: " + mb(p.loaded) + " من " + mb(p.total) + " ميجا";
  if (p.stage === "verifier") return "تدقيق النطق: " + mb(p.loaded) + " من " + mb(p.total) + " ميجا";
  if (p.stage === "warmup") return "بيجهّز النموذج…";
  return "بيتم التجهيز…";
}

async function download(v) {
  renderDownloading(v);
  try {
    await ensureEngine(p => {
      if (view !== v) return;
      const bar = v.el.querySelector("#tsmbar"), msg = v.el.querySelector("#tsmmsg");
      if (bar) bar.style.width = Math.round((p.fraction || 0) * 100) + "%";
      if (msg) msg.textContent = progressText(p);
    });
    if (view !== v) return;
    renderReady(v);
  } catch (e) {
    if (view !== v) return;
    renderError(v, "مش عارف أحمّل ملفات التسميع. اتأكد إن النت شغال وجرّب تاني.");
  }
}

function renderReady(v) {
  v.body.innerHTML =
    '<div style="font-size:14px;line-height:1.9;margin-bottom:6px">كل حاجة جاهزة. اضغط وابدأ اقرأ، والميكروفون مش هيفتح غير بعد الضغط.</div>'
    + '<div style="font-size:13px;color:#7a6a4f;margin-bottom:10px">الملفات محفوظة على الجهاز، ومش هتتنزّل تاني.</div>'
    + '<div style="margin-bottom:10px"><button class="btn2 sm" id="tsmpr" type="button"></button></div>'
    + '<button class="btn" id="tsmgo" style="width:100%">ابدأ التسميع</button>';
  paintToggle(v);
  v.foot.textContent = "";
}

function renderError(v, text) {
  v.body.innerHTML = '<div style="font-size:14px;line-height:1.9;color:#8a5a1f;margin-bottom:10px">' + text + "</div>"
    + '<button class="btn2" id="tsmretry" style="width:100%">جرّب تاني</button>';
  v.foot.textContent = "";
}

/* ===== القراءة ===== */
function renderText(v) {
  const p = v.p;
  let html = "";
  v.words = [];
  for (let a = p.from; a <= p.to; a++) {
    const words = splitWords(ayahText(p.s, a));
    const expect = counts && counts.counts && counts.counts[p.s - 1] ? counts.counts[p.s - 1][a - 1] : words.length;
    const perWord = (expect === words.length);   // التقسيم متطابق؟ لو لأ نعلّم الآية كلها
    html += '<div class="tsm-ayah" data-a="' + a + '" style="font-family:AQ,serif;font-size:24px;line-height:2.3;text-align:right;padding:6px 2px;border-bottom:1px solid #f0e8d6">';
    words.forEach((w, i) => {
      const k = p.s + ":" + a + ":" + (i + 1);   /* ترقيم الكلمات في تلاوة يبدأ من ١ */
      v.words.push({ key: k, s: p.s, a: a, i: i + 1, perWord: perWord });
      html += '<span class="tsm-w" data-k="' + k + '" style="border-radius:6px;padding:0 1px">' + w + "</span> ";
    });
    html += "</div>";
  }
  v.total = v.words.length;
  v.body.innerHTML =
    '<div id="tsmtxt" style="max-height:44vh;overflow:auto;-webkit-overflow-scrolling:touch">' + html + "</div>"
    + '<div id="tsmstat" style="margin-top:10px;font-size:14px;min-height:24px">جاهز</div>'
    + '<div style="height:6px;background:#eee3cc;border-radius:6px;overflow:hidden;margin:6px 0 10px"><i id="tsmlvl" style="display:block;height:100%;width:0%;background:#1b6e3c;transition:width .1s"></i></div>'
    + '<div style="display:flex;gap:8px"><button class="btn" id="tsmstop" style="flex:1">إيقاف</button>'
    + '<button class="btn2 sm" id="tsmpr" type="button" style="flex:0 0 auto"></button></div>';
  paintToggle(v);
  v.nodes = {};
  v.el.querySelectorAll(".tsm-w").forEach(n => { v.nodes[n.dataset.k] = n; });
  v.foot.textContent = "";
}

function markWord(v, key, kind) {
  const n = v.nodes[key];
  if (!n) return;
  if (kind === "review") {
    const w = v.words.find(x => x.key === key);
    if (w && !w.perWord) { markAyah(v, w.a); return; }
    n.style.background = "#fdf0d8";
    n.style.borderBottom = "2px solid #c98a1c";
    n.title = "راجع الكلمة دي";
    v.marks.set(key, "review");
  } else if (kind === "pron") {
    n.style.borderBottom = "2px dotted #7a6a4f";
    n.title = "خد بالك من نطقها";
    if (!v.marks.has(key)) v.marks.set(key, "pron");
  } else if (kind === "clear") {
    n.style.background = "";
    n.style.borderBottom = "";
    n.title = "";
    v.marks.delete(key);
  } else if (kind === "current") {
    n.style.background = "#e8f1ef";
    const ay = key.split(":")[1];
    if (v.lastAyah !== ay) {
      v.lastAyah = ay;
      try { n.scrollIntoView({ block: "nearest" }); } catch (e) {}
    }
  }
}

function markAyah(v, a) {
  const el = v.el.querySelector('.tsm-ayah[data-a="' + a + '"]');
  if (!el) return;
  el.style.background = "#fdf0d8";
  el.title = "راجع الآية دي";
  v.marks.set("ayah:" + a, "review");
}

function clearCurrent(v) {
  v.el.querySelectorAll(".tsm-w").forEach(n => { if (!v.marks.has(n.dataset.k)) n.style.background = ""; });
}

function status(v, text) {
  const n = v.el.querySelector("#tsmstat");
  if (n) n.textContent = text;
}

/* ===== التشغيل ===== */
async function start(v) {
  if (v.started || !engine) return;

  /* الميكروفون لازم يتطلب جوّه ضغطة المستخدم نفسها (مهم على iOS) */
  let prepared = null;
  try { prepared = prepareMicrophone(); } catch (e) { prepared = null; }

  v.started = true;
  v.ended = false;
  renderText(v);
  status(v, "بيبدأ…");

  const p = v.p;
  let session;
  try {
    session = engine.startMemorization({ surah: p.s, fromAyah: p.from, toAyah: p.to }, {
      pronunciation: !!v.pron,
      minConfidence: v.pron ? 0.6 : 0.72   /* وضع التدريب: تحذيرات أقل */
    });
  } catch (e) {
    v.started = false;
    status(v, "مش عارف أبدأ التسميع. جرّب تاني.");
    if (prepared) prepared.release();
    return;
  }
  v.session = session;

  session.subscribe(ev => {
    if (view !== v) return;
    if (ev.type === "position") {
      const w = ev.observed && ev.observed[0] && ev.observed[0].word;
      clearCurrent(v);
      if (w) {
        const idx = v.words.findIndex(x => x.s === w.surah && x.a === w.ayah && x.i === w.word);
        if (idx > v.heardTo) v.heardTo = idx;
        markWord(v, w.surah + ":" + w.ayah + ":" + w.word, "current");
        status(v, "بيسمع · " + surahName(w.surah) + " " + AD(w.ayah));
      }
    } else if (ev.type === "checker") {
      const k = ev.location.surah + ":" + ev.location.ayah + ":" + ev.location.word;
      if (ev.state === "confirmed" || ev.due) {
        markWord(v, k, PRON.has(ev.errorClass) ? "pron" : "review");
      } else if (ev.state === "resolved" || ev.state === "uncertain") {
        if (v.marks.get(k) === "review" || v.marks.get(k) === "pron") markWord(v, k, "clear");
      }
    }
  });

  try {
    const opts = { onLevel: db => {
      if (view !== v) return;
      const bar = v.el.querySelector("#tsmlvl");
      if (bar) bar.style.width = Math.max(0, Math.min(100, Math.round((db + 60) / 60 * 100))) + "%";
    } };
    if (prepared) opts.prepared = prepared;
    v.mic = await engine.listen(session, opts);
    status(v, "بيسمع… اقرأ براحتك");
  } catch (e) {
    v.started = false;
    const r = e && e.reason;
    const msg = r === "denied" ? "الميكروفون مقفول. افتح الإذن من إعدادات المتصفح وجرّب تاني."
      : r === "insecure-context" ? "التسميع محتاج اتصال آمن (https)."
        : "مش لاقي ميكروفون على الجهاز.";
    renderError(v, msg);
    return;
  }

  /* مفيش تسجيل ومفيش استماع في الخلفية: أول ما الشاشة تختفي بنوقف */
  v.onVis = () => { if (document.hidden) hardStop(v); };
  document.addEventListener("visibilitychange", v.onVis);
}

async function hardStop(v) {
  if (!v) return;
  const mic = v.mic; v.mic = null;
  if (mic) { try { await mic.stop(); } catch (e) {} }
  v.session = null;
  v.started = false;
  if (v.onVis) { document.removeEventListener("visibilitychange", v.onVis); v.onVis = null; }
}

function stop(v) {
  const wasRunning = !!v.mic || !!v.session;
  hardStop(v);
  if (wasRunning || v.total) summary(v);
}

function summary(v) {
  if (v.ended) return;
  v.ended = true;
  const total = v.total || 0;
  const heard = Math.max(0, Math.min(total, v.heardTo + 1));

  /* الكلمات المعلّمة للمراجعة، واللي منها جوّه اللي اتقرأ فعلًا */
  const review = new Set();
  [...v.marks.keys()].forEach(k => {
    if (v.marks.get(k) !== "review") return;
    if (k.indexOf("ayah:") === 0) {
      const a = +k.split(":")[1];
      v.words.filter(w => w.a === a).forEach(w => review.add(w.key));
    } else review.add(k);
  });
  const reviewHeard = [...review].filter(k => {
    const i = v.words.findIndex(w => w.key === k);
    return i >= 0 && i < heard;
  }).length;

  let head, line;
  if (!heard) {
    head = "مسمعناش حاجة المرة دي";
    line = "لو الميكروفون مش لاقي صوت، قرّب منه وابدأ تاني.";
  } else {
    const ok = Math.max(0, heard - reviewHeard);
    const pct = Math.round(ok / Math.max(1, heard) * 100);
    head = heard < total
      ? "قريت " + AD(heard) + " من " + AD(total) + " كلمة · ثبّت " + AD(ok) + " منهم"
      : "ثبّت " + AD(ok) + " من " + AD(total) + " كلمة";
    line = pct >= 90 ? "ما شاء الله، ثابت." : pct >= 70 ? "كويس. راجع الكلمات المعلّمة وبقى تمام." : "خلّينا نعيدها مع بعض، براحتك.";
  }

  v.body.innerHTML =
    '<div style="font-size:15px;line-height:2;margin-bottom:6px">' + head + "</div>"
    + '<div style="font-size:14px;color:#7a6a4f;line-height:1.9;margin-bottom:10px">' + line + "</div>"
    + '<div style="display:flex;gap:8px"><button class="btn" id="tsmagain" style="flex:1">أعد التسميع</button>'
    + '<button class="btn2" id="tsmx" style="flex:0 0 auto">خلصت</button></div>';
  v.foot.textContent = reviewHeard ? "الكلمات المعلّمة محتاجة مراجعة، ومش معناها إنها غلط." : "";
}

/* ===== التشغيل من «وضع الحفظ» ===== */
document.addEventListener("click", ev => {
  const b = ev.target && ev.target.closest ? ev.target.closest("#hfzv") : null;
  if (b) { ev.preventDefault(); open(); }
});

window.Tasmee = { open: open, close: close, isReady: () => !!engine };
loadCounts();
