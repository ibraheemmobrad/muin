// اختبارات المِقرأة: الدوري وعدله، والعدد الفردي، والغياب والتبديل والتثبيت، والرسائل من خطط حقيقية،
// ومقرأة البيت وسطر «رسالة اليوم»، والشاشات والإعلانات والتركيز، والبطاقتان، والحفظ والنوافذ والنسخ الاحتياطي، وقارئ الشاشة.
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/maqraa.test.js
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
  if (o.init) await p.addInitScript(o.init);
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
const txt = (p, s) => p.textContent(s);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SH = () => {
  window.__shared = [];
  navigator.canShare = () => true;
  navigator.share = async d => {
    window.__shared.push({ n: (d.files || []).map(f => f.name + ':' + f.type), t: d.text || '' });
  };
};
const GS = (por, n) => ({ type: 'split', portion: por, n: n || 10, extra: 'end', snap: false, rev: false, ms: 'auto' });
const GA = (por, amt, unit) => ({ type: 'amount', portion: por, amt, unit, rev: false, ms: 'auto' });
/** خطط مؤرخة تبدأ أحد هذا الأسبوع، كل أيامه (فلليوم درس أيًّا كان): أحمد حفظ ومراجعة، وسالم حفظ فقط، وخالد مراجعة فقط */
async function setup(p) {
  return p.evaluate(
    async ([A, B, C, D]) => {
      await PlanCore.init();
      const W = Maqraa.M.weekOf(Maqraa.M.today());
      for (const [g, who] of [
        [A, 'أحمد'],
        [B, 'أحمد'],
        [C, 'سالم'],
        [D, 'خالد']
      ]) {
        await Plans.create(g);
        const P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: who }];
        P.sched = { start: W, days: [0, 1, 2, 3, 4, 5, 6], cal: 'greg', offL: [], off: [] };
        Plans.save();
      }
      Maqraa.S.refresh();
      return W;
    },
    [GA('الجزء ٣٠', 1, 'page'), GS('الجزء ٢٩', 10), GA('الجزء ٢٩', 0.5, 'page'), GS('الجزء ٢٨', 10)]
  );
}
/** مجموعة بأسماء طلابها بواجهة القسم (لا بالشاشة) */
const mkGroup = (p, names, o) =>
  p.evaluate(
    ([names, o]) => {
      const S = Maqraa.S;
      S.addGroup();
      S.addMembers(names);
      if (o) S.editGroup(o);
      return Maqraa.d.groups[Maqraa.d.groups.length - 1];
    },
    [names, o || null]
  );
/** أسطر ما يسمّعه طالب من خططه كما تكتبها الرسالة */
const lines = (p, who, kind) =>
  p.evaluate(
    ([who, kind]) => {
      const e = Plans.mq.week(Maqraa.S.st.w, Maqraa.M.addDays(Maqraa.S.st.w, 6)).find(x => x.who === who);
      return (e ? e.items : []).filter(x => !kind || x.kind === kind).map(x => '• ' + x.day + ': ' + x.text);
    },
    [who, kind || '']
  );
/** ما بين عنوان الطالب في الرسالة والعنوان الذي بعده */
function block(msg, who) {
  const L = msg.split('\n'),
    i = L.findIndex(l => l.startsWith('ما يسمّعه ' + who + ' ('));
  if (i < 0) return null;
  let j = i + 1;
  while (j < L.length && !L[j].startsWith('ما يسمّعه ') && (L[j].startsWith('• ') || /هذا الأسبوع\.$/.test(L[j]))) j++;
  return { head: L[i], body: L.slice(i + 1, j) };
}

(async () => {
  browser = await chromium.launch();

  /* ---------- ١) المحرك: الأزواج والرسائل ---------- */
  await T(
    '1.1 الدوري: يلتقي كل طالب بزملائه كلهم في الدورة ولا يتكرر زوج قبل تمامها، وفي العدد الفردي ثلاثة معًا كل أسبوع، و«الكبير مع الصغير» و«الأزواج الثابتة»',
    async () => {
      const p = await page();
      const r = await p.evaluate(() => {
        const { M } = Maqraa,
          W0 = M.weekOf(M.today()),
          out = [];
        const grp = (n, o) =>
          M.norm({
            groups: [
              Object.assign(
                {
                  name: 'م',
                  members: Array.from({ length: n }, (_, i) => ({ id: 'm' + i, name: 'ط' + i })),
                  start: W0
                },
                o
              )
            ]
          }).groups[0];
        for (let n = 2; n <= 11; n++) {
          const g = grp(n, { method: 'round' }),
            C = M.cycleOf(g),
            met = new Set();
          let rep = 0,
            trios = 0,
            singles = 0,
            bad = 0;
          for (let k = 0; k < C; k++) {
            const U = M.pairsOf(g, M.addDays(W0, 7 * k)),
              all = U.flat();
            if (all.length !== n || new Set(all).size !== n) bad++;
            for (const u of U) {
              if (u.length === 3) trios++;
              if (u.length === 1) singles++;
              for (let i = 0; i < u.length; i++)
                for (let j = i + 1; j < u.length; j++) {
                  const key = [u[i], u[j]].sort().join('-');
                  if (u.length === 2 && met.has(key)) rep++;
                  met.add(key);
                }
            }
          }
          /* بعد تمام الدورة تعود الأزواج كما بدأت */
          const again = JSON.stringify(M.pairsOf(g, M.addDays(W0, 7 * C))) === JSON.stringify(M.pairsOf(g, W0));
          out.push({ n, C, met: met.size, need: (n * (n - 1)) / 2, rep, trios, singles, bad, again });
        }
        /* الكبير مع الصغير: الأول (الأقوى) مع الأخير (الأحدث)، وكل زوج فيه واحد من النصف الأول وواحد من الثاني */
        const big = [];
        for (const n of [6, 7]) {
          const g = grp(n, { method: 'big' }),
            top = new Set(g.members.slice(0, Math.floor(n / 2)).map(m => m.id)),
            seen = new Set();
          let mixed = 1;
          for (let k = 0; k < 3; k++)
            for (const u of M.pairsOf(g, M.addDays(W0, 7 * k))) {
              const t = u.filter(x => top.has(x)).length;
              if (u.length === 2 && t !== 1) mixed = 0;
              for (const a of u) for (const b of u) if (top.has(a) && !top.has(b)) seen.add(a + b);
            }
          big.push({ n, w0: M.pairsOf(g, W0), mixed, seen: seen.size });
        }
        const fx = grp(6, { method: 'fixed', fixed: [['m0', 'm3']] }),
          fixed = [0, 1, 2].map(k => M.pairsOf(fx, M.addDays(W0, 7 * k)));
        return { out, big, fixed };
      });
      for (const x of r.out) {
        eq(x.bad, 0, 'n=' + x.n + ' كل طالب مرة واحدة كل أسبوع');
        eq(x.met, x.need, 'n=' + x.n + ' يلتقي الجميع');
        eq(x.singles, 0, 'n=' + x.n + ' لا أحد وحده');
        ok(x.again, 'n=' + x.n + ' تعود الدورة');
        if (x.n % 2 === 0) {
          eq(x.rep, 0, 'n=' + x.n + ' لا تكرار');
          eq(x.trios, 0, 'n=' + x.n);
          eq(x.C, x.n - 1, 'n=' + x.n + ' طول الدورة');
        } else {
          eq(x.trios, x.C, 'n=' + x.n + ' ثلاثة كل أسبوع');
          eq(x.C, x.n, 'n=' + x.n + ' طول الدورة');
        }
      }
      eq(
        r.big[0].w0,
        [
          ['m0', 'm5'],
          ['m1', 'm4'],
          ['m2', 'm3']
        ],
        'الأقوى مع الأحدث'
      );
      eq(r.big[0].mixed, 1, 'قوي مع صغير');
      eq(r.big[0].seen, 9, 'كل قوي يلتقي كل صغير في ٣ أسابيع');
      ok(
        r.big[1].w0.flat().length === 7 && r.big[1].w0.every(u => u.length > 1),
        '٧ طلاب: لا أحد وحده ' + JSON.stringify(r.big[1].w0)
      );
      for (const w of r.fixed) {
        ok(
          w.some(u => u.join() === 'm0,m3'),
          'الزوج الثابت ' + JSON.stringify(w)
        );
        eq(w.flat().sort(), ['m0', 'm1', 'm2', 'm3', 'm4', 'm5']);
      }
      eq(r.fixed[0], r.fixed[2], 'الثابتة لا تتغير');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.2 التثبيت يبقى كل الأسابيع ويدور الباقون، والغائب يخرج ويُعاد توزيع شريكه، والتبديل لهذا الأسبوع وحده، والإرجاع يلغيهما',
    async () => {
      const p = await page();
      const g = await mkGroup(p, ['أ', 'ب', 'ج', 'د', 'هـ', 'و']);
      const id = n => g.members.find(m => m.name === n).id;
      const U = (k = 0) =>
        p.evaluate(k => {
          const { M, S } = Maqraa,
            g = Maqraa.d.groups[0];
          return M.pairsOf(g, M.addDays(S.st.w, 7 * k)).map(u => u.map(x => g.members.find(m => m.id === x).name));
        }, k);
      const base = await U(),
        next = await U(1);
      await p.evaluate(([a, b]) => Maqraa.S.setLock(a, b, true), [id('أ'), id('و')]);
      for (let k = 0; k < 5; k++) {
        const u = await U(k);
        ok(
          u.some(x => x.length === 2 && x.includes('أ') && x.includes('و')),
          'الأسبوع +' + k + ' ' + JSON.stringify(u)
        );
        eq(u.flat().length, 6);
      }
      ok(JSON.stringify(await U(0)) !== JSON.stringify(await U(1)), 'الباقون يدورون');
      await p.evaluate(([a, b]) => Maqraa.S.setLock(a, b, false), [id('أ'), id('و')]);
      eq(await U(), base, 'فك التثبيت');
      await p.evaluate(a => Maqraa.S.setAbsent(a, true), id('ب'));
      {
        const u = await U();
        ok(!u.flat().includes('ب'), 'الغائب خرج');
        eq(u.flat().length, 5);
        eq(u.filter(x => x.length === 3).length, 1, 'ثلاثة معًا');
        eq(u.filter(x => x.length === 1).length, 0);
      }
      eq(await U(1), next, 'الأسبوع القادم كما هو');
      await p.evaluate(a => Maqraa.S.setAbsent(a, false), id('ب'));
      eq(await U(), base, 'عاد الغائب');
      const a = base[0][0],
        c = base[1][0];
      await p.evaluate(([a, c]) => Maqraa.S.setPartner(a, c), [id(a), id(c)]);
      {
        const u = await U();
        ok(
          u.some(x => x.includes(a) && x.includes(c)),
          'الشريك الجديد'
        );
        eq(u.flat().sort(), base.flat().sort(), 'الجميع');
        eq(u.length, 3);
      }
      eq(await U(1), next, 'التبديل لهذا الأسبوع وحده');
      await p.evaluate(() => Maqraa.S.resetWeek());
      eq(await U(), base, 'الإرجاع');
      eq(await p.evaluate(() => Object.keys(Maqraa.d.groups[0].wk)), []);
      /* الثابتة: اختيار الشريك يبقى كل أسبوع */
      await p.evaluate(() => Maqraa.S.editGroup({ method: 'fixed' }));
      await p.evaluate(([a, c]) => Maqraa.S.setPartner(a, c), [id('ج'), id('هـ')]);
      for (let k = 0; k < 3; k++)
        ok(
          (await U(k)).some(x => x.length === 2 && x.includes('ج') && x.includes('هـ')),
          'ثابت +' + k
        );
      /* حذف طالب يحذفه من الأزواج الثابتة والمثبتة والأسابيع */
      await p.evaluate(a => {
        Maqraa.S.setAbsent(a, true);
        Maqraa.S.delMember(a);
      }, id('ج'));
      const d = await p.evaluate(() => Maqraa.d.groups[0]);
      ok(!JSON.stringify([d.fixed, d.lock, d.wk]).includes(id('ج')), 'لا أثر للمحذوف');
      eq((await U()).flat().length, 5);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.3 رسائل الأقران من خطط حقيقية: ما يسمّعه كل طالب من خطته (المراجعة أو الجديد أو كلاهما)، وإن لم يكن في خطته ما اختير فدروس أسبوعه، ورسالة المجموعة بالأزواج والغائبين',
    async () => {
      const p = await page();
      await setup(p);
      const vk = await p.evaluate(() => Plans.mq.msg());
      const g = await mkGroup(p, ['أحمد', 'سالم', 'خالد', 'عمر'], { name: 'الفاروق', times: 3 });
      const msgOf = who =>
        p.evaluate(who => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0],
            id = g.members.find(m => m.name === who).id,
            u = S.units(g).find(u => u.includes(id));
          return S.peerMsg(g, id, u);
        }, who);
      let m = await msgOf('أحمد');
      const L = m.split('\n');
      eq(L[0], vk.open, 'البداية');
      eq(L[L.length - 1], vk.close, 'النهاية');
      eq(L[1], 'ولي أمر الطالب أحمد');
      ok(/^مقرأة الأقران، هذا الأسبوع \(من الأحد .+ إلى السبت .+\):$/.test(L[2]), L[2]);
      ok(/^شريك أحمد هذا الأسبوع: (سالم|خالد|عمر)\.$/.test(L[3]), L[3]);
      eq(L[4], 'يسمّع كل منهما للآخر ٣ مرات هذا الأسبوع.');
      ok(
        m.includes('يتصل كل طالب بشريكه في وقت يناسبهما') && m.includes('ردّوا بكلمة «سمّعنا» بعد كل تسميع.'),
        'القواعد والطلب'
      );
      const rev = await lines(p, 'أحمد', 'rev'),
        neu = await lines(p, 'أحمد', 'new'),
        sal = await lines(p, 'سالم'),
        kh = await lines(p, 'خالد');
      eq(rev.length, 7, 'مراجعة كل يوم');
      eq(neu.length, 7, 'حفظ كل يوم');
      ok(!rev.some(x => neu.includes(x)));
      eq(block(m, 'أحمد'), { head: 'ما يسمّعه أحمد (المراجعة):', body: rev }, 'أحمد يسمّع مراجعته');
      /* الشريك يُذكر بما يسمّعه هو */
      const partner = L[3].replace(/^شريك أحمد هذا الأسبوع: /, '').replace(/\.$/, '');
      const pb = block(m, partner);
      ok(pb, 'ما يسمّعه الشريك');
      if (partner === 'سالم') eq(pb, { head: 'ما يسمّعه سالم (دروس الأسبوع، فليس في خطته مراجعة):', body: sal });
      if (partner === 'خالد') eq(pb, { head: 'ما يسمّعه خالد (المراجعة):', body: kh });
      if (partner === 'عمر') eq(pb, { head: 'ما يسمّعه عمر (المراجعة):', body: ['ما راجعه هذا الأسبوع.'] });
      /* رسالة كل طالب تذكره أولًا، والطالب بلا خطة يُذكر بلا دروس */
      for (const w of ['سالم', 'خالد', 'عمر']) {
        const t = await msgOf(w);
        eq(t.split('\n')[1], 'ولي أمر الطالب ' + w);
        ok(
          t
            .split('\n')
            .find(l => l.startsWith('ما يسمّعه '))
            .startsWith('ما يسمّعه ' + w + ' ('),
          'هو أولًا ' + w
        );
      }
      eq(block(await msgOf('سالم'), 'سالم'), { head: 'ما يسمّعه سالم (دروس الأسبوع، فليس في خطته مراجعة):', body: sal });
      eq(block(await msgOf('عمر'), 'عمر'), { head: 'ما يسمّعه عمر (المراجعة):', body: ['ما راجعه هذا الأسبوع.'] });
      /* الجديد: أحمد بحفظه، وخالد (مراجعة فقط) بدروس أسبوعه */
      await p.evaluate(() => Maqraa.S.editGroup({ what: 'new' }));
      m = await msgOf('أحمد');
      eq(block(m, 'أحمد'), { head: 'ما يسمّعه أحمد (الجديد):', body: neu });
      eq(block(await msgOf('خالد'), 'خالد'), {
        head: 'ما يسمّعه خالد (دروس الأسبوع، فليس في خطته حفظ جديد):',
        body: kh
      });
      eq(block(await msgOf('عمر'), 'عمر').body, ['ما حفظه هذا الأسبوع.']);
      await p.evaluate(() => Maqraa.S.editGroup({ what: 'both' }));
      const both = await p.evaluate(() =>
        Plans.mq
          .week(Maqraa.S.st.w, Maqraa.M.addDays(Maqraa.S.st.w, 6))
          .find(x => x.who === 'أحمد')
          .items.map(x => '• ' + x.day + (x.kind === 'new' ? ' (حفظ)' : ' (مراجعة)') + ': ' + x.text)
      );
      eq(both.length, 14);
      eq(
        block(await msgOf('أحمد'), 'أحمد'),
        { head: 'ما يسمّعه أحمد (الجديد والمراجعة):', body: both },
        'كل سطر بنوعه حين يختلط الحفظ والمراجعة'
      );
      eq(block(await msgOf('سالم'), 'سالم').body, sal, 'سالم حفظ فقط: بلا نوع');
      /* ثلاثة معًا وطالب بلا شريك */
      await p.evaluate(() => Maqraa.S.addMembers(['يوسف']));
      {
        const t = await p.evaluate(() => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0],
            u = S.units(g).find(u => u.length === 3);
          return S.peerMsg(g, u[0], u);
        });
        ok(/^شريكا .+ هذا الأسبوع: .+ و.+\.$/.test(t.split('\n')[3]), t.split('\n')[3]);
        eq(t.split('\n')[4], 'يسمّع كل منهم للآخرَين ٣ مرات هذا الأسبوع.');
      }
      {
        const t = await p.evaluate(() => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0];
          return S.peerMsg(g, g.members[0].id, [g.members[0].id]);
        });
        ok(t.includes('لا شريك للطالب أحمد في المقرأة هذا الأسبوع، فيسمّع للمعلّم.'), t);
      }
      /* رسالة المجموعة */
      await p.evaluate(() => Maqraa.S.setAbsent(Maqraa.d.groups[0].members[4].id, true));
      const gm = await p.evaluate(() => Maqraa.S.groupMsg(Maqraa.d.groups[0]));
      const G = gm.split('\n');
      ok(/^مقرأة الأقران: الفاروق، هذا الأسبوع \(/.test(G[1]), G[1]);
      eq(G.filter(l => l.startsWith('• ')).length, 2, 'زوجان');
      ok(G.includes('غائب هذا الأسبوع: يوسف.'), gm);
      ok(G.includes('يسمّع كل طالب لشريكه ٣ مرات هذا الأسبوع، من الجديد والمراجعة.'), gm);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '1.4 مقرأة البيت: أسرة لكل طالب بلا تكرار، ونصيب الولي بضمير الغائب وجنسه، ودروس الطالب في رسالتها، وسطر «رسالة اليوم» مطفأ حتى يُفعَّل',
    async () => {
      const p = await page();
      await setup(p);
      const r = await p.evaluate(() => {
        const S = Maqraa.S;
        const a = S.addFam('سالم'),
          b = S.addFam('  سالم '),
          c = S.addFam(' ');
        return { a: a && a.name, b, c, n: Maqraa.d.fams.length, who: a.who, portion: a.portion };
      });
      eq(r, { a: 'سالم', b: 'dup', c: null, n: 1, who: 'أبوه', portion: 'same' });
      const P = o =>
        p.evaluate(o => {
          const S = Maqraa.S,
            f = Maqraa.d.fams[0];
          S.editFam(f.id, o);
          return S.homeMsg(Maqraa.d.fams[0]).split('\n')[3];
        }, o);
      eq(await P({}), 'يحفظ أبوه معه درسه كاملًا، ثم يسمّع كل منهما للآخر.');
      eq(await P({ who: 'أمه', portion: 'half' }), 'تحفظ أمه معه نصف درسه، ثم يسمّع كل منهما للآخر.');
      eq(await P({ who: 'جدّته', portion: 'listen' }), 'تستمع جدّته إلى تسميعه كل يوم.');
      eq(await P({ who: 'فاطمة', portion: 'same' }), 'تحفظ فاطمة معه درسه كاملًا، ثم يسمّع كل منهما للآخر.');
      eq(await P({ who: 'أخوه', portion: 'ayat', n: 3 }), 'يحفظ أخوه معه ٣ آيات من درسه، ثم يسمّع كل منهما للآخر.');
      eq(await P({ n: 1 }), 'يحفظ أخوه معه آية واحدة من درسه، ثم يسمّع كل منهما للآخر.');
      eq(await P({ n: 2 }), 'يحفظ أخوه معه آيتين من درسه، ثم يسمّع كل منهما للآخر.');
      eq(await P({ who: ' ', portion: 'half' }), 'يحفظ وليّه معه نصف درسه، ثم يسمّع كل منهما للآخر.');
      const m = await p.evaluate(() => {
          const S = Maqraa.S,
            f = Maqraa.d.fams[0];
          S.editFam(f.id, { who: 'أبوه' });
          return S.homeMsg(Maqraa.d.fams[0]);
        }),
        vk = await p.evaluate(() => Plans.mq.msg());
      const L = m.split('\n');
      eq(L[0], vk.open);
      eq(L[1], 'ولي أمر الطالب سالم');
      ok(/^مقرأة البيت، هذا الأسبوع \(/.test(L[2]), L[2]);
      eq(L[4], 'دروس سالم:');
      const sl = await lines(p, 'سالم');
      eq(sl.length, 7);
      eq(L.slice(5, 5 + sl.length), sl);
      eq(L[5 + sl.length], 'ردّوا بكلمة «سمّعنا» بعد التسميع.');
      eq(L[6 + sl.length], vk.close);
      /* أحمد: دروس حفظه فقط، لا مراجعته */
      const ma = await p.evaluate(() => {
        const f = Maqraa.S.addFam('أحمد');
        return Maqraa.S.homeMsg(f);
      });
      eq(
        ma.split('\n').filter(l => l.startsWith('• ')),
        await lines(p, 'أحمد', 'new')
      );
      /* «رسالة اليوم»: لا سطر حتى يُفعَّل، ثم السطر بعد الدرس لطلاب الأسر وحدهم */
      const daily = async () => {
        await p.evaluate(() => App.go('p-list'));
        await p.evaluate(() => App.go('p-daily'));
        await p.waitForTimeout(300);
        return p.evaluate(() =>
          [...document.querySelectorAll('#p-dlList .card')].map((c, k) => ({
            h: c.querySelector('h2').textContent,
            t: document.getElementById('p-dlMsg-' + k).value
          }))
        );
      };
      let d = await daily();
      ok(d.length >= 3, 'رسائل اليوم ' + d.length);
      ok(!d.some(x => x.t.includes('مقرأة البيت')), 'مطفأ');
      await p.evaluate(() => Maqraa.S.setTexts({ homeLine: true }));
      d = await daily();
      const s = d.find(x => x.h.startsWith('سالم')),
        kh = d.find(x => x.h.startsWith('خالد'));
      ok(s && kh, JSON.stringify(d.map(x => x.h)));
      const SL = s.t.split('\n'),
        k = SL.indexOf('مقرأة البيت: يحفظ أبوه معه نصف درسه، ثم يسمّع كل منهما للآخر.');
      ok(k > 0, s.t);
      ok(/^الدرس |^من |^سورة /.test(SL[k - 1]) || SL[k - 1].includes(':'), 'بعد الدرس: ' + SL[k - 1]);
      ok(!kh.t.includes('مقرأة البيت'), 'خالد بلا أسرة');
      await p.evaluate(() => Maqraa.S.setTexts({ homeLine: false }));
      d = await daily();
      ok(!d.some(x => x.t.includes('مقرأة البيت')), 'أُطفئ');
      noErr(p);
      await close(p);
    }
  );

  await T('1.5 ربط الأسماء: همزة مختلفة لا تُضيّع دروس الطالب، والملتبس لا يُربط، والاسم المكتوب لا يتغير', async () => {
    const p = await page();
    await setup(p);
    const g = await mkGroup(p, ['احمد', 'سالم']);
    const n = w => p.evaluate(w => Maqraa.S.itemsOf(w).length, w);
    ok((await n('أحمد')) > 0, 'المطابق حرفًا');
    eq(await n('احمد'), await n('أحمد'), 'الهمزة');
    eq(await n('أحمد سالم'), 0, 'اسم آخر');
    eq(
      g.members.map(m => m.name),
      ['احمد', 'سالم'],
      'المكتوب كما هو'
    );
    await p.evaluate(() => Maqraa.S.addMembers(['أحمد']));
    eq(await n('احمد'), 0, 'صار في المقرأة كتابتان: قد يكونان طالبين');
    ok((await n('أحمد')) > 0);
    eq(
      await p.evaluate(() => JSON.parse(Store.get('muin-maqraa')).groups[0].members.map(m => m.name)),
      ['احمد', 'سالم', 'أحمد'],
      'المخزّن'
    );
    noErr(p);
    await close(p);
  });

  /* ---------- ٢) الشاشات ---------- */
  await T(
    '2.1 المجموعة بالشاشة: من أدوات الطلاب إلى المقرأة، ومجموعة جديدة يُكتب اسمها، والطلاب من الخطط أو بأسمائهم بلا تكرار، والنقل والحذف لا يضيعان التركيز، والطريقة وما يُسمَّع وعدد المرات',
    async () => {
      const p = await page();
      await setup(p);
      await p.evaluate(() => App.go('u-list'));
      await p.click('#u-list [data-go=q-hub]');
      eq(await cur(p), 'q-hub');
      eq(await txt(p, '#scrTitle'), 'المِقرأة');
      ok((await txt(p, '#q-noGroups')).startsWith('لا مجموعات بعد'));
      await hush(p);
      await p.click('#q-addGroup');
      await said(p, /^أنشأت مجموعة ١\. اكتب اسمها، ثم أضف طلابها\.$/);
      eq(await cur(p), 'q-group');
      eq(await focused(p), 'q-gName');
      eq(await txt(p, '#scrTitle'), 'مجموعة ١');
      await p.fill('#q-gName', 'مجموعة الفاروق');
      await p.waitForFunction(() => document.getElementById('scrTitle').textContent === 'مجموعة الفاروق');
      eq(await p.$$eval('#q-pick option', o => o.map(x => x.value)), ['', 'أحمد', 'خالد', 'سالم']);
      await hush(p);
      await p.click('#q-pickGo');
      await said(p, /^اختر طالبًا من القائمة أولًا\.$/);
      await p.selectOption('#q-pick', 'سالم');
      await hush(p);
      await p.click('#q-pickGo');
      await said(p, /^أضفت سالم إلى مجموعة الفاروق\. صار فيها طالب واحد\.$/);
      eq(await focused(p), 'q-pick');
      eq(await p.$$eval('#q-pick option', o => o.map(x => x.value)), ['', 'أحمد', 'خالد']);
      await hush(p);
      await p.click('#q-pickAll');
      await said(p, /^أضفت طالبَين إلى مجموعة الفاروق\. صار فيها ٣ طلاب\.$/);
      ok(await p.isDisabled('#q-pickAll'), 'لا طلاب آخرون');
      eq(await p.$$eval('.q-mem > span', l => l.map(x => x.textContent)), ['١. سالم', '٢. أحمد', '٣. خالد']);
      await p.fill('#q-newName', 'عمر');
      await hush(p);
      await p.click('#q-newGo');
      await said(p, /^أضفت عمر إلى مجموعة الفاروق\. صار فيها ٤ طلاب\.$/);
      eq(await p.inputValue('#q-newName'), '');
      eq(await focused(p), 'q-newName');
      await p.fill('#q-newName', '  سالم ');
      await hush(p);
      await p.click('#q-newGo');
      await said(p, /^هذا الطالب في المجموعة من قبل\.$/);
      await p.fill('#q-newName', '');
      await hush(p);
      await p.click('#q-newGo');
      await said(p, /^اكتب اسم الطالب أولًا\.$/);
      const ids = await p.evaluate(() => Maqraa.d.groups[0].members.map(m => m.id));
      ok(await p.isDisabled('#q-mu-' + ids[0]), 'الأول لا يرتفع');
      ok(await p.isDisabled('#q-md-' + ids[3]), 'الأخير لا ينزل');
      eq(await p.getAttribute('#q-mx-' + ids[1], 'aria-label'), 'احذف أحمد من المجموعة');
      eq(await p.getAttribute('#q-md-' + ids[0], 'aria-label'), 'انقل سالم إلى أسفل');
      await hush(p);
      await p.click('#q-md-' + ids[0]);
      await said(p, /^صار سالم ٢ من ٤\.$/);
      eq(await focused(p), 'q-md-' + ids[0]);
      await hush(p);
      await p.click('#q-mu-' + ids[0]);
      await said(p, /^صار سالم ١ من ٤\.$/);
      eq(await focused(p), 'q-md-' + ids[0], 'في الأعلى ينتقل التركيز إلى «أسفل»');
      await hush(p);
      await p.click('#q-mx-' + ids[1]);
      await said(p, /^حذفت أحمد من مجموعة الفاروق\. بقي فيها ٣ طلاب\.$/);
      eq(await focused(p), 'q-mx-' + ids[2]);
      eq(await p.$$eval('#q-pick option', o => o.map(x => x.value)), ['', 'أحمد'], 'عاد أحمد إلى القائمة');
      await hush(p);
      await p.check('input[name=q-gMethod][value=big]');
      await said(p, /^صارت الطريقة: الكبير مع الصغير\. /);
      ok((await txt(p, '#q-mHint')).includes('بترتيبك من الأقوى إلى الأحدث'), await txt(p, '#q-mHint'));
      await hush(p);
      await p.check('input[name=q-gWhat][value=new]');
      await said(p, /^يسمّع الأقران الجديد\.$/);
      await p.selectOption('#q-gTimes', '3');
      await p.waitForTimeout(200);
      eq(
        await p.evaluate(() => {
          const g = Maqraa.d.groups[0];
          return [g.name, g.method, g.what, g.times, g.members.map(m => m.name)];
        }),
        ['مجموعة الفاروق', 'big', 'new', 3, ['سالم', 'خالد', 'عمر']]
      );
      ok(
        (await txt(p, '#q-goPairs')).includes('هذا الأسبوع: زوج واحد، وثلاثة معًا') ||
          (await txt(p, '#q-goPairs')).includes('ثلاثة معًا'),
        await txt(p, '#q-goPairs')
      );
      await p.evaluate(() => history.back());
      await p.waitForFunction(() => App.current() === 'q-hub');
      const gid = ids.length && (await p.evaluate(() => Maqraa.d.groups[0].id));
      eq(await txt(p, '#q-g-' + gid + ' small'), 'الكبير مع الصغير، ٣ طلاب، الجديد ٣ مرات في الأسبوع');
      await p.click('#q-g-' + gid);
      eq(await cur(p), 'q-group');
      eq(await p.inputValue('#q-gName'), 'مجموعة الفاروق');
      await hush(p);
      await p.click('#q-gDel');
      eq(await sure(p, 1), 'احذف المجموعة؟ ستُحذف مجموعة الفاروق وأزواجها. لا يتغير شيء في الخطط.');
      eq(await p.evaluate(() => Maqraa.d.groups.length), 1, 'لم تُحذف بعد');
      await hush(p);
      await p.click('#q-gDel');
      await sure(p);
      await said(p, /^حذفت مجموعة الفاروق\.$/);
      eq(await cur(p), 'q-hub');
      eq(await p.evaluate(() => Maqraa.d.groups.length), 0);
      eq(await p.evaluate(() => Plans.mq.students()), ['أحمد', 'خالد', 'سالم'], 'الخطط كما هي');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.2 الأزواج بالشاشة: أزواج الأسبوع، وتغيير الشريك لهذا الأسبوع وحده، والغياب يعيد التوزيع والتركيز يبقى، والتثبيت، والإرجاع، والأسبوع القادم، والرسائل تُعدَّل وتُنسخ وتُشارك',
    async () => {
      const p = await page({ init: SH });
      await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await setup(p);
      const g = await mkGroup(p, ['أحمد', 'سالم', 'خالد', 'عمر'], { name: 'الفاروق' });
      const id = n => g.members.find(m => m.name === n).id;
      await p.evaluate(() => App.go('q-pairs'));
      eq(await cur(p), 'q-pairs');
      eq(await txt(p, '#q-goPairs span'), 'أزواج الفاروق');
      eq(await txt(p, '#q-pHint'), 'الفاروق، دوري. هذا الأسبوع: زوجان. تكتمل الدورة في ٣ أسابيع، ثم تبدأ من جديد.');
      const U = () =>
        p.evaluate(() => {
          const g = Maqraa.d.groups[0];
          return Maqraa.S.units(g).map(u => u.map(x => g.members.find(m => m.id === x).name));
        });
      const u0 = await U();
      eq(
        await p.$$eval('.q-units h3', l => l.map(x => x.textContent)),
        u0.map((u, i) => AR(i + 1) + '. ' + u.join(' و'))
      );
      const a = u0[0][0],
        c = u0[1][0];
      await hush(p);
      await p.selectOption('#q-ps-' + id(a), id(c));
      await said(p, new RegExp('^صار ' + a + ' مع ' + c + '\\. لهذا الأسبوع وحده\\.$'));
      eq(await focused(p), 'q-ps-' + id(a));
      const u1 = await U();
      ok(
        u1.some(u => u.includes(a) && u.includes(c)),
        'الشريك الجديد'
      );
      eq(u1.flat().sort(), u0.flat().sort());
      eq(await p.$$eval('#q-pWeek option', o => o.length), 8);
      await hush(p);
      await p.selectOption('#q-pWeek', { index: 2 });
      await said(p, /^الأسبوع القادم، من الأحد .+\. تجدّدت الأزواج والرسائل\.$/);
      const un = await U(),
        want = await p.evaluate(() => {
          const { M, S } = Maqraa,
            g = Maqraa.d.groups[0];
          return M.pairsOf(g, S.st.w).map(u => u.map(x => g.members.find(m => m.id === x).name));
        });
      eq(un, want);
      ok(JSON.stringify(un) !== JSON.stringify(u0), 'الدوري يتغير');
      ok((await txt(p, '#q-pHint')).includes('الأسبوع القادم: زوجان'));
      await p.selectOption('#q-pWeek', { index: 1 });
      eq(await U(), u1, 'عاد الأسبوع بتبديله');
      await hush(p);
      await p.click('#q-pa-' + id(a));
      await said(p, new RegExp('^' + a + ' غائب هذا الأسبوع، فأعدت توزيع شريكه\\.$'));
      eq(await focused(p), 'q-pa-' + id(a), 'التركيز على خانته في قائمة الغائبين');
      ok(await p.isChecked('#q-pa-' + id(a)));
      {
        const u = await U();
        ok(!u.flat().includes(a));
        eq(u.length, 1);
        eq(u[0].length, 3, 'ثلاثة معًا');
      }
      ok((await p.inputValue('#q-gm')).includes('غائب هذا الأسبوع: ' + a + '.'), 'رسالة المجموعة تذكر الغائب');
      await hush(p);
      await p.click('#q-pa-' + id(a));
      await said(p, new RegExp('^عاد ' + a + ' إلى المقرأة هذا الأسبوع: ' + a + ' مع '));
      eq(await focused(p), 'q-pa-' + id(a));
      eq(await U(), u0, 'التبديل أُلغي مع الغياب');
      const v = await U(),
        [x, y] = v[0];
      await hush(p);
      await p.click('#q-pl-0');
      await said(p, new RegExp('^ثبّت ' + x + ' و' + y + ' معًا في كل الأسابيع، ويدور الباقون\\.$'));
      eq(await p.evaluate(() => Maqraa.d.groups[0].lock.length), 1);
      await p.click('#q-pl-0');
      await said(p, /^فككت ثبات /);
      await p.selectOption('#q-ps-' + id(a), id(c));
      await p.waitForSelector('#q-pReset');
      await hush(p);
      await p.click('#q-pReset');
      await said(p, /^أرجعت أزواج هذا الأسبوع كما تضعها الطريقة، بلا غياب ولا تبديل\.$/);
      eq(await U(), u0);
      ok(!(await p.$('#q-pReset')), 'زر الإرجاع يختفي');
      /* الرسائل: لكل طالب رسالة ولرسالة المجموعة، تُعدَّل ثم تُنسخ وتُشارك */
      eq(await p.$$eval('#q-pairs label[for^=q-m-],#q-pairs label[for=q-gm]', l => l.map(x => x.textContent)), [
        ...u0.flat().map(n => 'رسالة ولي ' + n),
        'رسالة واحدة لمجموعة الأولياء'
      ]);
      eq(
        await p.inputValue('#q-m-' + id(a)),
        await p.evaluate(a => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0];
          return S.peerMsg(
            g,
            a,
            S.units(g).find(u => u.includes(a))
          );
        }, id(a))
      );
      await p.fill('#q-m-' + id(a), 'نص معدّل للتجربة');
      await hush(p);
      await p.click('#q-m-' + id(a) + '-c');
      await said(p, new RegExp('^نسخت رسالة ولي ' + a + '\\. ألصقها في الواتساب\\.$'));
      eq(await p.evaluate(() => navigator.clipboard.readText()), 'نص معدّل للتجربة');
      await hush(p);
      await p.click('#q-gm-s');
      await said(p, /^شاركت رسالة المجموعة\.$/);
      eq(await p.evaluate(() => window.__shared[0]), { n: [], t: await p.inputValue('#q-gm') });
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.3 البطاقتان: بطاقة الزوج والثلاثة والطالب وحده وبطاقة البيت بلا نص مقصوص، والبطاقة تطول حين لا تتسع الدروس، والوصف المسموع، واللون، والمشاركة والتنزيل',
    async () => {
      const p = await page({ init: SH });
      await setup(p);
      const g = await mkGroup(p, ['أحمد', 'سالم', 'خالد'], { name: 'الفاروق', what: 'both' });
      /* بالواجهة: كل الأحجام والأشكال */
      const r = await p.evaluate(async () => {
        const { K, M } = Maqraa;
        await K.fonts();
        const g = Maqraa.d.groups[0],
          it = n => Maqraa.S.itemsOf(n),
          out = [];
        const many = n =>
          Array.from({ length: n }, (_, i) => ({
            iso: '',
            day: ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][i % 7],
            kind: 'rev',
            text: 'من الملك ' + (i + 1) + ' إلى القلم ' + (i + 2)
          }));
        for (const [k, u, f] of [
          ['زوج', g.members.slice(0, 2).map(m => m.id), () => many(5)],
          ['ثلاثة', g.members.map(m => m.id), () => many(5)],
          ['وحده', [g.members[0].id], () => many(5)],
          ['طويل', g.members.map(m => m.id), () => many(12)],
          ['من الخطط', g.members.slice(0, 2).map(m => m.id), it]
        ]) {
          const D = K.pairData(g, Maqraa.S.st.w, u, f),
            cv = document.createElement('canvas'),
            R = K.drawPair(cv, D),
            dsc = K.describePair(D);
          out.push({ k, h: cv.height, cut: R.cut, dsc, lines: D.lists.map(l => l.lines.length) });
        }
        const f = Maqraa.S.addFam('أحمد'),
          H = K.homeData(f, Maqraa.S.st.w, Maqraa.S.itemsOf('أحمد')),
          cv = document.createElement('canvas'),
          R = K.drawHome(cv, H);
        const H2 = K.homeData(
            f,
            Maqraa.S.st.w,
            many(14).map(x => ({ ...x, kind: 'new' }))
          ),
          cv2 = document.createElement('canvas'),
          R2 = K.drawHome(cv2, H2);
        out.push(
          { k: 'بيت', h: cv.height, cut: R.cut, dsc: K.describeHome(H), rows: H.rows.length },
          { k: 'بيت طويل', h: cv2.height, cut: R2.cut, rows: H2.rows.length }
        );
        return out;
      });
      for (const x of r) {
        eq(x.cut, [], x.k + ' بلا قص');
        ok(x.h >= 1350 && x.h <= 1920, x.k + ' الارتفاع ' + x.h);
      }
      eq(
        r.map(x => x.h),
        [1442, 1808, 1350, 1920, 1844, 1350, 1350],
        'الارتفاعات'
      );
      eq(r[4].lines, [14, 7], 'من الخطط: أحمد حفظ ومراجعة، وسالم حفظ');
      eq(r[6].rows, 7, 'صف لكل يوم مهما كثرت الدروس');
      ok(r[0].dsc.includes('ثم الاسمان بخط كبير: أحمد وسالم، وتحتهما حلقتان متشابكتان.'), r[0].dsc);
      ok(r[1].dsc.includes('ثم الأسماء بخط كبير: أحمد، سالم وخالد، وتحتها ٣ حلقات متشابكة.'), r[1].dsc);
      ok(r[1].dsc.endsWith('وفي أسفلها: يسمّع كل منكم للآخرَين مرتين هذا الأسبوع، ثم اسم المجموعة: الفاروق.'), r[1].dsc);
      ok(r[2].dsc.includes('وفي أسفلها: لا شريك له هذا الأسبوع، فيسمّع للمعلّم'), r[2].dsc);
      ok(r[5].dsc.includes('ثم بخط كبير: أحمد وأبوه، وتحته: نصيب أبوه: الدرس كاملًا.'), r[5].dsc);
      eq(r[5].rows, 7, 'صف لكل يوم');
      /* بالشاشة: من الأزواج إلى البطاقة */
      await p.evaluate(() => App.go('q-pairs'));
      const u0 = await p.evaluate(() => {
        const g = Maqraa.d.groups[0];
        return Maqraa.S.units(g)[0].map(x => g.members.find(m => m.id === x).name);
      });
      await p.click('#q-pc-0');
      eq(await cur(p), 'q-card');
      eq(await txt(p, '#q-cardT'), 'بطاقة الزوج');
      await p.waitForFunction(() => document.getElementById('q-cCv').width === 1080);
      const lab = await p.getAttribute('#q-cCv', 'aria-label');
      eq(
        lab,
        await p.evaluate(() => {
          const { K, S } = Maqraa,
            g = Maqraa.d.groups[0];
          return K.describePair(K.pairData(g, S.st.w, S.units(g)[0], n => S.itemsOf(n)));
        })
      );
      await hush(p);
      await p.click('#q-cSay');
      ok((await said(p, /الفحص: الكتابة كلها داخل البطاقة\.$/)).startsWith('بطاقة مقرأة الأقران بالألوان '), 'الوصف');
      await hush(p);
      await p.selectOption('#q-cColor', 'violet');
      await said(p, /^صار لون البطاقة /);
      eq(await p.evaluate(() => Maqraa.d.groups[0].color), 'violet');
      await p.waitForFunction(l => document.getElementById('q-cCv').getAttribute('aria-label') !== l, lab);
      await hush(p);
      await p.click('#q-cShare');
      await said(p, /^شاركت بطاقة /);
      const sh = await p.evaluate(() => window.__shared[0]);
      eq(sh.n, ['بطاقة المقرأة - ' + u0.join(' و') + '.png:image/png']);
      eq(
        sh.t,
        await p.evaluate(() => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0];
          return S.pairMsg(g, S.units(g)[0]);
        })
      );
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#q-cSave')]);
      eq(dl.suggestedFilename(), 'بطاقة المقرأة - ' + u0.join(' و') + '.png');
      /* بطاقة البيت من شاشتها */
      await p.evaluate(() => App.go('q-home'));
      const fid = await p.evaluate(() => Maqraa.d.fams[0].id);
      await p.click('#q-hc-' + fid);
      eq(await cur(p), 'q-card');
      eq(await txt(p, '#q-cardT'), 'بطاقة البيت: أحمد');
      eq(await txt(p, '#q-cHint'), 'بطاقة البيت: أحمد وأبوه، هذا الأسبوع.');
      await hush(p);
      await p.click('#q-cShare');
      await said(p, /^شاركت بطاقة البيت: أحمد وأبوه\.$/);
      eq(await p.evaluate(() => window.__shared[1].n), ['بطاقة مقرأة البيت - أحمد.png:image/png']);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.4 مقرأة البيت ونصوص الرسائل بالشاشة: أسرة من الخطط أو بالاسم، ومن يحفظ والنصيب، وسطر «رسالة اليوم»، والحذف بضغطتين، والنصوص تُعدَّل وتعود',
    async () => {
      const p = await page();
      await setup(p);
      await p.evaluate(() => App.go('q-hub'));
      await p.click('#q-homeGo');
      eq(await cur(p), 'q-home');
      await hush(p);
      await p.click('#q-fPickGo');
      await said(p, /^اختر طالبًا من القائمة أولًا\.$/);
      await p.selectOption('#q-fPick', 'سالم');
      await hush(p);
      await p.click('#q-fPickGo');
      await said(p, /^أضفت أسرة سالم\. اختر من يحفظ معه ونصيبه\.$/);
      const fid = await p.evaluate(() => Maqraa.d.fams[0].id);
      eq(await focused(p), 'q-fWho-' + fid);
      eq(await p.$$eval('#q-fPick option', o => o.map(x => x.value)), ['', 'أحمد', 'خالد']);
      await p.fill('#q-fName', 'سالم');
      await hush(p);
      await p.click('#q-fNameGo');
      await said(p, /^لهذا الطالب أسرة في مقرأة البيت من قبل\.$/);
      await p.fill('#q-fName', 'عمر');
      await hush(p);
      await p.click('#q-fNameGo');
      await said(p, /^أضفت أسرة عمر\./);
      eq(await p.inputValue('#q-fName'), '');
      await p.fill('#q-fWho-' + fid, 'أمه');
      await hush(p);
      await p.check('input[name=q-fp-' + fid + '][value=ayat]');
      await said(p, /^صار نصيب أمه: آيات من الدرس\.$|^صار نصيب أمه: /);
      await p.selectOption('#q-fN-' + fid, '4');
      await p.waitForTimeout(150);
      eq(await txt(p, '#q-fT-' + fid), 'سالم وأمه');
      ok(
        (await p.inputValue('#q-hm-' + fid)).includes('تحفظ أمه معه ٤ آيات من درسه، ثم يسمّع كل منهما للآخر.'),
        await p.inputValue('#q-hm-' + fid)
      );
      ok(!(await p.isChecked('#q-hLine')), 'السطر مطفأ');
      await hush(p);
      await p.check('#q-hLine');
      await said(p, /^صار في «رسالة اليوم» لهؤلاء الطلاب سطر مقرأة البيت\.$/);
      eq(
        await p.evaluate(() => Maqraa.S.dailyLine('سالم')),
        'مقرأة البيت: تحفظ أمه معه ٤ آيات من درسه، ثم يسمّع كل منهما للآخر.'
      );
      eq(await p.evaluate(() => Maqraa.S.dailyLine('خالد')), '');
      const oid = await p.evaluate(() => Maqraa.d.fams[1].id);
      await hush(p);
      await p.click('#q-fx-' + oid);
      await sure(p);
      await said(p, /^حذفت أسرة عمر من مقرأة البيت\.$/);
      eq(await p.evaluate(() => Maqraa.d.fams.map(f => f.name)), ['سالم']);
      /* النصوص */
      await p.evaluate(() => App.go('q-texts'));
      await p.fill('#q-tHome', 'أخبرونا بعد التسميع.');
      await p.fill('#q-tRules', 'قاعدة واحدة.');
      await p.waitForTimeout(150);
      ok(await p.evaluate(() => Maqraa.S.homeMsg(Maqraa.d.fams[0]).includes('\nأخبرونا بعد التسميع.\n')), 'نص البيت');
      const g = await mkGroup(p, ['سالم', 'خالد']);
      ok(
        await p.evaluate(() => {
          const S = Maqraa.S,
            g = Maqraa.d.groups[0];
          return S.peerMsg(g, g.members[0].id, S.units(g)[0]).includes('\nقاعدة واحدة.\n');
        }),
        'القواعد'
      );
      await p.fill('#q-tAsk', '');
      await p.waitForTimeout(150);
      ok(await p.evaluate(() => !Maqraa.S.groupMsg(Maqraa.d.groups[0]).includes('ردّوا بكلمة')), 'خانة فارغة: لا سطر');
      await hush(p);
      await p.click('#q-tReset');
      await said(p, /^أرجعت نصوص المقرأة الأصلية\.$/);
      eq(await p.inputValue('#q-tAsk'), 'ردّوا بكلمة «سمّعنا» بعد كل تسميع.');
      ok(await p.evaluate(() => Maqraa.d.texts.homeLine), 'الإرجاع لا يطفئ السطر');
      noErr(p);
      await close(p);
    }
  );

  /* ---------- ٣) الحفظ والنوافذ والنسخ الاحتياطي ---------- */
  await T(
    '3.1 المجموعات والأسر والنصوص تبقى بعد إعادة الفتح، وما يُحفظ في نافذة يصل الأخرى، وحذف المجموعة المفتوحة في نافذة أخرى يرجع إلى المقرأة، وبيانات تالفة لا تكسر القسم',
    async () => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      let p = await page({ ctx });
      await mkGroup(p, ['أ', 'ب', 'ج'], { name: 'الصديق', method: 'big', times: 4 });
      await p.evaluate(() => {
        const S = Maqraa.S;
        const f = S.addFam('أ');
        S.editFam(f.id, { who: 'أمه', portion: 'half' });
        S.setTexts({ rules: 'قواعدي.' });
        S.setAbsent(Maqraa.d.groups[0].members[1].id, true);
      });
      const q = await page({ ctx });
      await q.waitForFunction(() => Maqraa.d.groups.length === 1, null, { timeout: 5000 });
      await q.evaluate(() => {
        Maqraa.S.st.g = Maqraa.d.groups[0].id;
        App.go('q-group');
      });
      await p.evaluate(() => {
        Maqraa.S.st.g = Maqraa.d.groups[0].id;
        Maqraa.S.editGroup({ name: 'الصديق ٢' });
      });
      await q.waitForFunction(() => document.getElementById('q-gName').value === 'الصديق ٢', null, { timeout: 5000 });
      await p.evaluate(() => Maqraa.S.delGroup());
      await q.waitForFunction(() => App.current() === 'q-hub', null, { timeout: 5000 });
      await p.evaluate(() => {
        Maqraa.S.addGroup();
        Maqraa.S.addMembers(['س', 'ص']);
      });
      await p.evaluate(() => Store.flush());
      await p.close();
      await q.close();
      p = await page({ ctx });
      const d = await p.evaluate(() => ({
        g: Maqraa.d.groups.map(g => [g.name, g.members.map(m => m.name)]),
        f: Maqraa.d.fams.map(f => [f.name, f.who, f.portion]),
        r: Maqraa.d.texts.rules
      }));
      eq(d, { g: [['مجموعة ١', ['س', 'ص']]], f: [['أ', 'أمه', 'half']], r: 'قواعدي.' });
      await p.evaluate(async () => {
        Store.set(
          'muin-maqraa',
          '{"groups":[{"name":5,"members":"x","method":"??","times":99,"wk":{"bad":1}},7],"fams":[{"name":""},{"name":"ط","portion":"zz","n":-3}],"texts":4}'
        );
        await Store.flush();
      });
      await p.close();
      p = await page({ ctx });
      const n = await p.evaluate(() => {
        const d = Maqraa.d;
        return {
          g: d.groups.map(g => [g.method, g.times, g.members.length, Object.keys(g.wk).length]),
          f: d.fams.map(f => [f.name, f.portion, f.n]),
          t: d.texts.ask
        };
      });
      eq(n.f, [['ط', 'same', 1]], 'أسرة بلا اسم تُترك');
      ok(
        n.g.every(x => x[0] === 'round' && x[1] >= 1 && x[1] <= 7 && x[2] === 0 && x[3] === 0),
        JSON.stringify(n.g)
      );
      eq(n.t, 'ردّوا بكلمة «سمّعنا» بعد كل تسميع.');
      await p.evaluate(() => App.go('q-hub'));
      await p.evaluate(() => App.go('q-home'));
      await p.evaluate(() => App.go('q-texts'));
      noErr(p);
      await ctx.close();
    }
  );

  await T('3.2 النسخة الاحتياطية تحمل المقرأة، والاستعادة في جهاز آخر تعيدها كما هي', async () => {
    const p = await page();
    await mkGroup(p, ['أ', 'ب'], { name: 'عثمان' });
    await p.evaluate(() => {
      Maqraa.S.addFam('أ');
      Maqraa.S.setTexts({ homeLine: true });
    });
    await p.evaluate(() => Store.flush());
    await p.evaluate(() => App.go('s-backup'));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkSave')]);
    const f = await dl.path();
    const p2 = await page();
    await p2.evaluate(() => App.go('s-backup'));
    await p2.setInputFiles('#bkFile', f);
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
        g: Maqraa.d.groups.map(g => [g.name, g.members.map(m => m.name)]),
        f: Maqraa.d.fams.map(f => f.name),
        l: Maqraa.d.texts.homeLine
      })),
      { g: [['عثمان', ['أ', 'ب']]], f: ['أ'], l: true }
    );
    noErr(p2);
    await close(p);
    await close(p2);
  });

  /* ---------- ٤) قارئ الشاشة والشاشات الصغيرة ---------- */
  await T(
    '4.1 فحص axe لكل شاشات المقرأة (فاتح وداكن)، ولا تمرير أفقي في ٣٢٠ و٣٦٠ و٣٩٠، والأزرار والقوائم لا تقل عن ٤٤ نقطة',
    async () => {
      const S = ['q-hub', 'q-group', 'q-pairs', 'q-home', 'q-texts', 'q-card'],
        bad = [];
      const prep = async p => {
        await setup(p);
        await mkGroup(p, ['أحمد', 'سالم', 'خالد', 'عمر', 'يوسف'], { name: 'الفاروق' });
        await p.evaluate(() => {
          const S = Maqraa.S;
          const f = S.addFam('سالم');
          S.editFam(f.id, { portion: 'ayat' });
          S.setAbsent(Maqraa.d.groups[0].members[4].id, true);
          S.st.card = { kind: 'pair', g: Maqraa.d.groups[0].id, u: 0, f: '' };
        });
      };
      const open = p =>
        p.evaluate(() => document.querySelectorAll('#q-pairs details, #q-home details').forEach(d => (d.open = true)));
      for (const dark of [0, 1]) {
        const p = await page({ dark });
        await prep(p);
        await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await p.waitForTimeout(250);
          await open(p);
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
      for (const w of [320, 360, 390]) {
        const p = await page({ vp: { width: w, height: 740 } });
        await prep(p);
        for (const s of S) {
          await p.evaluate(s => App.go(s), s);
          await p.waitForTimeout(200);
          await open(p);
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
    '# نتائج اختبارات المِقرأة\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  if (!process.env.ONLY) fs.writeFileSync(require('./lib').results('maqraa'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
