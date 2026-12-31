// تبويب «الطلاب» في تحرير الخطة: من أُسندت إليهم، حالتهم، والإسناد لغيرهم.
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
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  /* خطة منهج لها إسنادات حيّة في بيانات التجربة */
  const info = await p.evaluate(() => {
    const d = Studs.d;
    const pid = d.asg.find(a => a.pid && Studs.asg(a.id))?.pid;
    const n = d.asg.filter(a => a.pid === pid).length;
    return { pid, n };
  });

  await t('1.1 يُفتح من تبويب «الطلاب» ويعرض من أُسندت إليهم', async () => {
    ok(info.pid, 'لا خطة مسندة في بيانات التجربة');
    await hash(p, '#/lg/open/' + info.pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("الطلاب")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-studs/' + info.pid), 'المسار');
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'الطلاب', 'التبويب');
    const rows = await p.locator('main ul.list li').count();
    ok(rows >= 1 && rows <= info.n, ['الصفوف', rows, info.n]);
    ok((await p.textContent('main')).includes('مسندة إلى'), 'الملخص');
  });

  await t('2.1 الصف يفتح إسناد الطالب، وزر الإسناد يفتح شاشة الإسناد لهذه الخطة', async () => {
    await hash(p, '#/plan-studs/' + info.pid);
    await p.click('main ul.list li:first-child :is(a, button)');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/asg/'), await p.evaluate(() => location.hash));
    await hash(p, '#/plan-studs/' + info.pid);
    await p.click('main button:has-text("أسند هذه الخطة")');
    await p.waitForTimeout(900);
    ok(
      (await p.evaluate(() => location.hash)).startsWith('#/assign/' + info.pid),
      await p.evaluate(() => location.hash)
    );
  });

  await t('3.1 المسار القديم ينقل إلى الجديد، وخطة غير موجودة تعطي رسالة', async () => {
    await p.evaluate(pid => Plans.open(pid), info.pid);
    await hash(p, '#/lg/p-hub/u-plan');
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-studs/'), await p.evaluate(() => location.hash));
    await hash(p, '#/plan-studs/x-none');
    ok((await p.textContent('main')).includes('تعذّر فتح الخطة'), 'خطة خاطئة');
  });

  await t('4.1 لا أخطاء في الصفحة', async () => {
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
