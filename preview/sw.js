const C='ghiras-preview-v60';
const F=['index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','notify.png','adhan.mp3','fonts/ScheherazadeNew-Regular.ttf','data/quran.8bda348c.json','data/tafsir.8bda348c.json','hifz-review.js','hifz-board.js','hifz-backup.js'];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(C).then(c=>Promise.all(F.map(u=>c.add(u).catch(()=>null)))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ghiras-preview-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const nav=e.request.mode==='navigate';
  e.respondWith(caches.open(C).then(c=>{
    const key=nav?'index.html':e.request;
    return c.match(key,{ignoreSearch:true}).then(r=>r||c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request).then(res=>{
      if(res&&res.ok&&res.type==='basic'){const cp=res.clone();c.put(e.request,cp).catch(()=>{})}
      return res;
    }).catch(()=>nav?c.match('index.html'):null))
  }))
});
