/* اختبار جدول المراجعة المتباعدة (البند ٧): بيتأكد إن الآيات المستحقة بتطلع صح.
   التشغيل: node tools/test-hifz-review.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { scheduleNext, dueKeys, STEPS } = require('../hifz-review.js');

const DAY = 86400000;
let fails = 0;
const ok = (name, cond, extra) => { if (!cond) { fails++; console.log('FAIL: ' + name + (extra ? ' — ' + extra : '')); } };

const T0 = Date.UTC(2026, 11, 13, 6, 0, 0); // وقت ثابت عشان الاختبار ما يعتمدش على الساعة

// الجدول الوحيد: ١ / ٣ / ٧ / ١٤ / ٣٠ يوم، صناديق ١–٥
ok('الجدول ١/٣/٧/١٤/٣٠', JSON.stringify(STEPS) === JSON.stringify([1, 3, 7, 14, 30]), JSON.stringify(STEPS));

// ١) حافظ: صندوق لفوق، والميعاد بعد أيام الصندوق الجديد
let r = scheduleNext('h', 1, T0);
ok('حافظ من صندوق ١ يطلع صندوق ٢', r.box === 2, JSON.stringify(r));
ok('حافظ من صندوق ١ يستحق بعد ٣ أيام', r.due === T0 + 3 * DAY, String(r.days));

// ٢) حافظ متكرر: بيطول لحد آخر صندوق ومايتجاوزهوش
let box = 1;
for (let i = 0; i < 20; i++) box = scheduleNext('h', box, T0).box;
ok('السلسلة بتقف عند آخر صندوق', box === 5, String(box));

// ٣) متردد: مايطلعش فوق صندوق ١، ولو كان أعلى بيرجع لـ١
r = scheduleNext('m', 5, T0);
ok('متردد من صندوق عالي يرجع لصندوق ٢', r.box === 2, JSON.stringify(r));
ok('متردد يستحق بعد ٣ أيام', r.due === T0 + 3 * DAY, String(r.days));

// ٤) ناسي: صندوق ٠ وبكرة
r = scheduleNext('n', 4, T0);
ok('ناسي يرجع لصندوق ١', r.box === 1, JSON.stringify(r));
ok('ناسي يستحق بكرة', r.due === T0 + 1 * DAY, String(r.days));

// ٥) استحقاق: اللي فات ميعاده بس
const rev = {
  '1:1': { due: T0 - DAY, box: 0 },
  '1:2': { due: T0, box: 1 },        // مستحق بالظبط دلوقتي
  '1:3': { due: T0 + DAY, box: 1 },  // لسه بكرة
};
const due = dueKeys(rev, T0).sort();
ok('المستحق بالظبط بيتحسب مستحق', due.indexOf('1:2') !== -1, due.join(','));
ok('اللي لسه بكرة مايتحسبش', due.indexOf('1:3') === -1, due.join(','));
ok('عدد المستحق ٢', due.length === 2, String(due.length));

// ٦) مدخلات ناقصة ما تكسرش الحساب
ok('خريطة فاضية', dueKeys(null, T0).length === 0);
ok('بند بدون due مايتحسبش', dueKeys({ 'x': { box: 1 } }, T0).length === 0);

// ٧) الترتيب الزمني: الأقدم استحقاقًا الأول لما نرتب
const rev2 = { a: { due: T0 - 5 * DAY }, b: { due: T0 - 1 * DAY }, c: { due: T0 - 3 * DAY } };
const sorted = dueKeys(rev2, T0).sort((x, y) => rev2[x].due - rev2[y].due);
ok('الترتيب بالأقدم أولًا', sorted.join(',') === 'a,c,b', sorted.join(','));

if (fails) { console.log('\n' + fails + ' فشل'); process.exit(1); }
console.log('جدول المراجعة: كل الاختبارات نجحت (' + STEPS.length + ' صناديق)');
