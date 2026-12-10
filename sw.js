/* عامل الخدمة لرابط التطبيق المستقل: يحفظ التطبيق على الجهاز فيعمل دون إنترنت، ويجلب كل إصدار جديد وحده.
   يملؤه build.js: معرّف البناء (يتغير بتغيّر التطبيق فيُعرف أن في الرابط إصدارًا جديدًا) وقائمة الأيقونات. */
const V='2026.12.10-1b8cc5d1ff',C='muin-'+V,FILES=['./index.html','./manifest.webmanifest'].concat(["./icons/favicon-32.png","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png"]);
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('muin-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;
 if(r.mode==='navigate'){e.respondWith(caches.open(C).then(c=>c.match('./index.html')).then(m=>m||fetch(r)));return}
 e.respondWith(caches.open(C).then(c=>c.match(r,{ignoreSearch:true})).then(m=>m||fetch(r)))});
