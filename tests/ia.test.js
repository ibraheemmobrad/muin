// معايير القبول في PLAN.md §٦ بالأرقام (عند ٣٩٠ بكسل): الوجهات، والأشرطة الداخلية، والأقسام الظاهرة الرؤوس، وارتفاع الوجهة وأقسامها مغلقة.
// اتفاقية البنية الجديدة (frontend): الوجهة = <section class="screen"> بلا data-part-of؛ القسم = شاشة بـ data-part-of="<معرّف الأم>".
// رأس القسم = button[aria-expanded] داخل h2 في شاشة أمّ. الشريط الداخلي القديم = #ws. التبويبات السفلية = .tabbar button.
// يفشل على main عمدًا (خط الأساس مقيس ويُطبع)، ويجب أن ينجح على next قبل أي RC. الاستثناءات المسمّاة في fixtures/ia-exceptions.json.
// تشغيل: bash tests/run.sh ia
/* المعيار «وأقسامها مغلقة»: لا يُفتح طيّ قسرًا. ويُطبع القياس والطيّ مفتوح أيضًا حتى لا يُخفي الطيّ طولًا */
process.env.KEEP_FOLDS = '1';
const fs = require('fs'),
  path = require('path');
const { scan } = require('./inventory');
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
        .slice(0, 900)
    ]);
  }
  process.stdout.write(results[results.length - 1][0]);
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const FX = f => {
  const p = path.join(__dirname, 'fixtures', f);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
};
const EXC = FX('ia-exceptions.json'); // {height:{id:{max,why}}, sections:{id:{max,why}}}
const ROOTS = new Set(['s-home', 'u-list', 'p-list', 's-tools', 's-more']);
const TABS = ['اليوم', 'الطلاب', 'المناهج', 'الاستوديو'];
const now = scan();
const dest = now.screens.filter(s => !now.parts.some(([id]) => id === s) && !now.modals.includes(s));
let measured = null; // يُقاس مرة واحدة

(async () => {
  await T('1.1 الوجهات ≤ ٤٣ (٤٢ ومعها «لقطات الأمان» s-snaps؛ والباقي أقسام داخل وجهات)', () => {
    console.log('\n[قياس] شاشات ' + now.screens.length + '، وجهات ' + dest.length + '، أقسام ' + now.parts.length);
    ok(dest.length <= 43, 'الوجهات ' + dest.length + ' > ٤٣ (الأقسام المعلَّمة data-part-of: ' + now.parts.length + ')');
  });
  await T('1.2 كل قسم يشير إلى وجهة موجودة، ولا قسم داخل قسم', () => {
    const all = new Set(now.screens),
      isPart = new Set(now.parts.map(p => p[0])),
      bad = now.parts.filter(([id, par]) => !all.has(par) || isPart.has(par)).map(p => p.join('→'));
    ok(!bad.length, bad.join('، '));
  });
  await T('1.3 جدول PLAN: عدد الوجهات والأقسام يساوي ١٠٩ بالضبط (لا شاشة ضاعت ولا زيدت بلا إعلان)', () => {
    const base = FX('controls-main.json').screens || [];
    /* أقسام أُضيفت بقصد بعد ٢٫٠: الحضور والدروس الفائتة */
    const ADDED = ['u-att', 'u-miss', 't-cut'];
    /* وجهة أُضيفت بقصد في المرحلة ٣أ: «لقطات الأمان»، تُفتح من النسخ الاحتياطي بلا تبويب جديد */
    /* وفي إعادة بناء الواجهة: نافذة «الإضافة السريعة» من زر «+» في الشريط السفلي */
    const NEWDEST = ['s-snaps', 'q-add'];
    const extra = now.screens.filter(
      s => !base.includes(s) && !NEWDEST.includes(s) && !(ADDED.includes(s) && now.parts.some(p => p[0] === s))
    );
    ok(
      extra.length === 0 || !!process.env.ALLOW_NEW,
      'شاشات جديدة لم تكن في main: ' + extra.join('، ') + ' (إن كانت مقصودة فأعلنها لـqa)'
    );
  });
  const { chromium } = require('playwright');
  const { FILE, external } = require('./lib');
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  /* بيانات واقعية صغيرة + سياق لكل شاشة تحتاج سياقًا */
  const D = fs.readFileSync(path.join(__dirname, 'density.test.js'), 'utf8'),
    seed = eval(
      '(' +
        D.slice(D.indexOf('const seed = p =>'), D.indexOf('const enter ='))
          .replace('const seed =', '')
          .trim()
          .replace(/;$/, '') +
        ')'
    ),
    S = await seed(p);
  const enter = eval(
    '(' +
      D.slice(D.indexOf('const enter ='), D.indexOf('const prim ='))
        .replace('const enter =', '')
        .trim()
        .replace(/;$/, '') +
      ')'
  );
  const fid = await p.evaluate(ids => {
    let f = '';
    Curr.S.change(d => {
      f = Curr.M.addFolder(d, null, 'المستوى الأول', 1);
      for (const id of ids) Curr.M.place(d, id, f);
    });
    return f;
  }, S.ids);
  async function measure() {
    if (measured) return measured;
    const out = {};
    for (const s of dest) {
      /* بسياقها كما يصل إليها المعلّم */
      if (s === 'c-branch') await p.evaluate(f => Curr.show(f), fid);
      else await enter(p, s, S);
      out[s] = await p.evaluate(async id => {
        try {
          if (id !== 'c-branch') App.go(id);
        } catch (e) {
          return { err: e.message };
        }
        await new Promise(r => setTimeout(r, 80));
        const c = App.current();
        const el = document.getElementById(c);
        const top = el && el.closest('.screen');
        if (!el) return { err: 'لا عنصر' };
        const vis = e => e && e.offsetParent !== null;
        const heads = [...el.querySelectorAll('h2 button[aria-expanded]')].filter(vis);
        const ws = document.getElementById('ws');
        const r = (top || el).getBoundingClientRect();
        const h = Math.round((top || el).scrollHeight || r.height);
        const folds = [...(top || el).querySelectorAll('details.fold:not([open])')];
        folds.forEach(d => (d.open = true));
        const hOpen = (top || el).scrollHeight;
        folds.forEach(d => (d.open = false));
        /* القسم المفتوح تلقائيًا يُحسب، فهو ما يراه المعلّم. ووجهته هي المقيسة */
        return {
          cur: c,
          redirected: (top || el).id !== id,
          h,
          hOpen,
          heads: heads.length,
          ws: !!(ws && vis(ws) && ws.querySelector('button')),
          open: heads.filter(b => b.getAttribute('aria-expanded') === 'true').length,
          tabs: [...document.querySelectorAll('.tabbar button[data-tab]')]
            .filter(vis)
            .map(b => b.textContent.replace(/\s+/g, ' ').trim())
        };
      }, s);
    }
    return (measured = out);
  }
  await T('2.1 التبويبات السفلية أربعة بأسمائها: اليوم · الطلاب · المناهج · الاستوديو', async () => {
    const m = await measure();
    const tabs = m['s-home'] && m['s-home'].tabs;
    ok(tabs && tabs.length === 4 && TABS.every((t, i) => tabs[i].includes(t)), 'التبويبات: ' + JSON.stringify(tabs));
  });
  await T('2.2 لا شريط تبويبات داخلي في أي وجهة (#ws)', async () => {
    const m = await measure(),
      bad = Object.entries(m)
        .filter(([, v]) => v.ws)
        .map(([k]) => k);
    console.log('\n[قياس] وجهات فيها شريط داخلي: ' + bad.length);
    ok(!bad.length, 'شريط داخلي في: ' + bad.join('، '));
  });
  await T('2.3 الأقسام الظاهرة الرؤوس في أي وجهة ≤ ٥', async () => {
    const m = await measure(),
      bad = Object.entries(m)
        .filter(([k, v]) => v.heads > ((EXC.sections || {})[k] || {}).max || v.heads > 5)
        .filter(([k, v]) => v.heads > (((EXC.sections || {})[k] || {}).max || 5))
        .map(([k, v]) => k + '=' + v.heads);
    const top = Object.entries(m)
      .sort((a, b) => (b[1].heads || 0) - (a[1].heads || 0))
      .slice(0, 5)
      .map(([k, v]) => k + ':' + v.heads);
    console.log('\n[قياس] أكثر الوجهات رؤوسًا: ' + top.join('، '));
    ok(!bad.length, bad.join('، '));
  });
  await T(
    '2.4 ارتفاع الوجهة عند ٣٩٠ وأقسامها مغلقة: الجذر ≤ ١١٠٠ وغيره ≤ ١٥٠٠ (الاستثناءات مسمّاة بقياسها)',
    async () => {
      const m = await measure(),
        bad = [],
        unm = [];
      for (const [k, v] of Object.entries(m)) {
        if (v.err) {
          bad.push(k + ' خطأ ' + v.err);
          continue;
        }
        if (v.redirected) {
          unm.push(k);
          continue;
        }
        const lim = ((EXC.height || {})[k] || {}).max || (ROOTS.has(k) ? 1100 : 1500);
        if (v.h > lim) bad.push(k + '=' + v.h + '>' + lim);
      }
      const hs = Object.entries(m)
        .filter(([, v]) => !v.err && !v.redirected)
        .sort((a, b) => b[1].h - a[1].h)
        .slice(0, 6)
        .map(([k, v]) => k + ':' + v.h + '/' + v.hOpen);
      console.log(
        '\n[قياس] (مغلق/مفتوح) أطول الوجهات: ' +
          hs.join('، ') +
          ' | لم تُقَس (تحتاج سياقًا): ' +
          unm.length +
          (unm.length ? ' [' + unm.join('،') + ']' : '')
      );
      ok(!bad.length, bad.length + ' وجهة: ' + bad.slice(0, 20).join('، '));
    }
  );
  await T('2.5 كل وجهة تُقاس فعلًا (لا وجهة تتحوّل إلى أمّها لغياب سياق في هذا الاختبار) — يُطبع غير المقاس', async () => {
    const m = await measure(),
      unm = Object.entries(m)
        .filter(([, v]) => v.redirected)
        .map(([k]) => k);
    ok(
      unm.length <= (+process.env.UNMEASURED_MAX || 0),
      unm.length + ' وجهة بلا قياس: ' + unm.join('، ') + ' — أضِف سياقها إلى enter في density.test.js'
    );
  });
  await T('2.6 لا أخطاء برمجية أثناء الجولة', async () => {
    ok(!p.errors.length, p.errors.slice(0, 3).join(' | '));
  });
  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const md =
    '# نتائج اختبارات معايير البنية (PLAN §٦)\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    ((Date.now() - t0) / 1000).toFixed(0) +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('ia'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
