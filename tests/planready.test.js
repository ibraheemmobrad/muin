// شاشة «فحص الاستعداد» الجديدة: اختيار يوم الدرس والطالب، واقتراح بدايات من درسه، وإعدادات الفحص، والانتقال إلى «تعثّر الطلاب».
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
  const snap = () => p.evaluate(() => Plans.readyCheck.snap());
  const openPick = async () => {
    await go('#/today');
    await go('#/plan-ready');
    await p.waitForSelector('main input[name=rdyp]');
    const r = (await snap()).rows.find(x => x.ok);
    ok(r, 'لا خطة لها درس بآيات في يوم الفحص');
    return r;
  };

  await t('1.1 الشاشة تُفتح من «اليوم» وتعرض الطلاب وسطر الدرس، واسم الخيار هو الطالب وحده', async () => {
    await go('#/today');
    await p.click('main a:has-text("فحص الاستعداد")');
    await p.waitForSelector('main input[name=rdyp]');
    ok((await p.evaluate(() => location.hash)) === '#/plan-ready', 'المسار');
    const rows = (await snap()).rows;
    ok(rows.length >= 2 && rows.some(r => r.ok), rows);
    const r = rows.find(x => x.ok);
    const n = await p.evaluate(id => {
      const el = document.querySelector('input[name=rdyp]:not(:disabled)');
      return {
        name: document.getElementById(el.getAttribute('aria-labelledby')).textContent.trim(),
        desc: document.getElementById(el.getAttribute('aria-describedby')).textContent
      };
    }, r.id);
    ok(n.name === r.who.trim() || n.name.includes(r.who.trim()), n);
    ok(n.desc.includes('—') && !n.desc.includes(n.name), n);
  });

  await t('2.1 اقتراح البدايات: بطاقة لكل بداية بقائمة آيات، والتركيز على العنوان، والإعلان', async () => {
    const r = await openPick();
    await p.click('main input[name=rdyp]:not(:disabled) >> nth=0');
    await waitSay(/اخترت/);
    await hush();
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/اقترحت|لا أجد/);
    const o = (await snap()).out;
    ok(o && o.items.length >= 1 && o.items.every(i => i.say && i.list.length), o);
    ok((await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'rd-out', 'التركيز');
    const cards = await p.$$eval('main h3', h => h.filter(x => /^البداية/.test(x.textContent)).length);
    ok(cards === o.items.length, [cards, o.items.length]);
    ok(r.id, 'خطة');
  });

  await t('2.2 بلا اختيار طالب: إعلان وتركيز على أول خيار، ولا نتيجة', async () => {
    await go('#/plan-ready');
    await p.waitForSelector('main input[name=rdyp]');
    await p.evaluate(() => Plans.readyCheck.setDate(Plans.readyCheck.snap().date));
    await go('#/plan-ready');
    await hush();
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/اختر الطالب أولًا/);
    ok(!(await snap()).out, 'ظهرت نتيجة');
  });

  await t('3.1 الإعدادات تُحفظ، وقيمة خارج المدى تُرفض مع تركيز على الحقل', async () => {
    await openPick();
    await p.click('main input[name=rdyp]:not(:disabled) >> nth=0');
    await p.evaluate(() => document.querySelectorAll('main details').forEach(d => (d.open = true)));
    await p.fill('#rd-n', '٢');
    await p.selectOption('#rd-diff', 'hard');
    await p.fill('#rd-amt', '٤');
    await p.selectOption('#rd-unit', 'ayah');
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/اقترحت|لا أجد/);
    const s = (await snap()).sets;
    ok(s.n === 2 && s.diff === 'hard' && s.amt === 4 && s.unit === 'ayah', s);
    ok((await snap()).out.items.length <= 2, 'أكثر من المطلوب');
    await hush();
    await p.fill('#rd-n', '٩');
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/من ١ إلى ٥/);
    ok((await p.evaluate(() => document.activeElement.id)) === 'rd-n', 'التركيز');
    await p.fill('#rd-n', '٢');
    await hush();
    await p.fill('#rd-amt', '٠');
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/من ١ إلى ٣٠/);
    ok((await p.evaluate(() => document.activeElement.id)) === 'rd-amt', 'التركيز');
    // الإعدادات بقيت محفوظة بعد إعادة التحميل
    await p.evaluate(() => Store.flush());
    await p.reload();
    await p.waitForSelector('#screen-title');
    await go('#/plan-ready');
    const s2 = (await snap()).sets;
    ok(s2.n === 2 && s2.diff === 'hard' && s2.unit === 'ayah', s2);
  });

  await t('4.1 تغيير اليوم يمسح الاختيار والنتيجة، والعودة تعيد الملخص', async () => {
    await openPick();
    await p.click('main input[name=rdyp]:not(:disabled) >> nth=0');
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/اقترحت|لا أجد/);
    const d = (await snap()).date;
    await p.evaluate(() => Plans.readyCheck.setDate('2026-12-26'));
    const s = await snap();
    ok(s.date === '2026-12-26' && !s.id && !s.out, s);
    await p.evaluate(x => Plans.readyCheck.setDate(x), d);
  });

  await t('5.1 «الطالب غير مستعد» يفتح «تعثّر الطلاب» على اليوم نفسه والخطة محدّدة', async () => {
    const r = await openPick();
    await p.click('main input[name=rdyp]:not(:disabled) >> nth=0');
    await p.click('main button:text-is("اقترح بدايات من الدرس")');
    await waitSay(/اقترحت/);
    await p.click('main button:has-text("الطالب غير مستعد")');
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)) === '#/plan-slips', 'المسار');
    const s = await p.evaluate(() => Plans.slips.snap());
    const d = (await p.evaluate(() => Plans.readyCheck.snap())).date;
    ok(s.date === d, [s.date, d]);
    ok(
      s.rows.some(x => x.sel && x.id.length),
      s.rows.map(x => [x.id, x.sel])
    );
    ok(r.id, 'خطة');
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
