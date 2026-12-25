/* عامل الخدمة للرابط المثبت: يحفظ ملفات التطبيق على الجهاز فيعمل دون إنترنت، ويجلب كل إصدار جديد وحده.
   يملؤه البناء (tools/vite-muin.mts): رقم الإصدار، وقائمة الملفات.
   الملفات التي في أسمائها بصمة محتواها (assets/…) لا يتغير محتواها أبدًا، فتؤخذ من المخزن السابق إن وُجدت فيه،
   ولا يُنزَّل في التحديث إلا ما تغيّر. ونسخة الملف الواحد (muin.html) لا تُنزَّل إلا حين تُطلب.
   ويبقى مخزن الإصدار السابق حتى يصل الذي بعده: صفحة ما زالت مفتوحة منه تجد فيه ما تحمّله عند الحاجة (مكتبة أو خط). */
const V = '2026.12.25-fa42783262',
  C = 'muin-' + V,
  FILES = ["./index.html","./manifest.webmanifest","./icons/favicon-32.png","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/icon-maskable-512.png","./assets/UthmanicHafs-v-3.0--MLdU6PK.ttf","./assets/amiri-400-arabic-D0NIBXga.woff2","./assets/amiri-400-latin-Czk41Rjn.woff2","./assets/amiri-700-arabic-D8FrblyB.woff2","./assets/amiri-700-latin-DIjoEGk6.woff2","./assets/amiri-quran-400-arabic-wRcqfVJx.woff2","./assets/amiri-quran-400-latin-w9exIk9i.woff2","./assets/aref-ruqaa-400-arabic-AKnCEuAE.woff2","./assets/aref-ruqaa-400-latin-BaTgTcXa.woff2","./assets/aref-ruqaa-700-arabic-D30apH1C.woff2","./assets/aref-ruqaa-700-latin-DsYZho2f.woff2","./assets/baloo-bhaijaan-2-500-arabic-CRcpK9-Q.woff2","./assets/baloo-bhaijaan-2-500-latin-Dg-XQwW0.woff2","./assets/cairo-400-arabic-CJWMIGCx.woff2","./assets/cairo-400-latin-PfPtmrPZ.woff2","./assets/core-b0111ce6.js","./assets/exam-core-961c07d5.js","./assets/exam-f5dfefff.js","./assets/hafs-4e1b7836.bin","./assets/ibm-plex-sans-arabic-400-arabic-CyU-ddYS.woff2","./assets/ibm-plex-sans-arabic-400-latin-Bo5KPYvw.woff2","./assets/ibm-plex-sans-arabic-600-arabic-0pRdybE_.woff2","./assets/ibm-plex-sans-arabic-600-latin-KrqB56Mw.woff2","./assets/index-C6dwCE7X.css","./assets/index-CN2airyL.js","./assets/jspdf-98ccf17a.js","./assets/jszip-acc7e414.js","./assets/lalezar-400-arabic-D6_F3AeY.woff2","./assets/lalezar-400-latin-CsH8Qv7g.woff2","./assets/libs-b90f2959.js","./assets/marhey-400-arabic-IWMWsMS5.woff2","./assets/marhey-400-latin-DgOTAaxU.woff2","./assets/mp4-b78778e4.js","./assets/noto-naskh-arabic-400-arabic-DIN-4rtF.woff2","./assets/noto-naskh-arabic-400-latin-B_CzjACR.woff2","./assets/plans-6ad4da1b.js","./assets/plans-draw-3bf1cc64.js","./assets/pptx-cd078ca9.js","./assets/quran-d8587e33.js","./assets/readex-pro-400-arabic-DiwT_uOQ.woff2","./assets/readex-pro-400-latin--ekFhJJC.woff2","./assets/reem-kufi-400-arabic-DEc70LOo.woff2","./assets/reem-kufi-400-latin-D4haMHFz.woff2","./assets/release-e8194569.js","./assets/tj-app-ef8c478c.js","./assets/tj-cut-20b0815a.js","./assets/tj-hl-72a1a645.js","./assets/tj-more-5bbf1a31.js","./assets/tj-render-e15a49fa.js","./assets/webm-77874859.js"],
  PORTABLE = "./muin.html",
  PC = 'muin-portable',
  MARK = './__installed__';
const hashed = u => u.includes('/assets/');
const ours = k => k.startsWith('muin-') && k !== PC;

/* ما لا يمنع التثبيت إن تعذّر تنزيله: مكتبات التصدير وحدها. الخطوط شرط (خط المصحف إن غاب عُرض النص بخط بديل). يُعاد جلبها بعد التفعيل وعند أول طلب، فلا يضيع
   إصدار جديد كامل بسبب خط واحد على شبكة ضعيفة */
const optional = u => /\/(jszip|jspdf|pptx|mp4|webm)-[0-9a-f]+\.js$/.test(u);
/* تنزيل بحدّ أقصى للتوازي (الجوال والشبكة الضعيفة)، ومحاولة ثانية لكل ملف */
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}
async function grab(u) {
  let last;
  for (let t = 0; t < 2; t++) {
    try {
      const r = await fetch(new Request(u, { cache: 'reload' }));
      if (!r.ok) throw new Error(u + ' ' + r.status);
      return r;
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

self.addEventListener('install', e => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(C);
      const old = (await caches.keys()).filter(k => ours(k) && k !== C);
      await pool(FILES, 6, async u => {
        if (hashed(u))
          for (const k of old) {
            const m = await (await caches.open(k)).match(u);
            if (m) return c.put(u, m);
          }
        try {
          return await c.put(u, await grab(u));
        } catch (err) {
          if (!optional(u)) throw err;
        }
      });
      await c.put(MARK, new Response(String(Date.now())));
      await self.skipWaiting();
    })()
  );
});

/* يكمل ما تعذّر في التثبيت (الخطوط والمكتبات) دون أن ينتظره أحد */
async function complete() {
  const c = await caches.open(C);
  const missing = [];
  for (const u of FILES) if (!(await c.match(u))) missing.push(u);
  await pool(missing, 3, async u => {
    try {
      await c.put(u, await grab(u));
    } catch (err) {
      /* يُعاد عند أول طلب */
    }
  });
}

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
      complete().catch(() => {});
    })()
  );
});

/* الصفحة تسأل عن الإصدار الذي يعمل (لشاشة «عن التطبيق» والتحقق) */
self.addEventListener('message', e => {
  /* الصفحة عادت إلى المقدمة: يكمل ما لم يكتمل من المكتبات */
  if (e.data && e.data.type === 'complete') e.waitUntil(complete().catch(() => {}));
  if (e.data && e.data.type === 'version' && e.source) e.source.postMessage({ type: 'version', v: V });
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
      .then(
        m =>
          m ||
          fetch(r).then(res => {
            if (res.ok && hashed(u.pathname)) {
              const copy = res.clone();
              e.waitUntil(caches.open(C).then(c => c.put(r, copy)));
            }
            return res;
          })
      )
  );
});
