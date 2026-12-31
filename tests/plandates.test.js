// شاشة «التواريخ وأيام الدراسة» الجديدة: التقويمان، وأول درس وآخر موعد، وأيام الدراسة، والإجازات، وعمودا التاريخ واليوم، وتعثّر الطالب.
// يُتحقق من المحفوظ فعلًا بإعادة فتح الخطة من التخزين.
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
      return { ...Plans.datesInfo(), rows: Plans.plan.rows.length, off: Plans.plan.sched.offL.length };
    }, pid);
  const open = async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("التواريخ")');
    await p.waitForSelector('main .dates #dt-sum', { timeout: 30000 });
    await p.waitForTimeout(500);
  };
  /* تهيئة من المحرك مباشرة، ثم الشاشة هي ما يُختبر */
  const prep = fn =>
    p.evaluate(
      async ([m, src]) => {
        Plans.open(m);
        new Function('P', src)(Plans);
        Plans.flush();
        await new Promise(r => setTimeout(r, 300));
      },
      [pid, fn]
    );
  const status = () => p.textContent('#status');
  const waitSay = async re => {
    for (let i = 0; i < 30; i++) {
      const s = (await status()) || '';
      if (re.test(s)) return s;
      await p.waitForTimeout(400);
    }
    return (await status()) || '';
  };
  const yr = await p.evaluate(() => new Date().getFullYear());

  await t('1.1 تبويب «التواريخ» يفتح الشاشة الجديدة', async () => {
    await open();
    ok(
      (await p.evaluate(() => location.hash)).startsWith('#/plan-dates/' + pid),
      await p.evaluate(() => location.hash)
    );
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'التواريخ', 'التبويب');
    ok((await p.locator('main .lg-page:visible').count()) === 0, 'صفحة قديمة ظاهرة');
  });

  await t('2.1 تاريخ أول درس بالميلادي: القوائم تُحفظ تاريخًا صحيحًا', async () => {
    await prep("P.datesSet('start',''); P.datesSet('inCal','greg')");
    await open();
    await p.click('#dt-start-set');
    await p.waitForSelector('#dt-start-d');
    await p.selectOption('#dt-start-y', String(yr));
    await p.selectOption('#dt-start-m', '3');
    await p.selectOption('#dt-start-d', '15');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.start === yr + '-03-15', I.start);
    ok(/لم يُحدَّد/.test(I.out) === false && /أول صف|أول درس/.test(I.out), I.out);
  });

  await t('2.2 اليوم الزائد على أيام الشهر يُقطع ويُعلن', async () => {
    await prep("P.datesSet('inCal','greg'); P.datesSet('start','" + yr + "-01-31')");
    await open();
    await p.selectOption('#dt-start-m', '2');
    const s = await waitSay(/يومًا، فصار اليوم/);
    ok(/فصار اليوم/.test(s), s);
    await p.waitForTimeout(600);
    const I = await saved();
    ok(I.start === yr + '-02-' + String(new Date(yr, 2, 0).getDate()), I.start);
  });

  await t('2.3 التقويم الهجري: أسماء الأشهر هجرية، ويُحفظ الخيار', async () => {
    await prep("P.datesSet('start','" + yr + "-03-15')");
    await open();
    await p.check('input[name=dt-incal] >> nth=0');
    await p.waitForTimeout(700);
    const months = await p.locator('#dt-start-m option').allTextContents();
    ok(months[0] === 'محرم' && months.length === 12, months);
    ok((await saved()).inCal === 'hijri', 'لم يُحفظ الهجري');
    await open();
    await p.check('input[name=dt-incal] >> nth=1');
    await p.waitForTimeout(700);
    ok((await p.locator('#dt-start-m option').first().textContent()) === 'يناير', 'ليس ميلاديًا');
    ok((await saved()).inCal === 'greg', 'لم يُحفظ الميلادي');
  });

  await t('3.1 أيام الدراسة: إلغاء يوم يُحفظ، وإلغاء الكل يعيد الافتراضي', async () => {
    await prep("P.datesSet('days',[0,1,2,3,4])");
    await open();
    await p.uncheck('#dt-days input >> nth=4');
    await p.waitForTimeout(600);
    ok(JSON.stringify((await saved()).days) === '[0,1,2,3]', JSON.stringify((await saved()).days));
    await open();
    for (const i of [0, 1, 2, 3]) await p.locator('#dt-days input').nth(i).click();
    await p.waitForTimeout(700);
    ok(JSON.stringify((await saved()).days) === '[0,1,2,3,4]', 'لم تعد الأيام الافتراضية');
    ok(/رجعت أيام الدراسة المعتادة/.test((await status()) || ''), await status());
    await open();
    ok((await p.locator('#dt-days input:checked').count()) === 5, 'الخانات لا تطابق المحفوظ');
  });

  await t('3.2 التقويم في الصفحة يُحفظ', async () => {
    await open();
    await p.check('input[name=dt-cal] >> nth=1');
    await p.waitForTimeout(600);
    ok((await saved()).cal === 'greg', 'لم يُحفظ');
    await open();
    await p.check('input[name=dt-cal] >> nth=0');
    await p.waitForTimeout(600);
    ok((await saved()).cal === 'hijri', 'لم يُحفظ الهجري');
  });

  await t('4.1 آخر موعد: يُحدَّد ويظهر في الملخص ويُمسح', async () => {
    await prep("P.datesSet('inCal','greg'); P.datesSet('start','" + yr + "-03-15'); P.datesSet('end','')");
    await open();
    await p.click('#dt-end-set');
    await p.waitForSelector('#dt-end-d');
    await p.waitForTimeout(600);
    const I = await saved();
    ok(/^\d{4}-\d{2}-\d{2}$/.test(I.end) && I.end > I.start, I.end);
    ok(/آخر موعد/.test(I.out), I.out);
    await open();
    await p.click('#dt-end-clear');
    await p.waitForTimeout(600);
    ok((await saved()).end === '', 'لم يُمسح');
  });

  await t('5.1 الإجازات: إضافة وضبط الأول والآخر ثم حذف، وكلها محفوظة', async () => {
    await prep(
      "P.datesSet('inCal','greg'); P.datesSet('start','" +
        yr +
        "-03-15'); while (P.datesInfo().offs.length) P.offOp('del', 0)"
    );
    await open();
    await p.click('#dt-offadd');
    await p.waitForSelector('#dt-off0f-d');
    ok((await saved()).off === 1, 'لم تُضف');
    await open();
    await p.selectOption('#dt-off0f-m', '4');
    await p.selectOption('#dt-off0f-d', '10');
    await p.waitForTimeout(500);
    await p.click('#dt-off0t-set');
    await p.waitForSelector('#dt-off0t-d');
    await p.waitForTimeout(500);
    const I = await saved();
    ok(I.offs[0].f === yr + '-04-10' && I.offs[0].t > I.offs[0].f, JSON.stringify(I.offs));
    await open();
    await p.click('#dt-off0del');
    await p.waitForTimeout(600);
    ok((await saved()).off === 0, 'لم تُحذف');
  });

  await t('5.2 آخر يوم قبل أوله: تصير الإجازة يومًا واحدًا ويُعلن', async () => {
    await prep(
      "P.datesSet('inCal','greg'); while (P.datesInfo().offs.length) P.offOp('del', 0); P.offOp('add'); P.offOp('set',0,'f','" +
        yr +
        "-05-20'); P.offOp('set',0,'t','" +
        yr +
        "-05-25')"
    );
    await open();
    await p.selectOption('#dt-off0t-d', '10');
    const s = await waitSay(/آخر يوم قبل أوله/);
    ok(/آخر يوم قبل أوله/.test(s), s);
    await p.waitForTimeout(600);
    ok((await saved()).offs[0].t === '', JSON.stringify((await saved()).offs));
  });

  await t('6.1 عمودا التاريخ واليوم: يُضافان مرة واحدة ويتعطل الزر', async () => {
    await prep(
      "const i = (P.plan.cols||[]).findIndex(c=>c.t==='date'); if (i>=0) P.colOp('del', i); const j = P.plan.cols.findIndex(c=>c.t==='day'); if (j>=0) P.colOp('del', j)"
    );
    await open();
    ok(!(await p.isDisabled('#dt-adddate')), 'معطل قبل الإضافة');
    await p.click('#dt-adddate');
    await p.waitForTimeout(600);
    ok(await p.isDisabled('#dt-adddate'), 'لم يتعطل');
    ok((await p.textContent('#dt-adddate')).includes('موجود'), await p.textContent('#dt-adddate'));
    ok((await saved()).hasDate === true, 'لم يُحفظ العمود');
    await p.click('#dt-addday');
    await p.waitForTimeout(600);
    ok((await saved()).hasDay === true, 'لم يُحفظ عمود اليوم');
  });

  await t('7.1 تعثّر: أعد الدرس يضيف صفًّا، والتراجع يعيده', async () => {
    await prep("P.datesSet('inCal','greg'); P.datesSet('start','" + yr + "-03-15')");
    await open();
    const n0 = (await saved()).rows;
    await open();
    await p.fill('#dt-rown', '1');
    await p.click('#dt-rep');
    const s = await waitSay(/أُعيد الصف/);
    ok(/أُعيد الصف/.test(s), s);
    ok((await p.evaluate(() => Plans.plan.rows.length)) === n0 + 1, 'لم يُضف الصف');
    await p.click('#dt-undo');
    await waitSay(/تراجعت عن/);
    ok((await p.evaluate(() => Plans.plan.rows.length)) === n0, 'لم يتراجع');
  });

  await t('7.2 تعثّر: التأجيل يضيف إجازة ويؤخر الموعد', async () => {
    await prep(
      "P.datesSet('inCal','greg'); P.datesSet('start','" +
        yr +
        "-03-15'); while (P.datesInfo().offs.length) P.offOp('del', 0)"
    );
    await open();
    const off0 = (await saved()).off;
    await open();
    await p.fill('#dt-rown', '2');
    await p.fill('#dt-days2', '2');
    await p.click('#dt-post');
    const s = await waitSay(/أُجِّل الصف/);
    ok(/أُجِّل الصف ٢/.test(s) && /يومي دراسة/.test(s), s);
    await p.waitForTimeout(500);
    ok((await saved()).off === off0 + 1, 'لم تُضف إجازة التأجيل');
  });

  await t('7.3 تعثّر: التقسيم يضيف صفًّا', async () => {
    await open();
    const n0 = (await saved()).rows;
    await open();
    await p.fill('#dt-rown', '1');
    await p.click('#dt-split');
    const s = await waitSay(/قُسّم الصف/);
    ok(/قُسّم الصف ١/.test(s), s);
    await p.waitForTimeout(500);
    ok((await saved()).rows === n0 + 1, 'لم يُقسَّم');
  });

  await t('7.4 تعثّر: رقم صف غير صالح يُعلن الفشل ولا يغيّر شيئًا', async () => {
    await open();
    const n0 = (await saved()).rows;
    await open();
    await p.fill('#dt-rown', '9999');
    await p.click('#dt-rep');
    const s = await waitSay(/رقم الصف غير صالح/);
    ok(/رقم الصف غير صالح/.test(s), s);
    ok((await saved()).rows === n0, 'تغيّرت الصفوف');
  });

  await t('8.1 صف «التواريخ» في النظرة العامة ومسارا التواريخ والتعثّر القديمان يفتحون الشاشة الجديدة', async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('main .over section[aria-labelledby=ov-parts]', { timeout: 30000 });
    await p.click('main .over section[aria-labelledby=ov-parts] button:has-text("التواريخ وأيام الدراسة")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-dates/'), await p.evaluate(() => location.hash));
    for (const part of ['p-sched', 'p-slip']) {
      await hash(p, '#/lg/p-hub/' + part);
      ok(
        (await p.evaluate(() => location.hash)).startsWith('#/plan-dates/'),
        part + ': ' + (await p.evaluate(() => location.hash))
      );
    }
  });

  await t('9.1 خطة خاطئة تعطي رسالة، ولا أخطاء في الصفحة', async () => {
    await hash(p, '#/plan-dates/x-none');
    ok((await p.textContent('main')).includes('تعذّر فتح الخطة'), 'خطة خاطئة');
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
