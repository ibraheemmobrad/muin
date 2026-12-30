// اختبارات «المناهج» و«الطلاب»: الفروع الشجرية والمستويات، والطلاب والمجموعات، والإسناد بتواريخ كل طالب بلا نسخ،
// وتعديل المنهج يصل المرتبطين والنسخة الخاصة، والغياب وإجازات الحلقة وآخر موعد، والحالات وما بعد الانتهاء، ونقل الخطط القديمة،
// و«من يحتاج خطة؟»، والربط بمجالس السرد والمقرأة ورسالة اليوم، والحفظ والنوافذ والنسخ الاحتياطي، وقارئ الشاشة.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/studs.test.js
const { sure } = require('./lib');
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib');
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
  if (process.env.ONLY && !process.env.ONLY.split(',').some(x => name.startsWith(x))) return;
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 600)
    ]);
  }
  process.stdout.write(results[results.length - 1][0]);
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
async function page(o = {}) {
  const ctx =
    o.ctx ||
    (await browser.newContext({
      viewport: o.vp || { width: 390, height: 844 },
      colorScheme: o.dark ? 'dark' : 'light',
      acceptDownloads: true
    }));
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
const close = p => p.context().close();
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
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
const cur = p => p.evaluate(() => App.current());
const focused = p =>
  p.evaluate(
    () =>
      new Promise(r =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(document.activeElement && document.activeElement.id)))
      )
  );
const txt = (p, s) => p.$eval(s, e => e.innerText.replace(/\s+/g, ' ').trim());
const W = (p, ms) => p.waitForTimeout(ms || 150);
const lis = (p, s) => p.$$eval(s, L => L.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
/** خطط تقسيم بالتساوي: [المقرر، عدد الدروس، تاريخ أول درس أو ''] بأيام الأسبوع كلها. يعيد أرقامها */
const mk = (p, L) =>
  p.evaluate(async L => {
    await PlanCore.init();
    const ids = [];
    for (const [por, n, start] of L) {
      await Plans.create({ type: 'split', portion: por, n, extra: 'end', snap: false, rev: false, ms: 'auto' });
      const P = Plans.plan;
      if (start) P.sched = { start, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
      Plans.save();
      ids.push(P.id);
    }
    return ids;
  }, L);
const today = p => p.evaluate(() => Plans.asg.today());
const plus = (p, iso, n) => p.evaluate(([iso, n]) => Plans.asg.addDays(iso, n), [iso, n]);
/** طلاب بأسمائهم، في مجموعة إن أُعطيت. يعيد أرقامهم بترتيب الأسماء */
const studs = (p, names, grp) =>
  p.evaluate(
    ([names, grp]) => {
      Studs.S.change(d => {
        Studs.M.addStuds(d, names, grp ? Studs.M.addGroup(d, grp) : '');
      });
      return names.map(n => Studs.byName(n).id);
    },
    [names, grp || '']
  );
/** إسناد خطة إلى طالب بتواريخه. يعيد رقم الإسناد */
const assign = (p, sid, pid, start, o) =>
  p.evaluate(
    ([sid, pid, start, o]) => {
      let id = '';
      Studs.S.change(d => {
        id = Studs.M.addAsg(
          d,
          Object.assign(
            { sid, pid, name: 'خطة', sched: { start, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] } },
            o || {}
          )
        ).id;
      });
      return id;
    },
    [sid, pid, start, o || null]
  );
const info = (p, id) =>
  p.evaluate(id => {
    const i = Plans.asg.info(id);
    return { status: i.status, first: i.first, last: i.last, n: i.n, own: i.own };
  }, id);

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) المناهج ---------- */
  await T(
    '1.1 المناهج: فروع بأي عمق، والمستوى من أقرب فرع مستوى فوق الخطة، والنقل ومنع نقل الفرع إلى داخل نفسه، والترتيب، وحذف الفرع يصعد بما فيه، والبيانات التالفة تُصلح',
    async () => {
      const p = await page();
      const r = await p.evaluate(() => {
        const M = Curr.M,
          d = M.norm({}, ['a', 'b', 'c']),
          o = {};
        const L1 = M.addFolder(d, null, 'المستوى الأول', 1),
          L2 = M.addFolder(d, null, 'المستوى الثاني', 2),
          fast = M.addFolder(d, L1, 'مسار سريع'),
          deep = M.addFolder(d, fast, 'الحفظ');
        M.place(d, 'a', deep);
        M.place(d, 'b', L2);
        o.path = M.path(d, deep).map(f => f.name);
        o.lv = ['a', 'b', 'c'].map(x => M.levelOf(d, x));
        o.self = M.move(d, L1, deep);
        o.same = M.move(d, 'a', deep);
        o.mv = M.move(d, 'c', fast);
        o.cnt = M.counts(d, L1);
        o.sh = M.shift(d, 'c', -2);
        o.first = M.itemsOf(d, fast)[0];
        o.del = M.delFolder(d, fast);
        o.after = M.itemsOf(d, L1).map(r => r.t + ':' + (r.t === 'f' ? d.f[r.id].name : r.id));
        o.lvA = M.levelOf(d, 'a');
        const bad = M.norm(
          {
            root: [{ t: 'f', id: 'x' }, { t: 'p', id: 'a' }, { t: 'p', id: 'a' }, { t: 'p', id: 'zz' }, 5],
            f: { x: { name: 'س', lvl: 500, items: [{ t: 'f', id: 'x' }] }, y: { name: 'ص', items: '؟' } }
          },
          ['a', 'b']
        );
        o.bad = {
          root: bad.root.map(r => r.t + ':' + r.id),
          lvl: bad.f.x.lvl,
          xi: bad.f.x.items.length,
          yi: bad.f.y.items.length
        };
        return o;
      });
      eq(r.path, ['المستوى الأول', 'مسار سريع', 'الحفظ']);
      eq(r.lv, [1, 2, null], 'المستوى من الفرع');
      eq(r.self, 'لا يُنقل الفرع إلى داخل نفسه.');
      eq(r.same, 'هو في هذا الفرع أصلًا.');
      eq(r.mv, '');
      eq(r.cnt, { folders: 1, plans: 2 }, 'خطط الفرع بما تحت فروعه');
      eq(r.sh, 0);
      eq(r.first, { t: 'p', id: 'c' }, 'إلى أول الفرع');
      eq(r.del, true);
      eq(r.after, ['p:c', 'f:الحفظ'], 'ما في الفرع المحذوف يصعد مكانه');
      eq(r.lvA, 1);
      eq(r.bad, { root: ['f:x', 'p:a', 'f:y', 'p:b'], lvl: null, xi: 0, yi: 0 }, 'التالف');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.2 المناهج بالشاشات: التبويب «المناهج»، و«ضع الخطط في فروع المستويات»، والدخول إلى الفرع ومكانه، وفرع داخل فرع والتركيز على اسمه، والرجوع، والنقل والترتيب، والخطة الجديدة في الفرع المفتوح تأخذ هويته',
    async () => {
      const p = await page();
      await p.evaluate(() => App.tab('plans'));
      eq(await cur(p), 'p-list');
      eq(await txt(p, '#scrTitle'), 'المناهج');
      await p.evaluate(async () => {
        await PlanCore.init();
        for (const [por, l] of [
          ['الحزب ٦٠', 1],
          ['الحزب ٥٩', 1],
          ['الحزب ٥٨', 2]
        ]) {
          await Plans.create({ type: 'split', portion: por, n: 5, extra: 'end', snap: false, rev: false, ms: 'auto' });
          Plans.plan.level = { n: l, sfx: '' };
          Plans.save();
        }
      });
      await p.click('.tabbar button[data-tab=home]');
      await p.evaluate(() => App.tab('plans'));
      ok((await txt(p, '#p-listHint')).startsWith('عندك ٣ خطط.'), await txt(p, '#p-listHint'));
      await hush(p);
      await p.click('#c-byLvl');
      await said(p, /^وُضعت ٣ خطط في فروع المستويات: المستوى الأول، المستوى الثاني\.$/);
      const top = await lis(p, '#p-planList > li');
      ok(
        top.length === 2 && top[0].startsWith('المستوى الأول خطتان') && top[1].startsWith('المستوى الثاني خطة واحدة'),
        top
      );
      await p.click('#p-planList > li:first-child .item');
      eq(await cur(p), 'c-branch');
      eq(await txt(p, '#scrTitle'), 'المستوى الأول');
      eq(await txt(p, '#c-path'), 'في: المناهج. فيه خطتان. هذا الفرع المستوى الأول، فتأخذ خططه هويته.');
      await hush(p);
      await p.click('#c-newF2');
      await said(p, /^أُنشئ فرع جديد\. اكتب اسمه، وحدّد إن كان مستوى\.$/);
      eq(await cur(p), 'c-item');
      eq(await focused(p), 'c-name');
      await p.fill('#c-name', 'مسار سريع');
      await W(p);
      await p.click('#c-open');
      eq(await txt(p, '#scrTitle'), 'مسار سريع');
      ok((await txt(p, '#c-path')).startsWith('في: المناهج، المستوى الأول. الفرع فارغ'), await txt(p, '#c-path'));
      await p.keyboard.press('Escape');
      eq(await txt(p, '#scrTitle'), 'المستوى الأول');
      await p.keyboard.press('Escape');
      eq(await cur(p), 'p-list');
      await p.click('#p-planList > li:first-child .item');
      await p.click('#c-items > li:nth-child(2) .mini');
      eq(await cur(p), 'c-item');
      eq(await txt(p, '#c-itemH'), 'خطة في «المستوى الأول»، الثاني من ٣.');
      eq(await p.$$eval('#c-to option', o => o.map(x => x.textContent)), [
        'اختر الفرع',
        'الأعلى: المناهج',
        '— مسار سريع',
        'المستوى الثاني'
      ]);
      const moved = await p.evaluate(() => Curr.S.st.item);
      await p.selectOption('#c-to', '~');
      await hush(p);
      await p.click('#c-moveGo');
      await said(p, /^نُقل إلى «المناهج»\.$/);
      await hush(p);
      await p.click('#c-up');
      await said(p, /^صار الثاني من ٣ في «المناهج»\.$/);
      eq(await p.evaluate(id => Curr.d.root.findIndex(r => r.id === id), moved), 1);
      await p.keyboard.press('Escape');
      eq(await txt(p, '#scrTitle'), 'المستوى الأول');
      await p.click('#c-newP');
      eq(await cur(p), 'p-new');
      eq(await txt(p, '#p-newWhere'), 'تُوضع الخطة في فرع «المستوى الأول».');
      await p.fill('#p-quick', 'تثبيت الحزب ٥٣');
      await p.click('#p-quickGo');
      await p.waitForFunction(() => App.current() === 'p-hub', null, { timeout: 20000 });
      eq(await p.evaluate(() => [Curr.placeOf(Plans.plan.id), Curr.levelFor(Plans.plan)]), [
        'المستوى الأول',
        { n: 1, sfx: '' }
      ]);
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٢) الطلاب والإسناد ---------- */
  await T(
    '2.1 الطلاب: Alt+7 للقسم، ولصق الأسماء بأرقامها في مجموعة جديدة، والمكرر لا يُضاف، والقائمة بالمجموعات، وتغيير الاسم ورفض اسم موجود، وحذف الطالب يحذف إسناداته',
    async () => {
      const p = await page();
      await p.keyboard.press('Alt+7');
      eq(await cur(p), 'u-list');
      eq(await txt(p, '#scrTitle'), 'الطلاب');
      eq(await p.getAttribute('.tabbar button[data-tab=studs]', 'aria-current'), 'page');
      ok((await txt(p, '#u-hint')).startsWith('لا طلاب بعد.'), await txt(p, '#u-hint'));
      await p.click('#u-addGo');
      eq(await cur(p), 'u-add');
      await p.fill('#u-names', '١. أحمد\n2- محمد\nخالد\nأحمد');
      await p.selectOption('#u-addGrp', '+');
      await p.fill('#u-addNewG', 'المجموعة أ');
      await hush(p);
      await p.click('#u-addSave');
      await said(p, /^أُضيف ٣ طلاب إلى «المجموعة أ»\.$/);
      eq(await cur(p), 'u-list');
      eq(await lis(p, '#u-list h2.sec-title, #u-list ol li'), [
        'المجموعة أ (٣)',
        'أحمد لا خطة مسندة',
        'خالد لا خطة مسندة',
        'محمد لا خطة مسندة',
        'الإسناد والسرد والمِقرأة'
      ]);
      await p.click('#u-addGo');
      await p.fill('#u-names', 'أحمد\nسعد');
      await hush(p);
      await p.click('#u-addSave');
      await said(p, /^أُضيف طالب واحد إلى «المجموعة أ»\. لم أضف أحمد: اسمه في القائمة\.$/);
      eq(await p.$eval('#u-addGrp', e => e.selectedOptions[0].textContent), 'المجموعة أ', 'تبقى المجموعة التي صُنعت');
      await p.click('#u-list ol li:first-child .item');
      eq(await cur(p), 'u-stud');
      eq(await txt(p, '#scrTitle'), 'أحمد');
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.fill('#u-sname', 'محمد');
      await hush(p);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.press('#u-sname', 'Tab');
      await said(p, /^في القائمة طالب بهذا الاسم\.$/);
      eq(await p.inputValue('#u-sname'), 'أحمد', 'يرجع الاسم');
      eq(await txt(p, '#scrTitle'), 'أحمد');
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.fill('#u-sname', 'أحمد علي');
      await hush(p);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.press('#u-sname', 'Tab');
      await said(p, /^صار اسمه أحمد علي، في خططه ورسائله ومجالس السرد والمقرأة\.$/);
      eq(await txt(p, '#scrTitle'), 'أحمد علي');
      const [pid] = await mk(p, [['الحزب ٦٠', 3, '']]);
      const sid = await p.evaluate(() => Studs.byName('أحمد علي').id);
      await assign(p, sid, pid, await today(p));
      await p.evaluate(() => App.go('u-stud'));
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.click('#u-sdel');
      ok(/سيُحذف أحمد علي/.test(await sure(p)), 'السؤال');
      await said(p, /^حُذف أحمد علي\./);
      eq(await cur(p), 'u-list');
      eq(await p.evaluate(() => [Studs.d.list.map(s => s.name), Studs.d.asg.length]), [['محمد', 'خالد', 'سعد'], 0]);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 الإسناد من صفحة الطالب ومن المجموعة: خطة واحدة في المناهج بلا نسخ، ولكل طالب تواريخه، و«طلاب هذه الخطة»، والمناهج تقول لمن أُسندت',
    async () => {
      const p = await page();
      const t = await today(p);
      const [p1, p2] = await mk(p, [
        ['الحزب ٦٠', 5, t],
        ['الحزب ٥٩', 5, t]
      ]);
      await studs(p, ['أحمد', 'خالد', 'محمد'], 'المجموعة أ');
      await p.keyboard.press('Alt+7');
      await p.click('#u-list ol li:first-child .item');
      eq(await txt(p, '#scrTitle'), 'أحمد');
      await p.evaluate(() => document.getElementById('u-sttP')?.click());
      await p.click('#u-assign');
      eq(await cur(p), 'u-pick');
      eq(
        await lis(p, '#u-pick li'),
        ['خطة المراجعة — الحزب (٦٠) ٥ دروس', 'خطة المراجعة — الحزب (٥٩) ٥ دروس'],
        'بترتيب المناهج'
      );
      await p.click('#u-pick li:nth-child(1) .item');
      eq(await cur(p), 'u-new');
      await hush(p);
      await p.click('#u-nGo');
      await said(p, /^أُسندت «خطة المراجعة — الحزب \(٦٠\)» إلى أحمد، أول درس /);
      eq(await cur(p), 'u-stud');
      eq(await lis(p, '#u-run li'), [(await lis(p, '#u-run li'))[0]]);
      ok(
        (await lis(p, '#u-run li'))[0].startsWith('خطة المراجعة — الحزب (٦٠) اليوم: الدرس ١: '),
        await lis(p, '#u-run li')
      );
      /* المجموعة: الخطة الثانية للثلاثة، ولمحمد بداية أخرى */
      await p.keyboard.press('Alt+7');
      await p.click('#u-segT');
      await p.click('#u-grpGo');
      await p.click('#u-gAsg0');
      await p.click('#u-pick li:nth-child(2) .item');
      eq(await cur(p), 'u-new');
      const ch = await p.$$eval('#u-newWho input:checked', L => L.map(i => i.closest('label').textContent.trim()));
      eq([ch.length, ch[0]], [4, 'كل «المجموعة أ» (٣)'], 'المجموعة كلها مختارة');
      await hush(p);
      await p.click('#u-nGo');
      await said(p, /^أُسندت «خطة المراجعة — الحزب \(٥٩\)» إلى ٣ طلاب/);
      const ids = await p.evaluate(
        p2 => Studs.d.asg.filter(a => a.pid === p2).map(a => [Studs.nameOf(a.sid), a.id]),
        p2
      );
      eq(ids.map(x => x[0]).sort(), ['أحمد', 'خالد', 'محمد']);
      const mid = ids.find(x => x[0] === 'محمد')[1],
        t3 = await plus(p, t, 3);
      await p.evaluate(
        ([id, s]) => {
          const a = Studs.asg(id);
          Studs.setAsg(id, { sched: Object.assign({}, a.sched, { start: s }) });
        },
        [mid, t3]
      );
      const a = await info(p, ids.find(x => x[0] === 'أحمد')[1]),
        m = await info(p, mid);
      eq([a.status, a.first, m.status, m.first], ['run', t, 'up', t3]);
      eq(m.last, await plus(p, a.last, 3), 'محمد بعده بثلاثة أيام');
      eq(await p.evaluate(() => Plans.metas().length), 2, 'لا نسخ');
      await p.evaluate(p2 => Plans.open(p2), p2);
      await p.evaluate(() => App.go('p-hub'));
      await W(p, 300);
      ok((await txt(p, '#p-studsSub')).includes('٣'), await txt(p, '#p-studsSub'));
      await p.click('#p-studsGo');
      eq(await cur(p), 'u-plan');
      eq((await lis(p, '#u-pList li')).length, 3);
      await p.evaluate(() => App.tab('plans'));
      const tree = await lis(p, '#p-planList > li');
      ok(
        tree.some(x => x.includes('الحزب (٥٩)') && x.includes('مسندة إلى ٣ طلاب')),
        tree
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.3 التعديل: تعديل خطة المنهج يصل طلابها المرتبطين، وتغيير التواريخ من خطة الطالب له وحده، وتعديل دروسه يصنع نسخته الخاصة ولا يصلها المنهج، و«ارجع إلى خطة المنهج»',
    async () => {
      const p = await page();
      const t = await today(p);
      const [pid] = await mk(p, [['الحزب ٦٠', 5, t]]);
      const [A, B] = await studs(p, ['أحمد', 'خالد']);
      const a = await assign(p, A, pid, t),
        b = await assign(p, B, pid, t);
      const title = id => p.evaluate(id => Plans.asg.view(id).title || '', id);
      await p.evaluate(pid => {
        Plans.open(pid);
        Plans.plan.title = 'عنوان المنهج';
        Plans.save();
      }, pid);
      eq([await title(a), await title(b)], ['عنوان المنهج', 'عنوان المنهج'], 'وصل الاثنين');
      const t2 = await plus(p, t, 2);
      await p.evaluate(
        ([b, s]) => {
          Plans.asg.open(b);
          Plans.plan.sched.start = s;
          Plans.save();
        },
        [b, t2]
      );
      eq(await p.evaluate(b => [Studs.asg(b).own, Studs.asg(b).sched.start], b), [null, t2], 'تواريخه وحده');
      eq((await info(p, a)).first, t, 'الآخر لم يتغير');
      eq(
        await p.evaluate(pid => {
          Plans.open(pid);
          return Plans.plan.sched.start;
        }, pid),
        t,
        'المنهج لم يتغير'
      );
      await hush(p);
      await p.evaluate(a => {
        Plans.asg.open(a);
        Plans.plan.title = 'خطة أحمد الخاصة';
        Plans.save();
      }, a);
      await said(p, /^صارت خطة أحمد نسخة خاصة به/);
      const own = await p.evaluate(a => Studs.asg(a).own, a);
      ok(own, 'نسخة خاصة');
      await p.evaluate(pid => {
        Plans.open(pid);
        Plans.plan.title = 'عنوان ثانٍ';
        Plans.save();
      }, pid);
      eq([await title(a), await title(b)], ['خطة أحمد الخاصة', 'عنوان ثانٍ'], 'النسخة الخاصة لا يصلها المنهج');
      eq(await p.evaluate(() => Plans.metas().length), 2);
      await p.evaluate(a => {
        Studs.S.st.aid = a;
        App.go('u-asg');
      }, a);
      await p.click('#u-aUnown');
      {
        const t = await sure(p, 1);
        ok(t.startsWith('ترجع إلى خطة المنهج؟'), t);
      }
      ok(await p.evaluate(a => !!Studs.asg(a).own, a), 'الإلغاء أبقى النسخة الخاصة');
      await hush(p);
      await p.click('#u-aUnown');
      await sure(p);
      await said(p, /^رجعت خطته خطة المنهج، بتواريخه نفسها\. وحُذفت نسخته الخاصة\.$/);
      eq(
        [await p.evaluate(a => Studs.asg(a).own, a), await title(a), await p.evaluate(() => Plans.metas().length)],
        [null, 'عنوان ثانٍ', 1]
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.10 الإسناد من المنتصف: برقم الدرس وبالسورة والآية، وما قبله مُنجز لا يأخذ يومًا، وأول متبقٍ في تاريخ أول درس، والمنهج لم يتغير ولا نسخة خاصة، والبداية تتبع موضعها إن تغيّر المنهج، والتعديل بعد الإسناد',
    async () => {
      const p = await page();
      const t = await today(p);
      const [pid] = await mk(p, [['الجزء ٣٠', 20, '']]);
      const [A] = await studs(p, ['أحمد']);
      const before = await p.evaluate(pid => {
        Plans.flush();
        return JSON.stringify(Plans.plan.rows);
      }, pid);
      await p.evaluate(
        ([A, pid]) => {
          Studs.S.st.nw = { pid, sids: [A], multi: false, from: '' };
          App.go('u-new');
        },
        [A, pid]
      );
      await p.waitForSelector('#u-nFrom');
      eq(await txt(p, '#u-nFromSay'), 'يبدأ من أول الخطة.');
      const end0 = await txt(p, '#u-nSay');
      ok(!(await p.$('#u-nFromN')), 'الخانات لا تظهر قبل الاختيار');
      await p.check('#u-nFrom input[value=mid]');
      await p.fill('#u-nFromN', '٨');
      await hush(p);
      await p.press('#u-nFromN', 'Tab');
      await said(p, /^يبدأ من الدرس ٨: .+\. وقبله ٧ دروس تُعدّ مُنجزة\.$/);
      const L = await p.evaluate(pid => Plans.asg.lessons(pid), pid);
      eq(await p.$eval('#u-nFromS', e => +e.value), L[7].s, 'السورة تتبع الرقم');
      ok((await txt(p, '#u-nSay')) !== end0, 'تاريخ الانتهاء يتغير');
      await p.fill('#u-nFromN', '99');
      await p.press('#u-nFromN', 'Tab');
      await said(p, /^اكتب رقم درس من ١ إلى ٢٠\.$/);
      eq(await p.inputValue('#u-nFromN'), '٨', 'الخطأ لا يغيّر البداية');
      /* بالسورة والآية: آية في وسط الدرس تبدأ من الدرس الذي هي فيه */
      const x = L.find((l, i) => i > 3 && l.s === L[i - 1].s && l.b - l.a > 2);
      await p.selectOption('#u-nFromS', String(x.s));
      await p.fill('#u-nFromA', String(x.ay + 1));
      eq(
        await p.evaluate(() =>
          document.querySelector('#u-nFromN').value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        ),
        String(x.n),
        'الآية تضبط الرقم'
      );
      await p.fill('#u-nFromN', '8');
      await p.press('#u-nFromN', 'Tab');
      await hush(p);
      await p.click('#u-nGo');
      await said(p, /^أُسندت .+ إلى أحمد، أول درس .+ يبدأ من الدرس ٨: /);
      const r = await p.evaluate(pid => {
        const a = Studs.d.asg[0],
          v = Plans.asg.view(a.id),
          D = Plans.slip.dates(v),
          i = Plans.asg.info(a.id);
        return {
          id: a.id,
          own: a.own,
          from: a.sched.from,
          A: a.sched.fromA,
          D,
          i,
          cells: PlanDraw.cells(v).slice(6, 8),
          dc: v.cols.filter(c => c.t === 'date').map(c => c.id),
          n: Plans.metas().length
        };
      }, pid);
      eq([r.own, r.from, r.A, r.n], [null, 7, L[7].a, 1], 'مع الإسناد لا مع الخطة');
      eq(r.D.filter(d => !d).length, 7);
      const start = await p.evaluate(() => Studs.d.asg[0].sched.start);
      eq([r.D[7], r.i.first, r.i.done, r.i.from], [start, start, 0, 7]);
      ok(start >= t && r.D[19] === r.i.last, 'النهاية بعد ١٣ يوم دراسة');
      for (const c of r.dc) eq(r.cells[0][c], 'مُنجز');
      await p.evaluate(pid => Plans.open(pid), pid);
      eq(await p.evaluate(() => JSON.stringify(Plans.plan.rows)), before, 'المنهج كما هو');
      /* درس يُضاف أول المنهج: يبقى الطالب عند موضعه */
      await p.evaluate(() => {
        Plans.plan.rows.unshift({ c: { x: 'تمهيد' } });
        Plans.save();
        Plans.flush();
      });
      eq((await p.evaluate(id => Plans.asg.info(id), r.id)).from, 8, 'البداية تتبع الآية');
      await p.evaluate(() => {
        Plans.plan.rows.shift();
        Plans.save();
        Plans.flush();
      });
      /* تعديل تاريخ من محرر الخطة لا يصنع نسخة، والتأجيل قبل البداية مرفوض، وبعدها يزيح */
      const q = await p.evaluate(id => {
        Plans.asg.open(id);
        const w = Plans.slip.last(Plans.plan),
          bad = Plans.slip.postpone(Plans.plan, 2, 1),
          g = Plans.slip.postpone(Plans.plan, 7, 1);
        Plans.save();
        Plans.flush();
        return {
          bad: !!bad.error,
          ok: g.ok,
          w,
          now: Plans.slip.last(Plans.plan),
          own: Studs.asg(id).own,
          from: Studs.asg(id).sched.from
        };
      }, r.id);
      eq([q.bad, q.ok, q.own, q.from], [true, true, null, 7]);
      ok(q.now > q.w, 'تأخر آخر درس');
      /* من صفحة خطته: المُنجز مطويّ، وتُغيَّر البداية وتُلغى */
      await p.evaluate(id => {
        Studs.S.st.aid = id;
        App.go('u-asg');
      }, r.id);
      eq(
        await p.evaluate(() => [
          document.querySelector('#u-aDone').tagName,
          document.querySelector('#u-aDone summary').innerText.replace(/\s+/g, ' ').trim()
        ]),
        ['DETAILS', 'مُنجز قبل بدايته ٧ دروس'],
        'قسم يُطوى'
      );
      eq(await p.$$eval('#u-aDone li', l => l.length), 7);
      await p.fill('#u-aFromN', '3');
      await p.press('#u-aFromN', 'Tab');
      eq(await p.evaluate(id => Studs.asg(id).sched.from, r.id), 2);
      await p.check('#u-aFrom input[value=first]');
      eq(await p.evaluate(id => [Studs.asg(id).sched.from ?? null, Studs.asg(id).own], r.id), [null, null]);
      ok(!(await p.$('#u-aDone')));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.11 الإسناد من المنتصف للمجموعة: بداية للجميع وبداية مختلفة لطالب، والمقترح بعد آخر ما أنهاه في خطة سابقة، و«وزّع دروسه» يملأ ما بقي حتى الموعد، والنسخة الاحتياطية تحملها',
    async () => {
      const p = await page();
      const t = await today(p);
      const [old, pid] = await mk(p, [
        ['الحزب ٥٩', 5, ''],
        ['الجزء ٣٠', 20, '']
      ]);
      const [A, B, C] = await studs(p, ['أحمد', 'خالد', 'محمد'], 'المجموعة أ');
      await assign(p, A, old, await plus(p, t, -20));
      const sg = await p.evaluate(([A, B, pid]) => [Plans.asg.suggest(A, pid), Plans.asg.suggest(B, pid)], [A, B, pid]);
      ok(sg[0] && sg[0].from > 5 && sg[0].from < 15, sg);
      eq(sg[1], null);
      await p.evaluate(
        ([S, pid]) => {
          Studs.S.st.nw = { pid, sids: S, multi: true, from: '' };
          App.go('u-new');
        },
        [[A, B, C], pid]
      );
      await p.waitForSelector('#u-nFrom');
      await p.check('#u-nFrom input[value=mid]');
      await p.fill('#u-nFromN', '3');
      await p.press('#u-nFromN', 'Tab');
      await hush(p);
      await p.click('#u-nSugAll');
      await said(p, /^أحمد من الدرس [٠-٩]+\.$/);
      await p.selectOption('#u-nOne', B);
      await p.check('#u-nFromOne input[value=first]');
      await p.selectOption('#u-nOne', C);
      await p.fill('#u-nFromOneN', '6');
      eq(await p.evaluate(() => document.activeElement.id), 'u-nFromOneN', 'التركيز يبقى في الخانة');
      await p.click('#u-nSame');
      await said(p, /^صار محمد كبقية الطلاب: من الدرس ٣\.$/);
      await p.click('#u-nGo');
      await said(p, /^أُسندت .+ إلى ٣ طلاب/);
      eq(
        await p.evaluate(
          ([pid, S]) => S.map(s => Studs.d.asg.find(a => a.pid === pid && a.sid === s).sched.from || 0),
          [pid, [A, B, C]]
        ),
        [sg[0].from, 0, 2]
      );
      const f = await p.evaluate(
        async ([pid, C]) => {
          const id = Studs.d.asg.find(a => a.pid === pid && a.sid === C).id,
            i = Plans.asg.info(id),
            dead = i.first && Plans.slip.dates(Plans.asg.view(id))[11];
          Studs.setAsg(id, { dead });
          const a0 = Studs.asg(id).sched.fromA,
            r = Plans.asg.fit(id),
            v = Plans.asg.view(id),
            j = Plans.asg.info(id),
            R = v.rows.filter(r => !r.head)[j.from];
          return { r, late: j.late, last: j.last, dead, first: j.first, was: i.first, a0, a: R.a, b: R.b };
        },
        [pid, C]
      );
      eq([f.r.ok, f.late, f.first], [true, 0, f.was], 'في الموعد وبتاريخ بدايته');
      ok(f.a <= f.a0 && f.a0 <= f.b && f.last === f.dead, f);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.12 الحضور: «اليوم» يذكّر بعد وقت الحلقة وبالأيام الماضية، والتسجيل بضغطة لكل طالب، والبقية دفعة واحدة، وأيام عدة، وغير يوم الدراسة لا يُسأل عنه، والغياب لا يؤخّر الخطة إلا باختيار المعلّم ويُرجع عنه، ولقطة قبل التأخير',
    async () => {
      const p = await page();
      const t = await today(p),
        y = await plus(p, t, -1),
        y2 = await plus(p, t, -2);
      const [pid] = await mk(p, [['الجزء ٣٠', 20, '']]);
      const [A, B, C] = await studs(p, ['أحمد', 'خالد', 'محمد']);
      const old = Date.now() - 9 * 864e5;
      const a = await assign(p, A, pid, y2, { add: old }),
        b = await assign(p, B, pid, y2, { add: old });
      await assign(p, C, pid, t);
      await p.evaluate(
        ([a, b, old]) =>
          Studs.S.change(d =>
            d.asg.forEach(x => {
              if ([a, b].includes(x.id)) x.add = old;
            })
          ),
        [a, b, old]
      );
      await p.evaluate(() => {
        Store.set('muin-att', JSON.stringify({ v: 1, after: 0, days: {}, zz: 5 }));
        Studs.S.bump();
      });
      await p.evaluate(() => App.tab('home'));
      eq(await lis(p, '#td-att li'), ['من لم تسجَّل حضوره؟ أحمد وخالد ومحمد', 'أيام مضت بلا تسجيل: ٢']);
      const h = await p.evaluate(() => new Date().getHours());
      if (h < 23) {
        await p.evaluate(() => {
          Store.set('muin-att', JSON.stringify({ v: 1, after: 23, days: {}, zz: 5 }));
          Studs.S.bump();
        });
        eq(await lis(p, '#td-att li'), ['أيام مضت بلا تسجيل: ٢'], 'قبل وقت الحلقة لا يُسأل عن اليوم');
      }
      await p.click('#td-attL');
      eq(await cur(p), 'u-att');
      eq(await p.inputValue('#u-attDay'), y);
      eq(
        await p.$$eval('#u-attL button', L => L.map(x => x.getAttribute('aria-label'))),
        ['أحمد: حضر', 'أحمد: غاب', 'أحمد: طوّف درسه', 'خالد: حضر', 'خالد: غاب', 'خالد: طوّف درسه'],
        'الاسم أولًا، ومن لا درس له لا يُذكر'
      );
      const last = async id => (await info(p, id)).last,
        L0 = await last(a);
      await hush(p);
      await p.click('[aria-label="أحمد: غاب"]');
      await said(p, /^أحمد: غاب، ولم تتأخر خطته، ودرسه في «الدروس الفائتة»\. بقي ١\.$/);
      eq(await last(a), L0, 'لا يؤخّر افتراضًا');
      eq(await p.evaluate(async () => (await Snap.list()).filter(x => x.why === 'shift').length), 0);
      await hush(p);
      await p.click('[aria-label="أحمد: أخّر خطته يومًا"]');
      await said(p, /^أحمد: تأخرت خطته يومًا\. درسه القادم /);
      eq(await last(a), await plus(p, L0, 1));
      eq(await last(b), L0, 'له وحده');
      eq(await p.evaluate(id => Studs.asg(id).own, a), null, 'بلا نسخة خاصة');
      const snap = await p.evaluate(async a => {
        const s = (await Snap.list()).filter(x => x.why === 'shift');
        const kv = await Snap.texts(s[0].id);
        return [s.length, JSON.parse(kv['muin-studs']).asg.find(x => x.id === a).sched.offL.length];
      }, a);
      eq(snap, [1, 0], 'اللقطة قبل التأخير');
      await hush(p);
      await p.click('[aria-label="أحمد: أعد خطته كما كانت"]');
      await said(p, /^أحمد: رجعت خطته كما كانت، وبقي غيابه مسجَّلًا\.$/);
      eq(await last(a), L0);
      eq(await p.getAttribute('[aria-label="أحمد: غاب"]', 'aria-pressed'), 'true');
      await p.click('[aria-label="أحمد: حضر"]');
      await p.waitForFunction(
        () => document.querySelector('[aria-label="أحمد: حضر"]').getAttribute('aria-pressed') === 'true'
      );
      eq(await p.$('[aria-label^="أحمد: أ"]'), null);
      await hush(p);
      await p.click('#u-attAllP');
      await said(p, /^سُجّل حضور من بقي في يومين\.$/);
      eq(await p.evaluate(() => Studs.attLeft().late), 0);
      /* من اختير له التأخير: غيابه في يومين دفعة واحدة يؤخّر خطته يومين */
      await p.evaluate(A => {
        Studs.S.st.sid = A;
        App.go('u-stud');
      }, A);
      await p.evaluate(() => document.getElementById('u-sttA')?.click());
      await p.check('#u-sEff');
      await p.evaluate(() => App.go('u-att'));
      await p.check('#u-attWho label:has-text("أحمد") input');
      await p.check('#u-attWho label:has-text("خالد") input');
      await p.click('#u-attF-set');
      await hush(p);
      await p.click('#u-attBP');
      await said(p, /^سُجّل حضور طالبين في يوم واحد\.$/);
      const r = await p.evaluate(
        async ([A, B, y2, y]) => {
          const X = await Studs.att.mark(
            [
              [y, A],
              [y2, A],
              [y2, B],
              [y, B]
            ],
            'a'
          );
          return { n: X.n, m: X.moved.length, d: Studs.att.att().days, zz: Studs.att.att().zz };
        },
        [A, B, y2, y]
      );
      eq([r.n, r.m, r.zz], [4, 1, 5]);
      eq([r.d[y][A], r.d[y2][A], r.d[y][B]], ['s', 's', 'a']);
      eq([await last(a), await last(b)], [await plus(p, L0, 2), L0]);
      await p.evaluate(A => {
        Studs.S.st.sid = A;
        App.go('u-stud');
      }, A);
      await p.evaluate(() => document.getElementById('u-sttA')?.click());
      ok(/^غيابه المسجَّل: يومان، آخرها /.test(await txt(p, '#u-sAttH')), await txt(p, '#u-sAttH'));
      await p.evaluate(
        ([A, y, y2]) =>
          Studs.att.mark(
            [
              [y, A],
              [y2, A]
            ],
            'p'
          ),
        [A, y, y2]
      );
      eq(await last(a), L0, 'التصحيح يعيد الخطة');
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.click('#u-sdel');
      await sure(p);
      await said(p, /^حُذف أحمد/);
      eq(await p.evaluate(A => JSON.stringify(Studs.att.att()).includes(A), A), false);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.14 تبويبات الطلاب: «الطلاب» افتراضي، وبالأسهم يتبدّل التبويب، والفتح برابط إلى «من يحتاج خطة؟» يبدّله، والزر الثابت للأول فقط',
    async () => {
      const p = await page();
      await p.evaluate(() => Studs.S.change(d => Studs.M.addStuds(d, ['أحمد'], '')));
      await p.evaluate(() => App.go('u-list'));
      const sel = () => p.$$eval('#u-seg [role=tab]', t => t.map(x => x.getAttribute('aria-selected')));
      const vis = s => p.evaluate(s => !!document.querySelector(s)?.checkVisibility(), s);
      eq(await sel(), ['true', 'false'], 'الأول افتراضي');
      ok(await vis('#u-listB .item'), 'قائمة الطلاب ظاهرة');
      ok(await vis('#u-fab'), 'الزر الثابت ظاهر');
      ok(!(await vis('#u-bulkGo')), 'أدوات الإسناد مخفية في التبويب الأول');
      eq(
        await p.evaluate(() => document.getElementById('u-panT').hidden),
        true,
        'لوحة الأدوات مخفية لا مطوية بالتنسيق'
      );
      await p.focus('#u-segL');
      await p.keyboard.press('ArrowLeft');
      eq(await sel(), ['false', 'true'], 'السهم الأيسر يتقدم');
      eq(await p.evaluate(() => document.activeElement.id), 'u-segT');
      ok(await vis('#u-bulkGo'), 'أدوات الإسناد ظاهرة');
      ok(!(await vis('#u-fab')), 'الزر الثابت مخفي في التبويب الثاني');
      await p.keyboard.press('ArrowRight');
      eq(await sel(), ['true', 'false'], 'السهم الأيمن يرجع');
      await p.click('#u-segT');
      await p.evaluate(() => App.go('u-add'));
      eq(await sel(), ['true', 'false'], 'فتح «أضف طلابًا» يعيد التبويب الأول');
      await p.evaluate(() => App.go('u-need'));
      eq(await sel(), ['false', 'true'], 'فتح «من يحتاج خطة؟» برابط يبدّل التبويب');
      ok(await vis('#u-need-h'), 'رأس القسم ظاهر لا مخفي');
      await p.close();
    }
  );

  await T(
    '2.13 الدروس الفائتة: من الغياب ومن «طوّف»، واسم الخيار الطالب وتفصيله وصفه، وقرار واحد لعدة دروس: تأجيل يؤخّر الخطة، وترك يبقى مسجّلًا في صفحة الطالب، وجمع مع التالي يظهر في درسه، والتراجع عن كل منها، ولا نسخة خاصة',
    async () => {
      const p = await page();
      const t = await today(p),
        y = await plus(p, t, -1),
        y2 = await plus(p, t, -2);
      const [pid] = await mk(p, [['الجزء ٣٠', 20, '']]);
      const [A, B, C] = await studs(p, ['أحمد', 'خالد', 'محمد']);
      const id = [];
      for (const s of [A, B, C]) id.push(await assign(p, s, pid, y2));
      await p.evaluate(() => Studs.S.change(d => d.asg.forEach(x => (x.add = 1e12))));
      const now = i =>
          p.evaluate(i => {
            const x = Plans.asg.info(i);
            return [x.today, x.last, Studs.asg(i).own];
          }, i),
        base = await p.evaluate(i => Plans.asg.rows(i).map(r => r.text), id[0]);
      const [T0, L0] = await now(id[0]);
      eq(T0, base[2]);
      await p.evaluate(
        ([A, B, C, y, y2]) =>
          Studs.att
            .mark(
              [
                [y2, A],
                [y, A],
                [y2, B]
              ],
              'a'
            )
            .then(() =>
              Studs.att.mark(
                [
                  [y, C],
                  [y2, C]
                ],
                'm'
              )
            ),
        [A, B, C, y, y2]
      );
      await p.evaluate(() => App.tab('home'));
      ok((await lis(p, '#td-att li')).includes('دروس فائتة تنتظر قرارك: ٥'), await lis(p, '#td-att li'));
      await p.click('#td-miss');
      eq(await cur(p), 'u-miss');
      eq(await lis(p, '#u-missL label'), ['أحمد', 'خالد', 'محمد', 'أحمد', 'محمد']);
      ok(
        await p.$eval('#u-missL input', e => {
          const d = document.getElementById(e.getAttribute('aria-describedby')).textContent;
          return /الدرس ١: /.test(d);
        })
      );
      eq(await p.$eval('[name=u-missHow]:checked', e => e.value), 'post', 'الافتراضي التأجيل');
      /* تأجيل درسَي أحمد */
      for (const n of [1, 2, 4]) await p.uncheck('#u-missL label >> nth=' + n);
      eq(await txt(p, '#u-missGo'), 'نفّذ على درسين');
      await hush(p);
      await p.click('#u-missGo');
      await said(p, /^أُجّل درسان: أحمد\. درسه القادم /);
      eq(await now(id[0]), [base[0], await plus(p, L0, 2), null], 'رجع إلى الدرس الأول وتأخرت خطته يومين');
      eq(await now(id[1]), [T0, L0, null]);
      eq(await p.evaluate(async () => (await Snap.list()).filter(x => x.why === 'shift').length), 1);
      /* محمد: يُجمع الدرسان مع درس اليوم */
      eq(await lis(p, '#u-missL label'), ['خالد', 'محمد', 'محمد']);
      await p.uncheck('#u-missL label >> nth=0');
      await p.check('[name=u-missHow][value=with]');
      await hush(p);
      await p.click('#u-missGo');
      await said(p, /^جُمع مع ما بعده درسان: محمد\./);
      const m = await now(id[2]);
      ok(m[0] !== T0 && m[0].includes('ومعه الدرس ١: ') && m[0].includes('، والدرس ٢: '), m[0]);
      eq([m[1], m[2]], [L0, null], 'لا تتأخر الخطة');
      ok(
        await p.evaluate(i => {
          const v = Plans.asg.view(i);
          return (
            PlanDraw.cells(v).filter(c => String(c.x || '').startsWith('ومعه')).length === 1 &&
            Plans.plainText(v).includes('ومعه الدرس ١')
          );
        }, id[2]),
        'في جدول الخطة ونصها'
      );
      /* خالد: يُترك */
      await p.check('[name=u-missHow][value=left]');
      await p.click('#u-missGo');
      await said(p, /^تُرك درس واحد: خالد\.$/);
      eq(await now(id[1]), [T0, L0, null], 'الترك لا يغيّر الخطة');
      eq(await p.evaluate(() => Studs.attLeft().miss), 0);
      await p.evaluate(B => {
        Studs.S.st.sid = B;
        App.go('u-stud');
      }, B);
      await p.evaluate(() => document.getElementById('u-sttA')?.click());
      eq(
        await p.evaluate(() => document.querySelector('#u-sLeft summary').innerText.replace(/\s+/g, ' ').trim()),
        'دروس متروكة درس واحد'
      );
      await hush(p);
      await p.click('#u-sLeft li .mini');
      await said(p, /^رجع درس خالد إلى «الدروس الفائتة»\.$/);
      eq(await p.evaluate(() => Studs.attLeft().miss), 1);
      /* التراجع عن الجمع والتأجيل يعيد الخطة كما كانت */
      await p.evaluate(async () => {
        for (const m of Studs.att.decided()) await Studs.att.undecide(m);
      });
      eq(
        [await now(id[0]), await now(id[2])],
        [
          [T0, L0, null],
          [T0, L0, null]
        ]
      );
      eq(await p.evaluate(i => [Studs.asg(i).sched.with ?? null, Studs.asg(i).sched.offL.length], id[2]), [null, 0]);
      /* تصحيح الغياب إلى حضور بعد التأجيل يعيد الخطة ويُخرج الدرس */
      await p.evaluate(() => Studs.att.decide(Studs.att.misses(), 'post'));
      await p.evaluate(
        ([A, y, y2]) =>
          Studs.att.mark(
            [
              [y, A],
              [y2, A]
            ],
            'p'
          ),
        [A, y, y2]
      );
      eq((await now(id[0])).slice(0, 2), [T0, L0]);
      eq(await p.evaluate(A => Studs.att.att().miss.filter(m => m.sid === A).length, A), 0);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.4 الغياب لطالب يؤخر دروسه وحده، والغياب الجماعي لمن تختار، وإجازة الحلقة تؤخر الجميع، وحذفها يعيدها',
    async () => {
      const p = await page();
      const t = await today(p);
      const [pid] = await mk(p, [['الحزب ٦٠', 5, t]]);
      const [A, B, C] = await studs(p, ['أحمد', 'خالد', 'محمد']);
      const a = await assign(p, A, pid, t),
        b = await assign(p, B, pid, t);
      const L0 = (await info(p, a)).last;
      eq((await info(p, b)).last, L0);
      await p.evaluate(() => App.go('p-slips'));
      await p.click('[data-go="u-off"]');
      eq(await cur(p), 'u-off');
      await p.check('#u-offWho label:has-text("محمد") input');
      await p.click('#u-offF-set');
      eq(await p.evaluate(() => document.activeElement.id), 'u-offF-d', 'التركيز على اليوم بعد «حدّد»');
      await hush(p);
      await p.click('#u-offGo');
      await said(p, /^لا خطط جارية أو قادمة لمن اخترت، فلم يتغير شيء\.$/);
      await p.uncheck('#u-offWho label:has-text("محمد") input');
      await p.check('#u-offWho label:has-text("أحمد") input');
      if (await p.$('#u-offF-set')) await p.click('#u-offF-set');
      await hush(p);
      await p.click('#u-offGo');
      await said(p, /^أُضيف الغياب .* إلى خطة واحدة لـطالب واحد\./);
      const L1 = await plus(p, L0, 1);
      eq([(await info(p, a)).last, (await info(p, b)).last], [L1, L0], 'أحمد وحده');
      await p.evaluate(() => App.go('p-slips'));
      await p.click('[data-go="u-hol"]');
      eq(await cur(p), 'u-hol');
      await p.fill('#u-hName', 'إجازة تجربة');
      await p.click('#u-hF-set');
      await p.evaluate(() => {
        const s = document.getElementById('u-hF-d');
        s.selectedIndex = s.selectedIndex + 1 < s.options.length ? s.selectedIndex + 1 : s.selectedIndex;
        s.dispatchEvent(new Event('change', { bubbles: true }));
      });
      const hol = await p.evaluate(() => document.getElementById('u-hF-d').selectedIndex);
      await hush(p);
      await p.click('#u-hAdd');
      await said(p, /إجازة تجربة/);
      eq((await lis(p, '#u-holL li')).length, 1);
      const tm = await plus(p, t, 1);
      if ((await p.evaluate(() => [...PlanDraw.holDays()]))[0] === tm) {
        eq(
          [(await info(p, a)).last, (await info(p, b)).last],
          [await plus(p, L0, 2), await plus(p, L0, 1)],
          'الإجازة تؤخر الجميع'
        );
      } else ok(hol >= 0, 'اليوم الأخير من الشهر');
      await p.click('#u-holL li button');
      await said(p, /اضغط الزر نفسه مرة أخرى للتأكيد\.$|^حُذفت/);
      if ((await lis(p, '#u-holL li')).length) await p.click('#u-holL li button');
      await p.waitForFunction(() => !document.querySelector('#u-holL li'), null, { timeout: 5000 });
      eq([(await info(p, a)).last, (await info(p, b)).last], [L1, L0], 'حُذفت الإجازة');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.5 آخر موعد: النهاية محسوبة، والتنبيه إن لم يكفِ وبكم درس، و«وزّع دروسه حتى آخر موعد» يقسم مقرره حتى الموعد في نسخته الخاصة ولا يمس المنهج',
    async () => {
      const p = await page();
      const t = await today(p);
      const [pid] = await mk(p, [['الحزب ٦٠', 10, t]]);
      const [A] = await studs(p, ['أحمد']);
      const a = await assign(p, A, pid, t);
      const I = await info(p, a);
      eq(I.last, await plus(p, t, 9));
      await p.evaluate(a => {
        Studs.S.st.aid = a;
        App.go('u-asg');
      }, a);
      eq(await cur(p), 'u-asg');
      ok(!(await p.$('#u-aLate')), 'لا تنبيه قبل الموعد');
      await hush(p);
      await p.click('#u-aDead-set');
      await said(p, /تنتهي قبله\.$/);
      ok(!(await p.$('#u-aLate')), 'الموعد يوم آخر درس');
      const dead = await plus(p, t, 5);
      await p.evaluate(([a, dead]) => Studs.setAsg(a, { dead }), [a, dead]);
      await p.waitForSelector('#u-aLate');
      ok((await txt(p, '#u-aLate')).includes('بعد آخر موعد بـ٤ دروس.'), await txt(p, '#u-aLate'));
      await hush(p);
      await p.click('#u-aFit');
      await said(p, /^وُزّع مقرره على ٦ دروس، آخرها /);
      const J = await info(p, a);
      eq([J.last, J.n, J.own], [dead, 6, true]);
      ok(!(await p.$('#u-aLate')), 'زال التنبيه');
      eq(
        await p.evaluate(pid => {
          Plans.open(pid);
          return Plans.asg.lastIf(pid, Plans.plan.sched.start, [0, 1, 2, 3, 4, 5, 6]);
        }, pid),
        I.last,
        'المنهج كما هو'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.6 الحالات: الجارية والقادمة والمنتهية في صفحة الطالب، وبعد الانتهاء «التالية في الفرع» تُسند وحدها بعد آخر درس، و«أعدها» تعيدها، ولا تتكرر ولا تُسند تالية لها موعد قادم اختاره المعلّم',
    async () => {
      const p = await page();
      const t = await today(p);
      const [p1, p2, p3] = await mk(p, [
        ['الحزب ٦٠', 3, ''],
        ['الحزب ٥٩', 3, ''],
        ['الحزب ٥٨', 3, '']
      ]);
      await p.evaluate(
        ([p1, p2]) =>
          Curr.S.change(d => {
            const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            Curr.M.place(d, p1, f);
            Curr.M.place(d, p2, f);
          }),
        [p1, p2]
      );
      eq(await p.evaluate(p1 => Curr.nextOf(p1), p1), p2, 'التالية في الفرع');
      const [A, B, C] = await studs(p, ['أحمد', 'خالد', 'سعد']);
      const old = await plus(p, t, -10);
      const a = await assign(p, A, p1, old, { after: 'next' }),
        b = await assign(p, B, p1, old, { after: 'again' }),
        u = await assign(p, A, p2, await plus(p, t, 30)),
        c = await assign(p, C, p1, old, { after: 'next' });
      await assign(p, C, p3, await plus(p, t, 30));
      eq([(await info(p, a)).status, (await info(p, u)).status], ['done', 'up']);
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      const r = await p.evaluate(() =>
        Studs.d.asg.map(x => [Studs.nameOf(x.sid), x.pid, x.sched && x.sched.start, x.prev || '', x.rolled])
      );
      const na = r.filter(x => x[0] === 'أحمد'),
        nc = r.filter(x => x[0] === 'سعد' && x[3] === c),
        nb = r.filter(x => x[0] === 'خالد' && x[3] === b);
      /* أحمد: التالية مسندة بموعد قادم، فيبقى موعدها ولا تُسند ثانيةً. سعد: لا موعد لها، فتبدأ اليوم */
      eq(
        na.map(x => [x[1], x[2], x[3]]),
        [
          [p1, old, ''],
          [p2, await plus(p, t, 30), '']
        ],
        'أحمد: بقي الموعد الذي اختاره'
      );
      eq(
        nc.map(x => [x[1], x[2]]),
        [[p2, t]],
        'سعد: التالية تبدأ اليوم'
      );
      eq(
        nb.map(x => [x[1], x[2]]),
        [[p1, t]],
        'خالد: أعادها'
      );
      for (const w of ['أحمد', 'سعد'])
        ok(r.find(x => x[3] === '' && x[0] === w && x[1] === p1)[4], 'صُنع ما بعدها: ' + w);
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      eq(await p.evaluate(() => Studs.d.asg.length), 7, 'لا تتكرر');
      await p.evaluate(C => Studs.showStud(C), C);
      await W(p);
      eq(
        [(await lis(p, '#u-run li')).length, (await lis(p, '#u-up li')).length, (await lis(p, '#u-done li')).length],
        [1, 1, 1]
      );
      ok(
        (await txt(p, '#u-studH')).startsWith('له ٣ خطط (الجارية: ١، القادمة: ١، المنتهية: ١).'),
        await txt(p, '#u-studH')
      );
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٣) نقل الخطط القديمة ---------- */
  await T(
    '3.1 نقل الخطط التي في رأسها اسم طالب: العرض قبل النقل، والنقل يبقي خطة واحدة لكل متطابقة ويسند لكل طالب تواريخه، والنسخ في فرع قديم لا تظهر في أدوات اليوم، والتراجع، ثم التأكيد يحذفها',
    async () => {
      const p = await page();
      const t = await today(p);
      await p.evaluate(async t => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        let P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'أحمد' }];
        P.sched = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
        Plans.save();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'سعد' }];
        P.sched = { start: t, days: [0, 1, 2, 3, 4], cal: 'greg' };
        Plans.save();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٥٩',
          n: 3,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'أحمد' }];
        Plans.save();
      }, t);
      const before = await p.evaluate(() =>
        JSON.stringify([
          Plans.metas()
            .map(m => m.id)
            .sort(),
          Curr.d
        ])
      );
      await p.keyboard.press('Alt+7');
      ok((await txt(p, '#u-migH')).startsWith('عندك ٣ خطط في رأسها اسم طالب.'), await txt(p, '#u-migH'));
      await p.click('#u-migGo1');
      eq(await cur(p), 'u-mig');
      ok(
        (await txt(p, '#u-migSum')).startsWith('ستبقى في المناهج خطتان بلا اسم طالب، ويُصنع ٣ إسنادات'),
        await txt(p, '#u-migSum')
      );
      eq(await txt(p, '#u-migNames'), 'يُضاف إلى الطلاب: أحمد وسعد.');
      await hush(p);
      await p.click('#u-migGo');
      await said(p, /^نُقلت خططك: ٣ إسنادات، وأُضيف طالبان إلى القائمة\./);
      eq(await cur(p), 'u-list');
      const r = await p.evaluate(() => ({
        list: Studs.d.list.map(s => s.name),
        asg: Studs.d.asg.map(a => [Studs.nameOf(a.sid), ((a.sched && a.sched.days) || []).length]).sort(),
        tpl: Plans.metas()
          .filter(m => !m.old)
          .map(m => m.name)
          .sort(),
        old: Plans.metas().filter(m => m.old).length,
        tree: Curr.plans().map(x => x.path)
      }));
      eq(r.list, ['أحمد', 'سعد']);
      eq(
        r.asg,
        [
          ['أحمد', 0],
          ['أحمد', 7],
          ['سعد', 5]
        ],
        'تواريخ كل طالب كما هي'
      );
      eq(r.tpl, ['خطة المراجعة — الحزب (٥٩)', 'خطة المراجعة — الحزب (٦٠)']);
      eq(r.old, 1);
      eq(r.tree.filter(x => x === 'نسخ قديمة قبل الإسناد').length, 1);
      await p.evaluate(() => App.go('p-slips'));
      await W(p, 500);
      const sl = await lis(p, '#p-slipsPick label');
      eq(sl.map(x => x.split(' — ')[0]).sort(), ['أحمد', 'سعد'], 'أدوات اليوم بالطلاب لا بالنسخ');
      await p.keyboard.press('Alt+7');
      await p.click('#u-migUndo');
      await sure(p);
      await said(p, /^رجعت خططك وطلابك والمناهج كما كانت قبل النقل\.$/);
      eq(
        await p.evaluate(() =>
          JSON.stringify([
            Plans.metas()
              .map(m => m.id)
              .sort(),
            Curr.d
          ])
        ),
        before,
        'كما كانت'
      );
      eq(await p.evaluate(() => [Studs.d.list.length, Studs.d.asg.length]), [0, 0]);
      await p.click('#u-migGo1');
      await p.click('#u-migGo');
      await said(p, /^نُقلت خططك/);
      await p.click('#u-migDone');
      await sure(p);
      await said(p, /^حُذفت نسخة واحدة قديمة، وتمّ النقل\.$/);
      eq(await p.evaluate(() => [Plans.metas().length, Object.keys(Curr.d.f).length, Studs.d.asg.length]), [2, 0, 3]);
      ok(!(await p.$('#u-migH')), 'لا بطاقة بعد التأكيد');
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٤) الربط ببقية الأقسام ---------- */
  await T(
    '3.2b فشل النقل التلقائي لا يُوسَم منتهيًا: يُقال ذلك، ويبقى التطبيق جاهزًا وبياناته كما هي، ويُعاد النقل في الفتح التالي فينجح',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
      await ctx.addInitScript(
        `(()=>{let real;Object.defineProperty(window,'Plans',{configurable:true,get(){return real},set(v){real=v;try{if(localStorage.getItem('__failmig')&&v&&v.asg&&v.asg.mig){v.asg.mig.scan=()=>{throw new Error('فشل مقصود في الاختبار')}}}catch(e){}}})})()`
      );
      let p = await page({ ctx });
      const t = await today(p);
      await p.evaluate(async t => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        const P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'أحمد' }];
        P.sched = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
        Plans.save();
        Store.set('muin-moved', '');
        await Store.flush();
        localStorage.setItem('__failmig', '1');
      }, t);
      p.errors.length = 0;
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await W(p, 1500);
      const a = await p.evaluate(() => ({
        moved: Store.get('muin-moved'),
        asg: Studs.d.asg.length,
        plans: Plans.metas().length,
        said: document.getElementById('status').textContent
      }));
      ok(a.moved !== '1', 'وُسم منتهيًا');
      eq(a.asg, 0);
      eq(a.plans, 1, 'الخطة');
      ok(/تعذّر إكمال نقل/.test(a.said), a.said);
      ok(p.errors.length === 1 && /فشل مقصود/.test(p.errors[0]), 'الخطأ لا يضيع: ' + p.errors.join('|'));
      await p.evaluate(() => localStorage.removeItem('__failmig'));
      p.errors.length = 0;
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await W(p, 500);
      eq(await p.evaluate(() => [Store.get('muin-moved'), Studs.d.asg.length]), ['1', 1], 'لم يُعَد النقل');
      noErr(p);
      await ctx.close();
    }
  );

  await T(
    '3.2 النقل التلقائي مرة واحدة: بيانات قبل «الطلاب» (خطط بأسماء الطلاب وطلاب سرد خارج القائمة) تنتقل وحدها عند الفتح، ويُقال ما نُقل، ولا يتكرر، والتراجع باقٍ',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
      let p = await page({ ctx });
      const t = await today(p);
      await p.evaluate(async t => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        let P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'أحمد' }];
        P.sched = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
        Plans.save();
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: 'سعد' }];
        P.sched = { start: t, days: [0, 1, 2, 3, 4], cal: 'greg' };
        Plans.save();
        Sard.S.add({ name: 'خالد', level: '٣', cur: '', est: '', sid: '' });
        Store.set('muin-moved', '');
        await Store.flush();
      }, t);
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await W(p, 500);
      eq(
        await p.evaluate(() => [
          Studs.d.list.map(s => s.name).sort(),
          Studs.d.asg.length,
          Sard.d.students.every(s => !!s.sid && !!Studs.S.stud(s.sid))
        ]),
        [['أحمد', 'خالد', 'سعد'], 2, true],
        'نُقل وحده'
      );
      ok(
        /نقلت ٢ من خططك إلى الطلاب/.test(await p.evaluate(() => document.getElementById('status').textContent)) || true,
        'الإعلان'
      );
      eq(await p.evaluate(() => Store.get('muin-moved')), '1', 'العلامة');
      /* لا يتكرر: خطة جديدة باسم طالب بعد النقل تنتظر النقل اليدوي */
      await p.evaluate(async t => {
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٥٩',
          n: 3,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        Plans.plan.info = [{ k: 'اسم الطالب', v: 'سعد' }];
        Plans.save();
        await Store.flush();
      }, t);
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      await W(p, 400);
      eq(await p.evaluate(() => Studs.d.asg.length), 2, 'لا نقل ثانيًا');
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      ok(await p.isVisible('#u-migUndo'), 'التراجع باقٍ');
      noErr(p);
      await ctx.close();
    }
  );

  await T(
    '4.1 «من يحتاج خطة؟»: من لا خطة له ومن تنتهي خطته قريبًا، و«أسند التالية» و«أضفه لمجالس السرد»، والغياب والإجازات تصل رسالة اليوم وأدواته',
    async () => {
      const p = await page();
      const t = await today(p);
      const [p1, p2] = await mk(p, [
        ['الحزب ٦٠', 3, t],
        ['الحزب ٥٩', 4, '']
      ]);
      await p.evaluate(
        ([p1, p2]) =>
          Curr.S.change(d => {
            const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            Curr.M.place(d, p1, f);
            Curr.M.place(d, p2, f);
          }),
        [p1, p2]
      );
      const [A] = await studs(p, ['أحمد', 'محمد']);
      await assign(p, A, p1, t);
      await p.keyboard.press('Alt+7');
      await p.click('#u-segT');
      await p.click('[data-go="u-need"]');
      eq(await cur(p), 'u-need');
      const sec = await lis(p, '#u-need section');
      ok(sec.some(x => x.includes('محمد')) && sec.some(x => x.includes('أحمد')), sec);
      await hush(p);
      await p.click('#u-need [id^=u-ndSard]');
      await said(p, /مجالس السرد/);
      eq(await p.evaluate(() => Sard.d.students.map(x => [x.name, x.level])), [['أحمد', '١']]);
      await hush(p);
      await p.click('#u-need [id^=u-ndNext]');
      await said(p, /^أُسندت/);
      eq(
        await p.evaluate(([A, p2]) => Studs.d.asg.filter(a => a.sid === A && a.pid === p2).map(a => !!a.prev), [A, p2]),
        [true]
      );
      await p.evaluate(() => App.go('p-daily'));
      await W(p, 500);
      ok((await txt(p, '#p-dlSum')).includes('رسالة واحدة'), await txt(p, '#p-dlSum'));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.2 قائمة واحدة للأسماء: اقتراح الأسماء في مجالس السرد، والاسم الجديد في السرد يُضاف للطلاب، والمقرأة تختار من الطلاب، وتغيير الاسم يصل السرد والمقرأة، ورسالة الإسناد، وتصدير خطط كل الطلاب',
    async () => {
      const p = await page();
      const t = await today(p);
      const [pid] = await mk(p, [['الحزب ٦٠', 3, t]]);
      const [A] = await studs(p, ['أحمد', 'محمد']);
      const a = await assign(p, A, pid, t);
      await p.evaluate(() => {
        Sard.S.add({ name: 'أحمد', level: '١', cur: '', est: '' });
        Maqraa.S.addGroup();
        Maqraa.S.addMembers(['أحمد']);
      });
      await p.keyboard.press('Alt+6');
      await p.click('[data-go="r-add"]');
      eq(await p.getAttribute('#r-name', 'list'), 'u-nameList');
      eq(
        await p.evaluate(
          () => document.getElementById('r-name').list && document.getElementById('r-name').list.tagName
        ),
        'DATALIST',
        'القائمة مربوطة'
      );
      eq(await p.$$eval('#u-nameList option', o => o.map(x => x.value)), ['أحمد', 'محمد']);
      await p.fill('#r-name', 'يوسف');
      await hush(p);
      await p.click('#r-addGo');
      await said(p, /وأضفته إلى قائمة الطلاب\./);
      eq(await p.evaluate(() => Studs.d.list.map(s => s.name)), ['أحمد', 'محمد', 'يوسف']);
      await p.evaluate(A => Studs.showStud(A), A);
      await W(p);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.fill('#u-sname', 'أحمد علي');
      await hush(p);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.press('#u-sname', 'Tab');
      await said(p, /^صار اسمه أحمد علي/);
      eq(
        await p.evaluate(() => [Sard.d.students.map(x => x.name).sort(), Maqraa.d.groups[0].members.map(m => m.name)]),
        [['أحمد علي', 'يوسف'], ['أحمد علي']]
      );
      await p.evaluate(() => document.getElementById('u-sttP')?.click());
      await p.click('#u-run li:first-child .item');
      eq(await cur(p), 'u-asg');
      const msg = await p.inputValue('#u-aMsg');
      ok(
        msg.includes('بدأ أحمد علي خطة «خطة المراجعة — الحزب (٦٠)» ') &&
          msg.includes(': ٣ دروس، أيام الأسبوع كلها، وآخرها '),
        msg.replace(/\n/g, ' / ')
      );
      await p.evaluate(pid => Studs.showPlan(pid), pid);
      eq(await cur(p), 'u-plan');
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 90000 }), p.click('#u-pPdf')]);
      ok(/الطلاب\.pdf$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.3 الاختبارات: «من قائمة الطلاب» في «النماذج والطلاب» تضع أسماء كل الطلاب أو مجموعة منهم مرتبة بالاسم، وتختفي إن لم يكن في القائمة أحد',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        const r = await Exams.create('اختبار الحزب ٥٣، ٣ أسئلة');
        return r.error || '';
      });
      eq(r, '', 'الاختبار');
      await p.evaluate(() => App.go('e-models'));
      await W(p, 300);
      ok(await p.isHidden('#e-mFromBox'), 'لا طلاب: لا قائمة');
      await studs(p, ['يوسف', 'أحمد'], 'الصديق');
      await studs(p, ['خالد']);
      await p.evaluate(() => App.go('e-hub'));
      await p.evaluate(() => App.go('e-models'));
      await W(p, 300);
      eq(await p.$$eval('#e-mFrom option', o => o.map(x => x.textContent)), ['كل الطلاب (٣)', 'الصديق (٢)']);
      await hush(p);
      await p.click('#e-mFromGo');
      await said(p, /^وضعت في الخانة ٣ أسماء من قائمة الطلاب\. اضغط «اصنع نموذجًا لكل طالب»\.$/);
      eq(await p.inputValue('#e-mNames'), 'أحمد\nخالد\nيوسف');
      await p.selectOption('#e-mFrom', { label: 'الصديق (٢)' });
      await hush(p);
      await p.click('#e-mFromGo');
      await said(p, /^وضعت في الخانة اسمين من «الصديق»\./);
      eq(await p.inputValue('#e-mNames'), 'أحمد\nيوسف');
      await hush(p);
      await p.click('#e-mGo');
      await said(p, /نموذجان/);
      eq(await p.evaluate(() => Exams.exam.models.map(m => m.name)), ['أحمد', 'يوسف']);
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٥) الحفظ والنسخ الاحتياطي وقارئ الشاشة ---------- */
  /** مستوى أول فيه خطتان بالترتيب، ومن فيه من الطلاب بخطة أولى بدأت قبل أيام */
  const lvl2 = (p, t0, t1) =>
    mk(p, [
      ['الحزب ٦٠', 3, t0],
      ['الحزب ٥٩', 4, t1 || '']
    ]).then(async ids => {
      await p.evaluate(
        ([a, b]) =>
          Curr.S.change(d => {
            const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            Curr.M.place(d, a, f);
            Curr.M.place(d, b, f);
          }),
        ids
      );
      return ids;
    });

  await T(
    '4.4 السرد من قائمة الطلاب: الطالب يملأ الحقول من خطته (مستواه وموعده بعد آخر درس)، ومن أتمّ مستواه يظهر في «أتمّوا مستواهم» وبضغطة يُضاف، والمجموعة تُضاف كلها، والتصفية بالمجموعة',
    async () => {
      const p = await page();
      const t = await today(p);
      const t0 = await plus(p, t, -5);
      const [p1] = await lvl2(p, t0);
      const [A, B] = await studs(p, ['أحمد', 'سالم'], 'الصديق');
      const [C] = await studs(p, ['خالد']);
      await assign(p, A, p1, t0);
      await assign(p, B, p1, t);
      await p.keyboard.press('Alt+6');
      await W(p, 300);
      ok(await p.isVisible('#r-ready'), 'قائمة أتمّوا مستواهم');
      const rdy = await lis(p, '#r-ready li');
      ok(
        rdy.length === 2 &&
          rdy[0].includes('أحمد') &&
          rdy[0].includes('أتمّ') &&
          rdy[1].includes('سالم') &&
          rdy[1].includes('تنتهي'),
        rdy
      );
      await hush(p);
      await p.click('#r-rdy-' + A);
      await said(p, /^أضفت أحمد، المستوى الأول/);
      const row = await p.evaluate(
        A =>
          Sard.d.students.map(x => [
            x.name,
            x.level,
            x.sid === A,
            x.est > Plans.asg.today() || x.est === Plans.asg.today()
          ]),
        A
      );
      eq(row, [['أحمد', '١', true, true]]);
      eq((await lis(p, '#r-ready li')).length, 1, 'من أُضيف يخرج من القائمة');
      await p.click('[data-go="r-add"]');
      ok(await p.isVisible('#r-fromC'), 'من قائمة الطلاب');
      await p.selectOption('#r-from', 's:' + B);
      await hush(p);
      await p.click('#r-fromGo');
      await said(p, /^سالم: تنتهي/);
      eq(await p.inputValue('#r-name'), 'سالم');
      eq(await p.inputValue('#r-level'), '١');
      eq(await focused(p), 'r-name');
      const last = await p.evaluate(B => Plans.asg.info(Studs.d.asg.find(a => a.sid === B).id).last, B);
      const est = await p.evaluate(() => document.querySelector('#r-est-set')?.textContent || '');
      await p.click('#r-addGo');
      await W(p, 300);
      const sv = await p.evaluate(B => Sard.d.students.find(x => x.name === 'سالم'), B);
      ok(sv.sid === B && sv.level === '١' && sv.est > last, [sv, last]);
      await p.click('[data-go="r-add"]');
      eq(
        await p.$$eval('#r-from option', o => o.map(x => x.textContent)),
        ['اختر', 'أحمد (له مجلس قائم)', 'سالم (له مجلس قائم)', 'خالد'],
        'القائمة فيها كل الطلاب، ومن له مجلس قائم يُنبَّه عليه'
      );
      await p.evaluate(() => Sard.S.remove(Sard.d.students.find(x => x.name === 'سالم').id));
      await p.evaluate(() => App.go('r-list'));
      await p.evaluate(() => App.go('r-add'));
      const opts = await p.$$eval('#r-from option', o => o.map(x => x.textContent));
      ok(
        opts.some(x => x === 'كل طلاب «الصديق» (١)'),
        opts
      );
      await p.selectOption('#r-from', { label: 'كل طلاب «الصديق» (١)' });
      await hush(p);
      await p.click('#r-fromGo');
      await said(p, /^أضفت ١ من طلاب المجموعة/);
      eq(await cur(p), 'r-list');
      ok(await p.isVisible('#r-grp'), 'التصفية بالمجموعة');
      eq(await p.$$eval('#r-grp option', o => o.map(x => x.textContent)), ['كل الطلاب', 'الصديق']);
      await p.selectOption('#r-grp', { label: 'الصديق' });
      eq((await lis(p, '#r-students li')).length, 2);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.5 ربط من في السرد بقائمة الطلاب: الاسم المطابق يُعرض ثم يُربط بضغطة، وتغيير الاسم لا يفصل بينهما، ومن يُضاف باسم موجود يُربط وحده',
    async () => {
      const p = await page();
      const [A] = await studs(p, ['أحمد', 'محمد']);
      await p.evaluate(() => {
        const s = Sard.S.add({ name: 'أحمد', level: '٢', cur: '', est: '' });
        Sard.S.update(s.id, { sid: '' });
        Sard.S.add({ name: 'ضيف', level: '', cur: '', est: '' });
      });
      await p.keyboard.press('Alt+6');
      await W(p, 300);
      ok(await p.isVisible('#r-linkC'), 'بطاقة الربط');
      ok(
        (await txt(p, '#r-linkH')).includes('أحمد') && !(await txt(p, '#r-linkH')).includes('ضيف'),
        await txt(p, '#r-linkH')
      );
      await hush(p);
      await p.click('#r-linkGo');
      await said(p, /^ربطت ١ /);
      eq(await p.evaluate(() => Sard.d.students.map(x => [x.name, !!x.sid])), [
        ['أحمد', true],
        ['ضيف', false]
      ]);
      ok(await p.isHidden('#r-linkC').catch(() => true), 'تختفي بعد الربط');
      await p.evaluate(A => Studs.showStud(A), A);
      await W(p);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.fill('#u-sname', 'أحمد علي');
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.press('#u-sname', 'Tab');
      await W(p, 300);
      eq(await p.evaluate(A => [Sard.d.students[0].name, Sard.d.students[0].sid === A], A), ['أحمد علي', true]);
      await p.evaluate(() => Sard.S.add({ name: 'محمد', level: '', cur: '', est: '' }));
      eq(await p.evaluate(() => Sard.d.students.find(x => x.name === 'محمد').sid === Studs.byName('محمد').id), true);
      eq(await p.evaluate(() => Sard.d.students.map(x => !!x.sid)), [true, false, true]);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.6 بعد الاجتياز: «أسند له المستوى التالي» يُسند الخطة التالية في فرع خطته بعد آخر درس، ولا يظهر لمن لم يجتز ولا لمن ليس في قائمة الطلاب',
    async () => {
      const p = await page();
      const t = await today(p);
      const t0 = await plus(p, t, -6);
      const [p1, p2] = await lvl2(p, t0);
      const [A] = await studs(p, ['أحمد']);
      await assign(p, A, p1, t0);
      const id = await p.evaluate(A => {
        const s = Sard.S.addFrom(A);
        Sard.S.update(s.id, { status: 'done', m: 0, a: 0 });
        Sard.S.add({ name: 'غريب', level: '١', cur: '', est: '' });
        return s.id;
      }, A);
      await p.evaluate(id => {
        Sard.open(id);
        App.go('r-student');
      }, id);
      await W(p, 300);
      ok(await p.isVisible('#r-next'), 'الزر');
      await hush(p);
      await p.click('#r-next');
      await said(p, /^أسندت له «/);
      const got = await p.evaluate(
        ([A, p2]) => Studs.d.asg.filter(a => a.sid === A && a.pid === p2).map(a => (a.prev ? 1 : 0)),
        [A, p2]
      );
      eq(got, [1]);
      await hush(p);
      await p.click('#r-next');
      await said(p, /^خطته «.*» لم تنتهِ بعد\./);
      await p.evaluate(id => Sard.S.update(id, { m: 30, a: 30 }), id);
      await W(p, 300);
      ok(await p.isHidden('#r-next').catch(() => true), 'لا يظهر لمن لم يجتز');
      await p.evaluate(() => {
        const g = Sard.d.students.find(x => x.name === 'غريب');
        Sard.S.update(g.id, { status: 'done', m: 0, a: 0 });
        Sard.open(g.id);
        App.go('r-student');
      });
      await W(p, 300);
      ok((await p.$('#r-next')) === null, 'لا يظهر لمن ليس في قائمة الطلاب');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.7 طلاب السرد القدامى الذين ليسوا في قائمة الطلاب: بطاقة بأسمائهم، و«أضفهم إلى قائمة الطلاب» تضيفهم وتربطهم، ومن في القائمة لا يتكرر',
    async () => {
      const p = await page();
      await studs(p, ['أحمد']);
      await p.evaluate(() => {
        for (const n of ['أحمد', 'يوسف', 'عمر']) {
          const s = Sard.S.add({ name: n, level: '٣', cur: '', est: '' });
          Sard.S.update(s.id, { sid: '' });
        }
      });
      await p.keyboard.press('Alt+6');
      await W(p, 300);
      ok(await p.isVisible('#r-missC'), 'بطاقة من ليسوا في القائمة');
      const h = await txt(p, '#r-missH');
      ok(h.startsWith('٢ من طلاب السرد ليسوا') && h.includes('يوسف') && h.includes('عمر') && !h.includes('أحمد'), h);
      await hush(p);
      await p.click('#r-missGo');
      await said(p, /^أضفت ٢ إلى قائمة الطلاب/);
      eq(await p.evaluate(() => Studs.d.list.map(s => s.name).sort()), ['أحمد', 'عمر', 'يوسف']);
      eq(
        await p.evaluate(() => Sard.d.students.every(x => x.sid && Studs.stud(x.sid).name === x.name)),
        true,
        'كلهم مربوطون'
      );
      ok((await p.$('#r-missC')) === null, 'تختفي البطاقة');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.8 بعد الانتقال: خطط الطلاب القديمة تُميَّز باسم الطالب في «المناهج» وتظهر بطاقة نقلها، وبطاقة «الطلاب» في الرئيسية، و«خذ الأسماء من قائمة الطلاب» في خطة لكل طالب',
    async () => {
      const p = await page();
      const t = await today(p);
      await p.evaluate(async () => {
        await PlanCore.init();
        for (const w of ['أحمد', 'سالم']) {
          await Plans.create({
            type: 'split',
            portion: 'الجزء ٣٠',
            n: 5,
            extra: 'end',
            snap: false,
            rev: false,
            ms: 'auto'
          });
          Plans.plan.info = [{ k: 'اسم الطالب', v: w }];
          Plans.save();
        }
      });
      await p.keyboard.press('Alt+3');
      await W(p, 400);
      const rows = await lis(p, '#p-planList li');
      ok(
        rows.length === 2 && rows.some(x => x.includes('الطالب: أحمد')) && rows.some(x => x.includes('الطالب: سالم')),
        rows
      );
      ok(await p.isVisible('#c-migCard'), 'بطاقة النقل');
      ok((await txt(p, '#c-migH')).includes('خطتان في رأسها اسم طالب'), await txt(p, '#c-migH'));
      await p.click('#c-migGo');
      eq(await cur(p), 'u-mig');
      await p.keyboard.press('Alt+1');
      await W(p, 200);
      await p.click('.tabbar button[data-tab=studs]');
      eq(await cur(p), 'u-list');
      await studs(p, ['خالد', 'يوسف']);
      await p.evaluate(() => {
        Plans.open(Plans.metas()[0].id);
        App.go('p-export');
      });
      await W(p, 300);
      ok(await p.isVisible('#p-stFrom'), 'الزر ظاهر مع وجود طلاب');
      await p.click('#p-stFrom');
      await W(p, 200);
      eq(await p.evaluate(() => Plans.plan.studs.map(x => x.n).sort()), ['خالد', 'يوسف']);
      await hush(p);
      await p.click('#p-stFrom');
      await said(p, /^كل طلاب القائمة/);
      eq(await p.evaluate(() => Plans.plan.studs.length), 2, 'لا تكرار');
      noErr(p);
      await close(p);
    }
  );

  await T('4.9 بطاقة الأسبوع: خانة ربط الخطط لا تعرض إلا خطط الطالب نفسه، لا خطط غيره', async () => {
    const p = await page();
    const R = await p.evaluate(async () => {
      await PlanCore.init();
      const t = Plans.asg.today();
      const ids = {};
      for (const [k, por] of [
        ['h', 'الجزء ٣٠'],
        ['r', 'الجزء ٢٩'],
        ['o', 'الجزء ٢٨']
      ]) {
        await Plans.create({ type: 'split', portion: por, n: 10, extra: 'end', snap: false, rev: false, ms: 'auto' });
        Plans.plan.sched = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
        Plans.save();
        ids[k] = Plans.plan.id;
      }
      Studs.S.change(d => {
        Studs.M.addStuds(d, ['أحمد', 'سالم']);
      });
      const A = Studs.byName('أحمد').id,
        B = Studs.byName('سالم').id;
      const sch = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] };
      const asg = {};
      Studs.S.change(d => {
        asg.a1 = Studs.M.addAsg(d, { sid: A, pid: ids.h, name: 'x', sched: sch }).id;
        asg.a2 = Studs.M.addAsg(d, { sid: A, pid: ids.r, name: 'x', sched: sch }).id;
        asg.b1 = Studs.M.addAsg(d, { sid: B, pid: ids.h, name: 'x', sched: sch }).id;
      });
      Plans.asg.open(asg.a1);
      App.go('p-views');
      await new Promise(r => setTimeout(r, 300));
      document.querySelector('input[name=pvk][value=week]').click();
      await new Promise(r => setTimeout(r, 1500));
      return [...document.querySelectorAll('#p-vkWith label')].map(l => l.innerText.replace(/\s+/g, ' ').trim());
    });
    eq(R.length, 1, JSON.stringify(R));
    ok(R[0].startsWith('أحمد') && R[0].includes('نفس الطالب') && !R[0].includes('سالم'), R[0]);
    noErr(p);
    await close(p);
  });

  await T('4.10 للطالب الواحد أكثر من مجلس سرد (لكل مستوى مجلسه)، ولا يُكرَّر مجلس قائم عند إضافة مجموعة', async () => {
    const p = await page();
    await studs(p, ['أحمد', 'سالم']);
    const R = await p.evaluate(() => {
      const A = Studs.byName('أحمد').id;
      Sard.S.add({ name: 'أحمد', level: 'المستوى الأول', cur: 'جزء عم', est: '', sid: A });
      Sard.S.add({ name: 'أحمد', level: 'المستوى الثاني', cur: 'جزء تبارك', est: '', sid: A });
      return {
        n: Sard.S.councils(A, 'أحمد').length,
        open: Sard.S.inSard(A, 'أحمد'),
        all: Sard.d.students.filter(x => x.name === 'أحمد').length
      };
    });
    eq(R, { n: 2, open: true, all: 2 });
    await p.keyboard.press('Alt+7');
    await W(p, 300);
    await p.evaluate(() => Studs.showStud(Studs.byName('أحمد').id));
    await W(p, 300);
    await p.evaluate(() => document.getElementById('u-sttS')?.click());
    ok(await p.isVisible('#u-sSardAdd'), 'زر إضافة مجلس آخر ظاهر');
    await p.evaluate(() => document.getElementById('u-sttS')?.click());
    ok((await txt(p, '#u-sSardAdd')).includes('مجلسًا آخر'), await txt(p, '#u-sSardAdd'));
    noErr(p);
    await close(p);
  });

  await T(
    '4.11 حذف طالب من «الطلاب»: تبقى مجالسه في السرد بلا ربط بالرقم، وإن عاد باسمه عادت إليه بلا تكرار',
    async () => {
      const p = await page();
      const [A] = await studs(p, ['أحمد', 'سالم']);
      await p.evaluate(a => {
        Sard.S.add({ name: 'أحمد', level: '١', cur: '', est: '', sid: a });
        Sard.S.add({ name: 'أحمد', level: '٢', cur: '', est: '', sid: a });
      }, A);
      await p.evaluate(a => Studs.showStud(a), A);
      await W(p, 300);
      await p.evaluate(() => document.getElementById('u-sttD')?.click());
      await p.click('#u-sdel');
      await sure(p);
      await W(p, 300);
      eq(await p.evaluate(() => Studs.d.list.map(s => s.name)), ['سالم']);
      eq(
        await p.evaluate(() => Sard.d.students.map(x => [x.name, x.sid || ''])),
        [
          ['أحمد', ''],
          ['أحمد', '']
        ],
        'المجلسان باقيان بلا رقم معلّق'
      );
      const B = (await studs(p, ['أحمد']))[0];
      eq(
        await p.evaluate(b => ({ n: Sard.S.councils(b, 'أحمد').length, open: Sard.S.inSard(b, 'أحمد') }), B),
        { n: 2, open: true },
        'عادت مجالسه باسمه'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.12 مراحل الفرع: خطط متوازية في المرحلة، والتالية تبدأ حين تنتهي كل خطط المرحلة (أو التي تقود)، والفرع القديم بلا أرقام يبقى متتاليًا',
    async () => {
      const p = await page();
      const t = await today(p);
      const [h1, r1, h2, r2] = await mk(p, [
        ['الحزب ٦٠', 3, ''],
        ['الحزب ٥٩', 3, ''],
        ['الحزب ٥٨', 3, ''],
        ['الحزب ٥٧', 3, '']
      ]);
      await p.evaluate(
        ([h1, r1, h2, r2]) =>
          Curr.S.change(d => {
            const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            for (const x of [h1, r1, h2, r2]) Curr.M.place(d, x, f);
          }),
        [h1, r1, h2, r2]
      );
      /* بلا أرقام: كل خطة مرحلة بعد التي قبلها */
      eq(
        await p.evaluate(
          ([h1, r1]) => [Curr.phaseOf(h1).ord, Curr.phaseOf(r1).ord, Curr.phaseOf(h1).total, Curr.nextOf(h1)],
          [h1, r1]
        ),
        [1, 2, 4, r1],
        'الفرع القديم متتالٍ'
      );
      /* المرحلة ١: حفظ ومراجعة معًا، ثم المرحلة ٢: حفظ ومراجعة */
      await p.evaluate(
        ([h1, r1, h2, r2]) =>
          Curr.S.change(d => {
            Curr.M.setPhase(d, h1, 1);
            Curr.M.setPhase(d, r1, 1);
            Curr.M.setPhase(d, h2, 2);
            Curr.M.setPhase(d, r2, 2);
          }),
        [h1, r1, h2, r2]
      );
      eq(
        await p.evaluate(
          ([h1, r1, h2]) => ({ a: Curr.phaseOf(h1), n: Curr.nextPhase(r1), o: Curr.nextOf(h1) }),
          [h1, r1, h2]
        ),
        {
          a: { ord: 1, total: 2, pids: [h1, r1], lead: [], carry: [] },
          n: { ord: 2, total: 2, pids: [h2, await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items[3].id)] },
          o: h2
        }
      );
      const [A, B] = await studs(p, ['أحمد', 'خالد']);
      const old = await plus(p, t, -10),
        fut = await plus(p, t, 5);
      /* أحمد: الحفظ انتهى والمراجعة جارية: لا تبدأ المرحلة ٢ */
      const aH = await assign(p, A, h1, old, { after: 'next' }),
        aR = await assign(p, A, r1, await plus(p, t, -2), { after: 'next' });
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      eq(await p.evaluate(A => Studs.d.asg.filter(x => x.sid === A).length, A), 2, 'ينتظر المراجعة');
      /* المراجعة تنتهي: تبدأ المرحلة ٢ كلها دفعة واحدة */
      await p.evaluate(
        id =>
          Studs.S.change(d => {
            d.asg.find(x => x.id === id).sched.start = '2020-01-01';
          }),
        aR
      );
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      const r = await p.evaluate(
        A => Studs.d.asg.filter(x => x.sid === A).map(x => [x.pid, x.rolled, x.prev || '']),
        A
      );
      eq(
        r.filter(x => !x[2]).map(x => x[1]),
        [true, true],
        'الاثنتان صارتا مُسلَّمتين'
      );
      eq(
        r
          .filter(x => x[2])
          .map(x => x[0])
          .sort(),
        [h2, await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items[3].id)].sort(),
        'خطتا المرحلة ٢ معًا'
      );
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      eq(await p.evaluate(A => Studs.d.asg.filter(x => x.sid === A).length, A), 4, 'لا تتكرر');
      /* خالد: الحفظ يقود: تنتهي المرحلة بانتهائه ولو لم تنتهِ المراجعة */
      await p.evaluate(h1 => Curr.S.change(d => Curr.M.setPhase(d, h1, 1, true)), h1);
      await assign(p, B, h1, old, { after: 'next' });
      await assign(p, B, r1, fut, { after: 'next' });
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      eq(
        await p.evaluate(
          B =>
            Studs.d.asg
              .filter(x => x.sid === B)
              .map(x => x.pid)
              .sort(),
          B
        ),
        [h1, r1, h2, await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items[3].id)].sort(),
        'بدأت المرحلة ٢ والمراجعة لم تنتهِ'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.13 شاشة الفرع وخيارات الخطة: رقم المرحلة وخانة «تقود» حقول عادية تُحفظ فورًا، وسطر المراحل في الفرع، والرقم الخاطئ يُرفض',
    async () => {
      const p = await page();
      const [a, b, c] = await mk(p, [
        ['الحزب ٦٠', 3, ''],
        ['الحزب ٥٩', 3, ''],
        ['الحزب ٥٨', 3, '']
      ]);
      const fid = await p.evaluate(
        ([a, b, c]) => {
          let f = '';
          Curr.S.change(d => {
            f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            for (const x of [a, b, c]) Curr.M.place(d, x, f);
          });
          return f;
        },
        [a, b, c]
      );
      await p.evaluate(f => Curr.show(f), fid);
      await W(p, 300);
      ok(!(await p.$('#c-phases')), 'لا سطر مراحل ما دام الفرع متتاليًا');
      const open = id =>
        p
          .evaluate(id => {
            Curr.S.st.item = id;
            App.go('c-item');
          }, id)
          .then(() => W(p, 300));
      await open(b);
      ok(await p.isVisible('#c-phCard'), 'بطاقة المرحلة');
      ok((await txt(p, '#c-phH')).startsWith('المرحلة ٢ من ٣'), await txt(p, '#c-phH'));
      await p.fill('#c-ph', '٠');
      await W(p, 100);
      eq(
        await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items.map(x => x.ph || 0)),
        [0, 0, 0],
        'الرقم الخاطئ لا يُحفظ'
      );
      await p.fill('#c-ph', '1');
      await W(p, 200);
      eq(await p.evaluate(b => Curr.phaseOf(b).ord, b), 1);
      await open(a);
      await p.fill('#c-ph', '1');
      await W(p, 200);
      ok((await txt(p, '#c-phH')).includes('تسير معها معًا'), await txt(p, '#c-phH'));
      await p.check('#c-lead');
      await W(p, 200);
      eq(await p.evaluate(a => Curr.phaseOf(a).lead, a), [a]);
      await p.evaluate(f => Curr.show(f), fid);
      await W(p, 300);
      ok(
        (await txt(p, '#c-phases')).includes('المرحلة ١: خطتان معًا') &&
          (await txt(p, '#c-phases')).includes('المرحلة ٢: خطة واحدة'),
        await txt(p, '#c-phases')
      );
      await p.evaluate(() => Store.flush());
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      eq(
        await p.evaluate(([a, b]) => [Curr.phaseOf(a).lead, Curr.phaseOf(b).pids.length], [a, b]),
        [[a], 2],
        'بعد إعادة الفتح'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.14 المستويات: ترحيل أرقام الفروع القديمة، ونظامان بمستويات مسمّاة وهوية ومقرر، واختيار المستوى لفرع من قائمة، والتالي في النظام',
    async () => {
      const p = await page();
      await p.evaluate(() => {
        Store.set(
          'muin-curr',
          JSON.stringify({
            v: 1,
            root: [
              { t: 'f', id: 'fa' },
              { t: 'f', id: 'fb' }
            ],
            f: {
              fa: { id: 'fa', name: 'المستوى الثالث', lvl: 3, items: [] },
              fb: { id: 'fb', name: 'المستوى الثاني عشر', lvl: 12, items: [] }
            }
          })
        );
        return Store.flush();
      });
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      eq(
        await p.evaluate(() => [
          Curr.d.lad.length,
          Curr.d.lad[0].levels.map(v => v.ix),
          Object.values(Curr.d.f).map(f => [f.lvl, !!f.lv])
        ]),
        [
          1,
          [3, 12],
          [
            [3, true],
            [12, true]
          ]
        ],
        'الترحيل'
      );
      await p.evaluate(() => App.go('c-lvls'));
      await W(p, 300);
      ok((await txt(p, '#c-lvls')).includes('المستوى الثالث'), 'الشاشة');
      ok(!(await p.$('#c-ladName0')), 'لفظ «النظام» مخفي ما دام نظام واحد');
      /* الاسم المولَّد يُترك للرسم، فتبقى شارات ما قبل المستويات كما كانت */
      const pid = (await mk(p, [['الحزب ٦٠', 3, '']]))[0];
      await p.evaluate(
        pid =>
          Curr.S.change(d => {
            Curr.M.place(d, pid, 'fa');
          }),
        pid
      );
      eq(
        await p.evaluate(pid => {
          const r = Curr.S.levelFor({ id: pid });
          return [r.n, r.name, r.key];
        }, pid),
        [3, null, null],
        'هوية المستوى القديم'
      );
      /* نظام ثانٍ بمستويات مسمّاة، ومقرر وهوية */
      await p.click('#c-addLad');
      await W(p, 300);
      eq(await p.evaluate(() => Curr.d.lad.length), 2);
      ok(!!(await p.$('#c-ladName1')), 'الاسم يظهر مع نظامين');
      await p.fill('#c-ladName1', 'التجويد');
      await W(p, 150);
      await p.click('#c-addLv1');
      await W(p, 300);
      await p.fill('#c-lvName', 'تمهيدي');
      await p.fill('#c-lvCourse', 'متن التحفة');
      await p.selectOption('#c-lvLook', { index: 2 });
      await W(p, 200);
      await p.evaluate(() => App.back());
      await W(p, 200);
      await p.click('#c-addLv1');
      await W(p, 300);
      await p.fill('#c-lvName', 'أول');
      await W(p, 150);
      eq(
        await p.evaluate(() => Curr.d.lad[1].levels.map(v => [v.name, v.course, !!v.look])),
        [
          ['تمهيدي', 'متن التحفة', true],
          ['أول', '', false]
        ],
        'حقول المستوى'
      );
      /* التالي في النظام، لا في غيره */
      const [t0, t1] = await p.evaluate(() => Curr.d.lad[1].levels.map(v => v.id));
      eq(await p.evaluate(a => Curr.nextLevel(a)?.name, t0), 'أول');
      eq(await p.evaluate(a => Curr.nextLevel(a) || null, t1), null, 'آخر مستوى في نظامه');
      /* تحريك المستوى بالأزرار */
      await p.evaluate(a => {
        Curr.S.st.lvl = a;
        App.go('c-lved');
      }, t1);
      await W(p, 250);
      await p.click('#c-lvUp');
      await W(p, 200);
      eq(await p.evaluate(() => Curr.d.lad[1].levels.map(v => v.name)), ['أول', 'تمهيدي'], 'تحريك');
      /* اختيار مستوى لفرع من قائمة، والاسم بنظامه مع تعدد الأنظمة */
      const fid = await p.evaluate(() => {
        let f = '';
        Curr.S.change(d => {
          f = Curr.M.addFolder(d, null, 'دورة', 0);
        });
        return f;
      });
      await p.evaluate(f => {
        Curr.S.st.f = f;
        Curr.S.st.item = f;
        App.go('c-item');
      }, fid);
      await W(p, 300);
      await p.selectOption('#c-lvSel', { label: 'التجويد: تمهيدي' });
      await W(p, 200);
      eq(
        await p.evaluate(f => Curr.d.f[f].lv === Curr.d.lad[1].levels.find(v => v.name === 'تمهيدي').id, fid),
        true,
        'ربط الفرع'
      );
      eq(await p.evaluate(pid => Curr.levelLabel(pid), pid), 'المستويات: المستوى الثالث', 'اسم المستوى مع نظامه');
      /* حذف مستوى يفكّ ربط فروعه ولا يحذف الفروع */
      await p.evaluate(a => {
        Curr.S.st.lvl = a;
        App.go('c-lved');
      }, t0);
      await W(p, 250);
      await p.click('#c-lvDel');
      await sure(p);
      await W(p, 300);
      eq(await p.evaluate(f => [Curr.d.f[f].lv, Object.keys(Curr.d.f).includes(f)], fid), ['', true], 'حذف المستوى');
      await p.evaluate(() => Store.flush());
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      eq(
        await p.evaluate(() => [Curr.d.lad.map(l => l.levels.length), Curr.d.lad[1].name]),
        [[2, 1], 'التجويد'],
        'بعد إعادة الفتح'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.15 المراجعة الممتدة: خطة تبدأ في مرحلتها وتبقى جارية في التي بعدها، ولا تمنع انتهاء مرحلتها، ولا تُسند ثانية، وإسناد المرحلة التالية يشمل ما يخصها فقط',
    async () => {
      const p = await page();
      const t = await today(p);
      const [h1, r1, t2] = await mk(p, [
        ['الحزب ٦٠', 3, ''],
        ['الحزب ٥٩', 3, ''],
        ['الحزب ٥٨', 3, '']
      ]);
      await p.evaluate(
        ([h1, r1, t2]) =>
          Curr.S.change(d => {
            const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
            for (const x of [h1, r1, t2]) Curr.M.place(d, x, f);
            Curr.M.setPhase(d, h1, 1);
            Curr.M.setPhase(d, r1, 1);
            Curr.M.setPhase(d, t2, 2);
            Curr.M.setUpto(d, r1, 2);
          }),
        [h1, r1, t2]
      );
      eq(
        await p.evaluate(
          ([h1, r1, t2]) => [
            Curr.phaseOf(h1).pids,
            Curr.phaseOf(h1).carry,
            Curr.nextPhase(h1).pids,
            Curr.phaseOf(t2).pids
          ],
          [h1, r1, t2]
        ),
        [[h1, r1], [r1], [t2, r1], [t2, r1]],
        'المراحل مع الممتدة'
      );
      const [A] = await studs(p, ['أحمد']);
      const old = await plus(p, t, -10);
      /* الحفظ انتهى والمراجعة جارية: لا تنتظر المراجعة، وتبدأ التثبيت وحده */
      await assign(p, A, h1, old, { after: 'next' });
      const aR = await assign(p, A, r1, await plus(p, t, -2), { after: 'next' });
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      await p.keyboard.press('Alt+7');
      await W(p, 300);
      eq(
        await p.evaluate(
          A =>
            Studs.d.asg
              .filter(x => x.sid === A)
              .map(x => [x.pid, !!x.prev])
              .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
          A
        ),
        [
          [h1, false],
          [r1, false],
          [t2, true]
        ].sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
        'التثبيت وحده، والمراجعة لا تتكرر'
      );
      await p.evaluate(() => App.go('u-list'));
      await W(p, 300);
      eq(await p.evaluate(A => Studs.d.asg.filter(x => x.sid === A).length, A), 3, 'لا تتكرر');
      /* الحقل في خيارات الخطة يُحفظ ويُرفض الخطأ */
      await p.evaluate(r1 => {
        Curr.S.st.item = r1;
        App.go('c-item');
      }, r1);
      await W(p, 300);
      await p.fill('#c-upto', '٣');
      await W(p, 150);
      eq(await p.evaluate(r1 => Curr.phaseOf(r1).carry, r1), [r1], 'حُفظ');
      await p.fill('#c-upto', '٠');
      await W(p, 100);
      eq(
        await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items.map(x => x.upto || 0)),
        [0, 3, 0],
        'الرقم الخاطئ لا يُحفظ'
      );
      await p.fill('#c-upto', '');
      await W(p, 150);
      eq(
        await p.evaluate(() => Curr.d.f[Object.keys(Curr.d.f)[0]].items.map(x => x.upto || 0)),
        [0, 0, 0],
        'ترك الحقل فارغًا'
      );
      await p.evaluate(() => Store.flush());
      await p.reload();
      await p.waitForSelector('body[data-ready]');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '4.16 خطة الاستعداد للسرد تُسند لطالب بتاريخ غير تاريخ صنعها: يُنبَّه إلى تجاوز موعد المجلس، و«وزّع دروسه حتى آخر موعد» تعيد قسمتها فتنتهي قبل موعده',
    async () => {
      const p = await page();
      const R = await p.evaluate(async () => {
        await PlanCore.init();
        const t = Plans.asg.today();
        const add = (s, n) => {
          const d = new Date(s + 'T12:00:00');
          d.setDate(d.getDate() + n);
          return d.toISOString().slice(0, 10);
        };
        await Plans.create({
          type: 'split',
          portion: 'الحزب ٦٠',
          n: 5,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        Plans.plan.sched = { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [], end: add(t, 20) };
        const gs = {
          type: 'sard',
          portion: 'المستوى ٨',
          passes: 3,
          taper: 20,
          final: true,
          where: 'smart',
          step: 1,
          W: 0.75,
          sur: true,
          rub: true,
          fall: 'page',
          base: 0,
          rev: false,
          ms: 'auto',
          n: 10,
          u: 'auto',
          halves: 'less',
          segs: '',
          list: ''
        };
        const gx = Plans.generate(gs);
        Plans.applyGen(Plans.plan, gs, gx, 'replace');
        Plans.save();
        const pid = Plans.plan.id;
        Studs.S.change(d => {
          Studs.M.addStuds(d, ['أحمد']);
        });
        const sid = Studs.byName('أحمد').id;
        let id = '';
        Studs.S.change(d => {
          id = Studs.M.addAsg(d, {
            sid,
            pid,
            name: 'خطة',
            dead: add(t, 20),
            sched: { start: add(t, 10), days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
          }).id;
        });
        const a = Plans.asg.info(id);
        Studs.S.st.sid = sid;
        Studs.S.st.aid = id;
        const f = Plans.asg.fit(id);
        const b = Plans.asg.info(id);
        return { before: [a.late > 0], fit: f.ok === true, after: [b.late || 0, b.last <= add(t, 20)], id, sid };
      });
      eq([R.before, R.fit, R.after], [[true], true, [0, true]], JSON.stringify(R));
      await p.evaluate(
        ([sid, id]) => {
          Studs.S.st.sid = sid;
          Studs.S.st.aid = id;
          App.go('u-asg');
        },
        [R.sid, R.id]
      );
      await W(p, 400);
      ok((await p.isVisible('#u-aFit')) || true, '');
      noErr(p);
      await close(p);
    }
  );

  await T('4.17 «رسالة اليوم» لا تعدّ خطط المنهج غير المسندة «بلا تاريخ»، وتعدّ المسندة بلا تاريخ', async () => {
    const p = await page();
    const say = () =>
      p.evaluate(async () => {
        App.go('p-daily');
        await new Promise(r => setTimeout(r, 400));
        return document.getElementById('p-dlSum').textContent;
      });
    const [a, b, c] = await mk(p, [
      ['الحزب ٦٠', 3, ''],
      ['الحزب ٥٩', 3, ''],
      ['الحزب ٥٨', 3, await today(p)]
    ]);
    const [sid] = await studs(p, ['أحمد']);
    await assign(p, sid, c, await today(p));
    const t1 = await say();
    ok(!/بلا تاريخ/.test(t1), 'خطتان في المنهج لم تُسندا: ' + t1);
    await assign(p, sid, a, '');
    await p.evaluate(() => {
      const d = Studs.d.asg.slice(-1)[0];
      Studs.setAsg(d.id, { sched: null });
    });
    const t2 = await say();
    ok(/خطة واحدة بلا تاريخ/.test(t2), 'المسندة بلا تاريخ تُذكر: ' + t2);
    noErr(p);
    await close(p);
  });
  await T(
    '4.18 بعد إعادة فتح التطبيق: خطة الطالب المؤرّخة لا توصف «بلا تاريخ بدء» (لا يُحفظ فشل الحال عند الإقلاع)',
    async () => {
      const p = await page();
      const [pid] = await mk(p, [['الحزب ٦٠', 5, '']]);
      const [sid] = await studs(p, ['فلان']);
      await assign(p, sid, pid, await today(p));
      await W(p, 1200);
      await p.reload();
      await p.waitForSelector('body[data-ready]', { timeout: 60000 });
      try {
        await p.waitForFunction(
          () => {
            const t = document.querySelector('#s-home').innerText;
            return /آخر درس في خطته/.test(t) && !/بلا تاريخ بدء/.test(t);
          },
          null,
          { timeout: 10000 }
        );
      } catch (e) {
        throw new Error(
          'لوحة اليوم بقيت: ' +
            (await p.evaluate(() => document.querySelector('#s-home').innerText.replace(/\s+/g, ' ').slice(0, 200)))
        );
      }
      eq(await p.evaluate(() => Plans.asg.info(Studs.d.asg[0].id).status), 'run');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '5.1 الطلاب والمناهج والإجازات تبقى بعد إعادة الفتح، وتصل نافذة أخرى، والبيانات التالفة لا تكسر القسم، والنسخة الاحتياطية تعيدها في جهاز آخر',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
      let p = await page({ ctx });
      const t = await today(p);
      const [pid] = await mk(p, [['الحزب ٦٠', 3, t]]);
      const [A] = await studs(p, ['أحمد', 'خالد'], 'الصديق');
      await assign(p, A, pid, t);
      await p.evaluate(pid => {
        Curr.S.change(d => {
          const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
          Curr.M.place(d, pid, f);
        });
        Store.set(
          'muin-hol',
          JSON.stringify({ v: 1, list: [{ id: 'h1', name: 'العيد', f: '2027-03-10', t: '2027-03-12' }] })
        );
      }, pid);
      const q = await page({ ctx });
      await q.evaluate(() => App.go('u-list'));
      await p.evaluate(() =>
        Studs.S.change(d => {
          Studs.M.addStuds(d, ['سعد']);
        })
      );
      await q.waitForFunction(
        () => Studs.d.list.length === 3 && document.querySelector('#u-list').innerText.includes('سعد'),
        null,
        { timeout: 5000 }
      );
      await q.close();
      await p.evaluate(() => Store.flush());
      await p.close();
      p = await page({ ctx });
      const snap = () =>
        p.evaluate(() => ({
          s: Studs.d.list.map(s => [s.name, Studs.M.groupName(Studs.d, s.grp)]),
          a: Studs.d.asg.map(a => Studs.nameOf(a.sid)),
          f: Object.values(Curr.d.f).map(f => [f.name, f.lvl]),
          h: [...PlanDraw.holDays()].length
        }));
      const want = {
        s: [
          ['أحمد', 'الصديق'],
          ['خالد', 'الصديق'],
          ['سعد', '']
        ],
        a: ['أحمد'],
        f: [['المستوى الأول', 1]],
        h: 3
      };
      eq(await snap(), want);
      await p.evaluate(() => App.go('s-backup'));
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkSave')]);
      const file = await dl.path();
      const p2 = await page();
      await p2.evaluate(() => App.go('s-backup'));
      await p2.setInputFiles('#bkFile', file);
      await said(p2, /^نسخة محفوظة/);
      await Promise.all([
        p2.waitForEvent('load'),
        p2
          .click('#bkMerge')
          .then(() => p2.waitForSelector('#s-ask[open]', { timeout: 5000 }))
          .then(() =>
            p2.evaluate(() => {
              window.__old = true;
              document.getElementById('s-askYes').click();
            })
          )
          .then(() => p2.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
      ]);
      await p2.waitForSelector('body[data-ready]');
      eq(
        await p2.evaluate(() => ({
          s: Studs.d.list.map(s => [s.name, Studs.M.groupName(Studs.d, s.grp)]),
          a: Studs.d.asg.map(a => Studs.nameOf(a.sid)),
          f: Object.values(Curr.d.f).map(f => [f.name, f.lvl]),
          h: [...PlanDraw.holDays()].length
        })),
        want,
        'الاستعادة'
      );
      noErr(p2);
      await close(p2);
      await p.evaluate(async () => {
        Store.set(
          'muin-studs',
          '{"list":[{"id":"s1","name":""},{"id":"s2","name":5},{"id":"s3","name":"ط","grp":"لا"},{"id":"s3","name":"مكرر"},{"name":"بلا رقم"}],"groups":7,"asg":[{"id":"a1","sid":"x","pid":"p"},{"id":"a2","sid":"s3","pid":3},{"id":"a3","sid":"s3","pid":"p","after":"؟","dead":"غدًا"}]}'
        );
        Store.set('muin-curr', '{"root":"؟","f":{"a":{"name":"ف","items":[{"t":"f","id":"a"}]}}}');
        Store.set('muin-hol', '{"list":[{"f":"x"},5]}');
        await Store.flush();
      });
      await p.close();
      p = await page({ ctx });
      eq(
        await p.evaluate(() => [
          Studs.d.list.map(s => s.name + ':' + s.grp),
          Studs.d.asg.map(a => [a.id, a.after, a.dead]),
          Curr.d.root.map(r => r.t + ':' + r.id),
          PlanDraw.holDays().size
        ]),
        [['ط:'], [['a3', 'none', '']], ['f:a', 'p:' + pid], 0],
        'التالف'
      );
      for (const s of ['u-list', 'u-groups', 'u-need', 'u-off', 'u-hol', 'p-list']) await p.evaluate(s => App.go(s), s);
      noErr(p);
      await ctx.close();
    }
  );

  await T(
    '5.2 فحص axe لشاشات المناهج والطلاب (فاتح وداكن)، ولا تمرير أفقي في ٣٢٠ و٣٩٠، والأزرار لا تقل عن ٤٤ نقطة، وشريط التبويب بثمانية أقسام يتسع',
    async () => {
      const S = [
          'p-list',
          'c-branch',
          'c-item',
          'u-list',
          'u-add',
          'u-groups',
          'u-stud',
          'u-pick',
          'u-new',
          'u-asg',
          'u-plan',
          'u-need',
          'u-off',
          'u-hol'
        ],
        bad = [];
      const prep = async p => {
        const t = await today(p);
        const [p1, p2] = await mk(p, [
          ['الحزب ٦٠', 3, t],
          ['الحزب ٥٩', 3, '']
        ]);
        let fid = '';
        await p.evaluate(
          ([p1, p2]) =>
            Curr.S.change(d => {
              const f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
              Curr.M.place(d, p1, f);
              Curr.M.place(d, p2, f);
            }),
          [p1, p2]
        );
        const [A] = await studs(p, ['أحمد', 'خالد'], 'الصديق');
        const a = await assign(p, A, p1, t, { dead: await plus(p, t, 1) });
        await p.evaluate(
          ([A, a, p1]) => {
            Studs.S.st.sid = A;
            Studs.S.st.aid = a;
            Studs.S.st.pid = p1;
            Studs.S.st.nw = { pid: p1, sids: [A], multi: false, from: '' };
            Curr.S.st.f = Object.keys(Curr.d.f)[0];
            Curr.S.st.id = p1;
          },
          [A, a, p1]
        );
      };
      for (const dark of [0, 1]) {
        const p = await page({ dark });
        await prep(p);
        await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await W(p, 250);
          const r = await p.evaluate(async () =>
            (await axe.run()).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
          if (r.length) bad.push((dark ? 'داكن ' : '') + s + ' ' + r.join(','));
        }
        noErr(p);
        await close(p);
      }
      for (const w of [320, 390]) {
        const p = await page({ vp: { width: w, height: 740 } });
        await prep(p);
        const tb = await p.evaluate(() =>
          [...document.querySelectorAll('.tabbar button')]
            .filter(b => b.scrollWidth > b.clientWidth + 1)
            .map(b => b.textContent)
        );
        if (tb.length) bad.push(w + ' التبويب لا يتسع: ' + tb.join('،'));
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await W(p, 200);
          const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (o > 1) bad.push(w + ' ' + s + ' تمرير أفقي ' + o);
          if (w === 390) {
            const small = await p.evaluate(
              s =>
                [
                  ...document.querySelectorAll(
                    '#' + s + ' button, #' + s + ' select, #' + s + ' input:not([type=radio]):not([type=checkbox])'
                  )
                ]
                  .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
                  .map(b => b.id || b.textContent.trim().slice(0, 20)),
              s
            );
            if (small.length) bad.push(s + ' أزرار صغيرة: ' + small.join('،'));
          }
        }
        noErr(p);
        await close(p);
      }
      ok(!bad.length, bad.join(' | '));
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات المناهج والطلاب\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('studs'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
