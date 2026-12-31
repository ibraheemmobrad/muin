// شاشة «دروس الخطة» الجديدة: القائمة، وإجراءات الدرس (نقل وتكرار وإدراج وحذف)، والإضافات، والتراجع،
// وفتح محرر الخانات القديم، والحفظ فعلًا. على بيانات معلّم حقيقية.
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
  const stored = () =>
    p.evaluate(m => {
      Plans.open(m);
      return Plans.rowsInfo().items.map(x => x.text);
    }, pid);
  const open = async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("الدروس")');
    await p.waitForSelector('main .rw-list', { timeout: 30000 });
    await p.waitForTimeout(400);
  };
  /* نص الدرس بلا رقمه ولا إنجازه: يتغيران بتغيّر الموضع */
  const core = x =>
    String(x)
      .replace(/^[^:]*:\s*/, '')
      .split('،')[0]
      .trim();
  const texts = () => p.$$eval('main .rw-list li', xs => xs.map(x => x.querySelector('.t')?.textContent || ''));
  const pick = async i => {
    await p.click('main .rw-list li >> nth=' + i + ' >> button');
    await p.waitForSelector('dialog[open]');
  };
  const act = async name => {
    await p.click('dialog[open] button:text-is("' + name + '")');
    await p.waitForTimeout(600);
  };

  await t('1.1 تبويب «الدروس» يفتح الشاشة الجديدة بقائمة تطابق دروس الخطة المحفوظة', async () => {
    await open();
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-rows/' + pid), await p.evaluate(() => location.hash));
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'الدروس', 'التبويب');
    const a = await texts(),
      b = await stored();
    ok(a.length > 2 && JSON.stringify(a) === JSON.stringify(b), [a.length, b.length]);
    ok((await p.textContent('main #rw-say')).includes('اختر درسًا'), 'الملخص');
  });

  await t('2.1 «انقله لأسفل»: يتبدّل درسان، ويرجع التركيز إلى الدرس المنقول، ويُحفظ', async () => {
    await open();
    const before = await texts();
    await pick(0);
    await act('انقله لأسفل');
    await p.waitForTimeout(400);
    const after = await texts();
    ok(core(after[1]) === core(before[0]) && core(after[0]) === core(before[1]), [
      before.slice(0, 2),
      after.slice(0, 2)
    ]);
    ok(
      (await p.evaluate(() => document.activeElement?.closest('li')?.previousElementSibling != null)) === true,
      'التركيز لم يرجع إلى الدرس المنقول'
    );
    ok(JSON.stringify(await stored()) === JSON.stringify(after), 'لم يُحفظ');
  });

  await t('2.2 «انقله لأعلى» للدرس الأول معطّل، و«لأسفل» للأخير معطّل', async () => {
    await open();
    const n = (await texts()).length;
    await pick(0);
    ok(await p.isDisabled('dialog[open] button:text-is("انقله لأعلى")'), 'لأعلى');
    await p.keyboard.press('Escape');
    await pick(n - 1);
    ok(await p.isDisabled('dialog[open] button:text-is("انقله لأسفل")'), 'لأسفل');
    await p.keyboard.press('Escape');
  });

  await t('3.1 «كرّره» و«أدرج درسًا بعده»: يزيد العدد، والنسخة بعد الأصل', async () => {
    await open();
    const n0 = (await texts()).length;
    await pick(1);
    await act('كرّره');
    const a = await texts();
    ok(a.length === n0 + 1 && core(a[1]) === core(a[2]), [n0, a.length, a.slice(0, 3)]);
    await pick(0);
    await act('أدرج درسًا بعده');
    await p.waitForTimeout(500);
    ok((await p.evaluate(() => location.hash)).includes('p-row'), 'لم يفتح محرر الخانات للدرس الفارغ');
    ok((await p.evaluate(() => Plans.rowsInfo().items.length)) === n0 + 2, 'العدد بعد الإدراج');
  });

  await t('4.1 «احذف الدرس» ثم «تراجع»: يُحذف ويعود بعينه، وزر التراجع يسمّي العملية', async () => {
    await open();
    const before = await texts();
    await pick(2);
    await act('احذف الدرس');
    const mid = await texts();
    ok(mid.length === before.length - 1 && core(mid[2]) === core(before[3]), [
      'الحذف',
      before.slice(2, 4),
      mid.slice(2, 3)
    ]);
    const label = await p.textContent('main button:has-text("تراجع عن")');
    ok(label.includes('حذف الصف'), label);
    await p.click('main button:has-text("تراجع عن")');
    await p.waitForTimeout(600);
    ok(JSON.stringify(await texts()) === JSON.stringify(before), 'لم يعد الدرس');
    ok(JSON.stringify(await stored()) === JSON.stringify(before), 'لم يُحفظ التراجع');
  });

  await t('5.1 الإضافات: مراجعة واختبار وعنوان تدخل في آخر القائمة بأنواعها، وكل منها يفتح محرر خاناته', async () => {
    for (const [btn, chip] of [
      ['أضف مراجعة', 'مراجعة'],
      ['أضف اختبارًا', 'اختبار'],
      ['أضف عنوانًا فاصلًا', 'عنوان']
    ]) {
      await open();
      const n0 = (await texts()).length;
      await p.click('main button:text-is("' + btn + '")');
      await p.waitForTimeout(900);
      ok((await p.evaluate(() => location.hash)).includes('p-row'), btn + ': لم يفتح المحرر');
      const info = await p.evaluate(() => Plans.rowsInfo());
      ok(
        info.items.length === n0 + 1 &&
          info.items.at(-1).kind === { مراجعة: 'rev', اختبار: 'test', عنوان: 'head' }[chip],
        [btn, info.items.at(-1)]
      );
    }
  });

  await t('6.1 «عدّل خانات الدرس» يفتح المحرر القديم للدرس نفسه، والرجوع منه إلى القائمة الجديدة', async () => {
    await open();
    const txt = (await texts())[1];
    await pick(1);
    await act('عدّل خانات الدرس');
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => location.hash)).includes('p-row'), await p.evaluate(() => location.hash));
    ok(await p.isVisible('main #p-rowSum'), 'ملخص الدرس غير ظاهر');
    ok((await p.textContent('main #p-rowSum')).trim() === txt.trim(), [await p.textContent('main #p-rowSum'), txt]);
    await p.click('main button[aria-label="رجوع"]');
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-rows/'), await p.evaluate(() => location.hash));
  });

  await t(
    '7.1 «مقادير الدروس» و«كتابة الدروس نصًا» يفتحان قسميهما القديمين، ووصف الدروس في النظرة العامة يفتح الجديدة',
    async () => {
      await open();
      await p.click('main button:text-is("مقادير الدروس")');
      await p.waitForTimeout(800);
      ok((await p.evaluate(() => location.hash)).includes('p-amts'), await p.evaluate(() => location.hash));
      await open();
      await p.click('main button:text-is("كتابة الدروس نصًا")');
      await p.waitForTimeout(800);
      ok((await p.evaluate(() => location.hash)).includes('p-text'), await p.evaluate(() => location.hash));
      await hash(p, '#/lg/open/' + pid);
      await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]');
      await p.click('main .over section[aria-labelledby=ov-parts] button:has-text("الدروس")');
      await p.waitForTimeout(900);
      ok((await p.evaluate(() => location.hash)).startsWith('#/plan-rows/'), await p.evaluate(() => location.hash));
    }
  );

  await t('8.1 خطة بلا دروس: رسالة وزر «درس جديد»؛ ورقم خطة خاطئ: رسالة بدل شاشة فارغة', async () => {
    await p.evaluate(m => {
      Plans.open(m);
      Plans.plan.rows.length = 0;
      Plans.save();
      Plans.flush();
    }, pid);
    await open().catch(() => {});
    await hash(p, '#/plan-rows/' + pid);
    await p.waitForSelector('main .rows', { timeout: 30000 });
    ok((await p.textContent('main .rows')).includes('لا دروس بعد'), await p.textContent('main .rows'));
    await p.click('main button:text-is("درس جديد")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => Plans.rowsInfo().items.length)) === 1, 'لم يُضف درس');
    await hash(p, '#/plan-rows/x-none');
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
