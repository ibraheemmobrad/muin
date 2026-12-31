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
/* التواريخ كما تراها الشاشة: للنسخة الخاصة تُحفظ في الخطة نفسها لا في الإسناد */
const vs = (p, id) => p.evaluate(i => JSON.parse(JSON.stringify(Plans.asg.view(i).sched || {})), id);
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
    ok((await p.evaluate(() => location.hash)).includes('plan-over'), await p.evaluate(() => location.hash));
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

  await t('11.1 أيام الدراسة تُحفظ، ولا يُسمح بإفراغها كلها', async () => {
    await hash(p, '#/asg/' + A.id);
    await p.waitForSelector('main legend:has-text("أيام الدراسة")', { timeout: 20000 });
    const cb = p.locator('main fieldset:has(legend:text-is("أيام الدراسة")) input[type=checkbox]');
    ok((await cb.count()) === 7, 'سبعة أيام');
    const before = (await vs(p, A.id)).days || [0, 1, 2, 3, 4];
    const off = before.includes(1) ? 1 : 2;
    await cb.nth(off).click();
    await p.waitForTimeout(600);
    const after = (await vs(p, A.id)).days;
    ok(Array.isArray(after) && after.includes(off) !== before.includes(off), JSON.stringify([before, after]));
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    await p.waitForSelector('main legend:has-text("أيام الدراسة")', { timeout: 20000 });
    ok(JSON.stringify((await vs(p, A.id)).days) === JSON.stringify(after), 'لم تبق بعد إعادة الفتح');
    /* إفراغ كل الأيام ممنوع */
    await p.evaluate(id => Plans.asg.sched(id, s => void (s.days = [3])), A.id);
    await hash(p, '#/studs');
    await hash(p, '#/asg/' + A.id);
    await p.waitForSelector('main legend:has-text("أيام الدراسة")', { timeout: 20000 });
    const boxes = p.locator('main fieldset:has(legend:text-is("أيام الدراسة")) input[type=checkbox]');
    await p.waitForFunction(
      () => [...document.querySelectorAll('main fieldset input[type=checkbox]')].filter(x => x.checked).length === 1,
      null,
      { timeout: 10000 }
    );
    await boxes.nth(3).click();
    await p.waitForTimeout(500);
    ok(JSON.stringify((await vs(p, A.id)).days) === '[3]', 'أُفرغت الأيام');
    await p.evaluate((id, d) => Plans.asg.sched(id, s => void (s.days = d)), A.id, before).catch(() => {});
  });

  await t('12.1 غياب الخطة يُضاف ويُحذف، وغياب بلا تاريخ يُرفض', async () => {
    await hash(p, '#/asg/' + A.id);
    const n0 = ((await vs(p, A.id)).offL || []).length;
    await p.waitForSelector('#as-of', { timeout: 20000 });
    await p.click('button:has-text("أضف الغياب أو الإجازة")');
    await p.waitForTimeout(400);
    ok(((await vs(p, A.id)).offL || []).length === n0, 'أُضيف غياب بلا تاريخ');
    const d0 = (await vs(p, A.id)).start;
    await p.fill('#as-of', d0);
    await p.click('button:has-text("أضف الغياب أو الإجازة")');
    await p.waitForTimeout(700);
    const L = (await vs(p, A.id)).offL || [];
    ok(L.length === n0 + 1 && L.at(-1).f === d0, JSON.stringify(L));
    await p.locator('button[aria-label^="احذف:"]').last().click();
    await p.waitForTimeout(700);
    ok(((await vs(p, A.id)).offL || []).length === n0, 'لم يُحذف');
  });

  await t('13.1 البدء من درس بعد أول الخطة يُحفظ ويرجع لأول الخطة', async () => {
    await hash(p, '#/asg/' + A.id);
    await p.waitForSelector('#as-fr', { timeout: 20000 });
    const opts = await p.locator('#as-fr option').count();
    ok(opts > 2, 'خيارات البدء قليلة: ' + opts);
    await p.selectOption('#as-fr', { index: 2 });
    await p.waitForTimeout(700);
    const s1 = await vs(p, A.id);
    ok(s1.from > 0, JSON.stringify(s1));
    await p.selectOption('#as-fr', { index: 0 });
    await p.waitForTimeout(700);
    ok(!((await vs(p, A.id)).from > 0), 'لم يرجع لأول الخطة');
  });

  await t('14.1 ملف الطالب: خططه مقسومة بحسب الحال، وفي العنوان عددها', async () => {
    await hash(p, '#/stud/' + A.sid);
    await p.waitForSelector(
      'main section[aria-label="الخطط الجارية"], main section[aria-label="القادمة"], main section[aria-label="المنتهية"]',
      { timeout: 20000 }
    );
    const secs = await p.$$eval('main section[aria-label]', a =>
      a.map(x => [x.getAttribute('aria-label'), x.querySelectorAll('a.row').length])
    );
    const plans = secs.filter(x => ['الخطط الجارية', 'القادمة', 'المنتهية', 'خطط لم أجدها'].includes(x[0]));
    const n = await p.evaluate(sid => Studs.d.asg.filter(a => a.sid === sid).length, A.sid);
    ok(plans.reduce((t, x) => t + x[1], 0) === n, JSON.stringify([plans, n]));
    ok(
      plans.every(x => x[1] > 0),
      'قسم فارغ ظاهر: ' + JSON.stringify(plans)
    );
    ok((await p.textContent('main')).includes('له '), 'لا سطر ملخص');
  });

  await t('15.1 «في الأقسام الأخرى»: يضيفه للسرد من ملفه ويفتح مجلسه ثم يُحذف', async () => {
    const sid = await p.evaluate(() => {
      Studs.S.change(d => {
        d.list.push({ id: 'sx15', name: 'طالب اختبار الأقسام', grp: '' });
      }, 'الطلاب');
      return 'sx15';
    });
    await hash(p, '#/stud/' + sid);
    await p.click('button[role=tab]:text-is("بياناته")');
    const card = p.locator('main section[aria-label="في الأقسام الأخرى"]');
    await card.waitFor({ timeout: 20000 });
    ok((await card.textContent()).includes('ليس في مجالس السرد'), 'يظهر في السرد وهو ليس فيه');
    await card.locator('button:has-text("أضفه إلى مجالس السرد")').click();
    await p.waitForTimeout(900);
    ok((await p.evaluate(() => location.hash)).includes('/sard-s/'), await p.evaluate(() => location.hash));
    await hash(p, '#/stud/' + sid);
    await p.click('button[role=tab]:text-is("بياناته")');
    await card.waitFor({ timeout: 20000 });
    ok(await card.locator('a.row').count(), 'لا صف لمجلسه');
    await p.evaluate(x => Sard.S.remove(Sard.d.students.find(s => s.sid === x).id), sid);
    await p.evaluate(x => Studs.S.change(d => void (d.list = d.list.filter(s => s.id !== x)), 'الطلاب'), sid);
  });

  await t('16.1 حذف الطالب نهائيًا: الإلغاء يُبقيه، والتأكيد يحذفه وإسناداته', async () => {
    const sid = await p.evaluate(() => {
      Studs.S.change(d => {
        d.list.push({ id: 'sx16', name: 'طالب للحذف', grp: '' });
      }, 'الطلاب');
      return 'sx16';
    });
    await hash(p, '#/stud/' + sid);
    await p.click('button[role=tab]:text-is("بياناته")');
    await p.click('button:has-text("احذف الطالب نهائيًا")');
    await p.waitForSelector('.acts');
    await p.click('.acts button.soft');
    await p.waitForTimeout(400);
    ok(await p.evaluate(x => !!Studs.d.list.find(s => s.id === x), sid), 'حُذف عند الإلغاء');
    await p.click('button:has-text("احذف الطالب نهائيًا")');
    await p.waitForSelector('.acts');
    await yes(p);
    await p.waitForTimeout(900);
    ok(await p.evaluate(x => !Studs.d.list.find(s => s.id === x), sid), 'لم يُحذف');
    ok(!(await p.evaluate(() => location.hash)).includes('/stud/sx16'), 'بقي في شاشة الطالب المحذوف');
  });

  await t('17.1 صفحة الطلاب تبويبات: الطلاب والسرد والمجموعات والتعثر والغيابات، ويبقى كل مسار قديم', async () => {
    await hash(p, '#/studs');
    const names = await p.$$eval('[role=tablist][aria-label="أقسام الطلاب"] button[role=tab]', a =>
      a.map(x => x.textContent)
    );
    ok(
      JSON.stringify(names) === JSON.stringify(['الطلاب', 'مجالس السرد', 'المجموعات', 'التعثر والغيابات']),
      JSON.stringify(names)
    );
    await p.click('button[role=tab]:text-is("المجموعات")');
    await p.waitForTimeout(400);
    ok(await p.locator('main #g-n').count(), 'نموذج المجموعات ليس في التبويب');
    ok((await p.evaluate(() => location.hash)).endsWith('/studs/groups'), 'المسار لا يتبع التبويب');
    await p.click('button[role=tab]:text-is("التعثر والغيابات")');
    await p.waitForTimeout(400);
    ok(await p.locator('main a.btn:has-text("سجّل الحضور والغياب")').count(), 'زر الحضور غائب');
    await p.click('button[role=tab]:text-is("الطلاب")');
    await p.waitForTimeout(300);
    ok(await p.locator('main a.row[href*="stud/"]').count(), 'قائمة الطلاب غائبة');
    /* فتح الرابط المباشر للتبويب وإعادة التحميل */
    await hash(p, '#/studs/sard');
    await p.reload();
    await p.waitForSelector('body[data-ready]');
    ok(
      (await p.getAttribute('button[role=tab]:text-is("مجالس السرد")', 'aria-selected')) === 'true',
      'التبويب لا يبقى بعد إعادة الفتح'
    );
    /* المسارات القديمة تعمل */
    for (const h of ['#/sard', '#/groups', '#/att-miss']) {
      await hash(p, h);
      ok((await p.textContent('#screen-title')).length > 2, h);
    }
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
