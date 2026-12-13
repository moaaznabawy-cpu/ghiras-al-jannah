/* جدول المراجعة المتباعدة لوضع الحفظ (أمر الشغل #2، البند ٧).
   ملف مستقل عشان يبقى قابل للاختبار بـNode من غير المتصفح. */
(function (root) {
  var DAY = 86400000;
  // صناديق المراجعة: كل نجاح بيطلّع صندوق لفوق، والتقييم الضعيف بيرجّع لصندوق أوطى.
  var STEPS = [1, 2, 4, 7, 14, 30, 60]; // أيام لكل صندوق

  function scheduleNext(rating, box, now) {
    var b = (typeof box === 'number' && box >= 0) ? box : 0;
    if (rating === 'h') b = Math.min(STEPS.length - 1, b + 1);
    else if (rating === 'm') b = Math.max(0, Math.min(b, 1));
    else b = 0; // ناسي: يرجع لأول صندوق
    var days = STEPS[b];
    return { box: b, due: now + days * DAY, days: days };
  }

  function dueKeys(revMap, now) {
    var out = [];
    if (!revMap) return out;
    Object.keys(revMap).forEach(function (k) {
      var r = revMap[k];
      if (r && typeof r.due === 'number' && r.due <= now) out.push(k);
    });
    return out;
  }

  var api = { scheduleNext: scheduleNext, dueKeys: dueKeys, STEPS: STEPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.HifzReview = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
