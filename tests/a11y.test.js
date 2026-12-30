// اختبارات الوصول (docs/a11y-spec.md): كل وجهة وكل قسم وكل نافذة في الصفحة، بلا قائمة مكتوبة باليد.
//   ONLY=2,7 node tests/a11y.test.js   مجموعتان      FILE_URL=file:///… ملف آخر
// لا تُغني عن قارئ شاشة حقيقي: تفحص التركيز والأسماء والحالات وما يُكتب في منطقة الإعلان.
process.env.KEEP_FOLDS = '1';
const path = require('path'),
  fs = require('fs');
const { FILE, results: resFile } = require('./lib');
const X = require('../tools/a11y/tree'),
  A = require('../tools/a11y/app');
const file = process.env.FILE_URL || FILE,
  ONLY = process.env.ONLY || '';
const results = [],
  t0 = Date.now();
const ok = (c, m) => {
  if (!c) throw new Error(m);
};
const none = (bad, m = '') => ok(!bad.length, m + bad.length + ': ' + bad.slice(0, 25).join(' | '));
async function T(name, f) {
  if (ONLY && !ONLY.split(',').some(o => name.startsWith(o))) return;
  try {
    await f();
    results.push(['✅', name]);
  } catch (e) {
    results.push([
      '❌',
      name,
      String(e.message || e)
        .split('\n')[0]
        .slice(0, 1800)
    ]);
  }
  process.stdout.write('.');
}
/* في الوقفات التي لها سبب: المعرّف ← الحد */
const STOPS = {};
/* أقسام لا تُفتح برابط بلا سياق ليس في البيانات التجريبية */
const NEED = { 'c-lved': 'مستوى مفتوح' };
/* أول ما يُفعل في الشاشة: رأس القسم زر، فيُعدّ */
const DAILY = ['s-home', 'u-list', 'u-stud', 'r-list', 'p-daily', 'r-student'];

(async () => {
  const { browser, page: p, S } = await A.open({ file });
  const wait = ms => p.waitForTimeout(ms),
    cur = () => p.evaluate(() => App.current()),
    foc = () => X.focus(p),
    enter = async (id, ms = 120) => {
      await A.enter(p, id, S);
      await wait(ms);
    };
  const M = await p.evaluate(() => ({
    dest: [...document.querySelectorAll('.screen')].map(e => e.id),
    part: [...document.querySelectorAll('.part')].map(e => ({
      id: e.id,
      of: e.dataset.partOf,
      ctx: e.hasAttribute('data-ctx')
    })),
    dlg: [...document.querySelectorAll('dialog')].map(e => e.id)
  }));
  const head = id => p.locator(`#${id} > .part-h > button`);
  const all = [...M.dest, ...M.part.map(x => x.id)];

  await T('1.1 رابط التخطي يبقى في الشاشة ويضع التركيز على عنوانها', async () => {
    await enter('p-hub');
    const a = await cur();
    await p.focus('.skip');
    await p.keyboard.press('Enter');
    await wait(250);
    ok((await cur()) === a, 'غادر الشاشة إلى ' + (await cur()));
    ok((await foc()).id === 'scrTitle', 'التركيز على ' + JSON.stringify(await foc()));
  });
  await T(
    '1.2 كل وجهة: عنوان h1 واحد يطابق عنوان الصفحة، والتركيز عليه أو على خانة كتابة، ولا شيء بينه وبين المحتوى',
    async () => {
      const bad = [];
      for (const id of M.dest) {
        await enter(id);
        const c = await cur();
        if (c !== id) {
          if (!M.part.some(x => x.id === c && x.of === id)) bad.push(`${id} فتح ${c}`);
          continue;
        }
        const f = await foc(),
          t = await X.flatTree(p),
          h1 = t.filter(e => e.role === 'heading' && e.st.level === 1);
        if (h1.length !== 1 || !h1[0].name) bad.push(`${id} عناوين h1: ${h1.length}`);
        else if (id !== 's-home' && !(await p.title()).includes(h1[0].name))
          bad.push(`${id} عنوان الصفحة لا يذكر «${h1[0].name}»`);
        if (f.lost || !(f.id === 'scrTitle' || /INPUT|TEXTAREA/.test(f.tag)))
          bad.push(`${id} التركيز ${f.tag}#${f.id}`);
        const a = t.findIndex(e => e.role === 'heading' && e.st.level === 1),
          b = t.findIndex(e => e.role === 'main' && e.kind === 'open'),
          mid = t.slice(a + 1, b).filter(X.isStop);
        if (mid.length) bad.push(`${id} ${mid.length} وقفة بين العنوان والمحتوى`);
      }
      none(bad);
    }
  );
  await T(
    '1.3 منطقة تنقل واحدة في الصفحة، وتبويبات الشاشة (≤ ٤) كاملة: لكل تبويب لوحة، واللوحة الظاهرة واحدة',
    async () => {
      const bad = [];
      for (const id of M.dest) {
        await enter(id, 40);
        const r = await p.evaluate(() => {
          const vis = e => e.checkVisibility();
          const nav = [...document.querySelectorAll('nav,[role=navigation]')].filter(vis).length;
          const lists = [...document.querySelectorAll('[role=tablist]')].filter(vis);
          const why = [];
          if (lists.length > 1) why.push('أكثر من شريط تبويب');
          for (const l of lists) {
            const tabs = [...l.querySelectorAll('[role=tab]')];
            if (tabs.length < 2 || tabs.length > 4) why.push('عدد التبويبات ' + tabs.length);
            if (tabs.filter(t => t.getAttribute('aria-selected') === 'true').length !== 1)
              why.push('المختار ليس واحدًا');
            const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls') || ''));
            if (
              panels.some(
                x =>
                  !x ||
                  x.getAttribute('role') !== 'tabpanel' ||
                  x.getAttribute('aria-labelledby') !== tabs[panels.indexOf(x)].id
              )
            )
              why.push('لوحة ناقصة أو غير مربوطة');
            if (panels.filter(x => x && !x.hidden).length !== 1) why.push('لوحة ظاهرة غير واحدة');
            if (tabs.filter(t => t.tabIndex === 0).length !== 1) why.push('Tab لا يدخل إلى المختار وحده');
          }
          return { nav, why };
        });
        if (r.nav !== 1 || r.why.length) bad.push(id + ':' + r.nav + ' ' + r.why.join('، '));
      }
      none(bad);
    }
  );
  await T('1.4 الوقفات قبل أول إجراء: ٣ في شاشات كل يوم و٥ في غيرها', async () => {
    const bad = [];
    for (const id of M.dest) {
      await enter(id, 60);
      const t = X.mainOnly(await X.flatTree(p)).filter(X.isStop),
        i = t.findIndex(e => X.INTER.has(e.role) && !e.st.disabled),
        max = STOPS[id] || (DAILY.includes(id) ? 3 : 5);
      if (i > max) bad.push(`${id} ${i} قبل «${t[i].name.slice(0, 25)}»`);
    }
    none(bad);
  });

  await T('2.1 رأس كل قسم: زر داخل h2 له اسم وحال، ويشير إلى جسمه', async () => {
    const bad = await p.evaluate(() =>
      [...document.querySelectorAll('.part')].flatMap(s => {
        const b = s.querySelector(':scope > h2 > button'),
          o = [];
        if (!b) return [s.id + ' بلا رأس'];
        if (!/^(true|false)$/.test(b.getAttribute('aria-expanded'))) o.push(s.id + ' بلا aria-expanded');
        const c = document.getElementById(b.getAttribute('aria-controls'));
        if (!c || !s.contains(c)) o.push(s.id + ' aria-controls');
        if (!b.textContent.trim()) o.push(s.id + ' بلا اسم');
        return o;
      })
    );
    ok(M.part.length > 0, 'لا أقسام في الصفحة');
    none(bad);
  });
  await T(
    '2.2 القسم بلوحة المفاتيح: Enter يفتحه والتركيز باقٍ على رأسه، وإخوته مطويّة، وEsc يطويه ويبقى في الشاشة',
    async () => {
      const bad = [];
      for (const { id, of, ctx } of M.part) {
        if (ctx) continue;
        await enter(of);
        /* قسم في تبويب غير ظاهر: يُختار تبويبه كما يفعل المعلّم */
        await p.evaluate(id => {
          const pan = document.getElementById(id)?.closest('[role=tabpanel][hidden]');
          if (pan) document.querySelector(`[role=tab][aria-controls="${pan.id}"]`)?.click();
        }, id);
        const h = head(id);
        /* رأس أخفاه قسمه لأنه بلا سياق الآن (بطاقة نتيجة قبل النتيجة) */
        if (await p.evaluate(id => document.getElementById(id).hasAttribute('data-ctx'), id)) continue;
        if (!(await h.isVisible())) {
          bad.push(id + ' رأسه مخفي');
          continue;
        }
        const st = () => h.getAttribute('aria-expanded'),
          on = () => h.evaluate(b => b === document.activeElement);
        if ((await st()) === 'true') {
          await h.focus();
          await p.keyboard.press('Enter');
          await wait(60);
        }
        await h.focus();
        await p.keyboard.press('Enter');
        await wait(120);
        const nOpen = await p.evaluate(
          of => document.querySelectorAll(`#${of} .part > h2 > button[aria-expanded=true]`).length,
          of
        );
        const f = await foc();
        if ((await st()) !== 'true' || !(await p.isVisible('#' + id + 'B'))) bad.push(id + ' لم يُفتح');
        else if (!(await on()) && !/INPUT|TEXTAREA/.test(f.tag)) bad.push(`${id} التركيز بعد الفتح ${f.tag}#${f.id}`);
        if (nOpen > 1) bad.push(`${id} مفتوح معه ${nOpen - 1}`);
        await h.focus();
        await p.keyboard.press('Escape');
        await wait(120);
        if ((await st()) !== 'false') bad.push(id + ' Esc لم يطوه');
        if ((await cur()) !== of) bad.push(`${id} Esc خرج إلى ${await cur()}`);
        else if (!(await on())) bad.push(`${id} التركيز بعد الطيّ ${(await foc()).tag}#${(await foc()).id}`);
      }
      none(bad);
    }
  );
  await T('2.3 قسم فُتح برابط من شاشة أخرى: التركيز على رأسه أو حقله، ورجوع واحد يعيد إلى الأصل', async () => {
    const bad = [];
    for (const { id, of } of M.part) {
      /* «الأعمال» لا أقسام فيها، ومنها يُفتح كل شيء بخطوة */
      const from = 's-tools';
      if (NEED[id]) continue;
      await enter(from, 40);
      await enter(id);
      if ((await cur()) !== id) {
        bad.push(`${id} لم يُفتح (${await cur()})`);
        continue;
      }
      const f = await foc();
      if (f.lost || !(await p.evaluate(id => document.getElementById(id).contains(document.activeElement), id)))
        bad.push(`${id} التركيز ${f.tag}#${f.id}`);
      if (!(await head(id).isVisible())) bad.push(id + ' رأسه مخفي وهو مفتوح');
      await p.evaluate(() => App.back({ keep: true }));
      await wait(60);
      if ((await cur()) !== from) bad.push(`${id} الرجوع إلى ${await cur()}`);
      if ((await foc()).lost) bad.push(id + ' ضاع التركيز بعد الرجوع');
    }
    none(bad);
  });

  await T(
    '3.1 النوافذ: اسم، والتركيز داخلها، وTab لا يخرج منها، وما وراءها مخفيّ عن القارئ، وفيها منطقة الإعلان',
    async () => {
      const bad = [];
      for (const id of M.dlg) {
        await enter('s-more');
        await p.focus('.tabbar button');
        await enter(id, 200);
        const inn = () => p.evaluate(id => document.getElementById(id).contains(document.activeElement), id);
        if (!(await p.evaluate(id => document.getElementById(id).matches(':modal'), id))) {
          bad.push(id + ' ليست نافذة حاجزة');
          continue;
        }
        if (!(await inn())) bad.push(id + ' التركيز خارجها');
        const t = await X.flatTree(p),
          d = t.find(e => /dialog/.test(e.role) && e.kind === 'open');
        if (!d || !d.name) bad.push(id + ' بلا اسم');
        if (t.some(e => e.role === 'main' || e.name === 'الأقسام')) bad.push(id + ' ما وراءها مقروء');
        if (!t.some(e => e.role === 'button' && /إغلاق|إلغاء/.test(e.name))) bad.push(id + ' بلا زر إغلاق');
        if (!(await p.evaluate(id => !!document.querySelector(`#${id} [role=status]`), id)))
          bad.push(id + ' بلا منطقة إعلان');
        for (let i = 0; i < 25; i++) {
          await p.keyboard.press('Tab');
          const o = await p.evaluate(
            id =>
              document.activeElement !== document.body && !document.getElementById(id).contains(document.activeElement),
            id
          );
          if (o) {
            bad.push(id + ' Tab خرج منها');
            break;
          }
        }
        await p.keyboard.press('Escape');
        await wait(150);
        if (await p.evaluate(id => document.getElementById(id).open, id)) bad.push(id + ' Esc لم يغلقها');
        if ((await cur()) !== 's-more') bad.push(`${id} بعد Esc ${await cur()}`);
        if ((await foc()).lost) bad.push(id + ' ضاع التركيز بعد الإغلاق');
        if (await p.evaluate(() => !!document.getElementById('status').closest('dialog')))
          bad.push(id + ' بقيت منطقة الإعلان داخلها');
      }
      none(bad);
    }
  );

  await T('4.1 كل الشاشات والأقسام: لا عنصر بلا اسم، ولا قفزة عناوين، ولا رمز يُنطق، ولا وصف يكرر الاسم', async () => {
    const bad = [];
    for (const id of all) {
      await enter(id, 60);
      await p.evaluate(() => document.querySelectorAll('.screen:not([hidden]) details').forEach(d => (d.open = true)));
      await wait(40);
      X.lint(await X.flatTree(p))
        .filter(n => ['بلا اسم', 'قفزة عناوين', 'اسم رمزي', 'رمز يُنطق', 'وصف مكرر'].includes(n.k))
        .forEach(n => bad.push(`${id} ${n.k}: ${n.m}`));
    }
    none(bad);
  });
  await T(
    '4.2 كل مرجع في aria-labelledby وdescribedby وcontrols وfor موجود، ولا معرّف مكرر، ولا tabindex موجب',
    async () => {
      const bad = [];
      for (const id of all) {
        await enter(id, 30);
        bad.push(
          ...(await p.evaluate(id => {
            const o = [];
            for (const a of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'])
              document.querySelectorAll('[' + a + ']').forEach(e =>
                e
                  .getAttribute(a)
                  .split(/\s+/)
                  .filter(Boolean)
                  .forEach(x => document.getElementById(x) || o.push(`${id} ${a}=${x}`))
              );
            const n = {};
            document.querySelectorAll('[id]').forEach(e => (n[e.id] = (n[e.id] || 0) + 1));
            Object.entries(n).forEach(([k, v]) => v > 1 && o.push(`${id} معرّف مكرر ${k}`));
            document.querySelectorAll('[tabindex]').forEach(e => e.tabIndex > 0 && o.push(`${id} tabindex ${e.id}`));
            return o;
          }, id))
        );
      }
      none([...new Set(bad.map(x => x.slice(x.indexOf(' ') + 1)))]);
    }
  );
  await T('4.3 فتح الشاشة لا يعلن أكثر من إعلان واحد، ولا يزيد على ٢٠٠ حرف', async () => {
    const bad = [];
    await X.live(p);
    for (const id of M.dest) {
      await enter(id, 220);
      const l = (await X.live(p)).filter(x => x.seen);
      if (l.length > 1) bad.push(`${id} ${l.length} إعلانات`);
      /* وضع الممتحن يعلن السؤال نفسه كاملًا، وهو ما فُتح لسماعه، وطوله من الآيات التي اختيرت (docs/a11y-spec.md §٦ ي) */
      l.filter(x => x.t.length > (id === 'e-exam' ? 400 : 200)).forEach(x => bad.push(`${id} ${x.t.length} حرفًا`));
    }
    none(bad);
  });
  await T('4.4 axe بلا مخالفة خطيرة في كل شاشة وقسم (فاتح، والأقسام المطويّة مفتوحة)', async () => {
    const bad = [];
    await p.addScriptTag({ path: require.resolve('axe-core') });
    for (const id of all) {
      await enter(id, 60);
      await p.evaluate(() => document.querySelectorAll('.screen:not([hidden]) details').forEach(d => (d.open = true)));
      /* الشاشة تظهر بتدرّج شفافية: يُقاس التباين بعد تمامه */
      await p.evaluate(() => document.getAnimations().forEach(a => a.finish()));
      const r = await p.evaluate(async () =>
        (await axe.run({ include: ['body'] }, { resultTypes: ['violations'] })).violations
          .filter(v => ['serious', 'critical'].includes(v.impact))
          .map(v => v.id + ' ' + v.nodes[0].target)
      );
      r.forEach(x => bad.push(id + ' ' + x));
    }
    none(bad);
  });

  await T('5.1 زر رجوع الجوال: يتبع زر التطبيق خطوة بخطوة، ومن جذر تبويب يعود إلى «اليوم»', async () => {
    await p.evaluate(() => App.go('s-home'));
    await p.evaluate(() => App.go('u-list'));
    await p.evaluate(s => Studs.showStud(s), S.sid1);
    await p.click('#backBtn');
    await wait(150);
    ok((await cur()) === 'u-list', 'زر التطبيق: ' + (await cur()));
    await p.evaluate(() => history.back());
    await wait(300);
    ok((await cur()) === 's-home', 'ضغطة رجوع واحدة من «الطلاب» فتحت ' + (await cur()));
  });
  await T('5.2 الرجوع إلى قائمة يعيد التركيز إلى الصف الذي فُتح منه', async () => {
    await enter('u-list');
    const r = p.locator('#u-list button', { hasText: 'محمد سعد' }).first();
    await r.focus();
    await p.keyboard.press('Enter');
    await wait(150);
    ok((await foc()).id === 'scrTitle', 'فتح الطالب: ' + (await foc()).id);
    await p.keyboard.press('Escape');
    await wait(150);
    ok((await foc()).t.startsWith('محمد سعد'), 'التركيز على «' + (await foc()).t + '»');
  });
  await T('5.3 إعلانان بينهما أقل من نصف ثانية: كلاهما يُكتب في المنطقة', async () => {
    await enter('p-ready', 400);
    await X.live(p);
    await p.evaluate(() => {
      Sard.S.announce('الإعلان الأول.');
      setTimeout(() => Studs.S.announce('الإعلان الثاني.'), 400);
    });
    await wait(1200);
    const t = (await X.live(p)).map(x => x.t).join(' ');
    ok(/الأول/.test(t) && /الثاني/.test(t), 'كُتب: «' + t + '»');
  });
  await T('5.4 الإعلان القديم لا يبقى مقروءًا بعد الانتقال إلى شاشة أخرى', async () => {
    await enter('u-add', 200);
    await p.evaluate(() => Sard.S.announce('إعلان قديم.'));
    await wait(1800);
    await p.evaluate(() => App.go('s-more'));
    await wait(600);
    const t = await p.textContent('#status');
    ok(!/قديم/.test(t), 'بقي «' + t + '»');
  });
  await T('5.5 حذف الطالب: لا مهلة على التأكيد، والتركيز بعده في القائمة، ويُعلن', async () => {
    await enter('u-stud', 200);
    await p.evaluate(() => document.getElementById('u-sttD')?.click());
    await p.focus('#u-sdel');
    await p.keyboard.press('Enter');
    await wait(7000);
    const t = await X.flatTree(p);
    ok(
      t.some(e => e.role === 'button' && /تأكيد|نعم|احذف/.test(e.name) && e.st.focused) ||
        t.some(e => /dialog/.test(e.role)),
      'انتهت المهلة بصمت'
    );
    const lab = await p.evaluate(() => document.activeElement.textContent);
    ok(
      /تأكيد|إلغاء/.test(lab) || t.some(e => /dialog/.test(e.role)),
      'عاد الزر إلى «' + lab + '» بعد ٧ ثوانٍ بلا إعلان'
    );
  });

  /* ٧: نافذة التأكيد (src/ui/ask.ts) */
  const askIt = () =>
    p.evaluate(() => {
      window.__ans = 'ينتظر';
      window
        .ask({ title: 'احذف خطة المراجعة؟', text: 'تُحذف الخطة ولا يُحذف طلابها.', yes: 'احذف الخطة' })
        .then(v => (window.__ans = v));
    });
  const toBtn = async () => {
    await enter('s-more');
  };
  await T('7.1 نافذة التأكيد: سؤالها ووصفها مقروءان، والتركيز على «إلغاء»، ولا مهلة لها', async () => {
    await toBtn();
    await p.focus('#updCheck');
    await askIt();
    await wait(250);
    const t = await X.flatTree(p),
      d = t.find(e => e.role === 'alertdialog');
    ok(d && d.name === 'احذف خطة المراجعة؟' && /ولا يُحذف طلابها/.test(d.desc), JSON.stringify(d));
    ok((await foc()).t === 'إلغاء', 'التركيز على «' + (await foc()).t + '»');
    ok(
      t.some(e => e.role === 'button' && e.name === 'احذف الخطة'),
      'زر الحذف'
    );
    await wait(9000);
    ok((await p.evaluate(() => window.__ans)) === 'ينتظر', 'أُجيب بلا ضغط');
    await p.keyboard.press('Enter');
    await wait(400);
    ok((await p.evaluate(() => window.__ans)) === false, 'إلغاء');
    ok((await foc()).id === 'updCheck', 'التركيز بعد الإلغاء ' + (await foc()).id);
    ok((await cur()) === 's-more', await cur());
  });
  await T(
    '7.2 نافذة التأكيد: Esc ورجوع الجوال إلغاء ويبقى في الشاشة، والتأكيد true، والانتقال بعده لا يختلط بالرجوع',
    async () => {
      await toBtn();
      await p.evaluate(() => {
        window.__fills = 0;
        App.on('s-more', () => window.__fills++);
      });
      for (const [n, f] of [
        ['Esc', () => p.keyboard.press('Escape')],
        ['رجوع الجوال', () => p.evaluate(() => history.back())]
      ]) {
        await p.focus('#updCheck');
        await askIt();
        await wait(200);
        await f();
        await wait(400);
        ok((await p.evaluate(() => window.__ans)) === false, n + ' ' + (await p.evaluate(() => window.__ans)));
        ok((await cur()) === 's-more', n + ' ' + (await cur()));
        ok((await foc()).id === 'updCheck', n + ' التركيز ' + (await foc()).id);
      }
      /* كانت الشاشة تُملأ من جديد بعد الجواب، فيُحذف من بيانات لم تعد معروضة ويضيع الحذف وقد أُعلن */
      ok((await p.evaluate(() => window.__fills)) === 0, 'الشاشة تحت السؤال مُلئت من جديد');
      await p.evaluate(() => {
        window.ask({ title: 'احذف؟', yes: 'احذف' }).then(v => v && App.go('u-list'));
      });
      await wait(200);
      await p.keyboard.press('Shift+Tab');
      ok((await foc()).t === 'احذف', 'Shift+Tab ' + (await foc()).t);
      await p.keyboard.press('Enter');
      await wait(500);
      ok((await cur()) === 'u-list' && (await foc()).id === 'scrTitle', 'بعد التأكيد ' + (await cur()));
    }
  );
  await T('7.3 حذف صف بالتأكيد: التركيز على الصف الذي حلّ مكانه، ثم الذي قبله، ثم عنوان الشاشة', async () => {
    await enter('s-guide');
    await p.evaluate(() => {
      const u = document.createElement('ul');
      u.id = 'x-rows';
      u.innerHTML = '<li><button>أ</button></li><li><button>ب</button></li><li><button>ج</button></li>';
      document.getElementById('s-guide').prepend(u);
      u.addEventListener('click', e =>
        window.askThen(e.target, { title: 'احذف؟', yes: 'احذف' }, () => e.target.closest('li').remove())
      );
    });
    const del = async n => {
      await p.locator('#x-rows button', { hasText: n }).focus();
      await p.keyboard.press('Enter');
      await wait(150);
      await p.keyboard.press('Shift+Tab');
      await p.keyboard.press('Enter');
      await wait(400);
      return (await foc()).t;
    };
    const r = [await del('ب'), await del('ج'), await del('أ')];
    ok(r[0] === 'ج' && r[1] === 'أ' && (await foc()).id === 'scrTitle', r.join(' ثم '));
    await p.evaluate(() => document.getElementById('x-rows').remove());
  });
  await T('7.4 زر يتعطل بعد ضغطه: مؤقتًا يعود إليه التركيز، وعند حدّ القائمة ينتقل إلى جاره', async () => {
    await enter('s-guide');
    await p.evaluate(() => {
      const d = document.createElement('div');
      d.id = 'x-dis';
      d.innerHTML = '<button id="x-a">أ</button><button id="x-b">ب</button>';
      document.getElementById('s-guide').prepend(d);
    });
    const dis = (id, v) => p.evaluate(([id, v]) => void (document.getElementById(id).disabled = v), [id, v]);
    await p.focus('#x-a');
    await dis('x-a', true);
    await wait(150);
    await dis('x-a', false);
    await wait(100);
    ok((await foc()).id === 'x-a', 'بعد التفعيل ' + (await foc()).id);
    await dis('x-a', true);
    await wait(100);
    await p.focus('#x-b');
    await dis('x-a', false);
    await wait(100);
    ok((await foc()).id === 'x-b', 'خُطف التركيز ممن انتقل ' + (await foc()).id);
    await dis('x-a', true);
    await p.evaluate(() => document.getElementById('x-a').focus());
    ok((await foc()).id === 'x-b', 'الجار ' + (await foc()).id);
    await p.evaluate(() => document.getElementById('x-dis').remove());
  });
  await T(
    '7.5 ملء الشاشة في وضع الممتحن: التركيز على السؤال، ثم على زره عند الخروج، ولا يبقى بعد مغادرة الشاشة',
    async () => {
      await enter('e-exam');
      const full = () => p.evaluate(() => !!document.fullscreenElement);
      await p.click('#e-xFull');
      await wait(400);
      ok((await full()) && (await foc()).id === 'e-xStage', 'التركيز ' + (await foc()).id);
      await p.evaluate(() => document.exitFullscreen());
      await wait(400);
      ok((await foc()).id === 'e-xFull', 'بعد الخروج ' + (await foc()).id);
      await p.click('#e-xFull');
      await wait(400);
      await p.evaluate(() => App.go('u-list'));
      await wait(400);
      ok(!(await full()), 'بقي ملء الشاشة');
      ok((await foc()).id === 'scrTitle', 'في الشاشة التالية ' + (await foc()).id);
    }
  );
  await T('5.6 «تحقق من التحديث» يقول نتيجته ويكتبها تحته (سقط عمله مرة في دمج فصار زرًا صامتًا)', async () => {
    await enter('s-more');
    await p.focus('#updCheck');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() =>
      /لا تتحدّث بنفسها|أحدث إصدار|تعذّر|لا اتصال/.test(document.getElementById('status').textContent)
    );
    const r = await p.evaluate(() => ['updSub', 'status'].map(i => document.getElementById(i).textContent));
    ok(r[0] && r[0] === r[1], r.join(' / '));
    if (/^file:/.test(p.url())) ok(/لا تتحدّث بنفسها/.test(r[0]), 'الملف المحمول: ' + r[0]);
    ok((await foc()).id === 'updCheck', 'التركيز ' + (await foc()).id);
  });
  await T('5.7 كل زر في index.html له من يعمل به في الشيفرة', async () => {
    const root = path.resolve(__dirname, '../src'),
      code = fs
        .readdirSync(root, { recursive: true })
        .filter(f => /\.(js|tsx?)$/.test(f))
        .map(f => fs.readFileSync(path.join(root, f), 'utf8'))
        .join('\n');
    const bad = [];
    for (const [, a] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<button\b([^>]*)>/g)) {
      if (/\sdata-(go|back|tab|new|tpl|etpl|qa)\b/.test(a)) continue;
      const id = (a.match(/\bid="([^"]+)"/) || [])[1];
      if (!id) bad.push(a.trim());
      else if (![id, id.replace(/^[a-z]-/, '')].some(n => new RegExp('[\'"`#]' + n + '[\'"`\\s]').test(code)))
        bad.push(id);
    }
    none(bad);
  });
  await browser.close();

  await T('6.1 داكن: axe بلا مخالفة تباين في الوجهات', async () => {
    const d = await A.open({ file, dark: true, reduced: true });
    const bad = [];
    await d.page.addScriptTag({ path: require.resolve('axe-core') });
    for (const id of all) {
      await A.enter(d.page, id, d.S);
      await d.page.waitForTimeout(50);
      const r = await d.page.evaluate(async () =>
        (await axe.run(document, { runOnly: ['color-contrast'] })).violations.map(v => v.nodes[0].target + '')
      );
      r.forEach(x => bad.push(id + ' ' + x));
    }
    await d.browser.close();
    none(bad);
  });
  await T(
    '6.2 تقليل الحركة: لا حركة جارية عند فتح أي وجهة. وألوان النظام: الزر المضغوط يتميز بغير الخلفية',
    async () => {
      const d = await A.open({ file, reduced: true, forced: true });
      const bad = [];
      for (const id of M.dest) {
        await A.enter(d.page, id, d.S);
        const n = await d.page.evaluate(
          () =>
            document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 1)
              .length
        );
        if (n) bad.push(id + ' حركات ' + n);
      }
      const same = await d.page.evaluate(() => {
        const s = document.querySelector('.screen:not([hidden])'),
          mk = v => {
            const b = document.createElement('button');
            b.setAttribute('aria-pressed', v);
            b.className = 'alt';
            b.textContent = 'س';
            s.append(b);
            const c = getComputedStyle(b);
            return [
              c.borderWidth,
              c.borderStyle,
              c.borderColor,
              c.outlineStyle,
              c.outlineWidth,
              c.textDecorationLine,
              c.fontWeight,
              c.forcedColorAdjust,
              c.backgroundColor
            ].join();
          };
        return mk('true') === mk('false');
      });
      if (same) bad.push('aria-pressed لا يُرى في ألوان النظام');
      await d.browser.close();
      none(bad);
    }
  );

  const fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# اختبارات الوصول (docs/a11y-spec.md)\n\nالوجهات ${M.dest.length}، الأقسام ${M.part.length}، النوافذ ${M.dlg.length}.\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? '\n  - ' + r[2] : ''}`).join('\n') +
    `\n\nنجح ${results.length - fail} من ${results.length} في ${((Date.now() - t0) / 1000).toFixed(0)} ثانية.\n`;
  if (!ONLY && !process.env.FILE_URL) fs.writeFileSync(resFile('a11y'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
