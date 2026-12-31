// شاشة إسناد الطالب: بداية الخطة وآخر موعد وتوزيع الدروس عليه والنسخة الخاصة وفتح التعديل والإزالة،
// على بيانات معلّم حقيقية.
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
const hash = (p, h) => p.evaluate(x => (location.hash = x), h).then(() => p.waitForTimeout(900));
const asg = (p, id) => p.evaluate(i => JSON.parse(JSON.stringify(Studs.d.asg.find(a => a.id === i) || null)), id);
const yes = p => p.click('.acts button:not(.soft)');
(async () => {
  const browser = await chromium.launch();
  const { ctx, page: p } = await T.open(browser, 'd-2026-12-23');
  const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.waitForSelector('#screen-title');
  const A = await p.evaluate(() => {
    const a = Studs.d.asg.find(x => x.pid && !x.own && x.sched && x.sched.start);
    return { id: a.id, sid: a.sid, pid: a.pid };
  });
  await p.waitForFunction(() => Plans.metas().length > 0, null, { timeout: 30000 });

  await t('1.1 خطط ملف الطالب تفتح شاشة الإسناد وفيها اسم الخطة وبدايتها', async () => {
    await hash(p, '#/stud/' + A.sid);
    await p.click('main a.row, main button.row >> nth=0');
    await p.waitForTimeout(700);
    ok((await p.evaluate(() => location.hash)).includes('/asg/'), await p.evaluate(() => location.hash));
    ok((await p.inputValue('#as-st')).length === 10, 'لا تاريخ بدء');
  });

  await t('2.1 تغيير تاريخ أول درس يُحفظ ويبقى بعد إعادة الفتح', async () => {
    await hash(p, '#/asg/' + A.id);
    const before = (await asg(p, A.id)).sched.start;
    const d = new Date(before + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 14);
    const to = d.toISOString().slice(0, 10);
    await p.fill('#as-st', to);
    await p.click('button:has-text("احفظ البداية")');
    await p.waitForTimeout(800);
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    const after = (await asg(p, A.id)).sched.start;
    ok(after >= to && after !== before, before + ' → ' + after + ' (طُلب ' + to + ')');
    if (process.env.SABOTAGE) ok(false, 'تخريب متعمّد');
  });

  await t('3.1 آخر موعد يُحفظ، وزر التوزيع حتى الموعد يعلن نتيجة', async () => {
    await hash(p, '#/asg/' + A.id);
    const st = (await asg(p, A.id)).sched.start;
    const d = new Date(st + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 60);
    const to = d.toISOString().slice(0, 10);
    await p.fill('#as-de', to);
    await p.click('button:has-text("احفظ آخر موعد")');
    await p.waitForTimeout(600);
    ok((await asg(p, A.id)).dead === to, 'لم يُحفظ');
    await p.click('button:has-text("وزّع دروسه")');
    await p.waitForTimeout(900);
    ok((await p.textContent('#status')).trim().length > 5, 'لا إعلان');
  });

  await t('4.1 نسخة خاصة ثم العودة كبقية الطلاب بتأكيد', async () => {
    const id = await p.evaluate(
      a =>
        Studs.addAsgs([
          { sid: a.sid, pid: a.pid, name: 'للنسخة', sched: { start: '2027-02-07', days: [0, 1, 2, 3, 4] } }
        ]) && Studs.d.asg.at(-1).id,
      A
    );
    await hash(p, '#/asg/' + id);
    ok(!(await asg(p, id)).own, 'بدأت خاصة');
    await p.click('main button.row:has-text("اجعلها نسخة خاصة")');
    await p.waitForTimeout(900);
    ok((await asg(p, id)).own, 'لم تصر نسخة خاصة');
    await p.click('main button.row:has-text("اجعله كبقية الطلاب")');
    await p.waitForTimeout(500);
    await p.click('.acts button.soft');
    await p.waitForTimeout(500);
    ok((await asg(p, id)).own, 'الإلغاء غيّر شيئًا');
    await p.click('main button.row:has-text("اجعله كبقية الطلاب")');
    await p.waitForTimeout(500);
    await yes(p);
    await p.waitForTimeout(900);
    ok(!(await asg(p, id)).own, 'لم يرجع');
  });

  await t('5.1 «افتح خطته للتعديل» يفتح محرر الخطة', async () => {
    await hash(p, '#/asg/' + A.id);
    await p.click('button:has-text("افتح خطته للتعديل")');
    await p.waitForTimeout(1500);
    ok((await p.evaluate(() => location.hash)).includes('p-hub'), await p.evaluate(() => location.hash));
  });

  await t('6.1 إزالة الخطة من الطالب بتأكيد، وإلغاء التأكيد لا يزيل', async () => {
    const id = await p.evaluate(
      a =>
        Studs.addAsgs([
          { sid: a.sid, pid: a.pid, name: 'للإزالة', sched: { start: '2027-01-10', days: [0, 1, 2, 3, 4] } }
        ]) && Studs.d.asg.at(-1).id,
      A
    );
    const n = await p.evaluate(() => Studs.d.asg.length);
    await hash(p, '#/asg/' + id);
    await p.click('button:has-text("أزل هذه الخطة")');
    await p.waitForTimeout(400);
    await p.click('.acts button.soft');
    await p.waitForTimeout(400);
    ok((await p.evaluate(() => Studs.d.asg.length)) === n, 'الإلغاء أزال');
    await p.click('button:has-text("أزل هذه الخطة")');
    await p.waitForTimeout(400);
    await yes(p);
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => Studs.d.asg.length)) === n - 1, 'لم تُزَل');
  });

  await t('7.1 مجموعة جديدة وضمّ طالب إليها وحذفها دون حذف أحد', async () => {
    const n0 = await p.evaluate(() => Studs.d.list.length);
    await hash(p, '#/groups');
    await p.fill('#g-n', 'مجموعة التجربة');
    await p.click('button:has-text("أضف المجموعة")');
    await p.waitForTimeout(700);
    const g = await p.evaluate(() => Studs.d.groups.find(x => x.name === 'مجموعة التجربة')?.id);
    ok(g, 'لم تُحفظ المجموعة');
    await p.click('input[aria-label$="في مجموعة التجربة"] >> nth=0');
    await p.waitForTimeout(700);
    ok((await p.evaluate(x => Studs.d.list.filter(s => s.grp === x).length, g)) === 1, 'لم يُضَم الطالب');
    await p.click('li.card:has-text("مجموعة التجربة") button:has-text("احذف المجموعة")');
    await p.waitForTimeout(400);
    await yes(p);
    await p.waitForTimeout(800);
    ok(!(await p.evaluate(() => Studs.d.groups.some(x => x.name === 'مجموعة التجربة'))), 'بقيت المجموعة');
    ok((await p.evaluate(() => Studs.d.list.length)) === n0, 'حُذف طالب');
    ok(
      !(await p.evaluate(() => Studs.d.list.some(s => s.grp && !Studs.d.groups.some(x => x.id === s.grp)))),
      'مجموعة يتيمة'
    );
  });

  await t('8.1 الحذف النهائي للمؤرشف بتأكيد، والإلغاء لا يحذف', async () => {
    const sid = await p.evaluate(() => Studs.d.list[0].id);
    await p.evaluate(x => Studs.archive(x), sid);
    await hash(p, '#/studs');
    const has = () => p.evaluate(x => Studs.d.arch.some(a => a.s.id === x), sid);
    ok(await has(), 'لم يُؤرشف');
    await p.click('button:has-text("احذفه نهائيًا") >> nth=0');
    await p.waitForTimeout(400);
    await p.click('.acts button.soft');
    await p.waitForTimeout(500);
    ok(await has(), 'الإلغاء حذف');
    await p.click('button:has-text("احذفه نهائيًا") >> nth=0');
    await p.waitForTimeout(400);
    await yes(p);
    await p.waitForTimeout(900);
    ok(!(await has()), 'لم يُحذف');
  });

  await t('10.1 شاشة اليوم تعرض من يحتاج خطة، وتفتح إسنادها له', async () => {
    const sid = await p.evaluate(() => {
      Studs.S.change(d => {
        d.list.push({ id: 'snew1', name: 'طالب بلا خطة', grp: '' });
      }, 'الطلاب');
      return 'snew1';
    });
    const need = await p.evaluate(() => Studs.needs().map(n => n.sid));
    ok(need.includes(sid), 'لم يُحسب ضمن من يحتاج خطة: ' + need.join());
    await hash(p, '#/today');
    const card = p.locator('section[aria-label="يحتاجون خطة"]');
    await card.waitFor({ timeout: 15000 });
    ok((await card.locator('a.row').count()) === Math.min(5, need.length), 'عدد الصفوف لا يوافق');
    await card.locator('a.row').first().click();
    await p.waitForTimeout(700);
    const h = await p.evaluate(() => location.hash);
    ok(h.includes('/assign/') && h.endsWith('/' + need[0]), h + ' ' + need[0]);
    await p.evaluate(x => Studs.S.change(d => void (d.list = d.list.filter(s => s.id !== x)), 'الطلاب'), sid);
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
