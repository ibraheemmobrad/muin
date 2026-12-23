/* فتح التطبيق ببيانات تجريبية ودخول أي شاشة، لأدوات الوصول. حين تتغير البنية يُغيَّر هذا الملف وحده. */
'use strict';
const path = require('path');
const { chromium } = require('playwright');
const { LIVE } = require('./tree');

async function open({ file, w = 390, h = 844, dark = false, reduced = false, forced = false, seedIt = true } = {}) {
  const url = file
    ? /^[a-z]+:/.test(file)
      ? file
      : 'file://' + path.resolve(file)
    : 'file://' + path.resolve(__dirname, '../../dist/index.html');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    forcedColors: forced ? 'active' : 'none'
  });
  await ctx.addInitScript(LIVE);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.route(
    u => !['file:', 'data:', 'blob:'].includes(u.protocol) && !['127.0.0.1', 'localhost'].includes(u.hostname),
    r => r.abort()
  );
  await page.goto(url);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  const S = seedIt ? await seed(page) : null;
  if (S) {
    /* فرع في المناهج: من زره، لأن حفظه في الواجهة نفسها */
    await page.evaluate(() => App.go('p-list'));
    await page.waitForTimeout(150);
    await page.click('#c-newF');
    await page.waitForTimeout(200);
    S.fid = await page.evaluate(() => Object.keys(Curr.d.f).pop());
    await page.evaluate(() => App.go('s-home'));
  }
  await page.waitForTimeout(500);
  return { browser, page, S };
}

/** ٣ طلاب، وخطتان (إحداهما بلا تاريخ)، ومجلس سرد، وكتاب، وتصميم، واختبار، ومقرأة: بيانات density.test.js نفسها */
const seed = p =>
  p.evaluate(async () => {
    await PlanCore.init();
    const ids = [];
    for (const [por, n, start] of [
      ['الحزب ٦٠', 10, 'auto'],
      ['الحزب ٥٩', 8, '']
    ]) {
      await Plans.create({ type: 'split', portion: por, n, extra: 'end', snap: false, rev: false, ms: 'auto' });
      const P = Plans.plan;
      if (start) P.sched = { start: Plans.asg.today(), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
      Plans.save();
      ids.push(P.id);
    }
    Studs.S.change(d => {
      Studs.M.addStuds(d, ['أحمد علي', 'محمد سعد', 'خالد عمر'], Studs.M.addGroup(d, 'المجموعة أ'));
    });
    const sid = n => Studs.byName(n).id,
      t = Plans.asg.today();
    let a1 = '';
    Studs.S.change(d => {
      const mk = (n, pid, start) =>
        Studs.M.addAsg(d, {
          sid: sid(n),
          pid,
          name: 'خطة',
          sched: { start, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
        });
      a1 = mk('أحمد علي', ids[0], t).id;
      mk('محمد سعد', ids[1], '');
    });
    for (const n of ['أحمد علي', 'محمد سعد', 'خالد عمر'])
      Sard.S.add({ name: n, level: '٣', cur: 'م', est: '', sid: sid(n) });
    const a = Sard.d.students;
    Sard.S.update(a[0].id, { date: Sard.M.today(), time: '16:00' });
    Books.create('quran');
    const bid = Books.cur.id,
      lid = Books.cur.units[0].lessons[0].id;
    await Designs.create('certificate');
    const did = Designs.cur.id;
    await Exams.create('اختبار الحزب ٥٣، ٥ أسئلة');
    const eid = Exams.exam.id;
    const M = Maqraa.S;
    M.addGroup();
    M.addMembers(['أحمد', 'سالم', 'خالد', 'عمر']);
    M.addFam('سالم');
    return { ids, sid1: sid('أحمد علي'), a1, r1: a[0].id, bid, lid, did, eid, gid: Maqraa.d.groups[0].id };
  });

const enter = (p, id, S) =>
  p.evaluate(
    ([id, S]) => {
      const pre = id.split('-')[0];
      if (S) {
        if (pre === 'p' && !['p-list', 'p-new', 'p-quick'].includes(id)) Plans.open(S.ids[0]);
        if (pre === 'r' && !['r-list', 'r-add'].includes(id)) Sard.open(S.r1);
        if (pre === 'b' && id !== 'b-list') {
          Books.open(S.bid);
          if (id === 'b-lesson') Books.openLesson(S.lid);
        }
        if (pre === 'd' && id !== 'd-list') Designs.open(S.did);
        if (pre === 'e' && !['e-list', 'e-new'].includes(id)) Exams.open(S.eid);
        if (id === 'c-branch') return Curr.show(S.fid);
        if (id === 'u-stud') return Studs.showStud(S.sid1);
        if (id === 'u-plan') return Studs.showPlan(S.ids[0]);
        if (id === 'u-asg' || id === 'u-off') Studs.S.st.aid = S.a1;
        if (id === 'u-new') Studs.S.st.nw = { pid: S.ids[0], sids: [S.sid1], multi: false, from: '' };
        if (id === 'q-card') Maqraa.S.st.card = { kind: 'pair', g: S.gid, u: 0, f: '' };
      }
      App.go(id);
    },
    [id, S]
  );
const screens = p => p.evaluate(() => [...document.querySelectorAll('section.screen')].map(e => e.id));

module.exports = { open, seed, enter, screens };
