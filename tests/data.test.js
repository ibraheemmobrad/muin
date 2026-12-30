// اختبارات طبقة البيانات (src/data): نقل بيانات الإصدار السابق، والفشل والامتلاء، والنوافذ المتعددة، والنسخ الاحتياطي
// تشغيل: npm run build && node tests/data.test.js        (على الرابط المثبت: APP=site node tests/data.test.js)
// «الإصدار السابق» هو الملف الواحد muin.html المنشور قبل طبقة البيانات، من تاريخ فرع gh-pages (OLD_REV):
// يُفتح في الأصل نفسه، فتُصنع به بيانات حقيقية كما يصنعها المعلّم، ثم يُفتح الإصدار الجديد عليها.
const { sure } = require('./lib');
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const { APP, FILE, ORIGIN, external, results: resFile } = require('./lib');
const ROOT = path.resolve(__dirname, '..'),
  FX = path.join(__dirname, '.fixtures', 'data');
fs.rmSync(FX, { recursive: true, force: true });
fs.mkdirSync(FX, { recursive: true });
const OLD_REV = '57998cf';
let OLDHTML = null;
try {
  OLDHTML = execFileSync('git', ['show', OLD_REV + ':muin.html'], {
    cwd: ROOT,
    maxBuffer: 64e6,
    stdio: ['ignore', 'pipe', 'ignore']
  });
} catch (e) {}
// والإصدار الذي بعده (طبقة البيانات، قبل «تصاميمي»): فيه تصميم واحد في muin-v1 وmuin-design-v1
const PREV_REV = 'e79f4a8';
let PREVHTML = null;
try {
  PREVHTML = execFileSync('git', ['show', PREV_REV + ':muin.html'], {
    cwd: ROOT,
    maxBuffer: 64e6,
    stdio: ['ignore', 'pipe', 'ignore']
  });
} catch (e) {}
const BLANK_HTML = '<!doctype html><meta charset="utf-8"><title>نافذة</title>';
const SITE = APP === 'site',
  OLD = SITE ? ORIGIN + '/old/muin.html' : 'file://' + path.join(FX, 'old.html'),
  BLANK = SITE ? ORIGIN + '/blank.html' : 'file://' + path.join(FX, 'blank.html'),
  PREV = SITE ? ORIGIN + '/prev/muin.html' : 'file://' + path.join(FX, 'prev.html');
if (!SITE) {
  fs.writeFileSync(path.join(FX, 'blank.html'), BLANK_HTML);
  if (OLDHTML) fs.writeFileSync(path.join(FX, 'old.html'), OLDHTML);
  if (PREVHTML) fs.writeFileSync(path.join(FX, 'prev.html'), PREVHTML);
}
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    const m = String((e && e.message) || e);
    results.push(m.startsWith('SKIP:') ? ['⚠️', name, m.slice(5)] : ['❌', name, m.split('\n')[0].slice(0, 500)]);
  } finally {
    for (const c of browser.contexts()) await c.close().catch(() => {});
  }
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) {
    v = await fn();
    if (v) return v;
    await sleep(120);
  }
  throw new Error('انتهت المهلة: ' + what + (v !== undefined ? ' — ' + JSON.stringify(v) : ''));
}
const needOld = () => {
  if (!OLDHTML)
    throw new Error('SKIP:الإصدار السابق غير موجود في هذه النسخة من المستودع (' + OLD_REV + ' في gh-pages)');
};
// تسجيلان صوتيان قصيران (WAV)
function wav(sec, freq, rate = 8000) {
  const n = Math.round(sec * rate),
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((i * 2 * Math.PI * freq) / rate) * 12000), 44 + i * 2);
  return b;
}
const W1 = wav(0.6, 440).toString('base64'),
  W2 = wav(0.4, 660).toString('base64');

/* ---------- النوافذ ---------- */
// كل إعلان يُقال للمعلّم يُسجَّل في __ann
const REC = `window.__ann=[];addEventListener('DOMContentLoaded',()=>{const s=document.getElementById('status');if(s)new MutationObserver(()=>{if(s.textContent)__ann.push(s.textContent)}).observe(s,{childList:true,characterData:true,subtree:true})})`;
async function context(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 }, acceptDownloads: true, ...o });
  await ctx.route(
    u => external(u),
    r => r.abort()
  );
  if (SITE) {
    await ctx.route(BLANK, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: BLANK_HTML }));
    if (OLDHTML)
      await ctx.route(OLD, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: OLDHTML }));
    if (PREVHTML)
      await ctx.route(PREV, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: PREVHTML }));
  }
  return ctx;
}
const ready = p => p.waitForSelector('body[data-ready]', { timeout: 60000 });
async function open(ctx, o = {}) {
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.addInitScript(REC);
  if (o.init) await p.addInitScript(o.init);
  await p.goto(o.url || FILE);
  if (o.url !== BLANK) await ready(p);
  return p;
}
const old = ctx => (needOld(), open(ctx, { url: OLD }));
const prev = ctx => {
  if (!PREVHTML)
    throw new Error(
      'SKIP:الإصدار السابق لـ«تصاميمي» غير موجود في هذه النسخة من المستودع (' + PREV_REV + ' في gh-pages)'
    );
  return open(ctx, { url: PREV });
};
const NOTE =
  'تصميمك السابق صار في «التصاميم والكتب» من «الاستوديو»، ومعه كل تصميم جديد تبدؤه. واسمك واسم حلقتك صارا في «هويتي»، فيظهران في كل تصاميمك.';
// تُغلق نافذة الإصدار السابق: ما تحفظه عند الإغلاق يصل النوافذ الأخرى بعد لحظة (لا يفتح أحد التطبيق في أقل منها)
const shut = async p => {
  await p.close();
  await sleep(400);
};
const ann = p => p.evaluate(() => window.__ann || []);
async function heard(p, re, ms = 15000) {
  let a = [];
  try {
    return await until(
      async () => {
        a = await ann(p);
        return a.find(x => re.test(x));
      },
      ms,
      ''
    );
  } catch (e) {
    throw new Error('لم يُعلَن ' + re + ' — آخر الإعلانات: ' + JSON.stringify(a.slice(-3)));
  }
}
const said = async (p, re) => (await ann(p)).filter(x => re.test(x));
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const mode = p => p.evaluate(() => Store.mode);
// localStorage كما هو، ومحتوى القاعدة نفسها (لا من ذاكرة التطبيق)
const lsAll = p =>
  p.evaluate(() => {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      o[k] = localStorage.getItem(k);
    }
    return o;
  });
const appKeys = o => Object.fromEntries(Object.entries(o).filter(([k]) => /^(muin-|ts-)/.test(k)));
const raw = p =>
  p.evaluate(
    () =>
      new Promise((ok, no) => {
        const q = indexedDB.open('tajweed-studio');
        q.onerror = () => no(String(q.error));
        q.onsuccess = async () => {
          const db = q.result,
            names = [...db.objectStoreNames],
            out = { v: db.version, stores: names.sort(), kv: {}, meta: {}, media: {} };
          const rd = s =>
            new Promise(r => {
              if (!names.includes(s)) return r();
              const t = db.transaction(s),
                st = t.objectStore(s),
                ks = st.getAllKeys(),
                vs = st.getAll();
              t.oncomplete = () => {
                ks.result.forEach((k, i) => (out[s][k] = vs.result[i]));
                r();
              };
              t.onerror = () => r();
            });
          await rd('kv');
          await rd('meta');
          await rd('media');
          for (const k of Object.keys(out.media)) {
            const m = out.media[k];
            if (!m || !m.blob) {
              out.media[k] = null;
              continue;
            }
            const u = new Uint8Array(await m.blob.arrayBuffer());
            let h = 0;
            for (const x of u) h = (h * 31 + x) >>> 0;
            out.media[k] = { size: u.length, h, name: m.name, type: m.blob.type };
          }
          db.close();
          ok(out);
        };
      })
  );
// بصمة data URL (الشعار والتوقيع في الإصدار السابق)
const urlHash = (p, u) =>
  p.evaluate(u => {
    const b = atob(u.split(',')[1]);
    let h = 0;
    for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) >>> 0;
    return { size: b.length, h };
  }, u);
// ما في المخزن من نصوص (بعد أن يُحفظ كل شيء)
const kvOf = p =>
  p.evaluate(async () => {
    await Store.flush();
    return Object.fromEntries(
      Store.keys()
        .sort()
        .map(k => [k, Store.get(k)])
    );
  });
const plansN = p =>
  p.evaluate(() => {
    const x = JSON.parse(Store.get('muin-plans') || '{"list":[]}');
    return x.list.length;
  });
const mkPlan = (p, por) =>
  p.evaluate(async por => {
    const r = await Plans.create({ type: 'madd', portion: por, u: 'auto', halves: 'less', ms: 'auto', segs: '' });
    if (!r) throw new Error('لم تُنشأ الخطة');
    if (Plans.flush) Plans.flush();
    return true;
  }, por);

/* ---------- بيانات حقيقية من الإصدار السابق ---------- */
// درس بتسجيل (ودرس ثانٍ بتسجيل آخر)، وخطة، واختبار، والشعار والتوقيع، واسمك واسم حلقتك، والمظهر الداكن
const makeOld = (p, o = {}) =>
  p.evaluate(
    async ([w1, w2, o]) => {
      const wav = b => new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'audio/wav' });
      const png = (w, h, c1) =>
        new Promise(r => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          g.fillStyle = c1;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#fff';
          g.fillRect(4, 4, w / 2, h / 2);
          c.toBlob(r, 'image/png');
        });
      lesson.name = 'الإظهار الحلقي';
      lesson.slides[0].vals.title = 'الإظهار الحلقي';
      if ((await attach(lesson.slides[0], wav(w1), 'تلاوة الشيخ.wav')) !== true)
        throw new Error('لم يُرفق التسجيل في الإصدار السابق');
      save();
      if (o.lessons > 1) {
        switchTo(
          normalize({
            v: 1,
            id: uid(),
            name: 'الإدغام بغنة',
            world: 'buds',
            palette: 'sky',
            slides: [newSlide('غلاف الدرس', { title: 'الإدغام بغنة', sub: '' })]
          })
        );
        if ((await attach(lesson.slides[0], wav(w2), 'تلاوة ٢.wav')) !== true) throw new Error('التسجيل الثاني');
        save();
      }
      if (o.plan !== false) {
        if (
          !(await Plans.create({ type: 'madd', portion: 'الحزب ٥١', u: 'auto', halves: 'less', ms: 'auto', segs: '' }))
        )
          throw new Error('الخطة');
        Plans.flush();
      }
      if (o.exam) {
        const r = await Exams.create('اختبار الحزب ٥٣، ٥ أسئلة');
        if (!r || r.error) throw new Error('الاختبار: ' + (r && r.error));
        Exams.flush();
      }
      if (o.ident) {
        await Ident.setImg('logo', new File([await png(120, 80, '#2a6')], 'شعار الحلقة.png', { type: 'image/png' }));
        await Ident.setImg('sig', new File([await png(200, 60, '#123')], 'توقيعي.png', { type: 'image/png' }));
      }
      if (o.design) {
        for (const [id, v] of [
          ['signer', 'أبو عبد الله'],
          ['org', 'حلقة الفجر']
        ]) {
          const e = document.getElementById(id);
          e.value = v;
          e.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const d = document.querySelector('input[name=apptheme][value=dark]');
        d.checked = true;
        d.dispatchEvent(new Event('change', { bubbles: true }));
      }
      await new Promise(r => setTimeout(r, 900));
      return true;
    },
    [W1, W2, o]
  );
// أداة تُفشل الكتابة في القاعدة: put على مخزن بعينه يرمي (امتلاء، أو منع)، أو يغيّر القيمة (نقل لا يطابق الأصل)
// ما يكتبه النقل في مخزن النصوص (قبل أن يجهز التطبيق وتحفظ أقسامه ما تحفظه عند البدء)
const MOVED = `(()=>{const put=IDBObjectStore.prototype.put;window.__moved={};IDBObjectStore.prototype.put=function(v,k){if(this.name==='kv'&&!window.Store)window.__moved[k]=v;return put.call(this,v,k)}})()`;
const BREAK = `(()=>{const P=IDBObjectStore.prototype,put=P.put;window.__brk=window.__brk||{};
 P.put=function(v,k){const b=window.__brk,on=b.when?b.when():true;if(on&&b.store===this.name){if(b.full)throw new DOMException('quota','QuotaExceededError');if(b.deny)throw new DOMException('denied','UnknownError');if(b.alter===k)v=v+' '}return put.call(this,v,k)}})()`;

(async () => {
  browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required'
    ]
  });

  // ---------- ١. نقل بيانات الإصدار السابق ----------
  await T(
    '1.1 بيانات حقيقية من الإصدار السابق تُنقل كلها حرفًا حرفًا: الدروس بتسجيلاتها، والخطة، والاختبار، والشعار والتوقيع صورتين، والتصميم والمظهر، ويُقال ذلك مرة واحدة، وتبقى النسخة القديمة',
    async () => {
      const ctx = await context();
      const o = await old(ctx);
      await makeOld(o, { lessons: 2, exam: 1, ident: 1, design: 1 });
      noErr(o);
      const rawOld = await raw(o);
      await shut(o);
      const bl = await open(ctx, { url: BLANK }),
        before = await lsAll(bl);
      await bl.close();
      const app = appKeys(before);
      ok(
        app['muin-id-logo'] &&
          app['muin-id-sig'] &&
          /أبو عبد الله/.test(app['muin-v1'] || '') &&
          app['muin-apptheme'] === 'dark',
        'لم يصنع الإصدار السابق البيانات ' + Object.keys(app)
      );
      eq(rawOld.v, 1, 'قاعدة الإصدار السابق');
      const auds = Object.keys(rawOld.media);
      eq(auds.length, 2, 'تسجيلات الإصدار السابق');
      const p = await open(ctx, { init: MOVED });
      const m = await heard(p, /^نُقلت بياناتك/);
      eq(
        m,
        'نُقلت بياناتك إلى مخزن التطبيق الجديد على هذا الجهاز: درسان، وخطة واحدة، واختبار واحد، والهوية، والتصميم. وبقيت نسختها القديمة احتياطًا ٣٠ يومًا. ' +
          NOTE,
        'الإعلان'
      );
      eq(await mode(p), 'idb', 'الوضع');
      const r = await p.evaluate(() => ({
        moved: __data.moved,
        lib: lib.list.map(l => l.name).sort(),
        theme: document.documentElement.dataset.theme,
        signer: document.getElementById('signer').value,
        org: document.getElementById('org').value,
        exams: Exams.load().list.length
      }));
      eq(
        r.moved,
        { lessons: 2, plans: 1, exams: 1, identity: true, design: true, keys: Object.keys(app).length },
        'ما نُقل'
      );
      eq(r.lib, ['الإدغام بغنة', 'الإظهار الحلقي'], 'الدروس');
      await until(() => p.evaluate(() => Ident.has('logo') && Ident.has('sig')), 5000, 'الشعار والتوقيع لا يظهران');
      eq(r.theme, 'dark', 'المظهر');
      eq([r.signer, r.org], ['أبو عبد الله', 'حلقة الفجر'], 'التصميم');
      eq(r.exams, 1, 'الاختبارات');
      eq(await plansN(p), 1, 'الخطط');
      /* القاعدة نفسها: كل نص كما كان حرفًا حرفًا، والصورتان ملفان ببايتاتهما، والتسجيلات في مكانها لم تُنسخ */
      const db = await raw(p);
      eq(db.v, 2, 'إصدار القاعدة');
      eq(db.stores, ['kv', 'media', 'meta'], 'المخازن');
      const text = Object.fromEntries(Object.entries(app).filter(([k]) => !/^muin-id-(logo|sig)$/.test(k))),
        wrote = await p.evaluate(() => window.__moved);
      eq(Object.keys(wrote).sort(), Object.keys(text).sort(), 'ما كتبه النقل');
      for (const [k, v] of Object.entries(text)) ok(wrote[k] === v, 'تغيّر ' + k);
      for (const k of Object.keys(text)) ok(k in db.kv, 'ليس في القاعدة: ' + k);
      for (const [k, id] of [
        ['muin-id-logo', 'ident-logo'],
        ['muin-id-sig', 'ident-sig']
      ]) {
        const a = await urlHash(p, app[k]),
          b = db.media[id];
        ok(
          b && b.size === a.size && b.h === a.h && b.type === 'image/png',
          'الصورة ' + id + ' ' + JSON.stringify([a, b])
        );
      }
      for (const id of auds) eq(db.media[id], rawOld.media[id], 'التسجيل ' + id);
      ok(
        db.meta.moved && db.meta.moved.keys === Object.keys(app).length && db.meta.schema === 1,
        'حالة النقل ' + JSON.stringify(db.meta.moved && db.meta.moved.keys)
      );
      const lsAfter = await lsAll(p),
        la = appKeys(lsAfter);
      eq(
        Object.keys({ ...app, ...la })
          .filter(k => app[k] !== la[k])
          .map(k => k + ': ' + String(app[k]).slice(0, 60) + ' → ' + String(la[k]).slice(0, 60)),
        [],
        'تغيّرت النسخة القديمة في localStorage'
      );
      ok(/"v":1/.test(lsAfter['muin.store'] || ''), 'علامة النقل');
      /* يُسمع التسجيل من المخزن الجديد */
      ok(
        await p.evaluate(async ids => {
          for (const id of ids) {
            const m = await Media.get(id);
            if (!m || !m.blob || !m.blob.size) return false;
          }
          return true;
        }, auds),
        'التسجيلات لا تُقرأ'
      );
      /* الفتح الثاني: لا نقل ولا إعلان، والبيانات نفسها */
      await p.reload();
      await ready(p);
      await sleep(1200);
      eq(await said(p, /نُقلت|تعذّر|تنبيه/), [], 'إعلان في الفتح الثاني');
      eq(await p.evaluate(() => [Store.mode, !!__data.moved, lib.list.length]), ['idb', false, 2]);
      /* تعديل بعد النقل يُحفظ في المخزن الجديد (الاسم في «هويتي»)، والنسخة القديمة لا تُمس */
      await p.evaluate(() => App.go('d-content'));
      await p.fill('#signer', 'اسم بعد النقل');
      await sleep(700);
      await p.evaluate(() => Store.flush());
      ok(/اسم بعد النقل/.test((await raw(p)).kv['muin-id']), 'لم يُحفظ التعديل في المخزن');
      ok(/أبو عبد الله/.test((await lsAll(p))['muin-v1']), 'تغيّرت النسخة القديمة');
      noErr(p);
    }
  );

  await T('1.2 درس من الإصدار الأقدم (ts-lesson-v1 وحده) يُنقل ويصير درسًا في القائمة', async () => {
    const ctx = await context();
    const b = await open(ctx, { url: BLANK });
    await b.evaluate(() =>
      localStorage.setItem(
        'ts-lesson-v1',
        JSON.stringify({
          v: 1,
          name: 'درس قديم جدًا',
          world: 'youth',
          palette: 'sky',
          slides: [{ layout: 'غلاف الدرس', vals: { title: 'عنوان قديم' } }]
        })
      )
    );
    const p = await open(ctx);
    eq(
      await heard(p, /^نُقلت/),
      'نُقلت بياناتك إلى مخزن التطبيق الجديد على هذا الجهاز: درس واحد. وبقيت نسختها القديمة احتياطًا ٣٠ يومًا.'
    );
    eq(await p.evaluate(() => [lib.list.length, lesson.name, lesson.slides[0].vals.title]), [
      1,
      'درس قديم جدًا',
      'عنوان قديم'
    ]);
    ok((await raw(p)).kv['ts-lesson-v1'], 'لم يُنقل');
    noErr(p);
  });

  await T('1.3 أول فتح دون بيانات سابقة: لا إعلان نقل، والتطبيق يحفظ في المخزن الجديد', async () => {
    const ctx = await context();
    const p = await open(ctx);
    await sleep(1200);
    eq(await said(p, /نُقلت|تعذّر|تنبيه/), []);
    eq(await mode(p), 'idb');
    const db = await raw(p);
    ok(db.meta.moved && db.meta.moved.keys === 0, 'حالة النقل');
    await mkPlan(p, 'الحزب ٢');
    await p.evaluate(() => Store.flush());
    ok((await raw(p)).kv['muin-plans'], 'لم تُحفظ الخطة');
    eq(
      Object.keys(appKeys(await lsAll(p))).filter(k => k !== 'muin-apptheme'),
      [],
      'كُتب في localStorage'
    );
    noErr(p);
  });

  await T(
    '1.4 تعذّر النقل (امتلاء): يعمل التطبيق كما كان ولا يضيع شيء، ويُقال ذلك، ثم يُنقل في الفتح التالي ومعه ما عُدِّل بينهما',
    async () => {
      const ctx = await context();
      const o = await old(ctx);
      await makeOld(o, {});
      await shut(o);
      const init = BREAK + `;window.__brk={store:'kv',full:true,when:()=>!localStorage.getItem('test.ok')}`;
      const p = await open(ctx, { init });
      eq(
        await heard(p, /^تعذّر نقل/),
        'تعذّر نقل بياناتك إلى مخزن التطبيق الجديد، فبقي التطبيق يحفظ كما كان ولم يضع شيء. سأحاول النقل مرة أخرى حين تفتح التطبيق.'
      );
      eq(await mode(p), 'local');
      eq(await p.evaluate(() => lib.list.length), 1, 'الدرس');
      eq(await plansN(p), 1, 'الخطة');
      const db = await raw(p);
      eq([Object.keys(db.kv).length, !!db.meta.moved], [0, false], 'بقي شيء من النقل في القاعدة');
      await mkPlan(p, 'الحزب ٥٢');
      eq(JSON.parse((await lsAll(p))['muin-plans']).list.length, 2, 'لم يُحفظ التعديل كما كان');
      await p.evaluate(() => localStorage.setItem('test.ok', '1'));
      await p.reload();
      await ready(p);
      ok(/خطتان/.test(await heard(p, /^نُقلت/)), 'الإعلان');
      eq(await mode(p), 'idb');
      eq(JSON.parse((await raw(p)).kv['muin-plans']).list.length, 2, 'ما عُدِّل قبل النقل');
      noErr(p);
    }
  );

  await T('1.5 نقل لا يطابق الأصل حرفًا حرفًا يُلغى كله (لا نصوص ولا صور في القاعدة)، ويعمل التطبيق كما كان', async () => {
    const ctx = await context();
    const o = await old(ctx);
    await makeOld(o, { ident: 1 });
    await shut(o);
    const p = await open(ctx, {
      init: BREAK + `;window.__brk={store:'kv',alter:'muin-plans',when:()=>!localStorage.getItem('test.ok')}`
    });
    await heard(p, /^تعذّر نقل/);
    eq(await mode(p), 'local');
    const db = await raw(p);
    eq(
      [Object.keys(db.kv).length, !!db.meta.moved, !!db.media['ident-logo'], !!db.media['ident-sig']],
      [0, false, false, false],
      'بقي شيء من النقل'
    );
    ok(await p.evaluate(() => Ident.has('logo')), 'الشعار لا يظهر');
    await p.evaluate(() => localStorage.setItem('test.ok', '1'));
    await p.reload();
    await ready(p);
    await heard(p, /^نُقلت/);
    const d2 = await raw(p);
    ok(d2.meta.moved && d2.media['ident-logo'] && d2.kv['muin-plans'], 'لم يُنقل في المرة التالية');
    noErr(p);
  });

  await T(
    '1.6 نافذتان تُفتحان معًا على بيانات قديمة: تنقل إحداهما فقط، وتُعلن هي وحدها، وكلتاهما على البيانات نفسها',
    async () => {
      const ctx = await context();
      const o = await old(ctx);
      await makeOld(o, {});
      await shut(o);
      const [a, b] = await Promise.all([open(ctx), open(ctx)]);
      await sleep(1500);
      const n = (await said(a, /^نُقلت/)).length + (await said(b, /^نُقلت/)).length;
      eq(n, 1, 'عدد إعلانات النقل');
      eq([await mode(a), await mode(b)], ['idb', 'idb']);
      eq(await kvOf(a), await kvOf(b), 'البيانات في النافذتين');
      noErr(a);
      noErr(b);
    }
  );

  await T(
    '1.7 تصميم من الإصدار السابق (طبقة البيانات) يصير في «تصاميمي» كما كان: المحتوى والنمط وتعديل العنصر والرسم نفسه بكسلًا بكسلًا، والاسمان في «هويتي»، ويُقال ذلك مرة واحدة، ويبقى الأصل',
    async () => {
      const ctx = await context();
      const o = await prev(ctx);
      const before = await o.evaluate(async () => {
        const set = (id, v) => {
            const e = document.getElementById(id);
            e.value = v;
            e.dispatchEvent(new Event('input', { bubbles: true }));
          },
          pick = s => {
            const e = document.querySelector(s);
            e.checked = true;
            e.dispatchEvent(new Event('change', { bubbles: true }));
          };
        pick('input[name=type][value=card]');
        set('title', 'بطاقة الإتقان');
        set('names', 'سعد\nخالد');
        set('body', 'أحسنت في حفظ جزء عمّ');
        set('signer', 'أبو عبد الله');
        set('org', 'حلقة الفجر');
        pick('input[name=style][value=heritage]');
        const s = document.getElementById('elSel');
        s.value = 'name';
        s.dispatchEvent(new Event('input', { bubbles: true }));
        s.dispatchEvent(new Event('change', { bubbles: true }));
        document.querySelector('[data-op=bigger]').click();
        await new Promise(r => setTimeout(r, 1800));
        const c = document.querySelector('#gal canvas');
        return {
          v1: Store.get('muin-v1'),
          d1: Store.get('muin-design-v1'),
          png: c && c.toDataURL(),
          n: document.querySelectorAll('#gal canvas').length
        };
      });
      const v1 = JSON.parse(before.v1),
        d1 = JSON.parse(before.d1);
      ok(
        v1.type === 'card' &&
          v1.title === 'بطاقة الإتقان' &&
          v1.signer === 'أبو عبد الله' &&
          d1.style === 'heritage' &&
          d1.ov.card.name.s === 1.1 &&
          before.n === 2,
        'لم يصنع الإصدار السابق التصميم ' + before.v1 + ' ' + before.d1
      );
      noErr(o);
      await shut(o);
      const p = await open(ctx);
      eq(await heard(p, /تصميمك السابق/), NOTE, 'الإعلان');
      const r = await p.evaluate(() => {
        const d = Designs.cur;
        return {
          n: Designs.list.length,
          id: d.id,
          type: d.type,
          f: d.f,
          style: d.look.style,
          s: d.look.ov.card.name.s,
          ident: [Ident.name(), Ident.org()],
          v1: Store.get('muin-v1'),
          d1: Store.get('muin-design-v1'),
          png: document.querySelector('#gal canvas').toDataURL(),
          cv: document.querySelectorAll('#gal canvas').length
        };
      });
      ok(r.n === 1 && /^old/.test(r.id) && r.type === 'card', 'التصميم ' + JSON.stringify([r.n, r.id, r.type]));
      eq([r.f.title, r.f.names, r.f.body, r.f.date], [v1.title, v1.names, v1.body, v1.date], 'المحتوى');
      eq([r.style, r.s], ['heritage', 1.1], 'الشكل');
      eq(r.ident, ['أبو عبد الله', 'حلقة الفجر'], 'الاسمان');
      eq([r.v1, r.d1], [before.v1, before.d1], 'تغيّر الأصل');
      eq(r.cv, 2, 'بطاقتان');
      ok(r.png === before.png, 'الرسم ليس كما كان في الإصدار السابق');
      await p.reload();
      await ready(p);
      await sleep(1200);
      eq(await said(p, /تصميمك السابق|نُقلت/), [], 'إعلان في الفتح الثاني');
      eq(await p.evaluate(() => [Designs.list.length, Designs.cur.id]), [1, r.id], 'نُقل مرة أخرى');
      noErr(p);
    }
  );

  // ---------- ٢. نافذة بإصدار أقدم ----------
  await T(
    '2.1 نافذة بالإصدار السابق مفتوحة: يُقال ذلك، ويحفظ التطبيق كما كان، وينتظر التسجيل حتى تُغلق، ثم يكتمل التحديث وحده ومعه ما عُدِّل',
    async () => {
      const ctx = await context();
      const o = await old(ctx);
      await makeOld(o, {});
      const p = await open(ctx);
      eq(
        await heard(p, /أقدم/),
        'التطبيق مفتوح في نافذة أخرى بإصدار أقدم. أغلقها ليكتمل التحديث، وحتى ذلك يحفظ التطبيق هنا كما كان.'
      );
      eq(await mode(p), 'local');
      eq(await plansN(p), 1, 'الخطة من الإصدار السابق');
      await mkPlan(p, 'الحزب ٥٢');
      eq(JSON.parse((await lsAll(p))['muin-plans']).list.length, 2, 'لم يُحفظ كما كان');
      /* تسجيل يُحفظ وهي مفتوحة: ينتظر، ثم يُحفظ حين تُغلق */
      await p.evaluate(() => {
        window.__put = Media.put('test-clip', {
          blob: new Blob([new Uint8Array(500)], { type: 'audio/wav' }),
          name: 'م',
          type: 'audio/wav'
        }).then(
          () => 'ok',
          e => 'err:' + e.reason
        );
      });
      await sleep(600);
      await shut(o);
      eq(await p.evaluate(() => window.__put), 'ok', 'التسجيل');
      const m = await heard(p, /^نُقلت/);
      ok(/خطتان/.test(m), m);
      eq(await mode(p), 'idb', 'لم ينتقل إلى المخزن الجديد');
      const db = await raw(p);
      eq(db.v, 2);
      eq(JSON.parse(db.kv['muin-plans']).list.length, 2, 'الخطتان في المخزن');
      ok(db.media['test-clip'] && db.media['test-clip'].size === 500, 'التسجيل في المخزن');
      await mkPlan(p, 'الحزب ٥٣');
      await p.evaluate(() => Store.flush());
      eq(JSON.parse((await raw(p)).kv['muin-plans']).list.length, 3, 'بعد الانتقال');
      eq(JSON.parse((await lsAll(p))['muin-plans']).list.length, 2, 'كُتب في النسخة القديمة');
      noErr(p);
    }
  );

  await T(
    '2.2 تُحدَّث النافذة القديمة نفسها إلى الإصدار الجديد والأخرى تنتظر: نقل واحد، والنافذتان على المخزن الجديد معًا، وما عُدِّل في المنتظرة لا يضيع',
    async () => {
      const ctx = await context();
      const a = await old(ctx);
      await makeOld(a, {});
      const b = await open(ctx);
      await heard(b, /أقدم/);
      await mkPlan(b, 'الحزب ٥٢');
      await a.goto(FILE);
      await ready(a);
      await until(async () => (await mode(b)) === 'idb', 10000, 'النافذة المنتظرة');
      await sleep(800);
      const all = [...(await said(a, /^نُقلت/)), ...(await said(b, /^نُقلت/))];
      eq(all.length, 1, 'عدد إعلانات النقل');
      ok(/خطتان/.test(all[0]), all[0]);
      eq([await mode(a), await plansN(a), await plansN(b)], ['idb', 2, 2]);
      await mkPlan(b, 'الحزب ٥٣');
      await until(async () => (await plansN(a)) === 3, 5000, 'لم يصل التعديل إلى النافذة الأخرى');
      noErr(a);
      noErr(b);
    }
  );

  await T(
    '2.3 حُدّث التطبيق في نافذة أخرى (إصدار أحدث): يُحفظ ما عُدِّل أولًا، ثم يُقال إن هذه النافذة لن تحفظ، ويفتح الإصدار الحالي القاعدة الأحدث بعدها',
    async () => {
      const ctx = await context();
      const p = await open(ctx);
      await mkPlan(p, 'الحزب ٢');
      await p.evaluate(() => Store.set('muin-test', 'قبل التحديث'));
      const w = await open(ctx, { url: BLANK });
      const v = await w.evaluate(
        () =>
          new Promise((ok, no) => {
            const q = indexedDB.open('tajweed-studio', 3);
            q.onupgradeneeded = () => {};
            q.onsuccess = () => {
              const db = q.result,
                g = db.transaction('kv').objectStore('kv').get('muin-test');
              g.onsuccess = () => {
                db.close();
                ok(g.result);
              };
            };
            q.onerror = () => no(String(q.error));
          })
      );
      eq(v, 'قبل التحديث', 'لم يُحفظ ما عُدِّل قبل التحديث');
      eq(
        await heard(p, /حُدّث التطبيق/),
        'تنبيه: حُدّث التطبيق في نافذة أخرى، فلن يُحفظ ما تعدّله في هذه النافذة. أغلقها وافتح التطبيق من جديد.'
      );
      eq(await mode(p), 'memory');
      await p.reload();
      await ready(p);
      await sleep(800);
      eq(await mode(p), 'idb', 'القاعدة الأحدث لا تُفتح');
      eq(await p.evaluate(() => Store.get('muin-test')), 'قبل التحديث');
      eq(await plansN(p), 1);
      noErr(p);
    }
  );

  await T(
    '2.4 فُتح الإصدار السابق بعد النقل وعُدّل فيه: يُقال ذلك مرة واحدة مع طريقة استرجاعه، والنسخة الاحتياطية منه تُستعاد هنا فيصل ما عُدِّل',
    async () => {
      const ctx = await context();
      let o = await old(ctx);
      await makeOld(o, {});
      await shut(o);
      let p = await open(ctx);
      await heard(p, /^نُقلت/);
      await mkPlan(p, 'الحزب ٤٠');
      await p.evaluate(() => Store.flush());
      await p.close();
      o = await old(ctx);
      await mkPlan(o, 'الحزب ٦٠');
      const [d] = await Promise.all([
        o.waitForEvent('download', { timeout: 60000 }),
        o.evaluate(() => {
          App.go('s-backup');
          document.getElementById('bkSave').click();
        })
      ]);
      const f = path.join(FX, 'from-old.zip');
      await d.saveAs(f);
      await shut(o);
      p = await open(ctx);
      const m = await heard(p, /نسخة أقدم/);
      ok(
        /^تنبيه: فُتحت على هذا الجهاز نسخة أقدم من التطبيق بعد تحديثه، وما يُعدَّل فيها لا يصل إلى هنا\..*«استعد مع الإبقاء على دروسي الحالية»\.$/.test(
          m
        ),
        m
      );
      eq(await plansN(p), 2, 'تغيّر المخزن');
      await p.reload();
      await ready(p);
      await sleep(1000);
      eq(await said(p, /نسخة أقدم/), [], 'أُعيد التنبيه');
      await p.evaluate(() => App.go('s-backup'));
      await p.setInputFiles('#bkFile', f);
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      await Promise.all([
        p.waitForEvent('framenavigated', { predicate: fr => fr === p.mainFrame(), timeout: 60000 }),
        p
          .click('#bkMerge')
          .then(() => p.waitForSelector('#s-ask[open]', { timeout: 5000 }))
          .then(() =>
            p.evaluate(() => {
              window.__old = true;
              document.getElementById('s-askYes').click();
            })
          )
          .then(() => p.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
      ]);
      await ready(p);
      eq(await plansN(p), 3, 'لم تصل خطة الإصدار السابق');
      noErr(p);
    }
  );

  // ---------- ٣. النوافذ المتعددة ----------
  await T(
    '3.1 نافذتان معًا: ما يُعدَّل في إحداهما يظهر في الأخرى، ولا تكتب إحداهما فوق الأخرى (الخطط والدرس)',
    async () => {
      const ctx = await context();
      const a = await open(ctx),
        b = await open(ctx);
      await mkPlan(a, 'الحزب ١');
      await until(async () => (await plansN(b)) === 1, 5000, 'الخطة الأولى في النافذة الثانية');
      await mkPlan(b, 'الحزب ٢');
      await until(async () => (await plansN(a)) === 2, 5000, 'الخطة الثانية في الأولى');
      const id = await a.evaluate(() => lesson.id);
      eq(await b.evaluate(() => lesson.id), id, 'الدرس المفتوح');
      await a.evaluate(() => {
        lesson.slides[0].vals.title = 'من النافذة الأولى';
        save();
      });
      await until(
        async () => (await b.evaluate(() => lesson.slides[0].vals.title)) === 'من النافذة الأولى',
        5000,
        'عنوان الدرس في الثانية'
      );
      await b.evaluate(() => {
        lesson.slides[1].vals.title = 'من النافذة الثانية';
        save();
      });
      await until(
        async () => (await a.evaluate(() => lesson.slides[1].vals.title)) === 'من النافذة الثانية',
        5000,
        'في الأولى'
      );
      await a.evaluate(() => Store.flush());
      await b.evaluate(() => Store.flush());
      const db = await raw(a);
      eq(JSON.parse(db.kv['muin-plans']).list.length, 2, 'الخطتان');
      const L = JSON.parse(db.kv['ts-lesson-' + id]);
      eq([L.slides[0].vals.title, L.slides[1].vals.title], ['من النافذة الأولى', 'من النافذة الثانية'], 'الدرس');
      await a.reload();
      await ready(a);
      eq(await plansN(a), 2);
      noErr(a);
      noErr(b);
    }
  );

  await T('3.2 نافذة فاتها تعديل (كانت في الخلفية) تلحق به حين تعود', async () => {
    const ctx = await context();
    const a = await open(ctx),
      b = await open(ctx);
    await b.evaluate(() => {
      window.__chg = [];
      Store.on(c => __chg.push(...c.keys));
    });
    await a.evaluate(
      () =>
        new Promise(ok => {
          const q = indexedDB.open('tajweed-studio');
          q.onsuccess = () => {
            const t = q.result.transaction(['kv', 'meta'], 'readwrite');
            t.objectStore('kv').put('من غير رسالة', 'muin-test');
            t.objectStore('meta').put(Date.now() + 0.25, 'rev');
            t.oncomplete = () => {
              q.result.close();
              ok();
            };
          };
        })
    );
    await sleep(300);
    eq(await b.evaluate(() => Store.get('muin-test')), null, 'وصل قبل أن تعود');
    await b.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await until(async () => (await b.evaluate(() => Store.get('muin-test'))) === 'من غير رسالة', 5000, 'لم تلحق');
    ok((await b.evaluate(() => __chg)).includes('muin-test'), 'لم يُبلَّغ القسم');
    noErr(b);
  });

  // ---------- ٤. التسجيلات والوسائط ----------
  await T(
    '4.1 تعذّر حفظ تسجيل من الميكروفون (امتلاء): يُقال السبب، ولا يُشار إليه في الشريحة، ثم يُحفظ حين تتوفر المساحة',
    async () => {
      const ctx = await context();
      const p = await open(ctx, { init: BREAK + `;window.__brk={store:'media'}` });
      const rec = async () => {
        await p.evaluate(() => App.reveal(document.getElementById('t-recBtn')));
        await p.click('#t-recBtn');
        await heard(p, /بدأ التسجيل/);
        await sleep(1300);
        await p.evaluate(() => (window.__ann.length = 0));
        await p.click('#t-recBtn');
        return heard(p, /التسجيل/, 20000);
      };
      const before = Object.keys((await raw(p)).media).length;
      await p.evaluate(() => (window.__brk.full = true));
      const a0 = await p.evaluate(() => JSON.stringify(lesson.slides[cur].audio || null));
      eq(
        await rec(),
        'تعذّر حفظ التسجيل: مساحة الحفظ في الجهاز ممتلئة. احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
      );
      eq(await p.evaluate(() => JSON.stringify(lesson.slides[cur].audio || null)), a0, 'أُشير إلى تسجيل لم يُحفظ');
      eq(Object.keys((await raw(p)).media).length, before, 'في القاعدة');
      await p.evaluate(() => (window.__brk.full = false));
      ok(/^حُفظ التسجيل، مدته/.test(await rec()), 'لم يُحفظ بعدها');
      const id = await p.evaluate(() => lesson.slides[cur].audio.id);
      ok(id !== (JSON.parse(a0) || {}).id, 'التسجيل نفسه');
      ok((await raw(p)).media[id], 'التسجيل ليس في القاعدة');
      noErr(p);
    }
  );

  await T('4.2 حذف درس يحذف معه تسجيلاته التي لا يشير إليها غيره، في معاملة واحدة مع الدرس وفهرس الدروس', async () => {
    const ctx = await context();
    const p = await open(ctx);
    const ids = await p.evaluate(
      async ([w1, w2]) => {
        const wav = b => new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], { type: 'audio/wav' });
        if ((await attach(lesson.slides[0], wav(w1), 'أ.wav')) !== true) throw new Error('أ');
        save();
        const a = lesson.slides[0].audio.id,
          L1 = lesson.id;
        document.getElementById('t-dupLesson').click();
        if ((await attach(lesson.slides[1], wav(w2), 'ب.wav')) !== true) throw new Error('ب');
        save();
        await Store.flush();
        return { a, b: lesson.slides[1].audio.id, L1, L2: lesson.id };
      },
      [W1, W2]
    );
    ok(ids.L1 !== ids.L2 && ids.a !== ids.b, ids);
    let db = await raw(p);
    ok(db.media[ids.a] && db.media[ids.b] && db.kv['ts-lesson-' + ids.L2], 'قبل الحذف');
    await p.evaluate(() => {
      const b = document.getElementById('t-delLesson');
      b.click();
      document.getElementById('s-askYes').click();
    });
    await heard(p, /^حُذف الدرس/);
    await p.evaluate(() => Store.flush());
    db = await raw(p);
    ok(!db.media[ids.b], 'بقي تسجيل الدرس المحذوف');
    ok(db.media[ids.a], 'حُذف تسجيل يشير إليه درس آخر');
    ok(!db.kv['ts-lesson-' + ids.L2], 'بقي الدرس');
    eq(
      JSON.parse(db.kv['ts-lessons-v2']).list.map(m => m.id),
      [ids.L1],
      'الفهرس'
    );
    await p.evaluate(() => {
      window.__ann.length = 0;
      const b = document.getElementById('t-delLesson');
      b.click();
      document.getElementById('s-askYes').click();
    });
    await heard(p, /^حُذف الدرس «/);
    await p.evaluate(() => Store.flush());
    ok(!(await raw(p)).media[ids.a], 'بقي تسجيل الدرس الأخير');
    noErr(p);
  });

  // ---------- ٥. الإغلاق المفاجئ ----------
  await T('5.1 آخر تعديل قبل إغلاق النافذة مباشرة يُحفظ', async () => {
    const ctx = await context();
    let p = await open(ctx);
    await mkPlan(p, 'الحزب ٣');
    await p.evaluate(() => {
      Store.set('muin-test', 'آخر تعديل');
    });
    await p.close();
    p = await open(ctx);
    eq(await p.evaluate(() => Store.get('muin-test')), 'آخر تعديل');
    eq(await plansN(p), 1);
    noErr(p);
  });

  await T(
    '5.2 تعديل لم تكتمل كتابته حين أُغلقت الصفحة: يُكمَل في الفتح التالي من نسخة الطوارئ، ونسخة طوارئ أقدم من المخزن تُترك',
    async () => {
      const ctx = await context();
      let p = await open(ctx, {
        init: `(()=>{const T=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(s,m){if(window.__noWrite&&m==='readwrite')throw new DOMException('stop','UnknownError');return T.apply(this,arguments)}})()`
      });
      await p.evaluate(() => {
        window.__noWrite = true;
        Store.set('muin-test', 'من نسخة الطوارئ');
      });
      await sleep(200);
      await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
      const j = JSON.parse((await lsAll(p))['muin.journal'] || 'null');
      ok(j && j.kv && j.kv['muin-test'] === 'من نسخة الطوارئ', 'لم تُكتب نسخة الطوارئ');
      await p.close();
      p = await open(ctx);
      eq(await p.evaluate(() => Store.get('muin-test')), 'من نسخة الطوارئ', 'لم يُكمَل');
      await p.evaluate(() => Store.flush());
      eq((await raw(p)).kv['muin-test'], 'من نسخة الطوارئ');
      ok(!(await lsAll(p))['muin.journal'], 'بقيت نسخة الطوارئ');
      await p.evaluate(() =>
        localStorage.setItem('muin.journal', JSON.stringify({ t: 1, kv: { 'muin-test': 'قديم' } }))
      );
      await p.reload();
      await ready(p);
      eq(await p.evaluate(() => Store.get('muin-test')), 'من نسخة الطوارئ', 'طُبّقت نسخة أقدم');
      ok(!(await lsAll(p))['muin.journal'], 'بقيت');
      noErr(p);
    }
  );

  // ---------- ٦. الاستعادة والمساحة وما لا يُحفظ ----------
  await T('6.1 الاستعادة معاملة واحدة: إن تعذّر حفظ جزء منها لم يتغير شيء، ويُقال ذلك', async () => {
    const ctx = await context();
    const p = await open(ctx, { init: BREAK + `;window.__brk={store:'kv'}` });
    await mkPlan(p, 'الحزب ١');
    await p.evaluate(() => App.go('s-backup'));
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#bkSave')]);
    const f = path.join(FX, 'atomic.zip');
    await d.saveAs(f);
    await mkPlan(p, 'الحزب ٢');
    const before = JSON.stringify(await kvOf(p)),
      db0 = JSON.stringify((await raw(p)).kv);
    await p.evaluate(() => Object.assign(window.__brk, { when: () => !!window.__restoring, full: true }));
    await p.evaluate(() => App.go('s-backup'));
    await p.setInputFiles('#bkFile', f);
    await p.waitForSelector('#bkInfo', { state: 'visible' });
    await p.click('#bkReplace');
    await sure(p);
    const m = await heard(p, /^تعذّرت الاستعادة/);
    eq(
      m,
      'تعذّرت الاستعادة، ولم يتغير شيء من بياناتك. مساحة الحفظ في الجهاز ممتلئة. احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
    );
    eq(JSON.stringify(await kvOf(p)), before, 'تغيّرت الذاكرة');
    eq(JSON.stringify((await raw(p)).kv), db0, 'تغيّرت القاعدة');
    eq(await plansN(p), 2);
    noErr(p);
  });

  await T('6.2 بعد ٣٠ يومًا تُحذف النسخة القديمة من localStorage، إلا المظهر وما عدّلته نسخة أقدم بعد النقل', async () => {
    const ctx = await context();
    const o = await old(ctx);
    await makeOld(o, { design: 1 });
    await shut(o);
    let p = await open(ctx);
    await heard(p, /^نُقلت/);
    await p.evaluate(
      () =>
        new Promise(ok => {
          const q = indexedDB.open('tajweed-studio');
          q.onsuccess = () => {
            const t = q.result.transaction('meta', 'readwrite'),
              s = t.objectStore('meta'),
              g = s.get('moved');
            g.onsuccess = () => {
              s.put(Object.assign(g.result, { t: Date.now() - 31 * 864e5 }), 'moved');
            };
            t.oncomplete = () => {
              q.result.close();
              ok();
            };
          };
        })
    );
    await p.evaluate(() => localStorage.setItem('muin-plan-zz', '{"من":"نسخة أقدم"}'));
    await p.reload();
    await ready(p);
    await heard(p, /نسخة أقدم/);
    await until(async () => Object.keys(appKeys(await lsAll(p))).length <= 2, 8000, 'لم تُحذف النسخة القديمة');
    eq(Object.keys(appKeys(await lsAll(p))).sort(), ['muin-apptheme', 'muin-plan-zz']);
    ok((await lsAll(p))['muin.store'], 'حُذفت علامة النقل');
    eq(await plansN(p), 1, 'تغيّر المخزن');
    ok((await raw(p)).meta.moved.pruned, 'حالة الحذف');
    await p.reload();
    await ready(p);
    await sleep(1000);
    eq(await said(p, /نسخة أقدم|نُقلت/), [], 'إعلان بعد الحذف');
    noErr(p);
  });

  await T('6.3 متصفح يمنع كل تخزين: يُقال ذلك مرة عند الفتح، ويعمل التطبيق، وتُرفض الاستعادة بسببها', async () => {
    const ctx = await context();
    const p = await open(ctx, {
      init: `Object.defineProperty(window,'indexedDB',{get(){return undefined}});Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}})`
    });
    eq(
      await heard(p, /^تنبيه/),
      'تنبيه: هذا المتصفح لا يسمح للتطبيق بحفظ عملك، فيبقى حتى تغلق الصفحة فقط. نزّل ما تصنعه أو احفظ نسخة احتياطية قبل الإغلاق.'
    );
    eq(await mode(p), 'memory');
    await mkPlan(p, 'الحزب ٤');
    eq(await plansN(p), 1, 'لا يعمل التطبيق');
    await sleep(500);
    eq((await said(p, /^تنبيه: هذا المتصفح/)).length, 1, 'تكرر التنبيه');
    await p.evaluate(() => App.go('s-backup'));
    ok(/لا يسمح للتطبيق بالحفظ/.test(await p.textContent('#bkText')), 'العداد');
    noErr(p);
  });

  await T('6.4 تعذّر فتح المخزن بعد النقل: لا يُعمل بالنسخة القديمة، ويُقال إن ما يُعدَّل لن يُحفظ', async () => {
    const ctx = await context();
    const b = await open(ctx, { url: BLANK });
    await b.evaluate(() => {
      localStorage.setItem('muin.store', '{"t":1,"v":1}');
      localStorage.setItem('muin-plans', '{"cur":null,"list":[]}');
    });
    const p = await open(ctx, {
      init: `IDBFactory.prototype.open=function(){const r={};setTimeout(()=>{r.error=new DOMException('x','UnknownError');r.onerror&&r.onerror({preventDefault(){}})},20);return r}`
    });
    eq(
      await heard(p, /^تنبيه/),
      'تنبيه: تعذّر فتح مخزن بيانات التطبيق، فلن يُحفظ ما تعدّله الآن، وقد لا تظهر آخر تعديلاتك. أغلق التطبيق وافتحه من جديد.'
    );
    eq(await mode(p), 'memory');
    await mkPlan(p, 'الحزب ٥');
    eq(JSON.parse((await lsAll(p))['muin-plans']).list.length, 0, 'كُتب في النسخة القديمة');
    noErr(p);
  });

  await T(
    '7.1 نص JSON تالف لا يُمحى بصمت: تُحفظ منه نسخة قبل أن يُكتب فوقه، ويُقال ذلك مرة، وتدخل النسخة الاحتياطية',
    async () => {
      const ctx = await context();
      const p = await open(ctx);
      await p.evaluate(async () => {
        Store.set('muin-sard', '{"v":1,"students":[{"id":"a"');
        await Store.flush();
      });
      await p.reload();
      await ready(p);
      await p.evaluate(() => {
        Store.set('muin-sard', JSON.stringify({ v: 1, students: [] }), 'مجالس السرد');
        Store.set('muin-sard', JSON.stringify({ v: 1, students: [], upd: 2 }), 'مجالس السرد');
      });
      await heard(p, /نص تالف/);
      const o = await p.evaluate(async () => {
        await Store.flush();
        return {
          q: Store.get('muin-corrupt-muin-sard'),
          cur: Store.get('muin-sard'),
          keys: Store.keys().filter(k => /^muin-corrupt-/.test(k))
        };
      });
      eq(o.q, '{"v":1,"students":[{"id":"a"', 'النسخة');
      ok(JSON.parse(o.cur).upd === 2, 'الجديد لم يُحفظ');
      eq(o.keys, ['muin-corrupt-muin-sard']);
      eq((await said(p, /نص تالف/)).length, 1, 'تكرر الإعلان');
      const r = await raw(p);
      eq(r.kv['muin-corrupt-muin-sard'], '{"v":1,"students":[{"id":"a"', 'في القاعدة');
      await p.evaluate(() => {
        Store.set('muin-apptheme', 'dark');
        Store.set('muin-apptheme', 'light');
        Store.set('muin-sard', JSON.stringify({ v: 1, students: [], upd: 3 }), 'x');
      });
      eq(
        await p.evaluate(() => Store.keys().filter(k => /^muin-corrupt-/.test(k))),
        ['muin-corrupt-muin-sard'],
        'نسخ زائدة'
      );
      noErr(p);
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length,
    skip = results.filter(r => r[0] === '⚠️').length;
  const md =
    `# نتائج اختبارات طبقة البيانات${SITE ? ' (الرابط المثبت)' : ''}\n\nنجح ${pass} وفشل ${fail}${skip ? ` وتُرك ${skip}` : ''} — المدة ${Math.round((Date.now() - t0) / 1000)} ثانية\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(resFile('data'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
