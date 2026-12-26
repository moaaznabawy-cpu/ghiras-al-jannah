/* ============================================================================
   kill switch لسيرفس وركر المعاينة (/preview/sw.js)
   ----------------------------------------------------------------------------
   صفحة /preview اتشالت، والتطبيق بقى نسخة واحدة على الجذر. السيرفس وركر القديم
   كان بيخزّن كاش اسمه ghiras-preview-v* وكان بيمسك التنقّل جوه /preview، فلو
   سايبناه كان أي حد فاتح /preview هيفضل يشوف النسخة القديمة من الكاش للأبد.

   الوركر ده بيعمل تلات حاجات وبس، وبعدين بيشيل نفسه:
     1. بيمسح كل كاش اسمه ghiras-preview-* (كل الإصدارات، مش إصدار واحد).
     2. بيلغي تسجيل نفسه (unregister) فمايبقاش فيه وركر على /preview خالص.
     3. ما بيعملش أي تخزين ولا أي اعتراض لطلبات الشبكة.
   كاشات التطبيق على الجذر (ghiras-v*, ghiras-audio-*, ghiras-data-*, tilawa-models,
   ghiras-ort-*) ما بتتمسش هنا — الجذر هو اللي بيديرها.
   ========================================================================== */
const PREVIEW_PREFIX = 'ghiras-preview-';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(
      keys.filter((k) => k.startsWith(PREVIEW_PREFIX)).map((k) => caches.delete(k))
    ))
    .then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then((clients) => clients.forEach((c) => c.navigate(c.url).catch(() => null)))
    .catch(() => null)
));

/* مفيش اعتراض لطلبات: كل حاجة بتروح للشبكة زي أي صفحة عادية. */
self.addEventListener('fetch', () => {});
