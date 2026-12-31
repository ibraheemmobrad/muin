// شاشة «شكل ورقة الخطة» الجديدة: الهوية، الصفحة والأرقام، العنوان والرأس وسطوره، الأعمدة، الإنجاز.
// كل تعديل يُتحقق من حفظه فعلًا بإعادة فتح الخطة من التخزين.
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
  /* ما حُفظ فعلًا: تُعاد الخطة من التخزين لا من الذاكرة */
  const saved = () =>
    p.evaluate(async m => {
      Plans.flush();
      await new Promise(r => setTimeout(r, 300));
      Plans.open(m);
      return Plans.lookInfo();
    }, pid);
  /** يفتح قسمًا من قائمة «ما تعدّله» في نافذته */
  const sec = async name => {
    await p.evaluate(() => document.querySelector('dialog[open]')?.close());
    await p.click('main .look ul.plain button:has-text("' + name + '")');
    await p.waitForSelector('dialog[open]');
    await p.waitForTimeout(200);
  };
  const open = async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("الشكل")');
    await p.waitForSelector('main .look #lk-cv', { timeout: 30000 });
    await p.waitForTimeout(400);
  };

  await t('1.1 تبويب «الشكل» يفتح الشاشة الجديدة بما في الخطة المحفوظة', async () => {
    await open();
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-look/' + pid), await p.evaluate(() => location.hash));
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'الشكل', 'التبويب');
    const I = await saved();
    ok((await p.locator('main .look ul.plain li').count()) === 6, 'ستة أقسام');
    ok((await p.locator('main #lk-cv').count()) === 1, 'المعاينة');
    await sec('العنوان والرأس');
    ok((await p.inputValue('#lk-title')) === I.title, [await p.inputValue('#lk-title'), I.title]);
    await sec('الهوية');
    ok((await p.locator('dialog[open] input[name=lk-id]').count()) === I.looks.length + 1, 'عدد الهويات');
    await sec('الأعمدة');
    ok((await p.locator('dialog[open] ol[aria-label="الأعمدة"] li').count()) === I.cols.length, 'عدد الأعمدة');
  });

  await t('2.1 تغيير الهوية: يُحفظ، ويُعاد «تلقائي»', async () => {
    await open();
    const I0 = await saved();
    await sec('الهوية');
    const k = I0.looks.find(x => x.k !== I0.id).k;
    await p.check('dialog[open] input[name=lk-id] >> nth=' + (I0.looks.findIndex(x => x.k === k) + 1));
    await p.waitForTimeout(500);
    ok((await saved()).id === k, [(await saved()).id, k]);
    await p.evaluate(() => document.querySelector('dialog[open]')?.close());
    const row = await p.textContent('main .look ul.plain li:first-child');
    ok(row.includes(I0.looks.find(x => x.k === k).n), row);
    await sec('الهوية');
    await p.check('dialog[open] input[name=lk-id] >> nth=0');
    await p.waitForTimeout(500);
    ok((await saved()).id === 'auto', 'تلقائي');
  });

  await t('3.1 الصفحة والأرقام: اتجاه وأرقام وموضع وشارة وخطوط منقّطة تُحفظ', async () => {
    await open();
    await sec('الصفحة والأرقام');
    await p.check('dialog[open] input[name=lk-orient] >> nth=1');
    await p.check('dialog[open] input[name=lk-digits] >> nth=1');
    await p.check('dialog[open] input[name=lk-pos] >> nth=2');
    await p.check('dialog[open] input[name=lk-head] >> nth=1');
    const L0 = (await saved()).lines;
    await p.click('dialog[open] label:has-text("خطوط منقّطة") input');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.orient === 'landscape' && I.digits === 'en' && I.pos === 'paren' && I.head === 'tall' && I.lines === !L0, I);
  });

  await t('4.1 العنوان والسطر والتذييل: تُحفظ عند مغادرة الخانة، بلقطة تراجع واحدة لكل كتابة', async () => {
    await open();
    await sec('العنوان والرأس');
    await p.fill('#lk-title', 'خطة الاختبار الجديدة');
    await p.fill('#lk-sub', 'سطر فرعي');
    await p.fill('#lk-foot', 'بالتوفيق');
    await p.press('#lk-foot', 'Tab');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.title === 'خطة الاختبار الجديدة' && I.sub === 'سطر فرعي' && I.foot === 'بالتوفيق', I);
    await p.fill('#lk-sub', '   ');
    await p.press('#lk-sub', 'Tab');
    await p.waitForTimeout(500);
    ok((await saved()).sub === '', 'السطر الفارغ يعود تلقائيًا');
  });

  await t('4.2 المستوى وحرفه: رقم وحرف يُحفظان، وصفر يزيل المستوى', async () => {
    await open();
    await sec('العنوان والرأس');
    await p.fill('#lk-lvl', '3');
    await p.fill('#lk-sfx', 'ب');
    await p.press('#lk-sfx', 'Tab');
    await p.waitForTimeout(600);
    let I = await saved();
    ok(I.level.n === 3 && I.level.sfx === 'ب' && I.byLevel, I.level);
    await p.fill('#lk-lvl', '0');
    await p.press('#lk-lvl', 'Tab');
    await p.waitForTimeout(600);
    I = await saved();
    ok(I.level.n === 0 && !I.byLevel, I.level);
  });

  await t('4.3 البسملة والشارة والهوية: مفاتيح تُحفظ', async () => {
    await open();
    await sec('العنوان والرأس');
    const I0 = await saved();
    for (const x of ['البسملة في أعلى الصفحة', 'الشارة: المستوى', 'اسمك واسم الحلقة'])
      await p.click('dialog[open] label:has-text("' + x + '") input');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.bism === !I0.bism && I.badge === !I0.badge && I.ident === !I0.ident, [I0, I]);
  });

  await t('5.1 سطور الرأس: إضافة وكتابة اسم وقيمة وحذف، والتركيز على الخانة الجديدة', async () => {
    await open();
    await sec('سطور الرأس');
    const n0 = (await saved()).info.length;
    await p.click('dialog[open] button:text-is("أضف سطرًا إلى الرأس")');
    await p.waitForTimeout(500);
    ok(
      (await p.evaluate(() => document.activeElement?.id)) === 'lk-ik' + n0,
      await p.evaluate(() => document.activeElement?.id)
    );
    await p.fill('#lk-ik' + n0, 'الحلقة');
    await p.fill('#lk-iv' + n0, 'حلقة الفاروق');
    await p.press('#lk-iv' + n0, 'Tab');
    await p.waitForTimeout(600);
    let I = await saved();
    ok(I.info.length === n0 + 1 && I.info[n0].k === 'الحلقة' && I.info[n0].v === 'حلقة الفاروق', I.info);
    await p.click('dialog[open] button:has-text("احذف سطر الرأس ")  >> nth=' + n0);
    await p.waitForTimeout(500);
    I = await saved();
    ok(I.info.length === n0, I.info);
  });

  await t('6.1 عمود جديد: يُضاف في آخر القائمة باسمه ونوعه ويُحفظ', async () => {
    await open();
    await sec('الأعمدة');
    const n0 = (await saved()).cols.length;
    await p.selectOption('#lk-ct', 'check');
    await p.fill('#lk-cn', 'التسميع');
    await p.click('dialog[open] button:text-is("أضف العمود")');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.cols.length === n0 + 1 && I.cols.at(-1).name === 'التسميع', I.cols.at(-1));
    ok((await p.locator('dialog[open] ol[aria-label="الأعمدة"] li').count()) === n0 + 1, 'القائمة');
  });

  await t('6.2 تعديل عمود: إعادة تسميته وإخفاؤه ونقله يمينًا ويسارًا', async () => {
    await open();
    await sec('الأعمدة');
    const n = (await saved()).cols.length;
    await p.click('dialog[open] ol[aria-label="الأعمدة"] li >> nth=' + (n - 1) + ' >> button');
    await p.waitForSelector('dialog[open]');
    await p.fill('#lk-cname', 'التقييم');
    await p.press('#lk-cname', 'Tab');
    await p.waitForTimeout(500);
    ok((await saved()).cols[n - 1].name === 'التقييم', (await saved()).cols[n - 1]);
    await p.click('dialog[open] label:has-text("أخفِه") input');
    await p.waitForTimeout(500);
    ok((await saved()).cols[n - 1].hide === true, 'الإخفاء');
    await p.click('dialog[open] button:text-is("انقله يمينًا")');
    await p.waitForTimeout(600);
    let I = await saved();
    ok(
      I.cols[n - 2].own === 'التقييم',
      I.cols.map(c => c.name)
    );
    await p.click('dialog[open] button:text-is("انقله يسارًا")');
    await p.waitForTimeout(600);
    I = await saved();
    ok(
      I.cols[n - 1].own === 'التقييم',
      I.cols.map(c => c.name)
    );
  });

  await t('6.3 حذف عمود: يُحذف وتُحذف خاناته من الصفوف، والتراجع يعيده', async () => {
    await open();
    await sec('الأعمدة');
    const n = (await saved()).cols.length;
    await p.evaluate(() => {
      const c = Plans.plan.cols.at(-1);
      Plans.plan.rows.forEach(r => (r.c = Object.assign(r.c || {}, { [c.id]: 'x' })));
      Plans.save();
    });
    const cid = await p.evaluate(() => Plans.plan.cols.at(-1).id);
    await p.click('dialog[open] ol[aria-label="الأعمدة"] li >> nth=' + (n - 1) + ' >> button');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] button:text-is("احذف العمود")');
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => Plans.lookInfo().cols.length)) === n - 1, 'لم يُحذف');
    ok((await p.evaluate(id => Plans.plan.rows.some(r => r.c && id in r.c), cid)) === false, 'بقيت الخانات');
    /* saved() يعيد فتح الخطة فيصفّر التراجع، فنقرأ الحال الحية */
    const u = await p.evaluate(() => Plans.lookInfo().undo);
    ok(u.includes('حذف العمود'), u);
    await p.evaluate(() => Plans.rowUndo());
    ok((await p.evaluate(() => Plans.lookInfo().cols.length)) === n, 'التراجع');
  });

  await t('7.1 الإنجاز يُكتب وشكل النسبة يُحفظان', async () => {
    await open();
    await sec('كتابة الإنجاز');
    await p.selectOption('#lk-ms', '3');
    await p.check('dialog[open] input[name=lk-pct] >> nth=1');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.ms === '3' && I.pct === 'int', [I.ms, I.pct]);
  });

  await t('8.1 وصف «الهوية والشكل» في النظرة العامة يفتح الجديدة، ورقم خاطئ يعطي رسالة', async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]');
    await p.click('main .over section[aria-labelledby=ov-parts] button:has-text("الهوية والشكل")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-look/'), await p.evaluate(() => location.hash));
    await hash(p, '#/plan-look/x-none');
    ok((await p.textContent('main')).includes('تعذّر فتح الخطة'), 'خطة خاطئة');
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
