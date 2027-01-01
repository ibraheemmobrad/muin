// شاشتا «الاختبارات» و«الاختبار» الجديدتان: القوالب، وفتح الملفات، والنسخ والحفظ، والوصف والمعاينة، وقارئ الشاشة.
const { chromium } = require('playwright');
const path = require('path');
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
  const go = async h => (await p.evaluate(x => (location.hash = x), h), await p.waitForTimeout(900));
  const hash = () => p.evaluate(() => location.hash);
  const status = async () => (await p.textContent('#status')) || '';
  const waitSay = async re => {
    for (let i = 0; i < 40; i++) {
      const s = await status();
      if (re.test(s)) return s;
      await p.waitForTimeout(400);
    }
    throw new Error('لم يُقل ' + re + ' بل: ' + (await status()));
  };
  const hush = () => p.evaluate(() => (document.getElementById('status').textContent = ''));
  const list = () => p.evaluate(() => Exams.ui.list());
  const file = (name, body) => ({ name, mimeType: 'application/json', buffer: Buffer.from(body) });

  await t('1.1 القائمة: أسماء الاختبارات وعدد أسئلتها، وفتح اختبار يذهب إلى صفحته', async () => {
    await go('#/exams');
    const L = await list();
    ok(L.length >= 1, L);
    await p.click('main ol.list a, main ol.list button >> nth=0');
    await p.waitForSelector('#xh-go');
    ok((await hash()) === '#/exam', await hash());
    ok((await p.textContent('.hero')).includes(L[0].name.slice(0, 6)), L[0].name);
  });

  await t('2.1 القالب: «اختبار حفظ» يفتح الاختبار ثم مولّد الأسئلة، والقالب الفارغ يفتح كتابة الأسئلة', async () => {
    const n0 = (await list()).length;
    await go('#/exams');
    await p.click('main button:has-text("اختبار حفظ"), main a:has-text("اختبار حفظ")');
    await p.waitForTimeout(1500);
    ok((await list()).length === n0 + 1, 'لم يُنشأ');
    ok((await hash()).startsWith('#/lg/e-qs'), await hash());
    await waitSay(/اكتب المقرر/);
    await go('#/exams');
    await p.click('main button:has-text("اختبار تكتب أسئلته"), main a:has-text("اختبار تكتب أسئلته")');
    await p.waitForTimeout(1500);
    ok((await list()).length === n0 + 2, 'الفارغ');
    await waitSay(/اكتب الأسئلة/);
  });

  await t('3.1 سطر غير مفهوم: إعلان بالسبب، وبقاء في القائمة والتركيز على الحقل', async () => {
    await go('#/exams');
    const n0 = (await list()).length;
    await hush();
    await p.fill('#ex-quick', 'كلام لا يفهمه التطبيق أبدًا');
    await p.click('main button:text-is("اصنع الاختبار")');
    await p.waitForTimeout(1500);
    ok((await status()).length > 5, 'لا إعلان');
    ok((await hash()) === '#/exams', await hash());
    ok((await list()).length === n0, 'أُنشئ اختبار');
    ok((await p.evaluate(() => document.activeElement.id)) === 'ex-quick', 'التركيز');
  });

  await t('4.1 الملفات: ملف ليس اختبارًا وملف خطة يُرفضان بسببهما، وملف صحيح يُضاف ويُفتح', async () => {
    await go('#/exams');
    const n0 = (await list()).length;
    await hush();
    await p.setInputFiles('input[type=file]', file('x.json', '{"a":1}'));
    await waitSay(/ليس ملف اختبار/);
    await hush();
    await p.setInputFiles('input[type=file]', file('p.json', JSON.stringify({ app: 'muin', kind: 'plan' })));
    await waitSay(/ملف خطة/);
    ok((await list()).length === n0, 'أُضيف ملف مرفوض');
    // نحفظ اختبارًا ملفًا ثم نفتحه
    await p.evaluate(() => Exams.ui.open(Exams.ui.list()[0].id));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => Exams.ui.saveFile())]);
    const txt = require('fs').readFileSync(await dl.path(), 'utf8');
    ok(JSON.parse(txt).kind === 'exam', 'الملف ليس اختبارًا');
    await go('#/exams');
    await p.setInputFiles('input[type=file]', file('e.json', txt));
    await p.waitForSelector('#xh-go', { timeout: 15000 });
    ok((await list()).length === n0 + 1 && (await hash()) === '#/exam', [await hash(), (await list()).length]);
  });

  await t('5.1 الاختبار: المعاينة مرسومة، «صفها وافحصها» يعلن الوصف، «تراجع» معطّل حتى يُعدَّل', async () => {
    await go('#/exam');
    await p.waitForSelector('main canvas');
    await p.waitForFunction(() => document.querySelector('main canvas').width > 100);
    ok((await p.getAttribute('main canvas', 'aria-label')).includes('معاينة'), 'aria-label');
    ok(await p.locator('main button:text-is("تراجع")').isDisabled(), 'تراجع مفعّل');
    await hush();
    await p.click('main button:text-is("صفها وافحصها")');
    await waitSay(/الفحص سليم|تنبيهات|ورقة|الهوية/);
    ok(
      (await p.textContent('main [role=status]:has-text("الفحص"), main p.hint[role=status]')).length > 20,
      'لا وصف على الشاشة'
    );
  });

  await t('5.2 النسخ: نسخة مستقلة باسم «(نسخة)» تصير الحالية، والاسم يُحفظ', async () => {
    await go('#/exam');
    const n0 = (await list()).length;
    await p.click('main button:text-is("انسخ الاختبار")');
    await p.waitForTimeout(700);
    const L = await list();
    ok(
      L.length === n0 + 1 && L.some(x => x.name.includes('(نسخة)')),
      L.map(x => x.name)
    );
    ok((await p.textContent('.hero')).includes('(نسخة)'), 'العنوان');
    await p.fill('#xh-name', 'اسم جديد للاختبار');
    await p.locator('#xh-name').blur();
    await p.waitForTimeout(700);
    ok(
      (await list()).some(x => x.name === 'اسم جديد للاختبار'),
      (await list()).map(x => x.name)
    );
  });

  await t('5.3 PDF: زر «نزّل PDF» ينتج ملفًا', async () => {
    await go('#/exam');
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 60000 }),
      p.click('main button:text-is("نزّل PDF")')
    ]);
    ok(/\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  });

  await t('6.1 بلا اختبار مفتوح: صفحة الاختبار تدعو لفتح القائمة', async () => {
    await p.evaluate(() => {
      const id = Exams.ui.list().map(x => x.id);
      for (const i of id) {
        Exams.ui.open(i);
        Exams.ui.del();
      }
    });
    await go('#/today');
    await go('#/exam');
    ok(await p.locator('main button:text-is("افتح الاختبارات")').count(), 'لا زر');
    await go('#/exams');
    ok(await p.locator('main :text("لا اختبارات بعد")').count(), 'لا رسالة فراغ');
  });

  await t('9.0 قارئ الشاشة والشاشات الصغيرة: axe بلا مخالفة جسيمة، بلا تمرير أفقي، والأزرار ٤٤ فأكثر', async () => {
    const bad = [];
    const { ctx: c, page: q } = await T.open(browser, 'd-2026-12-23');
    await q.waitForSelector('#screen-title');
    await q.addScriptTag({ path: path.resolve(__dirname, '../node_modules/axe-core/axe.min.js') });
    for (const w of [320, 390]) {
      await q.setViewportSize({ width: w, height: 740 });
      for (const h of ['#/exams', '#/exam']) {
        if (h === '#/exam') await q.evaluate(() => Exams.ui.open(Exams.ui.list()[0].id));
        await q.evaluate(x => (location.hash = x), h);
        await q.waitForTimeout(900);
        await q.evaluate(() => document.querySelectorAll('main details').forEach(d => (d.open = true)));
        const r = await q.evaluate(async () =>
          (await axe.run('main')).violations
            .filter(v => ['serious', 'critical'].includes(v.impact))
            .map(v => v.id + ':' + v.nodes[0].target)
        );
        if (r.length) bad.push(w + ' ' + h + ' ' + r.join(','));
        const o = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (o > 1) bad.push(w + ' ' + h + ' تمرير أفقي ' + o);
        if (w === 390) {
          const small = await q.evaluate(() =>
            [...document.querySelectorAll('main button, main input:not([type=file]), main select')]
              .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
              .map(b => b.id || b.textContent.trim().slice(0, 20))
          );
          if (small.length) bad.push(h + ' أزرار صغيرة: ' + small.join('،'));
        }
      }
    }
    await c.close();
    ok(!bad.length, bad.join(' | '));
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
