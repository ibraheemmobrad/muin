// تبويب «الاستوديو»، والإضافة السريعة: كل صف يفتح وجهته، والتبويب الجاري هو الاستوديو لصفحات الاختبارات والتجويد والتصاميم.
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
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const hash = () => p.evaluate(() => location.hash);
  const cur = () => p.$$eval('nav.nav a[aria-current=page]', a => a.map(x => x.textContent.trim()));
  const go = async h => (await p.evaluate(x => (location.hash = x), h), await p.waitForTimeout(900));
  const title = () => p.textContent('#screen-title');

  await t('1.1 الشريط أربعة تبويبات، والاستوديو يفتح أربع أدوات', async () => {
    const tabs = await p.$$eval('nav.nav a', a => a.map(x => x.textContent.trim()));
    ok(tabs.length === 4 && tabs.includes('الاستوديو'), tabs);
    await p.click('nav.nav a:has-text("الاستوديو")');
    await p.waitForTimeout(500);
    ok((await title()).includes('الاستوديو'), await title());
    ok((await cur()).join() === 'الاستوديو', await cur());
    ok((await p.$$('main ul.list li')).length === 4, 'أربع أدوات');
  });

  await t('2.1 كل أداة تفتح صفحتها، والتبويب الجاري الاستوديو، والرجوع إلى الاستوديو', async () => {
    for (const [row, want] of [
      ['الاختبارات', 'الاختبارات'],
      ['دروس التجويد', 'دروس التجويد'],
      ['مكتشف الأمثلة', 'مكتشف الأمثلة'],
      ['التصاميم والكتب', 'التصاميم والكتب']
    ]) {
      await go('#/studio');
      await p.click('main ul.list li :is(a,button):has-text("' + row + '")');
      await p.waitForTimeout(900);
      ok((await title()).includes(want), [row, await title()]);
      ok((await cur()).join() === 'الاستوديو', [row, await cur()]);
      await p.evaluate(() => document.querySelector('header button[aria-label="رجوع"]').click());
      await p.waitForTimeout(600);
      ok((await hash()).startsWith('#/studio'), [row, await hash()]);
    }
  });

  await t('3.1 صفحات الخطط تبقى تحت «المقررات»', async () => {
    await go('#/lg/p-daily/-');
    ok((await cur()).join() === 'المقررات', await cur());
  });

  await t('4.1 الإضافة السريعة: كل بند يفتح وجهته', async () => {
    for (const [name, h] of [
      ['خطة جديدة', '#/plan-new'],
      ['تسجيل الحضور', '#/att'],
      ['اختبار جديد', '#/lg/e-list'],
      ['درس تجويد', '#/lg/t-lessons'],
      ['تصميم أو كتاب', '#/lg/d-list'],
      ['طلاب', '#/add']
    ]) {
      await go('#/today');
      await p.click('nav.nav .fab');
      await p.waitForSelector('dialog.sheet[open]');
      await p.click('dialog.sheet button.row:has(.t:text-is("' + name + '"))');
      await p.waitForTimeout(900);
      ok((await hash()).startsWith(h), [name, await hash()]);
      ok(!(await p.isVisible('dialog.sheet[open]')), [name, 'النافذة بقيت']);
    }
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
