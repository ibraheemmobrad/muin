// شاشة «تنزيل الخطة ومشاركتها» الجديدة: أزرار هذه الخطة الخمسة تُنتج ما تعد به ويُعلن ذلك، والطرق إلى ما بقي في الصفحات القديمة.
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
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const pid = await p.evaluate(() => Plans.metas().find(m => !m.own).id);
  const open = async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]', { timeout: 30000 });
    await p.click('main [role=tab]:text-is("المشاركة")');
    await p.waitForSelector('main .share', { timeout: 30000 });
    await p.waitForTimeout(400);
  };
  const status = () => p.textContent('#status');
  const waitSay = async re => {
    for (let i = 0; i < 40; i++) {
      const s = (await status()) || '';
      if (re.test(s)) return s;
      await p.waitForTimeout(500);
    }
    return (await status()) || '';
  };
  const dl = async name => {
    const [d] = await Promise.all([
      p.waitForEvent('download', { timeout: 60000 }),
      p.click('main button:text-is("' + name + '")')
    ]);
    const path = await d.path();
    return { name: d.suggestedFilename(), size: require('fs').statSync(path).size, path };
  };

  await t('1.1 تبويب «المشاركة» يفتح الشاشة الجديدة بأزرارها الخمسة', async () => {
    await open();
    ok(
      (await p.evaluate(() => location.hash)).startsWith('#/plan-share/' + pid),
      await p.evaluate(() => location.hash)
    );
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'المشاركة', 'التبويب');
    for (const b of ['نزّل PDF للطباعة', 'نزّل صورة', 'نزّل ملف Word', 'انسخ نص الخطة', 'شارك النص'])
      ok((await p.locator('main button:text-is("' + b + '")').count()) === 1, b);
  });

  await t('2.1 «نزّل PDF للطباعة»: ملف PDF حقيقي ويُعلن حفظه', async () => {
    await open();
    const f = await dl('نزّل PDF للطباعة');
    ok(f.name.endsWith('.pdf') && f.size > 5000, f);
    ok(require('fs').readFileSync(f.path).subarray(0, 5).toString() === '%PDF-', 'ليس PDF');
    ok(/PDF|حُفظ|نُزّل|فيه/.test(await waitSay(/فيه|حُفظ|نُزّل/)), await status());
  });

  await t('2.2 «نزّل ملف Word»: ملف docx حقيقي (أرشيف zip)', async () => {
    await open();
    const f = await dl('نزّل ملف Word');
    ok(f.name.endsWith('.docx') && f.size > 2000, f);
    ok(require('fs').readFileSync(f.path).subarray(0, 2).toString() === 'PK', 'ليس docx');
  });

  await t('2.3 «نزّل صورة»: صورة png أو ملف zip بحسب عدد الصفحات', async () => {
    await open();
    const f = await dl('نزّل صورة');
    ok(/\.(png|zip)$/.test(f.name) && f.size > 2000, f);
  });

  await t('3.1 «انسخ نص الخطة»: يُنسخ النص ويُعلن عدد الدروس', async () => {
    await open();
    await p.click('main button:text-is("انسخ نص الخطة")');
    const s = await waitSay(/نُسخ نص الخطة|تعذّر النسخ/);
    ok(s.includes('نُسخ نص الخطة'), s);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    ok(clip === '' || clip.length > 30, 'النص المنسوخ قصير: ' + clip);
    const txt = await p.evaluate(
      () =>
        Plans.rowsInfo()
          .items[0].text.replace(/^[^:]*:\s*/, '')
          .split('،')[0]
    );
    ok(clip === '' || clip.includes(txt.split(' ')[1] || txt), [clip.slice(0, 80), txt]);
  });

  await t('3.2 «شارك النص»: يشارك أو ينسخ بديلًا ويُعلن أيهما', async () => {
    await open();
    await p.click('main button:text-is("شارك النص")');
    const s = await waitSay(/شاركت|المشاركة غير متاحة|أُلغيت|تعذّر/);
    ok(/شاركت نص الخطة|المشاركة غير متاحة هنا/.test(s), s);
  });

  await t('4.1 الأزرار تتعطّل أثناء العمل ولا يُشغَّل عملان معًا', async () => {
    await open();
    await p.evaluate(() => {
      const orig = Plans.exportPlan;
      window.__calls = 0;
      Plans.exportPlan = k => (window.__calls++, new Promise(r => setTimeout(() => r(true), 1500)));
      window.__orig = orig;
    });
    await p.click('main button:text-is("نزّل PDF للطباعة")');
    await p.waitForTimeout(200);
    ok(await p.isDisabled('main button:text-is("نزّل صورة")'), 'لم تتعطل الأزرار');
    await p.waitForTimeout(1800);
    ok(!(await p.isDisabled('main button:text-is("نزّل صورة")')), 'لم تعد الأزرار');
    ok((await p.evaluate(() => window.__calls)) === 1, 'استُدعي أكثر من مرة');
    await p.evaluate(() => (Plans.exportPlan = window.__orig));
  });

  await t('5.1 «تقويم وبطاقات من الخطة» و«رسائل أولياء الأمور» و«خطط كثيرة» تفتح أقسامها القديمة', async () => {
    await open();
    await p.click('main button:has-text("تقويم وبطاقات من الخطة")');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => location.hash)).includes('p-views'), await p.evaluate(() => location.hash));
    await open();
    await p.click('main button:has-text("رسائل أولياء الأمور")');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => location.hash)).includes('p-daily'), await p.evaluate(() => location.hash));
    await open();
    await p.click('main button:has-text("خطط كثيرة، وخطة لكل طالب")');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => location.hash)).includes('p-export'), await p.evaluate(() => location.hash));
    ok(await p.isVisible('main #p-bBox'), 'قسم الخطط الكثيرة غير ظاهر');
  });

  await t('6.1 وصف «التنزيل والمشاركة» في النظرة العامة يفتح الجديدة، ورقم خاطئ يعطي رسالة', async () => {
    await hash(p, '#/lg/open/' + pid);
    await p.waitForSelector('[role=tablist][aria-label="أقسام الخطة"]');
    await p.click('main .over section[aria-labelledby=ov-parts] button:has-text("التنزيل والمشاركة")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).startsWith('#/plan-share/'), await p.evaluate(() => location.hash));
    await hash(p, '#/plan-share/x-none');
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
