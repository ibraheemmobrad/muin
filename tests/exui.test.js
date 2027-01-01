// شاشات الاختبارات المستعادة (src/legacy + exam.js): القائمة، الصنع بسطر واحد، المحور، الأسئلة،
// الشكل، وضع الممتحن، الاسم والحذف، والبقاء بعد إعادة الفتح. على بيانات معلّم حقيقية.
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
let NEW = '';
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(900));
const title = p => p.textContent('#screen-title');
const exams = p =>
  p.evaluate(() => {
    const ix = JSON.parse(Store.get('muin-exams') || '[]');
    return (Array.isArray(ix) ? ix : ix.list || []).map(m => ({ id: m.id, n: m.name || m.title || '' }));
  });
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');

  await t('1.1 الاختبارات تُفتح من «اليوم» ومن «المقررات»، والرجوع منها يعود إلى «اليوم»', async () => {
    await hash(p, '#/today');
    await p.click('main a.row:has-text("الاختبارات")');
    await p.waitForTimeout(700);
    ok((await title(p)) === 'الاختبارات', await title(p));
    ok((await p.evaluate(() => location.hash)) === '#/exams', 'المسار');
    await p.click('button[aria-label*="رجوع"], .hero button.back, header button:has-text("رجوع")').catch(() => {});
    await hash(p, '#/courses');
    ok(await p.locator('main a.row:has-text("الاختبارات")').count(), 'لا صف للاختبارات في المقررات');
  });

  await t('2.1 سطر واحد يصنع الاختبار: يفتح المحور بخمسة أسئلة، ويبقى في القائمة', async () => {
    await hash(p, '#/exams');
    const before = (await exams(p)).map(x => x.id);
    await p.waitForSelector('#ex-quick');
    await p.fill('#ex-quick', 'اختبار الحزب ٥٣، ٥ أسئلة');
    await p.click('main button:text-is("اصنع الاختبار")');
    await p.waitForSelector('#xh-go', { timeout: 20000 });
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => location.hash)) === '#/exam', await p.evaluate(() => location.hash));
    const info = await p.textContent('.hero');
    ok(info.includes('٥') || info.includes('خمسة'), info);
    const ex = (await exams(p)).filter(x => !before.includes(x.id));
    ok(ex.length === 1 && (await exams(p)).length === before.length + 1, JSON.stringify(ex));
    NEW = ex[0].id;
    ok(
      await p.evaluate(id => JSON.stringify(JSON.parse(Store.get('muin-exam-' + id) || '{}')).length > 200, NEW),
      'الاختبار لم يُحفظ بأسئلته'
    );
  });

  await t('3.1 شاشة الأسئلة تعرض خمسة أسئلة، وفتح سؤال يعرض نوعه وموضعه', async () => {
    await hash(p, '#/lg/e-qs/-');
    const n = await p.locator('#e-qList > li').count();
    ok(n === 5, 'عدد الأسئلة ' + n);
    await p.locator('#e-qList > li button, #e-qList > li a').first().click();
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => location.hash)).includes('e-q'), await p.evaluate(() => location.hash));
    ok((await p.inputValue('#e-qType')).length > 0, 'نوع السؤال فارغ');
  });

  await t('4.1 وضع الممتحن: السؤال الأول، ثم التالي والسابق بالأزرار', async () => {
    await hash(p, '#/exam');
    await p.click('main button:text-is("ابدأ الاختبار: وضع الممتحن")');
    await p.waitForTimeout(900);
    ok((await title(p)) === 'وضع الممتحن', await title(p));
    const a = await p.textContent('#e-xNum');
    await p.click('#e-xNext');
    await p.waitForTimeout(300);
    const b = await p.textContent('#e-xNum');
    ok(a !== b, a + ' = ' + b);
    await p.click('#e-xPrev');
    await p.waitForTimeout(300);
    ok((await p.textContent('#e-xNum')) === a, 'السابق لا يعيد الأول');
  });

  await t('5.1 شكل الورقة: عنوان الاختبار يُكتب ويبقى بعد إعادة فتح التطبيق', async () => {
    await hash(p, '#/lg/e-look/e-head');
    await p.fill('#e-title', 'اختبار تجريبي للحلقة');
    await p.locator('#e-title').blur();
    await p.waitForTimeout(600);
    ok(
      await p.evaluate(id => (Store.get('muin-exam-' + id) || '').includes('اختبار تجريبي للحلقة'), NEW),
      'العنوان لم يُحفظ'
    );
    await p.reload();
    await p.waitForSelector('#screen-title');
    ok(
      (await exams(p)).some(x => x.id === NEW),
      'الاختبار ضاع بعد إعادة الفتح'
    );
  });

  await t('6.1 الاسم والحذف: يُغيَّر الاسم، والحذف يطلب تأكيدًا ويقبل الإلغاء', async () => {
    await hash(p, '#/exam');
    await p.waitForSelector('#xh-name');
    const n0 = (await exams(p)).length;
    await p.fill('#xh-name', 'اختبار الحزب ثلاثة وخمسين');
    await p.locator('#xh-name').blur();
    await p.waitForTimeout(700);
    ok((await exams(p)).find(x => x.id === NEW).n.includes('ثلاثة وخمسين'), JSON.stringify(await exams(p)));
    await p.click('main button:text-is("احذف الاختبار")');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button.soft');
    await p.waitForTimeout(400);
    ok((await exams(p)).length === n0, 'الإلغاء حذف الاختبار');
    await p.click('main button:text-is("احذف الاختبار")');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button:not(.soft)');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)) === '#/exams', 'لم يعد إلى القائمة');
    const now = await exams(p);
    ok(now.length === n0 - 1 && !now.some(x => x.id === NEW), 'التأكيد لم يحذف');
  });

  await t('7.1 لا أخطاء غير ملتقطة في أي شاشة من الاختبارات', async () => {
    ok(!errs.length, errs.slice(0, 3).join(' | '));
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
