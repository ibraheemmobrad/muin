/* عامل الخدمة للرابط المثبت: يحفظ ملفات التطبيق على الجهاز فيعمل دون إنترنت، ويجلب كل إصدار جديد وحده.
   يملؤه البناء (tools/vite-muin.mts): رقم الإصدار، وقائمة الملفات.
   الملفات التي في أسمائها بصمة محتواها (assets/…) لا يتغير محتواها أبدًا، فتؤخذ من المخزن السابق إن وُجدت فيه،
   ولا يُنزَّل في التحديث إلا ما تغيّر. ونسخة الملف الواحد (muin.html) لا تُنزَّل إلا حين تُطلب.
   ويبقى مخزن الإصدار السابق حتى يصل الذي بعده: صفحة ما زالت مفتوحة منه تجد فيه ما تحمّله عند الحاجة (مكتبة أو خط). */
const V = '__BUILD__',
  C = 'muin-' + V,
  FILES = __FILES__,
  PORTABLE = __PORTABLE__,
  PC = 'muin-portable',
  MARK = './__installed__';
const hashed = u => u.includes('/assets/');
const ours = k => k.startsWith('muin-') && k !== PC;

self.addEventListener('install', e => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(C);
      const old = (await caches.keys()).filter(k => ours(k) && k !== C);
      await Promise.all(
        FILES.map(async u => {
          if (hashed(u))
            for (const k of old) {
              const m = await (await caches.open(k)).match(u);
              if (m) return c.put(u, m);
            }
          const r = await fetch(new Request(u, { cache: 'reload' }));
          if (!r.ok) throw new Error(u + ' ' + r.status);
          return c.put(u, r);
        })
      );
      await c.put(MARK, new Response(String(Date.now())));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(k => ours(k) && k !== C);
      const when = await Promise.all(
        old.map(async k => {
          const m = await (await caches.open(k)).match(MARK);
          return m ? Number(await m.text()) || 0 : 0;
        })
      );
      const keep = old[when.indexOf(Math.max(...when))];
      await Promise.all(old.filter(k => k !== keep).map(k => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(
      caches
        .open(C)
        .then(c => c.match('./index.html'))
        .then(m => m || fetch(r))
    );
    return;
  }
  /* نسخة الملف الواحد: من الإنترنت إن أمكن لتكون الأحدث، وإلا فآخر نسخة نُزّلت */
  if (u.href === new URL(PORTABLE, location.href).href) {
    e.respondWith(
      fetch(r)
        .then(async res => {
          if (res.ok) await (await caches.open(PC)).put(PORTABLE, res.clone());
          return res;
        })
        .catch(async () => (await (await caches.open(PC)).match(PORTABLE)) || Response.error())
    );
    return;
  }
  e.respondWith(
    caches
      .open(C)
      .then(c => c.match(r, { ignoreSearch: true }))
      .then(m => m || caches.match(r, { ignoreSearch: true }))
      .then(m => m || fetch(r))
  );
});
