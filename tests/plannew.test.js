// صنع خطة جديدة في الواجهة الجديدة على بيانات معلّم حقيقية: المعاينة، والخطأ الواضح، والإنشاء في فرع،
// وبقاء الخطة بعد إعادة الفتح، وعدم المساس بخططه القديمة.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(500));
const title = p => p.textContent('#screen-title');
const metas = p =>
  p.evaluate(() =>
    Plans.metas()
      .filter(m => !m.own)
      .map(m => m.id)
  );
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  await hash(p, '#/plan-new/-');
  await p.waitForFunction(() => document.querySelector('#pp'), null, { timeout: 30000 });
  const before = await metas(p);
  let made = '';

  await t('1.1 المعاينة: مقرر صحيح يعطي عدد الدروس، ومقرر خطأ يعطي سببًا واضحًا ويمنع الإنشاء', async () => {
    await p.fill('#pp', 'الحزب ٥٣');
    await p.waitForTimeout(700);
    ok(/درسًا|درس|دروس/.test(await p.textContent('section[role=status]')), await p.textContent('section[role=status]'));
    ok(!(await p.isDisabled('button[type=submit]')), 'زر الإنشاء معطّل رغم صحة المقرر');
    await p.fill('#pp', 'سورة غير موجودة');
    await p.waitForTimeout(700);
    ok(await p.isDisabled('button[type=submit]'), 'الزر مفعّل رغم الخطأ');
    ok((await p.textContent('section[role=status]')).length > 25, 'لا رسالة خطأ');
  });

  await t('2.1 إنشاء تثبيت من الحزب ٥٣: تُفتح الخطة بدروسها، وتُضاف مرة واحدة', async () => {
    await p.fill('#pp', 'الحزب ٥٣');
    await p.waitForTimeout(600);
    await p.click('button[type=submit]');
    await p.waitForTimeout(2500);
    const now = await metas(p);
    ok(now.length === before.length + (process.env.SABOTAGE ? 2 : 1), now.length + ' بعد ' + before.length);
    made = now.find(x => !before.includes(x));
    ok(made, 'لا معرّف للخطة الجديدة');
    ok((await p.evaluate(() => location.hash)).includes(made), await p.evaluate(() => location.hash));
  });

  await t('2.2 الخطة الجديدة تبقى بعد إعادة الفتح وتظهر في المقررات', async () => {
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await metas(p)).includes(made), 'ضاعت');
    await hash(p, '#/courses');
    ok(await p.evaluate(m => JSON.stringify([Curr.d.root, Curr.d.f]).includes(m), made), 'ليست في شجرة المقررات');
  });

  await t('3.1 إنشاء خطة حفظ بمقدار وجملة مكتوبة، داخل فرع جديد', async () => {
    await p.evaluate(() => Curr.d && 0);
    const fid = await p.evaluate(() => {
      const d = Curr.d;
      return Object.keys(d.f)[0] || '';
    });
    ok(fid, 'لا فرع في بيانات الاختبار');
    await hash(p, '#/plan-new/' + fid);
    await p.waitForFunction(() => document.querySelector('#ps'), null, { timeout: 30000 });
    const b4 = await metas(p);
    await p.fill('#pp', 'سورة الملك');
    await p.click('input[name=kind] >> nth=2');
    await p.fill('#pa', '1');
    await p.waitForTimeout(800);
    ok(!(await p.isDisabled('button[type=submit]')), await p.textContent('section[role=status]'));
    await p.click('button[type=submit]');
    await p.waitForTimeout(2500);
    const now = await metas(p);
    const id = now.find(x => !b4.includes(x));
    ok(id, 'لم تُنشأ');
    ok(
      await p.evaluate(([f, m]) => (Curr.d.f[f].items || []).some(r => r.id === m), [fid, id]),
      'ليست في الفرع المختار'
    );
  });

  await t('4.1 خطط المعلّم القديمة سليمة بعد الإنشاء', async () => {
    const now = await metas(p);
    ok(
      before.every(x => now.includes(x)),
      'اختفت خطة قديمة'
    );
  });

  await t('5.1 زر «خطة جديدة» في المقررات يفتح الشاشة', async () => {
    await hash(p, '#/courses');
    await p.click('main button:has-text("خطة جديدة")');
    await p.waitForTimeout(400);
    ok((await title(p)).includes('خطة جديدة'), await title(p));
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
