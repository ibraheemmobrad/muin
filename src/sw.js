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
