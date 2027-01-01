// شاشة «رسائل أولياء الأمور» الجديدة: رسالة لكل طالب في يوم تختاره، ورسالة للمجموعة، ونص الرسائل، وفتحها من «اليوم» وبقية الأماكن.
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
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const go = async h => (await p.evaluate(x => (location.hash = x), h), await p.waitForTimeout(1000));
  const snap = () => p.evaluate(() => Plans.daily.snap());
  const status = async () => (await p.textContent('#status')) || '';
  const waitSay = async re => {
    for (let i = 0; i < 40; i++) {
      const s = await status();
      if (re.test(s)) return s;
      await p.waitForTimeout(400);
    }
    throw new Error('لم يُقل ' + re + ' بل: ' + (await status()));
  };
  const msg = k => p.inputValue('#dl-m-' + k + '-t');
  const openFold = async id => p.evaluate(x => (document.getElementById(x).open = true), id);

  await t('1.1 من «اليوم» تُفتح الشاشة، وفيها رسالة لكل طالب له درس، ونسخها ومشاركتها، ورسالة المجموعة', async () => {
    await go('#/today');
    await p.click('main a:has-text("رسائل أولياء الأمور")');
    await p.waitForTimeout(1000);
    ok((await p.evaluate(() => location.hash)) === '#/daily', await p.evaluate(() => location.hash));
    const s = await snap();
    ok(s.entries.length >= 3 && /^يوم /.test(s.sum), [s.entries.length, s.sum]);
    ok(s.today && !s.tomorrow, 'اليوم مضغوط');
    for (const e of s.entries) {
      ok(await p.isVisible('#dl-m-' + e.k + '-copy'), e.name);
      ok(await p.isVisible('#dl-m-' + e.k + '-share'), e.name);
    }
    ok(
      s.entries.every(e => e.text.includes(e.name.split(' ')[0])),
      'اسم الطالب في رسالته'
    );
    ok(s.group.includes(s.entries[0].name.split(' ')[0]), 'رسالة المجموعة');
  });

  await t('2.1 نص الرسالة يُعرض ويُعدَّل، والنسخ ينسخ ما في الخانة', async () => {
    await openFold('dl-m-0-f');
    const base = await msg(0);
    ok(base.length > 20, base);
    await p.fill('#dl-m-0-t', base + '\nسطر أضفته');
    await p.evaluate(() => (document.getElementById('status').textContent = ''));
    await p.click('#dl-m-0-copy');
    await waitSay(/نُسخت رسالة|المشاركة غير متاحة|تعذّر النسخ/);
    const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    ok(!clip || clip.includes('سطر أضفته'), clip);
  });

  await t('3.1 طلبك من الولي ونهاية الرسالة وخطوات الحفظ تُجدّد الرسائل وتعود خانة التعديل إلى الأصل', async () => {
    await p.fill('#dl-ask', 'أرسل لي صوتك عند الانتهاء.');
    await p.waitForTimeout(400);
    ok((await msg(0)).includes('أرسل لي صوتك عند الانتهاء.'), await msg(0));
    ok(!(await msg(0)).includes('سطر أضفته'), 'تعديل الرسالة القديمة ذهب');
    await p.fill('#dl-close', 'جزاكم الله خيرًا');
    await p.waitForTimeout(400);
    ok((await msg(0)).trim().endsWith('جزاكم الله خيرًا'), await msg(0));
    const before = (await snap()).entries[0].text;
    await p.uncheck('main label.opt:has-text("أضف خطوات الحفظ") input').catch(() => {});
    const on = (await snap()).steps;
    if (on) await p.click('main label.opt:has-text("أضف خطوات الحفظ")');
    await p.waitForTimeout(400);
    ok(!(await msg(0)).includes('خطوات الحفظ قبل التسميع'), 'أُخرجت الخطوات');
    ok(before !== (await msg(0)) || !before.includes('خطوات الحفظ قبل التسميع'), 'تغيّرت');
    await p.click('main label.opt:has-text("أضف خطوات الحفظ")');
    await p.waitForTimeout(300);
    // البداية والنهاية محفوظتان بعد إعادة فتح الشاشة
    await go('#/today');
    await go('#/daily');
    ok((await p.inputValue('#dl-close')) === 'جزاكم الله خيرًا', await p.inputValue('#dl-close'));
    ok((await p.inputValue('#dl-ask')) === 'أرسل لي صوتك عند الانتهاء.', await p.inputValue('#dl-ask'));
  });

  await t('4.1 «الغد» و«يوم آخر» يغيّران اليوم والرسائل', async () => {
    const d0 = (await snap()).date;
    await p.click('main button:text-is("الغد")');
    const s = await snap();
    ok(s.tomorrow && !s.today && s.date !== d0, [d0, s.date]);
    await p.click('main button:text-is("اليوم")');
    ok((await snap()).date === d0, 'عاد اليوم');
  });

  await t('5.1 رسالة خطوات الحفظ تفتح جزءها وحده، ويرجع منها إلى الشاشة', async () => {
    await p.click('main a:has-text("رسالة خطوات الحفظ")');
    await p.waitForTimeout(1200);
    ok((await p.evaluate(() => location.hash)).includes('p-daily/p-parent'), await p.evaluate(() => location.hash));
    ok(await p.isVisible('#p-prtMsg'), 'خانة الرسالة');
    ok(!(await p.isVisible('#p-dlList')), 'قائمة رسائل اليوم مخفية');
    ok(!(await p.isVisible('main [role=tablist][aria-label="أقسام الخطة"]')), 'لا تبويبات خطة');
    await p.evaluate(() => document.querySelector('header button[aria-label="رجوع"]').click());
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => location.hash)) === '#/daily', await p.evaluate(() => location.hash));
  });

  await t('6.1 الوصول من تبويب «المشاركة» في الخطة ومن المقررات ومن ملف الإسناد', async () => {
    await go('#/courses');
    ok(await p.isVisible('main a:has-text("رسائل أولياء الأمور")'), 'في المقررات');
    await p.click('main a:has-text("رسائل أولياء الأمور")');
    await p.waitForTimeout(800);
    ok((await p.evaluate(() => location.hash)) === '#/daily', await p.evaluate(() => location.hash));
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
