/* جدول المراجعة المتباعدة لوضع الحفظ (أمر الشغل #2، البند ٧).
   ملف مستقل عشان يبقى قابل للاختبار بـNode من غير المتصفح. */
(function (root) {
  var DAY = 86400000;
  // جدول واحد للمراجعة، وهو نفسه اللي في الشاشة: ١ / ٣ / ٧ / ١٤ / ٣٠ يوم، صناديق ١–٥.
  // كل نجاح بيطلّع صندوق لفوق، والتقييم الضعيف بيرجّع لصندوق أوطى.
  var STEPS = [1, 3, 7, 14, 30]; // أيام لكل صندوق، والصندوق الأول = ١
  var MIN_BOX = 1, MAX_BOX = STEPS.length;

  function clampBox(box) {
    var b = (typeof box === 'number' && isFinite(box)) ? Math.round(box) : MIN_BOX;
    return Math.max(MIN_BOX, Math.min(MAX_BOX, b));
  }

  // rating: h = حافظ، m = متردد، n = ناسي. الصندوق من ١ لـ٥.
  function scheduleNext(rating, box, now) {
    var b = clampBox(box);
    if (rating === 'h') b = Math.min(MAX_BOX, b + 1);
    else if (rating === 'm') b = Math.max(MIN_BOX, Math.min(b, MIN_BOX + 1));
    else b = MIN_BOX; // ناسي: يرجع لأول صندوق
    var days = STEPS[b - 1];
    return { box: b, due: now + days * DAY, days: days };
  }

  function daysFor(box) { return STEPS[clampBox(box) - 1]; }

  function dueKeys(revMap, now) {
    var out = [];
    if (!revMap) return out;
    Object.keys(revMap).forEach(function (k) {
      var r = revMap[k];
      if (r && typeof r.due === 'number' && r.due <= now) out.push(k);
    });
    return out;
  }

  var api = { scheduleNext: scheduleNext, dueKeys: dueKeys, daysFor: daysFor, STEPS: STEPS, MIN_BOX: MIN_BOX, MAX_BOX: MAX_BOX };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.HifzReview = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
