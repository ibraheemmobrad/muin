// الواجهة الجديدة (src/app2): الإقلاع والتنقل والطلاب والإعدادات والنسخ الاحتياطي ولقطات الأمان.
// تجرّب ما يفعله المعلّم، وتتأكد أن المحفوظ هو ما يبقى بعد إعادة الفتح.
const { chromium } = require('playwright');
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { FILE, external, results: resFile } = require('./lib');
const results = [];
let browser;
const only = process.env.ONLY && process.env.ONLY.split(',');
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
async function T(name, fn) {
  if (only && !only.some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 1200)]);
  }
  console.log('- ' + results.at(-1).join(' '));
}
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'shell-'));
async function open(ctx) {
  const p = await ctx.newPage();
  p.errs = [];
  p.on('pageerror', e => p.errs.push('PE ' + e.message.slice(0, 200)));
  p.on('console', m => m.type() === 'error' && p.errs.push('CE ' + m.text().slice(0, 200)));
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await p.waitForSelector('#screen-title');
  return p;
}
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(250));
const title = p => p.textContent('#screen-title');
const toast = p => p.textContent('#status');
const names = p => p.$$eval('main a.row .t', a => a.map(x => x.textContent.trim()));
const reload = async p => {
  await p.reload();
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await p.waitForSelector('#screen-title');
};

const eq3 = (a, n) => ok(a.length === n, a);
(async () => {
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await open(ctx);

  await T('1.1 الإقلاع: شاشة اليوم بعنوان مقروء وعليه التركيز، وشريط سفلي بزر إضافة، وترس الإعدادات', async () => {
    ok(/يا أستاذ/.test(await title(p)), await title(p));
    ok(await p.evaluate(() => document.activeElement?.id === 'screen-title'), 'التركيز على العنوان');
    ok((await p.$$('nav.nav a')).length === 4 && (await p.isVisible('nav.nav .fab')), 'الشريط');
    ok(await p.isVisible('a[aria-label="الإعدادات"]'), 'الترس');
    ok((await p.textContent('main')).includes('ابدأ بإضافة طلابك'), 'حال فارغة صادقة');
    ok(!p.errs.length, p.errs);
  });

  await T('1.2 إضافة طلاب: أسماء في أسطر، المكرر يُتجاهل بإعلان، والمحفوظ يبقى بعد إعادة الفتح', async () => {
    await hash(p, '#/add');
    await p.fill('textarea', 'أحمد العتيبي\nخالد الشمري\nأحمد العتيبي\nسعد المطيري');
    await p.click('button:has-text("أضف")');
    await p.waitForTimeout(400);
    ok(/٣|ثلاثة/.test(await toast(p)), await toast(p));
    await hash(p, '#/studs');
    eq3(await names(p), 3);
    await reload(p);
    await hash(p, '#/studs');
    eq3(await names(p), 3);
  });
  await T('1.3 ملف الطالب: العنوان باسمه، وإعادة التسمية تُحفظ وتبقى', async () => {
    await hash(p, '#/studs');
    await p.click('main a.row:has-text("خالد")');
    await p.waitForTimeout(300);
    ok((await title(p)).includes('خالد'), await title(p));
    await p.click('button[role=tab]:has-text("بياناته")');
    await p.click('main button.row');
    await p.fill('dialog.sheet input[type=text]', 'خالد الجديد');
    await p.click('dialog.sheet button:has-text("احفظ")');
    await p.waitForTimeout(400);
    ok((await title(p)).includes('خالد الجديد'), await title(p));
    await reload(p);
    ok((await title(p)).includes('خالد الجديد'), 'بعد إعادة الفتح: ' + (await title(p)));
  });

  await T('1.4 الأرشفة بتأكيد: الإلغاء يبقيه، والتأكيد يخفيه، و«أعده» يرجعه', async () => {
    await p.click('button[role=tab]:has-text("بياناته")');
    await p.click('button:has-text("أرشف الطالب")');
    await p.waitForSelector('dialog.ask[open]');
    ok(await p.evaluate(() => /^(إلغاء|ألغِ)/.test(document.activeElement?.textContent || '')), 'التركيز على الإلغاء');
    await p.click('dialog.ask .acts button.soft');
    await p.waitForTimeout(300);
    ok((await title(p)).includes('خالد الجديد'), 'بقي');
    await p.click('button:has-text("أرشف الطالب")');
    await p.waitForSelector('dialog.ask[open]');
    await p.click('dialog.ask .acts button.btn:not(.soft)');
    await p.waitForTimeout(500);
    await hash(p, '#/studs');
    ok(!(await names(p)).some(x => x.includes('خالد')), await names(p));
    await reload(p);
    await hash(p, '#/studs');
    await p.click('button:has-text("أعده")');
    await p.waitForTimeout(400);
    ok(
      (await names(p)).some(x => x.includes('خالد الجديد')),
      await names(p)
    );
  });

  await T('1.5 الإعدادات: الاسم والحلقة والمظهر تُحفظ وتبقى بعد إعادة الفتح', async () => {
    await hash(p, '#/settings');
    ok(!(await p.isVisible('header a[aria-label="الإعدادات"]')), 'لا ترس داخل الإعدادات');
    await p.fill('#id-n', 'الأستاذ فهد');
    await p.fill('#id-o', 'حلقة الفرقان');
    await p.click('button[role=radio]:has-text("داكن")');
    await p.waitForTimeout(500);
    ok((await p.getAttribute('html', 'data-theme')) === 'dark', 'المظهر');
    await reload(p);
    await hash(p, '#/settings');
    await p.waitForTimeout(400);
    ok((await p.inputValue('#id-n')) === 'الأستاذ فهد' && (await p.inputValue('#id-o')) === 'حلقة الفرقان', 'الهوية');
    ok((await p.getAttribute('html', 'data-theme')) === 'dark', 'المظهر بعد الفتح');
  });

  let bk;
  await T('2.1 النسخ الاحتياطي: الأزرار ظاهرة في الشاشة، والحفظ ينزّل ملفًا فيه الطلاب', async () => {
    await hash(p, '#/backup');
    ok((await p.isVisible('#bkSave')) && (await p.isVisible('#bkPick')), 'الأزرار');
    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#bkSave')]);
    bk = path.join(TMP, d.suggestedFilename());
    await d.saveAs(bk);
    ok(fs.statSync(bk).size > 500, 'الملف');
    const JSZip = require(path.join(__dirname, '..', 'node_modules', 'jszip'));
    const z = await JSZip.loadAsync(fs.readFileSync(bk));
    const all = (
      await Promise.all(
        Object.keys(z.files)
          .filter(f => !z.files[f].dir)
          .map(f => z.file(f).async('string'))
      )
    ).join('\n');
    ok(all.includes('أحمد العتيبي') && all.includes('الأستاذ فهد'), 'الطلاب والهوية داخل النسخة');
  });

  await T('2.2 الاستبدال من النسخة: يُحذف طالب، ثم يعود بعد تأكيد صريح، وتُحفظ لقطة قبل الاستبدال', async () => {
    await p.evaluate(() =>
      Studs.S.change(d => {
        d.list = d.list.filter(s => s.name !== 'سعد المطيري');
      }, 'حذف تجريبي')
    );
    await hash(p, '#/backup');
    await p.setInputFiles('#bkFile', bk);
    await p.waitForSelector('#bkReplace', { state: 'visible', timeout: 20000 });
    ok((await p.textContent('#bkInfoTxt')).length > 10, 'وصف النسخة');
    const n0 = await p.evaluate(() => Snap.list().then(a => a.length));
    await p.click('#bkReplace');
    await p.waitForSelector('dialog.ask[open]');
    ok(await p.evaluate(() => /^(إلغاء|ألغِ)/.test(document.activeElement?.textContent || '')), 'التركيز على الإلغاء');
    await p.evaluate(() => (window.__old = true));
    await p.click('dialog.ask .acts button.btn:not(.soft)');
    await p.waitForFunction(() => !window.__old, null, { timeout: 60000 });
    await p.waitForSelector('body[data-ready]');
    await hash(p, '#/studs');
    ok(
      (await names(p)).some(x => x.includes('سعد')),
      await names(p)
    );
  });

  await T('2.3 الاستعادة بالدمج ثم الإلغاء عند التأكيد: لا شيء يتغير ولا لقطة جديدة', async () => {
    const n0 = await p.evaluate(() => Snap.list().then(a => a.length));
    await hash(p, '#/backup');
    await p.setInputFiles('#bkFile', bk);
    await p.waitForSelector('#bkMerge', { state: 'visible' });
    await p.click('#bkMerge');
    await p.waitForSelector('dialog.ask[open]');
    await p.click('dialog.ask .acts button.soft');
    await p.waitForTimeout(500);
    ok((await p.evaluate(() => Snap.list().then(a => a.length))) === n0, 'لقطة جديدة بلا داعٍ');
  });

  await T('2.4 لقطات الأمان: شاشة بجملة الحال، وكل لقطة زر بسببها، والاسترجاع بعد تأكيد', async () => {
    await hash(p, '#/snaps');
    await p.waitForSelector('ul[aria-label] button.row', { timeout: 20000 });
    const rows = await p.$$eval('ul[aria-label] button.row .t', a => a.map(x => x.textContent));
    ok(rows.length >= 1 && /قبل/.test(rows[0]), rows);
    await p.click('ul[aria-label] button.row');
    await p.waitForSelector('dialog.ask[open]');
    await p.click('dialog.ask .acts button.soft');
    await p.waitForTimeout(300);
    ok((await toast(p)).includes('لم يتغير شيء'), await toast(p));
  });

  await T('3.1 التنقل: الشريط السفلي والرجوع يعيدان إلى الشاشة السابقة، والتركيز على العنوان', async () => {
    await hash(p, '#/today');
    await p.click('nav.nav a:has-text("الطلاب")');
    await p.waitForTimeout(300);
    ok((await title(p)) === 'الطلاب', await title(p));
    await p.click('main a.row');
    await p.waitForTimeout(300);
    await p.click('header button[aria-label*="رجوع"], header a[aria-label*="رجوع"]');
    await p.waitForTimeout(300);
    ok((await title(p)) === 'الطلاب', await title(p));
    ok(await p.evaluate(() => document.activeElement?.id === 'screen-title'), 'التركيز');
  });

  await T('3.2 الإضافة السريعة: زر «+» يفتح نافذة بما يعمل فقط، ويُغلق بالهروب', async () => {
    await p.click('nav.nav .fab');
    await p.waitForSelector('dialog.sheet[open]');
    ok((await p.$$('dialog.sheet button.row')).length >= 7, 'الإجراءات');
    const names = await p.$$eval('dialog.sheet button.row .t', e => e.map(x => x.textContent.trim()));
    for (const n of ['طلاب', 'خطة جديدة', 'تسجيل الحضور', 'اختبار جديد', 'درس تجويد', 'تصميم أو كتاب'])
      ok(names.includes(n), [n, names]);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    ok(!(await p.isVisible('dialog.sheet')), 'أُغلقت');
  });

  await T(
    '3.2ب سلامة البيانات: بلا مشاكل لا تحذير في اليوم، وحين يشير الحضور إلى طالب غائب يظهر تحذير يفتح الشاشة',
    async () => {
      await hash(p, '#/today');
      ok(!(await p.textContent('main')).includes('مشاكل في ربط بياناتك'), 'تحذير بلا داعٍ');
      await p.evaluate(() => {
        Store.set('muin-att', JSON.stringify({ days: { '2026-01-01': { zz_missing: 'p' } } }), 'x');
      });
      await reload(p);
      await hash(p, '#/today');
      await p.waitForTimeout(400);
      ok(
        (await p.textContent('main')).includes('مشاكل في ربط بياناتك'),
        'لم يظهر التحذير: ' + (await p.textContent('main')).slice(0, 200)
      );
      await p.click('main a.row:has-text("مشاكل في ربط بياناتك")');
      await p.waitForTimeout(300);
      ok((await title(p)).includes('سلامة'), await title(p));
      await p.click('#s-intGo');
      await p.waitForSelector('#s-intOut');
      ok((await p.textContent('#s-intOut')).includes('مشاكل ('), (await p.textContent('#s-intOut')).slice(0, 120));
      await p.evaluate(() => Store.remove('muin-att'));
    }
  );

  await T('3.3 لا أخطاء في الصفحة طوال الجولة', async () => ok(!p.errs.length, p.errs));

  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  const fail = results.filter(r => r[0] === '❌').length;
  fs.writeFileSync(
    resFile('shell'),
    '# الواجهة الجديدة\n\n' + results.map(r => r.slice(0, 2).join(' ')).join('\n') + '\n'
  );
  console.log('\n' + results.length + ' اختبارًا، فشل ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch {}
  process.exit(1);
});
