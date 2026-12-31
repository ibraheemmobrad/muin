// شاشة «نظرة عامة» على الخطة وملفها (الاسم والنسخ والملف والقالب والحذف): ما تعد به، وما يُحفظ فعلًا بإعادة الفتح من التخزين.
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
  const count = () => p.evaluate(() => Plans.metas().length);
  const status = () => p.textContent('#status');
  const waitSay = async re => {
    for (let i = 0; i < 30; i++) {
      const s = (await status()) || '';
      if (re.test(s)) return s;
      await p.waitForTimeout(400);
    }
    return (await status()) || '';
  };
  const hashNow = () => p.evaluate(() => location.hash);
  /* ما حُفظ فعلًا: تُعاد الخطة من التخزين لا من الذاكرة */
  const saved = id =>
    p.evaluate(async m => {
      Plans.flush();
      await new Promise(r => setTimeout(r, 300));
      Plans.open(m);
      return {
        name: Plans.plan.name,
        auto: Plans.plan.autoName,
        rows: Plans.plan.rows.length,
        cols: Plans.plan.cols.length
      };
    }, id);
  const open = async id => {
    await hash(p, '#/lg/open/' + (id || pid));
    await p.waitForSelector('main .over #ov-info', { timeout: 30000 });
    await p.waitForTimeout(500);
  };

  await t('1.1 فتح الخطة ينتهي في النظرة العامة الجديدة، وتبويبها محدد', async () => {
    await open();
    ok((await hashNow()).startsWith('#/plan-over/' + pid), await hashNow());
    ok((await p.locator('main [role=tab][aria-selected=true]').textContent()) === 'نظرة عامة', 'التبويب');
    ok((await p.locator('main .lg-page:visible').count()) === 0, 'صفحة قديمة ظاهرة');
    const I = await p.evaluate(() => Plans.overInfo());
    ok((await p.textContent('#ov-info')) === I.info && I.info.length > 5, I.info);
  });

  await t('1.2 المعاينة تُرسم في اللوحة وتصفها قارئ الشاشة', async () => {
    await open();
    await p.waitForFunction(
      () => /^معاينة الخطة: /.test(document.getElementById('ov-cv')?.getAttribute('aria-label') || ''),
      null,
      {
        timeout: 30000
      }
    );
    const lb = await p.getAttribute('#ov-cv', 'aria-label');
    ok(/^معاينة الخطة: /.test(lb), lb);
    ok((await p.evaluate(() => document.body.dataset.planReady)) === '1', 'لم تُعلَّم الخطة جاهزة');
  });

  await t('2.1 «صفها وافحصها»: يظهر الوصف ويُعلن', async () => {
    await open();
    await p.click('#ov-desc');
    await p.waitForSelector('#ov-descout', { timeout: 30000 });
    const d = await p.textContent('#ov-descout');
    ok(/الفحص سليم|تنبيهات/.test(d), d);
    ok((await waitSay(/الفحص سليم|تنبيهات/)).length > 20, 'لم يُعلن');
  });

  await t('2.2 «تراجع»: معطل بلا تعديل، ثم يعيد آخر تعديل', async () => {
    await open();
    ok(await p.isDisabled('#ov-undo'), 'مفعّل بلا تعديل');
    await p.evaluate(() => {
      const i = Plans.plan.cols.findIndex(c => c.t === 'day');
      if (i >= 0) Plans.colOp('del', i);
      Plans.dateCol('day');
    });
    await p.click('#ov-desc');
    await p.waitForSelector('#ov-descout');
    await p.waitForTimeout(400);
    ok(!(await p.isDisabled('#ov-undo')), 'بقي معطلًا');
    ok((await p.textContent('#ov-undo')).includes('تراجع عن'), await p.textContent('#ov-undo'));
    await p.click('#ov-undo');
    ok(/تراجعت عن/.test(await waitSay(/تراجعت عن/)), await status());
    ok(!(await p.evaluate(() => Plans.plan.cols.some(c => c.t === 'day'))), 'لم يتراجع');
  });

  await t('3.1 اسم الخطة: يُحفظ، والفارغ يعيد الاسم التلقائي', async () => {
    await open();
    await p.fill('#ov-name', 'خطة اسمها جديد');
    await p.locator('#ov-name').blur();
    await p.waitForTimeout(600);
    ok(
      (await p.textContent('.hero h1, .hero [role=heading], #screen-title')).includes('خطة اسمها جديد'),
      'العنوان لم يتغير'
    );
    let S = await saved(pid);
    ok(S.name === 'خطة اسمها جديد' && S.auto === false, S);
    await open();
    await p.fill('#ov-name', '');
    await p.locator('#ov-name').blur();
    await p.waitForTimeout(600);
    S = await saved(pid);
    ok(S.auto === true, S);
  });

  let copyId = '';
  await t('3.2 «انسخ الخطة»: نسخة مستقلة باسمها، وتصير المفتوحة', async () => {
    await open();
    const n0 = await count();
    await p.click('#ov-dup');
    await p.waitForTimeout(900);
    ok((await count()) === n0 + 1, 'لم تُضف النسخة');
    copyId = (await hashNow()).split('/').pop();
    ok(copyId && copyId !== pid, await hashNow());
    ok(
      /\(نسخة\)/.test(await p.inputValue('#ov-name')) || /\(نسخة\)/.test(await p.evaluate(() => Plans.plan.name)),
      'اسم النسخة'
    );
    ok((await saved(copyId)).rows === (await saved(pid)).rows, 'صفوف مختلفة');
  });

  let fileJson = '';
  await t('4.1 «احفظ الخطة ملفًا»: ملف json بخطتك', async () => {
    await open();
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#ov-save')]);
    ok(d.suggestedFilename().endsWith('.json'), d.suggestedFilename());
    fileJson = require('fs').readFileSync(await d.path(), 'utf8');
    const o = JSON.parse(fileJson);
    ok(o.app === 'muin' && o.kind === 'plan' && Array.isArray(o.plan.rows) && o.plan.rows.length > 0, 'محتوى الملف');
  });

  await t('4.2 «افتح ملف خطة»: يُضاف، والملف الخاطئ لا يغيّر شيئًا', async () => {
    await open();
    const n0 = await count(),
      h0 = await hashNow();
    await p.setInputFiles('#ov-file-in', {
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"a":1}')
    });
    const s = await waitSay(/ليس ملف خطة/);
    ok(/ليس ملف خطة/.test(s), s);
    ok((await count()) === n0 && (await hashNow()) === h0, 'تغيّر شيء مع ملف خاطئ');
    await p.setInputFiles('#ov-file-in', {
      name: 'plan.json',
      mimeType: 'application/json',
      buffer: Buffer.from(fileJson)
    });
    await waitSay(/فُتحت الخطة/);
    await p.waitForTimeout(700);
    ok((await count()) === n0 + 1, 'لم تُضف الخطة');
    ok((await hashNow()).startsWith('#/plan-over/') && !(await hashNow()).endsWith('/' + pid), await hashNow());
  });

  await t('4.3 «احفظها قالبًا»: الاسم مطلوب، ويُحفظ في «قوالبي»', async () => {
    await open();
    await p.click('#ov-tplsave');
    ok(/اكتب اسمًا للقالب/.test(await waitSay(/اكتب اسمًا للقالب/)), await status());
    await p.fill('#ov-tpl', 'قالب اختبار الشاشة');
    await p.click('#ov-tplsave');
    ok(/حُفظ القالب|حُدّث القالب/.test(await waitSay(/حُفظ القالب|حُدّث القالب/)), await status());
    const L = await p.evaluate(() => JSON.parse(Store.get('muin-ptpls') || '[]'));
    ok(
      L.some(x => x.name === 'قالب اختبار الشاشة'),
      L.map(x => x.name)
    );
    ok((await p.inputValue('#ov-tpl')) === '', 'لم تُفرَّغ الخانة');
  });

  await t('5.1 «احذف الخطة»: يسأل، والإلغاء لا يحذف، والتأكيد يحذف وينتقل إلى المقررات', async () => {
    await open(copyId);
    const n0 = await count();
    await p.click('#ov-del');
    await p.waitForSelector('dialog[open]');
    ok((await p.textContent('dialog[open]')).includes('لا يمكن التراجع'), 'نص التأكيد');
    await p.click('dialog[open] button:text-is("إلغاء")');
    await p.waitForTimeout(500);
    ok((await count()) === n0, 'حُذفت بالإلغاء');
    await p.click('#ov-del');
    await p.waitForSelector('dialog[open]');
    await p.click('dialog[open] button:text-is("احذف الخطة")');
    await p.waitForTimeout(900);
    ok((await count()) === n0 - 1, 'لم تُحذف');
    ok(!(await p.evaluate(id => Plans.metas().some(m => m.id === id), copyId)), 'بقيت في القائمة');
    ok(!(await p.evaluate(id => Store.get('muin-plan-' + id), copyId)), 'بقي سجل الخطة محفوظًا بعد حذفها');
    ok(!(await hashNow()).includes(copyId), await hashNow());
    ok(/حُذفت الخطة/.test(await waitSay(/حُذفت الخطة/)), await status());
  });

  await t('6.1 أقسام الخطة تفتح شاشاتها', async () => {
    const want = [
      ['الدروس', '#/plan-rows/'],
      ['تعبئة الدروس', '#/plan-fill/'],
      ['التواريخ وأيام الدراسة', '#/plan-dates/'],
      ['الهوية والشكل', '#/plan-look/'],
      ['التنزيل والمشاركة', '#/plan-share/'],
      ['مقادير الدروس', '#/lg/p-rows/p-amts']
    ];
    for (const [name, h] of want) {
      await open();
      await p.click('main section[aria-labelledby=ov-parts] button:has-text("' + name + '")');
      await p.waitForTimeout(800);
      ok((await hashNow()).startsWith(h), name + ': ' + (await hashNow()));
    }
  });

  await t('6.2 «طلاب هذه الخطة» وتبويب «الطلاب» يفتحان قسم طلاب الخطة', async () => {
    await open();
    const has = await p.locator('main section[aria-labelledby=ov-parts] button:has-text("طلاب هذه الخطة")').count();
    ok(has === 1, 'الصف غائب');
    await p.click('main section[aria-labelledby=ov-parts] button:has-text("طلاب هذه الخطة")');
    await p.waitForTimeout(900);
    ok((await hashNow()).startsWith('#/lg/p-hub/u-plan'), await hashNow());
    await open();
    await p.click('main [role=tab]:text-is("الطلاب")');
    await p.waitForTimeout(900);
    ok((await hashNow()).startsWith('#/lg/p-hub/u-plan'), await hashNow());
  });

  await t('7.1 المسارات القديمة للنظرة العامة والتواريخ تنقل إلى الجديدة', async () => {
    await open();
    await hash(p, '#/lg/p-hub/-');
    ok((await hashNow()).startsWith('#/plan-over/'), await hashNow());
    await hash(p, '#/lg/p-hub/p-sched');
    ok((await hashNow()).startsWith('#/plan-dates/'), await hashNow());
  });

  await t('8.1 بطاقة موعد السرد لا تظهر لخطة ليست للسرد', async () => {
    await open();
    ok((await p.evaluate(() => Plans.overInfo().card)) === false, 'ظهرت');
    ok((await p.locator('main button:has-text("بطاقة موعد السرد")').count()) === 0, 'الصف ظاهر');
  });

  await t('9.1 خطة خاطئة تعطي رسالة، ولا أخطاء في الصفحة', async () => {
    await hash(p, '#/plan-over/x-none');
    ok((await p.textContent('main')).includes('تعذّر فتح الخطة'), 'خطة خاطئة');
    ok(!errs.length, errs);
  });
  await ctx.close();
  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
