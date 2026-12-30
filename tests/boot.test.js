// اختبارات «أعد فتح التطبيق بعد الحفظ»: بيانات واقعية كبيرة تُحفظ ثم يُفتح التطبيق من جديد.
// الفكرة: أخطر ما فاتنا حال يُحسب عند الإقلاع قبل تحميل البيانات فيبقى خاطئًا («خطته بلا تاريخ» وهي مؤرّخة).
// نقارن ما يُعرض لحظة الجاهزية بما يُعرض بعد الاستقرار، ونتحقق أن الإقلاع وحده لا يكتب شيئًا، وأن فتحه مرتين لا يغيّر شيئًا،
// ونقيس زمن الجاهزية والذاكرة على بيانات حجمها حجم حلقة حقيقية كبيرة.
// تشغيل: bash tests/run.sh boot      (يشترط npm run build)
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const { FILE, external, results: resFile } = require('./lib');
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
async function open(ctx, wait = true) {
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => r.abort());
  const s = Date.now();
  await p.goto(FILE);
  if (wait) await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  p.readyMs = Date.now() - s;
  return p;
}
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));
const norm = s => s.replace(/\s+/g, ' ').trim();
const W = (p, ms) => p.waitForTimeout(ms || 150);

/** بيانات واقعية: n طالبًا في ٦ مجموعات، و١٢ خطة (ماضية وجارية ومستقبلية ومنتهية وبلا تاريخ)، وإسناد لكل طالب، وإجازات */
async function seed(p, n) {
  return p.evaluate(async n => {
    await PlanCore.init();
    const T = Plans.asg.today(),
      add = (d, k) => Plans.asg.addDays(d, k);
    const spec = [
      ['الحزب ٦٠', 20, -30],
      ['الحزب ٥٩', 15, -5],
      ['الحزب ٥٨', 10, 0],
      ['الحزب ٥٧', 12, 7],
      ['الحزب ٥٦', 8, -60],
      ['الحزب ٥٥', 30, -3],
      ['الحزب ٥٤', 5, -1],
      ['الحزب ٥٣', 9, 14],
      ['الحزب ٥٢', 7, -20],
      ['الحزب ٥١', 6, -2],
      ['الحزب ٥٠', 10, 3],
      ['الحزب ٤٩', 4, '']
    ];
    const pids = [],
      starts = [];
    for (const [por, k, off] of spec) {
      await Plans.create({ type: 'split', portion: por, n: k, extra: 'end', snap: false, rev: false, ms: 'auto' });
      const P = Plans.plan;
      const st = off === '' ? '' : add(T, off);
      if (st) P.sched = { start: st, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg' };
      Plans.save();
      pids.push(P.id);
      starts.push(st);
    }
    const names = [];
    for (let i = 0; i < n; i++) names.push('طالب ' + (i + 1));
    const sids = [];
    Studs.S.change(d => {
      for (let g = 0; g < 6; g++) {
        const gid = Studs.M.addGroup(d, 'مجموعة ' + (g + 1));
        const part = names.filter((_, i) => i % 6 === g);
        Studs.M.addStuds(d, part, gid);
      }
    });
    names.forEach(nm => sids.push(Studs.byName(nm).id));
    let undated = 0;
    Studs.S.change(d => {
      sids.forEach((sid, i) => {
        const k = i % pids.length;
        const st = starts[k];
        if (!st) undated++;
        Studs.M.addAsg(d, {
          sid,
          pid: pids[k],
          name: 'خطة ' + k,
          sched: st ? { start: st, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] } : null
        });
      });
    });
    Store.set('muin-hol', JSON.stringify({ v: 1, list: [{ id: 'h1', name: 'إجازة', f: add(T, 10), t: add(T, 12) }] }));
    await Store.flush();
    return { pids, sids, undated, T };
  }, n);
}
const dump = p =>
  p.evaluate(() => {
    const o = {};
    for (const k of Store.keys()) o[k] = Store.get(k);
    return o;
  });
const SCREENS = ['s-home', 'u-list', 'u-groups', 'u-need', 'p-daily', 'p-list'];
/** نصوص الشاشات الآن (يُفتح كل منها كما يفتحه المعلّم) */
const snap = p =>
  p.evaluate(async S => {
    const o = {};
    for (const s of S) {
      App.go(s);
      await new Promise(r => setTimeout(r, 60));
      const el = document.getElementById(s);
      o[s] = el ? el.innerText.replace(/\s+/g, ' ').trim() : '(لا شاشة)';
    }
    App.go('s-home');
    return o;
  }, SCREENS);

(async () => {
  browser = await chromium.launch();
  const N = +process.env.BOOT_N || 120;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  let info, before;
  {
    const p = await open(ctx);
    info = await seed(p, N);
    await W(p, 800);
    before = await dump(p);
    noErr(p);
    await p.close();
  }

  await T(
    '1.1 بعد إعادة الفتح: كل الشاشات الرئيسة تعرض في لحظة الجاهزية ما تعرضه بعد الاستقرار (لا حال يُحسب قبل تحميل البيانات)',
    async () => {
      const p = await open(ctx);
      const early = await snap(p);
      await W(p, 4000);
      const late = await snap(p);
      const diff = SCREENS.filter(s => early[s] !== late[s]);
      ok(
        !diff.length,
        'شاشات تغيّر نصها بعد الاستقرار: ' +
          diff.map(s => s + ' [' + early[s].slice(0, 80) + ' ⇒ ' + late[s].slice(0, 80) + ']').join(' | ')
      );
      noErr(p);
      await p.close();
    }
  );

  await T(
    '1.2 بعد إعادة الفتح: لا «بلا تاريخ» إلا بعدد الإسنادات التي بلا تاريخ فعلًا، ولا «بلا تاريخ بدء» لخطة مؤرّخة',
    async () => {
      const p = await open(ctx);
      await W(p, 1500);
      const r = await p.evaluate(() => {
        const a = Studs.d.asg;
        const und = a.filter(x => !Plans.asg.info(x.id).first).length;
        return { n: a.length, und, stale: a.filter(x => x.sched && x.sched.start && !Plans.asg.info(x.id).ok).length };
      });
      eq(r.n, N, 'عدد الإسنادات');
      eq(r.stale, 0, 'مؤرّخة وحالها فاشل');
      eq(r.und, info.undated, 'بلا تاريخ فعلًا');
      const t = await p.evaluate(() => {
        App.go('u-list');
        return document.getElementById('u-list').innerText;
      });
      ok(
        !/بلا تاريخ بدء/.test(t.replace(/خطته بلا تاريخ بدء/, '')) ||
          (t.match(/بلا تاريخ بدء/g) || []).length <= info.undated,
        'عدد «بلا تاريخ بدء» في قائمة الطلاب أكبر من الحقيقي'
      );
      noErr(p);
      await p.close();
    }
  );

  await T('1.3 الإقلاع وحده لا يكتب شيئًا: المفاتيح وقيمها كما حُفظت بعد فتحين متتاليين (عدا ما يُسجَّل عمدًا)', async () => {
    const IGN = /^(muin-moved|muin-bk-|muin\.|muin-apptheme)/;
    for (let i = 0; i < 2; i++) {
      const p = await open(ctx);
      await W(p, 2500);
      const now = await dump(p);
      await p.close();
      const bad = [];
      for (const k of new Set([...Object.keys(before), ...Object.keys(now)])) {
        if (IGN.test(k)) continue;
        if (before[k] !== now[k]) bad.push(k + (k in before ? (k in now ? ' تغيّرت' : ' حُذفت') : ' أُضيفت'));
      }
      ok(!bad.length, 'الفتح رقم ' + (i + 1) + ' غيّر: ' + bad.slice(0, 8).join('، '));
    }
  });

  await T('1.4 عدد الطلاب والإسنادات والخطط والإجازات يبقى كما حُفظ، وأسماء الطلاب بلا فقد', async () => {
    const p = await open(ctx);
    await W(p, 800);
    const r = await p.evaluate(() => ({
      s: Studs.d.list.length,
      a: Studs.d.asg.length,
      g: Studs.d.groups.length,
      p: Plans.list ? Plans.list.length : -1,
      h: PlanDraw.holDays().size,
      names: Studs.d.list
        .map(x => x.name)
        .sort()
        .join('|')
    }));
    eq([r.s, r.a, r.g], [N, N, 6]);
    ok(r.h === 3, 'الإجازة ٣ أيام: ' + r.h);
    const want = Array.from({ length: N }, (_, i) => 'طالب ' + (i + 1))
      .sort()
      .join('|');
    ok(r.names === want, 'الأسماء اختلفت');
    noErr(p);
    await p.close();
  });

  await T('1.5 الأداء على بيانات كبيرة: زمن الجاهزية والذاكرة ضمن الحد (يطبع القيم المقيسة)', async () => {
    const p = await open(ctx);
    await W(p, 1500);
    const m = await p.evaluate(() => ({
      heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1,
      nodes: document.getElementsByTagName('*').length
    }));
    console.log('\n[قياس] N=' + N + ' جاهزية=' + p.readyMs + 'ms heap=' + m.heap + 'MB عقد DOM=' + m.nodes);
    ok(p.readyMs < 20000, 'الجاهزية بطيئة: ' + p.readyMs + 'ms');
    ok(m.heap < 0 || m.heap < 400, 'ذاكرة JS كبيرة: ' + m.heap + 'MB');
    const t = Date.now();
    await p.evaluate(() => {
      App.go('u-list');
    });
    await p.waitForFunction(() => document.querySelectorAll('#u-list li').length > 0);
    const go = Date.now() - t;
    console.log('[قياس] فتح قائمة الطلاب=' + go + 'ms');
    ok(go < 5000, 'قائمة الطلاب بطيئة: ' + go + 'ms');
    noErr(p);
    await p.close();
  });

  await T(
    '1.6 تراجع الإصدار: نسخة الصفحة القديمة التي لا تعرف مفتاحًا جديدًا لا تمحوه (مفتاح مجهول يبقى بعد فتح وحفظ)',
    async () => {
      const p = await open(ctx);
      await p.evaluate(() => {
        Store.set('muin-future-key', '{"v":99,"x":1}');
      });
      await p.evaluate(() => Store.flush());
      await p.close();
      const q = await open(ctx);
      await q.evaluate(() => {
        Studs.S.change(d => {
          Studs.M.addStuds(d, ['طالب جديد']);
        });
      });
      await q.evaluate(() => Store.flush());
      await p.context();
      const v = await q.evaluate(() => Store.get('muin-future-key'));
      eq(v, '{"v":99,"x":1}', 'المفتاح المجهول بقي');
      await q.evaluate(() => {
        Studs.S.change(d => {
          d.list = d.list.filter(x => x.name !== 'طالب جديد');
        });
        Store.remove('muin-future-key');
      });
      await q.evaluate(() => Store.flush());
      noErr(q);
      await q.close();
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات الإقلاع وإعادة الفتح\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(resFile('boot'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
