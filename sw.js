const C='ghiras-v44';
const AC='ghiras-audio-v2';
const DC='ghiras-data-2f8f6423';
const TMC='tilawa-models';   /* كاش محرك التسميع - التطبيق ما يمسحهوش */
const ORC='ghiras-ort-v1';    /* ملفات تشغيل onnxruntime بس (١٤ ميجا) - مش الموديلات */
const F=['./','index.html','fonts/KFGQPC Hafs V30.ttf','hifz-review.js','hifz-board.js','hifz-backup.js','tasmee-ui.js','tasmee/tasmee.js','adhan.mp3','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(async k=>{
 const updated=k.some(x=>/^ghiras-v\d+$/.test(x)&&x!==C);
 await Promise.all(k.filter(x=>x!==AC&&x!==DC&&x!==C&&x!==TMC&&x!==ORC).map(x=>caches.delete(x)));
 if(updated){
  const c=await caches.open('ghiras-meta-v1');
  await c.put(new Request(new URL('update-pending',self.registration.scope)),new Response('1'));
 }
}).then(()=>self.clients.claim())));
function audioKey(req){const h=new Headers(req.headers);h.delete('range');return new Request(req,{headers:h})}
async function audioResponse(req){
 const c=await caches.open(AC),key=audioKey(req),range=req.headers.get('range');
 let full=await c.match(key,{ignoreSearch:true});
 if(!full){
  full=await fetch(new Request(req,{headers:key.headers,cache:'no-store'}));
  if(full&&(full.status===200||full.type==='opaque'))try{await c.put(key,full.clone())}catch(e){}
 }
 if(!full||!range||full.type==='opaque'||full.status!==200)return full;
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m)return full;
 const body=await full.arrayBuffer(),size=body.byteLength;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]?(m[2]?Math.min(size-1,Number(m[2])):size-1):size-1;
 if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
 const headers=new Headers(full.headers);headers.delete('Content-Encoding');headers.set('Accept-Ranges','bytes');headers.set('Content-Range','bytes '+start+'-'+end+'/'+size);headers.set('Content-Length',String(end-start+1));
 return new Response(body.slice(start,end+1),{status:206,statusText:'Partial Content',headers});
}
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.hostname==='cdn.islamic.network'){
  e.respondWith(audioResponse(req).catch(()=>caches.match(audioKey(req),{ignoreSearch:true}).then(r=>r||Response.error())));
  return}
 /* ملفات تشغيل onnxruntime: كاش صغير وثابت (١٤ ميجا) - بنخزنه عشان يشتغل أوفلاين بضمان.
    الموديلات نفسها (٤٠ ميجا) لسه بره السيرفس وركر: المحرك بيدير كاشه في tilawa-models. */
 if(url.origin===location.origin&&url.pathname.indexOf('/tasmee/runtime/ort/')>=0){
  e.respondWith(caches.open(ORC).then(async c=>{const hit=await c.match(req,{ignoreSearch:true});if(hit)return hit;
   const res=await fetch(req);if(res&&res.ok)try{await c.put(req,res.clone())}catch(err){}return res}).catch(()=>caches.match(req)));
  return}
 /* باقي ملفات التسميع: المحرك بيدير كاشه بنفسه (tilawa-models) - السيرفس وركر مايتدخلش فيها خالص */
 if(url.origin===location.origin&&url.pathname.indexOf('/tasmee/')>=0) return;
 if(url.origin===location.origin&&url.pathname.indexOf('/data/')>=0){
  e.respondWith(caches.open(DC).then(async c=>{const hit=await c.match(req,{ignoreSearch:true});if(hit)return hit;
   const res=await fetch(req);if(res&&res.ok)c.put(req,res.clone());return res}).catch(()=>caches.match(req)));
  return}
 e.respondWith(caches.open(C).then(c=>c.match(req,{ignoreSearch:true})).then(r=>r||fetch(req)))});
