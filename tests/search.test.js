// البحث الموحّد (docs/ia.md §٥): الزر وCtrl+K، والمطابقة، والإعلان، والوصول إلى الطالب والعمل والمكان، والرجوع.
// تشغيل: LOCK=<القفل> bash tests/run.sh search
const { chromium } = require('playwright');
const { FILE, external } = require('./lib');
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
        .slice(0, 600)
    ]);
  }
}
const eq = (a, b, m = '') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
};
const cur = p => p.evaluate(() => App.current());
const focused = p => p.evaluate(() => document.activeElement.id);
const hits = p => p.$$eval('#sr-out .item b', x => x.map(y => y.textContent));
async function page(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: 844 } }),
    p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await p.evaluate(async () => {
    await PlanCore.init();
    const mk = portion =>
      Plans.create({ type: 'split', portion, n: 5, extra: 'end', snap: false, rev: false, ms: 'auto' });
    await mk('الحزب ٥٩');
    await mk('الحزب ٦٠');
    await Exams.create('اختبار الحزب ٥٣، ٥ أسئلة');
    Studs.S.change(d => Studs.M.addStuds(d, ['أحمد الشهري', 'خالد']));
  });
  return p;
}
const done = async p => {
  eq(p.errors, [], 'أخطاء');
  await p.context().close();
};
const said = async (p, re) => {
  await p.waitForFunction(r => new RegExp(r).test(document.getElementById('status').textContent), re.source, {
    timeout: 5000
  });
};

(async () => {
  browser = await chromium.launch();
  await T('1.1 زر الرأس يفتح النافذة والتركيز في الحقل، وEsc يغلقها ويعيد التركيز إلى الزر', async () => {
    const p = await page();
    await p.click('#findBtn');
    eq(await cur(p), 's-find');
    await p.waitForFunction(() => document.activeElement.id === 'sr-q');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.activeElement.id === 'findBtn');
    eq(await cur(p), 's-home');
    await done(p);
  });
  await T('1.2 طالب بلا همزة: يُقال العدد، وEnter يفتح صفحته، ورجوع واحد يعود إلى حيث بُحث لا إلى البحث', async () => {
    const p = await page();
    await p.click('.tabbar button[data-tab=plans]');
    await p.keyboard.press('Control+k');
    await p.fill('#sr-q', 'احمد');
    eq(await hits(p), ['أحمد الشهري']);
    await said(p, /^نتيجة واحدة\.$/);
    await p.press('#sr-q', 'Enter');
    eq(await cur(p), 'u-stud');
    eq(await p.textContent('#scrTitle'), 'أحمد الشهري');
    eq(await p.$$eval('dialog[open]', x => x.length), 0);
    await p.click('#backBtn');
    eq(await cur(p), 'p-list');
    await done(p);
  });
  await T('1.3 خطة برقم مكتوب بالإنجليزية تُفتح هي لا آخر خطة، واختبار، والمجموعات بعناوينها', async () => {
    const p = await page();
    await p.click('#findBtn');
    await p.fill('#sr-q', 'الحزب 59');
    const L = await hits(p);
    if (!/٥٩/.test(L[0]) || L.length !== 1) throw new Error(JSON.stringify(L));
    await p.click('#sr-out .item');
    eq(await cur(p), 'p-hub');
    if (!/٥٩/.test(await p.textContent('#scrTitle'))) throw new Error(await p.textContent('#scrTitle'));
    await p.click('#findBtn');
    eq(await p.inputValue('#sr-q'), '', 'يبدأ فارغًا');
    await p.fill('#sr-q', 'اختبار');
    eq(await p.$$eval('#sr-out h3', x => x.map(y => y.textContent)), ['أعمالي', 'الأماكن']);
    await p.click('#sr-out .item');
    eq(await cur(p), 'e-hub');
    await done(p);
  });
  await T('1.4 الأسماء القديمة تصل إلى الأماكن الجديدة، والقسم يُفتح في صفحته', async () => {
    const p = await page();
    for (const [q, to] of [
      ['رسالة اليوم', 'p-daily'],
      ['المزيد', 's-more'],
      ['الأدوات', 's-tools'],
      ['املأ الصفوف', 'p-gen'],
      ['تعثّر الطالب', 'p-slip'],
      ['طريقة الحفظ', 'p-method']
    ]) {
      await p.click('#findBtn');
      await p.fill('#sr-q', q);
      await p.press('#sr-q', 'Enter');
      eq(await cur(p), to, q);
    }
    await done(p);
  });
  await T('1.5 قبل الكتابة آخر ما فُتح، ولا نتائج تُقال، ولا تمرير أفقي في ٣٢٠، والأهداف ٤٤ فأكثر', async () => {
    const p = await page({ w: 320 });
    await p.evaluate(() => App.go('s-backup'));
    await p.click('#findBtn');
    eq(await hits(p), ['النسخ الاحتياطي والبيانات']);
    await p.fill('#sr-q', 'ا');
    const r = await p.evaluate(() => {
      const d = document.getElementById('s-find');
      return [
        d.scrollWidth <= d.clientWidth && document.documentElement.scrollWidth <= 320,
        [...d.querySelectorAll('button,input')].filter(e => e.getBoundingClientRect().height < 43.5).length,
        document.getElementById('findBtn').getBoundingClientRect().height >= 43.5
      ];
    });
    eq(r, [true, 0, true]);
    await p.fill('#sr-q', 'زززز');
    await said(p, /^لا نتائج\.$/);
    await done(p);
  });
  await browser.close();
  const bad = results.filter(r => r[0] === '❌');
  console.log(
    '\n# نتائج اختبار البحث\n\nنجح ' +
      (results.length - bad.length) +
      ' وفشل ' +
      bad.length +
      ' — ' +
      Math.round((Date.now() - t0) / 1000) +
      ' ثانية\n'
  );
  for (const [s, n, m] of results) console.log('- ' + s + ' ' + n + (m ? '\n  - ' + m : ''));
  process.exit(bad.length ? 1 : 0);
})();
