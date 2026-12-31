// شاشات التصاميم والكتب المستعادة (src/design + src/book على مضيف الشاشات القديمة):
// القائمة، تصميم جديد ومحتواه وبقاؤه وحذفه، كتاب جديد ودرسه وبقاؤه وحذفه. على بيانات معلّم حقيقية.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(1000));
const title = p => p.textContent('#screen-title');
const nD = p => p.evaluate(() => Designs.list.length);
const nB = p => p.evaluate(() => Books.list.length);
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  let did = '',
    bid = '';

  await t(
    '1.1 «التصاميم والكتب» تُفتح من «اليوم» ومن «المقررات»، ويعمل التصميم والكتب عالميًا للنسخ الاحتياطي',
    async () => {
      await hash(p, '#/today');
      await p.click('main a.row:has-text("التصاميم والكتب")');
      await p.waitForTimeout(800);
      ok((await title(p)) === 'التصاميم والكتب', await title(p));
      await hash(p, '#/courses');
      ok(await p.locator('main a.row:has-text("التصاميم والكتب")').count(), 'لا صف في المقررات');
      ok(
        await p.evaluate(() => !!(window.Designs && window.Books && Designs.IDX && Books.IDX)),
        'Designs/Books غائبان'
      );
    }
  );

  await t('2.1 تصميم جديد من القائمة: يُفتح محوره ويُحفظ ويظهر في «تصاميمي»', async () => {
    await hash(p, '#/lg/d-list/-');
    const n0 = await nD(p);
    const f = p.locator('#d-newF');
    if (!(await f.evaluate(e => e.open))) await p.click('#d-newF > summary');
    await p.click('#d-new-thanks, #d-new-cert, ul[aria-label="أنواع التصاميم"] button >> nth=0');
    await p.waitForTimeout(1000);
    ok((await p.evaluate(() => location.hash)).includes('/lg/d-hub'), await p.evaluate(() => location.hash));
    ok((await nD(p)) === n0 + 1, 'لم يُضف تصميم');
    did = await p.evaluate(() => Designs.cur.id || Designs.list.sort((a, b) => b.upd - a.upd)[0].id);
    ok(did, 'بلا معرّف');
  });

  await t('2.2 محتوى التصميم: العنوان يُكتب ويُحفظ ويبقى بعد إعادة فتح التطبيق', async () => {
    await hash(p, '#/lg/d-hub/d-content');
    await p.fill('#title', 'شهادة تجربة المحتوى');
    await p.locator('#title').blur();
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => Designs.cur.f.title === 'شهادة تجربة المحتوى'), 'لم يُسجَّل في التصميم المفتوح');
    await p.reload();
    await p.waitForSelector('#screen-title');
    await p.waitForTimeout(800);
    ok(
      await p.evaluate(() => Designs.list.some(e => (e.title || e.name || '').includes('شهادة تجربة المحتوى'))),
      'العنوان ضاع بعد إعادة الفتح'
    );
  });

  await t('2.3 الاسم والحذف: الإلغاء يُبقي التصميم، والتأكيد يحذفه', async () => {
    await hash(p, '#/lg/d-list/-');
    await p.locator('#d-designList button, #d-designList a').filter({ hasText: 'شهادة تجربة المحتوى' }).first().click();
    await p.waitForTimeout(900);
    await hash(p, '#/lg/d-hub/d-file');
    const n0 = await nD(p);
    await p.click('#d-fDel');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button.soft');
    await p.waitForTimeout(400);
    ok((await nD(p)) === n0, 'الإلغاء حذف التصميم');
    await p.click('#d-fDel');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button:not(.soft)');
    await p.waitForTimeout(1000);
    ok((await nD(p)) === n0 - 1, 'التأكيد لم يحذف');
  });

  await t('2.4 شكل التصميم: معاينة مرسومة وعناصر قابلة للتعديل، ولا أخطاء', async () => {
    await hash(p, '#/lg/d-list/-');
    await p.locator('#d-designList button, #d-designList a').first().click();
    await p.waitForTimeout(900);
    await hash(p, '#/lg/d-hub/-');
    ok((await p.locator('main canvas').count()) >= 1, 'لا معاينة مرسومة');
    await hash(p, '#/lg/d-look/-');
    ok(
      (await p.locator('main .lg-host input, main .lg-host select, main .lg-host button').count()) > 10,
      'شاشة الشكل فارغة'
    );
  });

  await t('3.1 كتاب جديد من «كتبي»: القوالب السبعة، ويُفتح محوره ويُحفظ', async () => {
    await hash(p, '#/lg/d-list/b-list');
    ok((await p.$$('[id^=b-new-]')).length === 7, 'القوالب ' + (await p.$$('[id^=b-new-]')).length);
    const n0 = await nB(p);
    await p.click('#b-new-quran');
    await p.waitForTimeout(1200);
    ok((await p.evaluate(() => location.hash)).includes('/lg/b-hub'), await p.evaluate(() => location.hash));
    ok((await nB(p)) === n0 + 1, 'لم يُضف كتاب');
    bid = await p.evaluate(() => Books.cur.id);
    ok(bid, 'بلا معرّف');
  });

  await t('3.2 الكتاب: إضافة درس، ثم الاسم يبقى بعد إعادة فتح التطبيق', async () => {
    await hash(p, '#/lg/b-hub/-');
    const before = await p.evaluate(() => Books.cur.units.reduce((a, u) => a + u.lessons.length, 0));
    await p.click('button:has-text("أضف درسًا")');
    await p.waitForTimeout(900);
    const after = await p.evaluate(() => Books.cur.units.reduce((a, u) => a + u.lessons.length, 0));
    ok(after === before + 1, before + ' → ' + after);
    await hash(p, '#/lg/b-hub/b-file');
    await p.fill('#b-fname', 'كتاب تجربة الحلقة');
    await p.locator('#b-fname').blur();
    await p.waitForTimeout(1500);
    await p.reload();
    await p.waitForSelector('#screen-title');
    await p.waitForTimeout(800);
    ok(
      await p.evaluate(() => Books.list.some(e => (e.name || e.title || '').includes('كتاب تجربة الحلقة'))),
      'الاسم ضاع'
    );
  });

  await t('3.2b محرر الدرس والصفحات: يُفتح الدرس بأقسامه، وللكتاب صفحات مصغرة ووصف مقروء', async () => {
    await p.evaluate(id => Books.open(id), bid);
    const lid = await p.evaluate(() => Books.cur.units[0].lessons[0].id);
    await p.evaluate(id => Books.openLesson(id), lid);
    await p.waitForTimeout(1200);
    ok((await title(p)).startsWith('الدرس'), await title(p));
    ok(await p.locator('main .lg-host button:has-text("أضف القسم")').count(), 'لا زر لإضافة قسم');
    ok(await p.locator('main .lg-host button:has-text("انسخ القسم")').count(), 'لا أقسام في الدرس');
    await hash(p, '#/lg/b-look/b-pages');
    ok((await p.locator('#b-pagesB canvas, #b-pagesB img').count()) >= 1, 'لا صور مصغرة للصفحات');
    ok(/صفحات|صفحة/.test(await p.textContent('#b-pagesB')), 'لا وصف للصفحات');
  });

  await t('3.3 حذف الكتاب بتأكيد وإلغاء', async () => {
    await p.evaluate(id => Books.open(id), bid);
    await hash(p, '#/lg/b-hub/b-file');
    const n0 = await nB(p);
    await p.click('#b-fDel');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button.soft');
    await p.waitForTimeout(400);
    ok((await nB(p)) === n0, 'الإلغاء حذف الكتاب');
    await p.click('#b-fDel');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] .acts button:not(.soft)');
    await p.waitForTimeout(1000);
    ok((await nB(p)) === n0 - 1, 'التأكيد لم يحذف');
  });

  await t('4.1 لا أخطاء غير ملتقطة في شاشات التصاميم والكتب', async () => {
    ok(!errs.length, errs.slice(0, 3).join(' | '));
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
