// مجالس السرد في الواجهة الجديدة، على بيانات معلّم حقيقي مسجَّلة:
// القائمة مفصولة وكل طالب فيها، وإضافة طالب، والموعد والخطوات والرسائل، والعدّادان والنتيجة والإلغاء والمحاولات.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(400));
const title = p => p.textContent('#screen-title');
const st = (p, id) => p.evaluate(i => JSON.parse(JSON.stringify(Sard.d.students.find(s => s.id === i) || null)), id);
const confirmAsk = (p, yes) => p.click(yes ? '.acts button:not(.soft)' : '.acts button.soft');
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  await p.evaluate(() => {
    window.__clip = [];
    navigator.clipboard.writeText = async x => void window.__clip.push(x);
  });
  let sid = '';

  /* الأقسام تبويبات: يمرّ على كل تبويب مجلس (دون «أتمّوا مستواهم») ويجمع صفوفه */
  const tabRows = async () => {
    const tabs = p.locator('main [role=tablist][aria-label="أقسام المجالس"] button[role=tab]');
    const n = await tabs.count();
    const out = [];
    for (let i = 0; i < n; i++) {
      const tb = tabs.nth(i);
      const name = await tb.textContent();
      await tb.click();
      await p.waitForTimeout(200);
      const hrefs = await p.$$eval('main [role=tabpanel] a.row[href*="sard-s"]', a =>
        a.map(x => x.getAttribute('href'))
      );
      out.push({ name, hrefs, selected: await tb.getAttribute('aria-selected') });
    }
    return out;
  };

  await t('1.1 القائمة تبويبات: كل طالب في السرد له صف في تبويب، وعدد كل تبويب في اسمه', async () => {
    await hash(p, '#/sard');
    ok((await title(p)).includes('مجالس السرد'), await title(p));
    ok(!(await p.locator('main section > h2').count()), 'بقيت عناوين أقسام بدل التبويبات');
    const n = await p.evaluate(() => Sard.d.students.length);
    const R = (await tabRows()).filter(x => !x.name.includes('أتمّوا'));
    ok(R.length > 0, 'لا تبويبات');
    ok(
      R.every(x => x.selected === 'true'),
      'التبويب المضغوط لا يُحدَّد'
    );
    const total = R.reduce((a, x) => a + x.hrefs.length, 0);
    ok(total === n, 'الصفوف ' + total + ' مقابل ' + n);
    const AR = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    ok(
      R.every(x => +AR(x.name.match(/\(([٠-٩]+)\)/)[1]) === x.hrefs.length),
      JSON.stringify(R.map(x => [x.name, x.hrefs.length]))
    );
  });

  await t('1.2 كل طالب في تبويب واحد فقط', async () => {
    const R = (await tabRows()).filter(x => !x.name.includes('أتمّوا'));
    const all = R.flatMap(x => x.hrefs);
    ok(new Set(all).size === all.length, 'طالب في أكثر من تبويب');
    ok(all.length === (await p.evaluate(() => Sard.d.students.length)), 'ناقص');
  });

  await t('2.1 إضافة طالب بنموذج: يُحفظ ويبقى بعد إعادة الفتح، وبلا اسم يُعلَن الفشل', async () => {
    const before = await p.evaluate(() => Sard.d.students.length);
    await hash(p, '#/sard-add');
    await p.click('button[type=submit]');
    await p.waitForTimeout(400);
    ok((await p.textContent('#status')).includes('اكتب اسم'), await p.textContent('#status'));
    ok((await p.evaluate(() => Sard.d.students.length)) === before, 'حُفظ بلا اسم');
    await p.fill('#sn', 'طالب تجربة');
    await p.fill('#sl', '٩');
    await p.fill('#sc', 'من الملك إلى الناس');
    await p.click('button[type=submit]');
    await p.waitForTimeout(600);
    ok((await title(p)).includes('طالب تجربة'), await title(p));
    sid = await p.evaluate(() => Sard.d.students.find(s => s.name === 'طالب تجربة').id);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok(!!(await st(p, sid)), 'ضاع بعد إعادة الفتح');
    await p.evaluate(() => {
      window.__clip = [];
      navigator.clipboard.writeText = async x => void window.__clip.push(x);
    });
  });

  await t('3.1 الموعد والساعة والخطوات تُحفظ، والحالة تصير مؤكدة', async () => {
    await hash(p, '#/sard-s/' + sid);
    await p.fill('#d-date', '2027-03-05');
    await p.fill('#d-time', '16:30');
    await p.waitForTimeout(300);
    const s = await st(p, sid);
    ok(s.date === '2027-03-05' && s.time === '16:30' && s.status === 'set', s);
    const first = await p.$('main label.check input');
    await first.check();
    await p.waitForTimeout(300);
    ok((await st(p, sid)).steps.length === 1, 'الخطوة لم تُحفظ');
  });

  await t('3.2 الرسائل الأربع تُنسخ بنصها', async () => {
    await p.evaluate(() => (window.__clip.length = 0));
    for (const label of ['رسالة التعليمات', 'رسالة الاتفاق على الموعد', 'رسالة تأكيد الموعد', 'رسالة التذكير']) {
      await p.click('button:has-text("انسخ ' + label + '")');
      await p.waitForTimeout(200);
    }
    const c = await p.evaluate(() => window.__clip);
    ok(
      c.length === 4 && c.every(x => x.length > 40),
      c.map(x => x.slice(0, 40))
    );
    ok(c[2].includes('طالب تجربة'), c[2].slice(0, 200));
  });

  await t('4.1 العدّادان ثم إنهاء المجلس يحفظ نتيجة', async () => {
    await p.click('[role=tab]:has-text("المجلس")');
    await p.click('button[aria-label="زد الأخطاء"]');
    await p.click('button[aria-label="زد الأخطاء"]');
    await p.click('button[aria-label="زد التنبيهات"]');
    await p.waitForTimeout(300);
    let s = await st(p, sid);
    ok(s.m === (process.env.SABOTAGE ? 3 : 2) && s.a === 1, s);
    await p.click('button[aria-label="أنقص التنبيهات"]');
    s = await st(p, sid);
    ok(s.a === 0, s);
    await p.click('button:has-text("أنهِ المجلس")');
    await p.waitForTimeout(400);
    s = await st(p, sid);
    ok(s.status === 'done' && s.tries.some(x => x.res === 'done' && x.m === 2), s);
    ok(await p.isVisible('button:has-text("شارك بطاقة النتيجة")'), 'لا زر البطاقة');
    await p.evaluate(() => (window.__clip.length = 0));
    await p.click('button:has-text("انسخ رسالة النتيجة")');
    await p.waitForTimeout(200);
    ok((await p.evaluate(() => window.__clip[0] || '')).length > 20, 'رسالة النتيجة فارغة');
  });

  await t('4.2 إعادة فتح المجلس ثم إلغاؤه بسبب: يُسجَّل في المحاولات', async () => {
    await p.click('button:has-text("أعد فتح المجلس")');
    await p.waitForTimeout(300);
    ok((await st(p, sid)).status === 'set', 'لم يُعَد فتحه');
    await p.click('button:has-text("ألغِ المجلس")');
    await p.fill('#why', 'تأخر الاتصال');
    await p.click('dialog[open] button[type=submit]');
    await p.waitForTimeout(500);
    const s = await st(p, sid);
    ok(s.status === 'again' && s.tries.some(x => x.res === 'cancel' && x.why === 'تأخر الاتصال'), s);
    await p.click('[role=tab]:has-text("المحاولات")');
    ok((await p.textContent('main')).includes('تأخر الاتصال'), 'السبب غير ظاهر في المحاولات');
  });

  await t('4.3 حذف محاولة بتأكيد (الإلغاء لا يحذف)', async () => {
    const n = (await st(p, sid)).tries.length;
    await p.click('button[aria-label^="احذف المحاولة"] >> nth=0');
    await p.waitForTimeout(300);
    await confirmAsk(p, false);
    await p.waitForTimeout(300);
    ok((await st(p, sid)).tries.length === n, 'حُذفت رغم الإلغاء');
    await p.click('button[aria-label^="احذف المحاولة"] >> nth=0');
    await p.waitForTimeout(300);
    await confirmAsk(p, true);
    await p.waitForTimeout(400);
    ok((await st(p, sid)).tries.length === n - 1, 'لم تُحذف');
  });

  await t('5.1 حذف الطالب من السرد بتأكيد', async () => {
    await p.click('button:has-text("احذف الطالب من السرد")');
    await p.waitForTimeout(300);
    await confirmAsk(p, false);
    await p.waitForTimeout(300);
    ok(!!(await st(p, sid)), 'حُذف رغم الإلغاء');
    await p.click('button:has-text("احذف الطالب من السرد")');
    await p.waitForTimeout(300);
    await confirmAsk(p, true);
    await p.waitForTimeout(500);
    ok(!(await st(p, sid)), 'لم يُحذف');
    ok((await title(p)).includes('مجالس السرد'), await title(p));
  });

  await t('6.1 الوصول: من قائمة الطلاب ومن زر الإضافة السريعة', async () => {
    await hash(p, '#/studs');
    await p.click('button[role=tab]:text-is("مجالس السرد")');
    await p.waitForTimeout(400);
    ok((await p.evaluate(() => location.hash)).endsWith('/studs/sard'), await p.evaluate(() => location.hash));
    ok(await p.locator('main button:has-text("أضف طالبًا لمجلس سرد")').count(), 'محتوى السرد ليس في التبويب');
    ok(
      (await p.getAttribute('button[role=tab]:text-is("مجالس السرد")', 'aria-selected')) === 'true',
      'التبويب غير محدد'
    );
    await p.click('nav .fab');
    await p.click('dialog[open] button.row:has-text("طالب لمجلس سرد")');
    await p.waitForTimeout(300);
    ok((await title(p)).includes('طالب لمجلس سرد'), await title(p));
  });

  await t('7.1 الإعدادات: أيام المجالس ومدة الاستعداد تُحفظ وتبقى بعد إعادة الفتح', async () => {
    await hash(p, '#/sard-set');
    ok((await title(p)).includes('إعدادات السرد'), await title(p));
    await p.check('label.check:has-text("الأحد") input');
    await p.fill('#prep', '9');
    await p.click('#mt');
    await p.waitForTimeout(300);
    const d = await p.evaluate(() => [Sard.d.days.includes(0), Sard.d.prep]);
    ok(d[0] === true && d[1] === (process.env.SABOTAGE ? 10 : 9), d);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await p.evaluate(() => Sard.d.prep)) === 9, 'ضاعت المدة بعد إعادة الفتح');
  });

  await t('7.2 السلّم: إضافة صف وتعديل كلمته وحذفه بتأكيد، ويُنبَّه إن بقي صف بلا كلمة', async () => {
    await hash(p, '#/sard-set');
    await p.click('[role=tab]:has-text("السلّم")');
    const n = await p.evaluate(() => Sard.S.scheme().rows.length);
    await p.click('button:has-text("أضف صفًّا")');
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Sard.S.scheme().rows.length)) === n + 1, 'لم يُضَف');
    ok((await p.textContent('main')).includes('بلا كلمة'), 'لا تنبيه لصف بلا كلمة');
    await p.fill('fieldset:last-of-type input[id^=w]', 'ممتاز جدًا');
    await p.click('#scn');
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Sard.S.scheme().rows.at(-1).word)) === 'ممتاز جدًا', 'الكلمة لم تُحفظ');
    await p.click('fieldset:last-of-type button:has-text("احذف الصف")');
    await p.waitForTimeout(300);
    await confirmAsk(p, false);
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Sard.S.scheme().rows.length)) === n + 1, 'حُذف رغم الإلغاء');
    await p.click('fieldset:last-of-type button:has-text("احذف الصف")');
    await p.waitForTimeout(300);
    await confirmAsk(p, true);
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Sard.S.scheme().rows.length)) === n, 'لم يُحذف');
  });

  await t('7.3 النصوص والخطوات: نص يُحفظ، وخطوة جديدة تظهر في صفحة الطالب', async () => {
    await hash(p, '#/sard-set');
    await p.click('[role=tab]:has-text("النصوص")');
    await p.fill('#t-open', 'افتتاح تجربة');
    await p.click('#t-close');
    await p.waitForTimeout(300);
    ok((await p.evaluate(() => Sard.d.texts.open)) === 'افتتاح تجربة', 'النص لم يُحفظ');
    await p.click('[role=tab]:has-text("الخطوات")');
    await p.fill('#ns', 'خطوة تجربة');
    await p.click('button:has-text("أضف الخطوة")');
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => Sard.d.steps.some(x => x.name === 'خطوة تجربة')), 'الخطوة لم تُحفظ');
  });

  await t('8.1 معاينة البطاقة: صورة لها وصف مكتوب لقارئ الشاشة', async () => {
    const id = await p.evaluate(() => Sard.d.students.find(s => s.status === 'done')?.id || Sard.d.students[0].id);
    await hash(p, '#/sard-s/' + id);
    await p.waitForSelector('figure.preview img', { timeout: 15000 });
    const alt = await p.getAttribute('figure.preview img', 'alt');
    ok(alt && alt.length > 30, 'وصف المعاينة فارغ: ' + alt);
    const w = await p.$eval('figure.preview img', i => i.naturalWidth);
    ok(w > 200, 'الصورة لم تُرسم');
  });

  await t('16.1 تعليمات المجلس: عامة وللطالب، رسالتها نصًّا وصورها، والنسخ يعمل', async () => {
    await p.evaluate(() => {
      window.__clip = [];
      navigator.clipboard.writeText = async x => void window.__clip.push(x);
    });
    await hash(p, '#/sard');
    await p.click('button:has-text("تعليمات عامة للمجموعة")');
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => location.hash)).endsWith('/sard-ins/-'), await p.evaluate(() => location.hash));
    const txt = await p.inputValue('#si-t');
    ok(txt.length > 20, 'نص الرسالة قصير: ' + txt.length);
    await p.waitForSelector('main figure.preview img', { timeout: 20000 });
    const alt = await p.getAttribute('main figure.preview img', 'alt');
    ok(alt && alt.length > 10, 'الصورة بلا وصف');
    await p.evaluate(() => void (window.__clip = []));
    await p.click('button:has-text("انسخ الرسالة")');
    await p.waitForTimeout(500);
    ok(await p.evaluate(() => window.__clip.length === 1), 'لم تُنسخ الرسالة');
    /* لطالب بعينه: اسمه في النص، ويُفتح من صفحته */
    const sid1 = await p.evaluate(() => Sard.d.students[0].id);
    await hash(p, '#/sard-s/' + sid1);
    await p.click('button:has-text("تصميم التعليمات وصوره")');
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => location.hash)).endsWith('/sard-ins/' + sid1), 'لم تفتح شاشة الطالب');
    const nm = await p.evaluate(i => Sard.d.students.find(x => x.id === i).name, sid1);
    ok((await p.inputValue('#si-t')).includes(nm), 'اسم الطالب ليس في الرسالة');
  });

  await t('17.1 إعدادات البطاقات: المشترك منفصل عن الخاص، ومقاس التعليمات يُحفظ', async () => {
    await hash(p, '#/sard-set');
    await p.click('button[role=tab]:text-is("البطاقات")');
    await p.waitForSelector('main section[aria-label="الشكل المشترك لبطاقتي النتيجة والموعد"]', { timeout: 15000 });
    ok(
      await p.locator('main section[aria-label="الشكل المشترك لبطاقتي النتيجة والموعد"] #lb').count(),
      'الخلفية ليست في المشترك'
    );
    ok(
      !(await p.locator('main #lt').evaluate(e => e.closest('section').querySelector('#lb'))),
      'الخلفية داخل بطاقة النتيجة وحدها'
    );
    const was = await p.evaluate(() => Sard.d.ilook.size);
    const to = was === 'status' ? 'chat' : 'status';
    await p.selectOption('#is', to);
    await p.waitForTimeout(500);
    ok((await p.evaluate(() => Sard.d.ilook.size)) === to, 'مقاس التعليمات لم يُحفظ');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await p.evaluate(() => Sard.d.ilook.size)) === to, 'لم يبق بعد إعادة الفتح');
    await p.evaluate(w => Sard.S.setILook({ size: w }), was);
  });

  await t('18.1 نوع بطاقة الموعد يُختار عند الاستعمال، دون تغيير الإعداد', async () => {
    const sid1 = await p.evaluate(() => Sard.d.students.find(x => x.status !== 'done').id);
    const dflt = await p.evaluate(() => Sard.d.alook.kind);
    await hash(p, '#/sard-s/' + sid1);
    const tabs = p.locator('button[role=tab]');
    if (await tabs.filter({ hasText: 'التجهيز' }).count()) await tabs.filter({ hasText: 'التجهيز' }).first().click();
    const sec = p.locator('main section[aria-label="بطاقة الموعد"]');
    await sec.waitFor({ timeout: 15000 });
    const alt = async () => {
      await sec.locator('figure.preview img').waitFor({ timeout: 20000 });
      return sec.locator('figure.preview img').getAttribute('alt');
    };
    await sec.locator('button[role=radio]:text-is("تأكيد الموعد")').click();
    const a1 = await alt();
    await p.waitForTimeout(600);
    await sec.locator('button[role=radio]:text-is("تذكير بالموعد")').click();
    await p.waitForFunction(
      x => document.querySelector('main section[aria-label="بطاقة الموعد"] figure.preview img')?.alt !== x,
      a1,
      { timeout: 20000 }
    );
    const a2 = await alt();
    ok(a1 && a2 && a1 !== a2, 'وصف البطاقتين واحد: ' + a1);
    ok((await p.locator('main button:has-text("شارك بطاقة التذكير")').count()) === 1, 'زر المشاركة لا يتبع النوع');
    ok((await p.evaluate(() => Sard.d.alook.kind)) === dflt, 'تغيّر الإعداد الافتراضي');
  });

  await t('19.1 معاينة البطاقات تفتح في شاشة مستقلة: أربع صور بوصف، والعودة للإعدادات', async () => {
    await hash(p, '#/sard-set');
    await p.click('button[role=tab]:text-is("البطاقات")');
    ok(!(await p.locator('main figure.preview').count()), 'صور المعاينة ظاهرة داخل الإعدادات');
    await p.click('button:has-text("افتح معاينة البطاقات")');
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => location.hash)).includes('/sard-prev/'), await p.evaluate(() => location.hash));
    ok((await p.textContent('#screen-title')).includes('معاينة البطاقات'), 'العنوان');
    await p.waitForFunction(() => document.querySelectorAll('main figure.preview img').length >= 4, null, {
      timeout: 30000
    });
    const alts = await p.$$eval('main figure.preview img', a => a.map(x => x.alt));
    ok(
      alts.every(x => x && x.length > 10),
      JSON.stringify(alts)
    );
    const other = await p.evaluate(() => Sard.d.students.map(s => s.id)[1] || Sard.d.students[0].id);
    await p.selectOption('#pv-s', other);
    await p.waitForTimeout(500);
    ok((await p.evaluate(() => location.hash)).endsWith('/sard-prev/' + other), 'اختيار الطالب لا يغيّر المعاينة');
    await p.goBack();
  });

  await t('20.1 النتيجة يدويًا: اختيار صف يثبّت النتيجة، وتغيير عدد يعيدها لحساب العددين', async () => {
    const sid1 = await p.evaluate(() => Sard.d.students.find(x => x.status !== 'done').id);
    await hash(p, '#/sard-s/' + sid1);
    const tabs = p.locator('button[role=tab]');
    await tabs
      .filter({ hasText: /المجلس|الآن/ })
      .first()
      .click()
      .catch(() => {});
    await p.waitForSelector('#rs-row', { timeout: 15000 });
    const rows = await p.evaluate(i => {
      const s = Sard.d.students.find(x => x.id === i);
      return Sard.M.schemeOf(Sard.d, s).rows.map(r => r.id);
    }, sid1);
    ok(rows.length > 1, 'السلّم قصير');
    const pick = rows[rows.length - 1];
    await p.selectOption('#rs-row', pick);
    await p.waitForTimeout(500);
    ok((await st(p, sid1)).row === pick, 'لم يُحفظ الصف المختار');
    ok((await p.locator('#rs-row').inputValue()) === pick, 'الاختيار لم يبق في الشاشة');
    await p.click('button[aria-label="زد الأخطاء"]');
    await p.waitForTimeout(500);
    ok((await st(p, sid1)).row === '', 'لم تعد النتيجة لحساب العددين');
    await p.click('button[aria-label="أنقص الأخطاء"]');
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
