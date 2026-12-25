// المرحلة ٣أ: الأمان وصدق الحفظ.
// تأكيد الدمج بعدد الخطط ولقطته، وشاشة «لقطات الأمان» واسترجاعها، و«ارجع إلى خطة المنهج» بتأكيد ولقطة،
// وخطة الطالب التي يتعذّر حفظها (تبقى تعديلاتها ظاهرة وتُعلن الفشل)، وألا يمحو إعلانٌ إعلانَ الفشل، وألا يُعلن نجاح قبل تأكد الكتابة.
// تشغيل: npm run build && bash tests/run.sh safety        (APP=site للرابط المثبت)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const { FILE, external, results: resFile, sure } = require('./lib');
const ROOT = path.resolve(__dirname, '..');
const JSZip = require(path.join(ROOT, 'node_modules', 'jszip'));

const results = [];
let browser;
const only = process.env.ONLY && process.env.ONLY.split(',');
async function T(name, fn) {
  if (only && !only.some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 1500)]);
  }
  console.log('- ' + results.at(-1).join(' '));
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ready = p => p.waitForSelector('body[data-ready]', { timeout: 60000 });

/** يُفشل حفظ اللقطات (قاعدة اللقطات وحدها) متى رُفع __nosnap، ويُفشل مخزن النصوص لمفاتيح تطابق __full */
const INJECT = `(()=>{const o=IDBObjectStore.prototype.put;window.__nosnap=false;window.__full=null;
 IDBObjectStore.prototype.put=function(v,k){
  if(this.name==='snaps'&&window.__nosnap)throw new DOMException('quota','QuotaExceededError');
  if(this.name==='kv'&&window.__full&&window.__full.test(k))throw new DOMException('full','QuotaExceededError');
  return o.apply(this,arguments)}})()`;

async function open(ctx, o = {}) {
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => r.abort());
  await p.addInitScript(INJECT);
  if (o.noIdb)
    await p.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { get: () => undefined });
    });
  if (o.memory)
    await p.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { get: () => undefined });
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('denied', 'SecurityError');
        }
      });
    });
  await p.goto(FILE);
  await ready(p);
  return p;
}
const fresh = async o => open(await browser.newContext({ viewport: { width: 390, height: 844 } }), o);
const close = p =>
  p
    .context()
    .close()
    .catch(() => {});
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const status = p => p.evaluate(() => document.getElementById('status').textContent);
async function said(p, re, ms = 10000) {
  const end = Date.now() + ms;
  let t = '';
  while (Date.now() < end) {
    t = await status(p);
    if (re.test(t)) return t;
    await sleep(100);
  }
  throw new Error('لم يُعلَن ' + re + ' — المعلَن: «' + t + '»');
}
const hush = p => p.evaluate(() => (document.getElementById('status').textContent = ''));
const focused = p =>
  p.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement && document.activeElement.id)))
      )
  );
const cur = p => p.evaluate(() => App.current());
const snaps = p => p.evaluate(() => Snap.list());
const norm = t => t.replace(/[\u200e\u200f\u061c]/g, '');

/** يضغط زرًا ثم يبقى الحوار مفتوحًا: يعيد نصه، ويضغط تأكيدًا أو إلغاءً دون انتظار ما بعده (فقد تُعاد الصفحة) */
async function dialog(p) {
  await p.waitForSelector('#s-ask[open]', { timeout: 5000 });
  return p.evaluate(() => ({
    title: document.getElementById('s-askT').textContent,
    text: document.getElementById('s-askP').textContent,
    yes: document.getElementById('s-askYes').textContent,
    no: document.getElementById('s-askNo').textContent,
    on: document.activeElement && document.activeElement.id
  }));
}
const yes = p => p.evaluate(() => document.getElementById('s-askYes').click());
/** يضغط فتُعاد الصفحة فعلًا (لا تنقّلٌ داخل الصفحة بالتاريخ): علامة في الصفحة القديمة تزول في الجديدة */
const navAnd = async (p, f) => {
  await p.evaluate(() => (window.__old = true));
  await f();
  await p.waitForFunction(() => !window.__old, null, { timeout: 60000 });
  await ready(p);
};

/** خطط تقسيم بأسمائها، ثم يُضبط upd في الفهرس. يعيد أرقامها (وتُعاد الصفحة ليقرأ القسم الفهرس) */
async function plansOf(p, specs) {
  const ids = await p.evaluate(async specs => {
    await PlanCore.init();
    const out = [];
    for (const [name] of specs) {
      await Plans.create({
        type: 'split',
        portion: 'الحزب ٦٠',
        n: 3,
        extra: 'end',
        snap: false,
        rev: false,
        ms: 'auto'
      });
      Plans.plan.name = name;
      Plans.plan.autoName = false;
      Plans.save();
      out.push(Plans.plan.id);
    }
    await Store.flush();
    const idx = JSON.parse(Store.get('muin-plans'));
    specs.forEach(([, u], i) => (idx.list.find(m => m.id === out[i]).upd = u));
    Store.set('muin-plans', JSON.stringify(idx));
    await Store.flush();
    return out;
  }, specs);
  await p.reload();
  await ready(p);
  return ids;
}
const planName = (p, id) => p.evaluate(id => JSON.parse(Store.get('muin-plan-' + id)).name, id);
const idxName = (p, id) => p.evaluate(id => JSON.parse(Store.get('muin-plans')).list.find(m => m.id === id).name, id);
let zn = 0;
/** ملف نسخة احتياطية من نصوص: kv مفاتيحه ونصوصه */
async function zipOf(kv) {
  const z = new JSZip();
  z.file(
    'backup.json',
    JSON.stringify({
      app: 'muin',
      kind: 'backup',
      v: 1,
      created: Date.now() - 3600e3,
      ver: 'test',
      lessons: 0,
      media: 0,
      names: []
    })
  );
  z.file('storage.json', JSON.stringify(kv));
  const f = path.join(ROOT, 'tests', '.fixtures-safety-' + process.pid + '-' + ++zn + '.zip');
  fs.writeFileSync(f, await z.generateAsync({ type: 'nodebuffer' }));
  cleanup.push(f);
  return f;
}
const cleanup = [];
/** نسخة تحمل الخطط: ما في ids الأولى أحدث (تستبدل)، وما في old أقدم (لا تستبدل)، وخطة جديدة وحدها في النسخة */
async function planZip(p, newer, older, extra) {
  const src = await p.evaluate(
    ids =>
      Object.fromEntries(
        ids.map(i => ['muin-plan-' + i, Store.get('muin-plan-' + i)]).concat([['muin-plans', Store.get('muin-plans')]])
      ),
    [...newer, ...older]
  );
  const idx = JSON.parse(src['muin-plans']);
  const kv = { 'muin-plans': null };
  const list = [];
  for (const m of idx.list) {
    if (newer.includes(m.id)) {
      const b = JSON.parse(src['muin-plan-' + m.id]);
      b.name = 'جديدة ' + m.name;
      kv['muin-plan-' + m.id] = JSON.stringify(b);
      list.push({ ...m, name: 'جديدة ' + m.name, upd: 9e12 });
    } else if (older.includes(m.id)) {
      kv['muin-plan-' + m.id] = src['muin-plan-' + m.id];
      list.push({ ...m, upd: 1 });
    }
  }
  if (extra) {
    const b = JSON.parse(src['muin-plan-' + newer[0]]);
    b.id = 'zz-only';
    b.name = 'خطة في النسخة وحدها';
    kv['muin-plan-zz-only'] = JSON.stringify(b);
    list.push({ ...idx.list[0], id: 'zz-only', name: b.name, upd: 5e12 });
  }
  kv['muin-plans'] = JSON.stringify({ cur: idx.cur, list });
  return zipOf(kv);
}
async function pick(p, f) {
  await p.evaluate(() => App.go('s-backup'));
  await hush(p);
  await p.setInputFiles('#bkFile', f);
  await p.waitForFunction(() => !document.querySelector('#bkInfo').hidden);
}

/* خطة منهج وطالب وإسناد، ثم نسخة خاصة معدّلة. يعيد {pid, sid, a, own} */
async function student(p, own) {
  return p.evaluate(async own => {
    await PlanCore.init();
    await Plans.create({ type: 'split', portion: 'الحزب ٦٠', n: 5, extra: 'end', snap: false, rev: false, ms: 'auto' });
    const pid = Plans.plan.id;
    Plans.plan.sched = { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
    Plans.save();
    let sid = '',
      a = '';
    Studs.S.change(d => {
      Studs.M.addStuds(d, ['أحمد'], '');
    });
    sid = Studs.byName('أحمد').id;
    Studs.S.change(d => {
      a = Studs.M.addAsg(d, {
        sid,
        pid,
        name: 'خطة',
        sched: { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
      }).id;
    });
    let ownId = '';
    if (own) {
      Plans.asg.open(a);
      Plans.plan.title = 'خطة أحمد الخاصة';
      Plans.save();
      ownId = Studs.asg(a).own;
    }
    await Store.flush();
    return { pid, sid, a, own: ownId };
  }, own);
}

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) الدمج ---------- */
  await T('1.1 الدمج ثم «إلغاء» في التأكيد: لا لقطة جديدة، وتبقى خطتك كما هي، ويعود التركيز إلى زر الدمج', async () => {
    const p = await fresh();
    const [A, B] = await plansOf(p, [
      ['خطتي القديمة', 1000],
      ['خطة ثانية', 1000]
    ]);
    await pick(p, await planZip(p, [A], [B]));
    const before = await snaps(p);
    await p.click('#bkMerge');
    const d = await dialog(p);
    ok(d.title === 'ادمج النسخة مع ما عندك؟', d.title);
    ok(/^ستُستبدل خطة واحدة عندك بما في النسخة\./.test(d.text) && /لقطة أمان قبل الدمج/.test(d.text), d.text);
    eq(d.on, 's-askNo', 'التركيز يبدأ على الإلغاء');
    await sure(p, 1);
    await said(p, /^لم يتغير شيء\.$/);
    eq((await snaps(p)).length, before.length, 'لقطة جديدة بعد الإلغاء');
    eq(await planName(p, A), 'خطتي القديمة', 'الخطة');
    eq(await focused(p), 'bkMerge', 'التركيز');
    eq(await p.evaluate(() => [!!window.__restoring, !!window.__exp]), [false, false], 'علامة الاستعادة');
    ok(await p.evaluate(() => !document.getElementById('bkMerge').disabled), 'الزر معطّل');
    noErr(p);
    await close(p);
  });

  await T(
    '1.2 الدمج بالتأكيد: لقطة محفوظة قبله، والعدد في الحوار يساوي ما يُعلَن بعده (خطتان)، وتُعاد الصفحة بالرسالة نفسها',
    async () => {
      const p = await fresh();
      const [A, B, C] = await plansOf(p, [
        ['الأولى', 1000],
        ['الثانية', 1000],
        ['الثالثة', 9e12]
      ]);
      await pick(p, await planZip(p, [A, B], [C], true));
      const before = await snaps(p);
      await p.click('#bkMerge');
      const d = await dialog(p);
      ok(/^ستُستبدل خطتان عندك بما في النسخة\./.test(d.text), d.text);
      eq(d.yes, 'ادمج واستبدل خطتين');
      await navAnd(p, () => yes(p));
      const m = await said(p, /^اكتملت الاستعادة/);
      ok(/حُدّثت خطتان إلى نسختها الأحدث/.test(m) && /أُضيفت خطة واحدة/.test(m), m);
      const after = await snaps(p);
      eq(after.length, before.length + 1, 'لقطة واحدة');
      eq([after[0].why, after[0].plans], ['restore', 3], 'لقطة الدمج بخططك قبله');
      const txt = await p.evaluate(id => Snap.texts(id), after[0].id);
      eq(JSON.parse(txt['muin-plan-' + A]).name, 'الأولى', 'محتوى اللقطة هو ما قبل الدمج');
      eq(await planName(p, A), 'جديدة الأولى', 'الدمج تمّ');
      noErr(p);
      await close(p);
    }
  );

  await T('1.3 العدد صفر يُؤكَّد أيضًا: «لن تُستبدل أي خطة»، وبنسخة قديمة بلا خطط', async () => {
    const p = await fresh();
    const [A] = await plansOf(p, [['خطتي', 5e12]]);
    await pick(p, await zipOf({ 'ts-lessons-v2': '[]', 'muin-xscale': '1' }));
    await p.click('#bkMerge');
    const d = await dialog(p);
    ok(/^لن تُستبدل أي خطة عندك\./.test(d.text), d.text);
    eq(d.yes, 'ادمج بلا استبدال');
    await navAnd(p, () => yes(p));
    const m = await said(p, /^اكتملت الاستعادة/);
    ok(!/حُدّثت/.test(m), m);
    eq(await planName(p, A), 'خطتي');
    eq((await snaps(p)).filter(x => x.why === 'restore').length, 1, 'لقطة الدمج');
    await close(p);
  });

  await T(
    '1.4 فشل حفظ اللقطة يوقف الدمج: لا يتغير شيء، والنص يذكر السبب في الصفحة وفي الإعلان، والأزرار تعود والتركيز على الدمج',
    async () => {
      const p = await fresh();
      const [A] = await plansOf(p, [['خطتي القديمة', 1000]]);
      await pick(p, await planZip(p, [A], []));
      const before = await snaps(p);
      await p.evaluate(() => (window.__nosnap = true));
      await p.click('#bkMerge');
      await dialog(p);
      await yes(p);
      const m = await said(p, /^لم يتغير شيء\. تعذّر حفظ لقطة الأمان: تعذّرت الكتابة\. لم يُدمج شيء\./);
      eq(
        norm(await p.textContent('#bkFail')),
        'لم يتغير شيء. تعذّر حفظ لقطة الأمان: تعذّرت الكتابة. لم يُدمج شيء.',
        'النص الثابت في الصفحة'
      );
      ok(await p.isVisible('#bkFail'), 'ظاهر');
      eq(await p.getAttribute('#bkMerge', 'aria-describedby'), 'bkFail');
      eq(await planName(p, A), 'خطتي القديمة', 'الخطة');
      eq((await snaps(p)).length, before.length, 'لقطة ناقصة');
      eq(
        await p.evaluate(() =>
          ['bkMerge', 'bkReplace', 'bkCancel', 'bkPick'].map(i => document.getElementById(i).disabled)
        ),
        [false, false, false, false]
      );
      eq(await focused(p), 'bkMerge');
      eq(await p.evaluate(() => [!!window.__restoring, !!window.__exp]), [false, false]);
      eq(await cur(p), 's-backup', 'بقي في مكانه');
      /* وبعد زوال السبب يتم الدمج */
      await p.evaluate(() => (window.__nosnap = false));
      await p.click('#bkMerge');
      await dialog(p);
      await navAnd(p, () => yes(p));
      eq(await planName(p, A), 'جديدة خطتي القديمة', 'الدمج بعد زوال السبب');
      ok(m.length > 10);
      await close(p);
    }
  );

  await T('1.5 فشل الإعلان لا يمحوه إعلان عادي بعد ثانيتين، ثم يعود الإعلان كما كان بعد انقضاء الحجز', async () => {
    const p = await fresh();
    const [A] = await plansOf(p, [['خطتي القديمة', 1000]]);
    await pick(p, await planZip(p, [A], []));
    await p.evaluate(() => (window.__nosnap = true));
    await p.click('#bkMerge');
    await dialog(p);
    await yes(p);
    const F = 'لم يتغير شيء. تعذّر حفظ لقطة الأمان: تعذّرت الكتابة. لم يُدمج شيء.';
    await said(p, /^لم يتغير شيء\. تعذّر حفظ/);
    await sleep(2000);
    await p.evaluate(() => Studs.S.announce('إعلان عادي من قسم آخر'));
    const t = await said(p, /إعلان عادي/);
    ok(t.startsWith(F), 'الفشل أولًا: ' + t);
    await sleep(7000);
    await p.evaluate(() => Studs.S.announce('إعلان بعد الحجز'));
    eq(await said(p, /إعلان بعد الحجز/), 'إعلان بعد الحجز', 'يعود عاديًا');
    await close(p);
  });

  await T('1.6 ضغط زر الدمج مرتين: حوار واحد ولقطة واحدة', async () => {
    const p = await fresh();
    const [A] = await plansOf(p, [['خطتي القديمة', 1000]]);
    await pick(p, await planZip(p, [A], []));
    const before = (await snaps(p)).length;
    await p.evaluate(() => {
      const b = document.getElementById('bkMerge');
      b.click();
      b.click();
    });
    await dialog(p);
    eq(await p.evaluate(() => document.querySelectorAll('dialog[open]').length), 1, 'حوار واحد');
    await navAnd(p, () => yes(p));
    eq((await snaps(p)).length, before + 1, 'لقطة واحدة');
    await close(p);
  });

  await T(
    '1.7 وضع local (بلا مخزن لقطات) والدمج: يتوقف بلا تغيير ويقول السبب. ووضع memory: لا يسأل ويقول إن الحفظ غير ممكن',
    async () => {
      const p = await fresh({ noIdb: true });
      eq(await p.evaluate(() => Store.mode), 'local');
      await p.evaluate(async () => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 3,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        Plans.plan.name = 'خطة محلية';
        Plans.plan.autoName = false;
        Plans.save();
      });
      await pick(p, await zipOf({ 'muin-xscale': '1' }));
      await p.click('#bkMerge');
      await dialog(p);
      await yes(p);
      await said(p, /^لم يتغير شيء\. تعذّر حفظ لقطة الأمان: هذا المتصفح لا يتيح مخزن اللقطات\. لم يُدمج شيء\./);
      eq(await p.evaluate(() => JSON.parse(Store.get('muin-plans')).list[0].name), 'خطة محلية');
      await close(p);
      const m = await fresh({ memory: true });
      eq(await m.evaluate(() => Store.mode), 'memory', 'لم يُنتج وضع memory');
      await pick(m, await zipOf({ 'muin-xscale': '1' }));
      await m.click('#bkMerge');
      await said(m, /^لا يمكن الاستعادة هنا/);
      ok(!(await m.evaluate(() => document.getElementById('s-ask').open)), 'سأل في وضع بلا حفظ');
      await close(m);
    }
  );

  /* ---------- ٢) شاشة لقطات الأمان ---------- */
  await T(
    '2.1 شاشة لقطات الأمان بلوحة المفاتيح: العنوان يأخذ التركيز، الأحدث أولًا، كل زر بسببه ووقته وما فيه، والاسترجاع بعد تأكيد يعيد الخطة القديمة بعد حفظ لقطة للحال الحالية',
    async () => {
      const p = await fresh();
      const [A] = await plansOf(p, [['خطتي القديمة', 1000]]);
      await pick(p, await planZip(p, [A], []));
      await p.click('#bkMerge');
      await dialog(p);
      await navAnd(p, () => yes(p));
      eq(await planName(p, A), 'جديدة خطتي القديمة');
      await p.evaluate(() => Snap.take(true));
      /* بلوحة المفاتيح وحدها */
      await p.evaluate(() => App.go('s-backup'));
      await p.focus('#snapOpen');
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => App.current() === 's-snaps');
      await p.waitForSelector('#snapList button');
      eq(await focused(p), 'scrTitle', 'العنوان');
      eq(norm(await p.textContent('#scrTitle')), 'لقطات الأمان');
      const rows = (
        await p.$$eval('#snapList li', L =>
          L.map(x => ({ n: x.querySelectorAll('button').length, t: x.innerText.replace(/\s+/g, ' ').trim() }))
        )
      ).map(r => ({ ...r, t: norm(r.t) }));
      const list = await snaps(p);
      eq(rows.length, list.length);
      ok(
        rows.every(r => r.n === 1),
        'زر واحد في كل صف'
      );
      ok(
        rows[0].t.startsWith('قبل استبدال كل البيانات من نسخة احتياطية، ') &&
          /الساعة/.test(rows[0].t) &&
          /خطة واحدة/.test(rows[0].t),
        rows[0].t
      );
      ok(
        rows[1].t.startsWith('قبل دمج أو استرجاع أو رجوع إلى خطة المنهج، ') && /الساعة \d|الساعة [٠-٩]/.test(rows[1].t),
        rows[1].t
      );
      ok(list[0].t >= list[1].t, 'الأحدث أولًا');
      ok(/عندك لقطتان، من الأحدث إلى الأقدم/.test(await p.textContent('#snapNote')), await p.textContent('#snapNote'));
      ok(await p.evaluate(() => document.querySelector('#snapList').tagName === 'UL'), 'قائمة أصلية');
      /* إلغاء الاسترجاع: لا لقطة ولا تغيير ويعود التركيز إلى الزر */
      const btn = i => `#snapList li:nth-child(${i}) button`;
      await p.focus(btn(2));
      await p.keyboard.press('Enter');
      const d = await dialog(p);
      ok(
        d.title === 'استرجع هذه اللقطة؟' &&
          /وتُعاد الصفحة بعد الاسترجاع\./.test(d.text) &&
          /تُحفظ أولًا لقطة لحالك الآن/.test(d.text),
        d
      );
      eq(d.on, 's-askNo');
      await p.keyboard.press('Enter');
      await p.waitForSelector('#s-ask:not([open])', { state: 'attached' });
      await said(p, /^لم يتغير شيء\.$/);
      eq((await snaps(p)).length, list.length, 'لقطة بعد الإلغاء');
      eq(await planName(p, A), 'جديدة خطتي القديمة');
      eq(
        await p.evaluate(
          () =>
            document.activeElement.parentElement &&
            document.activeElement.parentElement.matches('#snapList li:nth-child(2)')
        ),
        true,
        'التركيز عاد إلى الزر'
      );
      /* استرجاع لقطة الدمج بعد التأكيد */
      await p.keyboard.press('Enter');
      await dialog(p);
      await navAnd(p, () => yes(p));
      eq(await planName(p, A), 'خطتي القديمة', 'عادت الخطة القديمة');
      const m = await said(p, /^اكتمل الاسترجاع\./);
      ok(/وحُفظت قبله لقطة بحالك السابق/.test(m), m);
      const after = await snaps(p);
      eq(after.length, list.length + 1, 'لقطة للحال الحالي');
      const back = after.find(x => !list.some(y => y.id === x.id));
      const bt = await p.evaluate(id => Snap.texts(id), back.id);
      eq(JSON.parse(bt['muin-plan-' + A]).name, 'جديدة خطتي القديمة', 'اللقطة الجديدة هي الحال قبل الاسترجاع');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 لقطات الأمان بلا لقطات: جملة ثابتة بدل قائمة فارغة. وفشل حفظ لقطة الحال الحالي يوقف الاسترجاع ويقول السبب',
    async () => {
      const p = await fresh();
      await p.evaluate(() => App.go('s-snaps'));
      await p.waitForFunction(() => /لا توجد لقطات/.test(document.getElementById('snapNote').textContent));
      ok(await p.evaluate(() => document.getElementById('snapList').hidden), 'قائمة فارغة ظاهرة');
      eq(norm(await p.textContent('#snapNote')), 'لا توجد لقطات أمان بعد. تُحفظ تلقائيًا قبل التحديث والدمج والاسترجاع.');
      await close(p);
      const q = await fresh();
      const [A] = await plansOf(q, [['خطتي القديمة', 1000]]);
      await q.evaluate(() => Snap.take(false));
      await q.evaluate(() => {
        const P = JSON.parse(Store.get('muin-plans'));
        P.list[0].name = 'اسم بعد اللقطة';
        Store.set('muin-plans', JSON.stringify(P));
        return Store.flush();
      });
      await q.evaluate(() => App.go('s-snaps'));
      await q.waitForSelector('#snapList button');
      const before = await snaps(q);
      await q.evaluate(() => (window.__nosnap = true));
      await q.click('#snapList li:nth-child(1) button');
      await dialog(q);
      await yes(q);
      const t = await said(q, /^لم يتغير شيء من بياناتك\. تعذّر الاسترجاع: تعذّرت الكتابة\./);
      eq(norm(await q.textContent('#snapFail')), norm(t), 'النص الثابت');
      eq(await idxName(q, A), 'اسم بعد اللقطة', 'البيانات');
      eq((await snaps(q)).length, before.length);
      eq(await q.evaluate(() => [!!window.__restoring, !!window.__exp]), [false, false], 'الحفظ لا يتجمد');
      eq(
        await q.evaluate(() => document.activeElement.closest('li') && document.activeElement.tagName),
        'BUTTON',
        'التركيز على الزر'
      );
      await close(q);
    }
  );

  /* ---------- ٣) ارجع إلى خطة المنهج ---------- */
  await T(
    '3.1 «ارجع إلى خطة المنهج»: الإلغاء يبقي التعديلات ولا لقطة، والتأكيد يحفظ لقطة بالنسخة الخاصة قبل الحذف ويمكن استرجاعها',
    async () => {
      const p = await fresh();
      const { a, own } = await student(p, true);
      ok(own, 'نسخة خاصة');
      await p.evaluate(a => {
        Studs.S.st.aid = a;
        App.go('u-asg');
      }, a);
      await p.waitForSelector('#u-aUnown');
      const before = await snaps(p);
      await hush(p);
      await p.click('#u-aUnown');
      const d = await dialog(p);
      ok(
        d.title === 'ترجع إلى خطة المنهج؟' &&
          d.no === 'أبقِ تعديلاتي' &&
          /أحمد/.test(d.text) &&
          /لقطة أمان/.test(d.text) &&
          /خطة أحمد الخاصة/.test(d.text),
        d
      );
      eq(d.on, 's-askNo');
      await sure(p, 1);
      await said(p, /^لم يتغير شيء\. بقيت تعديلاته على خطته\.$/);
      eq((await snaps(p)).length, before.length, 'لقطة بعد الإلغاء');
      eq(await p.evaluate(a => Studs.asg(a).own, a), own, 'النسخة الخاصة بقيت');
      eq(await focused(p), 'u-aUnown');
      await hush(p);
      await p.click('#u-aUnown');
      await dialog(p);
      await yes(p);
      await said(p, /^رجعت خطته خطة المنهج، بتواريخه نفسها\. وحُذفت نسخته الخاصة\.$/);
      eq(await p.evaluate(a => Studs.asg(a).own, a), null);
      const s = await snaps(p);
      eq(s.length, before.length + 1);
      const t = await p.evaluate(id => Snap.texts(id), s[0].id);
      ok(t['muin-plan-' + own], 'النسخة الخاصة داخل اللقطة');
      await p.evaluate(id => Snap.restore(id).then(() => Store.flush()), s[0].id);
      await p.reload();
      await ready(p);
      eq(await p.evaluate(a => Studs.asg(a).own, a), own, 'الاسترجاع أعاد النسخة الخاصة');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.2 «ارجع إلى خطة المنهج» حين تتعذّر اللقطة: تتوقف، وتبقى النسخة الخاصة، والفشل لا يمحوه إعلان تالٍ. وحين لا تتأكد الكتابة: لا يُعلن النجاح',
    async () => {
      const p = await fresh();
      const { a, own } = await student(p, true);
      await p.evaluate(a => {
        Studs.S.st.aid = a;
        App.go('u-asg');
      }, a);
      await p.waitForSelector('#u-aUnown');
      await p.evaluate(() => (window.__nosnap = true));
      await p.click('#u-aUnown');
      await dialog(p);
      await yes(p);
      const t = await said(p, /^لم يتغير شيء\. تعذّر حفظ لقطة الأمان: تعذّرت الكتابة\. بقيت تعديلاته على خطته\./);
      eq(await p.evaluate(a => Studs.asg(a).own, a), own);
      await sleep(1500);
      await p.evaluate(() => Studs.S.announce('إعلان بعده'));
      ok((await said(p, /إعلان بعده/)).startsWith(t.trim()), 'محي الفشل');
      /* الكتابة لا تتأكد: لا نجاح */
      await p.evaluate(() => {
        window.__nosnap = false;
        window.__full = /^muin-studs$/;
      });
      await p.evaluate(() => document.getElementById('status') && (document.getElementById('status').textContent = ''));
      await sleep(300);
      await p.click('#u-aUnown');
      await dialog(p);
      await yes(p);
      const f = await said(p, /^لم يتأكد حفظ الرجوع إلى خطة المنهج: التخزين ممتلئ\./);
      ok(!/^رجعت/.test(f), f);
      await close(p);
    }
  );

  await T('3.3 تعديل معلَّق في خطة الطالب الخاصة المفتوحة يُكتب قبل اللقطة، فيكون داخلها وقابلًا للاسترجاع', async () => {
    const p = await fresh();
    const { a, own } = await student(p, true);
    await p.evaluate(a => {
      Plans.asg.open(a);
      App.go('p-file');
      const st = window.setTimeout;
      window.setTimeout = (f, t, ...x) => st(f, t === 350 ? 5000 : t, ...x);
    }, a);
    await p.waitForSelector('#p-fname');
    await p.fill('#p-fname', 'تعديل معلّق');
    await p.evaluate(a => {
      Studs.S.st.aid = a;
      App.go('u-asg');
    }, a);
    await p.waitForSelector('#u-aUnown');
    await p.click('#u-aUnown');
    await dialog(p);
    await yes(p);
    await said(p, /^رجعت خطته خطة المنهج/);
    const s = await snaps(p);
    const t = await p.evaluate(id => Snap.texts(id), s[0].id);
    eq(JSON.parse(t['muin-plan-' + own]).name, 'تعديل معلّق', 'التعديل المعلَّق في اللقطة');
    await close(p);
  });

  /* ---------- ٤) خطة الطالب التي يتعذّر حفظها ---------- */
  await T(
    '4.1 نافذتان: يُحذف الإسناد من الثانية ثم تُحفظ الأولى: إعلان فشل واضح ورسالة ثابتة، وتبقى التعديلات والتركيز، ولا انتقال إلى القائمة',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p1 = await open(ctx);
      const { a } = await student(p1, false);
      const p2 = await open(ctx);
      await p1.evaluate(a => {
        Plans.asg.open(a);
        App.go('p-file');
        /* يمتد الحفظ المؤجَّل ليلتقي حذفَ الإسناد قبل أن يُكتب */
        const st = window.setTimeout;
        window.setTimeout = (f, t, ...x) => st(f, t === 350 ? 2500 : t, ...x);
      }, a);
      await p1.waitForSelector('#p-fname');
      await p1.fill('#p-fname', 'تعديل لن يُحفظ');
      await p1.focus('#p-fname');
      await p2.evaluate(a => {
        Studs.S.change(d => {
          d.asg.splice(
            d.asg.findIndex(x => x.id === a),
            1
          );
        });
        return Store.flush();
      }, a);
      await sleep(600);
      eq(await cur(p1), 'p-file', 'لم تنتقل النافذة');
      const t = await said(p1, /^لم تُحفظ الخطة\. حُذف إسناد هذه الخطة من نافذة أخرى\./, 8000);
      ok(/ما كتبته ما زال أمامك/.test(t), t);
      eq(await p1.inputValue('#p-fname'), 'تعديل لن يُحفظ', 'التعديل على الشاشة');
      eq(await focused(p1), 'p-fname', 'التركيز');
      eq(await cur(p1), 'p-file');
      ok(
        /هذه الخطة لم تُحفظ\. تعديلاتك ظاهرة هنا وحدها\. حُذف إسناد هذه الخطة من نافذة أخرى\./.test(
          norm(await p1.textContent('#p-saveFail'))
        ),
        await p1.textContent('#p-saveFail')
      );
      ok(
        await p1.evaluate(
          () =>
            !document.getElementById('p-saveFail').hasAttribute('aria-live') &&
            !document.getElementById('p-saveFail').getAttribute('role')
        ),
        'منطقة حية ثانية'
      );
      /* لا يمحوها إعلان عادي */
      await sleep(2000);
      await p1.evaluate(() => Studs.S.announce('إعلان عادي'));
      ok((await said(p1, /إعلان عادي/)).startsWith('لم تُحفظ الخطة'), 'محي الفشل');
      eq(
        await p1.evaluate(() => Plans.plan.name || Plans.plan.title),
        await p1.evaluate(() => Plans.plan.name || Plans.plan.title)
      );
      noErr(p1);
      await ctx.close();
    }
  );

  await T(
    '4.2 قسم الطلاب لم يجهز: الحفظ يُعلن فشله ويبقى التعديل، وكل تعديل تالٍ يعيد المحاولة، وبعد جهوزه تُحفظ ويزول التنبيه ويُعلن النجاح الصادق',
    async () => {
      const p = await fresh();
      const { a } = await student(p, true);
      await p.evaluate(a => {
        Plans.asg.open(a);
        window.__S = window.Studs;
        window.Studs = undefined;
        Plans.plan.title = 'عنوان لم يُحفظ';
        Plans.save();
      }, a);
      const t = await said(p, /^لم تُحفظ الخطة\. قسم الطلاب لم يجهز بعد\./);
      ok(/وتُعاد المحاولة عند تعديلك التالي/.test(t), t);
      ok(
        await p.evaluate(() => /هذه الخطة لم تُحفظ/.test(document.getElementById('p-saveFail').textContent)),
        'الرسالة الثابتة'
      );
      eq(await p.evaluate(() => Plans.plan.title), 'عنوان لم يُحفظ', 'التعديل في الذاكرة');
      await p.evaluate(a => {
        window.Studs = window.__S;
        Plans.plan.title = 'عنوان يُحفظ';
        Plans.save();
      }, a);
      await said(p, /^حُفظت خطة أحمد الآن، بعد أن تعذّر حفظها\./);
      ok(await p.evaluate(() => !document.getElementById('p-saveFail')), 'الرسالة الثابتة بقيت');
      eq(await p.evaluate(a => JSON.parse(Store.get('muin-plan-' + Studs.asg(a).own)).title, a), 'عنوان يُحفظ');
      await close(p);
    }
  );

  await T('4.3 امتلاء التخزين لا يُعلن نجاحًا: خطة الطالب التي تصير نسخة خاصة تُعلن الفشل بدل «صارت خطة…»', async () => {
    const p = await fresh();
    const { a } = await student(p, false);
    await p.evaluate(a => {
      window.__full = /^muin-plan-/;
      Plans.asg.open(a);
      Plans.plan.title = 'عنوان لا يُكتب';
      Plans.save();
    }, a);
    const t = await said(p, /^لم تُحفظ الخطة\. التخزين ممتلئ\./);
    ok(!/صارت خطة/.test(t), t);
    await sleep(1200);
    ok(!/صارت خطة/.test(await status(p)), 'أُعلن نجاح بعد الفشل');
    /* ويعود النجاح الصادق حين تُكتب */
    await p.evaluate(() => {
      window.__full = null;
      Plans.plan.title = 'عنوان يُكتب';
      Plans.save();
    });
    await said(p, /^(حُفظت خطة|صارت خطة) أحمد/);
    await close(p);
  });

  await T(
    '4.4 الحالة العادية لا تتغير: حفظ خطة طالب مرتبطة بتاريخ جديد يبقى صامتًا، وتعديلها يصنع نسخة خاصة ويُعلن بعد تأكد الكتابة',
    async () => {
      const p = await fresh();
      const { a } = await student(p, false);
      await hush(p);
      await p.evaluate(a => {
        Plans.asg.open(a);
        Plans.plan.title = 'عنوان خاص';
        Plans.save();
      }, a);
      await said(p, /^صارت خطة أحمد نسخة خاصة به: لا يصلها تعديل خطة المنهج\./);
      eq(await p.evaluate(() => !!document.getElementById('p-saveFail')), false);
      await close(p);
    }
  );

  if (!process.env.ONLY)
    fs.writeFileSync(resFile('safety'), '# نتائج safety\n\n' + results.map(r => '- ' + r.join(' ')).join('\n') + '\n');
  await browser.close();
  for (const f of cleanup) fs.rmSync(f, { force: true });
  const fail = results.filter(r => r[0] === '❌').length;
  console.log('\n' + results.length + ' اختبارًا، فشل ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  for (const f of cleanup) fs.rmSync(f, { force: true });
  try {
    await browser.close();
  } catch {}
  process.exit(1);
});
