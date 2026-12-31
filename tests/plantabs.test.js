// تبويبات تحرير الخطة: سبعة تبويبات تنقل بين وجهات الخطة، والتواريخ والطلاب يعرضان قسمهما وحده،
// والرجوع إلى المقررات، ولا يضيع شيء من «نظرة عامة». على بيانات معلّم حقيقية.
const { chromium } = require('playwright');
const T = require('./fixtures/teacher');
const results = [];
const only = process.env.ONLY && process.env.ONLY.split(',');
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
async function t(name, fn) {
  if (only && !only.some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 1000)]);
  }
  console.log('- ' + results.at(-1).join(' '));
}
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(700));
const tabs = p => p.locator('main [role=tab]');
const sel = p => p.locator('main [role=tab][aria-selected=true]').first().textContent();
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const pid = await p.evaluate(() => Plans.metas().find(m => !m.own).id);
  await hash(p, '#/lg/open/' + pid);
  await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
  const click = async name => {
    await p.click('main [role=tab]:text-is("' + name + '")');
    await p.waitForTimeout(700);
  };

  await t('1.1 «نظرة عامة»: سبعة تبويبات بأسمائها، والمحدد «نظرة عامة»، وفيها قائمة الخطة كاملة', async () => {
    ok((await tabs(p).count()) === 7, await tabs(p).count());
    const names = (await tabs(p).allTextContents()).join('|');
    ok(names === 'نظرة عامة|الدروس|التعبئة|التواريخ|الشكل|المشاركة|الطلاب', names);
    ok((await sel(p)) === 'نظرة عامة', await sel(p));
    const list = await p.textContent('main #p-hub');
    for (const s of ['الدروس', 'تعبئة الدروس', 'الهوية والشكل', 'التنزيل والمشاركة', 'انسخ الخطة'])
      ok(list.includes(s), 'ناقص في النظرة العامة: ' + s);
  });

  await t('2.1 الدروس والتعبئة والشكل والمشاركة: كل تبويب يعرض وجهته ويحدَّد هو', async () => {
    const want = { الدروس: '#p-rows', التعبئة: '#p-gen', الشكل: '#p-look', المشاركة: '#p-export' };
    for (const [name, id] of Object.entries(want)) {
      await click(name);
      ok((await sel(p)) === name, name + ': ' + (await sel(p)));
      ok(await p.isVisible('main ' + id), name + ': الوجهة غير ظاهرة');
      ok((await p.locator('main .lg-page:visible').count()) === 1, name + ': أكثر من وجهة ظاهرة');
    }
  });

  await t('3.1 التواريخ والطلاب: قسمهما وحده ظاهر دون قائمة النظرة العامة', async () => {
    await click('التواريخ');
    ok((await sel(p)) === 'التواريخ', await sel(p));
    ok(await p.isVisible('main #p-schedB'), 'قسم التواريخ مطوي');
    ok(await p.isHidden('main #p-hub > ul.list'), 'قائمة النظرة العامة ظاهرة');
    ok(await p.isVisible('main #p-days'), 'أيام الدراسة غائبة');
    await click('الطلاب');
    ok((await sel(p)) === 'الطلاب', await sel(p));
    ok(await p.isVisible('main #u-planB'), 'قسم الطلاب مطوي');
    ok(await p.isHidden('main #p-schedB'), 'قسم التواريخ ما زال ظاهرًا');
  });

  await t('3.2 العودة إلى «نظرة عامة» تعيد القائمة، والتبويب لا يُضيف خطوات رجوع', async () => {
    await click('نظرة عامة');
    ok(await p.isVisible('main #p-hub > ul.list'), 'القائمة لم تعد');
    await p.click('main .hero button[aria-label="رجوع"]');
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => location.hash)).includes('courses'), await p.evaluate(() => location.hash));
  });

  await t('4.1 صفوف النظرة العامة تفتح صفحاتها وتحدد التبويب المناسب (التنزيل والمشاركة: المشاركة)', async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]');
    await p.click('main #p-hub [data-go=p-export]');
    await p.waitForTimeout(700);
    ok((await sel(p)) === 'المشاركة', await sel(p));
    ok((await tabs(p).count()) === 7, 'شريط التبويبات غاب');
  });

  await t('5.1 شاشات المعلّم الأخرى (اختبار، تصميم) بلا شريط الخطة', async () => {
    await hash(p, '#/lg/e-list/-');
    ok((await p.locator('[role=tablist][aria-label="أقسام الخطة"]').count()) === 0, 'شريط الخطة ظهر في الاختبارات');
  });

  await t('9.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
