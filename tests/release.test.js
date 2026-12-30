// اختبارات الإصدار الأول: النسخ الاحتياطي والاستعادة، و«كيف أبدأ» والدرس النموذجي، و«عن التطبيق»، والتطبيق المستقل القابل للتثبيت
// تشغيل: npm run build && node tests/release.test.js
const { sure, FILE, ORIGIN } = require('./lib');
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  http = require('http');
const ROOT = path.resolve(__dirname, '..'),
  SITE = path.join(ROOT, 'site');
const JSZip = require(path.join(ROOT, 'node_modules', 'jszip'));
const FX = path.join(__dirname, '.fixtures', 'release');
fs.rmSync(FX, { recursive: true, force: true });
fs.mkdirSync(FX, { recursive: true });
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 400)
    ]);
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
    await sleep(150);
  }
  throw new Error('انتهت المهلة: ' + what + (v !== undefined ? ' — ' + JSON.stringify(v) : ''));
}
const ready = p => p.waitForSelector('body[data-ready]', { timeout: 60000 });
async function page(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.net = [];
  if (o.noIdb)
    await p.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', {
        get() {
          return undefined;
        }
      });
    });
  if (o.init) await p.addInitScript(o.init);
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(/.*/, r => {
    const u = r.request().url();
    if (u.startsWith(ORIGIN) || /^(data|blob):/.test(u)) return r.continue();
    p.net.push(u);
    r.abort();
  });
  await p.goto(FILE);
  await ready(p);
  return p;
}
const close = p =>
  p
    .context()
    .close()
    .catch(() => {});
const cur = p => p.evaluate(() => App.current());
const go = (p, s) => p.evaluate(s => App.go(s), s);
const more = p => p.click('.tabbar button[data-tab=more]');
async function said(p, re, ms = 10000) {
  let t = '';
  try {
    return await until(
      async () => {
        t = (await p.textContent('#status')) || '';
        return re.test(t) && t;
      },
      ms,
      ''
    );
  } catch (e) {
    throw new Error('الإعلان لم يطابق ' + re + ' — «' + t + '»');
  }
}
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
// ما في مخزن البيانات: النصوص ومعرّفات الوسائط
const snap = p =>
  p.evaluate(async () => {
    await Store.flush();
    const o = Store.keys().map(k => [k, Store.get(k)]);
    return JSON.stringify({ kv: o.sort((a, b) => (a[0] < b[0] ? -1 : 1)), media: (await Media.keys()).sort() });
  });
async function seed(p, kv) {
  await p.evaluate(kv => {
    for (const [k, v] of Object.entries(kv)) v == null ? Store.remove(k) : Store.set(k, v);
    return Store.flush();
  }, kv);
  await p.reload();
  await ready(p);
}
// الشعار في مخزن الوسائط نصًّا (data URL) للمقارنة
const logoOf = p =>
  p.evaluate(async () => {
    const m = await Media.get('ident-logo');
    return m && m.blob
      ? await new Promise(r => {
          const f = new FileReader();
          f.onload = () => r(f.result);
          f.readAsDataURL(m.blob);
        })
      : null;
  });
// تسجيل صوتي قصير (WAV) وبصمته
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
const W1 = wav(0.6, 440),
  W2 = wav(0.4, 660),
  W3 = wav(0.5, 330);
const hash = u8 => {
  let h = 0;
  for (const x of u8) h = (h * 31 + x) >>> 0;
  return h;
};
const media = (p, id) =>
  p.evaluate(async id => {
    const m = await DB.get(id);
    if (!m || !m.blob) return null;
    const b = new Uint8Array(await m.blob.arrayBuffer());
    let h = 0;
    for (const x of b) h = (h * 31 + x) >>> 0;
    return { size: b.length, h, name: m.name, type: m.type };
  }, id);
const addAudio = (p, buf, name) =>
  p.evaluate(
    async ([b64, name]) => {
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const ok = await attach(lesson.slides[0], new Blob([bin], { type: 'audio/wav' }), name);
      save();
      return ok ? lesson.slides[0].audio.id : null;
    },
    [buf.toString('base64'), name]
  );
const mkLesson = (p, id, name, title) =>
  p.evaluate(
    ([id, name, title]) =>
      JSON.stringify(
        normalize({
          v: 1,
          id,
          name,
          world: 'buds',
          palette: 'sky',
          slides: [newSlide('غلاف الدرس', { title, sub: '' })]
        })
      ),
    [id, name, title]
  );
let fN = 0;
async function download(p, sel) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click(sel)]);
  const f = path.join(FX, ++fN + '-' + d.suggestedFilename());
  await d.saveAs(f);
  return { name: d.suggestedFilename(), f };
}
async function backupNow(p) {
  await go(p, 's-backup');
  return download(p, '#bkSave');
}
const readZip = f => JSZip.loadAsync(fs.readFileSync(f));
async function mkZip(files) {
  const z = new JSZip();
  for (const [k, v] of Object.entries(files)) z.file(k, v);
  const f = path.join(FX, ++fN + '-made.zip');
  fs.writeFileSync(f, await z.generateAsync({ type: 'nodebuffer' }));
  return f;
}
const META = o =>
  JSON.stringify(
    Object.assign(
      {
        app: 'muin',
        kind: 'backup',
        v: 1,
        created: Date.now() - 2 * 3600e3,
        ver: 'test',
        lessons: 0,
        media: 0,
        names: []
      },
      o || {}
    )
  );
async function pick(p, f) {
  await go(p, 's-backup');
  await hush(p);
  await p.setInputFiles('#bkFile', f);
}
async function reloadBy(p, sel) {
  await Promise.all([
    p.waitForEvent('framenavigated', { predicate: fr => fr === p.mainFrame(), timeout: 60000 }),
    sel === '#bkMerge'
      ? p
          .click(sel)
          .then(() => p.waitForSelector('#s-ask[open]', { timeout: 5000 }))
          .then(() =>
            p.evaluate(() => {
              window.__old = true;
              document.getElementById('s-askYes').click();
            })
          )
          .then(() => p.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
      : p.click(sel)
  ]);
  await ready(p);
}
const SWSRC = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8'),
  BUILD = (SWSRC.match(/const V\s*=\s*'([^']+)'/) || [])[1],
  SWFILES = JSON.parse(SWSRC.match(/FILES\s*=\s*(\[[^\]]*\])/)[1]);
const LEGACY = [
    'libs',
    'core',
    'quran',
    'tj-render',
    'tj-hl',
    'tj-app',
    'tj-more',
    'tj-cut',
    'plans-draw',
    'plans',
    'exam-core',
    'exam',
    'release'
  ],
  LIBG = ['JSZip', 'jspdf', 'PptxGenJS', 'Mp4Muxer', 'WebMMuxer'];
const SITEURL = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(ROOT, 'site.json'), 'utf8')).url || '';
    } catch (e) {
      return '';
    }
  })(),
  SITESHORT = SITEURL.replace(/^https?:\/\//, '').replace(/\/$/, '');

// خادم محلي يقدّم مجلد site/ تحت /muin/ كما في GitHub Pages (ومثله يخزّن الملفات عشر دقائق)
function serve() {
  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.webmanifest': 'application/manifest+json',
    '.png': 'image/png'
  };
  const over = {},
    hits = [],
    socks = new Set();
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (!u.startsWith('/muin/')) {
      r.writeHead(404);
      r.end();
      return;
    }
    const n = u.slice(6) || 'index.html';
    hits.push(n);
    const send = b => {
      r.writeHead(200, {
        'Content-Type': MIME[path.extname(n)] || 'application/octet-stream',
        'Cache-Control': 'max-age=600'
      });
      r.end(b);
    };
    if (over[n] != null) return send(over[n]);
    const f = path.join(SITE, n);
    if (!f.startsWith(SITE + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
      r.writeHead(404);
      r.end();
      return;
    }
    send(fs.readFileSync(f));
  });
  srv.on('connection', s => {
    socks.add(s);
    s.on('close', () => socks.delete(s));
  });
  return new Promise(res =>
    srv.listen(0, '127.0.0.1', () =>
      res({
        base: `http://127.0.0.1:${srv.address().port}/muin/`,
        over,
        hits,
        stop: () =>
          new Promise(d => {
            srv.close(() => d());
            socks.forEach(s => s.destroy());
          })
      })
    )
  );
}
let profN = 0;
async function hosted() {
  const dir = path.join(FX, 'profile-' + ++profN);
  const ctx = await chromium.launchPersistentContext(dir, {
    viewport: { width: 390, height: 844 },
    acceptDownloads: true
  });
  const p = ctx.pages()[0] || (await ctx.newPage());
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.ext = [];
  ctx.on('request', r => {
    const u = r.url();
    if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(u) && !/^(data|blob):/.test(u)) p.ext.push(u);
  });
  return { ctx, p };
}
const swReady = p =>
  p.waitForFunction(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller), null, { timeout: 30000 });

(async () => {
  browser = await chromium.launch();
  // ١) النسخ الاحتياطي والاستعادة
  let BK = null,
    BKID = null,
    LID = null,
    LOGO = null;
  await T('1.1 شاشة النسخ الاحتياطي: تُفتح من «المزيد»، وتذكر عدد الدروس والوسائط وأنه لا نسخة بعد', async () => {
    const p = await page();
    await more(p);
    ok((await p.textContent('#bkSub')) === 'احفظ كل عملك في ملف واحد', await p.textContent('#bkSub'));
    await p.click('#s-more [data-go=s-backup]');
    ok((await cur(p)) === 's-backup', await cur(p));
    ok((await p.textContent('#scrTitle')) === 'النسخ الاحتياطي والبيانات', 'العنوان');
    const t = await p.textContent('#bkStat');
    ok(t === 'عندك درس واحد وتصميم واحد ولا ملفات وسائط. لم تحفظ نسخة احتياطية بعد.', t);
    ok((await p.isVisible('#bkSave')) && (await p.isVisible('#bkPick')), 'الأزرار');
    ok(await p.isHidden('#bkInfo'), 'معلومات الاستعادة ظاهرة');
    ok((await p.getAttribute('#bkFile', 'accept')) === '.zip,application/zip', 'نوع الملف');
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T(
    '1.2 حفظ نسخة احتياطية: ملف واحد فيه الدروس والتسجيلات والهوية والاسم وصوتك الخاص، دون بيانات المواقع الأخرى',
    async () => {
      const p = await page();
      BKID = await addAudio(p, W1, 'تسجيلي.wav');
      ok(BKID, 'لم يُرفق التسجيل');
      LID = await p.evaluate(() => lesson.id);
      LOGO = await p.evaluate(async b64 => {
        const c = document.createElement('canvas');
        c.width = c.height = 8;
        const x = c.getContext('2d');
        x.fillStyle = '#0a0';
        x.fillRect(0, 0, 8, 8);
        const d = c.toDataURL('image/png');
        const lb = Uint8Array.from(atob(d.split(',')[1]), c => c.charCodeAt(0));
        Ident.setText('signer', 'الأستاذ عبد الله');
        await Media.put('ident-logo', {
          blob: new Blob([lb], { type: 'image/png' }),
          name: 'شعار.png',
          type: 'image/png'
        });
        Store.set('muin-id', JSON.stringify({ ...JSON.parse(Store.get('muin-id')), logo: 'شعار.png', wm: 'logo' }));
        const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        await DB.put('fx-ans-t1', {
          blob: new Blob([bin], { type: 'audio/wav' }),
          name: 'أحسنتم.wav',
          type: 'audio/wav'
        });
        const fx = JSON.parse(Store.get('ts-fx') || '{}');
        fx.mine = { ans: { id: 'fx-ans-t1', name: 'أحسنتم.wav' } };
        Store.set('ts-fx', JSON.stringify(fx));
        Store.set('muin-ptpls', '[]');
        Store.set('muin-gen-profiles', '{}');
        Store.set('muin-week-msg', '{"open":"أ","close":"ب"}');
        Store.set('muin-combo-set', '{"near":4,"farAmt":6,"farU":"page"}');
        Store.set('other-site', 'x');
        await Store.flush();
        return d;
      }, W2.toString('base64'));
      await hush(p);
      const r = await backupNow(p);
      BK = r.f;
      ok(/^مُعين المعلّم - نسخة احتياطية \d{4}-\d\d-\d\d\.zip$/.test(r.name), r.name);
      const t = await said(p, /^حُفظت النسخة الاحتياطية/);
      ok(
        /^حُفظت النسخة الاحتياطية: فيها درس واحد وتصميم واحد وملفا وسائط، وحجمها .*ميغابايت\. احتفظ بالملف في بريدك أو في Drive\.$/.test(
          t
        ),
        t
      );
      const z = await readZip(BK),
        meta = JSON.parse(await z.file('backup.json').async('string')),
        st = JSON.parse(await z.file('storage.json').async('string'));
      ok(
        meta.app === 'muin' &&
          meta.kind === 'backup' &&
          meta.v === 1 &&
          meta.lessons === 1 &&
          meta.designs === 1 &&
          meta.media === 2 &&
          meta.ver === BUILD &&
          meta.names.length === 1,
        meta
      );
      for (const k of [
        'ts-lessons-v2',
        'ts-lesson-' + LID,
        'muin-id',
        'muin-id-logo',
        'muin-designs',
        'muin-design-' + JSON.parse(st['muin-designs']).cur,
        'ts-fx',
        'muin-ptpls',
        'muin-gen-profiles',
        'muin-week-msg',
        'muin-combo-set'
      ])
        ok(typeof st[k] === 'string', k + ' ليس في النسخة');
      for (const k of ['other-site', 'muin-bk-first', 'muin-bk-last']) ok(!(k in st), k + ' في النسخة');
      ok(JSON.parse(st['muin-id']).name === 'الأستاذ عبد الله', 'الاسم');
      ok(!('muin-v1' in st), 'تصميم الإصدار السابق في نسخة جهاز جديد');
      const a = await z.file('media/' + BKID).async('uint8array');
      ok(a.length === W1.length && hash(a) === hash(W1), 'بايتات التسجيل');
      ok(JSON.parse(await z.file('media/' + BKID + '.json').async('string')).name === 'تسجيلي.wav', 'اسم التسجيل');
      ok(z.file('media/fx-ans-t1') && z.file('media/fx-ans-t1.json'), 'صوت المؤثر الخاص');
      ok(/لاستعادتها/.test(await z.file('اقرأني.txt').async('string')), 'اقرأني');
      ok(+(await p.evaluate(() => Store.get('muin-bk-last'))) > Date.now() - 60000, 'وقت آخر نسخة');
      ok(/آخر نسخة احتياطية: الآن\.$/.test(await p.textContent('#bkStat')), await p.textContent('#bkStat'));
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T(
    '1.3 الاستعادة على جهاز جديد: يُعرض ويُعلَن ما في النسخة، ثم تعود الدروس والتسجيلات والهوية والاسم وصوتك الخاص',
    async () => {
      ok(BK, 'لا نسخة من الاختبار السابق');
      const p = await page();
      await pick(p, BK);
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      const info = await p.textContent('#bkInfoTxt');
      ok(/^نسخة محفوظة الآن، في .+\. فيها درس واحد وتصميم واحد وملفا وسائط، والهوية\. اختر:/.test(info), info);
      ok((await said(p, /^نسخة محفوظة/)) === info, 'لم يُعلَن الوصف');
      await reloadBy(p, '#bkMerge');
      const msg = await said(p, /^اكتملت الاستعادة/);
      ok(msg === 'اكتملت الاستعادة: أُضيف درس واحد، وأُضيف تصميم واحد، وملفا وسائط.', msg);
      const r = await p.evaluate(
        LID => ({
          has: lib.list.some(m => m.id === LID),
          n: lib.list.length,
          aud: (loadLesson(LID).slides[0].audio || {}).id,
          id: JSON.parse(Store.get('muin-id') || '{}'),
          signer: document.getElementById('signer').value,
          fx: (JSON.parse(Store.get('ts-fx') || '{}').mine || {}).ans,
          msg: Store.get('muin-bk-msg'),
          last: +Store.get('muin-bk-last'),
          logoKey: Store.get('muin-id-logo'),
          shown: Ident.has('logo')
        }),
        LID
      );
      r.logo = await logoOf(p);
      ok(r.has && r.n === 2, 'الدروس ' + JSON.stringify(r));
      eq(await p.evaluate(() => Designs.list.length), 2, 'التصاميم: مثال هذا الجهاز وتصميم النسخة');
      ok(r.aud === BKID, 'التسجيل في الدرس');
      ok(r.logo === LOGO, 'الشعار');
      ok(r.logoKey === null && r.shown, 'الشعار صورة في مخزن الوسائط، ويظهر');
      ok(r.id.logo === 'شعار.png' && r.id.wm === 'logo', r.id);
      ok(r.signer === 'الأستاذ عبد الله', r.signer);
      ok(r.fx && r.fx.id === 'fx-ans-t1', 'صوت المؤثر الخاص');
      ok(r.msg === null, 'رسالة الاستعادة بقيت');
      ok(r.last > Date.now() - 600000, 'وقت آخر نسخة لم يُنقل');
      const m = await media(p, BKID);
      ok(m && m.size === W1.length && m.h === hash(W1) && m.name === 'تسجيلي.wav', 'التسجيل ' + JSON.stringify(m));
      ok(await media(p, 'fx-ans-t1'), 'ملف المؤثر');
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T(
    '1.4 الاستعادة مع الإبقاء: الأحدث من كل درس يبقى، وما ليس في النسخة يبقى، والهوية والاسم يُكمَلان ولا يُستبدلان',
    async () => {
      const p = await page();
      const far = Date.now() + 9e8;
      const L = (id, n, t) => mkLesson(p, id, n, t);
      await seed(p, {
        'ts-lessons-v2': JSON.stringify({
          cur: 'L4',
          list: [
            { id: 'L1', name: 'درس ١', n: 1, world: 'buds', upd: 1000 },
            { id: 'L2', name: 'درس ٢', n: 1, world: 'buds', upd: far },
            { id: 'L4', name: 'درس ٤', n: 1, world: 'buds', upd: 2000 }
          ]
        }),
        'ts-lesson-L1': await L('L1', 'درس ١', 'قديم عندي'),
        'ts-lesson-L2': await L('L2', 'درس ٢', 'أحدث عندي'),
        'ts-lesson-L4': await L('L4', 'درس ٤', 'ليس في النسخة'),
        'muin-id': JSON.stringify({ wm: 'name' }),
        'ts-series': JSON.stringify([{ id: 's1', name: 'سلسلة محلية' }]),
        'muin-v1': JSON.stringify({
          type: 'certificate',
          title: 'عنوان محلي',
          signer: '',
          org: 'حلقة تحفيظ القرآن الكريم'
        }),
        'muin-apptheme': 'dark'
      });
      const bst = {
        'ts-lessons-v2': JSON.stringify({
          cur: 'L1',
          list: [
            { id: 'L1', name: 'درس ١', n: 1, world: 'buds', upd: 5000 },
            { id: 'L2', name: 'درس ٢', n: 1, world: 'buds', upd: 5000 },
            { id: 'L3', name: 'درس ٣', n: 1, world: 'buds', upd: 5000 }
          ]
        }),
        'ts-lesson-L1': await L('L1', 'درس ١', 'أحدث في النسخة'),
        'ts-lesson-L2': await L('L2', 'درس ٢', 'أقدم في النسخة'),
        'ts-lesson-L3': await L('L3', 'درس ٣', 'جديد من النسخة'),
        'muin-id': JSON.stringify({ wm: 'logo', logo: 'شعار.png' }),
        'muin-id-logo': 'data:image/png;base64,iVBORw0KGgo=',
        'ts-series': JSON.stringify([
          { id: 's1', name: 'سلسلة في النسخة' },
          { id: 's2', name: 'سلسلة ثانية' }
        ]),
        'muin-v1': JSON.stringify({ type: 'letter', title: 'عنوان النسخة', signer: 'أبو محمد', org: 'حلقة الفجر' }),
        'muin-apptheme': 'light'
      };
      const f = await mkZip({ 'backup.json': META({ lessons: 3 }), 'storage.json': JSON.stringify(bst) });
      await pick(p, f);
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      ok(
        /^نسخة محفوظة قبل ساعتين، في .+\. فيها ٣ دروس وتصميم واحد ولا ملفات وسائط، والهوية\./.test(
          await p.textContent('#bkInfoTxt')
        ),
        await p.textContent('#bkInfoTxt')
      );
      await reloadBy(p, '#bkMerge');
      const msg = await said(p, /^اكتملت الاستعادة/);
      ok(
        msg ===
          'اكتملت الاستعادة: أُضيف درس واحد، وحُدّث درس واحد إلى نسخته الأحدث، وبقي درس واحد كما هو لأن نسختك أحدث، وأُضيف تصميم واحد، ولا ملفات وسائط.',
        msg
      );
      const r = await p.evaluate(() => {
        const g = k => Store.get(k),
          t = id => JSON.parse(g('ts-lesson-' + id)).slides[0].vals.title;
        return {
          ids: lib.list
            .map(m => m.id)
            .sort()
            .join(','),
          cur: lesson.id,
          t1: t('L1'),
          t2: t('L2'),
          t3: t('L3'),
          t4: t('L4'),
          id: JSON.parse(g('muin-id')),
          logo: g('muin-id-logo'),
          ser: JSON.parse(g('ts-series'))
            .map(s => s.id + ':' + s.name)
            .join('|'),
          v1: JSON.parse(g('muin-v1')),
          theme: g('muin-apptheme'),
          signer: document.getElementById('signer').value,
          org: document.getElementById('org').value,
          ds: Designs.list.map(e => e.type + ':' + e.title)
        };
      });
      ok(r.ids === 'L1,L2,L3,L4', r.ids);
      ok(r.cur === 'L4', 'الدرس المفتوح تغيّر: ' + r.cur);
      ok(r.t1 === 'أحدث في النسخة', r.t1);
      ok(r.t2 === 'أحدث عندي', r.t2);
      ok(r.t3 === 'جديد من النسخة', r.t3);
      ok(r.t4 === 'ليس في النسخة', r.t4);
      ok(r.id.wm === 'name' && r.id.logo === 'شعار.png', r.id);
      ok(r.logo == null, 'الشعار بقي نصًّا في المخزن');
      r.logo = await logoOf(p);
      ok(r.logo === 'data:image/png;base64,iVBORw0KGgo=', 'الشعار ' + String(r.logo).slice(0, 40));
      ok(r.ser === 's1:سلسلة محلية|s2:سلسلة ثانية', r.ser);
      ok(
        r.v1.signer === '' && r.v1.title === 'عنوان محلي' && r.v1.type === 'certificate',
        'تصميم الإصدار السابق تغيّر ' + JSON.stringify(r.v1)
      );
      ok(r.id.name === 'أبو محمد' && r.id.org === 'حلقة الفجر', 'الاسمان في الهوية ' + JSON.stringify(r.id));
      ok(r.signer === 'أبو محمد' && r.org === 'حلقة الفجر', 'حقول التصميم ' + r.signer + ' / ' + r.org);
      ok(
        r.ds.length === 2 && r.ds.includes('letter:عنوان النسخة'),
        'تصميم النسخة القديمة لم يُضف إلى «تصاميمي» ' + r.ds
      );
      ok(r.theme === 'dark', 'المظهر استُبدل');
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T('1.5 الاستبدال: يحتاج ضغطتين، و«إلغاء» يتراجع، ثم يحل ما في النسخة محل كل شيء', async () => {
    const p = await page();
    await seed(p, {
      'ts-lessons-v2': JSON.stringify({
        cur: 'L4',
        list: [{ id: 'L4', name: 'درس محلي', n: 1, world: 'buds', upd: Date.now() }]
      }),
      'ts-lesson-L4': await mkLesson(p, 'L4', 'درس محلي', 'محلي'),
      'muin-id': JSON.stringify({ wm: 'name' })
    });
    await p.evaluate(async b64 => {
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      await DB.put('m-local', { blob: new Blob([bin]), name: 'محلي.wav', type: 'audio/wav' });
    }, W3.toString('base64'));
    const L3 = JSON.parse(await mkLesson(p, 'L3', 'درس من النسخة', 'من النسخة'));
    L3.slides[0].audio = { id: 'm-bk', name: 'من النسخة.wav', dur: 0.6 };
    const f = await mkZip({
      'backup.json': META({ lessons: 1, media: 1 }),
      'storage.json': JSON.stringify({
        'ts-lessons-v2': JSON.stringify({
          cur: 'L3',
          list: [{ id: 'L3', name: 'درس من النسخة', n: 1, world: 'buds', upd: 1 }]
        }),
        'ts-lesson-L3': JSON.stringify(L3)
      }),
      'media/m-bk': W1,
      'media/m-bk.json': JSON.stringify({ name: 'من النسخة.wav', type: 'audio/wav' })
    });
    const before = await snap(p);
    await pick(p, f);
    await p.waitForSelector('#bkInfo', { state: 'visible' });
    await hush(p);
    await p.click('#bkReplace');
    {
      const t = await sure(p, 1);
      ok(t.startsWith('احذف كل ما عندك واستبدله بالنسخة؟'), t);
    }
    ok((await snap(p)) === before, 'تغيّر شيء بعد «إلغاء»');
    await hush(p);
    await p.click('#bkCancel');
    await said(p, /^أُلغيت الاستعادة، ولم يتغير شيء\.$/);
    ok(await p.isHidden('#bkInfo'), 'بقيت معلومات النسخة');
    ok((await p.evaluate(() => document.activeElement.id)) === 'bkPick', 'التركيز');
    ok((await snap(p)) === before, 'تغيّر شيء بعد الإلغاء');
    await pick(p, f);
    await p.waitForSelector('#bkInfo', { state: 'visible' });
    await p.click('#bkReplace');
    await p.waitForSelector('#s-ask[open]');
    await reloadBy(p, '#s-askYes');
    const msg = await said(p, /^اكتملت الاستعادة/);
    ok(
      msg ===
        'اكتملت الاستعادة واستُبدل كل شيء: أُضيف درس واحد، وملف وسائط واحد. وحُفظت قبل ذلك نسخة تلقائية مما كان عندك.',
      msg
    );
    const r = await p.evaluate(() => ({
      ids: lib.list.map(m => m.id).join(','),
      cur: lesson.id,
      l4: Store.get('ts-lesson-L4'),
      id: Store.get('muin-id')
    }));
    ok(r.ids === 'L3' && r.cur === 'L3', r);
    ok(r.l4 === null, 'الدرس المحلي بقي');
    ok(r.id === null, 'الهوية المحلية بقيت');
    ok(!(await media(p, 'm-local')), 'التسجيل المحلي بقي');
    const m = await media(p, 'm-bk');
    ok(m && m.h === hash(W1) && m.name === 'من النسخة.wav', 'تسجيل النسخة ' + JSON.stringify(m));
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T('1.6 الملفات غير الصالحة تُرفض برسالة واضحة ولا يتغير شيء', async () => {
    const p = await page();
    const before = await snap(p);
    const rnd = path.join(FX, 'عشوائي.zip');
    fs.writeFileSync(rnd, Buffer.from(Array.from({ length: 3000 }, (_, i) => (i * 7919) % 251)));
    const cases = [
      [rnd, /^هذا الملف ليس نسخة احتياطية من مُعين المعلّم، أو أنه تالف\.$/],
      [
        await mkZip({ 'lesson.json': '{}' }),
        /^هذا ملف درس واحد، وليس نسخة احتياطية\. افتحه من «ملف الدرس» في قسم التجويد\.$/
      ],
      [await mkZip({ 'notes.txt': 'x' }), /^هذا الملف ليس نسخة احتياطية من مُعين المعلّم\.$/],
      [
        await mkZip({ 'backup.json': META({ v: 2 }), 'storage.json': '{}' }),
        /^هذه النسخة من إصدار أحدث من التطبيق\. حدّث التطبيق ثم أعد المحاولة\.$/
      ],
      [await mkZip({ 'backup.json': META({ app: 'other' }), 'storage.json': '{}' }), /أو أنه تالف\.$/],
      [await mkZip({ 'backup.json': META(), 'storage.json': '{كسر' }), /أو أنه تالف\.$/],
      [await mkZip({ 'backup.json': META() }), /أو أنه تالف\.$/]
    ];
    for (const [f, re] of cases) {
      await pick(p, f);
      await said(p, re);
      ok(await p.isHidden('#bkInfo'), 'ظهرت معلومات الاستعادة: ' + path.basename(f));
    }
    ok((await snap(p)) === before, 'تغيّر التخزين');
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T('1.7 تذكير الرئيسية: يظهر بعد ٣ أيام دون نسخة أو ١٤ يومًا من آخر نسخة، ويختفي بعد الحفظ', async () => {
    const p = await page();
    const D = 864e5;
    ok(await p.isHidden('#bkRemind'), 'ظهر في أول يوم');
    await seed(p, { 'muin-bk-first': String(Date.now() - 4 * D) });
    ok(await p.isVisible('#bkRemind'), 'لم يظهر بعد ٤ أيام');
    ok(
      /^لم تحفظ نسخة احتياطية من عملك بعد\./.test(await p.textContent('#bkRemindTxt')),
      await p.textContent('#bkRemindTxt')
    );
    await seed(p, { 'muin-bk-last': String(Date.now() - 5 * D) });
    ok(await p.isHidden('#bkRemind'), 'ظهر بعد ٥ أيام من آخر نسخة');
    await seed(p, { 'muin-bk-last': String(Date.now() - 20 * D) });
    ok(await p.isVisible('#bkRemind'), 'لم يظهر بعد ٢٠ يومًا');
    ok(
      /^آخر نسخة احتياطية حفظتها قبل ٢٠ يومًا\./.test(await p.textContent('#bkRemindTxt')),
      await p.textContent('#bkRemindTxt')
    );
    await hush(p);
    await download(p, '#bkRemindBtn');
    await said(p, /^حُفظت النسخة الاحتياطية/);
    ok(await p.isHidden('#bkRemind'), 'بقي بعد الحفظ');
    await more(p);
    ok((await p.textContent('#bkSub')) === 'آخر نسخة الآن', await p.textContent('#bkSub'));
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T('1.8 حماية البيانات من الحذف: تُعرض حالتها والمساحة المستعملة، وطلبها يُعلن نتيجته', async () => {
    const p = await page();
    await go(p, 's-backup');
    await until(async () => (await p.textContent('#bkPersistTxt')).length > 10, 5000, 'حالة الحماية');
    ok(
      /بياناتك محمية|قد يحذف المتصفح|لا يتيح/.test(await p.textContent('#bkPersistTxt')),
      await p.textContent('#bkPersistTxt')
    );
    await until(
      async () =>
        /^مساحة الحفظ: يستعمل التطبيق (أقل من ميغابايت|[٠-٩٫]+ (ميغابايت|غيغابايت)) من نحو [٠-٩٫]+ (ميغابايت|غيغابايت) يتيحها له المتصفح على هذا الجهاز، أي (أقل من ١٪|[٠-٩]+٪)\.$/.test(
          await p.textContent('#bkText')
        ),
      5000,
      'المساحة ' + (await p.textContent('#bkText'))
    );
    ok(!(await p.textContent('#bkUse')), 'سطر المساحة القديم ظاهر');
    if (await p.isVisible('#bkPersist')) {
      await hush(p);
      await p.click('#bkPersist');
      await said(p, /^(تمّت الحماية|لم يوافق المتصفح)/);
    }
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T('1.9 أثناء الاستعادة لا يكتب التصميم ولا الهوية ولا التجويد شيئًا في التخزين', async () => {
    const p = await page();
    await go(p, 'd-content');
    const k = await p.evaluate(() => 'muin-design-' + Designs.cur.id),
      g = () => p.evaluate(k => [Store.get(k) || '', Store.get('muin-id') || ''], k);
    await p.evaluate(() => {
      window.__restoring = true;
    });
    await p.fill('#title', 'عنوان أثناء الاستعادة');
    await p.fill('#signer', 'اسم أثناء الاستعادة');
    const a = await g();
    await p.evaluate(() => {
      window.__restoring = false;
    });
    await p.fill('#title', 'عنوان بعدها');
    await p.fill('#signer', 'اسم بعدها');
    const b = await g();
    const r = await p.evaluate(() => {
      const k = 'ts-lesson-' + lesson.id,
        l0 = Store.get(k);
      window.__exp = true;
      lesson.name = 'أثناء الاستعادة';
      save();
      const l1 = Store.get(k);
      window.__exp = false;
      save();
      const l2 = Store.get(k);
      return { l: l1 === l0, l2: l2.includes('أثناء الاستعادة') };
    });
    ok(!a[0].includes('أثناء') && !a[1].includes('أثناء'), 'كُتب أثناء الاستعادة ' + JSON.stringify(a));
    ok(b[0].includes('عنوان بعدها') && b[1].includes('اسم بعدها'), 'لم يُكتب بعدها ' + JSON.stringify(b));
    ok(r.l && r.l2, 'التجويد ' + JSON.stringify(r));
    await close(p);
  });

  await T('1.10 التسجيل المفقود يُنبَّه إليه، ولا تُحفظ نسختان معًا، والزر معطّل أثناء الحفظ', async () => {
    const p = await page();
    await p.evaluate(() => {
      lesson.slides[0].audio = { id: 'missing-1', name: 'مفقود.wav', dur: 1 };
      save();
    });
    await hush(p);
    const r = await backupNow(p);
    const t = await said(p, /^حُفظت النسخة الاحتياطية/);
    ok(/فيها درس واحد وتصميم واحد ولا ملفات وسائط، .* تنبيه: ملف واحد من الوسائط لم يُعثر عليه\.$/.test(t), t);
    ok(JSON.parse(await (await readZip(r.f)).file('backup.json').async('string')).media === 0, 'عدد الوسائط');
    const c = await p.evaluate(async () => {
      const a = REL.backup(),
        dis = document.getElementById('bkSave').disabled,
        b = await REL.backup(),
        ra = await a;
      return { dis, b, ra, after: document.getElementById('bkSave').disabled };
    });
    ok(c.dis && c.b === false && c.ra === true && !c.after, c);
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T(
    '1.11 التصاميم مع الإبقاء: الأحدث من كل تصميم يغلب، والجديد يُضاف، وما ليس في النسخة يبقى، وتصميم نسخة الإصدار السابق لا يتكرر إن كان قد نُقل عندك',
    async () => {
      const p = await page();
      const far = Date.now() + 9e8;
      const auto = await p.evaluate(() => Designs.cur.id),
        tpl = await p.evaluate(() => JSON.parse(Store.get('muin-design-' + Designs.cur.id)));
      const D = (id, title, upd) => JSON.stringify({ ...tpl, id, name: '', f: { ...tpl.f, title }, created: 1, upd }),
        E = (id, title, upd) => ({ id, name: '', type: 'certificate', title, upd });
      await seed(p, {
        ['muin-design-' + auto]: null,
        'muin-designs': JSON.stringify({
          cur: 'dC',
          list: [E('dA', 'أ قديم عندي', 1000), E('dB', 'ب أحدث عندي', far), E('dC', 'ج ليس في النسخة', 2000)]
        }),
        'muin-design-dA': D('dA', 'أ قديم عندي', 1000),
        'muin-design-dB': D('dB', 'ب أحدث عندي', far),
        'muin-design-dC': D('dC', 'ج ليس في النسخة', 2000)
      });
      const bst = {
        'muin-designs': JSON.stringify({
          cur: 'dA',
          list: [
            E('dA', 'أ أحدث في النسخة', 5000),
            E('dB', 'ب أقدم في النسخة', 5000),
            E('dE', 'هـ جديد من النسخة', 5000)
          ]
        }),
        'muin-design-dA': D('dA', 'أ أحدث في النسخة', 5000),
        'muin-design-dB': D('dB', 'ب أقدم في النسخة', 5000),
        'muin-design-dE': D('dE', 'هـ جديد من النسخة', 5000)
      };
      await pick(p, await mkZip({ 'backup.json': META({ designs: 3 }), 'storage.json': JSON.stringify(bst) }));
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      eq(
        await p.textContent('#bkInfoTxt'),
        (await p.textContent('#bkInfoTxt')).replace(/^(نسخة محفوظة قبل ساعتين، في [^.]+\.).*$/, '$1') +
          ' فيها ٣ تصاميم ولا ملفات وسائط. اختر: الاستعادة مع الإبقاء على دروسك وخططك واختباراتك وتصاميمك الحالية، أو استبدال كل شيء.'
      );
      await reloadBy(p, '#bkMerge');
      eq(
        await said(p, /^اكتملت الاستعادة/),
        'اكتملت الاستعادة: أُضيف تصميم واحد، وحُدّث تصميم واحد إلى نسخته الأحدث، ولا ملفات وسائط.'
      );
      const r = await p.evaluate(() => ({
        t: Object.fromEntries(Designs.list.map(e => [e.id, e.title]).sort()),
        cur: Designs.cur.id,
        doc: JSON.parse(Store.get('muin-design-dA')).f.title
      }));
      eq(
        r.t,
        { dA: 'أ أحدث في النسخة', dB: 'ب أحدث عندي', dC: 'ج ليس في النسخة', dE: 'هـ جديد من النسخة' },
        'التصاميم'
      );
      eq(r.cur, 'dC', 'التصميم المفتوح تغيّر');
      eq(r.doc, 'أ أحدث في النسخة', 'التصميم نفسه');
      /* نسخة الإصدار السابق: تصميمها هو الذي نُقل عندك ثم عدّلته، فلا يُضاف ثانيةً ولا يرجع إلى ما كان */
      const V1 = JSON.stringify({ type: 'card', title: 'بطاقة قديمة', names: 'سعد' }),
        old = await p.evaluate(v => Designs.legacy(v, null, Date.now()), V1);
      ok(old && /^old/.test(old.design.id) && old.entry.id === old.design.id, 'التحويل ' + JSON.stringify(old));
      const mine = { ...old.design, f: { ...old.design.f, title: 'بطاقة عدّلتها بعد النقل' }, upd: Date.now() };
      await seed(p, {
        'muin-designs': JSON.stringify({
          cur: mine.id,
          list: [{ id: mine.id, name: '', type: 'card', title: mine.f.title, upd: mine.upd }]
        }),
        ['muin-design-' + mine.id]: JSON.stringify(mine),
        'muin-design-dA': null,
        'muin-design-dB': null,
        'muin-design-dC': null,
        'muin-design-dE': null
      });
      await pick(p, await mkZip({ 'backup.json': META(), 'storage.json': JSON.stringify({ 'muin-v1': V1 }) }));
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      ok(
        / فيها تصميم واحد ولا ملفات وسائط\. اختر:/.test(await p.textContent('#bkInfoTxt')),
        await p.textContent('#bkInfoTxt')
      );
      await reloadBy(p, '#bkMerge');
      eq(
        await said(p, /^اكتملت الاستعادة/),
        'اكتملت الاستعادة: لم يتغير شيء من الدروس والخطط والاختبارات والتصاميم، ولا ملفات وسائط.'
      );
      eq(
        await p.evaluate(() => Designs.list.map(e => e.title)),
        ['بطاقة عدّلتها بعد النقل'],
        'تكرر تصميم النسخة القديمة'
      );
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T(
    '1.12 استبدال كل شيء بنسخة من الإصدار السابق: يُعدّ تصميمها، ثم يصير في «تصاميمي» بشكله واسميه، ويُقال ذلك مع نتيجة الاستعادة في إعلان واحد',
    async () => {
      const p = await page();
      const V1 = JSON.stringify({ type: 'letter', title: 'خطاب من النسخة', signer: 'أبو محمد', org: 'حلقة الفجر' }),
        D1 = JSON.stringify({ style: 'calm', theme: 'blue', tf: 'cairo', bf: 'cairo', decor: 'minimal' });
      await pick(
        p,
        await mkZip({ 'backup.json': META(), 'storage.json': JSON.stringify({ 'muin-v1': V1, 'muin-design-v1': D1 }) })
      );
      await p.waitForSelector('#bkInfo', { state: 'visible' });
      ok(
        / فيها تصميم واحد ولا ملفات وسائط\. اختر:/.test(await p.textContent('#bkInfoTxt')),
        await p.textContent('#bkInfoTxt')
      );
      await p.click('#bkReplace');
      await p.waitForSelector('#s-ask[open]');
      await reloadBy(p, '#s-askYes');
      eq(
        await said(p, /^اكتملت الاستعادة/),
        'اكتملت الاستعادة واستُبدل كل شيء: أُضيف تصميم واحد، ولا ملفات وسائط. وحُفظت قبل ذلك نسخة تلقائية مما كان عندك. تصميمك السابق صار في «التصاميم والكتب» من «الأعمال»، ومعه كل تصميم جديد تبدؤه. واسمك واسم حلقتك صارا في «هويتي»، فيظهران في كل تصاميمك.'
      );
      const r = await p.evaluate(() => ({
        l: Designs.list.map(e => e.type + ':' + e.title),
        style: Designs.cur.look.style,
        id: [Ident.name(), Ident.org()]
      }));
      eq(r.l, ['letter:خطاب من النسخة'], 'التصاميم');
      eq(r.style, 'calm', 'الشكل');
      eq(r.id, ['أبو محمد', 'حلقة الفجر'], 'الاسمان');
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  // ٢) كيف أبدأ والدرس النموذجي
  await T(
    '2.1 «كيف أبدأ» يُفتح من الرئيسية ومن «المزيد»، وفيه أقسام بعناوين، وزر يوصل إلى النسخ الاحتياطي',
    async () => {
      const p = await page();
      await p.click('#s-home [data-go=s-guide]');
      ok((await cur(p)) === 's-guide', await cur(p));
      ok((await p.textContent('#scrTitle')) === 'الدليل', 'العنوان');
      const h = await p.$$eval('#s-guide h2', a => a.map(x => x.textContent.trim()));
      ok(h.length >= 7, h);
      for (const w of [
        'التنقل',
        'أول شهادة في دقيقة',
        'أول درس تجويد',
        'المصحف والتظليل',
        'احفظ عملك',
        'ثبّت التطبيق على جوالك',
        'اختصارات لوحة المفاتيح'
      ])
        ok(h.includes(w), 'لا قسم ' + w);
      await more(p);
      await p.click('#s-more [data-go=s-guide]');
      ok((await cur(p)) === 's-guide', 'من المزيد');
      await p.click('#s-guide [data-go=s-backup]');
      ok((await cur(p)) === 's-backup', 'زر النسخ الاحتياطي في الدليل');
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T('2.2 كل زر أو شاشة يذكره الدليل بين «» موجود فعلًا في التطبيق', async () => {
    const p = await page();
    for (const s of [
      'd-hub',
      'd-content',
      't-lessons',
      't-new',
      't-hub',
      't-add',
      't-slide',
      't-seq',
      't-export',
      't-quran',
      't-hl',
      's-more',
      's-backup'
    ])
      await go(p, s);
    const r = await p.evaluate(() => {
      const BROWSER = ['تثبيت التطبيق', 'إضافة إلى الشاشة الرئيسية'];
      const q = [
        ...new Set(
          [...document.getElementById('s-guide').textContent.matchAll(/«([^»]+)»/g)].map(m =>
            m[1].replace(/\s+/g, ' ').trim()
          )
        )
      ];
      const norm = t => (t || '').replace(/\s+/g, ' ').trim(),
        pool = [];
      document.querySelectorAll('body *').forEach(e => {
        if (e.closest('#s-guide')) return;
        if (!e.children.length || /^(BUTTON|LABEL|LEGEND|OPTION|H2|B|SUMMARY)$/.test(e.tagName))
          pool.push(norm(e.textContent));
        for (const a of ['aria-label', 'data-title']) if (e.getAttribute(a)) pool.push(norm(e.getAttribute(a)));
      });
      return { n: q.length, miss: q.filter(x => !BROWSER.includes(x) && !pool.some(t => t === x || t.includes(x))) };
    });
    ok(r.n >= 15, 'عدد الأسماء ' + r.n);
    ok(!r.miss.length, 'غير موجود: ' + r.miss.join('، '));
    await close(p);
  });

  await T(
    '2.3 الدرس النموذجي: يُنشأ بعشر شرائح مختلفة ويفتح، ودروسك تبقى، والضغط مرة أخرى يفتحه ولا يكرره',
    async () => {
      const p = await page();
      const s0 = await p.evaluate(() => ({ id: lesson.id, n: lib.list.length }));
      await go(p, 's-guide');
      await hush(p);
      await p.click('#guideSample');
      await until(async () => (await cur(p)) === 't-hub', 10000, 'فتح الدرس');
      const t = await said(p, /^أُنشئ «درس نموذجي: الإظهار الحلقي»/);
      ok(/: ١٠ شرائح بأنماط مختلفة، وفي ملاحظات كل شريحة ما تقوله في تسجيلها\./.test(t), t);
      const r = await p.evaluate(() => ({
        name: lesson.name === REL.DEMO,
        n: lesson.slides.length,
        notes: lesson.slides.every(s => s.notes.length > 5),
        layouts: new Set(lesson.slides.map(s => s.layout)).size,
        list: lib.list.length,
        saved: !!Store.get('ts-lesson-' + lesson.id)
      }));
      ok(r.name && r.n === 10 && r.notes && r.layouts === 10 && r.saved, r);
      ok(r.list === s0.n + 1, 'عدد الدروس ' + r.list);
      ok(await p.evaluate(id => !!Store.get('ts-lesson-' + id), s0.id), 'الدرس السابق حُذف');
      await p.evaluate(id => switchTo(loadLesson(id)), s0.id);
      await go(p, 's-guide');
      await hush(p);
      await p.click('#guideSample');
      await said(p, /^فُتح «درس نموذجي: الإظهار الحلقي» الذي أنشأته من قبل\.$/);
      const q = await p.evaluate(() => ({
        dup: lib.list.filter(m => m.name === REL.DEMO).length,
        name: lesson.name === REL.DEMO,
        cur: App.current()
      }));
      ok(q.dup === 1 && q.name && q.cur === 't-hub', q);
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T('2.4 آية الدرس النموذجي وأمثلته منقولة حرفيًا من مصحف المجمع، ومصدر الآية محفوظ معها', async () => {
    const p = await page();
    await go(p, 's-guide');
    await p.click('#guideSample');
    await until(async () => (await cur(p)) === 't-hub', 10000, 'فتح الدرس');
    const r = await p.evaluate(async () => {
      await Q.load();
      const it = Q.find('الفاتحة 7').items,
        v = lesson.slides.find(s => s.layout === 'تطبيق على آية'),
        ex = lesson.slides.find(s => s.layout === 'ثلاثة أمثلة'),
        S = { 1: 'الفاتحة', 13: 'الرعد', 2: 'البقرة' };
      return {
        verse: !!v && v.vals.verse === Q.text(it),
        q: !!(v && v.qsrc && v.qsrc.verse && v.qsrc.verse.text === v.vals.verse && v.qsrc.verse.ref === Q.ref(it)),
        ex: REL.EX.map(
          ([w, s, a], i) => Q.find(S[s] + ' ' + a).items[0].u.includes(w) && !!ex && ex.vals['ex' + (i + 1)] === w
        )
      };
    });
    ok(r.verse, 'الآية');
    ok(r.q, 'مصدر الآية');
    ok(r.ex.every(Boolean), 'الأمثلة ' + r.ex);
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  await T('2.5 الدرس النموذجي يُرسم دون أي تنبيه من الفحص في العوالم الثلاثة', async () => {
    const p = await page();
    await go(p, 's-guide');
    await p.click('#guideSample');
    await until(async () => (await cur(p)) === 't-hub', 10000, 'فتح الدرس');
    const r = await p.evaluate(async () => {
      await Q.load();
      const out = {};
      for (const w of Object.keys(WORLDS)) {
        lesson.world = w;
        lesson.palette = Object.keys(WORLDS[w].pal)[0];
        out[w] = warnAll();
      }
      return out;
    });
    ok(Object.keys(r).length === 3, Object.keys(r));
    const bad = Object.entries(r)
      .filter(([, a]) => a.length)
      .map(([w, a]) => w + ': ' + a.join(' / '));
    ok(!bad.length, bad.join(' | '));
    ok(!p.errors.length, p.errors.join('|'));
    await close(p);
  });

  // ٣) عن التطبيق والمزيد
  await T(
    '3.1 «عن التطبيق»: رقم الإصدار وتاريخ البناء، والخصوصية، ومصادر المصحف والخطوط والمكتبات ورخصها',
    async () => {
      const p = await page();
      await more(p);
      ok((await p.textContent('#abSub')) === 'الإصدار ١٫٠', await p.textContent('#abSub'));
      await p.click('#s-more [data-go=s-about]');
      ok((await cur(p)) === 's-about', await cur(p));
      const v = await p.evaluate(() => REL.ver);
      ok(v.b === BUILD && /^\d{4}\.\d\d\.\d\d-[0-9a-f]{10}$/.test(v.b) && /^\d{4}-\d\d-\d\d$/.test(v.date), v);
      ok(/^الإصدار ١٫٠، بتاريخ .+\.$/.test(await p.textContent('#abVer')), await p.textContent('#abVer'));
      const t = await p.textContent('#s-about');
      for (const w of [
        'خصوصيتك',
        'مجمع الملك فهد',
        'رواية حفص',
        'CC BY 4.0',
        'KFGQPC HAFS Uthmanic Script',
        'SIL Open Font License',
        'MIT',
        'JSZip',
        'Amiri Quran'
      ])
        ok(t.includes(w), 'لا يذكر ' + w);
      if (SITEURL) {
        ok(await p.isVisible('#abSite'), 'لا رابط');
        const a = await p.$eval('#abSite a', a => ({ t: a.textContent, h: a.href }));
        ok(a.t === SITESHORT && a.h === SITEURL, a);
      } else ok(await p.isHidden('#abSite'), 'رابط ولا موقع');
      ok(!p.errors.length, p.errors.join('|'));
      await close(p);
    }
  );

  await T(
    '3.2 «المزيد»: الهوية فالنسخ الاحتياطي فالدليل فعن التطبيق، ولا بطاقة قديمة مكررة، وفيه بطاقة التثبيت وزر التحقق من التحديث',
    async () => {
      const p = await page();
      await more(p);
      const items = await p.$$eval('#s-more .part-h button>span:first-child,#s-more .list .tx b', a =>
        a.map(x => x.textContent.trim())
      );
      const want = ['هويتي', 'النسخ الاحتياطي', 'كيف أبدأ', 'عن التطبيق'],
        idx = want.map(w => items.indexOf(w));
      ok(
        idx.every((x, i) => x >= 0 && (i === 0 || x > idx[i - 1])),
        items
      );
      const h2 = await p.$$eval('#s-more h2', a => a.map(x => x.textContent.trim()));
      ok(!h2.includes('عن التطبيق'), h2);
      ok(await p.isVisible('#instCard'), 'لا بطاقة تثبيت');
      ok(await p.isVisible('#updCheck'), 'لا زر تحقق من التحديث');
      ok((await p.$('#selfBtn')) === null, 'زر نسخة الملف الواحد ما زال في الصفحة');
      ok(!p.net.length, p.net.join(' '));
      await close(p);
    }
  );

  // ٤) التطبيق المستقل: الموقع والتثبيت والعمل دون إنترنت والتحديث
  const png = f => {
    const b = fs.readFileSync(f);
    return b.slice(1, 4).toString() === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
  };
  await T(
    '4.1 ملفات الموقع: الصفحة والبيان وعامل الخدمة والأيقونات بمقاساتها، وأجزاء التطبيق والمكتبات والخطوط ملفات مستقلة ببصمة محتواها، والملف المحلي بلا بيان',
    async () => {
      for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', '.nojekyll'])
        ok(fs.existsSync(path.join(SITE, f)), 'لا ' + f);
      const m = JSON.parse(fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8'));
      ok(
        m.name === 'مُعين المعلّم' &&
          m.short_name &&
          m.lang === 'ar' &&
          m.dir === 'rtl' &&
          m.start_url === './' &&
          m.scope === './' &&
          m.id === './' &&
          m.display === 'standalone' &&
          /^#/.test(m.theme_color) &&
          /^#/.test(m.background_color),
        m
      );
      const sz = m.icons.map(i => {
        const d = png(path.join(SITE, i.src));
        ok(d, 'ليست PNG: ' + i.src);
        ok(i.sizes === d.join('x'), i.src + ' ' + i.sizes + ' ≠ ' + d);
        return i.sizes + ':' + (i.purpose || 'any');
      });
      ok(sz.includes('192x192:any') && sz.includes('512x512:any') && sz.includes('512x512:maskable'), sz);
      const h = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
      for (const re of [
        /<link rel="manifest" href="manifest.webmanifest">/,
        /<link rel="apple-touch-icon" href="icons\/icon-180.png">/,
        /<link rel="icon" type="image\/png" sizes="32x32" href="icons\/favicon-32.png">/,
        /<meta name="apple-mobile-web-app-title" content="مُعين المعلّم">/,
        /<meta name="description" content="[^"]{20,}">/
      ])
        ok(re.test(h), 'لا ' + re);
      for (const f of ['icons/icon-180.png', 'icons/favicon-32.png']) ok(fs.existsSync(path.join(SITE, f)), 'لا ' + f);
      ok(png(path.join(SITE, 'icons/icon-180.png')).join() === '180,180', 'مقاس أيقونة آبل');
      ok(!fs.existsSync(path.join(SITE, 'muin.html')), 'نسخة الملف الواحد ما زالت تُبنى');
      /* الصفحة هيكل صغير بلا شيفرة مضمّنة، وأجزاء التطبيق سكربتات مستقلة بترتيبها */
      ok(h.length < 400e3, 'صفحة الرابط كبيرة ' + h.length);
      ok(
        !/<script(?![^>]*\s(src|data-src)=")[^>]*>/.test(h) && !/<script\b[^>]*>[^<]/.test(h),
        'في صفحة الرابط شيفرة مضمّنة'
      );
      const parts = [
        ...h.matchAll(
          /<script type="text\/plain" data-app data-part="([a-z-]+)" data-src="\.\/assets\/\1-([0-9a-f]{8})\.js"><\/script>/g
        )
      ];
      eq(
        parts.map(x => x[1]),
        LEGACY,
        'أجزاء التطبيق'
      );
      eq(
        [...h.matchAll(/<link rel="preload" as="script" href="\.\/assets\/([a-z-]+-[0-9a-f]{8})\.js">/g)].map(
          x => x[1]
        ),
        parts.map(x => x[1] + '-' + x[2]),
        'التحميل المسبق للأجزاء'
      );
      ok(h.indexOf('rel="preload"') < h.indexOf('</head>'), 'التحميل المسبق خارج الرأس');
      /* كل ملف في assets اسمه من بصمة محتواه: لا يتغير الاسم إلا بتغير المحتوى */
      const A = path.join(SITE, 'assets'),
        assets = fs.readdirSync(A).sort(),
        sha = b => require('crypto').createHash('sha256').update(b).digest('hex').slice(0, 8);
      for (const f of assets) {
        const m2 = f.match(/^([a-z0-9-]+)-([0-9a-f]{8})\.(js|bin)$/);
        if (m2) eq(sha(fs.readFileSync(path.join(A, f))), m2[2], 'بصمة ' + f);
        else ok(/-[\w-]{8}\.(css|js|woff2|ttf)$/.test(f), 'ملف بلا بصمة: ' + f);
      }
      ok(
        assets.filter(f => /^index-[\w-]{8}\.js$/.test(f)).length === 1 &&
          /<script type="module" crossorigin src="\.\/assets\/index-[\w-]{8}\.js"><\/script>/.test(h),
        'بدء التطبيق (طبقة البيانات) ليس ملفًا واحدًا مستقلًا'
      );
      for (const re of [
        /^jszip-/,
        /^jspdf-/,
        /^pptx-/,
        /^mp4-/,
        /^webm-/,
        /^hafs-[0-9a-f]{8}\.bin$/,
        /\.woff2$/,
        /\.ttf$/,
        /\.css$/
      ])
        ok(
          assets.some(f => re.test(f)),
          'لا ملف ' + re
        );
      const rel = fs.readFileSync(path.join(A, `release-${parts.find(x => x[1] === 'release')[2]}.js`), 'utf8');
      ok(BUILD && rel.includes('"' + BUILD + '"'), 'معرّف البناء غير متطابق');
      /* عامل الخدمة يعرف كل الملفات */
      ok(!/__(BUILD|FILES)__/.test(SWSRC), 'عامل الخدمة لم يُملأ');
      eq(
        SWFILES.filter(f => f.startsWith('./assets/')).sort(),
        assets.map(f => './assets/' + f),
        'ملفات عامل الخدمة'
      );
      for (const f of ['./index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'])
        ok(SWFILES.includes(f), 'لا ' + f);
      SWFILES.forEach(f => ok(fs.existsSync(path.join(SITE, f)), 'عامل الخدمة يطلب ملفًا غير موجود: ' + f));
    }
  );

  await T(
    '4.2 الرابط المستقل: يفتح دون أخطاء ودون طلبات خارجية، ويعمل عامل الخدمة، والمتصفح يراه قابلًا للتثبيت',
    async () => {
      const S = await serve();
      const { ctx, p } = await hosted();
      try {
        await p.goto(S.base);
        await ready(p);
        ok(await p.evaluate(() => REL.hosted), 'لم يُعرف أنه الرابط المستقل');
        await swReady(p);
        const sw = await p.evaluate(async () => {
          const r = await navigator.serviceWorker.getRegistration();
          return { scope: r.scope, url: r.active && r.active.scriptURL, keys: await caches.keys() };
        });
        ok(sw.scope === S.base && sw.url === S.base + 'sw.js', sw);
        ok(sw.keys.length === 1 && sw.keys[0] === 'muin-' + BUILD, sw.keys);
        const cached = await p.evaluate(
          async k => (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname),
          'muin-' + BUILD
        );
        const miss = SWFILES.map(f => '/muin/' + f.slice(2)).filter(f => !cached.includes(f));
        ok(!miss.length, 'لم يُخزَّن: ' + miss.join(' '));
        ok(await p.evaluate(G => G.every(g => !(g in window)), LIBG), 'حُمّلت مكتبات التصدير عند الفتح');
        const cdp = await ctx.newCDPSession(p);
        const am = await cdp.send('Page.getAppManifest');
        ok(!am.errors.length, 'البيان: ' + JSON.stringify(am.errors));
        const ie = await cdp.send('Page.getInstallabilityErrors');
        ok(!ie.installabilityErrors.length, 'التثبيت: ' + JSON.stringify(ie.installabilityErrors));
        await sleep(400);
        ok(await p.isHidden('#updList'), 'ظهر «حدّث التطبيق» في أول زيارة');
        ok(!p.errors.length, p.errors.join('|'));
        ok(!p.ext.length, 'طلبات خارجية: ' + p.ext.join(' '));
      } finally {
        await ctx.close();
        await S.stop();
      }
    }
  );

  await T('4.3 بعد أول زيارة يعمل دون إنترنت: يفتح ويتنقل ويقرأ المصحف، وتُفتح أي صفحة من الرابط', async () => {
    const S = await serve();
    const { ctx, p } = await hosted();
    try {
      await p.goto(S.base);
      await ready(p);
      await swReady(p);
      await S.stop();
      await p.reload();
      await ready(p);
      ok(await p.evaluate(() => REL.hosted), '');
      const r = await p.evaluate(async () => {
        await Q.load();
        App.go('t-lessons');
        App.go('s-more');
        return { q: Q.find('الإخلاص 1').items.length, cur: App.current() };
      });
      ok(r.q === 1 && r.cur === 's-more', r);
      /* المكتبات والخطوط من مخزن الجهاز: تصدير PDF يعمل دون إنترنت */
      const L = await p.evaluate(async G => {
        await Libs.load('jszip', 'jspdf', 'pptx', 'mp4', 'webm');
        await document.fonts.load('400 40px Amiri', 'بسم الله');
        return { libs: G.every(g => !!window[g]), font: document.fonts.check('400 40px Amiri', 'بسم الله') };
      }, LIBG);
      ok(L.libs && L.font, L);
      await p.evaluate(() => App.reveal(document.getElementById('pdfBtn')));
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#pdfBtn')]);
      ok(/\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      const pf = path.join(FX, 'offline.pdf');
      await dl.saveAs(pf);
      ok(fs.readFileSync(pf).slice(0, 5).toString() === '%PDF-', 'ليس PDF');
      await p.goto(S.base + '?from=home');
      await ready(p);
      await p.goto(S.base + 'index.html');
      await ready(p);
      ok(!p.errors.length, p.errors.join('|'));
    } finally {
      await ctx.close();
      await S.stop();
    }
  });

  await T(
    '4.4 التحديث: يُثبَّت الإصدار الجديد وحده ويُعلَن، ولا يُنزَّل إلا ما تغيّر، وتبقى الصفحة المفتوحة من قبله تعمل، ويبقى مخزنان على الأكثر، و«حدّث التطبيق الآن» يعيد الفتح',
    async () => {
      const S = await serve();
      const { ctx, p } = await hosted();
      try {
        await p.goto(S.base);
        await ready(p);
        await swReady(p);
        await sleep(400);
        ok(await p.isHidden('#updList'), 'ظهر في أول زيارة');
        /* إصدار جديد تغيّرت فيه مكتبة الضغط وحدها */
        const jz = SWFILES.find(f => /\/jszip-/.test(f)),
          jzNew = './assets/jszip-00000000.js',
          keys = () => p.evaluate(async () => (await caches.keys()).sort().join());
        const ver = (v, files) =>
          SWSRC.replace(/const V\s*=\s*'[^']+'/, `const V = '${v}'`).replace(
            /FILES\s*=\s*\[[^\]]*\]/,
            () => 'FILES = ' + JSON.stringify(files)
          );
        S.over['sw.js'] = ver(
          'test-2',
          SWFILES.map(f => (f === jz ? jzNew : f))
        );
        S.over[jzNew.slice(2)] = fs.readFileSync(path.join(SITE, jz));
        ok(S.over['sw.js'].includes("const V = 'test-2'") && S.over['sw.js'].includes(jzNew), 'لم يتغير الإصدار');
        await hush(p);
        S.hits.length = 0;
        await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
        await said(p, /^وصل إصدار جديد من التطبيق/, 30000);
        eq(
          S.hits.filter(n => n.startsWith('assets/')),
          [jzNew.slice(2)],
          'نُزّلت ملفات لم تتغير'
        );
        await more(p);
        ok(await p.isVisible('#updList'), 'زر التحديث مخفي');
        const two = ['muin-' + BUILD, 'muin-test-2'].sort().join();
        await until(async () => (await keys()) === two, 15000, 'المخازن بعد التحديث');
        /* الصفحة المفتوحة من الإصدار السابق تجد مكتبتها القديمة في مخزنه، لا في الإنترنت */
        S.hits.length = 0;
        ok(
          await p.evaluate(async () => {
            await Libs.load('jszip');
            return typeof JSZip === 'function';
          }),
          'لم تُحمَّل مكتبة الصفحة المفتوحة'
        );
        eq(S.hits, [], 'طُلبت المكتبة من الإنترنت');
        /* إصدار ثالث: يُحذف مخزن الأول */
        S.over['sw.js'] = ver(
          'test-3',
          SWFILES.map(f => (f === jz ? jzNew : f))
        );
        await hush(p);
        S.hits.length = 0;
        await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
        await said(p, /^وصل إصدار جديد من التطبيق/, 30000);
        eq(
          S.hits.filter(n => n.startsWith('assets/')),
          [],
          'نُزّلت ملفات لم تتغير في الإصدار الثالث'
        );
        await until(async () => (await keys()) === 'muin-test-2,muin-test-3', 15000, 'المخازن بعد الإصدار الثالث');
        await reloadBy(p, '#updBtn');
        ok(await p.isHidden('#updList'), 'بقي بعد إعادة الفتح');
        ok(!p.errors.length, p.errors.join('|'));
      } finally {
        await ctx.close();
        await S.stop();
      }
    }
  );

  await T(
    '4.5 بطاقة التثبيت في الرابط المستقل: إرشاد المتصفح، ثم زر التثبيت حين يتيحه المتصفح، ويُعلَن الرفض والتثبيت',
    async () => {
      const S = await serve();
      const { ctx, p } = await hosted();
      try {
        await p.goto(S.base);
        await ready(p);
        await more(p);
        ok(await p.isVisible('#instCard'), 'البطاقة مخفية');
        if (await p.isHidden('#instBtn'))
          ok(
            /^من قائمة المتصفح اختر «تثبيت التطبيق»/.test(await p.textContent('#instTxt')),
            await p.textContent('#instTxt')
          );
        const fire = o =>
          p.evaluate(o => {
            const e = new Event('beforeinstallprompt', { cancelable: true });
            e.prompt = () => {
              window.__prompted = (window.__prompted || 0) + 1;
            };
            e.userChoice = Promise.resolve({ outcome: o });
            dispatchEvent(e);
          }, o);
        await fire('dismissed');
        ok(await p.isVisible('#instBtn'), 'زر التثبيت لم يظهر');
        ok(/^ثبّته فيظهر في شاشتك الرئيسية/.test(await p.textContent('#instTxt')), await p.textContent('#instTxt'));
        await hush(p);
        await p.click('#instBtn');
        await said(p, /^لم يُثبَّت التطبيق\. يمكنك تثبيته لاحقًا من هنا\.$/);
        ok((await p.evaluate(() => window.__prompted)) === 1, 'لم يُطلب التثبيت');
        ok(await p.isHidden('#instBtn'), 'بقي الزر');
        await fire('accepted');
        await hush(p);
        await p.click('#instBtn');
        await p.evaluate(() => dispatchEvent(new Event('appinstalled')));
        await said(p, /^ثُبّت التطبيق على جهازك/);
        ok(!p.errors.length, p.errors.join('|'));
      } finally {
        await ctx.close();
        await S.stop();
      }
    }
  );

  // ٥) الحفظ لا يفشل بصمت
  // يُفشَل الحفظ في مخزن البيانات لمفاتيح بعينها: امتلاء أو منع
  const IDBFAIL = `(()=>{const o=IDBObjectStore.prototype.put;window.__full=null;window.__deny=null;IDBObjectStore.prototype.put=function(v,k){
 if(this.name==='kv'&&window.__full&&window.__full.test(k))throw new DOMException('full','QuotaExceededError');
 if(this.name==='kv'&&window.__deny&&window.__deny.test(k))throw new DOMException('no','UnknownError');return o.call(this,v,k)}})()`;
  // ما حُفظ فعلًا في القاعدة (لا ما في الذاكرة)
  const saved = (p, k) =>
    p.evaluate(
      k =>
        new Promise(ok => {
          const r = indexedDB.open('tajweed-studio');
          r.onsuccess = () => {
            const g = r.result.transaction('kv').objectStore('kv').get(k);
            g.onsuccess = () => {
              ok(g.result == null ? null : g.result);
              r.result.close();
            };
          };
        }),
      k
    );
  await T(
    '5.1 الحفظ لا يفشل بصمت: الدرس والتصميم يقولان إن امتلأت المساحة أو مُنع الحفظ مرة في الدقيقة، ثم «عاد الحفظ يعمل» ويُحفظ فعلًا، ومساحة الحفظ الحقيقية في النسخ الاحتياطي، وتنبيه الرئيسية قرب الامتلاء',
    async () => {
      const p = await page({ init: IDBFAIL });
      try {
        eq(await p.evaluate(() => Store.mode), 'idb');
        await p.evaluate(() => {
          window.__full = /^ts-lesson-/;
        });
        await go(p, 't-settings');
        await hush(p);
        await p.fill('#t-lname', 'درس لا يُحفظ');
        eq(
          await said(p, /^تعذّر/),
          'تعذّر حفظ الدرس: مساحة الحفظ في الجهاز ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
        );
        await hush(p);
        await p.fill('#t-lname', 'درس لا يُحفظ أيضًا');
        await p.waitForTimeout(900);
        eq(await p.textContent('#status'), '', 'لا يتكرر الإعلان خلال الدقيقة');
        const id = await p.evaluate(() => lesson.id);
        ok(!/لا يُحفظ/.test((await saved(p, 'ts-lesson-' + id)) || ''), 'حُفظ وهو ممتلئ');
        await p.evaluate(() => {
          window.__full = null;
        });
        await p.fill('#t-lname', 'درس يُحفظ');
        eq(await said(p, /^عاد/), 'عاد الحفظ يعمل، وحُفظ آخر تعديل.');
        ok(((await saved(p, 'ts-lesson-' + id)) || '').includes('درس يُحفظ'), 'لم يُحفظ الدرس بعد عودة الحفظ');
        await p.evaluate(() => {
          window.__full = /^muin-design/;
        });
        await go(p, 'd-content');
        await hush(p);
        await p.fill('#title', 'شهادة لا تُحفظ');
        const DK = await p.evaluate(() => 'muin-design-' + Designs.cur.id);
        eq(
          await said(p, /^تعذّر/),
          'تعذّر حفظ التصميم: مساحة الحفظ في الجهاز ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو التسجيلات القديمة، أو أفرغ مساحة في جهازك.'
        );
        /* المحتوى والشكل يُحفظان معًا أو لا يُحفظ منهما شيء */
        ok(
          !((JSON.parse((await saved(p, DK)) || '{}').f || {}).title || '').includes('لا تُحفظ'),
          'حُفظ التصميم وهو ممتلئ'
        );
        await p.evaluate(() => {
          window.__full = null;
        });
        await p.fill('#title', 'شهادة تُحفظ');
        eq(await said(p, /^عاد/), 'عاد الحفظ يعمل، وحُفظ آخر تعديل.');
        /* منعٌ لا امتلاء: رسالة أخرى، ثم يعود من نفسه بعد قليل دون تعديل جديد */
        await p.evaluate(() => {
          window.__deny = /^muin-design/;
        });
        await hush(p);
        await p.fill('#title', 'شهادة ممنوعة');
        eq(await said(p, /^تعذّر/), 'تعذّر حفظ التصميم: المتصفح لا يسمح للتطبيق بالحفظ الآن.');
        await p.evaluate(() => {
          window.__deny = null;
        });
        eq(await said(p, /^عاد/, 9000), 'عاد الحفظ يعمل، وحُفظ آخر تعديل.');
        eq(JSON.parse(await saved(p, DK)).f.title, 'شهادة ممنوعة', 'لم يُحفظ التصميم بعد عودة الحفظ');
        await go(p, 's-backup');
        await p.waitForTimeout(500);
        const bt = await p.textContent('#bkText');
        ok(/^مساحة الحفظ: يستعمل التطبيق .+ من نحو .+ يتيحها له المتصفح على هذا الجهاز، أي .+٪\.$/.test(bt), bt);
        await p.evaluate(() => {
          Store.space = async () => ({ usage: 920e6, quota: 1e9 });
        });
        await go(p, 's-more');
        await go(p, 's-backup');
        await p.waitForTimeout(300);
        eq(
          await p.textContent('#bkText'),
          'مساحة الحفظ: يستعمل التطبيق ٨٧٧ ميغابايت من نحو ٩٥٤ ميغابايت يتيحها له المتصفح على هذا الجهاز، أي ٩٢٪. قاربت الامتلاء: احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس والتسجيلات.'
        );
        await go(p, 's-home');
        await p.waitForTimeout(300);
        ok(await p.isVisible('#bkRemind'), 'لا يظهر تنبيه الرئيسية');
        eq(
          await p.textContent('#bkRemindTxt'),
          'امتلأت مساحة الحفظ المتاحة للتطبيق في جهازك بنحو ٩٢٪. احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس أو التسجيلات، حتى لا يتوقف الحفظ.'
        );
        ok(!p.errors.length, p.errors.join(' | '));
      } finally {
        await close(p);
      }
    }
  );

  await T(
    '5.2 حين يحفظ التطبيق كما كان (المتصفح لا يتيح مخزن البيانات): الدرس والتصميم يقولان إن امتلأت الذاكرة مرة في الدقيقة، ثم «عاد الحفظ يعمل»، ومخزن النصوص في النسخ الاحتياطي، وتنبيه الرئيسية قرب الامتلاء',
    async () => {
      const p = await page({ noIdb: true });
      try {
        eq(
          await said(p, /^تنبيه/),
          'تنبيه: هذا المتصفح لا يسمح للتطبيق باستعمال مخزن بياناته، فتُحفظ النصوص كما كانت، ولا تبقى التسجيلات والصور إلا حتى تغلق الصفحة.'
        );
        eq(await p.evaluate(() => Store.mode), 'local');
        /* ذاكرة ممتلئة لمفاتيح بعينها فقط */
        await p.evaluate(() => {
          const o = Storage.prototype.setItem;
          window.__full = null;
          Storage.prototype.setItem = function (k, v) {
            if (window.__full && window.__full.test(k)) throw new DOMException('full', 'QuotaExceededError');
            return o.call(this, k, v);
          };
        });
        await p.evaluate(() => {
          window.__full = /^ts-lesson-/;
        });
        await go(p, 't-settings');
        await hush(p);
        await p.fill('#t-lname', 'درس لا يُحفظ');
        eq(
          await said(p, /^تعذّر/),
          'تعذّر حفظ الدرس: ذاكرة الحفظ في المتصفح ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو الخطط القديمة.'
        );
        await hush(p);
        await p.fill('#t-lname', 'درس لا يُحفظ أيضًا');
        await p.waitForTimeout(900);
        eq(await p.textContent('#status'), '', 'لا يتكرر الإعلان خلال الدقيقة');
        await p.evaluate(() => {
          window.__full = null;
        });
        await p.fill('#t-lname', 'درس يُحفظ');
        eq(await said(p, /^عاد/), 'عاد الحفظ يعمل، وحُفظ آخر تعديل.');
        ok(
          await p.evaluate(() =>
            Object.keys(localStorage).some(k => /^ts-lesson-/.test(k) && localStorage.getItem(k).includes('درس يُحفظ'))
          ),
          'لم يُحفظ الدرس بعد عودة الحفظ'
        );
        await p.evaluate(() => {
          window.__full = /^muin-design/;
        });
        await go(p, 'd-content');
        await hush(p);
        await p.fill('#title', 'شهادة لا تُحفظ');
        const DK = await p.evaluate(() => 'muin-design-' + Designs.cur.id);
        eq(
          await said(p, /^تعذّر/),
          'تعذّر حفظ التصميم: ذاكرة الحفظ في المتصفح ممتلئة. احفظ نسخة احتياطية من «المزيد»، ثم احذف بعض الدروس أو الخطط القديمة.'
        );
        await p.evaluate(() => {
          window.__full = null;
        });
        await p.fill('#title', 'شهادة تُحفظ');
        eq(await said(p, /^عاد/), 'عاد الحفظ يعمل، وحُفظ آخر تعديل.');
        /* منعٌ لا امتلاء: رسالة أخرى */
        await p.evaluate(() => {
          window.__set0 = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) {
            if (/^muin-design/.test(k)) throw new DOMException('no', 'SecurityError');
            return window.__set0.call(this, k, v);
          };
        });
        await hush(p);
        await p.fill('#title', 'شهادة ممنوعة');
        eq(await said(p, /^تعذّر/), 'تعذّر حفظ التصميم: المتصفح لا يسمح للتطبيق بالحفظ الآن.');
        await p.evaluate(() => {
          Storage.prototype.setItem = window.__set0;
        });
        await p.fill('#title', 'شهادة تُحفظ');
        await said(p, /^عاد الحفظ يعمل/);
        eq(
          await p.evaluate(k => JSON.parse(localStorage.getItem(k)).f.title, DK),
          'شهادة تُحفظ',
          'لم يُحفظ التصميم بعد عودة الحفظ'
        );
        await go(p, 's-backup');
        await p.waitForTimeout(300);
        const bt = await p.textContent('#bkText');
        ok(
          /^مخزن النصوص \(الدروس والخطط والاختبارات والتصاميم\): أقل من ميغابايت من نحو ٥ ميغابايت، أي [٠-٩]+٪\.$/.test(
            bt
          ),
          bt
        );
        await p.evaluate(() => {
          Store.used = () => 4.6 * 1048576;
        });
        await go(p, 's-more');
        await go(p, 's-backup');
        await p.waitForTimeout(300);
        eq(
          await p.textContent('#bkText'),
          'مخزن النصوص (الدروس والخطط والاختبارات والتصاميم): ٤٫٦ ميغابايت من نحو ٥ ميغابايت، أي ٩٢٪. قارب الامتلاء: احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه.'
        );
        await go(p, 's-home');
        await p.waitForTimeout(300);
        ok(await p.isVisible('#bkRemind'), 'لا يظهر تنبيه الرئيسية');
        eq(
          await p.textContent('#bkRemindTxt'),
          'امتلأت ذاكرة الحفظ في المتصفح بنحو ٩٢٪. احفظ نسخة احتياطية، ثم احذف ما لا تحتاجه من الدروس أو الخطط، حتى لا يتوقف الحفظ.'
        );
        ok(!p.errors.length, p.errors.join(' | '));
      } finally {
        await close(p);
      }
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات الإصدار الأول\n\nنجح ${pass} وفشل ${fail} — المدة ${Math.round((Date.now() - t0) / 1000)} ثانية\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(__dirname + '/results-release.md', md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
