/* عامل الخدمة للرابط المثبت: يحفظ ملفات التطبيق على الجهاز فيعمل دون إنترنت، ويجلب كل إصدار جديد وحده.
   يملؤه البناء (tools/vite-muin.mts): رقم الإصدار، وقائمة الملفات.
   الملفات التي في أسمائها بصمة محتواها (assets/…) لا يتغير محتواها أبدًا، فتؤخذ من المخزن السابق إن وُجدت فيه،
   ولا يُنزَّل في التحديث إلا ما تغيّر. ونسخة الملف الواحد (muin.html) لا تُنزَّل إلا حين تُطلب.
   ويبقى مخزن الإصدار السابق حتى يصل الذي بعده: صفحة ما زالت مفتوحة منه تجد فيه ما تحمّله عند الحاجة (مكتبة أو خط). */
const V = '2026.12.11-ee67c7d34c',
  C = 'muin-' + V,
  FILES = ["./index.html","./manifest.webmanifest","./icons/favicon-32.png","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png","./assets/UthmanicHafs-v-3.0--MLdU6PK.ttf","./assets/amiri-400-arabic-D0NIBXga.woff2","./assets/amiri-400-latin-Czk41Rjn.woff2","./assets/amiri-700-arabic-D8FrblyB.woff2","./assets/amiri-700-latin-DIjoEGk6.woff2","./assets/amiri-quran-400-arabic-wRcqfVJx.woff2","./assets/amiri-quran-400-latin-w9exIk9i.woff2","./assets/aref-ruqaa-400-arabic-AKnCEuAE.woff2","./assets/aref-ruqaa-400-latin-BaTgTcXa.woff2","./assets/aref-ruqaa-700-arabic-D30apH1C.woff2","./assets/aref-ruqaa-700-latin-DsYZho2f.woff2","./assets/baloo-bhaijaan-2-500-arabic-CRcpK9-Q.woff2","./assets/baloo-bhaijaan-2-500-latin-Dg-XQwW0.woff2","./assets/cairo-400-arabic-CJWMIGCx.woff2","./assets/cairo-400-latin-PfPtmrPZ.woff2","./assets/core-c6ecef1d.js","./assets/exam-ba0caf87.js","./assets/exam-core-06dbe984.js","./assets/hafs-4e1b7836.bin","./assets/ibm-plex-sans-arabic-400-arabic-CyU-ddYS.woff2","./assets/ibm-plex-sans-arabic-400-latin-Bo5KPYvw.woff2","./assets/ibm-plex-sans-arabic-600-arabic-0pRdybE_.woff2","./assets/ibm-plex-sans-arabic-600-latin-KrqB56Mw.woff2","./assets/index-B2Dcqgt_.js","./assets/index-C3mhVu2G.css","./assets/jspdf-98ccf17a.js","./assets/jszip-acc7e414.js","./assets/lalezar-400-arabic-D6_F3AeY.woff2","./assets/lalezar-400-latin-CsH8Qv7g.woff2","./assets/libs-121b3281.js","./assets/marhey-400-arabic-IWMWsMS5.woff2","./assets/marhey-400-latin-DgOTAaxU.woff2","./assets/mp4-b78778e4.js","./assets/muin-d8d8d332.js","./assets/noto-naskh-arabic-400-arabic-DIN-4rtF.woff2","./assets/noto-naskh-arabic-400-latin-B_CzjACR.woff2","./assets/plans-8b2ce8e4.js","./assets/plans-core-09c3b97a.js","./assets/plans-draw-edab0149.js","./assets/pptx-cd078ca9.js","./assets/quran-d8587e33.js","./assets/readex-pro-400-arabic-DiwT_uOQ.woff2","./assets/readex-pro-400-latin--ekFhJJC.woff2","./assets/reem-kufi-400-arabic-DEc70LOo.woff2","./assets/reem-kufi-400-latin-D4haMHFz.woff2","./assets/release-8c9ef62f.js","./assets/tj-app-1c3a0433.js","./assets/tj-hl-72a1a645.js","./assets/tj-more-1165ecdf.js","./assets/tj-render-e79170dd.js","./assets/webm-77874859.js"],
  PORTABLE = "./muin.html",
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
