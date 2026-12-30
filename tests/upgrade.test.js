// اختبار التحديث والرجوع على بيانات المعلّم الواقعية (tests/fixtures/teacher):
//   الإصدار المنشور قبل إعادة البناء ← هذا الإصدار ← المنشور مرة أخرى، ويُطابق كل مفتاح حرفًا بحرف.
//   واللقطة التلقائية قبل أول تشغيل (src/data/snap.ts): تُحفظ مرة، وتُستعاد، وفشلها لا يمس شيئًا.
// تشغيل: npm run build && node tests/upgrade.test.js      (الرابط المثبت: APP=site node tests/upgrade.test.js)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const T = require('./fixtures/teacher');
const { APP, FILE, ORIGIN } = require('./lib');
const ROOT = path.resolve(__dirname, '..'),
  SITE = APP === 'site';
/* ما كان عند المعلّم قبل إعادة البناء: الملف الواحد المنشور في gh-pages من main 91e5a3d */
const MAIN_REV = '23f0077';
let MAIN = null;
try {
  MAIN = execFileSync('git', ['show', MAIN_REV + ':muin.html'], {
    cwd: ROOT,
    maxBuffer: 64e6,
    stdio: ['ignore', 'pipe', 'ignore']
  });
} catch {
  MAIN = null;
}
const FX = path.join(__dirname, '.fixtures'),
  MAIN_URL = SITE ? ORIGIN + '/main.html' : 'file://' + path.join(FX, 'main.html');
if (!SITE && MAIN) {
  fs.mkdirSync(FX, { recursive: true });
  fs.writeFileSync(path.join(FX, 'main.html'), MAIN);
}

const results = [];
const only = process.env.ONLY && process.env.ONLY.split(',');
async function test(name, fn) {
  if (only && !only.some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    const m = String((e && e.message) || e);
    results.push(m.startsWith('SKIP:') ? ['⏭️', name, m.slice(5)] : ['❌', name, m.slice(0, 1500)]);
  }
  console.log('- ' + results.at(-1).join(' '));
}
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const needMain = () => ok(MAIN, 'SKIP:الإصدار المنشور ' + MAIN_REV + ' غير موجود في هذه النسخة من المستودع');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* أعضاء المقرأة يُربَطون برقم الطالب `sid` عند أول فتح (هوية الطالب الموحّدة): إضافة لا تغيّر شيئًا مما كان.
   يُقبل فرق واحد فقط: عضو فيه `sid` في جهة وليس في الأخرى. وإن وُجد في الجهتين فيجب أن يتطابق،
   وأي فرق آخر في المقرأة يبقى فشلًا. */
const SID_KEYS = ['muin-maqraa'];
const dropAddedSid = (x, y) => {
  if (Array.isArray(x) && Array.isArray(y) && x.length === y.length) {
    x.forEach((v, i) => dropAddedSid(v, y[i]));
  } else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !Array.isArray(y)) {
    if ((typeof x.sid === 'string') !== (typeof y.sid === 'string')) {
      delete x.sid;
      delete y.sid;
    }
    for (const k of Object.keys(x)) if (k in y) dropAddedSid(x[k], y[k]);
  }
};
const sameIgnoringSid = (k, a, b) => {
  if (a === b) return true;
  if (!SID_KEYS.includes(k) || typeof a !== 'string' || typeof b !== 'string') return false;
  try {
    const x = JSON.parse(a),
      y = JSON.parse(b);
    dropAddedSid(x, y);
    return JSON.stringify(x) === JSON.stringify(y);
  } catch {
    return false;
  }
};

/** المفاتيح التي تختلف بين مجموعتين، بوصف قصير */
const diff = (a, b) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter(k => !sameIgnoringSid(k, a[k], b[k]))
    .sort()
    .map(k => {
      if (a[k] == null) return k + ' (زائد)';
      if (b[k] == null) return k + ' (ضاع)';
      let i = 0;
      while (a[k][i] === b[k][i]) i++;
      return `${k} عند ${i}: …${a[k].slice(Math.max(0, i - 20), i + 40)} ← …${b[k].slice(Math.max(0, i - 20), i + 40)}`;
    });
const same = (a, b, what) => {
  const d = diff(a, b);
  ok(!d.length, what + ': ' + d.join(' | '));
};
/** كل ما في قاعدة التطبيق نفسها، والوسائط ببصماتها */
const disk = page =>
  page.evaluate(
    () =>
      new Promise((yes, no) => {
        const q = indexedDB.open('tajweed-studio');
        q.onerror = () => no(String(q.error));
        q.onsuccess = async () => {
          const db = q.result,
            all = s =>
              new Promise(r => {
                const t = db.transaction(s),
                  k = t.objectStore(s).getAllKeys(),
                  v = t.objectStore(s).getAll();
                t.oncomplete = () => r(k.result.map((x, i) => [x, v.result[i]]));
              });
          const kv = Object.fromEntries(await all('kv')),
            media = {};
          for (const [k, m] of await all('media')) {
            const u = new Uint8Array(await m.blob.arrayBuffer());
            media[k] = [m.name || '', m.blob.type, u.length, u.reduce((h, x) => (h * 31 + x) >>> 0, 0)].join('|');
          }
          const v = db.version;
          db.close();
          yes({ kv, media, v });
        };
      })
  );
async function go(ctx, url = FILE, init) {
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(() => {
    window.__ann = [];
    addEventListener('DOMContentLoaded', () => {
      const s = document.getElementById('status');
      new MutationObserver(() => s.textContent && window.__ann.push(s.textContent)).observe(s, { childList: true });
    });
  });
  if (init) await page.addInitScript(init);
  await page.goto(url);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  await page.evaluate(() => PlanCore.init());
  await sleep(1200);
  return page;
}
/** يفتح، ويعيد ما بقي محفوظًا بعد الإغلاق */
async function visit(ctx, url, fn) {
  const page = await go(ctx, url);
  const extra = fn ? await page.evaluate(fn) : null;
  await page.evaluate(() => Store.flush());
  const d = await disk(page);
  /* المنشور يرمي عند الإقلاع خطأً عولج هنا (5.4): يُتسامح به فيه وحده */
  ok(url === MAIN_URL || !page.errors.length, 'أخطاء في الصفحة: ' + page.errors.join(' | '));
  d.ann = await page.evaluate(() => window.__ann);
  d.extra = extra;
  await page.close();
  await sleep(300);
  return d;
}
let browser;
async function ctxOf(name, o) {
  const ctx = await T.context(browser, name, o);
  if (SITE && MAIN)
    await ctx.route(MAIN_URL, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: MAIN }));
  return ctx;
}
/** يفتح المعلّم قائمة الطلاب: من انتهت خطته تُسند له التالية (S.roll). هذا وحده يكتبه التطبيق من نفسه، وفي هذا الإصدار
 *  قد يحدث عند الفتح إن كانت له مقرأة (كان المنشور يخطئ فيها قبل تحميل المصحف)، فتُقارن البيانات بعده في الجهتين */
const list = async () => {
  App.go('u-list');
  await new Promise(r => setTimeout(r, 300));
};
/** كل الشاشات واحدةً واحدة: فتح الشاشة وحده لا يغيّر عمل المعلّم */
const walk = async () => {
  for (const s of [...document.querySelectorAll('section[id]')].map(x => x.id).filter(x => /^[a-z]-/.test(x)))
    try {
      App.go(s);
      await new Promise(r => setTimeout(r, 60));
    } catch {
      /* شاشة تحتاج سياقًا */
    }
  App.go('s-home');
  await new Promise(r => setTimeout(r, 500));
};
/** ما يراه المعلّم من بياناته */
const view = () => ({
  studs: Studs.d.list.map(s => s.name).sort(),
  asg: Studs.d.asg
    .map(
      a =>
        Studs.nameOf(a.sid) +
        ' | ' +
        Studs.S.planName(a) +
        ' | ' +
        [Plans.asg.info(a.id).status, Plans.asg.info(a.id).last]
    )
    .sort(),
  plans: Plans.metas()
    .map(m => m.name)
    .sort(),
  lessons: lib.list.map(x => x.name).sort(),
  exams: Exams.load()
    .list.map(x => x.name)
    .sort(),
  sard: Sard.d.students.map(s => s.name + ' | ' + s.status).sort(),
  groups: Maqraa.d.groups.map(g => g.name + ' | ' + g.members.map(m => m.name))
});

(async () => {
  browser = await chromium.launch();

  for (const n of T.names()) {
    await test(`1.${n[0]} ${n}: المنشور ← هذا ← المنشور، كل مفتاح ووسيط حرفًا بحرف`, async () => {
      needMain();
      const ctx = await ctxOf(n);
      /* الإصدار المنشور ينقل ما قبله أولًا (كما حدث عند المعلّم)، ثم يُفتح مرة ثانية فيستقر */
      await visit(ctx, MAIN_URL, list);
      const a = await visit(ctx, MAIN_URL),
        b = await visit(ctx, FILE),
        c = await visit(ctx, FILE, walk),
        d = await visit(ctx, MAIN_URL);
      same(a.kv, b.kv, 'بعد فتح الجديد');
      same(a.media, b.media, 'الوسائط');
      same(a.kv, c.kv, 'بعد زيارة كل الشاشات');
      same(a.kv, d.kv, 'بعد الرجوع');
      same(a.media, d.media, 'الوسائط بعد الرجوع');
      eq(b.v, a.v, 'إصدار القاعدة');
      ok(!b.ann.some(x => /تنبيه|تعذّر/.test(x)), 'إعلان: ' + b.ann.join(' | '));
      await ctx.close();
    });
    await test(`2.${n[0]} ${n}: من إصدار ذلك اليوم إلى هذا مباشرة، يرى المعلّم ما كان المنشور يُريه`, async () => {
      needMain();
      const x = await ctxOf(n),
        y = await ctxOf(n);
      await visit(x, MAIN_URL, list);
      const a = (await visit(x, MAIN_URL, view)).extra;
      await visit(y, FILE, list);
      const b = (await visit(y, FILE, view)).extra;
      for (const k of Object.keys(a)) eq(b[k], a[k], k);
      await x.close();
      await y.close();
    });
  }

  await test('3.1 لا قاعدة بيانات في المتصفح (localStorage وحده): كل مفتاح كما هو', async () => {
    needMain();
    const d = T.read('d-2026-12-23');
    const ls = { ...Object.fromEntries(Object.entries(d.ls).filter(([k]) => !/^muin\./.test(k))), ...d.kv };
    const ctx = await ctxOf({ ...d, ls, kv: {}, meta: {}, db: 1 });
    await ctx.addInitScript(() => {
      const o = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (n, v) {
        if (/^tajweed-studio/.test(n)) throw new DOMException('denied', 'InvalidStateError');
        return o.call(this, n, v);
      };
    });
    const read = async url => {
      const p = await go(ctx, url);
      const r = await p.evaluate(() => ({
        mode: Store.mode,
        kv: Object.fromEntries(Object.entries(localStorage).filter(([k]) => /^(muin-|ts-)/.test(k)))
      }));
      ok(url === MAIN_URL || !p.errors.length, p.errors.join(' | '));
      await p.close();
      return r;
    };
    await read(MAIN_URL);
    const a = await read(MAIN_URL),
      b = await read(FILE),
      c = await read(MAIN_URL);
    eq([a.mode, b.mode], ['local', 'local'], 'الوضع');
    same(a.kv, b.kv, 'بعد الجديد');
    same(a.kv, c.kv, 'بعد الرجوع');
    for (const k of Object.keys(ls))
      if (/^(muin-plan|muin-exam|ts-lesson)-/.test(k)) ok(b.kv[k] === ls[k], 'تغيّر ' + k);
    await ctx.close();
  });

  const texts = (page, id) => page.evaluate(id => Snap.texts(id), id);
  await test('4.1 اللقطة قبل أول تشغيل: كل ما كان حرفًا بحرف، مرة واحدة لكل إصدار', async () => {
    const d = T.read('d-2026-12-23'),
      ctx = await ctxOf('d-2026-12-23');
    const p = await go(ctx);
    const L = await p.evaluate(() => Snap.list());
    eq([L.length, L[0].why, L[0].keys], [1, 'update', Object.keys(d.kv).length], 'اللقطة');
    same(d.kv, await texts(p, L[0].id), 'اللقطة');
    ok(L[0].release !== 'dev' && L[0].release, 'رقم الإصدار: ' + L[0].release);
    await p.evaluate(async () => {
      Store.set('muin-daily', '{"x":1}');
      await Store.flush();
    });
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    eq(await p.evaluate(() => Snap.list()), L, 'بعد الفتح الثاني');
    /* بلا العلامة (مُسحت) لا يُكتب فوق اللقطة الأولى */
    await p.evaluate(() => localStorage.removeItem('muin.snap'));
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    eq(await p.evaluate(() => Snap.list()), L, 'بعد مسح العلامة');
    await ctx.close();
  });
  await test('4.2 اللقطة من localStorage قبل النقل إلى القاعدة، واستعادتها تعيد الشعار والتوقيع والنصوص', async () => {
    const d = T.read('a-2026-12-11'),
      ctx = await ctxOf('a-2026-12-11'),
      p = await go(ctx),
      L = await p.evaluate(() => Snap.list());
    same(T.texts(d), await texts(p, L[0].id), 'اللقطة');
    const media0 = (await disk(p)).media;
    await p.evaluate(async () => {
      for (const k of Store.keys()) if (/^muin-plan|^muin-id/.test(k)) Store.remove(k);
      await Store.commit({ media: { 'ident-logo': null } });
      await Store.flush();
    });
    const r = await p.evaluate(id => Snap.restore(id), L[0].id);
    eq(r.gone, 0, 'وسائط مفقودة');
    const x = await disk(p),
      strip = o => Object.fromEntries(Object.entries(o).filter(([k]) => !/^muin-bk-|^muin-id-(logo|sig)$/.test(k)));
    same(strip(T.texts(d)), strip(x.kv), 'بعد الاستعادة');
    eq(
      Object.values(x.media)
        .map(v => v.split('|').slice(1).join('|'))
        .sort(),
      Object.values(media0)
        .map(v => v.split('|').slice(1).join('|'))
        .sort(),
      'الوسائط'
    );
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    eq(await p.evaluate(() => [Plans.metas().length > 0, Studs.d.list.length > 0]), [true, true], 'يعمل بعد الاستعادة');
    ok(!p.errors.length, p.errors.join(' | '));
    await ctx.close();
  });
  await test('4.3 الاستعادة تحفظ ما قبلها، والتراجع عنها يعيد كل مفتاح كما كان', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx),
      id = (await p.evaluate(() => Snap.list()))[0].id;
    await p.evaluate(async () => {
      Studs.S.change(d => void (d.list[0].name = 'اسم بعد التحديث'));
      await Store.flush();
    });
    const now = await disk(p);
    const r = await p.evaluate(id => Snap.restore(id), id);
    ok(!/اسم بعد التحديث/.test((await disk(p)).kv['muin-studs']), 'لم تُستعد اللقطة');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.evaluate(id => Snap.restore(id), r.back);
    const x = await disk(p);
    same(now.kv, x.kv, 'بعد التراجع');
    same(now.media, x.media, 'الوسائط');
    await ctx.close();
  });
  await test('4.4 تعذّر حفظ اللقطة: يُقال، ويُفتح التطبيق ولا يتغير شيء، وتُحفظ في الفتح التالي', async () => {
    const d = T.read('d-2026-12-23'),
      ctx = await ctxOf('d-2026-12-23');
    const p = await go(ctx, FILE, () => {
      const o = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...a) {
        if (this.name === 'snaps' && !localStorage.getItem('test.ok'))
          throw new DOMException('quota', 'QuotaExceededError');
        return o.apply(this, a);
      };
    });
    await sleep(1500);
    const ann = await p.evaluate(() => window.__ann);
    ok(
      ann.some(x => /تعذّر حفظ النسخة التلقائية/.test(x)),
      'لم يُقل: ' + ann.join(' | ')
    );
    same(d.kv, (await disk(p)).kv, 'البيانات');
    eq(await p.evaluate(() => Snap.list()), [], 'لقطة ناقصة');
    await p.evaluate(() => localStorage.setItem('test.ok', '1'));
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    eq((await p.evaluate(() => Snap.list())).length, 1, 'لم تُعد المحاولة');
    await ctx.close();
  });
  await test('4.5 فشل الاستعادة في منتصفها لا يغيّر شيئًا', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx),
      a = await disk(p);
    const err = await p.evaluate(async () => {
      Store.set('muin-daily', '{"y":1}');
      await Store.flush();
      const id = (await Snap.list())[0].id,
        o = IDBObjectStore.prototype.put;
      let n = 0;
      IDBObjectStore.prototype.put = function (...x) {
        if (this.name === 'kv' && ++n > 5) throw new DOMException('quota', 'QuotaExceededError');
        return o.apply(this, x);
      };
      const e = await Snap.restore(id).then(
        () => '',
        e => e.name
      );
      IDBObjectStore.prototype.put = o;
      return e;
    });
    eq(err, 'QuotaExceededError', 'لم يفشل');
    same({ ...a.kv, 'muin-daily': '{"y":1}' }, (await disk(p)).kv, 'تغيّر شيء');
    eq(await p.evaluate(() => !!window.__restoring), false, 'بقي الحفظ موقوفًا');
    await ctx.close();
  });
  await test('4.6 تبقى أول لقطة وآخر لقطتين، ومستخدم جديد بلا لقطة', async () => {
    const ctx = await ctxOf('d-2026-12-23');
    let p = await go(ctx);
    for (const [i, day] of ['2026-12-24', '2026-12-25', '2026-12-26'].entries()) {
      await ctx.clock.setFixedTime(new Date(day + 'T08:00:00+03:00'));
      /* إصدار آخر: يتغيّر رقمه في كتلة release قبل أن يقرأه البدء */
      await p.close();
      p = await go(
        ctx,
        FILE,
        `(${i => {
          const q = Document.prototype.querySelector;
          Document.prototype.querySelector = function (s) {
            return s === 'script[data-part="release"]'
              ? { dataset: { src: './assets/release-t' + i + '.js' } }
              : q.call(this, s);
          };
        }})(${i})`
      );
    }
    const L = await p.evaluate(() => Snap.list());
    eq(L.map(x => x.release).slice(0, 2), ['release-t2.js', 'release-t1.js'], 'آخر لقطتين');
    eq([L.length, new Date(L[2].t).getUTCDate()], [3, 23], 'أول لقطة');
    await ctx.close();
    const c2 = await browser.newContext(),
      p2 = await go(c2);
    eq(await p2.evaluate(() => Snap.list()), [], 'مستخدم جديد');
    await c2.close();
  });

  await test('5.1 فهارس الدروس والخطط والاختبارات تالفة أو ضائعة: تُبنى من السجلات، ولا يسقط شيء من المناهج والإسنادات', async () => {
    const kv = T.texts(T.read('d-2026-12-23'));
    const c0 = await ctxOf('d-2026-12-23'),
      a = (await visit(c0, FILE, view)).extra;
    await c0.close();
    for (const [i, bad] of [['plans-index', 'lessons-index', 'exams-index'], ['plans-index-gone']].entries()) {
      const ctx = await ctxOf('d-2026-12-23', { kv: T.damage(kv, ...bad) }),
        p = await go(ctx);
      eq(await p.evaluate(view), a, 'ما يراه المعلّم ' + i);
      await p.evaluate(() => Curr.S.change(d => void Curr.M.addFolder(d, null, 'فرع جديد')));
      const refs = s => JSON.stringify(JSON.parse(s).f).match(/"t":"p","id":"[^"]+/g);
      eq(
        refs((await disk(p)).kv['muin-curr']) || refs(await p.evaluate(() => Store.get('muin-curr'))),
        refs(kv['muin-curr']),
        'المناهج'
      );
      ok(!p.errors.length, p.errors.join(' | '));
      await ctx.close();
    }
  });
  await test('5.2 خطة طالب خاصة تُؤرَّخ من شاشتها: لوحة اليوم لا تبقى تقول «بلا تاريخ»', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx);
    const r = await p.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)),
        s = Studs.byName('تركي البقمي'),
        a = Studs.d.asg.find(x => x.sid === s.id),
        why = () =>
          Studs.needs()
            .filter(n => n.sid === s.id)
            .map(n => n.why)
            .join();
      App.go('s-home');
      await w(200);
      const o = { own: !!a.own, a: why() };
      Plans.asg.open(a.id);
      App.go('p-sched');
      await w(200);
      Plans.plan.sched = { start: '2026-12-27', days: [0, 1, 2, 3, 4], cal: 'hijri', offL: [], off: [] };
      Plans.save();
      App.go('s-home');
      await w(400);
      return { ...o, b: why(), st: Studs.S.info(a.id).status, home: document.querySelector('#s-home').innerText };
    });
    ok(r.own && /بلا تاريخ/.test(r.a), 'البداية: ' + JSON.stringify(r));
    ok(
      !/بلا تاريخ/.test(r.b) && r.st === 'up' && !/تركي البقمي\s+خطته بلا تاريخ/.test(r.home),
      'بقي: ' + r.b + ' ' + r.home
    );
    await ctx.close();
  });
  await test('5.3 خطة قصيرة تبدأ في إجازة طويلة تُؤرَّخ بعدها، والحال يتبدّل بمرور الأيام بلا إعادة فتح', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx);
    const n = await p.evaluate(() => {
      Store.set(
        'muin-hol',
        JSON.stringify({ v: 1, list: [{ id: 'h', name: 'الصيف', f: '2027-06-06', t: '2027-08-28' }] })
      );
      const f = (days, n) => PlanDraw.schedule({ sched: { start: '2027-06-06', days, off: [] } }, n).length;
      return [f([0, 1, 2, 3, 4], 1), f([0, 1, 2, 3, 4], 5), f([0], 8)];
    });
    eq(n, [1, 5, 8], 'عدد التواريخ');
    const st = () => p.evaluate(() => Studs.d.asg.map(a => [Studs.S.info(a.id).status, Plans.asg.info(a.id).status]));
    await st();
    await ctx.clock.setFixedTime(new Date('2027-02-20T08:00:00+03:00'));
    for (const [memo, truth] of await st()) eq(memo, truth, 'حال الإسناد بعد شهرين');
    await ctx.close();
  });

  await test('5.4 المقرأة بعد الإقلاع وفيها طلاب بخطط مؤرخة: تظهر مجموعاتها ودروسهم، ولا خطأ', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx),
      r = await p.evaluate(async () => {
        App.go('q-hub');
        await new Promise(r => setTimeout(r, 400));
        return {
          text: document.querySelector('#q-hub').innerText,
          n: Maqraa.d.groups.flatMap(g => g.members).filter(m => Maqraa.S.itemsOf(m.name).length).length
        };
      });
    ok(/مقرأة العصر/.test(r.text) && r.n > 0, JSON.stringify(r));
    ok(!p.errors.length, p.errors.join(' | '));
    await ctx.close();
  });
  await test('5.5 فتح التطبيق في يوم آخر لا يغيّر حرفًا مما في المخزن', async () => {
    const d = T.read('d-2026-12-23'),
      ctx = await ctxOf('d-2026-12-23', { now: '2026-12-23T18:00:00+03:00' });
    same(d.kv, (await visit(ctx, FILE)).kv, 'بعد الفتح');
    await ctx.close();
  });

  /** يختار ملف نسخة في «النسخ الاحتياطي» */
  const pickBk = async (p, name) => {
    await p.evaluate(() => App.go('s-backup'));
    await p.setInputFiles('#bkFile', { name: 'نسخة.zip', mimeType: 'application/zip', buffer: await T.backup(name) });
    await p.waitForFunction(() => !document.querySelector('#bkInfo').hidden);
  };
  const reloaded = (p, id) =>
    Promise.all([p.waitForEvent('framenavigated', { timeout: 60000 }), p.click(id)]).then(async () => {
      await p.waitForSelector('body[data-ready]');
      await p.waitForFunction(() => window.__ann.some(x => /اكتملت الاستعادة/.test(x)), null, { timeout: 15000 });
      return p.evaluate(() => window.__ann.find(x => /اكتملت الاستعادة/.test(x)));
    });
  await test('6.1 «مع الإبقاء»: يُقال ما بقي ولم يؤخذ من النسخة', async () => {
    const ctx = await ctxOf('c-2026-12-18', { now: '2026-12-23T10:00:00+03:00' }),
      p = await go(ctx);
    await pickBk(p, 'd-2026-12-23');
    const studs = await p.evaluate(() => Store.get('muin-studs')),
      m = (await p.click('#bkMerge'), await p.waitForSelector('#s-ask[open]'), await reloaded(p, '#s-askYes'));
    ok(/ولم يؤخذ من النسخة: .*الطلاب وخططهم المسندة/.test(m) && /ترتيب المناهج/.test(m), m);
    eq(await p.evaluate(() => Store.get('muin-studs')), studs, 'تغيّر الطلاب');
    await ctx.close();
  });
  await test('6.2 «استبدل كل ما عندي»: نسخة تلقائية قبله، واستعادتها تعيد كل نص وتسجيل', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx),
      a = await disk(p);
    await pickBk(p, 'a-2026-12-11');
    await p.click('#bkReplace');
    await p.waitForSelector('#s-ask[open]');
    const m = await reloaded(p, '#s-askYes');
    ok(/حُفظت قبل ذلك نسخة تلقائية/.test(m), m);
    const L = (await p.evaluate(() => Snap.list())).filter(x => x.why === 'replace');
    eq(L.length, 1, 'اللقطة');
    await p.evaluate(async id => (await Snap.restore(id), await Store.flush()), L[0].id);
    const b = await disk(p),
      nb = o => Object.fromEntries(Object.entries(o).filter(([k]) => !/^muin-bk-/.test(k)));
    same(nb(a.kv), nb(b.kv), 'النصوص');
    for (const k of Object.keys(a.media)) eq(b.media[k], a.media[k], 'الوسيط ' + k);
    await ctx.close();
  });
  await test('6.3 تعذّرت النسخة التلقائية قبل الاستبدال: لا يتغير شيء إلا بتأكيد صريح', async () => {
    const ctx = await ctxOf('d-2026-12-23'),
      p = await go(ctx);
    await p.evaluate(() => {
      const o = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (...a) {
        if (this.name === 'snaps') throw new DOMException('quota', 'QuotaExceededError');
        return o.apply(this, a);
      };
    });
    const a = await disk(p);
    await pickBk(p, 'a-2026-12-11');
    /* النافذة الثانية: لا نسخة، والتركيز على «إلغاء» */
    const second = async () => {
      await p.click('#bkReplace');
      await p.click('#s-askYes');
      await p.waitForFunction(() => /تعذّر حفظ نسخة تلقائية/.test(document.getElementById('s-askP').textContent));
      await p.waitForSelector('#s-ask[open]');
    };
    await second();
    await p.click('#s-askNo');
    await p.waitForFunction(() => window.__ann.some(x => /لم يتغير شيء/.test(x)));
    same(a.kv, (await disk(p)).kv, 'تغيّر شيء');
    await second();
    const m = await reloaded(p, '#s-askYes');
    ok(/استُبدل كل شيء/.test(m) && !/نسخة تلقائية/.test(m), m);
    await ctx.close();
  });

  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length,
    f = path.join(__dirname, `results-upgrade${SITE ? '-site' : ''}.md`);
  if (!only)
    fs.writeFileSync(
      f,
      `# نتائج اختبار التحديث والرجوع${SITE ? ' (الرابط المثبت)' : ''}\n\nنجح ${results.filter(r => r[0] === '✅').length} من ${results.length}\n\n` +
        results.map(r => '- ' + r.join(' ')).join('\n') +
        '\n'
    );
  process.exit(bad ? 1 : 0);
})();
