// النسخ الاحتياطي والاستعادة على الواجهة الجديدة: شاشة النسخ، الحفظ ملفًا، الاستعادة بالدمج وبالاستبدال
// بتأكيدها ولقطة الأمان قبلها، وملف ليس نسخة. على بيانات معلّم حقيقية (fixtures/teacher).
const path = require('path');
const { chromium } = require('playwright');
const T = require('./fixtures/teacher');
const JSZip = require(path.join(__dirname, '..', 'node_modules', 'jszip'));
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
const counts = p =>
  p.evaluate(async () => {
    await Store.flush();
    const J = k => {
      try {
        return JSON.parse(Store.get(k) || 'null');
      } catch {
        return null;
      }
    };
    return {
      studs: (J('muin-studs')?.list || []).length,
      plans: (J('muin-plans')?.list || []).length,
      designs: (J('muin-designs')?.list || []).length,
      exams: (J('muin-exams')?.list || J('muin-exams') || []).length,
      snaps: (await Snap.list()).length
    };
  });
const ask = (p, yes) => p.click('dialog[open] .acts button' + (yes ? ':not(.soft)' : '.soft'));
const pick = async (p, buf) => {
  await p.setInputFiles('#bkFile', { name: 'نسخة.zip', mimeType: 'application/zip', buffer: buf });
  await p.waitForSelector('#bkInfo:not([hidden])', { timeout: 15000 });
};
(async () => {
  const browser = await chromium.launch();
  const NOW = 'd-2026-12-23';
  const big = await T.backup(NOW);
  const src = JSON.parse(await (await JSZip.loadAsync(big)).file('storage.json').async('string'));
  const want = {
    studs: JSON.parse(src['muin-studs']).list.length,
    plans: JSON.parse(src['muin-plans']).list.length
  };

  await t('1.1 شاشة النسخ الاحتياطي: تُفتح بأزرارها وتذكر ما عندك ولا تُظهر معلومات استعادة', async () => {
    const { ctx, page: p } = await T.open(browser, NOW);
    await hash(p, '#/backup');
    ok((await p.textContent('#screen-title')).includes('النسخ الاحتياطي'), await p.textContent('#screen-title'));
    ok((await p.isVisible('#bkSave')) && (await p.isVisible('#bkPick')), 'الأزرار');
    ok(await p.isHidden('#bkInfo'), 'معلومات الاستعادة ظاهرة');
    ok((await p.getAttribute('#bkFile', 'accept')) === '.zip,application/zip', 'نوع الملف');
    ok((await p.textContent('#bkStat')).length > 10, 'لا إحصاء');
    ok(!p.errors.length, p.errors.join('|'));
    await ctx.close();
  });

  await t('1.2 حفظ نسخة: ملف واحد فيه الطلاب والخطط والتصاميم والاختبارات، ولا يحمل ما ليس للتطبيق', async () => {
    const { ctx, page: p } = await T.open(browser, NOW);
    await p.evaluate(() => {
      localStorage.setItem('other-site', 'x');
      Store.set('other-site', 'x');
    });
    await hash(p, '#/backup');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#bkSave')]);
    ok(/^مُعين المعلّم - نسخة احتياطية \d{4}-\d\d-\d\d\.zip$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    const z = await JSZip.loadAsync(require('fs').readFileSync(await dl.path()));
    const meta = JSON.parse(await z.file('backup.json').async('string')),
      st = JSON.parse(await z.file('storage.json').async('string'));
    ok(meta.app === 'muin' && meta.kind === 'backup' && meta.v === 1, meta);
    for (const k of ['muin-studs', 'muin-plans', 'muin-designs', 'muin-sard', 'muin-curr'])
      ok(k in st, 'ناقص في النسخة: ' + k);
    ok(!('other-site' in st), 'دخل في النسخة ما ليس للتطبيق');
    ok(JSON.parse(st['muin-studs']).list.length === want.studs, 'عدد الطلاب في النسخة');
    await p.waitForTimeout(500);
    ok(
      (await p.evaluate(() => window.__ann.some(a => /^حُفظت النسخة الاحتياطية/.test(a)))) === true,
      JSON.stringify(await p.evaluate(() => window.__ann.slice(-3)))
    );
    await ctx.close();
  });

  await t(
    '1.3 الاستعادة بالدمج على جهاز بيانات أقدم: تُعرض محتويات النسخة، والإلغاء لا يغيّر شيئًا ولا يحفظ لقطة',
    async () => {
      const { ctx, page: p } = await T.open(browser, 'a-2026-12-11');
      const c0 = await counts(p);
      await hash(p, '#/backup');
      await pick(p, big);
      const info = await p.textContent('#bkInfoTxt');
      ok(/نسخة محفوظة/.test(info), info);
      await p.click('#bkMerge');
      await p.waitForSelector('dialog[open]');
      ok((await p.textContent('dialog[open]')).includes('ادمج النسخة مع ما عندك؟'), 'عنوان التأكيد');
      await ask(p, false);
      await p.waitForTimeout(600);
      const c1 = await counts(p);
      ok(JSON.stringify(c1) === JSON.stringify(c0), JSON.stringify([c0, c1]));
      await ctx.close();
    }
  );

  await t(
    '1.4 الدمج بالتأكيد: لقطة أمان قبله، تُضاف الخطط الأحدث، ويُقال صراحةً إن الطلاب لم يؤخذوا لأن عندك مثلهم',
    async () => {
      const { ctx, page: p } = await T.open(browser, 'a-2026-12-11');
      const c0 = await counts(p);
      await hash(p, '#/backup');
      await pick(p, big);
      await p.click('#bkMerge');
      await p.waitForSelector('dialog[open]');
      await ask(p, true);
      await p.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 15000 });
      await p.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
      await p.waitForSelector('body[data-ready]', { timeout: 60000 });
      await p.waitForTimeout(2500);
      const c1 = await counts(p);
      ok(c1.plans >= want.plans && c1.plans > c0.plans, 'الخطط لم تُدمج: ' + JSON.stringify([c0, c1, want]));
      ok(c1.designs >= c0.designs, 'التصاميم نقصت');
      ok(c1.studs === c0.studs, 'الدمج غيّر الطلاب الموجودين: ' + JSON.stringify([c0.studs, c1.studs]));
      ok(c1.snaps === c0.snaps + 1, 'لم تُحفظ لقطة أمان قبل الدمج: ' + JSON.stringify([c0.snaps, c1.snaps]));
      const ann = await p.evaluate(() => window.__ann.join(' | '));
      ok(/اكتملت الاستعادة/.test(ann), ann.slice(0, 300));
      ok(/ولم يؤخذ من النسخة/.test(ann) && /الطلاب/.test(ann), 'لم يُقل إن الطلاب لم يؤخذوا: ' + ann.slice(0, 400));
      await ctx.close();
    }
  );

  await t(
    '1.5 الاستبدال: يحتاج تأكيدًا، والإلغاء يُبقي ما عندك، وبعد التأكيد يصير ما عندك هو ما في النسخة بلقطة قبلها',
    async () => {
      const { ctx, page: p } = await T.open(browser, 'a-2026-12-11');
      const c0 = await counts(p);
      await hash(p, '#/backup');
      await pick(p, big);
      await p.click('#bkReplace');
      await p.waitForSelector('dialog[open]');
      ok((await p.textContent('dialog[open]')).includes('احذف كل ما عندك'), 'عنوان التأكيد');
      await ask(p, false);
      await p.waitForTimeout(500);
      ok(JSON.stringify(await counts(p)) === JSON.stringify(c0), 'الإلغاء غيّر شيئًا');
      await p.click('#bkReplace');
      await p.waitForSelector('dialog[open]');
      await ask(p, true);
      await p.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 15000 });
      await p.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
      await p.waitForSelector('body[data-ready]', { timeout: 60000 });
      await p.waitForTimeout(1500);
      const c1 = await counts(p);
      ok(c1.studs === want.studs && c1.plans === want.plans, JSON.stringify([c1, want]));
      ok(c1.snaps === c0.snaps + 1, 'لم تُحفظ لقطة قبل الاستبدال');
      await ctx.close();
    }
  );

  await t('1.6 ملف ليس نسخة احتياطية يُرفض بإعلان، ولا يتغير شيء', async () => {
    const { ctx, page: p } = await T.open(browser, NOW);
    const c0 = await counts(p);
    await hash(p, '#/backup');
    await p.setInputFiles('#bkFile', { name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('ليس زيپ') });
    await p.waitForTimeout(1200);
    ok(await p.isHidden('#bkInfo'), 'عُرضت معلومات لملف غريب');
    ok(
      await p.evaluate(() => window.__ann.some(a => /ليس نسخة احتياطية/.test(a))),
      JSON.stringify(await p.evaluate(() => window.__ann.slice(-3)))
    );
    ok(JSON.stringify(await counts(p)) === JSON.stringify(c0), 'تغيّر شيء');
    await ctx.close();
  });

  await t('1.7 نسخة من إصدار أحدث تُرفض بجملة تطلب التحديث', async () => {
    const { ctx, page: p } = await T.open(browser, NOW);
    const z = await JSZip.loadAsync(big);
    const meta = JSON.parse(await z.file('backup.json').async('string'));
    meta.v = 9;
    z.file('backup.json', JSON.stringify(meta));
    const buf = await z.generateAsync({ type: 'nodebuffer' });
    await hash(p, '#/backup');
    await p.setInputFiles('#bkFile', { name: 'new.zip', mimeType: 'application/zip', buffer: buf });
    await p.waitForTimeout(1200);
    ok(await p.isHidden('#bkInfo'), 'عُرضت معلومات لنسخة أحدث');
    ok(
      await p.evaluate(() => window.__ann.some(a => /إصدار أحدث/.test(a))),
      JSON.stringify(await p.evaluate(() => window.__ann.slice(-3)))
    );
    await ctx.close();
  });

  await browser.close();
  const bad = results.filter(r => r[0] === '❌').length;
  console.log((bad ? 'FAIL' : 'PASS') + ': ' + results.length + ' اختبارًا، فشل ' + bad);
  process.exit(bad ? 1 : 0);
})();
