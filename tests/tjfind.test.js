// اختبارات مكتشف الأمثلة: المحرك على المصحف كله، وأمثلة كتب التجويد لكل حكم، والشاشة والملخص والفلاتر،
// والاستبعاد والحفظ، والنسخ والمشاركة، والإدراج في الشريحة بتظليل الموضع بعينه، وقارئ الشاشة.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/tjfind.test.js
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib');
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
        .slice(0, 500)
    ]);
  }
  process.stdout.write(results[results.length - 1][0]);
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page(o = {}) {
  const ctx =
    o.ctx ||
    (await browser.newContext({
      viewport: o.vp || { width: 390, height: 844 },
      colorScheme: o.dark ? 'dark' : 'light'
    }));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  if (o.init) await p.addInitScript(o.init);
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
const close = p => p.context().close();
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
async function said(p, re, ms = 10000) {
  try {
    const h = await p.waitForFunction(
      src => {
        const t = document.getElementById('status').textContent;
        return new RegExp(src).test(t) && t;
      },
      re.source,
      { timeout: ms }
    );
    return await h.jsonValue();
  } catch (e) {
    throw new Error('لم يُعلَن ' + re + ' — المعلَن: «' + (await p.textContent('#status')) + '»');
  }
}
const cur = p => p.evaluate(() => App.current());
const focused = p =>
  p.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement && document.activeElement.id)))
      )
  );
const txt = (p, s) => p.textContent(s);
/** يفتح المكتشف من قائمة الدروس (للتصفح) */
async function open(p) {
  await p.evaluate(() => App.go('t-lessons'));
  await p.click('#t-findOpen');
  await p.waitForSelector('#t-fRule');
  eq(await cur(p), 't-find');
}
/** يبحث بالشاشة كما يبحث المعلّم: الحكم ثم المدى ثم «اعرض الأمثلة» */
async function search(p, rule, o = {}) {
  await p.selectOption('#t-fRule', rule);
  if (o.kind) await p.check('input[name=tfKind][value=' + o.kind + ']');
  if (o.s1) await p.selectOption('#t-fS1', String(o.s1));
  if (o.s2) await p.selectOption('#t-fS2', String(o.s2));
  if (o.juz) await p.selectOption('#t-fJuz', String(o.juz));
  await p.evaluate(() => {
    const s = document.getElementById('t-fSum');
    if (s) s.id = 't-fSumOld';
  });
  await p.click('#t-fGo');
  await p.waitForSelector('#t-fSum');
  return txt(p, '#t-fSum');
}
const rows = p => p.$$eval('#t-fList > li summary', l => l.map(x => x.textContent));
/** شريحة آية فارغة، ثم «أدرج مثالًا» بجانب حقل الآية */
async function slide(p, verse = '') {
  await p.evaluate(v => {
    lesson = normalize({
      name: 'درس الأمثلة',
      world: 'buds',
      slides: [{ layout: 'آية قرآنية', vals: { title: 'مثال', verse: v } }]
    });
    cur = 0;
    save();
    syncAll();
    App.go('t-slide');
  }, verse);
}

/* العدد لكل حكم في المصحف كله. النادر منها كما في كتب التجويد: اللازم الكلمي المخفف موضعان (ءآلآن في يونس)، والسكت خمسة لحفص،
   والإمالة والتسهيل والإشمام موضع واحد لكل منها، والسين فوق الصاد ثلاثة، والحروف المقطعة ٣٠ (٢٩ سورة، وفي الشورى آيتان)،
   والإظهار المطلق ١٢٥ (الدنيا ١١٥، وبنيان ٧، وصنوان ٢، وقنوان ١). */
const COUNTS = {
  'n-izhar': 3009,
  'n-idgh-g': 3933,
  'n-idgh-ng': 1035,
  'n-iqlab': 562,
  'n-ikhfa': 5300,
  'n-mutlaq': 125,
  'm-ikhfa': 496,
  'm-idgh': 832,
  'm-izhar': 6154,
  ghunna: 7301,
  'lam-q': 5577,
  'lam-s': 5283,
  'qal-s': 3413,
  'qal-k': 421,
  'madd-muttasil': 1949,
  'madd-munfasil': 2955,
  'madd-lazim-km': 102,
  'madd-lazim-kk': 2,
  'madd-lazim-h': 44,
  'madd-arid': 4535,
  'madd-lin': 8,
  'madd-badal': 1856,
  'madd-iwad': 902,
  'sila-s': 1814,
  'sila-k': 323,
  'idgh-mith': 148,
  'idgh-jans': 62,
  'idgh-qurb': 13,
  wasl: 13483,
  sakt: 5,
  imala: 1,
  tashil: 1,
  ishmam: 1,
  sad: 3,
  rzero: 66,
  muqattaat: 30
};
/* أمثلة كتب التجويد: [الحكم، السورة، الآية، العبارة بلا تشكيل] */
const BOOK = [
  ['n-izhar', 1, 7, 'انعمت'],
  ['n-izhar', 2, 62, 'من ءامن'],
  ['n-idgh-g', 99, 7, 'خيرا يره'],
  ['n-idgh-g', 2, 8, 'من يقول'],
  ['n-idgh-ng', 104, 1, 'همزه لمزه'],
  ['n-idgh-ng', 2, 5, 'من ربهم'],
  ['n-iqlab', 104, 4, 'لينبذن'],
  ['n-iqlab', 2, 27, 'من بعد'],
  ['n-ikhfa', 67, 1, 'شيء قدير'],
  ['n-ikhfa', 106, 4, 'من جوع'],
  ['n-mutlaq', 2, 85, 'الدنيا'],
  ['n-mutlaq', 13, 4, 'صنوان'],
  ['n-mutlaq', 6, 99, 'قنوان'],
  ['n-mutlaq', 9, 109, 'بنينه'],
  ['m-ikhfa', 105, 4, 'ترميهم بحجاره'],
  ['m-idgh', 104, 8, 'عليهم موصده'],
  ['m-izhar', 105, 1, 'الم تر'],
  ['ghunna', 108, 3, 'ان'],
  ['ghunna', 102, 4, 'ثم'],
  ['lam-q', 1, 2, 'الحمد'],
  ['lam-s', 1, 1, 'الرحمن'],
  ['lam-s', 1, 1, 'الله'],
  ['qal-s', 112, 3, 'يلد'],
  ['qal-k', 112, 3, 'يولد'],
  ['qal-k', 113, 1, 'الفلق'],
  ['madd-muttasil', 110, 1, 'جاء'],
  ['madd-munfasil', 108, 1, 'انا اعطينك'],
  ['madd-lazim-km', 1, 7, 'الضالين'],
  ['madd-lazim-kk', 10, 51, 'ءالن'],
  ['madd-lazim-kk', 10, 91, 'ءالن'],
  ['madd-lazim-h', 2, 1, 'الم'],
  ['madd-lazim-h', 50, 1, 'ق'],
  ['madd-arid', 1, 3, 'الرحيم'],
  ['madd-lin', 106, 2, 'الصيف'],
  ['madd-lin', 106, 4, 'خوف'],
  ['madd-badal', 103, 3, 'امنوا'],
  ['madd-iwad', 110, 3, 'توابا'],
  ['sila-s', 110, 3, 'انه'],
  ['sila-k', 104, 3, 'ماله اخلده'],
  ['idgh-mith', 2, 16, 'ربحت تجرتهم'],
  ['idgh-jans', 2, 256, 'قد تبين'],
  ['idgh-jans', 27, 22, 'احطت'],
  ['idgh-qurb', 77, 20, 'نخلقكم'],
  ['wasl', 1, 2, 'الحمد'],
  ['sakt', 18, 1, 'عوجا'],
  ['sakt', 36, 52, 'مرقدنا'],
  ['sakt', 75, 27, 'من راق'],
  ['sakt', 83, 14, 'بل ران'],
  ['imala', 11, 41, 'مجريها'],
  ['tashil', 41, 44, 'ءاعجمي'],
  ['ishmam', 12, 11, 'تامنا'],
  ['sad', 2, 245, 'يبصط'],
  ['sad', 7, 69, 'بصطه'],
  ['sad', 52, 37, 'المصيطرون'],
  ['rzero', 33, 10, 'الظنونا'],
  ['muqattaat', 2, 1, 'الم'],
  ['muqattaat', 42, 2, 'عسق'],
  ['madd-iwad', 33, 73, 'رحيما'],
  ['madd-iwad', 4, 1, 'رقيبا']
];
const MULK =
  'وجدت ٢٩ موضعًا للإخفاء في سورة الملك: ١٩ بين كلمتين، و١٠ في كلمة واحدة. جاء بعد النون والتنوين ٩ أحرف من الخمسة عشر، وغابت الثاء والجيم والذال والزاي والضاد والظاء.';

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) المحرك ---------- */
  await T(
    '1.1 المحرك على المصحف كله: العدد لكل حكم من الستة والثلاثين، والنادر كما في كتب التجويد، والطريقتان (الحروف والضبط) متفقتان في كل موضع، في أقل من ٥ ثوانٍ',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        const f = await TjFind.S.ensure();
        const t = performance.now(),
          c = {};
        let odd = 0;
        for (let g = 0; g < f.total(); g++) {
          const v = f.scan(g);
          for (const h of v.hits) c[h.r] = (c[h.r] || 0) + 1;
          odd += v.odd.length;
        }
        return { c, odd, ms: performance.now() - t, rules: TjFind.F.RULES.map(x => x.k) };
      });
      eq(r.rules.length, 36, 'عدد الأحكام');
      eq(r.odd, 0, 'مواضع اختلفت فيها الطريقتان');
      const bad = r.rules.filter(k => r.c[k] !== COUNTS[k]).map(k => k + ' ' + r.c[k] + '≠' + COUNTS[k]);
      ok(!bad.length, bad.join('، '));
      ok(r.ms < 5000, 'استغرق ' + Math.round(r.ms) + ' ملّي ثانية');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.2 أمثلة كتب التجويد: ' + BOOK.length + ' مثالًا، لكل حكم مثال على الأقل، وكل مثال يجده المكتشف في حكمه في آيته',
    async () => {
      const p = await page();
      const bad = await p.evaluate(async B => {
        const f = await TjFind.S.ensure(),
          st = Q.data.start,
          out = [];
        for (const [r, s, a, w] of B) {
          const g = st[s - 1] + a - 1;
          const res = f.query({ rule: r, g1: g, g2: g, jalala: true });
          if (!res.all.some(h => qn(f.phrase(h)).includes(w)))
            out.push(r + ' ' + s + ':' + a + ' ' + w + ' → ' + res.all.map(h => f.phrase(h)).join('|'));
        }
        return out;
      }, BOOK);
      ok(!bad.length, bad.join(' ؛ '));
      const miss = Object.keys(COUNTS).filter(k => !BOOK.some(b => b[0] === k));
      ok(!miss.length, 'أحكام بلا مثال: ' + miss);
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٢) الشاشة ---------- */
  await T(
    '2.1 من قائمة الدروس: الإخفاء في سورة الملك، فيُقرأ الملخص بنصه والتركيز عليه، و٢٩ سطرًا، وفي كل موضع الآية والسبب والموضع بالصفحة والسطر',
    async () => {
      const p = await page();
      await open(p);
      ok((await txt(p, '#t-fFor')).startsWith('اختر الحكم والمدى، فأجمع لك مواضعه'), await txt(p, '#t-fFor'));
      ok((await txt(p, '#t-fRuleH')).startsWith('حروفه: '), await txt(p, '#t-fRuleH'));
      eq(await search(p, 'n-ikhfa', { kind: 'surah', s1: 67 }), MULK);
      eq(await focused(p), 't-fSum', 'التركيز على الملخص');
      const L = await rows(p);
      eq(L.length, 29);
      eq(L[0], '﴿شَيۡءࣲ قَدِيرٌ﴾: إخفاء، تنوين بعده قاف، الملك ١، الصفحة ٥٦٢');
      ok(
        L.every(x => /^﴿[^﴾]+﴾: إخفاء، (نون|تنوين) بعد(ها|ه) [؀-ۿ]+، الملك [٠-٩]+، الصفحة [٠-٩]+$/.test(x)),
        L.find(x => !/^﴿/.test(x))
      );
      await p.click('#t-fs-0');
      const d = await txt(p, '#t-fd-0');
      ok(d.includes((await p.evaluate(() => Q.data.u[Q.data.start[66]])) + ' ۝١'), d);
      ok(d.includes('السبب: تنوين متتابع، وبعده قاف غير مشددة.'), d);
      ok(d.includes('الموضع: سورة الملك، الآية ١، في الصفحة ٥٦٢ من السطر ٣.'), d);
      ok(!(await p.$('#t-fIns-0')), 'زر الإدراج في وضع التصفح');
      ok(!(await p.$('#t-fOdd')), 'لا شيء يحتاج نظرك');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 الفلاتر والمدى: مثال لكل حرف، وبين كلمتين، والتنوين وحده، والحرف الذي بعدها، والآيات القصيرة أولًا، وأقصى عدد، والجزء، ومن سورة إلى سورة ولو عُكستا',
    async () => {
      const p = await page();
      await open(p);
      await search(p, 'n-ikhfa', { kind: 'surah', s1: 67 });
      await p.check('#t-fPer');
      eq(await search(p, 'n-ikhfa'), MULK + ' أعرض مثالًا لكل حرف: ٩ أمثلة.');
      {
        const L = await rows(p);
        eq(L.length, 9);
        eq(new Set(L.map(x => x.match(/بعد(?:ها|ه) ([؀-ۿ]+)،/)[1])).size, 9, 'حرف مختلف في كل سطر');
      }
      await p.uncheck('#t-fPer');
      await p.check('input[name=tfWhere][value=two]');
      ok((await search(p, 'n-ikhfa')).startsWith('وجدت ١٩ موضعًا للإخفاء في سورة الملك.'), await txt(p, '#t-fSum'));
      eq((await rows(p)).length, 19);
      await p.check('input[name=tfWhere][value=""]');
      await p.check('input[name=tfSrc][value=t]');
      await search(p, 'n-ikhfa');
      ok(
        (await rows(p)).every(x => x.includes('تنوين بعده')),
        'التنوين وحده'
      );
      await p.check('input[name=tfSrc][value=""]');
      await p.selectOption('#t-fNext', 'ق');
      await search(p, 'n-ikhfa');
      {
        const L = await rows(p);
        ok(L.length > 1 && L.every(x => /بعد(ها|ه) قاف،/.test(x)), L);
      }
      await p.selectOption('#t-fNext', '');
      await p.check('#t-fShort');
      await search(p, 'n-ikhfa');
      {
        const ls = await p.evaluate(() => TjFind.S.st.shown.res.hits.map(h => TjFind.S.st.fin.len(h.g)));
        ok(
          ls.every((x, i) => !i || ls[i - 1] <= x),
          'الأقصر أولًا: ' + ls.slice(0, 6)
        );
      }
      await p.uncheck('#t-fShort');
      await p.selectOption('#t-fMax', '10');
      {
        const s = await search(p, 'n-iqlab', { kind: 'all' });
        ok(/^وجدت ٥٦٢ موضعًا للإقلاب في المصحف كله: /.test(s) && s.endsWith(' أعرض أول ١٠ منها.'), s);
        eq((await rows(p)).length, 10);
      }
      ok((await search(p, 'n-iqlab', { kind: 'juz', juz: 30 })).startsWith('وجدت '), 'الجزء');
      ok((await txt(p, '#t-fSum')).includes(' في الجزء ٣٠'), await txt(p, '#t-fSum'));
      {
        const s = await search(p, 'madd-lin', { kind: 'surahs', s1: 114, s2: 105 });
        ok(/^وجدت ٤ مواضع لمد اللين من سورة الفيل إلى سورة الناس\./.test(s), s);
      }
      await p.selectOption('#t-fMax', '50');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.3 لام لفظ الجلالة تُستثنى من اللام الشمسية إلا بطلبها، وهمزة الوصل في «ال» وفي غيرها يجتمعان كلها، ولا يظهر فلتر لا يخص الحكم',
    async () => {
      const p = await page();
      await open(p);
      const n = async () => p.evaluate(() => TjFind.S.st.shown.res.all.length);
      await search(p, 'lam-s', { kind: 'surah', s1: 1 });
      const a = await n();
      await p.check('#t-fJal');
      await search(p, 'lam-s');
      const b = await n();
      ok(b > a, 'مع لفظ الجلالة ' + b + ' وبدونه ' + a);
      ok(await p.evaluate(() => TjFind.S.st.shown.res.all.some(h => h.j)), 'لفظ الجلالة في النتائج');
      await search(p, 'wasl', { kind: 'surah', s1: 2 });
      const all = await n();
      await p.check('input[name=tfWasl][value=al]');
      await search(p, 'wasl');
      const al = await n();
      await p.check('input[name=tfWasl][value=other]');
      await search(p, 'wasl');
      const ot = await n();
      eq(al + ot, all, 'ال وغيرها');
      ok(al > 0 && ot > 0, [al, ot]);
      await p.selectOption('#t-fRule', 'sakt');
      ok(
        !(await p.$('#t-fNext')) && !(await p.$('input[name=tfSrc]')) && !(await p.$('#t-fJal')),
        'فلاتر لا تخص السكت'
      );
      {
        const s = await search(p, 'sakt', { kind: 'all' });
        eq(s, 'وجدت ٥ مواضع للسكت في المصحف كله.');
      }
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.4 استبعاد موضع وإرجاعه: الملخص يذكره، ويبقى بعد إعادة الفتح مع الحكم والمدى، و«أرجع المواضع المستبعدة» يعيده، والبيانات التالفة لا تُعطّل الشاشة',
    async () => {
      let p = await page();
      const ctx = p.context();
      await open(p);
      await search(p, 'n-ikhfa', { kind: 'surah', s1: 67 });
      await p.click('#t-fs-0');
      await hush(p);
      await p.click('#t-fEx-0');
      await said(p, /^استبعدت ﴿شَيۡءࣲ قَدِيرٌ﴾ من نتائج هذا الحكم\. ترجعه من «أرجع المواضع المستبعدة»/);
      ok(
        (await txt(p, '#t-fSum')).startsWith('وجدت ٢٨ موضعًا للإخفاء في سورة الملك') &&
          (await txt(p, '#t-fSum')).endsWith(' واستبعدتَ منها موضعًا واحدًا.'),
        await txt(p, '#t-fSum')
      );
      ok(!(await rows(p)).some(x => x.startsWith('﴿شَيۡءࣲ قَدِيرٌ﴾')), 'الموضع المستبعد ما زال في القائمة');
      await p.evaluate(() => Store.flush());
      await p.close();
      p = await page({ ctx });
      await open(p);
      eq(await p.inputValue('#t-fRule'), 'n-ikhfa');
      eq(await p.inputValue('#t-fS1'), '67');
      await p.click('#t-fGo');
      await p.waitForSelector('#t-fSum');
      ok((await txt(p, '#t-fSum')).startsWith('وجدت ٢٨ '), 'بعد إعادة الفتح: ' + (await txt(p, '#t-fSum')));
      ok((await txt(p, '#t-fExH')).length > 5, 'وصف المستبعد');
      await hush(p);
      await p.click('#t-fRest');
      await said(p, /^أرجعت موضعًا واحدًا\.$/);
      eq(await txt(p, '#t-fSum'), MULK);
      await p.evaluate(async () => {
        Store.set('muin-tjfind', '{"rule":"??","kind":7,"s1":999,"max":-3,"ex":["x",5,"1.2.n-ikhfa"],"what":"?"');
        await Store.flush();
      });
      await p.close();
      p = await page({ ctx });
      await open(p);
      eq(await p.inputValue('#t-fRule'), 'n-ikhfa', 'الحكم الافتراضي');
      ok(await p.isChecked('input[name=tfKind][value=surah]'), 'المدى الافتراضي');
      await p.click('#t-fGo');
      await p.waitForSelector('#t-fSum');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.5 النسخ والمشاركة: القائمة بملخصها وأرقامها ومصدرها، ومع «أعرض أول ١٠ منها» إن لم تُعرض كلها، والموضع الواحد بآيته، والمشاركة نصًا',
    async () => {
      const p = await page({
        init: () => {
          window.__shared = [];
          navigator.canShare = () => true;
          navigator.share = async d => {
            window.__shared.push({ n: (d.files || []).length, t: d.text || '' });
          };
        }
      });
      await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await open(p);
      await search(p, 'n-iqlab', { kind: 'surah', s1: 67 });
      await hush(p);
      await p.click('#t-fCopy');
      await said(p, /^نسخت القائمة\.$/);
      {
        const t = await p.evaluate(() => navigator.clipboard.readText());
        const L = t.split('\n');
        eq(L[0], 'وجدت ٣ مواضع للإقلاب في سورة الملك: ٢ بين كلمتين، و١ في كلمة واحدة.');
        ok(/^١\. ﴿[^﴾]+﴾ — (نون|تنوين) بعد(ها|ه) باء — الملك [٠-٩]+$/.test(L[1]), L[1]);
        eq(L.length, 6, t);
        ok(L[5].startsWith('النص من مصحف المدينة'), L[5]);
      }
      await hush(p);
      await p.click('#t-fShare');
      await p.waitForFunction(() => window.__shared.length === 1);
      {
        const s = await p.evaluate(() => window.__shared[0]);
        eq(s.n, 0);
        ok(s.t.startsWith('وجدت ٣ مواضع للإقلاب'), s.t);
      }
      await p.click('#t-fs-1');
      await hush(p);
      await p.click('#t-fCp-1');
      await said(p, /^نسخت العبارة والآية بموضعها\.$/);
      {
        const t = await p.evaluate(() => navigator.clipboard.readText()),
          w = await p.evaluate(() => {
            const h = TjFind.S.st.shown.res.hits[1];
            return (
              '﴿' + TjFind.S.st.fin.phrase(h) + '﴾: إقلاب (تنوين بعده باء)\n﴿' + Q.data.u[h.g] + '﴾ [سورة الملك: ١٣]'
            );
          });
        eq(t, w);
      }
      await p.selectOption('#t-fMax', '10');
      await search(p, 'n-iqlab', { kind: 'all' });
      await hush(p);
      await p.click('#t-fCopy');
      await said(p, /^نسخت القائمة\.$/);
      {
        const L = (await p.evaluate(() => navigator.clipboard.readText())).split('\n');
        ok(L[0].startsWith('وجدت ٥٦٢ موضعًا للإقلاب في المصحف كله') && L[0].endsWith(' أعرض أول ١٠ منها.'), L[0]);
        eq(L.length, 13);
      }
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٣) الإدراج في الشريحة ---------- */
  await T(
    '3.1 «أدرج مثالًا» بجانب حقل الآية: يُدرج الآية برقمها، ويكتب المصدر، ويظلّل الموضع بعينه بلون مجموعة الحكم، ويرجع التركيز إلى الحقل مع الإعلان',
    async () => {
      const p = await page();
      await slide(p);
      await p.click('#t-qFind_verse');
      eq(await cur(p), 't-find');
      eq(
        await txt(p, '#t-fFor'),
        'تختار مثالًا لحقل «الآية» في الشريحة ١ من ١: آية قرآنية، مثال. افتح الموضع الذي تريده ثم اضغط «أدرج في الشريحة».'
      );
      eq(
        await search(p, 'n-iqlab', { kind: 'surah', s1: 67 }),
        'وجدت ٣ مواضع للإقلاب في سورة الملك: ٢ بين كلمتين، و١ في كلمة واحدة.'
      );
      ok(
        (await p.isChecked('input[name=tfWhat][value=ayah]')) && (await p.isChecked('#t-fNum')),
        'الآية كاملة برقمها افتراضيًا'
      );
      await p.click('#t-fs-1');
      await hush(p);
      await p.click('#t-fIns-1');
      await said(
        p,
        /^أُدرج مثال إقلاب من سورة الملك: ١٣ في حقل «الآية»، وكُتب المصدر، وظُلّل ﴿عَلِيمُۢ بِذَاتِ﴾ باللون الأصفر\.$/
      );
      eq(await cur(p), 't-slide');
      eq(await focused(p), 't-f_verse');
      const s = await p.evaluate(() => ({
        v: S().vals.verse,
        src: S().vals.source,
        hl: S().hl.map(r => [r.kind, r.f, r.style, r.color, r.word, r.occ, r.name]),
        n: hlCount(S(), S().hl[0]),
        q: Q.text([{ s: 67, a: 13, u: Q.data.u[Q.data.start[66] + 12] }], true)
      }));
      eq(s.v, s.q, 'نص الآية');
      ok(s.v.endsWith(' ۝١٣'), s.v);
      eq(s.src, 'سورة الملك: ١٣');
      eq(s.hl, [['word', 'verse', 'bg', 'yellow', 'عَلِيمُۢ بِذَاتِ', '1', 'إقلاب ﴿عَلِيمُۢ بِذَاتِ﴾']]);
      eq(s.n, 1, 'موضع واحد مظلل');
      eq(await p.inputValue('#t-f_verse'), s.v, 'الحقل الظاهر');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.2 العبارة وحدها، وإضافتها بعد الموجود: يبقى المصدر، ويُظلَّل الموضع المضاف وحده ولو تكررت العبارة، والحكم الآخر يأخذ لون مجموعته، والتراجع يعيد الشريحة',
    async () => {
      const p = await page();
      await slide(p);
      await p.click('#t-qFind_verse');
      await search(p, 'n-iqlab', { kind: 'surah', s1: 67 });
      await p.click('#t-fs-1');
      await p.click('#t-fIns-1');
      await p.waitForFunction(() => App.current() === 't-slide');
      await p.click('#t-qFind_verse');
      await p.check('input[name=tfWhat][value=phrase]');
      await p.check('#t-fApp');
      await search(p, 'n-iqlab');
      await p.click('#t-fs-1');
      await hush(p);
      await p.click('#t-fIns-1');
      await said(p, /^أُدرج مثال إقلاب من سورة الملك: ١٣ في حقل «الآية»، وظُلّل ﴿عَلِيمُۢ بِذَاتِ﴾ باللون الأصفر\.$/);
      let s = await p.evaluate(() => ({
        v: S().vals.verse,
        src: S().vals.source,
        occ: S().hl.map(r => r.occ),
        n: S().hl.map(r => hlCount(S(), r))
      }));
      ok(s.v.endsWith('۝١٣ عَلِيمُۢ بِذَاتِ'), s.v);
      eq(s.src, 'سورة الملك: ١٣', 'المصدر الأول باقٍ');
      eq(s.occ, ['1', '2']);
      eq(s.n, [1, 1], 'كل تظليل على موضعه');
      await p.click('#t-qFind_verse');
      await search(p, 'madd-lazim-kk', { kind: 'all' });
      await p.click('#t-fs-0');
      await p.click('#t-fIns-0');
      await p.waitForFunction(() => App.current() === 't-slide');
      s = await p.evaluate(() => S().hl.map(r => r.color));
      eq(s, ['yellow', 'yellow', 'pink']);
      await p.click('#t-undoBtn');
      s = await p.evaluate(() => S().hl.length);
      eq(s, 2, 'بعد التراجع');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '3.3 من قائمة الدروس يُفتح للتصفح ولو فُتح قبلها من شريحة: لا قسم «ما يُدرج» ولا زر إدراج، ومن شريحة بلا حقل آيات يُبلَّغ المعلّم',
    async () => {
      const p = await page();
      await slide(p);
      await p.click('#t-qFind_verse');
      await search(p, 'n-iqlab', { kind: 'surah', s1: 67 });
      ok(await p.$('#t-fIns-0'), 'زر الإدراج');
      await open(p);
      await search(p, 'n-iqlab');
      ok(!(await p.$('#t-fIns-0')) && !(await p.$('input[name=tfWhat]')), 'بقي وضع الإدراج');
      const m = await p.evaluate(() => {
        TjFind.S.st.target = 'verse';
        lesson.slides[0].layout = 'غلاف الدرس';
        return TjFind.S.insert(TjFind.S.st.shown.res.hits[0]);
      });
      ok(m.startsWith('لا يوجد حقل للآيات في الشريحة الحالية.'), m);
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٤) قارئ الشاشة ---------- */
  await T(
    '4.1 فحص axe للمكتشف (فاتح وداكن، تصفح وإدراج، والموضع مفتوح)، ولا تمرير أفقي في ٣٢٠ و٣٦٠ و٣٩٠، والأزرار والقوائم لا تقل عن ٤٤ نقطة',
    async () => {
      const bad = [];
      const prep = async (p, ins) => {
        if (ins) {
          await slide(p);
          await p.click('#t-qFind_verse');
        } else await open(p);
        await search(p, 'n-ikhfa', { kind: 'surah', s1: 67 });
        await p.click('#t-fs-0');
        await p.click('#t-fEx-0');
        await p.click('#t-fs-0');
      };
      for (const dark of [0, 1])
        for (const ins of [0, 1]) {
          const p = await page({ dark });
          await prep(p, ins);
          await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
          const r = await p.evaluate(async () =>
            (await axe.run()).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
          if (r.length) bad.push((dark ? 'داكن ' : '') + (ins ? 'إدراج ' : 'تصفح ') + r.join(','));
          noErr(p);
          await close(p);
        }
      for (const w of [320, 360, 390]) {
        const p = await page({ vp: { width: w, height: 740 } });
        await prep(p, 1);
        const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (o > 1) bad.push(w + ' تمرير أفقي ' + o);
        if (w === 390) {
          const small = await p.evaluate(() =>
            [...document.querySelectorAll('#t-find button, #t-find select')]
              .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
              .map(b => b.id || b.textContent.trim().slice(0, 20))
          );
          if (small.length) bad.push('أزرار صغيرة: ' + small.join('،'));
        }
        noErr(p);
        await close(p);
      }
      ok(!bad.length, bad.join(' | '));
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات مكتشف الأمثلة\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('tjfind'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
