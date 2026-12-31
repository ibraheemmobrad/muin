// شاشات الخطة المستعادة (src/legacy): فتح خطة للتعديل، وقائمة دروسها، وإضافة درس يُحفظ،
// والتنزيل، ورسائل الأولياء، وفحص الاستعداد، والغياب. على بيانات معلّم حقيقية.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(900));
const host = p => p.evaluate(() => document.querySelector('.lg-host')?.innerText || '');
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const pid = await p.evaluate(() => Plans.metas().filter(m => !m.own)[0].id);
  const n0 = await p.evaluate(i => Plans.metas().find(m => m.id === i).n, pid);

  await t('1.1 «افتح الخطة للتعديل» من شاشة الخطة يفتح صفحتها بدروسها', async () => {
    await hash(p, '#/plan/' + pid);
    await p.click('main button:has-text("افتح الخطة للتعديل")');
    await p.waitForTimeout(2500);
    ok((await p.evaluate(() => location.hash)).includes('plan-over'), await p.evaluate(() => location.hash));
    const over = await p.evaluate(() => document.querySelector('main .over')?.innerText || '');
    ok(over.includes('الدروس'), over.slice(0, 200));
    ok((await p.textContent('#screen-title')).trim().length > 3, 'لا عنوان');
  });

  await t('2.1 قائمة الدروس تعرض كل دروس الخطة', async () => {
    await hash(p, '#/lg/p-rows/-');
    const txt = await host(p);
    const k = (txt.match(/الدرس\s+[\d٠-٩]+\s*:/g) || []).length;
    ok(k === n0, k + ' من ' + n0);
  });

  await t('2.2 إضافة درس جديد تُحفظ وتبقى بعد إعادة الفتح', async () => {
    await p.click('.lg-host #p-addRow');
    await p.waitForTimeout(1500);
    await p.evaluate(() => Plans.flush());
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    const n1 = await p.evaluate(i => Plans.metas().find(m => m.id === i).n, pid);
    ok(n1 === n0 + (process.env.SABOTAGE ? 5 : 1), n1 + ' بعد ' + n0);
  });

  await t('3.1 تعبئة الدروس والشكل والتنزيل تظهر بخياراتها', async () => {
    await p.evaluate(i => Plans.open(i), pid);
    await hash(p, '#/lg/p-gen/-');
    ok((await host(p)).includes('طريقة الملء'), 'تعبئة');
    await hash(p, '#/lg/p-look/-');
    ok((await host(p)).includes('الهوية'), 'شكل');
    await hash(p, '#/lg/p-export/-');
    const x = await host(p);
    ok(x.includes('نزّل PDF') && x.includes('ملف Word'), x.slice(0, 200));
  });

  await t('4.1 رسائل الأولياء وفحص الاستعداد والغياب تفتح وفيها محتواها', async () => {
    await hash(p, '#/lg/p-daily/-');
    ok((await host(p)).includes('واتساب'), 'رسائل');
    await hash(p, '#/lg/p-ready/-');
    const r = await host(p);
    ok(r.includes('اقترح بدايات') && !r.includes('غير متاح'), r.slice(0, 160));
    await hash(p, '#/lg/p-slips/-');
    ok((await host(p)).includes('تعثّر'), 'غياب');
  });

  await t('5.1 الدخول من «اليوم» و«المقررات» إلى أدوات الخطط', async () => {
    await hash(p, '#/today');
    ok(await p.isVisible('main >> text=رسائل أولياء الأمور'), 'اليوم');
    await hash(p, '#/courses');
    ok(await p.isVisible('main >> text=فحص الاستعداد'), 'المقررات');
  });

  await t('9.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });

  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log(results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
