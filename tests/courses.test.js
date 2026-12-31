// «المقررات» والإسناد: على بيانات معلّم حقيقي مسجَّلة (خطط وطلاب وإسنادات).
// يتأكد أن الشجرة تُعرض، والفروع تُضاف وتُعاد تسميتها وتُحذف بتأكيد دون أن تضيع خطة،
// وأن دروس الخطة تُعرض، وأن الإسناد من المقررات ومن ملف الطالب يحفظ ويبقى بعد إعادة الفتح.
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
const rows = p => p.$$eval('main a.row .t', a => a.map(x => x.textContent.trim()));
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const info = () =>
    p.evaluate(() => ({
      plans: Curr.plans(),
      studs: Studs.all().list.map(s => ({ id: s.id, name: s.name })),
      asg: Studs.d.asg.length,
      root: Curr.d.root.length
    }));

  await t('1.1 تبويب المقررات في الشريط السفلي ويفتح الشجرة بعنوانها', async () => {
    const tabs = await p.$$eval('nav.nav a', a => a.map(x => x.textContent.trim()));
    ok(tabs.includes('المقررات'), tabs);
    await p.click('nav.nav a:has-text("المقررات")');
    await p.waitForTimeout(300);
    ok((await title(p)).includes('المقررات'), await title(p));
    ok((await rows(p)).length > 0, 'القائمة فارغة');
  });

  await t('1.2 كل خطة في الشجرة لها صف، وعددها يطابق ما في المناهج', async () => {
    const I = await info();
    const seen = new Set();
    const walk = async path => {
      await hash(p, path);
      const links = await p.$$eval('main a.row', a => a.map(x => [x.getAttribute('href'), x.textContent.trim()]));
      for (const [h, tx] of links) {
        if (/#\/plan\//.test(h)) seen.add(h.split('/').pop());
        else if (/#\/courses\//.test(h) && !seen.has(h)) {
          seen.add(h);
          await walk(h);
        }
      }
    };
    await walk('#/courses');
    const got = [...seen].filter(x => !x.startsWith('#')).length;
    ok(got === I.plans.length, 'صفوف الخطط ' + got + ' مقابل ' + I.plans.length);
  });

  await t('1.3 فرع جديد يُحفظ ويبقى بعد إعادة الفتح، ولا تضيع خطة', async () => {
    const before = (await info()).plans.length;
    await hash(p, '#/courses');
    await p.click('button:has-text("فرع جديد")');
    await p.fill('#fn', 'فرع التجربة');
    await p.click('dialog[open] button[type=submit]');
    await p.waitForTimeout(400);
    ok((await rows(p)).includes('فرع التجربة'), await rows(p));
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await hash(p, '#/courses');
    ok((await rows(p)).includes('فرع التجربة'), 'ضاع الفرع بعد إعادة الفتح');
    ok((await info()).plans.length === before, 'تغيّر عدد الخطط');
  });

  await t('1.4 تغيير اسم الفرع، ثم حذفه بتأكيد (الإلغاء لا يغيّر شيئًا)', async () => {
    await hash(p, '#/courses');
    await p.click('main a.row:has-text("فرع التجربة")');
    await p.waitForTimeout(300);
    await p.click('button:has-text("غيّر اسم الفرع")');
    await p.fill('#rn', 'فرع معدّل');
    await p.click('dialog[open] button[type=submit]');
    await p.waitForTimeout(400);
    ok((await title(p)).includes('فرع معدّل'), await title(p));
    await p.click('button:has-text("احذف الفرع")');
    await p.waitForTimeout(300);
    await p.click('.acts button.soft');
    await p.waitForTimeout(300);
    ok((await title(p)).includes('فرع معدّل'), 'حُذف رغم الإلغاء');
    const before = (await info()).plans.length;
    await p.click('button:has-text("احذف الفرع")');
    await p.waitForTimeout(300);
    await p.click('.acts button:not(.soft)');
    await p.waitForTimeout(500);
    ok(!(await rows(p)).includes('فرع معدّل'), 'بقي الفرع بعد الحذف');
    ok((await info()).plans.length === before, 'ضاعت خطة بحذف فرع');
  });

  await t('2.1 صفحة الخطة تعرض دروسها ومن أُسندت إليه', async () => {
    const I = await info();
    const pid = (await p.evaluate(() => Studs.d.asg.find(a => a.pid && !a.rolled)?.pid)) || I.plans[0].id;
    await hash(p, '#/plan/' + pid);
    await p.waitForFunction(() => document.querySelectorAll('main ol.plain li').length > 0, null, { timeout: 15000 });
    const n = await p.$$eval('main ol.plain li', a => a.length);
    ok(n > 0, 'لا دروس');
    ok((await p.textContent('main')).includes('مسندة إلى'), 'لا قسم الإسناد');
  });

  await t('3.1 الإسناد من المقررات: يحفظ لطالب بتاريخ وأيام، ويبقى بعد إعادة الفتح', async () => {
    const I = await info();
    const pid = I.plans[0].id;
    const sid = I.studs[0].id;
    const mine = () => p.evaluate(([s, q]) => Studs.d.asg.filter(a => a.sid === s && a.pid === q).length, [sid, pid]);
    const b = await mine();
    await hash(p, '#/assign/' + pid + '/-');
    await p.waitForSelector('#st', { timeout: 15000 });
    await p.check('label:has-text("' + I.studs[0].name + '") input');
    await p.fill('#st', '2027-02-07');
    await p.click('button[type=submit]');
    await p.waitForTimeout(600);
    ok((await mine()) === b + (process.env.SABOTAGE ? 2 : 1), 'لم يُحفظ الإسناد');
    const a = await p.evaluate(([s, q]) => Studs.d.asg.filter(x => x.sid === s && x.pid === q).pop().sched, [sid, pid]);
    ok(a.start === '2027-02-07', a);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok((await mine()) === b + 1, 'ضاع بعد إعادة الفتح');
  });

  await t('3.2 الإسناد من ملف الطالب: يختار الخطة، وبلا اختيار يُعلَن الفشل ولا يُحفظ شيء', async () => {
    const I = await info();
    const sid = I.studs[1].id;
    const b = await p.evaluate(() => Studs.d.asg.length);
    await hash(p, '#/assign/-/' + sid);
    await p.waitForSelector('input[name=plan]');
    await p.click('button[type=submit]');
    await p.waitForTimeout(500);
    ok((await p.textContent('#status')).includes('اختر الخطة'), await p.textContent('#status'));
    ok((await p.evaluate(() => Studs.d.asg.length)) === b, 'حُفظ بلا اختيار');
    await p.check('input[name=plan] >> nth=1');
    await p.waitForSelector('#st');
    await p.click('button[type=submit]');
    await p.waitForTimeout(600);
    ok((await p.evaluate(() => Studs.d.asg.length)) === b + 1, 'لم يُحفظ');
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
