// الحضور في الواجهة الجديدة على بيانات معلّم حقيقية: تسجيل يوم، والباقون، والمسح، والدروس الفائتة،
// وبطاقة الحضور في ملف الطالب. كل ما يُسجَّل يبقى بعد إعادة الفتح.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(500));
const title = p => p.textContent('#screen-title');
const A = (p, fn, ...a) =>
  p.evaluate(([f, a]) => new Function('A', 'a', 'return (' + f + ')(A, a)')(Studs.att, a), [fn.toString(), a]);
const confirmAsk = (p, yes) => p.click(yes ? '.acts button:not(.soft)' : '.acts button.soft');
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  /* الخطط تجهز بعد الإقلاع: تُنتظر حتى تعطي الإسنادات صفوفها (ولو فتحتَ شاشة الحضور فجرّها بنفسها) */
  const ready = async () => {
    await p.evaluate(() => (location.hash = '#/att'));
    await p.waitForFunction(() => Plans.asg.rows(Studs.d.asg[0].id).length > 0, null, { timeout: 30000 });
  };
  await ready();
  const reopen = async () => {
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await ready();
  };
  /* يوم فيه من له درس ولم يُسجَّل له شيء */
  const iso = await A(p, (A, a) => {
    const base = new Date(Studs.S.today() + 'T12:00:00');
    for (let i = 0; i <= 10; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      const s = d.toISOString().slice(0, 10);
      if (A.whoOn(s).length && A.leftOn(s).length === A.whoOn(s).length) return s;
    }
    return '';
  });
  const first = iso ? await A(p, (A, a) => A.whoOn(a[0])[0], iso) : '';

  await t('1.1 توجد بيانات حقيقية ليوم فيه دروس (شرط الاختبارات)', async () => {
    ok(iso && first, 'لا يوم فيه درس في بيانات الاختبار');
  });

  await t('2.1 شاشة الحضور تعرض من له درس في اليوم، وكل طالب بقسم', async () => {
    await hash(p, '#/att/' + iso);
    ok((await title(p)).includes('الحضور'), await title(p));
    const n = await A(p, (A, a) => A.whoOn(a[0]).length, iso);
    ok((await p.$$eval('main section[aria-label]', a => a.length)) >= n, 'أقسام الطلاب أقل من ' + n);
  });

  await t('2.2 «حضر» يُسجَّل ويبقى بعد إعادة الفتح، و«امسح» يرجعه', async () => {
    await p.click('main section[aria-label] >> nth=0 >> button:has-text("حضر")');
    await p.waitForTimeout(500);
    ok((await A(p, (A, a) => A.stOf(a[0], a[1]), iso, first)) === (process.env.SABOTAGE ? 'a' : 'p'), 'لم يُسجَّل حاضرًا');
    await reopen();
    ok((await A(p, (A, a) => A.stOf(a[0], a[1]), iso, first)) === 'p', 'ضاع بعد إعادة الفتح');
    await hash(p, '#/att/' + iso);
    await p.click('main section[aria-label] >> nth=0 >> button:has-text("امسح التسجيل")');
    await p.waitForTimeout(500);
    ok((await A(p, (A, a) => A.stOf(a[0], a[1]), iso, first)) === '', 'لم يُمسح');
  });

  await t('2.3 «غاب» يُسجَّل، و«سجّل الباقين حاضرين» يُكمل اليوم', async () => {
    await p.click('main section[aria-label] >> nth=0 >> button:has-text("غاب")');
    await p.waitForTimeout(500);
    const k = await A(p, (A, a) => A.stOf(a[0], a[1]), iso, first);
    ok(k === 'a' || k === 's', k);
    const left = await A(p, (A, a) => A.leftOn(a[0]).length, iso);
    if (left) {
      await p.click('button:has-text("سجّل الباقين حاضرين")');
      await p.waitForTimeout(600);
    }
    ok((await A(p, (A, a) => A.leftOn(a[0]).length, iso)) === 0, 'بقي من لم يُسجَّل');
  });

  await t('3.1 الدروس الفائتة: الشاشة تعمل، وقرار «اترك الدرس» يُحفظ ويُرجَع عنه بتأكيد', async () => {
    await hash(p, '#/att-miss');
    ok((await title(p)).includes('الدروس الفائتة'), await title(p));
    const n = await A(p, A => A.misses().length);
    if (!n) throw new Error('لا دروس فائتة في بيانات الاختبار، فلم تُجرَّب القرارات');
    await p.click('main section[aria-label] >> nth=0 >> button:has-text("اترك الدرس")');
    await p.waitForTimeout(600);
    ok((await A(p, A => A.misses().length)) === n - 1, 'لم يُحسم القرار');
    await p.click('main section:has-text("ما قرّرتَه") button.row >> nth=0');
    await p.waitForTimeout(300);
    await confirmAsk(p, true);
    await p.waitForTimeout(600);
    ok((await A(p, A => A.misses().length)) === n, 'لم يُرجَع عن القرار');
  });

  await t('4.1 بطاقة الحضور في ملف الطالب: عدد غياباته، وتبديل «تتأخر خطته» يُحفظ', async () => {
    await hash(p, '#/stud/' + first);
    await p.click('[role=tab]:has-text("بياناته")');
    ok((await p.textContent('section[aria-label="الحضور"]')).includes('غاب'), 'لا ذكر للغياب');
    const was = await A(p, (A, a) => !!A.att().eff[a[0]], first);
    await p.click('section[aria-label="الحضور"] label.check input');
    await p.waitForTimeout(400);
    ok((await A(p, (A, a) => !!A.att().eff[a[0]], first)) === !was, 'لم يتبدّل');
    await p.click('section[aria-label="الحضور"] label.check input');
    await p.waitForTimeout(400);
    ok((await A(p, (A, a) => !!A.att().eff[a[0]], first)) === was, 'لم يرجع');
  });

  await t('5.1 الوصول من قائمة الطلاب', async () => {
    await hash(p, '#/studs');
    await p.click('main a.btn:has-text("الحضور")');
    await p.waitForTimeout(400);
    ok((await title(p)).includes('الحضور'), await title(p));
  });

  await t('6.1 «سجّل الباقين غائبين» بتأكيد، والإلغاء لا يسجّل', async () => {
    await A(
      p,
      async (A, a) =>
        A.mark(
          A.whoOn(a[0]).map(s => [a[0], s]),
          ''
        ),
      iso
    );
    await hash(p, '#/att/' + iso);
    const n = await A(p, (A, a) => A.leftOn(a[0]).length, iso);
    ok(n > 0, 'لا باقين');
    await p.click('button:has-text("سجّل الباقين غائبين")');
    await p.waitForTimeout(400);
    await confirmAsk(p, false);
    await p.waitForTimeout(500);
    ok((await A(p, (A, a) => A.leftOn(a[0]).length, iso)) === n, 'الإلغاء سجّل');
    await p.click('button:has-text("سجّل الباقين غائبين")');
    await p.waitForTimeout(400);
    await confirmAsk(p, true);
    await p.waitForTimeout(1500);
    ok((await A(p, (A, a) => A.leftOn(a[0]).length, iso)) === 0, 'لم يُسجَّل الباقون');
    await A(
      p,
      async (A, a) =>
        A.mark(
          A.whoOn(a[0]).map(s => [a[0], s]),
          ''
        ),
      iso
    );
  });

  await t('7.1 وقت التذكير ومن أي يوم يُسأل يُحفظان ويبقيان بعد إعادة الفتح', async () => {
    await hash(p, '#/att/' + iso);
    await p.click('button:has-text("إعدادات الحضور")');
    await p.selectOption('#at-h', '21');
    await p.waitForTimeout(500);
    await p.click('button:has-text("لا تسألني عن الأيام الماضية")');
    await p.waitForTimeout(500);
    await reopen();
    const r = await A(p, A => ({ after: A.att().after, since: A.att().since }));
    ok(r.after === 21 && /^\d{4}-\d\d-\d\d$/.test(r.since), JSON.stringify(r));
    await A(p, A => A.save(a => ((a.after = 18), (a.since = ''))));
  });

  await t('8.1 عدة أيام دفعة واحدة تسجّل أيام دروس المختار فقط', async () => {
    await hash(p, '#/att/' + iso);
    await p.click('button:has-text("سجّل عدة أيام دفعة واحدة")');
    await p.fill('#md-f', iso);
    await p.fill('#md-t', iso);
    await p.selectOption('#md-s', 'p');
    await p.click(
      'fieldset:has(legend:text-is("الطلاب")) label:has-text("' +
        (await A(p, (A, a) => Studs.nameOf(a[0]), first)) +
        '") input'
    );
    await p.click('main button.btn.gold:text-is("سجّل")');
    await p.waitForTimeout(400);
    await confirmAsk(p, true);
    await p.waitForTimeout(1200);
    ok((await A(p, (A, a) => A.stOf(a[0], a[1]), iso, first)) === 'p', 'لم يُسجَّل');
    await A(p, async (A, a) => A.mark([[a[0], a[1]]], ''), iso, first);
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
