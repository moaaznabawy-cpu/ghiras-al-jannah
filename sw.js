const C='ghiras-v25';
const AC='ghiras-audio-v1';
const DC='ghiras-data-8bda348c';
const F=['./','index.html','hifz-review.js','hifz-board.js','hifz-backup.js','adhan.mp3','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==AC&&x!==DC&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.hostname==='cdn.islamic.network'){
  e.respondWith(caches.open(AC).then(async c=>{const hit=await c.match(req,{ignoreSearch:true});if(hit)return hit;
   const res=await fetch(req);if(res&&(res.ok||res.type==='opaque'))c.put(req,res.clone());return res}).catch(()=>caches.match(req)));
  return}
 if(url.origin===location.origin&&url.pathname.indexOf('/data/')>=0){
  e.respondWith(caches.open(DC).then(async c=>{const hit=await c.match(req,{ignoreSearch:true});if(hit)return hit;
   const res=await fetch(req);if(res&&res.ok)c.put(req,res.clone());return res}).catch(()=>caches.match(req)));
  return}
 e.respondWith(caches.open(C).then(c=>c.match(req,{ignoreSearch:true})).then(r=>r||fetch(req)))});
