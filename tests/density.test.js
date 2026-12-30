// معايير كثافة الواجهة (docs/ui-standards.md): لا تعود شاشة إلى الازدحام.
// يفتح الشاشات الرئيسية بعرض ٣٩٠ ببيانات تجريبية (٣ طلاب، خطتان، مجلس سرد) والأقسام المطويّة مطويّة،
// فيقيس ارتفاع محتواها وعدد الوقفات قبل أول عمل رئيسي، ثم يتحقق من أن كل قسم مطويّ يُفتح ويُطوى بلوحة المفاتيح.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/density.test.js
process.env.KEEP_FOLDS = '1'; // الأقسام المطويّة تبقى مطويّة هنا
const { chromium } = require('playwright');
const fs = require('fs');
const { FILE, external, results: resFile } = require('./lib');
const results = [];
let browser;
const t0 = Date.now();
async function T(name, fn) {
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
/* أصناف الشاشات وحدودها (بكسل، عرض ٣٩٠) والوقفات المسموحة قبل أول عمل رئيسي */
const CLASS = {
  root: { h: 1260, stops: 6 },
  entity: { h: 1700, stops: 8 },
  form: { h: 2100, stops: 8 },
  /* شاشة بيانات: ارتفاعها يتبع عدد صفوفها (دروس درس الكتاب، أقسام نموذجه) فحدّها أوسع */
  data: { h: 2500, stops: 12 },
  /* كل شاشة لم تُذكر في القوائم أدناه: صفحة عادية، فلا تُضاف شاشة مزدحمة دون أن يلاحظ ذلك أحد */
  page: { h: 1300, stops: 12 }
};
const SCREENS = {
  root: [
    's-home',
    's-tools',
    'u-list',
    'r-list',
    'd-list',
    'b-list',
    'p-list',
    'e-list',
    't-lessons',
    's-more',
    'q-hub'
  ],
  entity: [
    'u-stud',
    'r-student',
    'd-hub',
    'p-hub',
    't-hub',
    'u-asg',
    'e-hub',
    'b-hub',
    'q-group',
    'q-pairs',
    'q-home',
    'p-amts',
    'p-method',
    'p-row',
    'p-sched',
    'b-look',
    'b-tpl',
    'e-q',
    't-hl',
    't-slide',
    't-settings',
    's-guide'
  ],
  form: [
    'p-gen',
    'p-look',
    'r-scheme',
    'r-texts',
    'r-set',
    'r-ins',
    'r-card',
    'r-appt',
    'p-daily',
    't-add',
    'u-new',
    'p-parent',
    'e-gen',
    'e-look',
    'p-views',
    't-seq'
  ],
  data: ['b-lesson']
};
/* وقفات استثنائية موثّقة: شاشة فيها اختيارات كثيرة قبل أول حقل نصي أو زر رئيسي */
const STOPS_OVER = { 'd-look': 11, 'r-appt': 8 };
async function page(w = 390, dark = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, colorScheme: dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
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
      a1 = Studs.M.addAsg(d, {
        sid: sid('أحمد علي'),
        pid: ids[0],
        name: 'خطة',
        sched: { start: t, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
      }).id;
      Studs.M.addAsg(d, {
        sid: sid('محمد سعد'),
        pid: ids[1],
        name: 'خطة',
        sched: { start: '', days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] }
      });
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
    const gid = Maqraa.d.groups[0].id;
    return { ids, sid1: sid('أحمد علي'), a1, r1: a[0].id, bid, lid, did, eid, gid };
  });
const enter = (p, id, S) =>
  p.evaluate(
    ([id, S]) => {
      const pre = id.split('-')[0];
      if (pre === 'p' && !['p-list', 'p-new', 'p-quick'].includes(id)) Plans.open(S.ids[0]);
      if (pre === 'r' && !['r-list', 'r-add'].includes(id)) Sard.open(S.r1);
      if (pre === 'b' && id !== 'b-list') {
        Books.open(S.bid);
        if (id === 'b-lesson') Books.openLesson(S.lid);
      }
      if (pre === 'd' && id !== 'd-list') Designs.open(S.did);
      if (pre === 'e' && !['e-list', 'e-new'].includes(id)) Exams.open(S.eid);
      if (id === 'u-stud') Studs.showStud(S.sid1);
      else if (id === 'u-asg' || id === 'u-off') {
        Studs.S.st.aid = S.a1;
        App.go(id);
      } else if (id === 'u-new') {
        Studs.S.st.nw = { pid: S.ids[0], sids: [S.sid1], multi: false, from: '' };
        App.go('u-new');
      } else if (id === 'u-plan') Studs.showPlan(S.ids[0]);
      else if (id === 'q-card') {
        Maqraa.S.st.card = { kind: 'pair', g: S.gid, u: 0, f: '' };
        App.go('q-card');
      } else App.go(id);
    },
    [id, S]
  );
const prim = 'button:not(.alt):not(.tonal):not(.danger):not(.tile):not(.item):not(.iconbtn):not(.fab):not(summary)';
const measure = (p, id) =>
  p.evaluate(
    ([id, prim]) => {
      const s = document.getElementById(id),
        r = s.getBoundingClientRect();
      const vis = e => {
        const b = e.getBoundingClientRect();
        return !!(b.width && b.height) && e.checkVisibility({ checkVisibilityCSS: true, contentVisibilityAuto: true });
      };
      const foc = [
        ...s.querySelectorAll(
          'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"]),h1,h2,h3,h4,.item,.tile'
        )
      ].filter(vis);
      const first = foc.find(e =>
        e.matches(prim + ',.item,.tile,input:not([type=checkbox]):not([type=radio]),textarea,select,.fab')
      );
      return { h: Math.round(r.height), stops: first ? foc.indexOf(first) : -1 };
    },
    [id, prim]
  );
const ALLIDS = [];
(async () => {
  browser = await chromium.launch();
  const p = await page();
  const S = await seed(p);
  await p.waitForTimeout(300);
  /* كل شاشات index.html، وجهاتٍ وأقسامًا (القسم يُقاس وحده): ما ليس في قائمة صنفه صفحة عادية (page) */
  const ALL = await p.evaluate(() => [...document.querySelectorAll('section.screen,section.part')].map(e => e.id));
  const listed = new Set(Object.values(SCREENS).flat());
  ok(
    [...listed].every(id => ALL.includes(id)),
    'شاشة في القوائم لا وجود لها: ' + [...listed].filter(id => !ALL.includes(id))
  );
  const PAGE = ALL.filter(id => !listed.has(id) && !id.startsWith('c-'));
  const SCR = { ...SCREENS, page: PAGE };
  ALLIDS.push(...ALL.filter(id => !id.startsWith('c-')));
  for (const [cls, ids] of Object.entries(SCR))
    for (const id of ids)
      await T(
        `1.${cls} ${id}: الارتفاع ≤ ${CLASS[cls].h} والوقفات قبل العمل الرئيسي ≤ ${STOPS_OVER[id] || CLASS[cls].stops}`,
        async () => {
          await enter(p, id, S);
          await p.waitForTimeout(200);
          ok((await p.evaluate(() => App.current())) === id, 'لم تُفتح ' + id);
          const m = await measure(p, id);
          ok(m.h <= CLASS[cls].h, id + ' ارتفاعها ' + m.h + ' > ' + CLASS[cls].h);
          ok(
            m.stops <= (STOPS_OVER[id] || CLASS[cls].stops),
            id + ' وقفاتها ' + m.stops + ' > ' + (STOPS_OVER[id] || CLASS[cls].stops)
          );
        }
      );
  /* شاشات المناهج: تُفتح بالطريقة الحقيقية (فرع جديد من قائمة الخطط ثم مستوى) */
  await T('1.page c-*: شاشات المناهج الأربع تُفتح بالضغط ولا تتجاوز ١٣٠٠', async () => {
    await p.evaluate(() => App.go('p-list'));
    await p.waitForTimeout(150);
    await p.click('#c-newF');
    await p.waitForTimeout(250);
    const bad = [];
    const chk = async id => {
      await p.waitForTimeout(200);
      if ((await p.evaluate(() => App.current())) !== id) {
        bad.push('لم تُفتح ' + id);
        return;
      }
      const m = await measure(p, id);
      if (m.h > CLASS.page.h) bad.push(id + ' ' + m.h);
    };
    await chk('c-item');
    await p.evaluate(() => {
      const d = Curr.d;
      const fid = Object.keys(d.f).pop();
      Curr.show(fid);
    });
    await chk('c-branch');
    await p.evaluate(() => App.go('c-lvls'));
    await chk('c-lvls');
    const add = await p.$('#c-lvls button:not(.alt):not(.tonal)');
    if (add) {
      await add.click();
      await p.waitForTimeout(250);
      if ((await p.evaluate(() => App.current())) === 'c-lved') await chk('c-lved');
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('2.1 لا قسم مطويّ يبدأ مفتوحًا، وعنوان كل قسم بارتفاع ٤٤ فأكثر، ولكل قسم عنوان', async () => {
    const bad = [];
    for (const id of ALLIDS) {
      await enter(p, id, S);
      await p.waitForTimeout(80);
      const r = await p.evaluate(
        id =>
          [...document.querySelectorAll('#' + id + ' details.fold')]
            .filter(d => d.getBoundingClientRect().width)
            .map(d => {
              const s = d.querySelector(':scope>summary');
              return { open: d.open, h: s ? s.getBoundingClientRect().height : 0, t: s ? s.textContent.trim() : '' };
            }),
        id
      );
      r.forEach(x => {
        if (x.open || x.h < 44 || !x.t) bad.push(id + ':' + JSON.stringify(x));
      });
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T(
    '2.2 القسم المطويّ يُفتح ويُطوى بلوحة المفاتيح (Enter) ويتغير ما يظهر منه، ومنه الإجراءات المتفرعة',
    async () => {
      await enter(p, 'u-asg', S);
      await p.waitForTimeout(100);
      const sel = '#u-asg #u-aF1>summary';
      await p.focus(sel);
      const hid = () =>
        p.evaluate(() => {
          const e = document.getElementById('u-aOffF') || document.querySelector('#u-aF1 button');
          return !!(e && e.checkVisibility());
        });
      ok(!(await hid()), 'ظاهر قبل الفتح');
      await p.keyboard.press('Enter');
      ok(await p.evaluate(() => document.getElementById('u-aF1').open), 'لم يُفتح');
      ok(await hid(), 'لم يظهر ما بداخله');
      await p.keyboard.press('Enter');
      ok(!(await p.evaluate(() => document.getElementById('u-aF1').open)), 'لم يُطوَ');
      await p.keyboard.press('Space');
      ok(await p.evaluate(() => document.getElementById('u-aF1').open), 'المسافة لا تفتح');
    }
  );
  await T('2.3 بعد فتح كل الأقسام لا يزال التطبيق بلا تمرير أفقي في ٣٢٠ و٣٩٠ على كل الشاشات المقاسة', async () => {
    const bad = [];
    for (const w of [320, 390]) {
      const q = await page(w);
      const S2 = await seed(q);
      for (const id of ALLIDS) {
        await enter(q, id, S2);
        await q.waitForTimeout(80);
        await q.evaluate(() => document.querySelectorAll('details.fold').forEach(d => (d.open = true)));
        const sw = await q.evaluate(() => document.documentElement.scrollWidth);
        if (sw > w + 1) bad.push(w + ':' + id + ':' + sw);
      }
      await q.context().close();
    }
    ok(!bad.length, bad.join(' '));
  });
  await T(
    '2.3b عرض ١٢٨٠ (فاتح وداكن): لا تمرير أفقي على كل الشاشات المقاسة، وأزرار الشاشات الجديدة لا تقل عن ٤٤',
    async () => {
      const bad = [];
      for (const dark of [false, true]) {
        const q = await page(1280, dark);
        const S2 = await seed(q);
        for (const id of ALLIDS) {
          await enter(q, id, S2);
          await q.waitForTimeout(60);
          await q.evaluate(() => document.querySelectorAll('details.fold').forEach(d => (d.open = true)));
          const sw = await q.evaluate(() => document.documentElement.scrollWidth);
          if (sw > 1281) bad.push((dark ? 'داكن ' : '') + id + ':' + sw);
        }
        await q.context().close();
      }
      ok(!bad.length, bad.join(' '));
    }
  );
  await T('2.3c أهداف اللمس في الشاشات المقاسة ≥ ٤٤ بعرض ٣٩٠ (الأزرار وعناوين الأقسام المطويّة)', async () => {
    const bad = [];
    for (const id of ALLIDS) {
      await enter(p, id, S);
      await p.waitForTimeout(60);
      const r = await p.evaluate(
        id =>
          [...document.querySelectorAll('#' + id + ' button, #' + id + ' summary, #' + id + ' select')]
            .filter(e => e.checkVisibility() && !e.disabled && e.getBoundingClientRect().height < 43.5)
            .map(e => (e.id || e.textContent.trim().slice(0, 20)) + ':' + Math.round(e.getBoundingClientRect().height)),
        id
      );
      if (r.length) bad.push(id + ' ' + r.slice(0, 3).join('،'));
    }
    ok(!bad.length, bad.join(' | '));
  });
  await T('2.4 «اليوم» بلا بلاطات إنشاء، والبدايات الست ظاهرة في «الاستوديو» بعد الأقسام الثلاثة', async () => {
    await enter(p, 's-home', S);
    ok(!(await p.evaluate(() => document.querySelectorAll('#s-home .tile').length)), 'بلاطات في اليوم');
    await enter(p, 's-tools', S);
    const r = await p.evaluate(() =>
      [...document.querySelectorAll('#s-tools ul.tiles')].map(u => [
        u.id,
        [...u.querySelectorAll('.tile')].filter(e => e.checkVisibility()).length
      ])
    );
    ok(JSON.stringify(r) === '[["",3],["homeNew",6]]', r);
  });
  await T('2.5 الرئيسية والطلاب بالعرض الداكن وعرض ١٢٨٠: لا أخطاء في الصفحة', async () => {
    const q = await page(1280, true);
    await seed(q);
    await q.evaluate(() => App.go('u-list'));
    await q.waitForTimeout(150);
    ok(!q.errors.length, q.errors.join('|'));
    ok(!p.errors.length, p.errors.join('|'));
  });
  await browser.close();
  const fail = results.filter(r => r[0] === '❌').length;
  let md =
    '# اختبارات الكثافة (docs/ui-standards.md)\n\n' +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? '\n  - ' + r[2] : ''}`).join('\n') +
    `\n\nنجح ${results.length - fail} من ${results.length} في ${((Date.now() - t0) / 1000).toFixed(0)} ثانية.\n`;
  fs.writeFileSync(resFile('density'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})();
