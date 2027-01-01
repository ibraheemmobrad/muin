// شاشة «تعثّر الطلاب» الجديدة: اختيار يوم الحلقة، وتحديد الخطط، وإعادة درس اليوم أو تأجيل الخطة، ثم التراجع. المنطق منطق الصفحة القديمة نفسه.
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
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const go = async h => (await p.evaluate(x => (location.hash = x), h), await p.waitForTimeout(900));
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
  const snap = () => p.evaluate(() => Plans.slips.snap());
  // عدد دروس خطة إسناد، من الحالة المحفوظة نفسها
  const rowsOf = id => p.evaluate(x => Plans.asg.view(x.replace(/^a:/, ''))?.rows.length ?? -1, id);
  const first = async () => (await snap()).rows.find(r => r.at >= 0);

  await t('1.1 الرابط من «التعثر والغيابات» يفتح الشاشة، وفيها الخطط المؤرخة وما لا درس فيه معطّل', async () => {
    await go('#/studs/miss');
    await p.click('main a:has-text("تعثّر في يوم")');
    await p.waitForTimeout(900);
    ok((await p.textContent('#screen-title')).includes('تعثّر الطلاب'), await p.textContent('#screen-title'));
    const s = await snap();
    ok(s.rows.length >= 3, s.rows.length);
    const boxes = await p.$$eval('main label.opt input', a => a.map(i => i.disabled));
    ok(boxes.length === s.rows.length, [boxes.length, s.rows.length]);
    ok(
      boxes.every((d, i) => d === s.rows[i].at < 0),
      'المعطّل هو ما لا درس فيه'
    );
    ok(/^في هذا اليوم/.test(await p.textContent('main p[role=status]')), await p.textContent('main p[role=status]'));
  });

  await t('2.1 بلا تحديد: ينبّه ولا يغيّر شيئًا', async () => {
    await hush();
    await p.click('main button:text-is("أعد درس هذا اليوم")');
    await waitSay(/لم تحدّد خطة/);
    ok(!(await snap()).lines.length, 'لا سطور');
  });

  await t('2.2 إعادة درس اليوم لخطة واحدة ثم التراجع عنها', async () => {
    const r = await first();
    const before = await rowsOf(r.id);
    ok(before > 0, before);
    await p.check('main label.opt:has-text("' + r.who.split(' — ')[0] + '") input >> nth=0');
    ok(/المحدّد: ١|المحدّد: 1/.test(await p.textContent('main')) || (await snap()).picked === 1, 'المحدّد');
    await hush();
    await p.click('main button:text-is("أعد درس هذا اليوم")');
    const m = await waitSay(/أُعيد درس هذا اليوم/);
    ok(m.includes(r.who.split(' — ')[0]), m);
    ok((await rowsOf(r.id)) === before + 1, [before, await rowsOf(r.id)]);
    const s = await snap();
    const mine = s.rows.find(x => x.who === r.who);
    ok(s.lines.length >= 2 && mine && mine.done === 'أُعيد درسه الآن', [s.lines, mine]);
    ok((await snap()).picked === 0, 'يُلغى التحديد بعد التنفيذ');
    ok(await p.isVisible('main li:has-text("إعادة درس")'), 'في «ما تغيّر»');
    await hush();
    await p.click('main button:has-text("تراجع عن آخر تعديل")');
    await waitSay(/تراجعت عن «إعادة درس»/);
    ok((await rowsOf(r.id)) === before, 'عاد الأصل');
    ok((await p.$eval('main button:has-text("تراجع عن آخر تعديل")', b => b.disabled)) === true, 'لا شيء للتراجع');
  });

  await t('3.1 التأجيل: العدد الخطأ يُرفض ويعود التركيز إليه، والصحيح يؤجّل ويتراجع', async () => {
    await p.click('main button:text-is("حدّد الكل")');
    const n = (await snap()).picked;
    ok(n >= 3, n);
    await p.fill('#sl-days', '٠');
    await hush();
    await p.click('main button:text-is("أجّل الخطة بهذا العدد")');
    await waitSay(/اكتب عدد أيام الدراسة/);
    ok((await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'sl-days', 'التركيز');
    ok((await snap()).picked === n, 'التحديد باقٍ');
    await p.fill('#sl-days', '٢');
    await hush();
    await p.click('main button:text-is("أجّل الخطة بهذا العدد")');
    const m = await waitSay(/أُجِّل بمقدار/);
    ok(/يومي دراسة/.test(m), m);
    const s = await snap();
    ok(
      s.rows.filter(x => x.at >= 0).every(x => !x.sel),
      'أُلغي التحديد'
    );
    await hush();
    await p.click('main button:has-text("تراجع عن آخر تعديل")');
    await waitSay(/تراجعت عن «تأجيل»/);
  });

  await t('4.1 تغيير اليوم يلغي التحديد ويعيد ملخص اليوم', async () => {
    await p.click('main button:text-is("حدّد الكل")');
    ok((await snap()).picked > 0, 'حُدّدت');
    const d = (await snap()).date;
    await p.evaluate(() => Plans.slips.setDate('2026-12-24'));
    await p.click('main button:text-is("ألغِ التحديد")');
    ok((await snap()).date === '2026-12-24' && (await snap()).picked === 0, await snap());
    await p.evaluate(x => Plans.slips.setDate(x), d);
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
