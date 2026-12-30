// اختبارات أرشفة الطالب: يختفي من القوائم ويبقى تاريخه، ويُعاد بزر، ويُحذف نهائيًا من الأرشيف بتأكيد.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/archive.test.js
const { chromium } = require('playwright');
const fs = require('fs');
const { FILE, external, sure } = require('./lib');
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String(e.message || e).slice(0, 500)]);
  }
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) p.errors.push(m.text());
  });
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
const close = p => p.context().close();
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const W = (p, ms = 400) => p.waitForTimeout(ms);
async function said(p, re, ms = 10000) {
  try {
    const h = await p.waitForFunction(
      src => {
        const t = document.getElementById('status').textContent;
        return new RegExp(src).test(t) && t;
      },
      re.source,
      { timeout: ms }
    );
    return await h.jsonValue();
  } catch (e) {
    throw new Error('لم يُعلَن ' + re + ' — المعلَن: «' + (await p.textContent('#status')) + '»');
  }
}
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
async function reopen(p) {
  await p.evaluate(() => Store.flush());
  await p.reload();
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await W(p, 600);
}
/** أحمد وسالم، لأحمد خطة مسندة وغياب ومجلس سرد وعضوية مقرأة */
async function setup(p) {
  return p.evaluate(async () => {
    await PlanCore.init();
    await Plans.create({ type: 'split', portion: 'الحزب ٥٩', n: 8, extra: 'end', snap: false, rev: false, ms: 'auto' });
    const P = Plans.plan;
    P.sched = { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
    Plans.save();
    const ids = Studs.ensure(['أحمد', 'سالم']);
    Studs.S.change(d =>
      Studs.M.addAsg(d, {
        sid: ids['أحمد'],
        pid: P.id,
        name: P.name,
        sched: { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
      })
    );
    Studs.att.mark([[Plans.asg.today(), ids['أحمد']]], 'a');
    Sard.S.add({ name: 'أحمد', level: '٨', cur: 'الملك إلى الناس', est: '', sid: ids['أحمد'] });
    Maqraa.S.addGroup();
    Maqraa.S.addMembers(['أحمد', 'سالم']);
    await Store.flush();
    return { ids, asg: Studs.d.asg.map(a => a.id) };
  });
}
const archiveUi = async (p, sid) => {
  await p.evaluate(id => Studs.showStud(id), sid);
  await W(p);
  await hush(p);
  await p.evaluate(() => document.getElementById('u-sttD')?.click());
  await p.click('#u-sarch');
  const t = await sure(p);
  return t;
};

(async () => {
  browser = await chromium.launch();

  await T('1.1 الأرشفة: يخرج من القائمة وإسناداته، وتبقى كلها في الأرشيف', async () => {
    const p = await page();
    const S = await setup(p);
    const q = await archiveUi(p, S.ids['أحمد']);
    ok(/أحمد/.test(q) && /المؤرشفون/.test(q) && /يعيده|تعيده|أعده/.test(q), 'نص التأكيد يقول ما يبقى وكيف يعود: ' + q);
    await said(p, /^أرشفتُ أحمد\./);
    const r = await p.evaluate(
      a => ({
        list: Studs.d.list.map(s => s.name),
        asg: Studs.d.asg.length,
        arch: Studs.archived().map(x => [x.id, x.name]),
        cur: App.current(),
        has: Studs.isArchived(a)
      }),
      S.ids['أحمد']
    );
    eq(r.list, ['سالم']);
    eq(r.asg, 0);
    eq(r.arch, [[S.ids['أحمد'], 'أحمد']]);
    eq(r.cur, 'u-list');
    ok(r.has);
    noErr(p);
    await close(p);
  });

  await T('1.2 التاريخ يبقى: الحضور والسرد والمقرأة لا تُمسّ، والسرد لا يطلب إضافته من جديد', async () => {
    const p = await page();
    const S = await setup(p);
    await archiveUi(p, S.ids['أحمد']);
    await said(p, /^أرشفتُ/);
    const r = await p.evaluate(
      a => ({
        att: JSON.stringify(Studs.att.att()).includes(a),
        sard: Sard.d.students.filter(x => x.sid === a).length,
        maq: Maqraa.d.groups[0].members.filter(m => m.sid === a).length,
        miss: Sard.S.missing().map(x => x.name)
      }),
      S.ids['أحمد']
    );
    ok(r.att, 'الحضور');
    eq(r.sard, 1, 'مجلس السرد');
    eq(r.maq, 1, 'عضوية المقرأة');
    eq(r.miss, [], 'لا يظهر في «ليسوا في قائمة الطلاب»');
    /* ولا يُنشأ طالب جديد بالاسم نفسه حين يضغط المعلّم «أضفهم» */
    await p.evaluate(() => Sard.S.addMissing());
    eq(await p.evaluate(() => Studs.d.list.map(s => s.name)), ['سالم']);
    noErr(p);
    await close(p);
  });

  await T('1.3 يبقى مؤرشفًا بعد إعادة الفتح', async () => {
    const p = await page();
    const S = await setup(p);
    await archiveUi(p, S.ids['أحمد']);
    await said(p, /^أرشفتُ/);
    await reopen(p);
    const r = await p.evaluate(() => ({
      list: Studs.d.list.map(s => s.name),
      arch: Studs.archived().map(x => x.name)
    }));
    eq(r, { list: ['سالم'], arch: ['أحمد'] });
    noErr(p);
    await close(p);
  });

  await T('1.4 قائمة الطلاب: قسم «المؤرشفون» بعدده، وزر «أعده» يرجعه برقمه وإسناداته', async () => {
    const p = await page();
    const S = await setup(p);
    await p.evaluate(() => App.go('u-list'));
    await W(p);
    ok(!/المؤرشفون/.test(await p.textContent('#scr-u-list, [id$="u-list"]')), 'لا قسم بلا مؤرشفين');
    await archiveUi(p, S.ids['أحمد']);
    await said(p, /^أرشفتُ/);
    await W(p);
    ok(/المؤرشفون \(١\)/.test(await p.evaluate(() => document.body.innerText)), 'عنوان القسم بعدده');
    await hush(p);
    await p.click('#u-rest-' + S.ids['أحمد']);
    await said(p, /^أعدتُ أحمد/);
    const r = await p.evaluate(() => ({
      list: Studs.d.list.map(s => [s.id, s.name]),
      asg: Studs.d.asg.map(a => a.id),
      arch: Studs.archived().length
    }));
    eq(r.list.find(x => x[1] === 'أحمد')[0], S.ids['أحمد'], 'الرقم نفسه');
    eq(r.asg, S.asg, 'الإسناد نفسه');
    eq(r.arch, 0);
    noErr(p);
    await close(p);
  });

  await T('1.5 الإعادة تُمنع إن صار في القائمة طالب بالاسم نفسه، ويبقى مؤرشفًا', async () => {
    const p = await page();
    const S = await setup(p);
    await archiveUi(p, S.ids['أحمد']);
    await said(p, /^أرشفتُ/);
    await p.evaluate(() => {
      Studs.ensure(['أحمد']);
    });
    await hush(p);
    const e = await p.evaluate(a => Studs.restore(a), S.ids['أحمد']);
    ok(/في القائمة طالب باسم أحمد/.test(e), e);
    eq(await p.evaluate(() => Studs.archived().length), 1);
    noErr(p);
    await close(p);
  });

  await T('1.6 الحذف النهائي من الأرشيف بتأكيد صريح', async () => {
    const p = await page();
    const S = await setup(p);
    await archiveUi(p, S.ids['أحمد']);
    await said(p, /^أرشفتُ/);
    await hush(p);
    await p.click('#u-adel-' + S.ids['أحمد']);
    const q = await sure(p);
    ok(/أحمد/.test(q) && /نهائيًا|لا يُعاد/.test(q), q);
    await said(p, /^حُذف أحمد نهائيًا\./);
    eq(await p.evaluate(() => Studs.archived().length), 0);
    noErr(p);
    await close(p);
  });

  await T('1.7 بيانات قديمة بلا قسم أرشيف تُفتح كما كانت', async () => {
    const p = await page();
    await p.evaluate(() => {
      Store.set(
        'muin-studs',
        JSON.stringify({ v: 1, list: [{ id: 'a1', name: 'خالد', grp: '', add: 0 }], groups: [], asg: [] })
      );
    });
    await reopen(p);
    eq(await p.evaluate(() => ({ l: Studs.d.list.map(s => s.name), a: Studs.archived().length })), {
      l: ['خالد'],
      a: 0
    });
    noErr(p);
    await close(p);
  });

  await T('1.8 زر «احذف الطالب» القديم يعمل كما كان (حذف كامل بتأكيد)', async () => {
    const p = await page();
    const S = await setup(p);
    await p.evaluate(id => Studs.showStud(id), S.ids['سالم']);
    await W(p);
    await hush(p);
    await p.evaluate(() => document.getElementById('u-sttD')?.click());
    await p.click('#u-sdel');
    await sure(p);
    await said(p, /^حُذف سالم\./);
    eq(await p.evaluate(() => [Studs.d.list.map(s => s.name), Studs.archived().length]), [['أحمد'], 0]);
    noErr(p);
    await close(p);
  });

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات أرشفة الطالب\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('archive'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
