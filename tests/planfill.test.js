// شاشة «تعبئة الدروس» الجديدة لخطة مفتوحة: تقرأ إعدادات الخطة، وتعاين، وتطبّق بالاستبدال أو الإضافة،
// وتحفظ ما لا تعرضه الشاشة، وتبقى الصفحة القديمة متاحة باسم «الضبط الكامل». على بيانات معلّم حقيقية.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(800));
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const pid = await p.evaluate(() => Plans.metas().find(m => !m.own).id);
  const rowsOf = () =>
    p.evaluate(m => {
      Plans.open(m);
      return Plans.plan.rows.filter(r => !r.head).length;
    }, pid);
  const genOf = () =>
    p.evaluate(m => {
      Plans.open(m);
      return JSON.parse(JSON.stringify(Plans.plan.gen || {}));
    }, pid);
  const openFill = async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("التعبئة")');
    await p.waitForSelector('main #gt', { timeout: 30000 });
    await p.waitForTimeout(500);
  };
  const lessons = async () =>
    Number(((await p.textContent('main section[aria-live] b')) || '').match(/\d+/)?.[0] || '0');
  const arN = s => Number(String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const count = async () => arN(((await p.textContent('main section[aria-live] b')) || '').replace(/[^٠-٩0-9]/g, ''));

  await t('1.1 تبويب «التعبئة» يفتح الشاشة الجديدة بإعدادات الخطة المحفوظة', async () => {
    const g = await genOf();
    await openFill();
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-fill/' + pid), await p.evaluate(() => location.hash));
    ok((await p.textContent('main .hero')).includes('تعبئة الدروس'), 'العنوان');
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'التعبئة', 'التبويب');
    ok((await p.inputValue('#pp')) === (g.portion || ''), [await p.inputValue('#pp'), g.portion]);
    ok((await p.locator('main #gt option').count()) === 6, 'الأهداف الستة');
    ok((await p.inputValue('#gt')) === (g.type || 'madd'), [await p.inputValue('#gt'), g.type]);
  });

  await t('1.2 المعاينة تطابق دروس الخطة الحالية قبل أي تغيير', async () => {
    await openFill();
    const n = await rowsOf();
    ok((await count()) === n, [await count(), n]);
  });

  await t('2.1 تغيير الإعدادات يغيّر المعاينة فورًا، والإلغاء عند التأكيد لا يمس الخطة', async () => {
    await openFill();
    const before = await rowsOf();
    await p.fill('#sn', '8');
    await p.waitForTimeout(400);
    ok((await count()) === 8, await count());
    await p.click('main .wiz-nav button:text-is("طبّق")');
    await p.waitForSelector('[role=alertdialog], [role=dialog]');
    await p.click(
      '[role=alertdialog] button:has-text("إلغاء"), [role=dialog] button:has-text("إلغاء"), [role=alertdialog] button:has-text("ألغ"), [role=dialog] button:has-text("ألغ")'
    );
    await p.waitForTimeout(600);
    ok((await rowsOf()) === before, 'تغيّرت الدروس رغم الإلغاء');
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-fill'), 'غادر الشاشة');
  });

  await t('2.2 «طبّق» بالاستبدال بعد التأكيد: تتغير الدروس وإعدادات الخطة، وتعود إلى النظرة العامة', async () => {
    await openFill();
    await p.fill('#sn', '8');
    await p.waitForTimeout(400);
    await p.click('main .wiz-nav button:text-is("طبّق")');
    await p.waitForSelector('[role=alertdialog], [role=dialog]');
    await p.click('[role=alertdialog] button:has-text("استبدل"), [role=dialog] button:has-text("استبدل")');
    await p.waitForTimeout(1500);
    ok((await rowsOf()) === 8, await rowsOf());
    ok((await genOf()).n === 8, await genOf());
    ok((await p.evaluate(() => location.hash)).includes('plan-over'), await p.evaluate(() => location.hash));
  });

  await t('2.3 «أضفها بعدها»: تُضاف الدروس إلى ما قبلها بلا استبدال ولا سؤال', async () => {
    await openFill();
    const before = await rowsOf();
    await p.fill('#sn', '3');
    await p.check('main input[name=mode] >> nth=1');
    await p.click('main .wiz-nav button:text-is("طبّق")');
    await p.waitForTimeout(1500);
    ok((await rowsOf()) === before + 3, [await rowsOf(), before]);
  });

  await t('3.1 ما لا تعرضه الشاشة يبقى: قواعد الزيادة المخصصة وسقفها بعد تطبيق من هذه الشاشة', async () => {
    await p.evaluate(m => {
      Plans.open(m);
      Object.assign(Plans.plan.gen, {
        type: 'madd',
        portion: 'الحزب ٥٣',
        u: 'auto',
        rules: [[2, 3]],
        cap: 15,
        min: 4,
        halves: 'less'
      });
      Plans.save();
      Plans.flush();
    }, pid);
    await openFill();
    await p.selectOption('#ms', '3');
    await p.waitForTimeout(300);
    await p.click('main .wiz-nav button:text-is("طبّق")');
    await p.waitForSelector('[role=alertdialog], [role=dialog]');
    await p.click('[role=alertdialog] button:has-text("استبدل"), [role=dialog] button:has-text("استبدل")');
    await p.waitForTimeout(1500);
    const g = await genOf();
    ok(g.u === '3' && JSON.stringify(g.rules) === '[[2,3]]' && g.cap === 15 && g.min === 4, g);
  });

  await t('4.1 المراجعة والاختبار: تظهر حقولها بحسب الاختيار وتصل إلى الإعدادات', async () => {
    await openFill();
    await p.selectOption('#gt', 'split');
    await p.fill('#pp', 'الحزب ٥٣');
    await p.fill('#sn', '6');
    ok((await p.locator('main #weave').count()) === 1, 'غابت المراجعة والاختبار');
    ok((await p.locator('main #wn').count()) === 0, 'ظهر حقل بعد كل كم درس قبل الاختيار');
    await p.selectOption('#wr', 'every');
    await p.fill('#wn', '2');
    await p.waitForTimeout(400);
    const total = await count();
    ok(total > 6, ['صفوف المراجعة لم تدخل في المعاينة', total]);
    await p.selectOption('#gt', 'madd');
    ok((await p.locator('main #weave').count()) === 0, 'ظهرت المراجعة للمد والجزر');
  });

  await t('5.1 الاستعداد للسرد بلا تواريخ: رسالة واضحة وزر «حدّد التواريخ» يفتح تبويب التواريخ', async () => {
    await p.evaluate(m => {
      Plans.open(m);
      const s = Plans.plan.sched || (Plans.plan.sched = {});
      delete s.start;
      delete s.end;
      Plans.save();
      Plans.flush();
    }, pid);
    await openFill();
    await p.selectOption('#gt', 'sard');
    await p.fill('#pp', 'جزء عم');
    await p.waitForTimeout(500);
    ok((await p.locator('main button:text-is("حدّد التواريخ")').count()) === 1, 'غاب الزر');
    await p.click('main button:text-is("حدّد التواريخ")');
    await p.waitForTimeout(800);
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'التواريخ', 'لم يفتح التواريخ');
  });

  await t('6.1 الصفحة القديمة تبقى: «الضبط الكامل» يفتحها، وصف التعبئة في النظرة العامة يفتح الجديدة', async () => {
    await openFill();
    await p.click('main button:text-is("الضبط الكامل")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).includes('p-gen'), await p.evaluate(() => location.hash));
    ok(await p.isVisible('main #p-gen'), 'الصفحة القديمة غير ظاهرة');
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]');
    await p.click('main .over section[aria-labelledby=ov-parts] button:has-text("تعبئة الدروس")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-fill/'), await p.evaluate(() => location.hash));
  });

  await t('7.1 فتح الشاشة مباشرة بعد إعادة التحميل يفتح الخطة من رقمها', async () => {
    const h = '#/plan-fill/' + pid;
    await p.goto((await p.url()).split('#')[0] + h);
    await p.reload();
    await p.waitForSelector('main #gt', { timeout: 30000 });
    ok((await p.locator('main #gt option').count()) === 6, 'لم تظهر الشاشة');
  });

  await t('7.2 رقم خطة غير موجود: رسالة بدل شاشة فارغة', async () => {
    await hash(p, '#/plan-fill/x-none');
    await p.waitForTimeout(600);
    ok((await p.textContent('main')).includes('تعذّر فتح الخطة'), await p.textContent('main'));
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
