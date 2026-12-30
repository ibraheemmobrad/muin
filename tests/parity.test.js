// تكافؤ الوظائف عبر الهدم وإعادة البناء: «لا تُحذف وظيفة» (RULES.md). الأساس: tests/fixtures/controls-main.json (جرد main المجمَّد).
//  ١) (بلا متصفح) كل معرّف عنصر تحكم في main ما زال في المصدر الجديد، أو اسمه في controls-renamed (قديم ← جديد) أو في controls-removed بسبب مكتوب.
//  ٢) كل شاشة من الـ١٠٩ القديمة ما زالت تُفتح بـApp.go(id) ويظهر عنوانها (أو يفتح قسمها داخل أمّها).
//  ٣) (اختياري، ONLY=3) الوصول بالنقر فقط: يمشي من الرئيسية بنقرات حقيقية بلا App.go ويحصي الوجهات التي بلغها.
// ملفات الاستثناء: tests/fixtures/controls-removed.json {id: "سبب"} و controls-renamed.json {القديم: "الجديد"}، ويراجعها qa عند كل دمج.
// تشغيل: bash tests/run.sh parity
const fs = require('fs'),
  path = require('path');
const { scan } = require('./inventory');
const FX = f => {
  const p = path.join(__dirname, 'fixtures', f);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
};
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
const main = FX('controls-main.json'),
  removed = FX('controls-removed.json'),
  renamed = FX('controls-renamed.json');
const now = scan();
const list = o =>
  Object.keys(o).slice(0, 25).join('، ') +
  (Object.keys(o).length > 25 ? ' … (+' + (Object.keys(o).length - 25) + ')' : '');

(async () => {
  await T('1.1 كل عنصر تحكم في main ما زال موجودًا في المصدر (أو مُعاد تسميته/محذوف بسبب مكتوب)', async () => {
    const miss = {};
    for (const [id, v] of Object.entries(main.ids || {})) {
      if (v.kind !== 'control') continue;
      if (now.ids[id] || removed[id] || (renamed[id] && now.ids[renamed[id]])) continue;
      if (Object.keys(now.prefixes).some(p => id.startsWith(p))) continue; // قد يُولَّد بمعرّف مركّب
      miss[id] = v.files[0];
    }
    ok(!Object.keys(miss).length, 'عناصر تحكم مفقودة (' + Object.keys(miss).length + '): ' + list(miss));
  });
  await T('1.2 الاستثناءات موثّقة: كل محذوف له سبب نصي، وكل مُعاد تسميته يشير إلى معرّف موجود', async () => {
    const bad = [];
    for (const [id, why] of Object.entries(removed))
      if (typeof why !== 'string' || why.trim().length < 8) bad.push(id + ': بلا سبب');
    for (const [o, n] of Object.entries(renamed))
      if (!now.ids[n] && !Object.keys(now.prefixes).some(p => n.startsWith(p))) bad.push(o + '→' + n + ' غير موجود');
    for (const id of Object.keys(removed)) if (now.ids[id]) bad.push(id + ' مذكور محذوفًا وهو موجود (احذفه من القائمة)');
    ok(!bad.length, bad.join(' | '));
  });
  await T('1.3 معرّفات الشاشات: كل شاشة قديمة ما زالت قسمًا في index.html (وجهة أو جزءًا من وجهة)', async () => {
    const have = new Set(now.screens),
      miss = (main.screens || []).filter(s => !have.has(s) && !removed[s] && !(renamed[s] && have.has(renamed[s])));
    ok(!miss.length, 'شاشات مفقودة: ' + miss.join('، '));
  });
  await T(
    '1.4 كل معرّف عنصر في main تذكره ملفات الاختبارات الوظيفية ما زال موجودًا (لا اختبار يشير إلى عنصر ضاع)',
    async () => {
      const dir = __dirname,
        files = fs
          .readdirSync(dir)
          .filter(f => /\.test\.js$|exam-ui\.js$/.test(f) && !/^(parity|ia|boot|keys)\./.test(f));
      const inMain = id => main.ids && (main.ids[id] || Object.keys(main.prefixes || {}).some(p => id.startsWith(p)));
      const inNow = id =>
        now.ids[id] ||
        Object.keys(now.prefixes).some(p => id.startsWith(p)) ||
        removed[id] ||
        (renamed[id] && now.ids[renamed[id]]);
      const miss = {};
      for (const f of files) {
        const s = fs.readFileSync(path.join(dir, f), 'utf8');
        for (const m of s.matchAll(/['"`(\s,]#([A-Za-z][\w-]*)/g)) {
          const id = m[1];
          if (inMain(id) && !inNow(id)) (miss[id] = miss[id] || []).push(f.replace('.test.js', ''));
        }
      }
      const keys = Object.keys(miss);
      ok(
        !keys.length,
        'معرّفات تعتمد عليها الاختبارات وضاعت (' +
          keys.length +
          '): ' +
          keys
            .slice(0, 25)
            .map(k => k + '@' + miss[k][0])
            .join('، ')
      );
    }
  );

  const need3 = !process.env.ONLY || /^[23]/.test(process.env.ONLY);
  if (need3) {
    const { chromium } = require('playwright');
    const { FILE, external } = require('./lib');
    browser = await chromium.launch();
    const open = async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
      const p = await ctx.newPage();
      p.errors = [];
      p.on('pageerror', e => p.errors.push(e.message));
      p.on('dialog', d => d.dismiss().catch(() => {}));
      await p.route(external, r => r.abort());
      await p.goto(FILE);
      await p.waitForSelector('body[data-ready]', { timeout: 60000 });
      return p;
    };
    await T(
      '2.1 كل شاشة من الـ١٠٩ تُفتح بـApp.go: لها عنوان وتظهر، ولا تتحوّل إلى غيرها إلا الشاشات التي تحتاج سياقًا (ctx-screens.json)',
      async () => {
        const p = await open();
        const ctx = new Set(FX('ctx-screens.json').screens || []);
        const bad = [],
          redirected = [];
        for (const s of main.screens || []) {
          const r = await p.evaluate(async id => {
            try {
              App.go(id);
            } catch (e) {
              return { err: e.message };
            }
            await new Promise(r => setTimeout(r, 60));
            const c = App.current(),
              el = document.getElementById(c);
            return {
              c,
              title: ((document.getElementById('scrTitle') || {}).textContent || '').trim(),
              vis: !!el && (el.offsetParent !== null || el.getClientRects().length > 0)
            };
          }, s);
          if (r.err) bad.push(s + ' [خطأ ' + r.err + ']');
          else if (r.title.length < 2) bad.push(s + ' [بلا عنوان]');
          else if (!r.vis) bad.push(s + ' [الحالية ' + r.c + ' غير ظاهرة]');
          else if (r.c !== s) {
            redirected.push(s);
            if (!ctx.has(s)) bad.push(s + ' [تحوّلت إلى ' + r.c + ' ولم تكن كذلك في main]');
          }
        }
        console.log('\n[قياس] شاشات تحوّلت إلى غيرها بلا سياق: ' + redirected.length);
        if (process.env.FREEZE)
          fs.writeFileSync(
            path.join(__dirname, 'fixtures', 'ctx-screens.json'),
            JSON.stringify(
              {
                note: 'شاشات في main تتحوّل إلى أمّها حين تُفتح بلا سياق (طالب أو كتاب أو خطة محددة)',
                screens: redirected
              },
              null,
              1
            )
          );
        ok(
          !bad.length,
          bad.length +
            ' شاشة: ' +
            bad.slice(0, 15).join(' | ') +
            (p.errors.length ? ' || أخطاء: ' + p.errors.slice(0, 2).join(';') : '')
        );
        await p.context().close();
      }
    );
    await T(
      '3.1 الوصول بالنقر: كل شاشة كانت تُبلَغ بنقرات حقيقية من الرئيسية في main تبقى كذلك (مسح بلا App.go، ميزانية ٢٤٠ث)',
      async () => {
        const p = await open();
        const DESTR = /حذف|مسح|إفراغ|استبدال|إعادة ضبط|تصفير|أنهِ|إنهاء الكل|امسح/;
        /* بحث بالعرض: أقصر مسار أولًا، وكل وجهة تُستكشف مرة كاملة (كان بالعمق وبحدّ ٤، فيستنفد الوقت في فرع واحد).
         المستكشَف هو الوجهة كلها لا القسم المفتوح وحده، ومعها الشريط السفلي. App.go للعودة إلى مكان بُلغ بالنقر فقط */
        const seen = new Map(), // id ← أول مسار
          done = new Set();
        const budget = Date.now() + 240000;
        const cur = () => p.evaluate(() => App.current());
        const LIST = `(() => {
        const s = document.getElementById(App.current()).closest('.screen,dialog');
        return [...s.querySelectorAll('button,a[href],[role=button],[data-go]'), ...document.querySelectorAll('.tabbar button')];
      })()`;
        const queue = [];
        /* القسم المفتوح تلقائيًا في الوجهة ظاهر حين تُبلَغ */
        const note = async (id, how) => {
          if (seen.has(id)) return;
          seen.set(id, how);
          queue.push(id);
          for (const x of await p.evaluate(() => {
            const s = document.getElementById(App.current()).closest('.screen');
            return s
              ? [
                  s.id,
                  ...[...s.querySelectorAll('.part')]
                    .filter(e => {
                      const b = e.querySelector('.part-b');
                      return b && !b.hidden && b.checkVisibility();
                    })
                    .map(e => e.id)
                ]
              : [];
          }))
            if (!seen.has(x)) {
              seen.set(x, how);
              queue.push(x);
            }
        };
        await p.evaluate(() => App.tab('home')).catch(() => {});
        await note(await cur(), []);
        /* القوائم تُمسح مرة ثانية في الآخر: أول مرة كانت خالية من الاختبار والخطة اللذين صُنعا بعدها، فلم يكن فيها ما يُفتح */
        const again = ['e-list', 'p-list', 't-lessons', 'd-list'];
        while ((queue.length || again.length) && Date.now() < budget) {
          const here = queue.length ? queue.shift() : again.shift();
          if (!seen.has(here)) continue;
          const home = async () => {
            await p.evaluate(h => {
              if (App.current() !== h) App.go(h);
            }, here);
            await p.waitForTimeout(40);
          };
          await home();
          if ((await cur()) !== here) continue; // يحتاج سياقًا ذهب: بُلغ وسُجّل
          const cs = await p.evaluate(
            L =>
              (window.__els = eval(L)) /* العناصر نفسها لا مواضعها: قد يضيف زرٌّ عناصر فتنزاح البقية */
                .map((e, i) => ({
                  i,
                  v: (e.checkVisibility() || !!e.closest('[role=tabpanel][hidden]')) && !e.disabled,
                  t: (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40),
                  id: e.id || ''
                }))
                .filter(x => x.v),
            LIST
          );
          for (const c of cs) {
            if (Date.now() > budget) break;
            const k = (c.id || here) + '|' + c.t;
            if (DESTR.test(c.t) || done.has(k)) continue;
            done.add(k);
            await p
              .evaluate(i => {
                const e = window.__els[i];
                /* عنصر في لوحة تبويب غير ظاهرة: يُختار تبويبها أولًا كما يفعل المعلّم */
                const pan = e && e.closest('[role=tabpanel][hidden]');
                if (pan) document.querySelector(`[role=tab][aria-controls="${pan.id}"]`)?.click();
                if (e && e.isConnected && e.checkVisibility()) e.click();
              }, c.i)
              .catch(() => {});
            await p.waitForTimeout(80);
            const after = await cur();
            if (after !== here) {
              await note(after, seen.get(here).concat(c.id || c.t));
              await home();
            }
          }
        }
        const all = main.screens || [];
        const reached = all.filter(s => seen.has(s));
        console.log(
          '\n[قياس] وصلنا بالنقر إلى ' +
            reached.length +
            ' من ' +
            all.length +
            ' شاشة قديمة (' +
            seen.size +
            ' معرّفًا مختلفًا) بلا App.go. بقي ' +
            Math.round((budget - Date.now()) / 1000) +
            'ث، وفي الطابور: ' +
            (queue.join('،') || 'لا شيء')
        );
        fs.writeFileSync(
          path.join(__dirname, '.logs', 'reach.json'),
          JSON.stringify(
            { reached, missing: all.filter(s => !seen.has(s)), paths: Object.fromEntries([...seen]) },
            null,
            1
          )
        );
        const base = (FX('reach-main.json').reached || []).filter(s => !removed[s]);
        const lost = base.filter(s => !seen.has(s) && !(renamed[s] && seen.has(renamed[s])));
        ok(
          !lost.length,
          'شاشات كانت تُبلَغ بالنقر في main ولم تعد (' +
            lost.length +
            '): ' +
            lost.slice(0, 30).join('،') +
            ' — بلغنا ' +
            reached.length +
            ' (main: ' +
            base.length +
            ')'
        );
        await p.context().close();
      }
    );
    await browser.close();
  }
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const md =
    '# نتائج اختبارات تكافؤ الوظائف\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    ((Date.now() - t0) / 1000).toFixed(0) +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('parity'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
