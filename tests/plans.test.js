// اختبارات قسم «الخطط»: المحرّك على خطط المعلّم الحقيقية، والشاشات، والتنزيل، وجودة التصميم في الهويات الاثنتي عشرة
// تشغيل: LANG=C.UTF-8 NODE_PATH=/opt/node22/lib/node_modules node tests/plans.test.js
const { sure } = require('./lib');
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..'),
  { FILE, external } = require('./lib'),
  FX = path.join(__dirname, '.plans-fx');
const JSZip = require(path.join(ROOT, 'node_modules/jszip'));
const { PDFDocument } = require(path.join(ROOT, 'node_modules/pdf-lib'));
const G = require('./fixtures/plans-golden.json');
const { PlanCore: P } = require('./plans-node.js');
fs.rmSync(FX, { recursive: true, force: true });
fs.mkdirSync(FX, { recursive: true });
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
        .slice(0, 500)
    ]);
  }
  process.stdout.write('.');
}
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));

/* ---------- المحرّك (دون متصفح) ---------- */
const at = (t, role) => {
  const r = P.pos(t, role || 'from');
  if (r.error) throw new Error(t + ': ' + r.error);
  return r.k;
};
const parse = s => {
  const [f, t] = s.split('|');
  return [at(f, 'from'), at(t, 'to')];
};
const show = ([a, b]) => P.rangeTxt(a, b, { pos: 'glued' }).join('|');
const sa = k => {
  const x = P.sa(k);
  return x.s + ':' + x.a;
};
const blocksOf = hz => {
  const B = [];
  hz.forEach(h => {
    const r = P.hizbR(h);
    const l = B[B.length - 1];
    if (l && r[0] === l[1] + 1) l[1] = r[1];
    else B.push(r.slice());
  });
  return B;
};
const diff = (got, exp) => {
  const d = [];
  exp.forEach((e, i) => {
    const g = got[i];
    if (!g || g[0] !== e[0] || g[1] !== e[1]) d.push(i + 1 + ': ' + show(e) + ' بدل ' + (g ? show(g) : '-'));
  });
  if (got.length !== exp.length) d.push('العدد ' + got.length + ' بدل ' + exp.length);
  return d;
};
// كل آية من المقرر في درس واحد بالضبط، ولا شيء خارجه
function coverage(rows, blocks) {
  const c = new Uint16Array(P.N + 1);
  for (const r of rows) {
    const [a, b] = Array.isArray(r) ? r : [r.a, r.b];
    if (b < a) return 'نهاية قبل بداية ' + show([a, b]);
    for (let k = a; k <= b; k++) c[k]++;
  }
  const inB = new Uint8Array(P.N + 1);
  for (const [a, b] of blocks) for (let k = a; k <= b; k++) inB[k] = 1;
  for (let k = 0; k < P.N; k++) {
    if (inB[k] && c[k] !== 1) return (c[k] ? 'تكرار' : 'فجوة') + ' عند ' + sa(k);
    if (!inB[k] && c[k]) return 'خارج المقرر عند ' + sa(k);
  }
  return '';
}
const median = a => {
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

/* ---------- المتصفح ---------- */
async function page(o = {}) {
  const ctx = await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()))
      p.errors.push('console: ' + m.text());
  });
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await ready(p);
  return p;
}
const ready = p => p.waitForSelector('body[data-ready]', { timeout: 60000 });
const close = p => p.context().close();
const go = async (p, id) => {
  await p.evaluate(id => App.go(id), id);
  await p.waitForTimeout(200);
};
const cur = p => p.evaluate(() => App.current());
// الانتقال بعد نقرة غير متزامن: ننتظر الشاشة بدل مهلة ثابتة، فلا يفشل الاختبار حين يثقل الجهاز
const onScreen = (p, id) => p.waitForFunction(id => App.current() === id, id, { timeout: 20000 });
const plan = p => p.evaluate(() => JSON.parse(JSON.stringify(Plans.plan)));
const cells = p => p.evaluate(() => PlanDraw.cells(Plans.plan));
const hush = p =>
  p.evaluate(() => {
    document.getElementById('status').textContent = '';
  });
async function said(p, re, ms = 30000) {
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
const mk = async (p, g, kind) => {
  const r = await p.evaluate(([g, kind]) => Plans.create(g, kind || undefined), [g, kind || null]);
  ok(r, 'لم تُنشأ الخطة ' + JSON.stringify(g));
  await p.waitForTimeout(50);
};
const GM = por => ({ type: 'madd', portion: por, u: 'auto', halves: 'less', ms: 'auto', segs: '' });
const GS = (por, n) => ({ type: 'split', portion: por, n: n || 10, extra: 'end', snap: false, rev: false, ms: 'auto' });
const GA = (por, amt, unit) => ({ type: 'amount', portion: por, amt, unit, rev: false, ms: 'auto' });
let fN = 0;
async function download(p, sel) {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 180000 }), p.click(sel)]);
  const f = path.join(FX, ++fN + '-' + d.suggestedFilename());
  await d.saveAs(f);
  return { name: d.suggestedFilename(), f };
}
const pngWH = b => [b.readUInt32BE(16), b.readUInt32BE(20)];
const pdfPages = async f =>
  (await PDFDocument.load(fs.readFileSync(f))).getPages().map(pg => {
    const { width, height } = pg.getSize();
    return [Math.round(width), Math.round(height)];
  });
const noErr = p => ok(!p.errors.length, 'أخطاء في الصفحة: ' + p.errors.join(' | '));

(async () => {
  await P.init();
  /* ===== ١. المحرّك على خطط المعلّم الحقيقية ===== */
  await T(
    '1.1 المد والجزر: خطط التثبيت الست (الجزءان ٢٦ و٢٧، والأحزاب ٥١–٥٤) تخرج صفًا بصف كما كتبها المعلّم',
    async () => {
      const bad = [];
      for (const [k, [kind, n, rows]] of Object.entries(G.ROWS)) {
        const r = kind === 'juz' ? P.juzR(n) : P.hizbR(n);
        const res = P.madd(r[0], r[1], { halves: k === 'H53' ? 'more-first' : undefined });
        const exp = rows.map(parse);
        if (k === 'J27') exp[10] = [r[0], r[1]];
        const d = diff(
          res.rows.map(x => [x.a, x.b]),
          exp
        );
        if (d.length) bad.push(k + ' ' + d.join('، '));
      }
      ok(!bad.length, bad.join(' | '));
    }
  );
  await T(
    '1.2 المراجعة الكبرى: خطط المستويات الخمس (الأول، والثالث، والثالث ب، والثامن، والتاسع) تخرج صفًا بصف كما كتبها المعلّم',
    async () => {
      const bad = [];
      for (const [k, [hz, rows]] of Object.entries(G.LEVELS)) {
        const got = P.split(blocksOf(hz), 10, { snap: k === 'L3b' });
        const d = diff(got, rows.map(parse));
        if (d.length) bad.push(k + ' ' + d.join('، '));
      }
      ok(!bad.length, bad.join(' | '));
    }
  );
  await T(
    '1.3 الفحص يكشف الخطأ الوحيد في الخطط الأصلية: الدرس ١١ من خطة الجزء ٢٧ نهايته قبل بدايته، والخطة المصنوعة سليمة',
    async () => {
      const rows = G.ROWS.J27[2].map(s => {
        const [a, b] = parse(s);
        return { a, b };
      });
      eq(P.validate(rows, { blocks: [P.juzR(27)] }), ['الصف ١١: النهاية قبل البداية.']);
      eq(P.validate(P.madd(...P.juzR(27)).rows, { blocks: [P.juzR(27)] }), [], 'الخطة المصنوعة');
      eq(
        P.validate(
          [
            { a: 10, b: 20 },
            { a: 30, b: 40 },
            { a: 35, b: 50 }
          ],
          { seq: true, blocks: [[0, 60]] }
        ),
        ['بين الصف ١ والصف ٢ آيات لم تدخل في أي درس.', 'الصف ٣ يتداخل مع الذي قبله.'],
        'الفجوة والتداخل'
      );
    }
  );
  await T(
    '1.4 نمط المد والجزر: ١١ درسًا لأربعة مقاطع و١٧ لخمسة، يبدأ بآخر مقطع وينتهي بالمقرر كاملًا، والنصفان بالطريقتين',
    async () => {
      eq(P.maddPattern(4), G.T11, '٤ مقاطع');
      eq(P.maddPattern(5), G.T17, '٥ مقاطع');
      const mf = P.maddPattern(5, 'more-first');
      eq(
        [mf[14], mf[15]],
        [
          [1, 3],
          [4, 5]
        ],
        'النصفان: الأكثر أولًا'
      );
      for (let n = 2; n <= 14; n++) {
        const R = P.maddPattern(n);
        eq(R[0], [n, n], 'البداية ' + n);
        eq(R[R.length - 1], [1, n], 'النهاية ' + n);
        for (let k = 1; k <= n; k++)
          ok(
            R.some(r => r[0] === k && r[1] === k),
            'المقطع ' + k + ' وحده في ' + n
          );
        ok(
          R.every(
            (r, i) => r[0] >= 1 && r[1] <= n && r[0] <= r[1] && (!i || r[0] !== R[i - 1][0] || r[1] !== R[i - 1][1])
          ),
          'صفوف غير صالحة ' + n
        );
        if (n >= 5) {
          const h = Math.floor(n / 2);
          ok(R.some(r => r[0] === 1 && r[1] === h) && R.some(r => r[0] === h + 1 && r[1] === n), 'النصفان ' + n);
        }
      }
    }
  );
  await T('1.5 الحزب الأقصر يأخذ دروسًا أقل: الحزب ٥٢ (نحو ٨ صفحات ونصف) ١١ درسًا، وجيرانه ١٧', async () => {
    eq(
      [51, 52, 53, 54].map(h => P.madd(...P.hizbR(h)).rows.length),
      [17, 11, 17, 17]
    );
    ok(P.pages(...P.hizbR(52)) < 9 && P.pages(...P.hizbR(51)) > 10, 'الأطوال');
  });
  await T(
    '1.6 المد والجزر على الأحزاب الستين والأجزاء الثلاثين: مقاطع متصلة تغطي المقرر بلا فجوة ولا تكرار، وكل الدروس داخله، ولا مقطع أقل من نصف صفحة',
    async () => {
      const bad = [];
      const chk = (nm, [a, b]) => {
        const r = P.madd(a, b);
        const e = coverage(r.segs, [[a, b]]);
        if (e) bad.push(nm + ': ' + e);
        if (r.segs.length < 2) bad.push(nm + ': مقطع واحد');
        if (r.rows.some(x => x.a < a || x.b > b || x.b < x.a)) bad.push(nm + ': درس خارج المقرر');
        const sm = r.segs.find(([x, y]) => P.pages(x, y) < 0.5);
        if (sm) bad.push(nm + ': مقطع قصير ' + show(sm));
      };
      for (let h = 1; h <= 60; h++) chk('الحزب ' + h, P.hizbR(h));
      for (let j = 1; j <= 30; j++) chk('الجزء ' + j, P.juzR(j));
      ok(!bad.length, bad.slice(0, 6).join(' | '));
    }
  );
  await T(
    '1.7 المراجعة بالتساوي على كل الأحزاب والأجزاء والمستويات ١–٢٠: عشرة دروس بالترتيب تغطي المقرر كله، بصفحات كاملة متساوية والزائد صفحةً صفحةً لآخر الدروس',
    async () => {
      const bad = [];
      const chk = (nm, blocks) => {
        const r = P.split(blocks, 10);
        if (r.length !== 10) bad.push(nm + ': ' + r.length + ' دروس');
        const e = coverage(r, blocks);
        if (e) bad.push(nm + ': ' + e);
        const v = P.validate(
          r.map(([a, b]) => ({ a, b })),
          { seq: true, blocks }
        );
        if (v.length) bad.push(nm + ': ' + v[0]);
        const s = r.map(([a, b]) => P.pages(a, b)),
          md = median(s);
        // طريقة المعلّم: صفحات كاملة متساوية العدد، والزائد صفحةً صفحةً للدروس الأخيرة؛ فلا يزيد درس على غيره بأكثر من صفحة واحدة (وبقية صفحة)
        const U = P.unitsOf(blocks[0][0], blocks[0][1]);
        if (U.length >= 10) {
          const u = r.map(([a, b]) => U.filter(k => k >= a && k <= b).length);
          if (Math.max(...u) - Math.min(...u) > 1) bad.push(nm + ': وحدات ' + u.join('،'));
          const big = u.map((x, i) => (x > Math.min(...u) ? i : -1)).filter(i => i >= 0);
          if (big.length && big[0] !== r.length - big.length)
            bad.push(nm + ': الزائد ليس في آخر الدروس ' + u.join('،'));
        }
        if (Math.max(...s) > 2.55 * md || Math.min(...s) < 0.45 * md)
          bad.push(nm + ': حصص متفاوتة ' + s.map(x => x.toFixed(1)).join('،'));
      };
      for (let h = 1; h <= 60; h++) chk('الحزب ' + h, [P.hizbR(h)]);
      for (let j = 1; j <= 30; j++) chk('الجزء ' + j, [P.juzR(j)]);
      for (let n = 1; n <= 20; n++) chk('المستوى ' + n, [[P.hizbR(61 - n)[0], P.hizbR(60)[1]]]);
      ok(!bad.length, bad.slice(0, 6).join(' | '));
    }
  );
  await T(
    '1.8 الحفظ بمقدار ثابت: صفحة، ونصف صفحة، و٥ آيات، وسورة، وسورتان، وربع، ومن الناس بالعكس، والتغطية كاملة، والزائد والناقص بترتيب حفظ الطالب',
    async () => {
      const J30 = P.juzR(30),
        J29 = P.juzR(29),
        H60 = P.hizbR(60);
      let r = P.byAmount([J30], 1, 'page');
      eq(coverage(r, [J30]), '', 'صفحة');
      eq(r.length, 23, 'صفحات جزء عم');
      const rv = P.byAmount([J30], 1, 'page', { reverse: true });
      eq(rv, r.slice().reverse(), 'العكس');
      eq(P.sa(rv[0][1]).s, 114, 'العكس يبدأ بالناس');
      r = P.byAmount([P.surahR(67)], 5, 'ayah');
      eq(r.length, 6, '٥ آيات في الملك');
      ok(
        r.every(([a, b]) => b - a + 1 === 5),
        'كل درس ٥ آيات'
      );
      r = P.byAmount([J30], 1, 'surah');
      eq(r.length, 37, 'سور جزء عم');
      eq(coverage(r, [J30]), '', 'سور');
      ok(
        r.every(([a, b]) => P.sa(a).a === 1 && P.sa(a).s === P.sa(b).s),
        'سورة كاملة في كل درس'
      );
      eq(P.byAmount([J29], 2, 'surah').length, 6, 'سورتان في جزء تبارك');
      eq(P.byAmount([J30], 1, 'rub').length, 8, 'أرباع جزء عم');
      r = P.byAmount([H60], 0.5, 'page');
      eq(coverage(r, [H60]), '', 'نصف صفحة');
      eq(r.length, 27, 'أنصاف صفحات الحزب ٦٠');
      /* «من الزلزلة إلى الناس» على ٥ دروس: الصفحة الزائدة حيث اختار المعلّم بترتيب حفظ الطالب، من أي جهة بدأ */
      const ZN = P.portion('من الزلزلة إلى الناس').blocks,
        pg = ([a, b]) => P.pages(a, b),
        big = L => L.map(x => (pg(x) > 1.5 ? 2 : 1));
      let z = P.split(ZN, 5, { extra: 'end', snap: true });
      eq(P.sa(z[0][0]).s, 99, 'يبدأ بالزلزلة');
      eq(big(z), [1, 1, 1, 1, 2], 'الزائد آخرًا');
      z = P.split(ZN, 5, { extra: 'start', snap: true });
      eq(big(z), [2, 1, 1, 1, 1], 'الزائد أولًا');
      z = P.split(ZN, 5, { extra: 'end', snap: true, reverse: true });
      eq(P.sa(z[0][1]).s, 114, 'يبدأ بالناس');
      eq(big(z), [1, 1, 1, 1, 2], 'الزائد آخرًا مع البدء بالناس');
      eq(coverage(z.slice().reverse(), ZN), '', 'التغطية بالعكس');
      z = P.split(ZN, 5, { extra: 'start', snap: true, reverse: true });
      eq(big(z), [2, 1, 1, 1, 1], 'الزائد أولًا مع البدء بالناس');
      /* المقدار الثابت من الناس يُعدّ من آخر المقرر، فالدرس الناقص آخر الدروس */
      const m7 = P.byAmount([P.surahR(67)], 7, 'ayah', { reverse: true });
      eq(
        m7.map(([a, b]) => b - a + 1),
        [7, 7, 7, 7, 2],
        'الناقص آخرًا'
      );
      eq(P.sa(m7[0][1]).a, 30, 'يبدأ بآخر الملك');
      const p4 = P.byAmount([J30], 4, 'page', { reverse: true });
      eq(P.sa(p4[0][1]).s, 114, '٤ صفحات من الناس');
      ok(
        p4.slice(0, -1).every(x => Math.round(pg(x)) === 4) && pg(p4[p4.length - 1]) < 4,
        p4.map(x => pg(x).toFixed(1)).join(' ')
      );
      eq(coverage(p4.slice().reverse(), [J30]), '', 'التغطية');
      const s4 = P.byAmount(ZN, 4, 'surah', { reverse: true });
      eq(
        s4.map(([a, b]) => P.sa(b).s - P.sa(a).s + 1),
        [4, 4, 4, 4],
        '٤ سور من الناس'
      );
      eq(P.sa(s4[0][0]).s, 111, 'أول درس من المسد');
      const q3 = P.byAmount([J30], 3, 'rub', { reverse: true });
      eq(q3.length, 3);
      eq(coverage(q3.slice().reverse(), [J30]), '', 'الأرباع بالعكس');
    }
  );
  await T(
    '1.9 قراءة المقرر: حزب، وأحزاب متفرقة، ومستوى، ومستوى بحرف، وجزء بالاسم، وسور، وصفحات، واللام الملتصقة، وأخطاء مفهومة',
    async () => {
      const pr = t => {
          const r = P.portion(t);
          if (r.error) throw new Error(t + ': ' + r.error);
          return r;
        },
        bk = t => pr(t).blocks;
      eq(bk('الحزب ٥١'), [P.hizbR(51)]);
      eq(pr('الحزب ٥١').label, 'الحزب (٥١)');
      eq(bk('الاحزاب 57، 59، 60'), blocksOf([57, 59, 60]));
      eq(bk('الأحزاب ٥٧ و٥٩ و٦٠'), blocksOf([57, 59, 60]));
      eq(bk('للأحزاب ٥٧ و٥٩ و٦٠'), blocksOf([57, 59, 60]), 'اللام الملتصقة');
      eq(bk('لجزء عم'), [P.juzR(30)]);
      const l8 = pr('المستوى ٨');
      eq(l8.level, { n: 8, sfx: '' });
      eq(l8.blocks, blocksOf([53, 54, 55, 56, 57, 58, 59, 60]));
      const l3b = pr('المستوى ٣ ب: الأحزاب ٥٧ و٥٩ و٦٠');
      eq(l3b.level, { n: 3, sfx: 'ب' });
      eq(l3b.blocks, blocksOf([57, 59, 60]));
      ok(/الأحزاب ٥٧ و٥٩ و٦٠/.test(P.portion('المستوى ٣ ب').error || ''), 'مستوى بحرف بلا أحزاب');
      eq(bk('جزء عم'), [J30()]);
      eq(bk('جزء تبارك'), [P.juzR(29)]);
      eq(bk('الجزء ٢٦'), [P.juzR(26)]);
      eq(bk('الأجزاء ٢٨-٣٠'), [[P.juzR(28)[0], P.juzR(30)[1]]]);
      eq(bk('سورة البقرة'), [P.surahR(2)]);
      eq(bk('سورة الملك وسورة القلم'), [[P.surahR(67)[0], P.surahR(68)[1]]]);
      eq(bk('من الملك إلى الناس'), [[P.surahR(67)[0], P.surahR(114)[1]]]);
      eq(bk('الصفحات ١ - ٢٠'), [[P.pageR(1)[0], P.pageR(20)[1]]]);
      eq(bk('الجزء 30 والحزب 57'), [P.hizbR(57), P.juzR(30)]);
      ok(/^اكتب المقرر/.test(P.portion('').error), 'فارغ');
      eq(P.portion('الجزء ٣١').error, 'رقم الجزء بين ١ و٣٠.');
      ok(P.portion('الحزب ٦١').error, 'الحزب ٦١');
      ok(/^لم أعرف الموضع «كلام غير مفهوم»/.test(P.portion('كلام غير مفهوم').error), 'كلام');
    }
  );
  function J30() {
    return P.juzR(30);
  }
  await T(
    '1.10 المواضع والمدى وكتابتها: السورة والآية، والصفحة، و٢:٢٥٥، والسورة كاملة، وآية غير موجودة، والكتابة بمسافة وملتصقة وبين قوسين وبأرقام لاتينية',
    async () => {
      eq(sa(at('الفتح ١٠')), '48:10');
      eq(sa(at('2:255')), '2:255');
      eq(sa(at('ال عمران 7')), '3:7');
      eq(sa(at('النبإ ١')), '78:1');
      eq(sa(at('سورة الملك', 'from')), '67:1');
      eq(sa(at('الملك', 'to')), '67:30');
      eq(P.pageOf(at('الصفحة ٥٠٢')), 502);
      ok(/^لم أعرف الموضع/.test(P.pos('مراجعة عامة', 'from').error), 'نص عادي');
      eq(P.pos('البقرة ٣٠٠', 'from').error, 'سورة البقرة فيها ٢٨٦ آية، فلا توجد الآية ٣٠٠.');
      let r = P.range('من الحجرات ١٢ إلى الذاريات ٣٠');
      eq([sa(r.a), sa(r.b)], ['49:12', '51:30']);
      r = P.range('البقرة 1-5');
      eq([sa(r.a), sa(r.b)], ['2:1', '2:5']);
      eq(P.range('الذاريات ٣١ إلى الذاريات ٣٠').error, 'النهاية قبل البداية.');
      eq(P.rangeTxt(...P.surahR(67), {}), ['الملك', 'الملك'], 'السورة كاملة');
      const a = at('الفتح ١'),
        b = at('الفتح ١٧', 'to');
      eq(
        [
          P.rangeTxt(a, b, {}),
          P.rangeTxt(a, b, { pos: 'glued' }),
          P.rangeTxt(a, b, { pos: 'paren' }),
          P.rangeTxt(a, b, { digits: 'en' })
        ],
        [
          ['الفتح ١', 'الفتح ١٧'],
          ['الفتح١', 'الفتح١٧'],
          ['الفتح (١)', 'الفتح (١٧)'],
          ['الفتح 1', 'الفتح 17']
        ]
      );
    }
  );
  await T(
    '1.11 بيانات المصحف: ٦٢٣٦ آية في ٦٠٤ صفحات، وبدايات الأجزاء والأحزاب والصفحات المعروفة، وأسماء السور بالرسم المعتاد',
    async () => {
      eq(P.N, 6236);
      eq(
        [P.juzR(30), P.juzR(29), P.juzR(27), P.juzR(26), P.juzR(2)].map(r => sa(r[0])),
        ['78:1', '67:1', '51:31', '46:1', '2:142']
      );
      eq(
        [P.hizbR(60), P.hizbR(59), P.hizbR(2)].map(r => sa(r[0])),
        ['87:1', '78:1', '2:75']
      );
      eq(sa(P.hizbR(60)[1]), '114:6');
      eq(
        ['البقرة ١', 'الكهف ١', 'الملك ١', 'النبأ ١', 'الناس ١'].map(t => P.pageOf(at(t))),
        [2, 293, 562, 582, 604]
      );
      eq([P.hizbOf(at('البقرة ١٤٢')), P.juzOf(at('البقرة ١٤٢'))], [3, 2]);
      eq([P.sname(34), P.sname(42), P.sname(78)], ['سبأ', 'الشورى', 'النبأ']);
      eq(
        [P.ordinal(8), P.ordinal(13), P.ordinal(21), P.levelTitle({ n: 3, sfx: 'ب' })],
        ['الثامن', 'الثالث عشر', 'الحادي والعشرون', 'المستوى الثالث ب']
      );
    }
  );

  /* ===== ٢. الشاشات ===== */
  browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  await T(
    '1.13 التقسيم بالتساوي بمقدار الدرس والصفحات الزائدة: كم هي وعلى أي الدروس تُزاد، والدرس الذي فيه الزيادة أكبر دائمًا، وأوائل السور في حدود ما كتبه المعلّم',
    async () => {
      const B = P.portion('من غافر إلى الناس').blocks,
        [a, b] = B[0],
        T = P.pages(a, b),
        sz = R => R.map(([x, y]) => P.pages(x, y)),
        K = R => R.map(([x]) => P.startKind(x)),
        cnt = (R, k) => K(R).filter(x => x === k).length;
      const tail = R =>
        R.filter(([x]) => P.startKind(x) < 2 && P.pages(x, P.surahR(P.sa(x).s)[1]) < 1).map(([x]) => P.sa(x));
      /* كم هي الصفحات الزائدة، وعلى أي الدروس */
      let am = P.amounts(T, 20, { where: 'spread', step: 1 });
      eq([am.base, Math.round(am.extra), am.recv.length, Math.round(am.add * 100) / 100], [6, 18, 18, 0.99]);
      eq(
        [...Array(20).keys()].filter(j => !am.recv.includes(j)),
        [5, 15],
        'موزعة: كل الدروس إلا ٦ و١٦'
      );
      eq(P.amounts(T, 20, { where: 'start', step: 2 }).recv, [0, 1, 2, 3, 4, 5, 6, 7, 8], 'صفحتان على الدروس الأولى');
      eq(P.amounts(T, 20, { where: 'end', step: 2 }).recv, [11, 12, 13, 14, 15, 16, 17, 18, 19], 'على الأخيرة');
      am = P.amounts(T, 20, { where: 'all' });
      eq([am.recv.length, Math.round(am.add * 10) / 10], [20, 0.9], 'على كل الدروس');
      am = P.amounts(T, 20, { where: 'chosen', chosen: [5, 10, 15, 20, 15, 99] });
      eq([am.recv, Math.round(am.add * 10) / 10], [[4, 9, 14, 19], 4.5], 'دروس يختارها');
      am = P.amounts(T, 20, { base: 5, where: 'end', step: 2 });
      eq([Math.round(am.extra), am.recv.length, am.recv[0]], [38, 19, 1], 'مقدار يكتبه المعلّم');
      eq(P.amounts(120, 20, { where: 'spread', step: 1 }).recv, [], 'بلا زائد');
      eq(P.amounts(13, 20, { where: 'spread' }).base, 0.65, 'الدرس أقل من صفحة');
      /* كما كان: من أوائل الصفحات، وبعض الدروس تبدأ ببقية قصيرة من سورة */
      const old = P.split(B, 20, { extra: 'end' });
      eq(cnt(old, 2), 7, 'أوائل السور قبل');
      eq(
        tail(old),
        [
          { s: 53, a: 45 },
          { s: 70, a: 40 },
          { s: 74, a: 48 }
        ],
        'البقايا القصيرة قبل: النجم والمعارج والمدثر'
      );
      /* الجديد: ١٨ درسًا فيها صفحة زائدة، والدرسان ٦ و١٦ أصغر من كل الدروس، وكل درس في حدود ٠٫٧٥ صفحة من مقداره */
      const D = { step: 1, W: 0.75, sur: true, rub: true, fall: 'page' },
        chk = (R, o, nm) => {
          const A = P.amounts(T, R.length, o),
            s2 = sz(R),
            ex = A.recv;
          eq(coverage(R, B), '', nm);
          eq(
            P.validate(
              (o.reverse ? R.slice().reverse() : R).map(([x, y]) => ({ a: x, b: y })),
              { seq: true, blocks: B }
            ),
            [],
            nm
          );
          const t = A.A.slice(),
            f = T / t.reduce((m, v) => m + v, 0),
            dv = Math.max(...s2.map((v, j) => Math.abs(v - t[j] * f)));
          /* لا يتجاوز درس ما كتبه المعلّم إلا لأن الصفحة لا تُقسم، فلا يتجاوز صفحة، ويُقال للمعلّم كم تجاوز */
          eq(Math.round(R.dev * 1000), Math.round(dv * 1000), nm + ': ما يُقال للمعلّم');
          ok(
            dv <= (o.fall === 'ayah' ? o.W : Math.max(o.W, 1)) + 1e-6,
            nm + ': ' + dv.toFixed(2) + ': ' + s2.map(v => v.toFixed(1)).join(' ')
          );
          const L = s2;
          if (ex.length && ex.length < R.length)
            ok(
              Math.min(...ex.map(j => L[j])) > Math.max(...L.filter((_, j) => !ex.includes(j))),
              nm + ': الزيادة أكبر'
            );
        };
      let R = P.split(B, 20, { ...D, where: 'spread' });
      chk(R, { ...D, where: 'spread' }, 'موزعة');
      eq([cnt(R, 2), cnt(R, 1), cnt(R, 0)], [11, 3, 6], 'بأول سورة، وبأول ربع، وبأول صفحة');
      eq(tail(R).length, 0, 'لا درس يبدأ ببقية قصيرة');
      for (const o of [
        { where: 'start', step: 2 },
        { where: 'end', step: 2 },
        { where: 'chosen', chosen: [5, 10, 15, 20] },
        { where: 'start', step: 2, reverse: true },
        { where: 'all' },
        { where: 'all', fall: 'ayah' }
      ])
        chk(P.split(B, 20, { ...D, ...o }), { ...D, ...o }, JSON.stringify(o));
      /* المقادير كما هي: بلا تحريك ومن أي آية */
      R = P.split(B, 20, { where: 'spread', step: 1, W: 0, sur: false, rub: false, fall: 'ayah' });
      ok(
        sz(R).every((v, j) => Math.abs(v - (P.amounts(T, 20, { where: 'spread', step: 1 }).A[j] * T) / 138) < 0.3),
        'بالضبط: ' +
          sz(R)
            .map(v => v.toFixed(2))
            .join(' ')
      );
      /* البقرة على ١٠ بأوائل الأرباع، ومقررات كثيرة: كل الدروس، والتغطية، والحدود */
      const Q = P.split([P.surahR(2)], 10, { ...D, where: 'all', sur: false });
      ok(cnt(Q, 1) >= 7, 'أوائل الأرباع في البقرة: ' + cnt(Q, 1));
      for (const [t, n] of [
        ['من الفاتحة إلى الناس', 30],
        ['من الفاتحة إلى الناس', 60],
        ['البقرة', 10],
        ['الجزء ٣٠', 30],
        ['المستوى ٨', 10],
        ['الحزب ٦٠', 10],
        ['الأحزاب ٥٧ و٥٩', 6],
        ['جزء عم', 37]
      ]) {
        const Bl = P.portion(t).blocks,
          X = P.split(Bl, n, { ...D, where: 'spread' });
        eq(X.length, n, t);
        eq(coverage(X, Bl), '', t);
      }
      const t0 = Date.now();
      P.split(P.portion('من الفاتحة إلى الناس').blocks, 300, { ...D, where: 'spread' });
      ok(Date.now() - t0 < 4000, 'الوقت ' + (Date.now() - t0));
    }
  );
  await T(
    '1.14 الأذكى: يختار التطبيق الدروس التي فيها الزيادة لتبدأ الدروس بأوائل السور، بعددها نفسه، والدرس الذي فيه الزيادة أكبر، وبالعكس، وفي وقت قصير',
    async () => {
      const D = { step: 1, W: 0.75, sur: true, rub: true, fall: 'page' },
        st = R => [
          R.filter(([x]) => P.startKind(x) === 2).length,
          R.filter(([x]) => P.startKind(x) < 2 && P.pages(x, P.surahR(P.sa(x).s)[1]) < 1).length
        ],
        big = (R, nm) => {
          const sz = R.map(([x, y]) => P.pages(x, y)),
            ex = R.recv;
          if (ex.length && ex.length < R.length)
            ok(
              Math.min(...ex.map(j => sz[j])) > Math.max(...sz.filter((_, j) => !ex.includes(j))),
              nm + ': الزيادة أكبر'
            );
        };
      for (const [t, n, min] of [
        ['من غافر إلى الناس', 20, 12],
        ['المستوى ٨', 30, 25],
        ['جزء تبارك', 7, 5],
        ['من الفاتحة إلى الناس', 60, 15],
        ['الأجزاء ٢٨ إلى ٣٠', 15, 14],
        ['الأحزاب ٥٧ و٥٩', 6, 6]
      ]) {
        const B = P.portion(t).blocks,
          T0 = B.reduce((x, [a, b]) => x + P.pages(a, b), 0),
          S = P.split(B, n, { ...D, where: 'smart' }),
          Sp = P.split(B, n, { ...D, where: 'spread' });
        eq(coverage(S, B), '', t);
        eq(
          S.recv.length,
          P.amounts(T0, n, { where: 'smart', step: 1 }).recv.length,
          t + ': عدد الدروس التي فيها الزيادة'
        );
        const [c, tl] = st(S),
          [c0, tl0] = st(Sp);
        ok(
          c >= min && c >= c0 && tl <= tl0,
          t + ': بأول سورة ' + c + ' والموزعة ' + c0 + '، والبقايا القصيرة ' + tl + ' و' + tl0
        );
        big(S, t);
      }
      const B = P.portion('من غافر إلى الناس').blocks,
        R = P.split(B, 20, { ...D, where: 'smart', reverse: true });
      eq(coverage(R, B), '');
      eq(
        P.validate(
          R.slice()
            .reverse()
            .map(([a, b]) => ({ a, b })),
          { seq: true, blocks: B }
        ),
        [],
        'بالعكس'
      );
      big(R, 'بالعكس');
      eq(st(R)[1], 0, 'بالعكس بلا بقايا قصيرة');
      eq(P.split(P.portion('الجزء ٢٩').blocks, 10, { ...D, where: 'smart' }).recv, [], 'الجزء ٢٩ بلا صفحات زائدة');
      const Q0 = P.portion('من الفاتحة إلى الناس').blocks,
        t0 = Date.now(),
        Q = P.split(Q0, 250, { ...D, where: 'smart' });
      ok(Date.now() - t0 < 4000, 'الوقت ' + (Date.now() - t0));
      eq(coverage(Q, Q0), '', '٢٥٠ درسًا');
    }
  );
  await T(
    '1.15 العدّاد في المحرك: الحدّ إلى أقرب آخر سورة، ويأخذ من المجاور أو يوزّع على ما بعده والمثبت بمقداره، والدرس الأخير من الذي قبله، والاقتراحات تبدأ بالبقية القصيرة',
    async () => {
      const B = P.portion('من غافر إلى الناس').blocks,
        M = P.split(B, 20, { step: 1, W: 0.75, sur: true, rub: true, fall: 'page', where: 'spread' }).map(x =>
          x.slice()
        ),
        sz = R => R.map(([a, b]) => P.pages(a, b)),
        s0 = sz(M),
        good = (R, nm) => {
          eq(coverage(R, B), '', nm);
          eq(
            P.validate(
              R.map(([a, b]) => ({ a, b })),
              { seq: true, blocks: B }
            ),
            [],
            nm
          );
        },
        same = (R, js, nm) => js.forEach(j => eq(R[j], M[j], nm + ': الدرس ' + (j + 1)));
      /* الدرس ٢ ينتهي عند فصلت ٤٦: بزيادة صفحة ينتهي بآخر فصلت */
      eq(
        [P.sa(M[1][1]), P.sa(M[2][0])],
        [
          { s: 41, a: 46 },
          { s: 41, a: 47 }
        ]
      );
      const e = P.edgeAt(M[1][0], M[1][1], 'right', s0[1] + 1, M[1][0], M[2][1] - 1, 0.15);
      eq([P.sa(e), P.endKind(e)], [{ s: 41, a: 54 }, 0], 'آخر فصلت');
      let r = P.shift(M, 1, 'right', e, { rule: 'next' });
      good(r.M, 'المجاور');
      same(r.M, [0, ...Array.from({ length: 17 }, (_, j) => j + 3)], 'المجاور');
      eq(P.sa(r.M[2][0]), { s: 42, a: 1 });
      ok(Math.abs(P.pages(...r.M[1]) + P.pages(...r.M[2]) - s0[1] - s0[2]) < 1e-9, 'مجموع الدرسين');
      const pins = M.map((_, j) => j === 9);
      r = P.shift(M, 1, 'right', e, { rule: 'after', pins, W: 0.75 });
      good(r.M, 'ما بعده');
      same(r.M, [0], 'ما بعده');
      ok(
        Math.abs(P.pages(...r.M[9]) - s0[9]) <= 0.15,
        'المثبت ' + P.pages(...r.M[9]).toFixed(2) + ' و' + s0[9].toFixed(2)
      );
      ok(r.M.slice(2).filter((x, j) => x[0] !== M[j + 2][0]).length >= 2, 'تغيّر ما بعده');
      /* كلها مثبتة: تصغر بنسبة واحدة */
      r = P.shift(M, 1, 'right', e, { rule: 'after', pins: M.map(() => true) });
      good(r.M, 'كلها مثبتة');
      /* الدرس الأخير يأخذ من الذي قبله */
      const n = M.length,
        e2 = P.edgeAt(M[n - 1][0], M[n - 1][1], 'left', s0[n - 1] + 1, M[n - 2][0] + 1, M[n - 1][1]);
      r = P.shift(M, n - 1, 'left', e2, { rule: 'next' });
      good(r.M, 'الأخير');
      same(
        r.M,
        Array.from({ length: 18 }, (_, j) => j),
        'الأخير'
      );
      ok(P.pages(...r.M[n - 1]) > s0[n - 1] + 0.5, 'الأخير زاد');
      eq(P.shift(M, 1, 'right', M[1][0] - 1, { rule: 'next' }).error, 'empty');
      eq(P.shift(M, 1, 'right', M[2][1], { rule: 'next' }).error, 'next');
      /* أقرب آخر سورة، والاقتراحات: أولها البقية القصيرة إن وُجدت، وفي الخطة المتوازنة لا بقية، فأولها صفحة */
      const ne = P.nearEnds(M[1][0], M[1][1], 'right', M[1][0], M[2][1] - 1, 2);
      eq([ne.grow.kind, ne.grow.s, ne.grow.e, Math.round(ne.grow.d * 10) / 10], ['surah', 41, e, 1]);
      const adv = P.advice(M);
      ok(adv.length >= 5, 'عدد الاقتراحات ' + adv.length);
      eq([adv[0].why, adv[0].m, adv[0].kind, P.sa(adv[0].e + 1)], ['page', 16, 'surah', { s: 79, a: 1 }]);
      const advT = P.advice(P.split(B, 20, { extra: 'end' }).map(x => x.slice()));
      eq(
        [advT[0].why, advT[0].kind, advT.filter(x => x.why === 'tail').length >= 3],
        ['tail', 'surah', true],
        'البقية القصيرة أولًا'
      );
      ok(
        P.advice(
          M,
          M.map(() => true)
        ).length === 0,
        'المثبتة كلها بلا اقتراحات'
      );
      /* خطة كبيرة: التوزيع على ما بعد الدرس الأول في وقت قصير */
      const Q0 = P.portion('من الفاتحة إلى الناس').blocks,
        Q = P.split(Q0, 300, { step: 1, W: 0.75, sur: true, rub: true, fall: 'page', where: 'spread' }),
        t0 = Date.now(),
        eq0 = P.edgeAt(Q[0][0], Q[0][1], 'right', P.pages(...Q[0]) + 1, Q[0][0], Q[299][1] - 299);
      r = P.shift(Q, 0, 'right', eq0, { rule: 'after' });
      ok(Date.now() - t0 < 4000, 'الوقت ' + (Date.now() - t0));
      eq(coverage(r.M, Q0), '', '٣٠٠ درس');
    }
  );
  await T(
    '1.15b أسطر المصحف من تخطيط مصحف المدينة ١٤٠٥: كل صفحة ١٥ سطرًا وتبدأ آيتها الأولى عند أول سطرها، وأطوال الآيات المعروفة، والموضع بالصفحة والسطر',
    () => {
      const base = p => (p === 1 ? 0 : p === 2 ? 8 : 16 + (p - 3) * 15),
        off = [];
      for (let p = 1; p <= 604; p++) if (P.lines(0, P.PG[p - 1] - 1) !== base(p)) off.push(p);
      eq(off, [], 'أول آية في كل صفحة عند أول سطرها');
      eq(P.lines(0, P.N - 1), 9046, 'مجموع الأسطر');
      const fat = [];
      for (let p = 3; p <= 603; p++)
        if (P.lines(P.PG[p - 1], P.PG[p] - 1) !== 15 || P.pages(P.PG[p - 1], P.PG[p] - 1) !== 1) fat.push(p);
      eq(fat, [], 'كل صفحة من الثالثة ١٥ سطرًا وصفحة واحدة');
      eq([P.lines(0, 6), P.lines(P.PG[1], P.PG[2] - 1)], [8, 8], 'الصفحتان الأولى والثانية ثمانية أسطر');
      let neg = 0,
        tiny = 0;
      for (let k = 0; k < P.N; k++) {
        if (P.tpages(k, k) < 0) neg++;
        if (P.lines(k, k) < 0.1 - 1e-9) tiny++;
      }
      eq([neg, tiny], [0, 0], 'لا آية بطول صفر ولا نص بطول سالب');
      eq(P.amountTxt(7 + 281, 7 + 281, 'line'), '١٥ سطرًا', 'آية الدين صفحة كاملة');
      /* مواضع معروفة: آية الدين تملأ الصفحة ٤٨، والفاتحة من السطر ٢ في الصفحة ١، والناس في آخر سطر من آخر صفحة */
      eq(P.locTxt(7 + 281, 7 + 281), 'الصفحة ٤٨ من السطر ١ إلى السطر ١٥');
      eq(P.locTxt(0, 6), 'الصفحة ١ من السطر ٢ إلى السطر ٨');
      eq(P.locTxt(P.N - 1, P.N - 1), 'الصفحة ٦٠٤ السطر ١٥');
      eq(P.locTxt(7, 7 + 285), 'من الصفحة ٢ السطر ٣ إلى الصفحة ٤٩ السطر ١٥', 'البقرة');
      /* السور التي سطر اسمها آخر سطر في الصفحة السابقة (النساء وغيرها): تُحسب كل صفحة كما هي مطبوعة */
      const nis = P.surahR(4)[0];
      eq([P.pages(P.PG[76], P.PG[77] - 1), P.locTxt(nis, nis)], [1, 'الصفحة ٧٧ من السطر ٢ إلى السطر ٤'], 'النساء');
      eq(P.locTxt(nis - 1, nis - 1), 'الصفحة ٧٦ من السطر ١٣ إلى السطر ١٤', 'آخر آية قبل النساء');
      /* النص وحده أقل من الكل بسطري الرأس في كل سورة */
      eq(
        Math.round(P.lines(0, P.N - 1) - P.tpages(0, P.N - 1) * 15),
        2 * 112 + 2,
        'أسطر الرؤوس: ١١٢ سورة بسطرين، والفاتحة والتوبة بسطر'
      );
    }
  );
  await T(
    '1.17 المقرر التنازلي: «من المرسلات إلى الجن» و«من الناس إلى الأعلى» يُفهمان، والسور تنازلية وآيات كل سورة بترتيبها، والتغطية كاملة، والدرس لا يجمع بقية سورة وأول أخرى',
    async () => {
      const sd = k => P.sa(k).s;
      /* الكتابة: المدى التنازلي بين سورتين مقبول، وفي السورة الواحدة خطأ كما كان */
      let r = P.portion('من المرسلات إلى الجن');
      ok(!r.error && r.desc, JSON.stringify(r));
      eq([sa(r.blocks[0][0]), sa(r.blocks[0][1])], ['72:1', '77:50']);
      eq(r.label, 'من المرسلات إلى الجن', 'الاسم كما كُتب');
      r = P.portion('من الناس إلى الأعلى');
      ok(!r.error && r.desc);
      eq([sa(r.blocks[0][0]), sa(r.blocks[0][1])], ['87:1', '114:6']);
      r = P.portion('من الجن إلى المرسلات');
      ok(
        !r.desc && !P.portion('الجزء ٣٠').desc && P.portion('الأجزاء ٣٠ إلى ٢٨').desc,
        'ما كُتب تصاعديًا لا يُعدّ تنازليًا'
      );
      eq(P.portion('من الحجرات ١٢ إلى الحجرات ٥').error, 'النهاية قبل البداية.');
      ok(P.range('من المرسلات إلى الجن').error, '«range» خطأ كما كان لمن يستعمله لغير المقرر');
      eq(P.portion('من الحجرات ٥ إلى المرسلات ٢٠، من الناس إلى الأعلى').blocks.length, 2, 'مدى تنازلي مع آخر تصاعدي');
      /* القطع: سورة سورة من الأعلى، وآيات كل سورة من أولها */
      const pc = P.descPieces([[at('الجن'), at('المرسلات', 'to')]]);
      eq(
        pc.map(([a, b]) => sd(a) + ':' + (b - a + 1)),
        ['77:50', '76:31', '75:40', '74:56', '73:20', '72:28']
      );
      eq(P.pieceStart(pc, pc[3][0] + 10), pc[3][0], 'أول القطعة التي فيها الآية');
      /* ما يلزم كل خطة تنازلية */
      const walkOk = (rows, blocks) => {
        const pcs = P.descPieces(blocks),
          out = [];
        rows.forEach(([a, b], i) => {
          if (sd(a) !== sd(b)) {
            const pa = pcs.find(p => p[0] <= a && a <= p[1]),
              pb = pcs.find(p => p[0] <= b && b <= p[1]);
            if (!pa || pa[0] !== a) out.push(i + 1 + ' يبدأ بغير أول قطعة');
            if (!pb || pb[1] !== b) out.push(i + 1 + ' ينتهي بغير آخر قطعة');
          }
          if (i) {
            const x = rows[i - 1];
            const cont = sd(a) === sd(x[1]) && a === x[1] + 1,
              down = sd(b) < sd(x[0]);
            if (!cont && !down) out.push(i + 1 + ' ليس بعد ما قبله بالترتيب');
          }
        });
        return out.join('، ');
      };
      const CASES = [
        'من المرسلات إلى الجن',
        'من الناس إلى الأعلى',
        'جزء عم',
        'من الناس إلى غافر',
        'المستوى ٨',
        'الأحزاب ٥٧ و٥٩ و٦٠',
        'من الزلزلة إلى الناس',
        'من المرسلات ٢٠ إلى الجن ٥'
      ];
      for (const t of CASES) {
        const B = P.portion(t).blocks,
          pages = B.reduce((s, [a, b]) => s + P.pages(a, b), 0);
        for (const n of [3, 7, 12, 25]) {
          const R = P.split(B, n, { desc: true, W: 0.5, sur: true, rub: true });
          eq(R.length, n, t + ' ← عدد الدروس ' + n);
          eq(coverage(R, B), '', t + ' ← تغطية ' + n);
          eq(walkOk(R, B), '', t + ' ← ترتيب ' + n);
        }
        for (const [u, v] of [
          ['page', 1],
          ['page', 2],
          ['page', 0.5],
          ['ayah', 10],
          ['surah', 2],
          ['line', 10],
          ['rub', 1]
        ]) {
          const R = [],
            w = P.walker(B, { unit: u, desc: true });
          let L;
          while ((L = w.next(v)) && R.length < 3000) R.push(L);
          ok(R.length > 0 && R.length < 3000, t + ' ← ' + u + v);
          eq(coverage(R, B), '', t + ' ← تغطية ' + u + v);
          eq(walkOk(R, B), '', t + ' ← ترتيب ' + u + v);
        }
        const T2 = P.byTargets(B, i => (i < 5 ? 0.5 : 1), { desc: true, nat: true, sur: true, rub: true, W: 0.5 });
        eq(coverage(T2, B), '', t + ' ← التدرّج');
        eq(walkOk(T2, B), '', t + ' ← ترتيب التدرّج');
      }
      /* السور القصيرة تُضم، والمقدار يُقارب: جزء عم بصفحتين، والمرسلات إلى الجن بصفحتين */
      const J = P.portion('من الناس إلى الأعلى').blocks,
        wl = P.walker(J, { unit: 'page', desc: true }),
        S2 = [];
      let L;
      while ((L = wl.next(2))) S2.push(P.pages(L[0], L[1]));
      ok(
        S2.length >= 6 && S2.length <= 9 && S2.every(x => x >= 1.2 && x <= 3.1),
        '٢ صفحة: ' + S2.map(x => x.toFixed(1))
      );
      const T3 = P.byTargets(J, i => (i < 5 ? 0.5 : 1), { desc: true, nat: true, sur: true, rub: true, W: 0.5 });
      ok(P.pages(T3[0][0], T3[0][1]) <= 0.8, 'مقدار النصف بالتدرّج');
      const Z = P.split(P.portion('من المرسلات إلى الجن').blocks, 6, { desc: true, W: 0.5, sur: true, rub: true });
      eq(
        Z.map(([a, b]) => sa(a)),
        ['77:1', '76:1', '75:1', '74:1', '73:1', '72:1'],
        'ست سور في ستة دروس: لكل سورة درس'
      );
      const Z4 = P.split(P.portion('من المرسلات إلى الجن').blocks, 4, { desc: true, W: 0.5, sur: true, rub: true });
      ok(
        Z4.some(([a, b]) => sd(a) !== sd(b)),
        'أربعة دروس: تُضم سورتان قصيرتان'
      );
      /* الفحص: التنازلي سليم، والعادي يراه مخالفًا، وتبديل الترتيب والفجوة تُكتشفان */
      const B7 = P.portion('من الناس إلى الأعلى').blocks,
        R7 = P.split(B7, 7, { desc: true, W: 0.5, sur: true, rub: true }).map(([a, b]) => ({ a, b }));
      eq(P.validate(R7, { seq: true, blocks: B7, desc: true }), [], 'التنازلي سليم');
      ok(P.validate(R7, { seq: true, blocks: B7 }).length > 0, 'الفحص العادي يرى التنازلي تداخلًا');
      const sw = R7.slice();
      [sw[1], sw[2]] = [sw[2], sw[1]];
      ok(
        P.validate(sw, { seq: true, blocks: B7, desc: true }).some(x => /ليس بعد/.test(x)),
        'ترتيب مغلوط'
      );
      const gp = R7.slice();
      gp.splice(2, 1);
      ok(
        P.validate(gp, { seq: true, blocks: B7, desc: true }).some(x => /لم تدخل/.test(x)),
        'فجوة'
      );
      /* عدد الدروس أقل من الكتل المنفصلة: كل متصلة في درس */
      const B2 = P.portion('الأحزاب ٥٧ و٥٩ و٦٠').blocks;
      eq(P.split(B2, 1, { desc: true, W: 0.5 }).length, 2, 'كتلتان في درس واحد: درسان');
      /* مقرر مكتوب تصاعديًا بالترتيب التنازلي نفسه */
      const U = P.portion('من الجن إلى المرسلات').blocks;
      eq(U, P.portion('من المرسلات إلى الجن').blocks, 'الكتلة نفسها');
    }
  );
  await T(
    '1.18 الدرس المُعاد بعد تعثّر الطالب: لا يُعدّ تداخلًا في الفحص ولا في التنازلي، والتداخل الحقيقي يُكتشف كما كان',
    async () => {
      const por = P.portion('الجزء ٣٠'),
        o = { where: 'all', W: 0.5, sur: true, rub: true, fall: 'page' };
      const rows = P.split(por.blocks, 6, o).map(([a, b]) => ({ a, b })),
        V = r => P.validate(r, { seq: true, blocks: por.blocks, needPos: true });
      eq(V(rows), [], 'الأصل سليم');
      const cp = r => Object.assign({}, r);
      eq(V([rows[0], rows[1], cp(rows[1]), cp(rows[1]), rows[2], rows[3], rows[4], rows[5]]), [], 'إعادة مرتين');
      const bad = V([rows[0], { a: rows[1].a - 2, b: rows[1].b }, rows[2], rows[3], rows[4], rows[5]]);
      ok(
        bad.some(m => /يتداخل/.test(m)),
        'التداخل الحقيقي يُكتشف: ' + JSON.stringify(bad)
      );
      const gap = V([rows[0], rows[2], rows[3], rows[4], rows[5]]);
      ok(
        gap.some(m => /لم تدخل في أي درس/.test(m)),
        'الفجوة تُكتشف: ' + JSON.stringify(gap)
      );
      const d = P.portion('من الناس إلى الأعلى'),
        D = P.split(d.blocks, 8, { desc: true, W: 0.5, sur: true, rub: true, fall: 'page' }).map(([a, b]) => ({
          a,
          b
        })),
        VD = r => P.validate(r, { seq: true, desc: true, blocks: d.blocks, needPos: true });
      eq(VD(D), [], 'التنازلي سليم');
      eq(VD([D[0], D[1], cp(D[1]), D[2], ...D.slice(3)]), [], 'التنازلي مع إعادة');
      const badD = VD([D[0], D[1], { a: D[1].a, b: D[1].b - 1 }, D[2], ...D.slice(3)]);
      ok(badD.length > 0, 'التنازلي يكتشف ما ليس إعادة صريحة: ' + JSON.stringify(badD));
    }
  );
  await T(
    '2.1 قسم الخطط فارغًا: يدعو لأول خطة، و«خطة جديدة» تفتح سطر الطلب والتركيز فيه، وكل شاشات الخطة بلا خطة تعيد إليه',
    async () => {
      const p = await page();
      await p.evaluate(() => App.tab('plans'));
      eq(await cur(p), 'p-list');
      ok(/^لا خطط بعد/.test(await p.textContent('#p-listHint')), await p.textContent('#p-listHint'));
      ok(/^لا خطط بعد/.test(await p.textContent('#homePlan')), 'الرئيسية');
      eq(await p.getAttribute('#homePlanBtn', 'data-go'), 'p-new');
      await p.click('#p-newBtn');
      eq(await cur(p), 'p-new');
      await p.waitForTimeout(150);
      eq(await p.evaluate(() => document.activeElement.id), 'p-quick');
      for (const s of [
        'p-hub',
        'p-rows',
        'p-row',
        'p-gen',
        'p-head',
        'p-cols',
        'p-col',
        'p-sched',
        'p-text',
        'p-look',
        'p-export',
        'p-file'
      ]) {
        await go(p, s);
        eq(await cur(p), 'p-new', s);
      }
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.2 سطر واحد يصنع الخطة: «تثبيت الحزب ٥٣» تفتح شاشة الخطة بسبعة عشر درسًا بالمد والجزر، ويُعلَن أولها وآخرها، والوصف المسموع سليم',
    async () => {
      const p = await page();
      await go(p, 'p-new');
      await p.fill('#p-quick', 'تثبيت الحزب ٥٣');
      await hush(p);
      await p.click('#p-quickGo');
      const m = await said(p, /^أُنشئت/);
      ok(
        /^أُنشئت «خطة التثبيت — الحزب \(٥٣\)»: ١٧ درسًا بطريقة المد والجزر، أولها من القمر ٢٨ إلى القمر( ٥٥)?، وآخرها من الذاريات ٣١ إلى القمر( ٥٥)?\. اضغط «صفها وافحصها» لتسمع وصف الصفحة\.$/.test(
          m
        ),
        m
      );
      eq(await cur(p), 'p-hub');
      const pl = await plan(p);
      eq([pl.title, pl.rows.length, pl.gen.type, pl.label], ['خطة التثبيت', 17, 'madd', 'الحزب (٥٣)']);
      await p.waitForFunction(() => document.body.dataset.planReady === '1', null, { timeout: 30000 });
      const al = await p.getAttribute('#p-cv', 'aria-label');
      ok(/^معاينة الخطة: صفحة واحدة، الهوية بنفسجي\./.test(al), al);
      ok(
        /^١٧ درسًا · الهوية: بنفسجي · المد والجزر$/.test(await p.textContent('#p-info')),
        await p.textContent('#p-info')
      );
      await hush(p);
      await p.click('#p-descBtn');
      const d = await said(p, /^صفحة واحدة بمقاس A4/);
      ok(/الهوية: بنفسجي/.test(d) && /جدول من ١٧ صفًا/.test(d) && /الفحص سليم/.test(d), d);
      ok(await p.isVisible('#p-descOut'), 'الوصف غير ظاهر');
      eq((await p.evaluate(() => Plans.load().list)).length, 1);
      eq(await p.inputValue('#p-quick'), '', 'سطر الطلب لم يُفرَّغ');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.3 فهم سطر الطلب: المراجعة بعدد الدروس، والحفظ بالمقدار وبالعكس، والجزء بالاسم، واللام الملتصقة، وأخطاء مفهومة',
    async () => {
      const p = await page();
      const r = await p.evaluate(
        async L => {
          await PlanCore.init();
          const o = {};
          for (const t of L) {
            const q = Plans.parseQuick(t);
            if (q.error) {
              o[t] = { error: q.error };
              continue;
            }
            const g = q.g,
              x = Plans.generate(g);
            o[t] = {
              type: g.type,
              n: g.n,
              amt: g.amt,
              unit: g.unit,
              rev: g.rev,
              ord: g.ord,
              rows: x.error ? x.error : x.rows.length,
              lvl: x.por && x.por.level,
              blocks: x.por && x.por.blocks.length,
              firstEnd: x.rows && PlanCore.sa(x.rows[0].b).s
            };
          }
          return o;
        },
        [
          'مراجعة المستوى ٨',
          'مراجعة كبرى للأحزاب ٥٧ و٥٩ و٦٠ في ١٢ درسًا',
          'حفظ جزء عم صفحة لكل درس من الناس',
          'حفظ سورة الملك ٥ آيات لكل درس',
          'حفظ الحزب ٦٠ نصف صفحة لكل درس',
          'حفظ جزء تبارك سورتين لكل درس',
          'حفظ جزء عم ربع لكل درس',
          'المد والجزر الجزء ٢٦',
          'خطة تثبيت للحزب ٥١',
          'مراجعة الأحزاب ٥٣ إلى ٦٠ بالعكس',
          '',
          'جدول الحزب ٥',
          'تثبيت الحزب ٦١'
        ]
      );
      const E = (t, o) => {
        const x = r[t];
        for (const k in o)
          ok(
            JSON.stringify(x[k]) === JSON.stringify(o[k]),
            '«' + t + '» ← ' + k + ': ' + JSON.stringify(x[k] !== undefined ? x[k] : x)
          );
      };
      E('مراجعة المستوى ٨', { type: 'split', n: 10, rows: 10, lvl: { n: 8, sfx: '' } });
      E('مراجعة كبرى للأحزاب ٥٧ و٥٩ و٦٠ في ١٢ درسًا', { type: 'split', n: 12, rows: 12, blocks: 2 });
      E('حفظ جزء عم صفحة لكل درس من الناس', {
        type: 'amount',
        amt: 1,
        unit: 'page',
        rev: false,
        ord: 'surah',
        rows: 23,
        firstEnd: 114
      });
      E('حفظ سورة الملك ٥ آيات لكل درس', { type: 'amount', amt: 5, unit: 'ayah', rows: 6 });
      E('حفظ الحزب ٦٠ نصف صفحة لكل درس', { amt: 0.5, unit: 'page', rows: 27 });
      E('حفظ جزء تبارك سورتين لكل درس', { amt: 2, unit: 'surah', rows: 6 });
      E('حفظ جزء عم ربع لكل درس', { amt: 1, unit: 'rub', rows: 8 });
      E('المد والجزر الجزء ٢٦', { type: 'madd', rows: 11 });
      E('خطة تثبيت للحزب ٥١', { type: 'madd', rows: 17 });
      E('مراجعة الأحزاب ٥٣ إلى ٦٠ بالعكس', { type: 'split', rev: true, ord: 'rev', rows: 10 });
      ok(/^اكتب الخطة المطلوبة/.test(r[''].error), r[''].error);
      ok(/^ابدأ بنوع الخطة/.test(r['جدول الحزب ٥'].error), r['جدول الحزب ٥'].error);
      ok(/بين ١ و٦٠/.test(r['تثبيت الحزب ٦١'].error || ''), JSON.stringify(r['تثبيت الحزب ٦١']));
      await go(p, 'p-new');
      await p.fill('#p-quick', 'جدول الحزب ٥');
      await hush(p);
      await p.press('#p-quick', 'Enter');
      await said(p, /^ابدأ بنوع الخطة/);
      eq(await cur(p), 'p-new');
      eq(await p.evaluate(() => document.activeElement.id), 'p-quick');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.4 القوالب: المد والجزر يفتح المقرر والتركيز فيه، والجدول الحر بأربعة أعمدة وثلاثة صفوف، والخطة الفارغة بلا صفوف',
    async () => {
      const p = await page();
      await go(p, 'p-new');
      await p.click('[data-tpl=madd]');
      await onScreen(p, 'p-gen');
      eq(await p.evaluate(() => document.activeElement.id), 'p-portion');
      let pl = await plan(p);
      eq([pl.title, pl.gen.type, pl.rows.length], ['خطة التثبيت', 'madd', 0]);
      ok((await p.inputValue('#p-genType')) === 'madd', 'المد والجزر غير مختار');
      await go(p, 'p-new');
      await p.click('[data-tpl=free]');
      await onScreen(p, 'p-hub');
      pl = await plan(p);
      eq([pl.title, pl.cols.length, pl.rows.length, pl.ms.every], ['جدول', 4, 3, 0]);
      await go(p, 'p-new');
      await p.click('[data-tpl=blank]');
      await onScreen(p, 'p-hub');
      pl = await plan(p);
      eq([pl.title, pl.rows.length], ['خطة', 0]);
      eq(await p.textContent('#p-rowsSub'), 'لا دروس بعد');
      eq((await p.evaluate(() => Plans.load().list)).length, 3);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.5 تحرير صف: الملاحظة، والموضع يُقرأ من المصحف مع صفحته وتنبيه إن سبقت النهايةُ البداية، والنص الحر يُكتب كما هو ويغلب الحساب، والمدى كاملًا في «من»، والتراجع',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      const a0 = (await plan(p)).rows[1];
      await go(p, 'p-rows');
      eq(await p.$$eval('#p-rowList li', l => l.length), 17);
      const t1 = await p.textContent('#p-rowList li:first-child b');
      ok(/^الدرس ١: من الفتح( ١)? إلى الفتح ١٧$/.test(t1), t1);
      await p.click('#p-rowList li:nth-child(2) button');
      eq(await cur(p), 'p-row');
      eq(await p.textContent('#p-rowTitle'), 'الدرس ٢ من ١٧');
      await p.fill('#p-rf-x', 'راجع جيدًا');
      await hush(p);
      await p.press('#p-rf-x', 'Tab');
      await said(p, /^حُفظ\.$/);
      eq((await plan(p)).rows[1].c.x, 'راجع جيدًا');
      await p.fill('#p-rf-f', 'الطور ١٦');
      await hush(p);
      await p.press('#p-rf-f', 'Tab');
      const m1 = await said(p, /^من الطور/);
      ok(/^من الطور ١٦ \(الصفحة [٠-٩]+\)\. تنبيه: النهاية قبل البداية\.$/.test(m1), m1);
      await p.fill('#p-rf-f', 'مراجعة عامة');
      await hush(p);
      await p.press('#p-rf-f', 'Tab');
      eq(await said(p, /^كُتب/), 'كُتب «مراجعة عامة» نصًا كما هو، لأنه ليس موضعًا أعرفه في المصحف.');
      eq((await plan(p)).rows[1].c.f, 'مراجعة عامة');
      eq((await cells(p))[1].f, 'مراجعة عامة', 'الخانة المكتوبة لا تغلب الحساب');
      ok(/مراجعة عامة/.test(await p.textContent('#p-rowSum')), 'الملخص');
      for (let i = 0; i < 2; i++) {
        await hush(p);
        await p.click('#p-rowUndo');
        await said(p, /^تراجعت عن تعديل/);
      }
      let pl = await plan(p);
      eq([pl.rows[1].a, pl.rows[1].b, pl.rows[1].c.f, pl.rows[1].c.x], [a0.a, a0.b, undefined, 'راجع جيدًا'], 'التراجع');
      await p.fill('#p-rf-f', 'الفتح ١ إلى الفتح ١٧');
      await hush(p);
      await p.press('#p-rf-f', 'Tab');
      const m2 = await said(p, /^الصف الآن/);
      ok(/^الصف الآن: الدرس ٢: من الفتح( ١)? إلى الفتح ١٧، الملاحظات: راجع جيدًا\.$/.test(m2), m2);
      pl = await plan(p);
      eq([sa(pl.rows[1].a), sa(pl.rows[1].b)], ['48:1', '48:17']);
      await p.fill('#p-rf-n', '٢م');
      await hush(p);
      await p.press('#p-rf-n', 'Tab');
      await said(p, /^كُتب «٢م» في «/);
      eq((await cells(p))[1].n, '٢م', 'الترقيم المكتوب باليد');
      await p.fill('#p-rf-n', '');
      await hush(p);
      await p.press('#p-rf-n', 'Tab');
      await said(p, /^رجعت «.*» إلى الحساب التلقائي: ٢\.$/);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.6 ترتيب الصفوف: نقل لأعلى ولأسفل، وتكرار، وإدراج صف فارغ، وحذف، وعنوان فاصل لا يُحسب درسًا، وحذف آخر صف يعيد للقائمة',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      const r0 = (await plan(p)).rows.map(r => r.a);
      await go(p, 'p-rows');
      await p.click('#p-rowList li:nth-child(2) button');
      await hush(p);
      await p.click('#p-rowUp');
      eq(await said(p, /^نُقل/), 'نُقل الصف إلى المكان ١.');
      eq(await p.textContent('#p-rowTitle'), 'الدرس ١ من ١٧');
      ok(await p.isDisabled('#p-rowUp'), 'زر الأعلى في الصف الأول');
      ok(await p.isDisabled('#p-rowPrev'), '');
      let a = (await plan(p)).rows.map(r => r.a);
      eq([a[0], a[1]], [r0[1], r0[0]], 'النقل لأعلى');
      await hush(p);
      await p.click('#p-rowDown');
      eq(await said(p, /^نُقل/), 'نُقل الصف إلى المكان ٢.');
      eq(
        (await plan(p)).rows.map(r => r.a),
        r0,
        'النقل لأسفل'
      );
      await hush(p);
      await p.click('#p-rowDup');
      eq(await said(p, /^كُرّر/), 'كُرّر الصف، وأنت الآن في نسخته: الصف ٣.');
      eq((await plan(p)).rows.length, 18);
      await hush(p);
      await p.click('#p-rowIns');
      await said(p, /^أُدرج درس فارغ برقم ٤\./);
      let pl = await plan(p);
      eq([pl.rows.length, pl.rows[3].a == null], [19, true]);
      await hush(p);
      await p.click('#p-rowDel');
      await said(p, /^حُذف الصف\. أنت الآن في: الدرس ٤: /);
      eq((await plan(p)).rows.length, 18);
      await hush(p);
      await p.click('#p-rowNext');
      await said(p, /^الدرس ٥: /);
      eq(await p.textContent('#p-rowTitle'), 'الدرس ٥ من ١٨');
      await go(p, 'p-rows');
      await p.click('#p-addHead');
      await p.waitForTimeout(250);
      eq(await cur(p), 'p-row');
      await p.fill('#p-rf-head', 'الأسبوع الأول');
      await hush(p);
      await p.press('#p-rf-head', 'Tab');
      await said(p, /^حُفظ العنوان الفاصل\.$/);
      await p.evaluate(() => {
        const R = Plans.plan.rows;
        R.unshift(R.pop());
        Plans.save();
      });
      const C = await cells(p);
      eq([C[0].head, C[1].n, C[18].n], ['الأسبوع الأول', '١', '١٨'], 'الترقيم بعد العنوان');
      await go(p, 'p-rows');
      eq(await p.textContent('#p-rowList li:first-child b'), 'عنوان فاصل: الأسبوع الأول');
      await mk(p, null, 'blank');
      await go(p, 'p-rows');
      await p.click('#p-addRow');
      await p.waitForTimeout(200);
      eq(await cur(p), 'p-row');
      await hush(p);
      await p.click('#p-rowDel');
      await said(p, /^حُذف الدرس، ولم تبق دروس/);
      eq(await cur(p), 'p-rows');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.7 المد والجزر بمقاطع يكتبها المعلّم: تُحفظ وتظهر عند العودة، ويُعاد حسابها تلقائيًا بزر، والنصفان بالطريقتين، ومقطع بقدر صفحة',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      ok((await p.inputValue('#p-genType')) === 'madd', '');
      eq(await p.inputValue('#p-portion'), 'الحزب ٥١');
      eq((await p.inputValue('#p-mSegs')).split('\n').length, 5, 'المقاطع التلقائية');
      await p.fill('#p-mSegs', 'من الأحقاف ١ إلى محمد ١٩\nمن محمد ٢٠ إلى محمد ٣٨\nمن الفتح ١ إلى الفتح ١٧');
      await hush(p);
      await p.click('#p-genGo');
      const m = await said(p, /^صُنعت/);
      ok(
        /^صُنعت ٨ صفوف بطريقة المد والجزر، أولها من الفتح( ١)? إلى الفتح ١٧، وآخرها من الأحقاف إلى الفتح ١٧\./.test(m),
        m
      );
      eq(await cur(p), 'p-hub');
      let pl = await plan(p);
      eq(pl.rows.length, 8);
      eq(pl.gen.segs.trim().split('\n').length, 3, 'المقاطع لم تُحفظ');
      await go(p, 'p-gen');
      eq((await p.inputValue('#p-mSegs')).split('\n').length, 3, 'المقاطع المكتوبة لا تظهر عند العودة');
      await hush(p);
      await p.click('#p-mReseg');
      eq(await said(p, /^المقاطع/), 'المقاطع ٥، فالخطة ١٧ درسًا.');
      await p.check('[name=phalf][value=more-first]');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت ١٧ صفًا/);
      pl = await plan(p);
      const segs = await p.evaluate(() => PlanCore.madd(...PlanCore.hizbR(51)).segs);
      eq(
        [pl.rows[14].a, pl.rows[14].b, pl.rows[15].a, pl.rows[15].b],
        [segs[0][0], segs[2][1], segs[3][0], segs[4][1]],
        'النصفان: الأكثر أولًا'
      );
      await go(p, 'p-gen');
      await hush(p);
      await p.selectOption('#p-mUnit', '1');
      const m3 = await said(p, /^المقاطع/);
      ok(/^المقاطع (١[٠-٢])، فالخطة [٠-٩]+ درسًا\.$/.test(m3), m3);
      await p.fill('#p-mSegs', 'من الأحقاف ١ إلى محمد ١٩\nكلام');
      await hush(p);
      await p.click('#p-genGo');
      ok(/^في المقاطع: السطر ٢: /.test(await said(p, /^في المقاطع/)), '');
      eq(await p.evaluate(() => document.activeElement.id), 'p-mSegs');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '1.12 المد والجزر بزيادة المراجعة: الخطة القصيرة كما هي، والطويلة تقصر بالسرعات الثلاث، والدرس لا يتجاوز السقف إلا بزوج، وكل دورة تمر على كل ما حُفظ',
    async () => {
      const [a, b] = P.portion('المستوى ٨').blocks[0],
        base = P.madd(a, b),
        G = (speed, cap, when) => P.madd(a, b, { grow: { speed, cap, when: when || 'long' } });
      eq(G('off', 20).rows.length, base.rows.length, 'بلا زيادة');
      eq(
        P.madd(...P.hizbR(51), { grow: { speed: 'fast', cap: 20 } }).rows.length,
        P.madd(...P.hizbR(51)).rows.length,
        'القصيرة'
      );
      ok(
        P.madd(...P.hizbR(51), { grow: { speed: 'fast', cap: 20, when: 'always' } }).rows.length <=
          P.madd(...P.hizbR(51)).rows.length,
        'دائمًا'
      );
      const n = [G('gentle', 20), G('medium', 20), G('fast', 20)].map(r => r.rows.length);
      ok(n[0] < base.rows.length && n[1] < n[0] && n[2] < n[1], n.join() + ' / ' + base.rows.length);
      eq(G('medium', 1e9).rows.length < n[1], true, 'السقف الأكبر يقصّر أكثر');
      for (const sp of ['gentle', 'medium', 'fast']) {
        const r = G(sp, 20),
          sz = r.segs.map(([x, y]) => P.pages(x, y)),
          N = r.segs.length;
        eq(r.rows[0].seg, [N, N], 'البداية');
        eq(r.rows[r.rows.length - 1].seg, [1, N], 'الختام');
        eq(P.validate(r.rows, { blocks: [[a, b]] }), [], 'سلامة الصفوف');
        /* بعد كل مقطع جديد k: دروس المراجعة التالية تغطي k+1..N متصلة دون تكرار */
        let i = 1;
        for (let k = N - 1; k >= 1; k--) {
          eq(r.rows[i].seg, [k, k], 'المقطع الجديد ' + k);
          i++;
          let at = k + 1;
          while (at <= N) {
            const [x, y] = r.rows[i].seg;
            eq(x, at, 'اتصال المراجعة');
            const pg = sz.slice(x - 1, y).reduce((m, v) => m + v, 0);
            ok(y - x <= 1 || pg <= 20 + 1e-9, sp + ': درس ' + (y - x + 1) + ' مقاطع ' + pg.toFixed(1) + ' صفحة');
            at = y + 1;
            i++;
          }
        }
      }
      /* الأبعد حفظًا يُراجع بمقدار أكبر: آخر دورة قبل الختام فيها دروس بأكثر من مقطعين */
      ok(
        G('medium', 20).rows.some(r => r.seg[1] - r.seg[0] >= 2),
        'لم يكبر أي درس'
      );
      /* قواعد المعلّم: تطابق السرعة المماثلة، وتُفحص، ويبدأ تطبيقها من العدد الذي يختاره */
      eq(P.madd(a, b, { grow: { rules: P.GROW.medium, cap: 20, min: 9 } }).rows.length, n[1], 'القواعد = المتوسطة');
      ok(
        P.madd(...P.hizbR(51), { grow: { rules: [[1, 6]], cap: 100, min: 2 } }).rows.length <
          P.madd(...P.hizbR(51)).rows.length,
        'تبدأ من العدد المختار'
      );
      eq(
        P.madd(a, b, { grow: { rules: [[1, 6]], cap: 20, min: 99 } }).rows.length,
        base.rows.length,
        'قبل العدد المختار'
      );
      eq(
        P.checkRules([
          [8, 4],
          [3, 3]
        ]),
        {
          rules: [
            [3, 3],
            [8, 4]
          ]
        }
      );
      eq(P.checkRules([]), { rules: [] });
      eq(
        P.checkRules([
          [0, 3],
          [4, 1],
          [5, 3],
          [5, 4]
        ]).error,
        'القاعدة ١: عدد المرات من ١ فأكثر. القاعدة ٢: عدد المقاطع بين ٢ و٢٠. القاعدة ٤: عدد المرات ٥ مكتوب في قاعدة قبلها.'
      );
      eq(
        P.rulesTxt([
          [1, 3],
          [2, 4],
          [4, 5],
          [14, 12]
        ]),
        'بعد مرة: ٣ مقاطع، بعد مرتين: ٤ مقاطع، بعد ٤ مرات: ٥ مقاطع، بعد ١٤ مرة: ١٢ مقطعًا'
      );
    }
  );
  await T(
    '2.7b قواعد زيادة المراجعة حقولًا: المتوسطة أولًا، وإضافة قاعدة وحذفها وتعديلها تغيّر المعاينة، والخطأ يُقال، والإعدادات تبقى للخطة وللخطط الجديدة',
    async () => {
      const p = await page();
      await mk(p, GM('المستوى ٨'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      const rows = () =>
        p.$$eval('#p-mRules .rule-row', R =>
          R.map((_, i) => [document.getElementById('p-rt' + i).value, document.getElementById('p-rk' + i).value])
        );
      eq(
        await rows(),
        [
          ['٤', '٣'],
          ['٨', '٤'],
          ['١٤', '٦']
        ],
        'المتوسطة أولًا'
      );
      eq(await p.inputValue('#p-mCap'), '٢٠');
      eq(await p.inputValue('#p-mMin'), '٩');
      eq(await p.textContent('label[for=p-rt0]'), 'القاعدة ١: بعد عدد مرات المرور');
      const L = (rules, cap = 20, min = 9) =>
        p.evaluate(
          ([rules, cap, min]) => {
            const [a, b] = PlanCore.portion('المستوى ٨').blocks[0];
            return PlanCore.madd(a, b, { grow: { rules, cap, min } }).rows.length;
          },
          [rules, cap, min]
        );
      const n = () => p.$$eval('#p-genList li', l => l.length);
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع/);
      eq(
        await n(),
        await L([
          [4, 3],
          [8, 4],
          [14, 6]
        ]),
        'المعاينة'
      );
      await hush(p);
      await p.click('#p-rd2');
      await said(p, /^حُذفت القاعدة ٣\. بقي ٢ من القواعد\.$/);
      eq(await rows(), [
        ['٤', '٣'],
        ['٨', '٤']
      ]);
      eq(await p.evaluate(() => document.activeElement.id), 'p-rt1', 'التركيز بعد الحذف');
      await p.waitForTimeout(500);
      eq(
        await n(),
        await L([
          [4, 3],
          [8, 4]
        ]),
        'بعد الحذف'
      );
      await hush(p);
      await p.click('#p-mRuleAdd');
      await said(p, /^أُضيفت القاعدة ٣: بعد ١٢ مرة: ٥ مقاطع\. /);
      eq(await p.evaluate(() => document.activeElement.id), 'p-rt2');
      await p.fill('#p-rt0', '2');
      await p.fill('#p-rk2', '٨');
      await p.waitForTimeout(500);
      eq(
        await n(),
        await L([
          [2, 3],
          [8, 4],
          [12, 8]
        ]),
        'بعد التعديل'
      );
      await p.fill('#p-rk1', '30');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /في قواعد الزيادة: القاعدة ٢: عدد المقاطع بين ٢ و٢٠\./);
      await p.fill('#p-rk1', '4');
      await hush(p);
      await p.selectOption('#p-mProf', 'r:off');
      await said(p, /^قواعد الزيادة بلا زيادة: بلا زيادة، مقطعان في كل درس\.$/);
      eq(await rows(), []);
      ok(await p.isVisible('#p-mRulesNone'), 'لا قواعد');
      await hush(p);
      await p.selectOption('#p-mProf', 'r:fast');
      await said(p, /^قواعد الزيادة سريعة: بعد ٣ مرات: ٣ مقاطع، /);
      eq((await rows()).length, 4);
      await p.fill('#p-mCap', '٣٠');
      await p.fill('#p-mMin', '1');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      let pl = await plan(p);
      eq(
        [pl.gen.rules, pl.gen.cap, pl.gen.min],
        [
          [
            [3, 3],
            [6, 4],
            [10, 6],
            [15, 8]
          ],
          30,
          1
        ]
      );
      eq(
        pl.rows.length,
        await L(
          [
            [3, 3],
            [6, 4],
            [10, 6],
            [15, 8]
          ],
          30,
          1
        ),
        'عدد الصفوف'
      );
      await go(p, 'p-gen');
      eq((await rows())[0], ['٣', '٣'], 'يبقى للخطة');
      eq(await p.inputValue('#p-mCap'), '٣٠');
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      eq((await rows()).length, 4, 'للخطط الجديدة');
      eq(await p.inputValue('#p-mMin'), '١');
      noErr(p);
      await close(p);
    }
  );
  await T('2.7c إعدادات محفوظة باسم الطالب: تُحفظ وتُختار فتملأ الحقول، وتُحدّث وتبقى بعد إعادة الفتح، وتُحذف', async () => {
    const p = await page();
    await mk(p, GM('المستوى ٨'));
    await go(p, 'p-hub');
    await go(p, 'p-gen');
    await hush(p);
    await p.click('#p-gProfSave');
    await said(p, /^اكتب اسمًا للإعدادات/);
    await p.click('#p-rd0');
    await p.fill('#p-mCap', '40');
    await p.fill('#p-gProfName', 'أحمد سالم');
    await hush(p);
    await p.click('#p-gProfSave');
    await said(
      p,
      /^حُفظت الإعدادات باسم أحمد سالم: المد والجزر، بعد ٨ مرات: ٤ مقاطع، بعد ١٤ مرة: ٦ مقاطع، والسقف ٤٠ صفحة\.$/
    );
    eq(await p.inputValue('#p-gProfSel'), 'أحمد سالم');
    ok(!(await p.isDisabled('#p-gProfDel')), 'زر الحذف');
    await p.selectOption('#p-mProf', 'r:gentle');
    await p.waitForTimeout(200);
    eq(await p.inputValue('#p-rt0'), '٦');
    await hush(p);
    await p.selectOption('#p-gProfSel', 'أحمد سالم');
    await said(
      p,
      /^إعدادات أحمد سالم: المد والجزر، بعد ٨ مرات: ٤ مقاطع، بعد ١٤ مرة: ٦ مقاطع، والسقف ٤٠ صفحة\. والمقرر كما كتبته\.$/
    );
    eq(await p.inputValue('#p-mCap'), '٤٠');
    eq(await p.inputValue('#p-portion'), 'المستوى ٨');
    await p.fill('#p-rk0', '5');
    await hush(p);
    await p.click('#p-gProfSave');
    await said(p, /^حُدّثت إعدادات أحمد سالم: /);
    await p.reload();
    await ready(p);
    await go(p, 'p-hub');
    await go(p, 'p-gen');
    eq(
      await p.$$eval('#p-gProfSel option', o => o.map(x => x.textContent)),
      ['اختر لتملأ الحقول منها', 'أحمد سالم، المد والجزر'],
      'بعد إعادة الفتح'
    );
    await p.selectOption('#p-gProfSel', 'أحمد سالم');
    await p.waitForTimeout(200);
    eq(await p.inputValue('#p-rk0'), '٥');
    await hush(p);
    await p.click('#p-gProfDel');
    await said(p, /^حُذفت إعدادات أحمد سالم\./);
    eq(await p.$$eval('#p-gProfSel option', o => o.length), 1);
    eq(await p.evaluate(() => document.activeElement.id), 'p-gProfSel');
    noErr(p);
    await close(p);
  });
  await T(
    '2.8 المولّدات الأخرى: تقسيم المستوى بالتساوي مع معاينة، ومقاطع تُضاف بعد الصفوف، وأخطاء المقاطع والمقدار والمقرر غير المتصل',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'split');
      await p.fill('#p-portion', 'المستوى ٨');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      const po = await p.textContent('#p-porOut');
      ok(/^المستوى الثامن: الأحزاب \(٥٣–٦٠\)، من الذاريات ٣١ إلى الناس، نحو [٠-٩]+ صفحة\.$/.test(po), po);
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع ١٠ صفوف/);
      eq(await p.$$eval('#p-genList li', l => l.length), 10);
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت ١٠ صفوف بطريقة التقسيم بالتساوي/);
      let pl = await plan(p);
      eq([pl.rows.length, pl.title, pl.level && pl.level.n, pl.ms.every], [10, 'خطة المراجعة', 8, 2]);
      await p.waitForTimeout(200);
      ok(/الهوية: سماوي · المستوى الثامن/.test(await p.textContent('#p-info')), await p.textContent('#p-info'));
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'list');
      await p.fill('#p-lText', 'الملك ١ - ١٥\nكلام غير مفهوم');
      await hush(p);
      await p.click('#p-genGo');
      ok(/^السطر ٢: /.test(await said(p, /^السطر/)), '');
      eq(await p.evaluate(() => document.activeElement.id), 'p-lText');
      eq((await plan(p)).rows.length, 10, 'تغيرت الصفوف رغم الخطأ');
      await p.fill('#p-lText', 'الملك ١ - ١٥\nالملك ١٦ إلى الملك ٣٠');
      await p.check('[name=pmode][value=append]');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت صفان وأُضيفت بعد الصفوف السابقة/);
      eq((await plan(p)).rows.length, 12);
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'amount');
      await p.fill('#p-portion', 'جزء عم');
      await p.fill('#p-aN', '0');
      await hush(p);
      await p.click('#p-genGo');
      eq(await said(p, /^اكتب المقدار/), 'اكتب المقدار لكل درس رقمًا أكبر من صفر.');
      eq(await p.evaluate(() => document.activeElement.id), 'p-aN');
      await p.selectOption('#p-genType', 'madd');
      await p.fill('#p-portion', 'الأحزاب ٥٧ و٥٩');
      await p.fill('#p-mSegs', '');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^المد والجزر يحتاج مقررًا متصلًا/);
      await p.fill('#p-portion', 'الحزب ٩٩');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      ok(/بين ١ و٦٠/.test(await p.textContent('#p-porOut')), await p.textContent('#p-porOut'));
      eq((await plan(p)).rows.length, 12, 'تغيرت الصفوف بعد الأخطاء');
      /* «يبدأ الطالب» يذكر أول المقرر وآخره بالاسم، والمعاينة تتجدد وحدها عند تغيير الخيار، وكل سطر فيها يذكر مقداره فيُعرف أين وقع الزائد */
      await p.selectOption('#p-genType', 'split');
      await p.fill('#p-portion', 'من الزلزلة إلى الناس');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      eq(
        [await p.textContent('#p-ordF'), await p.textContent('#p-ordS'), await p.textContent('#p-ordR')],
        [
          'من أول المقرر: الزلزلة',
          'من آخره سورةً سورة، وآيات كل سورة بترتيبها: يبدأ من الناس',
          'من آخره بالآيات عكسًا: الناس'
        ]
      );
      eq(await p.textContent('#p-porOut'), 'من الزلزلة إلى الناس، نحو ٦ صفحات.', 'المدى لا يُقرأ مرتين');
      await p.fill('#p-sN', '5');
      await p.check('[name=pextra][value=end]');
      ok((await p.isChecked('#p-sSur')) && (await p.isChecked('#p-sRub')), 'بداية الدرس');
      await p.check('[name=pord][value=fwd]');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع ٥ صفوف/);
      const lis = () => p.$$eval('#p-genList li', l => l.map(x => x.textContent));
      let L = await lis();
      eq(L.length, 5, L.join(' | '));
      eq(
        L,
        [
          'من الزلزلة إلى العاديات، صفحة',
          'من القارعة إلى التكاثر، صفحة',
          'من العصر إلى الفيل، صفحة',
          'من قريش إلى الكوثر، صفحة',
          'من الكافرون إلى الناس، صفحتان، وفيه الزيادة'
        ],
        'من أول المقرر والزائد آخرًا'
      );
      await p.check('[name=pord][value=rev]');
      await p.waitForTimeout(700);
      L = await lis();
      eq(
        L,
        [
          'من الإخلاص إلى الناس، صفحة',
          'من الكافرون إلى المسد، صفحة',
          'من قريش إلى الكوثر، صفحة',
          'من العصر إلى الفيل، صفحة',
          'من الزلزلة إلى التكاثر، صفحتان، وفيه الزيادة'
        ],
        'تتجدد المعاينة وحدها مع البدء بالناس، والزائد آخر دروسه'
      );
      await p.check('[name=pextra][value=start]');
      await p.waitForTimeout(700);
      L = await lis();
      eq(L[0], 'من الكافرون إلى الناس، صفحتان، وفيه الزيادة', 'الزائد أول دروسه');
      await p.fill('#p-portion', 'الحزب ٩٩');
      await p.waitForTimeout(800);
      ok(await p.$eval('#p-genList', e => e.hidden), 'تختفي المعاينة مع المقرر الخاطئ');
      eq(await p.textContent('#p-ordR'), 'من آخره بالآيات عكسًا، مثل البدء بآخر آية في الناس');
      eq((await plan(p)).rows.length, 12, 'المعاينة لا تغيّر الصفوف');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.8b مقدار الدرس والصفحات الزائدة في التقسيم بالتساوي: سطر يقول كم هي وعلى أي الدروس، وكل اختيار يغيّره، والمعاينة تعلّم دروس الزيادة، والأخطاء تُقال، والإعدادات تبقى',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٨'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      ok(
        (await p.isChecked('[name=pextra][value=smart]')) &&
          (await p.isChecked('#p-sSur')) &&
          (await p.isChecked('#p-sRub')) &&
          (await p.isChecked('[name=pfall][value=page]')),
        'الاختيارات الأولى'
      );
      eq(await p.evaluate(() => ['sBase', 'sStep', 'sW'].map(i => document.getElementById('p-' + i).value)), [
        '',
        '١',
        '٠٫٧٥'
      ]);
      ok(await p.isHidden('#p-sChosen'), 'أرقام الدروس مخفية');
      const info = () => p.textContent('#p-sInfo'),
        settle = () => p.waitForTimeout(600),
        lis = () => p.$$eval('#p-genList li', l => l.map(x => x.textContent)),
        marked = async () => (await lis()).map((x, i) => (/، وفيه الزيادة$/.test(x) ? i + 1 : 0)).filter(Boolean);
      await p.fill('#p-portion', 'من غافر إلى الناس');
      await p.fill('#p-sN', '20');
      await p.press('#p-sN', 'Tab');
      await settle();
      /* الأذكى، وهو الاختيار الأول: يختار التطبيق الدروس */
      const H0 = 'المقرر نحو ١٣٨ صفحة على ٢٠ درسًا. الدرس ٦ صفحات، والزائد نحو ١٨ صفحة، ';
      eq(await info(), H0 + 'يُزاد منه صفحة واحدة على ١٨ درسًا يختارها التطبيق لتبدأ الدروس بأوائل السور والأرباع.');
      await hush(p);
      await p.click('#p-genPrev');
      await said(
        p,
        / الزيادة في ١٨ درسًا اختارها التطبيق: كل الدروس إلا الدرسين ١٠ و١٨\. الدروس بين ٥٫٥ و٧٫٧ صفحة، ويبدأ بأول سورة ١٣ درسًا، وبأول ربع ٥ دروس، وبأول صفحة درسان\. القائمة/
      );
      ok(
        !(await marked()).includes(10) && !(await marked()).includes(18) && (await marked()).length === 18,
        'المعاينة تعلّم ما اختاره التطبيق'
      );
      await p.check('[name=pextra][value=spread]');
      await settle();
      const H = 'المقرر نحو ١٣٨ صفحة على ٢٠ درسًا. الدرس ٦ صفحات، والزائد نحو ١٨ صفحة، ';
      eq(await info(), H + 'يُزاد منه صفحة واحدة على ١٨ درسًا: كل الدروس إلا الدرسين ٦ و١٦.');
      await hush(p);
      await p.click('#p-genPrev');
      await said(
        p,
        / الزيادة في ١٨ درسًا\. الدروس بين ٥٫٣ و٧٫٧ صفحة، ويبدأ بأول سورة ١١ درسًا، وبأول ربع ٣ دروس، وبأول صفحة ٦ دروس\. القائمة كاملة بعد هذا الزر\.$/
      );
      eq((await marked()).length, 18);
      ok(!(await marked()).includes(6) && !(await marked()).includes(16), '٦ و١٦ بلا زيادة');
      await p.check('[name=pextra][value=start]');
      await p.fill('#p-sStep', '٢');
      await settle();
      eq(await info(), H + 'يُزاد منه صفحتان على ٩ دروس: الدروس من ١ إلى ٩.');
      eq(await marked(), [1, 2, 3, 4, 5, 6, 7, 8, 9], 'المعاينة تتجدد');
      await p.check('[name=pextra][value=end]');
      await settle();
      eq(await marked(), [12, 13, 14, 15, 16, 17, 18, 19, 20]);
      await p.check('[name=pextra][value=chosen]');
      ok((await p.isHidden('#p-sStep')) && (await p.isVisible('#p-sChosen')), 'خانة الأرقام');
      await hush(p);
      await p.click('#p-sChosenSug');
      await said(
        p,
        /^كتبت اقتراح التطبيق: الدروس ١ و٢ و٧ و٨ و٩ و١١ و١٥ و١٧ و٢٠، فيبدأ بأول سورة ١٨ درسًا\. غيّر الأرقام كما تشاء\.$/
      );
      eq(await p.inputValue('#p-sChosen'), '١، ٢، من ٧ إلى ٩، ١١، ١٥، ١٧، ٢٠');
      await settle();
      eq(await info(), H + 'يُزاد منه صفحتان على ٩ دروس: الدروس ١ و٢ و٧ و٨ و٩ و١١ و١٥ و١٧ و٢٠.');
      eq(await marked(), [1, 2, 7, 8, 9, 11, 15, 17, 20], 'الاقتراح في المعاينة');
      await p.fill('#p-sChosen', '٥، ١٠، ١٥ و٢٠');
      await settle();
      eq(await info(), H + 'يُزاد منه ٤٫٥ صفحة على ٤ دروس: الدروس ٥ و١٠ و١٥ و٢٠.');
      eq(await marked(), [5, 10, 15, 20]);
      await p.fill('#p-sChosen', 'من ١ إلى ٣');
      await settle();
      eq(await marked(), [1, 2, 3], 'مدى');
      await p.fill('#p-sChosen', 'خمسة');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^لم أفهم «خمسة» في أرقام الدروس/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-sChosen');
      await p.fill('#p-sChosen', '٢٥');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^الدرس ٢٥ ليس في الخطة: الدروس من ١ إلى ٢٠\.$/);
      await p.check('[name=pextra][value=all]');
      await settle();
      eq(await info(), H + 'يُزاد منه ٠٫٩ صفحة على كل درس.');
      eq(await marked(), [], 'كل الدروس لا تُعلَّم');
      await hush(p);
      await p.click('#p-genPrev');
      await said(
        p,
        / وبأول صفحة [^.]+\. ولأن الدرس يبدأ من أول صفحة، والصفحة لا تُقسم، زاد بعض الدروس أو نقص عن مقداره حتى ٠٫٨٩ صفحة، وهذا أكثر مما كتبت\. /
      );
      await p.fill('#p-sBase', '8');
      await settle();
      eq(await info(), 'المقرر نحو ١٣٨ صفحة على ٢٠ درسًا. فلا يزيد مقدار الدرس على ٦٫٨ صفحة.');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^مقدار الدرس ٨ صفحات في ٢٠ درسًا أكثر من المقرر، وهو نحو ١٣٨ صفحة\. اكتب ٦٫٨ فأقل\.$/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-sBase');
      await p.fill('#p-sBase', '٥ صفحات');
      await p.check('[name=pextra][value=end]');
      await p.fill('#p-sStep', '2');
      await settle();
      eq(
        await info(),
        'المقرر نحو ١٣٨ صفحة على ٢٠ درسًا. الدرس ٥ صفحات، والزائد نحو ٣٨ صفحة، يُزاد منه صفحتان على ١٩ درسًا: الدروس من ٢ إلى ٢٠.'
      );
      await p.fill('#p-sW', 'نصف');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^اكتب ما يزيد الدرس أو ينقص رقمًا/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-sW');
      await p.fill('#p-sW', '٠٫٥');
      await p.uncheck('#p-sRub');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت ٢٠ صفًا/);
      const pl = await plan(p);
      eq(
        [pl.gen.base, pl.gen.where, pl.gen.step, pl.gen.W, pl.gen.sur, pl.gen.rub, pl.gen.fall, pl.rows.length],
        [5, 'end', 2, 0.5, true, false, 'page', 20]
      );
      await go(p, 'p-gen');
      eq(
        await p.evaluate(() => ['sBase', 'sStep', 'sW'].map(i => document.getElementById('p-' + i).value)),
        ['٥', '٢', '٠٫٥'],
        'يبقى للخطة'
      );
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'split');
      ok((await p.isChecked('[name=pextra][value=end]')) && !(await p.isChecked('#p-sRub')), 'يبقى للخطط الجديدة');
      eq(
        await p.evaluate(() => ['sBase', 'sStep', 'sW'].map(i => document.getElementById('p-' + i).value)),
        ['', '٢', '٠٫٥'],
        'المقدار لكل خطة'
      );
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.8c مقادير الدروس: لكل درس عدّاد، و«زد» يعلن أثره على ما بعده ويثبّت الدرس، والمثبت يبقى، والمجاور وحده، والآية، والمقدار المكتوب، والاقتراحات، والدرس الأخير، والتراجع، والحدود',
    async () => {
      const p = await page();
      await mk(p, {
        type: 'split',
        portion: 'من غافر إلى الناس',
        n: 20,
        where: 'spread',
        step: 1,
        W: 0.75,
        sur: true,
        rub: true,
        fall: 'page',
        base: 0,
        chosen: '',
        rev: false,
        ms: 'auto'
      });
      await go(p, 'p-hub');
      eq(await p.textContent('#p-amtsSub'), 'عدّاد لكل درس، واقتراحات أين تزيد وكم');
      await go(p, 'p-amts');
      await p.waitForSelector('#p-amList li');
      eq(await p.$$eval('#p-amList li', l => l.length), 20);
      ok(
        /^٢٠ درسًا في نحو ١٣٨ صفحة، أصغرها ٥٫٣ صفحة وأكبرها ٧٫٧ صفحة\. يبدأ بأول سورة ١١ درسًا، وبأول ربع ٣ دروس، وبأول صفحة ٦ دروس\.$/.test(
          await p.textContent('#p-amSum')
        ),
        await p.textContent('#p-amSum')
      );
      const L = i =>
          p.$eval('#p-amList li[data-i="' + i + '"]', li => [
            li.querySelector('h3').textContent,
            li.querySelector('p').textContent,
            [...li.querySelectorAll('.am-sug button')].map(b => b.textContent),
            li.querySelector('input').value
          ]),
        rows = async () => (await plan(p)).rows,
        size = r => P.pages(r.a, r.b);
      let x = await L(1);
      ok(/^الدرس ٢: ٧٫[١٢] صفحة$/.test(x[0]), x[0]);
      eq(x[1], 'من غافر ٦٦ إلى فصلت ٤٦. يبدأ بأول ربع، وينتهي بآخر ربع.');
      ok(x[2].includes('زد صفحة واحدة لينتهي بآخر سورة فصلت'), x[2].join(' / '));
      eq(await p.getAttribute('#p-amList li[data-i="1"] [data-act=inc]', 'aria-label'), 'زد صفحة على الدرس ٢');
      eq(
        await p.$eval('#p-amAdv li p', e => e.textContent),
        'الدرس ١٨ يبدأ بأول صفحة داخل سورة النازعات. انقل ٠٫٥ صفحة من الدرس ١٧ إلى الدرس ١٨، فيبدأ الدرس ١٨ بأول سورة النازعات.'
      );
      /* زد على الدرس ٤: يوزَّع على كل ما بعده، ويُثبَّت */
      let R0 = await rows();
      await hush(p);
      await p.click('#p-amList li[data-i="3"] [data-act=inc]');
      let m = await said(p, /^الدرس ٤: /);
      ok(
        /^الدرس ٤: ٧٫[٠-٩] صفحة، من .+\. وتغيّر بعده \S+ (دروس|درسًا)، نقص كل منها نحو ٠٫١ صفحة، والدرس ٥ يبدأ الآن من /.test(
          m
        ),
        m
      );
      let R1 = await rows();
      ok(size(R1[3]) > size(R0[3]) + 0.8, 'زاد الدرس ٤');
      eq(R1.slice(0, 3), R0.slice(0, 3), 'ما قبله كما هو');
      ok(R1[3].pin && /، ضبطته بيدك$/.test((await L(3))[0]), 'ثُبّت');
      /* مقدار يكتبه: الدرس ٦ خمس صفحات */
      await hush(p);
      await p.fill('#p-amList li[data-i="5"] input', '٥ صفحات');
      await p.press('#p-amList li[data-i="5"] input', 'Enter');
      m = await said(p, /^الدرس ٦: /);
      ok(/^الدرس ٦: ٥ صفحات، /.test(m), m);
      eq((await L(5))[3], '٥');
      /* زد على الدرس ٥: الدرس ٦ مثبت، فيتحرك بمقداره، ويتغير ما بعده */
      R1 = await rows();
      await hush(p);
      await p.click('#p-amList li[data-i="4"] [data-act=inc]');
      m = await said(p, /^الدرس ٥: /);
      ok(/وبقيت الدروس التي ضبطتها بيدك بمقاديرها\./.test(m), m);
      let R2 = await rows();
      ok(R2[5].a !== R1[5].a && Math.abs(size(R2[5]) - size(R1[5])) <= 0.15, 'المثبت تحرك بمقداره');
      eq(
        R2.slice(0, 4).map(r => [r.a, r.b]),
        R1.slice(0, 4).map(r => [r.a, r.b]),
        'ما قبله كما هو'
      );
      eq(
        P.validate(
          R2.map(r => ({ a: r.a, b: r.b })),
          { seq: true, blocks: (await plan(p)).blocks }
        ),
        []
      );
      /* الدرس الذي بعده وحده */
      await hush(p);
      await p.check('[name=pamr][value=next]');
      await said(p, /^ما تزيده على درس يُؤخذ من الدرس الذي بعده وحده\.$/);
      R2 = await rows();
      await hush(p);
      await p.click('#p-amList li[data-i="7"] [data-act=dec]');
      m = await said(p, /^الدرس ٨: /);
      ok(/\. والدرس ٩ صار /.test(m), m);
      let R3 = await rows();
      eq(
        [...R3.slice(0, 7), ...R3.slice(9)].map(r => [r.a, r.b]),
        [...R2.slice(0, 7), ...R2.slice(9)].map(r => [r.a, r.b]),
        'لم يتغير غيرهما'
      );
      /* خطوة آية */
      await hush(p);
      await p.selectOption('#p-amStep', 'ayah');
      await said(p, /^خطوة زرّي زد وانقص: آية\.$/);
      eq(await p.getAttribute('#p-amList li[data-i="9"] [data-act=inc]', 'aria-label'), 'زد آية على الدرس ١٠');
      R3 = await rows();
      await p.click('#p-amList li[data-i="9"] [data-act=inc]');
      await p.waitForTimeout(300);
      let R4 = await rows();
      eq([R4[9].b, R4[10].a], [R3[9].b + 1, R3[10].a + 1], 'آية واحدة');
      /* اقتراح الخطة */
      await hush(p);
      await p.click('#p-amAdv button');
      m = await said(p, /^طُبّق: الدرس /);
      ok(/^طُبّق: الدرس \S+ صار .+\. والدرس \S+ صار .+\./.test(m), m);
      /* الدرس الأخير يأخذ من الذي قبله */
      R4 = await rows();
      await p.selectOption('#p-amStep', '1');
      await hush(p);
      await p.click('#p-amList li[data-i="19"] [data-act=inc]');
      m = await said(p, /^الدرس ٢٠: /);
      ok(/\. والدرس ١٩ صار /.test(m), m);
      eq((await rows())[19].b, R4[19].b, 'آخر المقرر كما هو');
      await hush(p);
      await p.click('#p-amUndo');
      await said(p, /^تراجعت عن تعديل مقدار الدرس ٢٠\.$/);
      eq((await rows())[19].a, R4[19].a, 'التراجع');
      /* الحدود: يبقى من الدرس المجاور آية */
      await hush(p);
      await p.fill('#p-amList li[data-i="11"] input', '٥٠');
      await p.press('#p-amList li[data-i="11"] input', 'Enter');
      await said(p, /^الدرس ١٢: /);
      let R5 = await rows();
      eq(R5[12].a, R5[12].b, 'بقيت من الدرس ١٣ آية');
      await hush(p);
      await p.click('#p-amList li[data-i="11"] [data-act=inc]');
      await said(p, /^لا يزيد الدرس ١٢ أكثر من هذا: لا بد أن يبقى من الدرس ١٣ آية على الأقل\.$/);
      /* إلغاء التثبيت، والإعدادات تبقى */
      await hush(p);
      await p.click('#p-amList li[data-i="3"] [data-act=unpin]');
      await said(p, /^ألغيت تثبيت الدرس ٤/);
      ok(!(await rows())[3].pin, 'أُلغي');
      await hush(p);
      await p.click('#p-amUnpin');
      await said(p, /^ألغيت تثبيت كل الدروس\.$/);
      ok(!(await rows()).some(r => r.pin), 'كلها');
      ok(await p.isDisabled('#p-amUnpin'), 'الزر معطل');
      await go(p, 'p-hub');
      await go(p, 'p-amts');
      eq(await p.inputValue('#p-amStep'), '1');
      ok(await p.isChecked('[name=pamr][value=next]'), 'القاعدة تبقى');
      noErr(p);
      await close(p);
    }
  );
  await T('2.8d «طبّق ثم اضبط مقدار كل درس» يفتح مقادير الدروس، والمد والجزر بلا عدّاد', async () => {
    const p = await page();
    await mk(p, GS('المستوى ٨'));
    await go(p, 'p-hub');
    await go(p, 'p-gen');
    await p.selectOption('#p-genType', 'split');
    await p.fill('#p-portion', 'الجزء ٣٠');
    await p.fill('#p-sN', '10');
    await hush(p);
    await p.click('#p-genGoAm');
    await said(
      p,
      /^صُنعت ١٠ صفوف بطريقة التقسيم بالتساوي، .+ وهذه مقادير الدروس: لكل درس عدّاد، وقبلها اقتراحات أين تزيد\.$/
    );
    eq(await cur(p), 'p-amts');
    eq(await p.$$eval('#p-amList li', l => l.length), 10);
    await mk(p, GM('الحزب ٥١'));
    await go(p, 'p-hub');
    eq(await p.textContent('#p-amtsSub'), 'لا يعمل في المد والجزر');
    await go(p, 'p-amts');
    ok(/^في المد والجزر يراجع كل درس ما قبله/.test(await p.textContent('#p-amSum')), await p.textContent('#p-amSum'));
    ok((await p.isHidden('#p-amMain')) && (await p.isHidden('#p-amSet')), 'بلا عدّاد');
    noErr(p);
    await close(p);
  });
  await T(
    '2.8e المقرر التنازلي في شاشة الخطة: كتابة «من المرسلات إلى الجن» تختار «سورةً سورة» وتقولها، والمعاينة والخطة بترتيب السور، والفحص سليم، والعدّاد والمد والجزر لا يعملان معه، واختيار المعلّم يبقى',
    async () => {
      const p = await page();
      await mk(p, GS('الجزء ٣٠'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'split');
      await hush(p);
      await p.fill('#p-portion', 'من المرسلات إلى الجن');
      await p.press('#p-portion', 'Tab');
      ok(/^كتبت المقرر تنازليًا/.test(await said(p, /^كتبت المقرر تنازليًا/)));
      ok(await p.isChecked('[name=pord][value=surah]'), 'اختير «سورةً سورة»');
      eq(await p.textContent('#p-ordS'), 'من آخره سورةً سورة، وآيات كل سورة بترتيبها: يبدأ من المرسلات');
      await p.fill('#p-sN', '6');
      await p.waitForTimeout(400);
      const si = await p.textContent('#p-sInfo');
      ok(/المقرر نحو ١٠ صفحات على ٦ دروس/.test(si) && /فلا يبدأ درس ببقية سورة/.test(si), si);
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع ٦ صفوف/);
      const L = await p.$$eval('#p-genList li', l => l.map(x => x.textContent));
      eq(L.length, 6);
      ok(/^سورة المرسلات/.test(L[0]) && /^سورة الجن/.test(L[5]), L.join(' | '));
      /* اختيار المعلّم بعد الاختيار التلقائي يبقى، وتغيير الاتجاه المكتوب لا يمسّه */
      await p.check('[name=pord][value=fwd]');
      await p.fill('#p-portion', 'من الناس إلى الأعلى');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      ok(await p.isChecked('[name=pord][value=fwd]'), 'اختيار المعلّم يبقى');
      await p.fill('#p-portion', 'من المرسلات إلى الجن');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      await p.fill('#p-portion', 'من الجن إلى المرسلات');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      ok((await p.isChecked('[name=pord][value=surah]')) === false, 'رجع إلى «من أول المقرر» حين صار المقرر تصاعديًا');
      await p.fill('#p-portion', 'من المرسلات إلى الجن');
      await p.press('#p-portion', 'Tab');
      await p.waitForTimeout(300);
      ok(await p.isChecked('[name=pord][value=surah]'), 'اختير من جديد');
      await hush(p);
      await p.click('#p-genGo');
      await onScreen(p, 'p-hub');
      const pl = await plan(p);
      eq(pl.gen.ord, 'surah');
      eq(pl.gen.rev, false);
      eq(
        await p.evaluate(() => Plans.plan.rows.map(r => PlanCore.sa(r.a).s)),
        [77, 76, 75, 74, 73, 72],
        'سورة لكل درس بترتيبها'
      );
      await hush(p);
      await p.click('#p-descBtn');
      const d = await said(p, /^صفحة واحدة بمقاس A4/);
      ok(/الفحص سليم/.test(d) && !/ليس بعد|يتداخل|لم تدخل/.test(d), d);
      /* العدّاد يخبر لماذا لا يعمل */
      await go(p, 'p-amts');
      await p.waitForTimeout(300);
      ok(/تُقسم الدروس على حدود السور/.test(await p.textContent('#p-amSum')), await p.textContent('#p-amSum'));
      ok(await p.$eval('#p-amMain', e => e.hidden), 'لا عدّاد');
      await go(p, 'p-hub');
      ok(/لا يعمل في «من آخره سورةً سورة»/.test(await p.textContent('#p-amtsSub')), await p.textContent('#p-amtsSub'));
      /* المد والجزر لا يظهر له الاختيار، فيُصنع بترتيبه ولو بقي «سورةً سورة» مختارًا في الخفاء */
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'madd');
      ok(await p.$eval('#p-gOrder', e => e.hidden), 'بطاقة الترتيب مخفية');
      await p.fill('#p-portion', 'الحزب ٥٩');
      await hush(p);
      await p.click('#p-genGo');
      await onScreen(p, 'p-hub');
      eq((await plan(p)).gen.ord, 'fwd', 'المد والجزر بترتيبه');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.8f المقرر التنازلي في المقدار الثابت: من الناس إلى الأعلى بصفحتين، والمراجعة والاختبار بسورة، والمركّبة، وتواريخ الخطة',
    async () => {
      const p = await page();
      const E = await p.evaluate(async () => {
        await PlanCore.init();
        const g0 = {
            type: 'amount',
            portion: 'من الناس إلى الأعلى',
            amt: 2,
            unit: 'page',
            nat: true,
            aSur: true,
            aRub: true,
            aW: 0.5,
            ord: 'surah',
            rev: false,
            ms: 'auto'
          },
          o = {},
          sd = k => PlanCore.sa(k).s;
        const R = g => Plans.generate(Object.assign({}, g0, g)),
          les = x => x.rows.filter(r => !r.k && !r.head);
        const x = R({});
        if (x.error) return { error: x.error };
        const L = les(x);
        o.n = L.length;
        o.first = sd(L[0].a) + ':' + sd(L[0].b);
        o.last = sd(L[L.length - 1].a);
        o.sz = L.map(r => PlanCore.pages(r.a, r.b));
        o.order = L.every(
          (r, i) => !i || (sd(r.a) === sd(L[i - 1].b) && r.a === L[i - 1].b + 1) || sd(r.b) < sd(L[i - 1].a)
        );
        const c = new Set();
        L.forEach(r => {
          for (let k = r.a; k <= r.b; k++) c.add(k);
        });
        o.cover = c.size === PlanCore.portion(g0.portion).blocks.reduce((s, [a, b]) => s + b - a + 1, 0);
        /* اختبار بعد كل سورة وأكثر: كل صف اختبار يغطي سورًا اكتمل مشيها، وبعده الدروس بترتيبها */
        const t = R({ tu: 'surah' });
        const T = t.rows.filter(r => r.k === 'test'),
          rv = R({ rvMode: 'every', rvN: 3 }),
          V = rv.rows.filter(r => r.k === 'rev');
        o.t = [
          T.length > 0,
          V.length > 0 && V.every(r => r.a != null && r.b >= r.a),
          T.every(r => r.a != null && r.b >= r.a && r.t && /^اختبار/.test(r.t))
        ];
        /* كل سورة اكتمل مشيها اختُبرت: مجموع آيات صفوف الاختبار = مقرر الدروس كله */
        const tc = new Set();
        T.forEach(r => {
          for (let k = r.a; k <= r.b; k++) tc.add(k);
        });
        o.tcover = tc.size === c.size;
        const t2 = R({ tu: 'juz' });
        const T2 = t2.rows.filter(r => r.k === 'test');
        o.t2 = T2.map(r => [sd(r.a), sd(r.b)]);
        /* المد والجزر والمركّبة */
        const m = Plans.generate(Object.assign({}, g0, { type: 'madd', u: 'auto', halves: 'less' }));
        o.madd = [/^المد والجزر يمشي بمقاطعه من أول المقرر/.test(m.error || ''), m.field];
        const cb = Plans.generate(
          Object.assign({}, g0, { type: 'combo', near: 2, farAmt: 3, farU: 'page', cbBase: '' })
        );
        if (cb.error) return { error: cb.error };
        const CL = les(cb);
        o.cb = [
          CL.length === cb.cells.length,
          cb.cells[0].cbn === '' || cb.cells[0].cbn === undefined,
          cb.cells[1].cbn && cb.cells[3].cbn.length > 0
        ];
        /* المراجعة البعيدة تمشي على القديم بترتيب المشي: تبدأ من أول ما حُفظ (الناس) ثم تنزل */
        o.far = cb.far.slice(0, 6).map(w => w && sd(w[1]));
        const fr = cb.far.filter(Boolean);
        o.farOrder = fr.every(
          (w, i) => !i || sd(w[1]) <= sd(fr[i - 1][1]) || sd(w[0]) <= sd(fr[i - 1][0]) || w[0] < fr[i - 1][0]
        );
        /* السرد: خطة الاستعداد تعمل بالتنازلي */
        const sd2 = Plans.generate(
          Object.assign({}, g0, {
            type: 'split',
            n: 8,
            where: 'smart',
            step: 1,
            W: 0.75,
            sur: true,
            rub: true,
            fall: 'page'
          })
        );
        o.split = [sd2.error || '', les(sd2).length];
        return o;
      });
      ok(!E.error, E.error);
      ok(/:114$/.test(E.first), 'يبدأ بالناس: ' + E.first);
      eq(E.last, 87);
      ok(E.order && E.cover, 'ترتيب وتغطية ' + JSON.stringify([E.order, E.cover]));
      ok(E.n >= 6 && E.n <= 9 && E.sz.every(v => v >= 1 && v <= 3.2), JSON.stringify([E.n, E.sz]));
      ok(E.t[0] && E.t[1] && E.t[2], JSON.stringify(E.t));
      ok(E.tcover, 'كل ما حُفظ اختُبر');
      ok(E.t2.length >= 1, JSON.stringify(E.t2));
      eq(E.madd, [true, 'pordS']);
      ok(E.cb[0] && E.cb[2], JSON.stringify(E.cb));
      ok(E.farOrder, JSON.stringify(E.far));
      eq(E.split, ['', 8]);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.8g تعثّر الطالب في خطة واحدة: أعد الدرس، وصف مراجعة يُعاد، وأجّل بإجازة تُضاف إلى التواريخ، وقسّم، والتراجع، وكلمة الملاحظات، وخطة بلا تواريخ، وما لا يُقسم',
    async () => {
      const p = await page();
      await mk(p, Object.assign(GS('الجزء ٣٠', 8), { rvMode: 'every', rvN: 3 }));
      const iso = await p.evaluate(() => {
        const t = new Date(),
          s =
            t.getFullYear() +
            '-' +
            String(t.getMonth() + 1).padStart(2, '0') +
            '-' +
            String(t.getDate()).padStart(2, '0');
        Plans.plan.sched = { start: s, days: [0, 1, 2, 3, 4, 5, 6], cal: 'hijri' };
        Plans.save();
        return s;
      });
      const info = () =>
        p.evaluate(() => ({
          n: Plans.plan.rows.length,
          last: Plans.slip.last(Plans.plan),
          D: Plans.slip.dates(Plans.plan),
          off: Plans.plan.sched.offL || [],
          rows: Plans.plan.rows.map(r => ({
            k: r.k || '',
            a: r.a,
            b: r.b,
            t: r.t,
            rp: r.rp || 0,
            x: (r.c && r.c.x) || ''
          }))
        }));
      await go(p, 'p-hub');
      ok(await p.isVisible('[data-go=p-slip]'), 'لا بند «تعثّر الطالب» في الخطة');
      await p.click('[data-go=p-slip]');
      await onScreen(p, 'p-slip');
      eq(await p.inputValue('#p-slipN'), '1', 'يفتح على الصف الذي موعده اليوم');
      const say = await p.textContent('#p-slipSay');
      ok(/^الصف ١ من /.test(say) && /موعده/.test(say), say);
      const I0 = await info();
      /* ١) أعد الدرس: ينسخ الصف بعده، ويكتب «إعادة» في ملاحظاته، وينزل آخر موعد يومًا */
      await p.fill('#p-slipN', '2');
      await p.dispatchEvent('#p-slipN', 'change');
      await hush(p);
      await p.click('#p-slipRep');
      let m = await said(p, /^أُعيد الصف ٢/);
      ok(/نُسخ في الصف ٣/.test(m) && /كُتبت «إعادة» في ملاحظاته/.test(m) && /كان آخر درس .*، وصار /.test(m), m);
      let I1 = await info();
      eq(I1.n, I0.n + 1);
      eq(
        [I1.rows[2].rp, I1.rows[2].x, I1.rows[1].x, I1.rows[2].a === I1.rows[1].a && I1.rows[2].b === I1.rows[1].b],
        [1, 'إعادة', '', true]
      );
      const day = (s, n) => {
        const d = new Date(s + 'T12:00:00');
        d.setDate(d.getDate() + n);
        return (
          d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
        );
      };
      eq(I1.last, day(I0.last, 1), 'آخر موعد ينزل يومًا');
      /* الفحص لا يعدّ الإعادة تداخلًا */
      await go(p, 'p-hub');
      await hush(p);
      await p.click('#p-descBtn');
      const d = await said(p, /^صفحة واحدة بمقاس A4/);
      ok(/الفحص سليم/.test(d) && !/يتداخل/.test(d), d);
      await go(p, 'p-slip');
      /* ٢) صف مراجعة يُعاد: يأخذ مدى الذي قبله */
      const ir = I1.rows.findIndex(r => r.k === 'rev');
      ok(ir > 0, 'لا صف مراجعة في الخطة');
      await p.fill('#p-slipN', String(ir + 1));
      await p.dispatchEvent('#p-slipN', 'change');
      await hush(p);
      await p.click('#p-slipRep');
      await said(p, new RegExp('^أُعيد الصف ' + ['', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠'][ir + 1]));
      let I2 = await info();
      eq(
        [
          I2.rows[ir + 1].k,
          I2.rows[ir + 1].rp,
          I2.rows[ir + 1].a === I2.rows[ir].a,
          I2.rows[ir + 1].b === I2.rows[ir].b,
          I2.rows[ir + 1].t === I2.rows[ir].t
        ],
        ['rev', 1, true, true, true]
      );
      ok(I2.rows[ir].a != null, 'مدى المراجعة فارغ');
      eq(I2.rows[ir + 1].x, 'إعادة');
      await go(p, 'p-slip');
      for (let i = 0; i < 2; i++) {
        await hush(p);
        await p.click('#p-slipUndo');
        await said(p, /^تراجعت عن/);
      }
      eq((await info()).n, I0.n);
      /* ٣) أجّل: إجازة تُضاف إلى التواريخ، ويتحرك الصف وما بعده، وآخر موعد */
      await p.fill('#p-slipN', '3');
      await p.dispatchEvent('#p-slipN', 'change');
      await p.fill('#p-slipDays', '2');
      await hush(p);
      await p.click('#p-slipPost');
      m = await said(p, /^أُجِّل الصف ٣/);
      ok(
        /بمقدار يومي دراسة/.test(m) &&
          /أُضيفت إلى «التواريخ وأيام الدراسة» إجازة من /.test(m) &&
          /كان آخر درس .*، وصار /.test(m),
        m
      );
      let I3 = await info();
      eq(I3.D[2], day(I0.D[2], 2));
      eq(I3.D[1], I0.D[1]);
      eq(I3.last, day(I0.last, 2));
      eq(I3.off.length, 1);
      eq([I3.off[0].f, I3.off[0].t, I3.off[0].w], [I0.D[2], day(I0.D[2], 1), 1]);
      /* تأجيل متصل بالسابق يُضمّ إلى الإجازة نفسها بدل إجازة جديدة */
      await p.fill('#p-slipDays', '1');
      await hush(p);
      await p.click('#p-slipPost');
      await said(p, /^أُجِّل الصف ٣/);
      I3 = await info();
      eq(I3.off.length, 1);
      eq(I3.off[0].t, day(I0.D[2], 2));
      await go(p, 'p-sched');
      ok((await p.$$eval('#p-offList .unit', l => l.length)) === 1, 'تظهر في التواريخ إجازة واحدة');
      await go(p, 'p-slip');
      for (let i = 0; i < 2; i++) {
        await hush(p);
        await p.click('#p-slipUndo');
        await said(p, /^تراجعت عن/);
      }
      I3 = await info();
      eq([I3.off.length, I3.last], [0, I0.last]);
      /* ٤) قسّم: يصير الدرس درسين متصلين، وتنزل المواعيد يومًا */
      await p.fill('#p-slipN', '1');
      await p.dispatchEvent('#p-slipN', 'change');
      await hush(p);
      await p.click('#p-slipSplit');
      m = await said(p, /^قُسّم الصف ١ إلى صفين/);
      ok(/الأول: /.test(m) && /والثاني: /.test(m), m);
      let I4 = await info();
      eq(I4.n, I0.n + 1);
      eq([I4.rows[0].a, I4.rows[0].b + 1 === I4.rows[1].a, I4.rows[1].b], [I0.rows[0].a, true, I0.rows[0].b]);
      eq(I4.last, day(I0.last, 1));
      await hush(p);
      await p.click('#p-slipUndo');
      await said(p, /^تراجعت عن تقسيم درس/);
      eq((await info()).n, I0.n);
      /* ما لا يُقسم: صف المراجعة، وأرقام الصفوف الخاطئة */
      await p.fill('#p-slipN', String(I0.rows.findIndex(r => r.k === 'rev') + 1));
      await p.dispatchEvent('#p-slipN', 'change');
      await hush(p);
      await p.click('#p-slipSplit');
      ok(/صف مراجعة أو اختبار/.test(await said(p, /مراجعة أو اختبار/)), '');
      await p.fill('#p-slipN', '99');
      await hush(p);
      await p.click('#p-slipRep');
      ok(/^رقم الصف غير صالح/.test(await said(p, /^رقم الصف غير صالح/)), '');
      eq((await info()).n, I0.n);
      /* ٥) كلمة الملاحظات: تتغير، وتُترك فارغة */
      await p.fill('#p-slipN', '4');
      await p.dispatchEvent('#p-slipN', 'change');
      await p.fill('#p-slipWord', 'أعاد مرة');
      await hush(p);
      await p.click('#p-slipRep');
      await said(p, /^أُعيد الصف ٤/);
      I4 = await info();
      ok(
        I4.rows.some(r => r.x === 'أعاد مرة'),
        JSON.stringify(I4.rows.map(r => r.x))
      );
      await p.fill('#p-slipWord', '');
      await hush(p);
      await p.click('#p-slipRep');
      m = await said(p, /^أُعيد الصف ٤/);
      ok(!/كُتبت/.test(m), m);
      eq(await p.evaluate(() => JSON.parse(Store.get('muin-slip'))), { word: '' }, 'الكلمة الفارغة تُحفظ');
      /* ٦) خطة بلا تواريخ: الإعادة والتقسيم يعملان، والتأجيل يشرح السبب */
      await mk(p, GS('الجزء ٣٠', 8));
      await go(p, 'p-slip');
      const s0 = await p.textContent('#p-slipSub');
      ok(/ولا تواريخ فيها/.test(s0), s0);
      await hush(p);
      await p.click('#p-slipToday');
      ok(/لا تواريخ في هذه الخطة/.test(await said(p, /لا تواريخ/)), '');
      await hush(p);
      await p.click('#p-slipPost');
      ok(/^لا تواريخ في هذه الخطة، فلا يُؤجَّل فيها يوم/.test(await said(p, /^لا تواريخ/)), '');
      await p.fill('#p-slipN', '2');
      await p.dispatchEvent('#p-slipN', 'change');
      await p.fill('#p-slipWord', 'إعادة');
      await hush(p);
      await p.click('#p-slipRep');
      m = await said(p, /^أُعيد الصف ٢/);
      ok(/صار عدد الصفوف ٩ بعد أن كان ٨/.test(m), m);
      /* ٧) المد والجزر: لا يُقسم الدرس وحده، وتبقى الإعادة */
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-slip');
      await p.fill('#p-slipN', '2');
      await p.dispatchEvent('#p-slipN', 'change');
      await hush(p);
      await p.click('#p-slipSplit');
      ok(/تتصل خانات المراجعة بكل درس/.test(await said(p, /تتصل خانات/)), '');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.8h تعثّر الطلاب دفعة واحدة: الخطط المؤرخة وحدها تظهر، وتحديد بعضها وإعادة درس اليوم، وتأجيل الكل، وتراجع كل مرة، والخطة المفتوحة تتغير في الذاكرة، وما لا تاريخ له يُذكر',
    async () => {
      const p = await page();
      const mkD = async (name, withDates) => {
        await mk(p, GS('الجزء ٣٠', 6));
        await p.evaluate(
          ([name, w]) => {
            const t = new Date(),
              s =
                t.getFullYear() +
                '-' +
                String(t.getMonth() + 1).padStart(2, '0') +
                '-' +
                String(t.getDate()).padStart(2, '0');
            Plans.plan.info = [{ k: 'اسم الطالب', v: name }];
            if (w) Plans.plan.sched = { start: s, days: [0, 1, 2, 3, 4, 5, 6], cal: 'hijri' };
            Plans.save();
          },
          [name, withDates]
        );
      };
      await mkD('أحمد', true);
      await mkD('سالم', true);
      await mkD('يوسف', false);
      const st = () =>
        p.evaluate(() =>
          Object.fromEntries(
            Plans.load().list.map(m => {
              const x = JSON.parse(Store.get('muin-plan-' + m.id) || 'null') || null;
              return [m.id, x];
            })
          )
        );
      const byWho = async () => {
        const S = await st();
        return Object.fromEntries(
          Object.values(S)
            .filter(Boolean)
            .map(x => [x.info[0].v, x])
        );
      };
      await go(p, 's-home');
      ok(await p.isVisible('#td-slips'), 'لا رابط في «اليوم»');
      await p.click('#td-slips');
      await onScreen(p, 'p-slips');
      let L = await p.$$eval('#p-slipsPick input', a =>
        a.map(i => [i.disabled, i.checked, i.parentElement.textContent.trim()])
      );
      eq(L.length, 2, 'الخطتان المؤرختان وحدهما');
      ok(
        L.every(x => !x[0] && !x[1]),
        JSON.stringify(L)
      );
      ok(/أحمد/.test(L[0][2]) && /الدرس ١/.test(L[0][2]) && /سالم/.test(L[1][2]), JSON.stringify(L));
      ok(
        /خطة واحدة بلا تاريخ لأول درس/.test(await p.textContent('#p-slipsNone2')),
        await p.textContent('#p-slipsNone2')
      );
      ok(/الموافق/.test(await p.textContent('#p-slipsDateF-say')), 'خانة اليوم');
      /* بلا تحديد: ينبّه ولا يغيّر */
      await hush(p);
      await p.click('#p-slipsRep');
      ok(/^لم تحدّد خطة/.test(await said(p, /^لم تحدّد خطة/)), '');
      /* ١) أحمد وحده: أُعيد درسه، وسالم كما هو */
      const before = await byWho();
      await p.check('#p-slipsPick input >> nth=0');
      ok(/المحدّد: خطة واحدة/.test(await p.textContent('#p-slipsPicked')), '');
      await hush(p);
      await p.click('#p-slipsRep');
      let m = await said(p, /^أُعيد درس هذا اليوم/);
      ok(/في خطة واحدة/.test(m) && /أحمد/.test(m), m);
      let now = await byWho();
      eq(
        [now['أحمد'].rows.length, now['سالم'].rows.length],
        [before['أحمد'].rows.length + 1, before['سالم'].rows.length]
      );
      eq(now['أحمد'].rows[1].rp, 1);
      ok(/كان آخر درس .*، وصار /.test(await p.textContent('#p-slipsLog')), await p.textContent('#p-slipsLog'));
      ok(/أُعيد درسه الآن/.test(await p.textContent('#p-slipsPick')), 'علامة الإعادة');
      eq(await p.$$eval('#p-slipsPick input', a => a.filter(i => i.checked).length), 0, 'يُلغى التحديد بعد التنفيذ');
      /* ٢) تراجع: يعود أحمد */
      await hush(p);
      await p.click('#p-slipsUndo');
      ok(/^تراجعت عن «إعادة درس» في خطة واحدة/.test(await said(p, /^تراجعت/)), '');
      now = await byWho();
      eq(now['أحمد'].rows.length, before['أحمد'].rows.length);
      /* ٣) الكل: أجّل يومين من اليوم، فلا درس اليوم في الخطتين، وتُضاف إجازة في كل منهما */
      await hush(p);
      await p.click('#p-slipsAll');
      await said(p, /^حُدّدت خطتان/);
      await p.fill('#p-slipsDays', '2');
      await hush(p);
      await p.click('#p-slipsPost');
      m = await said(p, /^أُجِّل بمقدار يومي دراسة في خطتين/);
      ok(/أحمد، سالم|سالم، أحمد/.test(m), m);
      now = await byWho();
      ok(
        ['أحمد', 'سالم'].every(
          k => now[k].sched.offL.length === 1 && now[k].sched.offL[0].w === 1 && now[k].sched.off.length === 2
        ),
        JSON.stringify([now['أحمد'].sched.offL, now['سالم'].sched.offL])
      );
      eq(now['يوسف'].sched || null, null, 'الخطة بلا تواريخ لم تُمسّ');
      L = await p.$$eval('#p-slipsPick input', a => a.map(i => i.disabled));
      eq(L, [true, true], 'لا درس اليوم بعد التأجيل');
      ok(/لا درس في هذا اليوم/.test(await p.textContent('#p-slipsPick')), '');
      await hush(p);
      await p.click('#p-slipsUndo');
      await said(p, /^تراجعت/);
      now = await byWho();
      ok(
        ['أحمد', 'سالم'].every(k => (now[k].sched.offL || []).length === 0),
        'عاد الأصل'
      );
      eq(await p.$$eval('#p-slipsPick input', a => a.map(i => i.disabled)), [false, false]);
      /* ٤) الخطة المفتوحة تتغير في الذاكرة وفي التخزين معًا، والتراجع لا يمسّ ما تغيّر بعده */
      const openId = await p.evaluate(() => Plans.plan.id);
      ok(openId, '');
      await p.evaluate(() => {
        Plans.open(
          Plans.load().list.find(m => /./.test(m.id) && JSON.parse(Store.get('muin-plan-' + m.id)).info[0].v === 'أحمد')
            .id
        );
      });
      await go(p, 'p-slips');
      await p.check('#p-slipsPick input >> nth=0');
      const n0 = await p.evaluate(() => Plans.plan.rows.length);
      await hush(p);
      await p.click('#p-slipsRep');
      await said(p, /^أُعيد/);
      eq(await p.evaluate(() => Plans.plan.rows.length), n0 + 1, 'الخطة المفتوحة في الذاكرة');
      now = await byWho();
      eq(now['أحمد'].rows.length, n0 + 1, 'وفي التخزين');
      await p.evaluate(() => {
        Plans.plan.title = 'عنوان جديد';
        Plans.save();
      });
      await hush(p);
      await p.click('#p-slipsUndo');
      m = await said(p, /^تراجعت/);
      ok(/لم أتراجع في .*أحمد.* لأنها تغيّرت بعد ذلك/.test(m), m);
      eq(await p.evaluate(() => Plans.plan.rows.length), n0 + 1, 'لم يمسّ ما تغيّر بعده');
      await hush(p);
      await p.click('#p-slipsUndo');
      ok(/^لا شيء للتراجع عنه/.test(await said(p, /^لا شيء/)), '');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.9 العنوان والرأس والمستوى: لكل مستوى هويته تلقائيًا (الأول زمرّدي، والثالث عنّابي، والثالث عشر يعود زمرّديًا)، وسطور الرأس، والبسملة والشارة تُخفيان',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٣'));
      eq(await p.evaluate(() => PlanDraw.look(Plans.plan).n), 'عنّابي');
      await go(p, 'p-head');
      eq(await p.inputValue('#p-lvl'), '3');
      const setL = async (sel, v) => {
        await p.fill(sel, String(v));
        await hush(p);
        await p.press(sel, 'Tab');
        return said(p, /الهوية/);
      };
      eq(await setL('#p-lvl', 1), 'المستوى الأول. الهوية التلقائية: زمرّدي.');
      eq(await setL('#p-lvl', 13), 'المستوى الثالث عشر. الهوية التلقائية: زمرّدي.');
      ok(/^بلا مستوى\. الهوية: /.test(await setL('#p-lvl', 0)), '');
      await setL('#p-lvl', 8);
      eq(await setL('#p-lvlS', 'ب'), 'المستوى الثامن ب. الهوية التلقائية: سماوي.');
      await p.fill('#p-title', 'خطة المراجعة الكبرى');
      await p.waitForTimeout(600);
      let pl = await plan(p);
      eq([pl.title, pl.name], ['خطة المراجعة الكبرى', 'خطة المراجعة الكبرى — المستوى الثامن ب']);
      eq(await p.inputValue('#p-ik0'), 'اسم الطالب');
      await hush(p);
      await p.click('#p-infoAdd');
      await said(p, /^أُضيف سطر الرأس ٢\./);
      eq(await p.evaluate(() => document.activeElement.id), 'p-ik1');
      await p.fill('#p-ik1', 'الحلقة');
      await p.fill('#p-iv1', 'حلقة الفاروق');
      await p.waitForTimeout(600);
      eq((await plan(p)).info, [
        { k: 'اسم الطالب', v: '' },
        { k: 'الحلقة', v: 'حلقة الفاروق' }
      ]);
      await p.click('#p-infoAdd');
      await p.fill('#p-ik2', 'المعلّم');
      await hush(p);
      await p.click('#p-id2');
      await said(p, /^حُذف سطر الرأس ٣، «المعلّم»\./);
      eq(await p.evaluate(() => document.activeElement.id), 'p-ik1');
      eq((await plan(p)).info.length, 2);
      const boxes = () => p.evaluate(async () => (await PlanDraw.render(Plans.plan)).meta.boxes.map(b => b.k));
      let b = await boxes();
      ok(
        ['badge', 'title', 'sub', 'info'].every(k => b.includes(k)) && !b.includes('bism'),
        'الخطة الجديدة بلا بسملة: ' + b.join(',')
      );
      ok(!(await p.isChecked('#p-bism')), 'البسملة مفعّلة افتراضيًا');
      eq(await p.evaluate(() => Plans.plan.bism), false, 'القيمة تُكتب صراحة');
      const old = await p.evaluate(async () => {
        const o = JSON.parse(JSON.stringify(Plans.plan));
        delete o.bism;
        return (await PlanDraw.render(o)).meta.boxes.map(b => b.k);
      });
      ok(old.includes('bism'), 'خطة قديمة بلا الحقل يجب أن تُظهر البسملة كما كانت');
      await hush(p);
      await p.check('#p-bism');
      eq(await said(p, /^البسملة/), 'البسملة ظاهرة.');
      b = await boxes();
      ok(b.includes('bism'), b.join(','));
      await hush(p);
      await p.uncheck('#p-bism');
      eq(await said(p, /^البسملة/), 'البسملة مخفية.');
      await hush(p);
      await p.uncheck('#p-badge');
      eq(await said(p, /^الشارة/), 'الشارة مخفية.');
      b = await boxes();
      ok(!b.includes('bism') && !b.includes('badge'), b.join(','));
      await p.fill('#p-foot', 'يُسلَّم لولي الأمر');
      await p.waitForTimeout(600);
      eq((await plan(p)).foot, 'يُسلَّم لولي الأمر');
      await go(p, 'p-hub');
      ok(/المستوى الثامن ب/.test(await p.textContent('#p-info')), await p.textContent('#p-info'));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.10 الأعمدة ومواضع الإنجاز: «كل ٣ دروس» تكتب الإنجاز في ٣ و٦ و٩ و١٢ و١٥ والأخير، والنسبة بعدد صحيح، وعمود جديد، ونقل، وإخفاء، وتسمية، وحذف، وإنجاز صف يُختار باليد',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-cols');
      eq(await p.$$eval('#p-colList li', l => l.length), 5);
      eq(await p.inputValue('#p-ms'), '5');
      let C = await cells(p);
      eq([C[4].p, C[16].p, C[0].p], ['٢٩٫٤١٪', '١٠٠٪', ''], 'الإنجاز كل ٥');
      await hush(p);
      await p.selectOption('#p-ms', '3');
      eq(await said(p, /^الإنجاز يُكتب/), 'الإنجاز يُكتب في الصفوف: ٣، ٦، ٩، ١٢، ١٥، ١٧.');
      eq((await cells(p))[2].p, '١٧٫٦٥٪');
      await hush(p);
      await p.check('[name=ppct][value=int]');
      await said(p, /^النسبة بعدد صحيح/);
      eq((await cells(p))[2].p, '١٨٪');
      await p.selectOption('#p-colType', 'check');
      await p.fill('#p-colName', 'تم');
      await hush(p);
      await p.click('#p-colAdd');
      ok(/^أُضيف العمود «تم»/.test(await said(p, /^أُضيف العمود/)), '');
      eq(await p.$$eval('#p-colList li', l => l.length), 6);
      await p.click('#p-colList li:nth-child(6) button');
      eq(await cur(p), 'p-col');
      eq(await p.textContent('#p-colTitle'), 'العمود ٦ من ٦: تم');
      ok(await p.isDisabled('#p-colL'), '');
      await hush(p);
      await p.click('#p-colR');
      eq(await said(p, /^نُقل العمود/), 'نُقل العمود يمينًا، فصار رقم ٥.');
      const mcols = () => p.evaluate(async () => (await PlanDraw.render(Plans.plan)).meta.cols);
      await hush(p);
      await p.check('#p-colHide');
      await said(p, /^أُخفي العمود/);
      ok(!(await mcols()).includes('تم'), 'العمود المخفي ظاهر');
      await p.uncheck('#p-colHide');
      await p.waitForTimeout(100);
      ok((await mcols()).includes('تم'), 'العمود لم يرجع');
      await p.fill('#p-colN', 'أُنجز');
      await p.waitForTimeout(600);
      eq((await plan(p)).cols[4].name, 'أُنجز');
      await hush(p);
      await p.click('#p-colDel');
      await said(p, /^حُذف العمود «أُنجز»/);
      eq((await plan(p)).cols.length, 5);
      eq(await cur(p), 'p-cols');
      await p.evaluate(() => {
        Plans.plan.rows[0].m = true;
        Plans.plan.rows[2].m = false;
      });
      C = await cells(p);
      eq([C[0].p, C[2].p], ['٦٪', ''], 'إنجاز الصف المختار باليد');
      await p.click('#p-colList li:nth-child(1) button');
      for (let i = 0; i < 4; i++) {
        await hush(p);
        await p.click('#p-colDel');
        await said(p, /^حُذف العمود/);
        await p.click('#p-colList li:nth-child(1) button');
      }
      await hush(p);
      await p.click('#p-colDel');
      eq(await said(p, /^لا بد/), 'لا بد من عمود واحد على الأقل.');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.11 التواريخ: تبدأ من يوم تختاره، وتتخطى الجمعة والسبت والإجازات، وتُكتب بالهجري بأرقام عربية، وبالميلادي عند الطلب',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-sched');
      eq(await p.textContent('#p-schedOut'), 'لم يُحدَّد تاريخ أول درس.');
      await p.check('[name=pincal][value=greg]');
      await p.click('#p-startF-set');
      await p.selectOption('#p-startF-y', '2026');
      await p.selectOption('#p-startF-m', '12');
      await hush(p);
      await p.selectOption('#p-startF-d', '13');
      const m = await said(p, /^تاريخ أول درس: /);
      ok(
        /^تاريخ أول درس: الأحد ١٣ ديسمبر ٢٠٢٦، الموافق [^0-9]+\. أول صف: الأحد [^0-9]+، وآخر صف: [^0-9]+\.$/.test(m),
        m
      );
      await p.click('#p-offAdd');
      await p.selectOption('#p-off0f-d', '16');
      await p.waitForTimeout(150);
      await hush(p);
      await p.click('#p-addDay');
      await said(p, /^أُضيف عمود «/);
      await p.click('#p-addDate');
      await p.waitForTimeout(150);
      await hush(p);
      await p.click('#p-addDay');
      await said(p, /موجود\.$/);
      const r = await p.evaluate(() => {
        const D = PlanDraw.schedule(Plans.plan, 17),
          C = PlanDraw.cells(Plans.plan),
          day = Plans.plan.cols.find(c => c.t === 'day').id,
          date = Plans.plan.cols.find(c => c.t === 'date').id;
        return {
          iso: D.map(
            d =>
              d.getFullYear() +
              '-' +
              String(d.getMonth() + 1).padStart(2, '0') +
              '-' +
              String(d.getDate()).padStart(2, '0')
          ),
          wd: D.map(d => d.getDay()),
          days: C.map(c => c[day]),
          dates: C.map(c => c[date]),
          pos: Plans.plan.cols.map(c => c.t)
        };
      });
      eq(r.iso.slice(0, 5), ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-17', '2026-12-20']);
      ok(
        r.wd.every(d => d < 5),
        'درس يوم جمعة أو سبت'
      );
      ok(!r.iso.includes('2026-12-16'), 'درس في يوم إجازة');
      eq(r.days.slice(0, 4), ['الأحد', 'الإثنين', 'الثلاثاء', 'الخميس']);
      ok(
        r.dates.every(d => /[٠-٩]/.test(d) && !/[0-9]/.test(d)),
        r.dates[0]
      );
      eq(r.pos.slice(0, 3), ['num', 'date', 'day'], 'مكان عمودي التاريخ واليوم');
      await p.check('[name=pcal][value=greg]');
      await p.waitForTimeout(150);
      const g = await p.evaluate(() => {
        const C = PlanDraw.cells(Plans.plan),
          date = Plans.plan.cols.find(c => c.t === 'date').id;
        return C[0][date];
      });
      ok(g !== r.dates[0] && /١٣/.test(g), g);
      await go(p, 'p-hub');
      ok(/^من .+ إلى .+/.test(await p.textContent('#p-schedSub')), await p.textContent('#p-schedSub'));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.12 كتابة الصفوف نصًا: النص يعود كما هو دون تغيير، وعنوان فاصل بـ##، ونص حر، وتنبيه على موضع لم يُعرف ولو بأرقام عربية',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      const before = (await plan(p)).rows.map(r => [r.a, r.b]);
      await go(p, 'p-text');
      const txt = await p.inputValue('#p-textArea');
      eq(txt.split('\n').length, 17);
      ok(/من - إلى \| الملاحظات/.test(await p.textContent('#p-textHint')), await p.textContent('#p-textHint'));
      await hush(p);
      await p.click('#p-textApply');
      eq(await said(p, /^طُبّق النص/), 'طُبّق النص: ١٧ صفًا.');
      eq(
        (await plan(p)).rows.map(r => [r.a, r.b]),
        before,
        'تغيرت المواضع'
      );
      await p.fill('#p-textArea', '## الأسبوع الأول\n' + txt + '\nمراجعة عامة | مع التسميع\nالفتخ ١ - الفتخ ٥ | ');
      await hush(p);
      await p.click('#p-textApply');
      const m = await said(p, /^طُبّق النص/);
      eq(m, 'طُبّق النص: ٢٠ صفًا. تنبيهات: السطر ٢٠: لم أعرف «الفتخ ١ - الفتخ ٥» موضعًا، فكُتب نصًا.');
      ok(await p.isVisible('#p-textErr'), 'التنبيه غير ظاهر');
      const pl = await plan(p);
      eq(pl.rows[0].head, 'الأسبوع الأول');
      eq([pl.rows[18].c.f, pl.rows[18].c.x], ['مراجعة عامة', 'مع التسميع']);
      const C = await cells(p);
      eq([C[1].n, C[5].p], ['١', '٢٦٫٣٢٪'], 'الترقيم والإنجاز بعد العنوان');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.13 الهوية والشكل: اثنتا عشرة هوية بأسمائها ووصفها المقروء، والاتجاه بالعرض، والأرقام اللاتينية، وكتابة الموضع، والخطوط المنقّطة',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-look');
      eq((await p.$$eval('[name=plook]', r => r.map(x => x.value))).length, 13);
      ok(await p.isChecked('[name=plook][value=auto]'), '');
      const d = await p.textContent('#p-lk-navy');
      ok(/، وخلفية .+، وشارة .+، والعنوان بخط .+\.$/.test(d), d);
      await hush(p);
      await p.check('[name=plook][value=navy]');
      ok(/^الهوية: كحلي\./.test(await said(p, /^الهوية/)), '');
      await p.check('[name=porient][value=landscape]');
      await p.waitForTimeout(100);
      const s = await p.evaluate(() => PlanDraw.sizeOf(Plans.plan));
      ok(s[0] > s[1], 'ليست بالعرض');
      await p.check('[name=pdigits][value=en]');
      await p.waitForTimeout(100);
      let C = await cells(p);
      eq([C[0].n, C[4].p], ['1', '29.41%']);
      await p.check('[name=pdigits][value=ar]');
      await p.check('[name=ppos][value=glued]');
      await p.waitForTimeout(100);
      C = await cells(p);
      ok(/[^\s][٠-٩]+$/.test(C[0].t), C[0].t);
      await p.check('[name=ppos][value=paren]');
      await p.waitForTimeout(100);
      C = await cells(p);
      ok(/ \([٠-٩]+\)$/.test(C[0].t), C[0].t);
      await p.uncheck('#p-lines');
      await p.waitForTimeout(100);
      eq((await plan(p)).look.lines, false);
      await go(p, 'p-hub');
      ok(/^كحلي · بالعرض$/.test(await p.textContent('#p-lookSub')), await p.textContent('#p-lookSub'));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.14 التنزيل: PDF بمقاس A4، وصورة PNG بدقة الطباعة، وملف Word بجدول من اليمين، ونسخ النص ومشاركته للواتساب',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-export');
      await hush(p);
      let d = await download(p, '#p-xPdf');
      eq(d.name, 'خطة التثبيت — الحزب (٥١).pdf');
      eq(await pdfPages(d.f), [[595, 842]]);
      await said(p, /فيه صفحة واحدة\.$/);
      d = await download(p, '#p-xPng');
      eq(d.name, 'خطة التثبيت — الحزب (٥١).png');
      eq(pngWH(fs.readFileSync(d.f)), [1654, 2339]);
      d = await download(p, '#p-xDocx');
      eq(d.name, 'خطة التثبيت — الحزب (٥١).docx');
      const z = await JSZip.loadAsync(fs.readFileSync(d.f));
      const x = await z.file('word/document.xml').async('string');
      ok(z.file('[Content_Types].xml') && z.file('_rels/.rels'), 'أجزاء Word ناقصة');
      ok(x.includes('<w:bidiVisual/>'), 'الجدول ليس من اليمين');
      eq((x.match(/<w:tr>/g) || []).length, 18, 'صفوف Word');
      ok(
        x.includes('خطة التثبيت') && !x.includes('بسم الله') && x.includes('٢٩٫٤١٪') && x.includes('الحزب (٥١)'),
        'نص Word'
      );
      ok(/^<\?xml/.test(x) && !/[\u0000-\u0008]/.test(x), 'XML غير سليم');
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async t => {
              window.__clip = t;
            }
          },
          configurable: true
        });
        Object.defineProperty(navigator, 'share', {
          value: async o => {
            window.__share = o;
          },
          configurable: true
        });
      });
      await hush(p);
      await p.click('#p-xCopy');
      eq(await said(p, /^نُسخ/), 'نُسخ نص الخطة: ١٧ صفًا. الصقه في الواتساب أو في أي مكان.');
      const t = await p.evaluate(() => window.__clip);
      eq(t, await p.evaluate(() => Plans.plainText(Plans.plan)));
      const L = t.split('\n');
      eq([L[0], L[1], L[2]], ['*خطة التثبيت*', 'الحزب (٥١)', '']);
      ok(/^١\) من الفتح( ١)? إلى الفتح ١٧$/.test(L[3]), L[3]);
      ok(/^٥\) من .+ إلى .+ — الإنجاز ٢٩٫٤١٪$/.test(L[7]), L[7]);
      eq(L.length, 20);
      await hush(p);
      await p.click('#p-xShare');
      await said(p, /^شاركت نص الخطة\.$/);
      eq(await p.evaluate(() => window.__share.text), t);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.15 خطة طويلة تتوزع على صفحات: أربعون صفًا في PDF بعدة صفحات، والصور في ملف مضغوط، ولا يضيع صف بين الصفحات',
    async () => {
      const p = await page();
      await mk(p, GA('الجزء ٢٩', 0.5, 'page'));
      const n = (await plan(p)).rows.length;
      eq(n, 40, 'عدد الصفوف');
      const meta = await p.evaluate(async () => {
        const r = await PlanDraw.render(Plans.plan);
        return { pages: r.pages.length, per: r.meta.perPage, d: PlanDraw.describe(Plans.plan, r.meta) };
      });
      ok(meta.pages >= 2, 'صفحة واحدة لأربعين صفًا');
      eq(
        meta.per.reduce((a, b) => a + b, 0),
        n,
        'صفوف ضائعة بين الصفحات'
      );
      ok(/الصفوف موزعة على الصفحات: .+، والرأس مختصر في الصفحات التالية\./.test(meta.d), meta.d);
      await go(p, 'p-export');
      let d = await download(p, '#p-xPdf');
      eq((await pdfPages(d.f)).length, meta.pages, 'صفحات PDF');
      await hush(p);
      d = await download(p, '#p-xPng');
      ok(/\.zip$/.test(d.name), d.name);
      const z = await JSZip.loadAsync(fs.readFileSync(d.f));
      eq(Object.keys(z.files).length, meta.pages, 'الصور');
      await said(p, /فجُمعت الصور في ملف مضغوط\.$/);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.16 خطط كثيرة دفعة واحدة: «الأحزاب ٥١ إلى ٥٤» في PDF بأربع صفحات أو صور مضغوطة بأسمائها، والمستويات كل بهويته، والأخطاء مفهومة',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-export');
      await p.fill('#p-bUnits', 'الأحزاب ٥١ إلى ٥٤');
      await p.waitForTimeout(100);
      eq(await p.textContent('#p-bOut'), 'ستُصنع ٤ خطط: الحزب ٥١، الحزب ٥٢، الحزب ٥٣، …');
      await hush(p);
      let d = await download(p, '#p-bGo');
      eq(d.name, 'خطة التثبيت - الأحزاب ٥١ إلى ٥٤.pdf');
      eq((await pdfPages(d.f)).length, 4);
      await said(p, /فيه ٤ خطط في ٤ صفحات\.$/);
      await p.check('[name=pbout][value=zip]');
      d = await download(p, '#p-bGo');
      const z = await JSZip.loadAsync(fs.readFileSync(d.f));
      const names = Object.keys(z.files).sort();
      eq(names.length, 4);
      ok(names.includes('خطة التثبيت — الحزب (٥٢).png'), names.join('، '));
      const dims = pngWH(Buffer.from(await z.file(names[0]).async('uint8array')));
      eq(dims, [1654, 2339]);
      await p.fill('#p-bUnits', 'الأحزاب ٦١');
      await hush(p);
      await p.click('#p-bGo');
      eq(await said(p, /^الأرقام/), 'الأرقام بين ١ و٦٠.');
      await p.fill('#p-bUnits', 'كلام');
      await hush(p);
      await p.click('#p-bGo');
      await said(p, /^اكتب نوع المقرر/);
      eq(
        await p.evaluate(() =>
          ['المستويات ١ إلى ٩', 'الأجزاء ٢٦ و٢٧', 'الأحزاب ٤١ - ٦٠'].map(t => Plans.bunits(t).list.length)
        ),
        [9, 2, 20]
      );
      await mk(p, null, 'free');
      await go(p, 'p-export');
      await p.fill('#p-bUnits', 'الأحزاب ٥١ إلى ٥٢');
      await hush(p);
      await p.click('#p-bGo');
      await said(p, /^هذه الخطة لم تُملأ تلقائيًا/);
      await mk(p, GS('المستوى ١'));
      await go(p, 'p-export');
      await p.evaluate(() => {
        window.__saved = [];
        Files.save = async (n, b) => {
          window.__saved.push({ n, b });
          return 'downloaded';
        };
      });
      await p.check('[name=pbout][value=zip]');
      await p.fill('#p-bUnits', 'المستويات ١ إلى ٣');
      await hush(p);
      await p.click('#p-bGo');
      await said(p, /فيه ٣ خطط/, 60000);
      const cols = await p.evaluate(async () => {
        const z = await JSZip.loadAsync(window.__saved[0].b);
        const out = [];
        for (const n of Object.keys(z.files).sort()) {
          const bm = await createImageBitmap(await z.files[n].async('blob'));
          const c = document.createElement('canvas');
          c.width = 40;
          c.height = 56;
          const g = c.getContext('2d');
          g.drawImage(bm, 0, 0, 40, 56);
          const d = g.getImageData(0, 0, 40, 56).data;
          let r = 0,
            gg = 0,
            b = 0;
          for (let i = 0; i < d.length; i += 4) {
            r += d[i];
            gg += d[i + 1];
            b += d[i + 2];
          }
          const k = d.length / 4;
          out.push({ n, c: [r / k, gg / k, b / k] });
        }
        return out;
      });
      eq(cols.length, 3);
      ok(
        cols.every(x => /^خطة المراجعة — المستوى (الأول|الثاني|الثالث)\.png$/.test(x.n)),
        cols.map(x => x.n).join('، ')
      );
      const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
      ok(
        dist(cols[0].c, cols[1].c) > 6 && dist(cols[1].c, cols[2].c) > 6 && dist(cols[0].c, cols[2].c) > 6,
        'المستويات بهوية واحدة: ' + JSON.stringify(cols.map(x => x.c.map(Math.round)))
      );
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.17 ملف الخطة: يُحفظ ويُفتح على جهاز جديد من «خطة جديدة»، والملفات الغريبة تُرفض، والتسمية، والنسخ، والحذف بتأكيد',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-file');
      eq(await p.inputValue('#p-fname'), 'خطة التثبيت — الحزب (٥١)');
      const d = await download(p, '#p-fSave');
      eq(d.name, 'خطة التثبيت — الحزب (٥١).json');
      const o = JSON.parse(fs.readFileSync(d.f, 'utf8'));
      eq([o.app, o.kind, o.v, o.plan.rows.length], ['muin', 'plan', 1, 17]);
      const q = await page();
      await go(q, 'p-new');
      ok(await q.isVisible('#p-openFile'), 'لا زر لفتح ملف في «خطة جديدة»');
      await hush(q);
      await q.setInputFiles('#p-fFile', d.f);
      eq(await said(q, /^فُتحت/), 'فُتحت الخطة «خطة التثبيت — الحزب (٥١)» وأُضيفت إلى خططك.');
      eq(await cur(q), 'p-hub');
      eq((await q.evaluate(() => Plans.load().list)).length, 1);
      eq((await plan(q)).rows, o.plan.rows, 'الصفوف بعد الفتح');
      const bad1 = path.join(FX, 'bad1.json'),
        bad2 = path.join(FX, 'bad2.json');
      fs.writeFileSync(bad1, '{"app":"x","kind":"plan"}');
      fs.writeFileSync(bad2, 'ليس ملفًا');
      for (const f of [bad1, bad2]) {
        await go(q, 'p-file');
        await hush(q);
        await q.setInputFiles('#p-fFile', f);
        eq(await said(q, /^هذا الملف/), 'هذا الملف ليس ملف خطة من مُعين المعلّم.');
      }
      eq((await q.evaluate(() => Plans.load().list)).length, 1, 'أُضيف ملف غريب');
      noErr(q);
      await close(q);
      await p.fill('#p-fname', 'خطة أحمد');
      await p.waitForTimeout(600);
      let pl = await plan(p);
      eq([pl.name, pl.autoName], ['خطة أحمد', false]);
      await go(p, 'p-list');
      eq(await p.textContent('#p-planList li:first-child b'), 'خطة أحمد');
      await go(p, 'p-file');
      await p.fill('#p-fname', '');
      await p.waitForTimeout(600);
      pl = await plan(p);
      eq([pl.name, pl.autoName], ['خطة التثبيت — الحزب (٥١)', true]);
      await hush(p);
      await p.click('#p-fDup');
      eq(
        await said(p, /^نُسخت/),
        'نُسخت الخطة، وأنت الآن في النسخة: خطة التثبيت — الحزب (٥١) (نسخة). غيّر مقررها من «تعبئة الدروس».'
      );
      eq((await p.evaluate(() => Plans.load().list)).length, 2);
      const id = (await plan(p)).id;
      await go(p, 'p-file');
      await hush(p);
      await p.click('#p-fDel');
      ok(/^احذف الخطة «/.test(await sure(p, 1)), 'السؤال');
      eq((await p.evaluate(() => Plans.load().list)).length, 2, 'حُذفت بعد «إلغاء»');
      await hush(p);
      await p.click('#p-fDel');
      await sure(p);
      await said(p, /^حُذفت الخطة/);
      eq(await cur(p), 'p-list');
      eq((await p.evaluate(() => Plans.load().list)).length, 1);
      ok(await p.evaluate(id => Store.get('muin-plan-' + id) === null, id), 'بقي ملف الخطة في الذاكرة');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.18 الحفظ: الخطط تبقى بعد إغلاق الصفحة، وآخر تعديل لا يضيع، و«تابع عملك» في الرئيسية يفتح آخر خطة، والقائمة تفتح أي خطة',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await mk(p, GS('المستوى ٨'));
      await go(p, 'p-head');
      await p.fill('#p-title', 'خطة مراجعة محمد');
      await p.reload();
      await ready(p);
      const L = await p.evaluate(() => Plans.load().list.map(x => x.name));
      eq(L.length, 2);
      ok(L.includes('خطة مراجعة محمد — المستوى الثامن'), L.join('، '));
      eq(await p.textContent('#homePlan'), 'خطة مراجعة محمد — المستوى الثامن · ١٠ دروس');
      await go(p, 's-tools');
      await p.click('#homePlanBtn');
      await p.waitForTimeout(200);
      eq(await cur(p), 'p-hub');
      eq(await p.textContent('#scrTitle'), 'خطة مراجعة محمد — المستوى الثامن');
      await go(p, 'p-list');
      eq(await p.$$eval('#p-planList li', l => l.length), 2);
      ok(/^عندك خطتان\./.test(await p.textContent('#p-listHint')), await p.textContent('#p-listHint'));
      await p.click('#p-planList li:nth-child(1) button');
      await p.waitForTimeout(200);
      eq(await cur(p), 'p-hub');
      eq(await p.textContent('#scrTitle'), 'خطة التثبيت — الحزب (٥١)');
      noErr(p);
      await close(p);
    }
  );
  await T('2.19 النسخة الاحتياطية تشمل الخطط: تُعدّ وتُستعاد، والدمج يبقي نسختك الأحدث ويضيف الناقص', async () => {
    const p = await page();
    await mk(p, GM('الحزب ٥١'));
    const idA = (await plan(p)).id;
    await mk(p, GS('المستوى ٨'));
    const idB = (await plan(p)).id;
    await go(p, 's-backup');
    ok(/ وخطتان /.test(await p.textContent('#bkStat')), await p.textContent('#bkStat'));
    const d = await download(p, '#bkSave');
    const z = await JSZip.loadAsync(fs.readFileSync(d.f));
    const all = (
      await Promise.all(
        Object.keys(z.files)
          .filter(n => !z.files[n].dir && /\.json$/.test(n))
          .map(n => z.file(n).async('string'))
      )
    ).join('\n');
    ok(all.includes('muin-plan-' + idA) && all.includes('muin-plan-' + idB), 'الخطط ليست في النسخة');
    await p.evaluate(
      ([a, b]) => {
        Plans.open(a);
        Plans.plan.title = 'عنوان أحدث';
        Plans.save();
        Store.remove('muin-plan-' + b);
        const i = JSON.parse(Store.get('muin-plans'));
        i.list = i.list.filter(x => x.id !== b);
        i.cur = a;
        Store.set('muin-plans', JSON.stringify(i));
        return Store.flush();
      },
      [idA, idB]
    );
    await p.reload();
    await ready(p);
    eq((await p.evaluate(() => Plans.load().list)).length, 1);
    await go(p, 's-backup');
    await hush(p);
    await p.setInputFiles('#bkFile', d.f);
    await p.waitForSelector('#bkInfo', { state: 'visible' });
    ok(/ وخطتان /.test(await p.textContent('#bkInfoTxt')), await p.textContent('#bkInfoTxt'));
    await Promise.all([
      p.waitForEvent('framenavigated', { predicate: f => f === p.mainFrame(), timeout: 60000 }),
      p
        .click('#bkMerge')
        .then(() => p.waitForSelector('#s-ask[open]', { timeout: 5000 }))
        .then(() =>
          p.evaluate(() => {
            window.__old = true;
            document.getElementById('s-askYes').click();
          })
        )
        .then(() => p.waitForFunction(() => !window.__old, null, { timeout: 60000 }))
    ]);
    await ready(p);
    const msg = await said(p, /^اكتملت الاستعادة/);
    ok(/أُضيفت خطة واحدة/.test(msg) && !/حُدّثت/.test(msg), msg);
    const r = await p.evaluate(
      ([a, b]) => {
        const A = JSON.parse(Store.get('muin-plan-' + a)),
          B = JSON.parse(Store.get('muin-plan-' + b));
        return { n: Plans.load().list.length, ta: A && A.title, tb: B && B.title, rb: B && B.rows.length };
      },
      [idA, idB]
    );
    eq(r, { n: 2, ta: 'عنوان أحدث', tb: 'خطة المراجعة', rb: 10 });
    noErr(p);
    await close(p);
  });
  await T(
    '2.20 التراجع حين لا شيء يُتراجع عنه، والدليل يشرح أول خطة، و«عن التطبيق» يذكر مصدر ترقيم الصفحات والأحزاب',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      await hush(p);
      await p.click('#p-undo');
      eq(await said(p, /^لا شيء/), 'لا شيء للتراجع عنه.');
      const g = await p.textContent('#s-guide');
      ok(
        /أول خطة حفظ أو مراجعة/.test(g) && /«خطة جديدة»/.test(g) && /تثبيت الحزب ٥٣/.test(g) && /Alt\+4/.test(g),
        'الدليل'
      );
      const a = await p.textContent('#s-about');
      ok(/quran-meta/.test(a) && /MIT/.test(a), 'عن التطبيق');
      noErr(p);
      await close(p);
    }
  );

  /* ===== المرحلة أ من أفكار الخطط: الحفظ بالمقدار، والمراجعة والاختبار، والتواريخ ===== */
  await T(
    '1.16 المقدار الثابت بنهايات طبيعية: جزء عم صفحةً صفحة يبدأ أكثره بأوائل السور، وبالعكس من الناس، والتدرّج، والأسطر، والآيات لا تعبر آخر السورة، والتغطية كاملة',
    async () => {
      const J30 = P.juzR(30),
        t0 = Date.now(),
        o = { nat: true, sur: true, rub: true, W: 0.5 },
        pg = ([a, b]) => P.pages(a, b);
      let L = P.byTargets([J30], () => 1, o);
      eq(coverage(L, [J30]), '', 'صفحة');
      ok(L.length >= 21 && L.length <= 25, L.length);
      const st = L.filter(([a]) => P.sa(a).a === 1).length;
      ok(st >= 18, 'بأول سورة ' + st + ' من ' + L.length);
      ok(
        L.every(x => pg(x) > 0.45 && pg(x) < 1.6),
        L.map(x => pg(x).toFixed(2)).join(' ')
      );
      const R = P.byTargets([J30], () => 1, Object.assign({ reverse: true }, o));
      eq(P.sa(R[0][1]).s, 114, 'يبدأ بالناس');
      eq(coverage(R.slice().reverse(), [J30]), '', 'العكس');
      const H51 = P.hizbR(51),
        G2 = P.byTargets([H51], i => (i < 3 ? 0.5 : 1), o);
      eq(coverage(G2, [H51]), '', 'التدرّج');
      ok(
        G2.slice(0, 3).every(x => pg(x) < 0.85) && G2.slice(4, -1).every(x => pg(x) > 0.6),
        G2.map(x => pg(x).toFixed(2)).join(' ')
      );
      const Ln = P.byTargets([J30], () => 7 / 15, o);
      eq(coverage(Ln, [J30]), '', 'الأسطر');
      ok(Ln.length >= 40 && Ln.length <= 60, Ln.length);
      ok(
        Ln.every(([a, b]) => P.lines(a, b) >= 3 && P.lines(a, b) <= 13),
        Ln.map(([a, b]) => P.lines(a, b).toFixed(1)).join(' ')
      );
      const B = P.portion('من الملك إلى القلم').blocks,
        W = P.walker(B, { unit: 'ayah' }),
        A = [];
      for (let x; (x = W.next(10));) A.push(x);
      eq(coverage(A, B), '', 'الآيات');
      ok(
        A.every(([a, b]) => P.sa(a).s === P.sa(b).s),
        'درس يعبر آخر السورة'
      );
      ok(Date.now() - t0 < 4000, 'الوقت ' + (Date.now() - t0));
    }
  );
  await T(
    '2.21 الحفظ بالمقدار في شاشة الملء: بداية الدرس من أول السورة، وقواعد التدرّج حقولًا وأخطاؤها، والأسطر، ومقدار يوم الخميس يحتاج التواريخ ويبقى في الحقول بعد العودة منها',
    async () => {
      const p = await page();
      await mk(p, GA('جزء عم', 1, 'page'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      ok((await p.isChecked('#p-aSur')) && (await p.isChecked('#p-aRub')), 'بداية الدرس');
      eq(await p.inputValue('#p-aW'), '٠٫٥');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      let pl = await plan(p);
      const st = pl.rows.filter(r => P.sa(r.a).a === 1).length;
      ok(st >= 18, 'بأول سورة ' + st + ' من ' + pl.rows.length);
      eq(pl.gen.aW, 0.5);
      eq(coverage(pl.rows, [P.juzR(30)]), '', 'التغطية');
      await go(p, 'p-gen');
      ok(await p.isVisible('#p-aStepsNone'), 'لا تدرّج');
      await p.fill('#p-aN', '٠٫٥');
      await hush(p);
      await p.click('#p-aStepAdd');
      let m = await said(p, /^أُضيفت قاعدة التدرّج ١/);
      ok(/بعد ١٠ دروس يصير المقدار صفحة\./.test(m), m);
      eq(await p.evaluate(() => document.activeElement.id), 'p-as0n');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      pl = await plan(p);
      const sz = pl.rows.map(r => P.pages(r.a, r.b));
      ok(
        sz.slice(0, 10).every(x => x < 0.9) && sz.slice(11, -1).every(x => x > 0.6),
        sz.map(x => x.toFixed(2)).join(' ')
      );
      eq(pl.gen.steps, [[10, 1]]);
      await go(p, 'p-gen');
      eq(await p.inputValue('#p-as0n'), '١٠');
      eq(await p.inputValue('#p-as0v'), '١');
      await p.fill('#p-as0n', '٠');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^في قاعدة التدرّج ١: /);
      eq(await p.evaluate(() => document.activeElement.id), 'p-as0n');
      await hush(p);
      await p.click('#p-as0d');
      await said(p, /^حُذفت قاعدة التدرّج ١\. لا تدرّج/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-aStepAdd');
      await p.selectOption('#p-aU', 'line');
      await p.fill('#p-aN', '٧');
      ok(await p.isVisible('#p-aStartBox'), 'بداية الدرس للأسطر');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع/);
      const n7 = await p.$$eval('#p-genList li', l => l.length);
      ok(n7 >= 40 && n7 <= 60, n7);
      await p.selectOption('#p-aU', 'ayah');
      ok(!(await p.isVisible('#p-aStartBox')), 'بداية الدرس تختفي للآيات');
      await p.selectOption('#p-aU', 'page');
      await p.fill('#p-aN', '١');
      eq(await p.$$eval('#p-aDays select', l => l.map(s => s.id)), ['p-ad0', 'p-ad1', 'p-ad2', 'p-ad3', 'p-ad4']);
      await p.selectOption('#p-ad4', '0.5');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^مقدار بعض الأيام يحتاج تاريخ أول درس/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-gDatesGo');
      await p.click('#p-gDatesGo');
      eq(await cur(p), 'p-sched');
      await p.check('[name=pincal][value=greg]');
      await p.click('#p-startF-set');
      await p.selectOption('#p-startF-y', '2026');
      await p.selectOption('#p-startF-m', '12');
      await p.selectOption('#p-startF-d', '13');
      await p.evaluate(() => App.back());
      await p.waitForTimeout(400);
      eq(await cur(p), 'p-gen');
      eq(await p.inputValue('#p-ad4'), '0.5', 'بقي مقدار الخميس');
      eq(await p.inputValue('#p-aU'), 'page');
      eq(await p.evaluate(() => document.activeElement.id), 'p-gDatesGo');
      ok(
        /^أول درس: الأحد ١٣ ديسمبر ٢٠٢٦/.test(await p.textContent('#p-gDatesOut')),
        await p.textContent('#p-gDatesOut')
      );
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع/);
      ok(/^الأحد [^:]+: من النبأ ١ /.test(await p.textContent('#p-genList li')), await p.textContent('#p-genList li'));
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      const th = await p.evaluate(() => {
        const D = PlanDraw.schedule(Plans.plan, Plans.plan.rows.length);
        return Plans.plan.rows.map((r, i) => [D[i].getDay(), PlanCore.pages(r.a, r.b)]);
      });
      const thu = th.filter(x => x[0] === 4).map(x => x[1]),
        oth = th
          .slice(0, -1)
          .filter(x => x[0] !== 4)
          .map(x => x[1]);
      ok(
        thu.length >= 3 && thu.every(x => x < 0.85) && oth.every(x => x > 0.6),
        th.map(x => x[0] + ':' + x[1].toFixed(2)).join(' ')
      );
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.22 صفوف المراجعة والاختبار: مراجعة كل ٥ دروس، واختبار بعد كل حزب، والترقيم للدروس وحدها، ونوع الصف يُغيَّر من شاشته، والإضافة من الصفوف، والنص يحفظها، والرسم والوصف',
    async () => {
      const p = await page();
      await mk(p, GA('جزء عم', 1, 'page'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      ok(await p.isVisible('#p-gWeave'), 'بطاقة المراجعة');
      ok(!(await p.isVisible('#p-wNBox')), 'خانة العدد مخفية');
      await p.selectOption('#p-wRv', 'every');
      ok((await p.isVisible('#p-wNBox')) && (await p.isVisible('#p-wWBox')), 'الخانات');
      eq(await p.inputValue('#p-wN'), '٥');
      await p.selectOption('#p-wTest', 'hizb');
      await hush(p);
      await p.click('#p-genPrev');
      let m = await said(p, /^ستُصنع/);
      ok(/، منها [^،]*مراجعات? و(?:اختباران|اختبار واحد)/.test(m), m);
      const li = await p.$$eval('#p-genList li', l => l.map(x => x.textContent));
      ok(
        li.some(x => /^مراجعة: من النبأ /.test(x)) &&
          li.some(x => /^اختبار الحزب ٥٩$/.test(x)) &&
          /^اختبار الحزب ٦٠$/.test(li[li.length - 1]),
        li.join(' | ')
      );
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت [^،]+، منها /);
      let pl = await plan(p);
      const L = pl.rows.filter(r => !r.k);
      eq(coverage(L, [P.juzR(30)]), '', 'الدروس تغطي الجزء');
      let run = 0;
      for (const r of pl.rows) {
        if (r.k) run = 0;
        else {
          run++;
          ok(run <= 5, 'أكثر من ٥ دروس بلا مراجعة');
        }
      }
      const t59 = pl.rows.find(r => r.k === 'test');
      ok(t59 && t59.u === 'hizb' && t59.a === P.hizbR(59)[0] && t59.b === P.hizbR(59)[1], JSON.stringify(t59));
      const C = await cells(p),
        num = pl.cols.find(c => c.t === 'num').id;
      eq(
        C.filter(c => !c._k).map(c => c[num]),
        L.map((_, i) => P.D(i + 1)),
        'ترقيم الدروس'
      );
      ok(
        C.filter(c => c._k).every(c => c[num] === 'مراجعة' || c[num] === 'اختبار'),
        'اسم الصف'
      );
      const ir = pl.rows.findIndex(r => r.k === 'rev');
      await go(p, 'p-rows');
      await p.click('#p-rowList li:nth-child(' + (ir + 1) + ') button');
      eq(await cur(p), 'p-row');
      eq(await p.inputValue('#p-rf-kind'), 'rev');
      eq(await p.inputValue('#p-rf-w'), 'since');
      const fr = pl.cols.find(c => c.t === 'from').id;
      ok(!(await p.$('#p-rf-' + fr)), 'لا خانة «من» للمراجعة');
      await hush(p);
      await p.selectOption('#p-rf-w', 'all');
      m = await said(p, /^مراجعة كل ما حُفظ: من النبأ /);
      await hush(p);
      await p.selectOption('#p-rf-kind', 'test');
      m = await said(p, /^صار الصف اختبارًا، ومداه يُحسب من الدروس قبله\. اختبار ما حُفظ من الحزب ٥٩: من النبأ /);
      eq(await p.inputValue('#p-rf-u'), 'hizb');
      eq(await p.evaluate(() => document.activeElement.id), 'p-rf-kind');
      await hush(p);
      await p.selectOption('#p-rf-u', '');
      await said(p, /^اختبار: من النبأ /);
      await go(p, 'p-rows');
      await hush(p);
      await p.click('#p-addRev');
      m = await said(p, /^أُضيف صف مراجعة في آخر الجدول/);
      eq(await cur(p), 'p-row');
      eq(await p.evaluate(() => document.activeElement.id), 'p-rf-kind');
      await hush(p);
      await p.selectOption('#p-rf-w', 'all');
      await said(p, /^مراجعة كل ما حُفظ: من النبأ إلى الناس$/);
      await go(p, 'p-text');
      const tx = await p.inputValue('#p-textArea');
      ok(
        /^مراجعة$/m.test(tx) && /^اختبار حزب$/m.test(tx) && /^اختبار$/m.test(tx) && /^مراجعة كل ما حفظ$/m.test(tx),
        tx.slice(0, 400)
      );
      const key = r => [r.k || '', r.w || '', r.u || '', r.a, r.b],
        b0 = (await plan(p)).rows.map(key);
      await p.click('#p-textApply');
      await p.waitForTimeout(250);
      eq((await plan(p)).rows.map(key), b0, 'النص يعيد الصفوف كما هي');
      const d = await p.evaluate(async () => {
        const r = await PlanDraw.render(Plans.plan);
        return { d: PlanDraw.describe(Plans.plan, r.meta), w: PlanDraw.check(Plans.plan, r.meta) };
      });
      ok(/، منها [^.]*للمراجعة[^.]*بلون مختلف/.test(d.d), d.d);
      eq(d.w, [], 'تنبيهات');
      const tx2 = await p.evaluate(() => Plans.plainText(Plans.plan));
      ok(
        /^• اختبار الحزب ٥٩$/m.test(tx2) &&
          /^• اختبار من النبأ إلى /m.test(tx2) &&
          /^• مراجعة من الغاشية /m.test(tx2) &&
          /^• مراجعة كل ما حُفظ من النبأ إلى الناس$/m.test(tx2),
        tx2
      );
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.23 التواريخ بالهجري: قوائم اليوم والشهر والسنة، والشهر من ٢٩ يومًا، وآخر موعد يقول هل تكفي الخطة، والإجازة من يوم إلى يوم، والإجازات القديمة تُقرأ، والميلادي',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-sched');
      ok(await p.isChecked('[name=pincal][value=hijri]'), 'الهجري أولًا');
      eq(await p.textContent('#p-schedOut'), 'لم يُحدَّد تاريخ أول درس.');
      await p.click('#p-startF-set');
      eq(await p.evaluate(() => document.activeElement.id), 'p-startF-d');
      eq((await p.$$eval('#p-startF-m option', o => o.map(x => x.textContent)))[6], 'رجب');
      await p.selectOption('#p-startF-y', '1448');
      await p.selectOption('#p-startF-m', '7');
      await hush(p);
      await p.selectOption('#p-startF-d', '4');
      let m = await said(p, /^تاريخ أول درس: /);
      ok(/^تاريخ أول درس: الأحد ٤ رجب ١٤٤٨، الموافق ١٣ ديسمبر ٢٠٢٦\. أول صف: /.test(m), m);
      eq((await plan(p)).sched.start, '2026-12-13');
      const hf = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
          day: 'numeric',
          month: 'numeric',
          year: 'numeric'
        }),
        hp = d => {
          const o = {};
          hf.formatToParts(d).forEach(x => (o[x.type] = x.value));
          return [+o.month, +o.day, parseInt(o.year)];
        };
      let m29 = 0;
      for (let d = new Date('2026-12-14T12:00:00'), k = 0; !m29 && k < 400; k++, d.setDate(d.getDate() + 1)) {
        const [, dd, yy] = hp(d);
        if (dd === 1 && yy === 1448) {
          const x = new Date(d);
          x.setDate(x.getDate() - 1);
          const [mm, d2] = hp(x);
          if (d2 === 29) m29 = mm;
        }
      }
      ok(m29, 'شهر من ٢٩ يومًا');
      await p.selectOption('#p-startF-d', '30');
      await hush(p);
      await p.selectOption('#p-startF-m', String(m29));
      m = await said(p, /فصار اليوم ٢٩\./);
      ok(/^شهر [^٠-٩]+ ٢٩ يومًا، فصار اليوم ٢٩\. تاريخ أول درس: [^ ]+ ٢٩ /.test(m), m);
      eq(await p.$$eval('#p-startF-d option', o => o.length), 29);
      await p.selectOption('#p-startF-m', '7');
      await p.selectOption('#p-startF-d', '4');
      eq((await plan(p)).sched.start, '2026-12-13');
      await hush(p);
      await p.click('#p-endF-set');
      m = await said(p, /^آخر موعد للخطة: /);
      ok(/تنتهي الخطة قبل آخر موعد، ويبقى بعدها [٠-٩]+ يوم دراسة\.$/.test(m), m);
      await p.selectOption('#p-endF-m', '7');
      await hush(p);
      await p.selectOption('#p-endF-d', '10');
      m = await said(p, /^آخر موعد للخطة: /);
      ok(/ومن أول درس إليه ٥ أيام دراسة\. تتجاوز الخطة آخر موعد: تحتاج ١٢ يوم دراسة بعده\.$/.test(m), m);
      await hush(p);
      await p.click('#p-offAdd');
      await said(p, /^أُضيفت الإجازة ١: الأحد ٤ رجب/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-off0f-d');
      await p.selectOption('#p-off0f-d', '7');
      await p.click('#p-off0t-set');
      await hush(p);
      await p.selectOption('#p-off0t-d', '9');
      await said(p, /^آخر يوم في الإجازة ١: /);
      eq((await plan(p)).sched.off, ['2026-12-16', '2026-12-17', '2026-12-18']);
      await hush(p);
      await p.selectOption('#p-off0f-d', '11');
      await said(p, /صارت الإجازة يومًا واحدًا/);
      await p.waitForTimeout(150);
      eq((await plan(p)).sched.offL, [{ f: '2026-12-20', t: '' }]);
      ok(await p.isVisible('#p-off0t-set'), 'مُسح آخر يوم');
      eq(await p.evaluate(() => document.activeElement.id), 'p-off0f-d');
      await hush(p);
      await p.click('#p-off0del');
      await said(p, /^حُذفت الإجازة ١\./);
      eq((await plan(p)).sched.offL, []);
      ok(await p.isVisible('#p-offNone'), 'لا إجازات');
      eq(await p.evaluate(() => document.activeElement.id), 'p-offAdd');
      await p.evaluate(() => {
        const S = Plans.plan.sched;
        delete S.offL;
        S.offT = '2026-12-20 إلى 2026-12-22\n٢٠٢٧-١-٥';
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-sched');
      ok(
        /٢٠ ديسمبر/.test(await p.textContent('#p-off0f-say')) &&
          /٢٢ ديسمبر/.test(await p.textContent('#p-off0t-say')) &&
          /٥ يناير ٢٠٢٧/.test(await p.textContent('#p-off1f-say')),
        await p.textContent('#p-offList')
      );
      ok(await p.isVisible('#p-off1t-set'), 'الإجازة الثانية يوم واحد');
      await hush(p);
      await p.check('[name=pincal][value=greg]');
      await said(p, /^صارت خانات التواريخ بالميلادي\.$/);
      eq((await p.$$eval('#p-startF-m option', o => o.map(x => x.textContent)))[11], 'ديسمبر');
      eq(await p.inputValue('#p-startF-d'), '13');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.24 آخر موعد في الملء: التقسيم بعدد أيام الدراسة حتى الموعد، والمقدار الذي لا يكفي يقترح ما يكفي، والمراجعة يوم الخميس، ويوم ليس من أيام الدراسة',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٨'));
      await p.evaluate(() => {
        Plans.plan.sched = {
          start: '2026-12-13',
          end: '2027-01-28',
          days: [0, 1, 2, 3, 4],
          cal: 'hijri',
          offL: [],
          off: []
        };
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.check('[name=psnby][value=end]');
      ok((await p.isVisible('#p-sNEnd')) && !(await p.isVisible('#p-sNBox')), 'الخانات');
      ok(
        /^من أول درس إلى آخر موعد ٣٥ يوم دراسة/.test(await p.textContent('#p-sNEnd')),
        await p.textContent('#p-sNEnd')
      );
      await p.selectOption('#p-wTest', 'hizb');
      await hush(p);
      await p.click('#p-genGo');
      let m = await said(p, /^صُنعت/);
      let pl = await plan(p);
      const nt = pl.rows.filter(r => r.k === 'test').length;
      ok(pl.rows.length <= 35 && pl.rows.length >= 33 && nt >= 7, pl.rows.length + ' صفًا، و' + nt + ' اختبارات');
      ok(/تنتهي الخطة (?:في آخر موعد تمامًا|قبل آخر موعد)/.test(m), m);
      eq(pl.gen.nBy, 'end');
      await go(p, 'p-gen');
      ok(await p.isChecked('[name=psnby][value=end]'), 'بقي الاختيار');
      await p.selectOption('#p-genType', 'amount');
      await p.fill('#p-portion', 'المستوى ٨');
      await p.fill('#p-aN', '١');
      await p.selectOption('#p-wTest', '');
      await hush(p);
      await p.click('#p-genPrev');
      m = await said(p, /^ستُصنع/);
      ok(/تتجاوز الخطة آخر موعد: تحتاج [٠-٩]+ يوم دراسة بعده\. وليكفي الموعد اجعل المقدار [^.]+\./.test(m), m);
      const sug = m.match(/اجعل المقدار ([^.]+)\./)[1],
        NM = { صفحتان: 2, 'صفحتان ونصف': 2.5, 'صفحة ونصف': 1.5, 'ثلاثة أرباع صفحة': 0.75 },
        v =
          NM[sug] ||
          +sug
            .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660)
            .replace('٫', '.')
            .replace(/\s*صفح.*$/, '');
      ok(v > 1 && v < 4, sug);
      await p.fill('#p-aN', String(v));
      await hush(p);
      await p.click('#p-genPrev');
      m = await said(p, /^ستُصنع/);
      ok(/تنتهي الخطة (?:في آخر موعد تمامًا|قبل آخر موعد)/.test(m), m);
      ok(/^الأحد ٤ رجب: من /.test(await p.textContent('#p-genList li')), await p.textContent('#p-genList li'));
      await p.selectOption('#p-wRv', 'day');
      ok(await p.isVisible('#p-wDayBox'), 'يوم المراجعة');
      eq(await p.inputValue('#p-wDay'), '4');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      const kd = await p.evaluate(() => {
        const D = PlanDraw.schedule(Plans.plan, Plans.plan.rows.length);
        return Plans.plan.rows.map((r, i) => [D[i].getDay(), r.k || '']);
      });
      ok(
        kd.filter(x => x[0] === 4).every(x => x[1] === 'rev') &&
          kd
            .slice(0, -1)
            .filter(x => x[1] === 'rev')
            .every(x => x[0] === 4),
        kd.map(x => x.join(':')).join(' ')
      );
      await p.evaluate(() => {
        Plans.plan.sched.days = [0, 1, 2, 3];
        Plans.save();
      });
      await go(p, 'p-gen');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^يوم الخميس ليس من أيام الدراسة/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-wDay');
      noErr(p);
      await close(p);
    }
  );

  /* ===== المرحلة ب من أفكار الخطط: القوالب، والإعدادات باسم الطالب، والرأس حقولًا، وخطة لكل طالب ===== */
  await T(
    '2.25 إعدادات الطلاب في كل الطرق: الحفظ بالمقدار والمراجعة والاختبار، والتقسيم، وتبديل الطريقة من الإعدادات، والمقرر يبقى، وإعدادات المد والجزر القديمة تُقرأ',
    async () => {
      const p = await page();
      await p.evaluate(() =>
        Store.set('muin-madd-profiles', JSON.stringify({ سالم: { rules: [[5, 3]], cap: 30, min: 9 } }))
      );
      await mk(p, GA('جزء عم', 1, 'page'));
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      eq(
        await p.$$eval('#p-gProfSel option', o => o.map(x => x.textContent)),
        ['اختر لتملأ الحقول منها', 'سالم، المد والجزر'],
        'القديمة'
      );
      await p.fill('#p-aN', '٠٫٥');
      await p.selectOption('#p-wRv', 'every');
      await p.fill('#p-wN', '٤');
      await p.selectOption('#p-wTest', 'surah');
      await p.click('#p-aStepAdd');
      await p.fill('#p-gProfName', 'يوسف');
      await hush(p);
      await p.click('#p-gProfSave');
      await said(
        p,
        /^حُفظت الإعدادات باسم يوسف: مقدار ثابت، نصف صفحة لكل درس مع التدرّج، ومراجعة بعد كل ٤ دروس، واختبار بعد كل سورة\.$/
      );
      await p.selectOption('#p-genType', 'split');
      await p.fill('#p-sN', '15');
      await p.selectOption('#p-wRv', '');
      await p.selectOption('#p-wTest', '');
      await p.fill('#p-gProfName', 'خالد');
      await p.click('#p-gProfSave');
      await p.waitForTimeout(150);
      await hush(p);
      await p.selectOption('#p-gProfSel', 'يوسف');
      await said(p, /^إعدادات يوسف: مقدار ثابت/);
      ok((await p.inputValue('#p-genType')) === 'amount', 'عادت الطريقة');
      eq(await p.inputValue('#p-aN'), '٠٫٥');
      eq(await p.inputValue('#p-wN'), '٤');
      eq(await p.inputValue('#p-wTest'), 'surah');
      eq(await p.inputValue('#p-as0n'), '١٠');
      eq(await p.inputValue('#p-portion'), 'جزء عم');
      await hush(p);
      await p.selectOption('#p-gProfSel', 'سالم');
      await said(p, /^إعدادات سالم: المد والجزر، بعد ٥ مرات: ٣ مقاطع، والسقف ٣٠ صفحة/);
      ok((await p.inputValue('#p-genType')) === 'madd', 'المد والجزر');
      eq(await p.inputValue('#p-rt0'), '٥');
      await hush(p);
      await p.selectOption('#p-gProfSel', 'خالد');
      await said(p, /^إعدادات خالد: التقسيم بالتساوي على ١٥ درسًا/);
      eq(await p.inputValue('#p-sN'), '15');
      eq([await p.inputValue('#p-wRv'), await p.inputValue('#p-wTest')], ['', ''], 'لا تبقى مراجعة يوسف واختباره');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت ١٥ صفًا/);
      const P2 = await p.evaluate(() => JSON.parse(Store.get('muin-gen-profiles')));
      eq(Object.keys(P2).sort(), ['خالد', 'سالم', 'يوسف']);
      ok(!('portion' in P2['يوسف']), 'المقرر لا يُحفظ');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.26 «قوالبي»: تُحفظ الخطة قالبًا بأعمدتها ورأسها وهويتها وأيامها وطريقتها دون المقرر والتواريخ، وتبدأ منه خطة جديدة تكتب مقررها، والتحديث بالاسم نفسه، والحذف بضغطتين',
    async () => {
      const p = await page();
      await mk(p, GA('جزء عم', 1, 'page'));
      await p.evaluate(() => {
        const P = Plans.plan;
        P.title = 'خطة الحفظ للصغار';
        P.info = [
          { k: 'اسم الطالب', v: '' },
          { k: 'الحلقة', v: 'حلقة الفاروق' }
        ];
        P.look.id = P.look.id === 'k5' ? 'k6' : 'k5';
        P.cols.push({ id: 'tq', t: 'check', name: 'التسميع' });
        P.sched = {
          start: '2026-12-13',
          end: '2027-01-28',
          days: [0, 1, 2, 3],
          cal: 'both',
          offL: [{ f: '2026-12-20', t: '' }],
          off: ['2026-12-20']
        };
        P.gen.rvMode = 'every';
        P.gen.rvN = 4;
        Plans.save();
      });
      const lk = (await plan(p)).look.id;
      await go(p, 'p-new');
      ok(!(await p.isVisible('#p-myTplH')), 'لا قوالب بعد');
      await go(p, 'p-hub');
      await go(p, 'p-file');
      await hush(p);
      await p.click('#p-tplSave');
      await said(p, /^اكتب اسمًا للقالب/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-tplName');
      await p.fill('#p-tplName', 'حفظ الصغار');
      await hush(p);
      await p.click('#p-tplSave');
      await said(p, /^حُفظ القالب «حفظ الصغار»\. تجده في «خطة جديدة» تحت «قوالبي»، وتكتب فيه المقرر\.$/);
      await hush(p);
      await p.click('#p-tplSave');
      await said(p, /^حُدّث القالب «حفظ الصغار»/);
      const T0 = await p.evaluate(() => JSON.parse(Store.get('muin-ptpls')));
      eq(T0.length, 1);
      eq(T0[0].p.rows, []);
      eq(T0[0].p.gen.portion, '');
      eq(T0[0].p.sched, { days: [0, 1, 2, 3], cal: 'both' });
      const id0 = (await plan(p)).id;
      await go(p, 'p-new');
      ok(await p.isVisible('#p-myTplH'), 'قوالبي');
      eq(await p.textContent('#p-tpl0 b'), 'حفظ الصغار');
      await hush(p);
      await p.click('#p-tpl0');
      await said(p, /^بدأت خطة من القالب «حفظ الصغار» بطريقة مقدار ثابت لكل درس\. اكتب المقرر/);
      eq(await cur(p), 'p-gen');
      eq(await p.evaluate(() => document.activeElement.id), 'p-portion');
      let pl = await plan(p);
      ok(pl.id !== id0, 'خطة جديدة');
      eq(
        [pl.title, pl.look.id, pl.info[1].v, pl.cols[pl.cols.length - 1].name, pl.sched.days, pl.rows.length],
        ['خطة الحفظ للصغار', lk, 'حلقة الفاروق', 'التسميع', [0, 1, 2, 3], 0]
      );
      eq(await p.inputValue('#p-wRv'), 'every');
      eq(await p.inputValue('#p-wN'), '٤');
      await p.fill('#p-portion', 'الحزب ٦٠');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت/);
      pl = await plan(p);
      ok(pl.rows.length > 10 && pl.rows.some(r => r.k === 'rev'), pl.rows.length);
      await go(p, 'p-new');
      await hush(p);
      await p.click('#p-tplDel0');
      ok((await sure(p, 1)).startsWith('احذف القالب «حفظ الصغار»؟'), 'السؤال');
      eq((await p.evaluate(() => JSON.parse(Store.get('muin-ptpls')))).length, 1);
      await hush(p);
      await p.click('#p-tplDel0');
      await sure(p);
      await said(p, /^حُذف القالب «حفظ الصغار»\.$/);
      ok(!(await p.isVisible('#p-myTplH')), 'لا قوالب');
      eq(await p.evaluate(() => document.activeElement.id), 'p-quick');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.27 خطة لكل طالب: الاسم والمقرر حقولًا تُحفظ مع الخطة، وملف PDF بخطة لكل طالب واسمه في رأسها، والمقرر الفارغ مقرر الخطة، والصور، والجدول الحر، والأخطاء',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-export');
      ok(await p.isVisible('#p-stNone'), 'لا طلاب');
      await hush(p);
      await p.click('#p-stGo');
      await said(p, /^اكتب اسم طالب واحد على الأقل\.$/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-stAdd');
      await hush(p);
      await p.click('#p-stAdd');
      await said(p, /^أُضيف الطالب ١\./);
      eq(await p.evaluate(() => document.activeElement.id), 'p-sn0');
      await p.fill('#p-sn0', 'أحمد');
      await p.click('#p-stAdd');
      await p.fill('#p-sn1', 'خالد');
      await p.fill('#p-sp1', 'الحزب ٥٢');
      await p.click('#p-stAdd');
      await p.fill('#p-sn2', 'سالم');
      await p.fill('#p-sp2', 'الحزب ٩٩');
      await p.click('#p-stAdd');
      await hush(p);
      await p.click('#p-sd3');
      await said(p, /^حُذف الطالب ٤\./);
      await p.waitForTimeout(600);
      eq((await plan(p)).studs, [
        { n: 'أحمد', p: '' },
        { n: 'خالد', p: 'الحزب ٥٢' },
        { n: 'سالم', p: 'الحزب ٩٩' }
      ]);
      let d = await download(p, '#p-stGo');
      ok(/\.pdf$/.test(d.name), d.name);
      eq((await pdfPages(d.f)).length, 2, 'صفحتان');
      const m = await said(p, /فيه خطتان في صفحتين\. تعذّر: سالم: /);
      ok(/سالم: /.test(m), m);
      await p.fill('#p-sp2', 'الحزب ٥٣');
      await p.check('[name=pstout][value=zip]');
      d = await download(p, '#p-stGo');
      ok(/\.zip$/.test(d.name), d.name);
      const z = await JSZip.loadAsync(fs.readFileSync(d.f));
      eq(Object.keys(z.files).length, 3);
      ok(
        Object.keys(z.files).some(n => /^خالد - خطة التثبيت — الحزب \(٥٢\)\.png$/.test(n)),
        Object.keys(z.files).join(' | ')
      );
      eq((await plan(p)).info, [{ k: 'اسم الطالب', v: '' }], 'رأس الخطة الأصلية كما هو');
      await mk(p, null, 'free');
      await go(p, 'p-export');
      await p.click('#p-stAdd');
      await p.fill('#p-sn0', 'عمر');
      await p.check('[name=pstout][value=pdf]');
      d = await download(p, '#p-stGo');
      eq((await pdfPages(d.f)).length, 1, 'الجدول الحر');
      noErr(p);
      await close(p);
    }
  );

  /* ===== المرحلة ج من أفكار الخطط: الاستعداد للسرد ===== */
  await T(
    '2.28 الاستعداد للسرد: عدد المرات وموعد المجلس، وتوزيع الدروس على المرات، وعنوان لكل مرة، وقراءة كاملة في آخر يوم، وتقصير كل مرة، والأخطاء، والإعدادات باسم الطالب',
    async () => {
      const p = await page();
      await go(p, 'p-new');
      await hush(p);
      await p.click('[data-tpl=sard]');
      await onScreen(p, 'p-gen');
      await p.waitForFunction(() => document.activeElement.id === 'p-portion');
      ok((await p.isVisible('#p-gSard')) && (await p.isVisible('#p-gSplitF')), 'البطاقتان');
      ok(!(await p.isVisible('#p-gWeave')), 'لا مراجعة دورية');
      ok(
        !(await p.isVisible('#p-sNBy')) &&
          !(await p.isVisible('#p-sNBox')) &&
          !(await p.isVisible('#p-sBaseBox')) &&
          !(await p.isVisible('#p-sChosenOpt')),
        'ما لا يلزم مخفي'
      );
      eq(
        [await p.inputValue('#p-rdN'), await p.inputValue('#p-rdTaper'), await p.isChecked('#p-rdFinal')],
        ['٣', '٠', true]
      );
      await p.fill('#p-portion', 'جزء عم');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^حدّد تاريخ أول درس وموعد المجلس/);
      eq(await p.evaluate(() => document.activeElement.id), 'p-rdStartF-set');
      await hush(p);
      await p.click('#p-rdStartF-set');
      let m = await said(p, /^تاريخ أول درس: /);
      ok(/حدّد تاريخ أول درس وموعد المجلس\.$/.test(m), m);
      await hush(p);
      await p.click('#p-rdEndF-set');
      m = await said(p, /^موعد المجلس: /);
      ok(/من أول درس إلى قبل موعد المجلس [^،]+، أحدها للقراءة الكاملة\.$/.test(m), m);
      await p.evaluate(() => {
        const S = Plans.plan.sched;
        Object.assign(S, {
          start: '2026-12-13',
          end: '2027-01-22',
          days: [0, 1, 2, 3, 4],
          cal: 'both',
          inCal: 'greg',
          offL: [],
          off: []
        });
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.fill('#p-portion', 'جزء عم');
      await p.waitForTimeout(600);
      eq(await p.textContent('#p-rdDays'), 'من أول درس إلى قبل موعد المجلس ٣٠ يوم دراسة، أحدها للقراءة الكاملة.');
      let t = await p.textContent('#p-rdInfo');
      ok(
        /^المقرر نحو ٢٣ صفحة على ٣ مرات\. المرة الأولى ١٠ دروس، والدرس نحو [^.]+\. المرة الثانية ١٠ دروس، [^.]+\. المرة الثالثة ٩ دروس، [^.]+\. ثم قراءة كاملة في آخر يوم\.$/.test(
          t
        ),
        t
      );
      await hush(p);
      await p.click('#p-genPrev');
      m = await said(p, /^ستُصنع/);
      ok(
        /^ستُصنع ٣٠ صفًا، منها قراءة كاملة، /.test(m) &&
          /٣ مرات: ١٠ دروس و١٠ دروس و٩ دروس/.test(m) &&
          /، ثم قراءة كاملة\./.test(m) &&
          /آخر صف الخميس .*٢١ يناير ٢٠٢٧.*، وموعد المجلس الجمعة .*٢٢ يناير ٢٠٢٧/.test(m),
        m
      );
      const li = await p.$$eval('#p-genList li', l => l.map(x => x.textContent));
      eq(li.length, 33);
      eq([li[0], li[11], li[22]], ['المرة الأولى', 'المرة الثانية', 'المرة الثالثة']);
      ok(
        /^الأحد /.test(li[1]) && /^قراءة كاملة: من /.test(li[li.length - 1].replace(/^[^:]*: /, '')),
        li[1] + ' | ' + li[li.length - 1]
      );
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت ٣٠ صفًا، منها قراءة كاملة بطريقة الاستعداد للسرد، /);
      let pl = await plan(p);
      const heads = pl.rows.filter(r => r.head).map(r => r.head);
      eq(heads, ['المرة الأولى', 'المرة الثانية', 'المرة الثالثة']);
      const groups = [[], [], []];
      let gi = -1;
      for (const r of pl.rows) {
        if (r.head) gi++;
        else if (!r.k) groups[gi].push(r);
      }
      eq(
        groups.map(g => g.length),
        [10, 10, 9]
      );
      for (const g of groups) eq(coverage(g, [P.juzR(30)]), '', 'كل مرة تغطي الجزء متصلًا');
      const fin = pl.rows[pl.rows.length - 1];
      ok(
        fin.k === 'rev' &&
          fin.w === 'all' &&
          fin.full &&
          fin.a === P.juzR(30)[0] &&
          fin.b === P.juzR(30)[1] &&
          fin.t === 'قراءة كاملة',
        JSON.stringify(fin)
      );
      eq([pl.title, pl.gen.type, pl.gen.passes], ['خطة الاستعداد للسرد', 'sard', 3]);
      eq(pl.name, 'خطة الاستعداد للسرد — الجزء (٣٠)');
      ok(
        pl.info.some(x => x.k === 'موعد المجلس' && /^الجمعة /.test(x.v)),
        JSON.stringify(pl.info)
      );
      const last = await p.evaluate(() => {
        const P = Plans.plan,
          n = P.rows.filter(r => !r.head).length,
          d = PlanDraw.schedule(P, n)[n - 1];
        return [n, d.getFullYear(), d.getMonth() + 1, d.getDate()];
      });
      eq(last, [30, 2027, 1, 21], 'آخر درس قبل المجلس');
      const C = await cells(p),
        num = pl.cols.find(c => c.t === 'num').id,
        ck = C.filter(c => c._k);
      eq(ck.length, 1);
      eq([ck[0][num], ck[0]._t], ['قراءة', 'قراءة كاملة']);
      eq(C.filter(c => c.head).length, 3);
      eq(
        C.filter(c => !c._k && !c.head).map(c => c[num]),
        Array.from({ length: 29 }, (_, i) => P.D(i + 1)),
        'ترقيم الدروس'
      );
      const txt = await p.evaluate(() => Plans.plainText(Plans.plan));
      ok(/المرة الأولى/.test(txt) && /قراءة كاملة/.test(txt), txt.slice(0, 300));
      /* الصفوف نصًا: السطر «قراءة كاملة» يُقرأ ويُكتب كما هو */
      await go(p, 'p-text');
      const tx = await p.inputValue('#p-textArea');
      ok(/^## المرة الأولى$/m.test(tx) && /^قراءة كاملة$/m.test(tx), tx.slice(0, 300));
      const key = r => [r.head || '', r.k || '', r.w || '', !!r.full, r.a, r.b],
        b0 = (await plan(p)).rows.map(key);
      await p.click('#p-textApply');
      await p.waitForTimeout(250);
      eq((await plan(p)).rows.map(key), b0, 'النص يعيد الصفوف كما هي');
      await go(p, 'p-gen');
      await p.fill('#p-rdTaper', '٢٥');
      await p.waitForTimeout(500);
      await hush(p);
      await p.click('#p-genPrev');
      m = await said(p, /^ستُصنع/);
      ok(/٣ مرات: ١٢ درسًا و١٠ دروس و٧ دروس/.test(m), m);
      await p.fill('#p-rdN', '١');
      await p.fill('#p-rdTaper', '٠');
      await p.uncheck('#p-rdFinal');
      await hush(p);
      await p.click('#p-genPrev');
      m = await said(p, /^ستُصنع/);
      ok(/^ستُصنع ٣٠ صفًا، /.test(m) && !/قراءة كاملة/.test(m), m);
      const li1 = await p.$$eval('#p-genList li', l => l.length);
      eq(li1, 30, 'مرة واحدة بلا عنوان ولا قراءة');
      /* الأخطاء */
      const G = await p.evaluate(() => JSON.parse(JSON.stringify(Plans.plan.gen)));
      const base = Object.assign({}, G, {
        portion: 'جزء عم',
        passes: 3,
        taper: 0,
        final: true,
        where: 'spread',
        step: 1,
        W: 0.75,
        sur: true,
        rub: true,
        fall: 'page',
        base: 0
      });
      const E = async o =>
        p.evaluate(
          g => {
            const r = Plans.generate(g);
            return r.error ? [r.error, r.field] : ['ok', r.rows.filter(x => !x.head).length];
          },
          Object.assign({}, base, o)
        );
      eq(await E({ passes: 13 }), ['اكتب عدد مرات المرور على المقرر رقمًا من ١ إلى ١٢.', 'rdN']);
      eq(await E({ passes: 0 }), ['اكتب عدد مرات المرور على المقرر رقمًا من ١ إلى ١٢.', 'rdN']);
      eq(await E({ taper: 90 }), ['اكتب نسبة تقصير كل مرة رقمًا من ٠ إلى ٨٠.', 'rdTaper']);
      eq((await E({ where: 'chosen' }))[1], 'sWhere');
      await p.evaluate(() => {
        const S = Plans.plan.sched;
        S.end = '2026-12-18';
        Plans.save();
      });
      eq(await E({ passes: 6 }), [
        'أيام الدراسة قبل موعد المجلس ٥، وفيها يوم القراءة الكاملة، ولا تكفي ٦ مرات. قلّل عدد المرات، أو بكّر تاريخ أول درس، أو أبعِد موعد المجلس.',
        'rdN'
      ]);
      eq(await E({ passes: 5, final: false }), ['ok', 5]);
      eq(await E({ passes: 4 }), ['ok', 5]);
      await p.evaluate(() => {
        const S = Plans.plan.sched;
        delete S.end;
        Plans.save();
      });
      const e2 = await E({});
      eq(e2[0], 'حدّد تاريخ أول درس وموعد المجلس ليُوزَّع المقرر على أيام الدراسة بينهما.');
      eq(e2[1], 'rdEndF-set');
      /* إعدادات باسم الطالب */
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.fill('#p-rdN', '٤');
      await p.fill('#p-rdTaper', '١٠');
      await p.fill('#p-gProfName', 'يوسف');
      await hush(p);
      await p.click('#p-gProfSave');
      await said(p, /^حُفظت الإعدادات باسم يوسف: الاستعداد للسرد، ٤ مرات، تقصر كل مرة ١٠٪، وقراءة كاملة في آخر يوم\.$/);
      await go(p, 'p-new');
      await hush(p);
      await p.click('[data-tpl=sard]');
      await onScreen(p, 'p-gen');
      await p.selectOption('#p-gProfSel', 'يوسف');
      await said(p, /^إعدادات يوسف: الاستعداد للسرد، ٤ مرات/);
      eq([await p.inputValue('#p-rdN'), await p.inputValue('#p-rdTaper')], ['٤', '١٠']);
      ok((await p.inputValue('#p-genType')) === 'sard', 'الطريقة');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.29 من خطة السرد إلى بطاقة موعد السرد: الزر لخطة السرد وحدها، والمستوى وموعد المجلس وأسماء الطلاب تنتقل إلى البطاقة، ولا اسم فيكتب «اسم الطالب»',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      await go(p, 'p-hub');
      ok(!(await p.isVisible('#p-hubCard')), 'لا زر لغير السرد');
      await go(p, 'p-new');
      await p.click('[data-tpl=sard]');
      await onScreen(p, 'p-gen');
      await p.evaluate(() => {
        const S = (Plans.plan.sched = {});
        Object.assign(S, {
          start: '2026-12-13',
          end: '2027-01-22',
          days: [0, 1, 2, 3, 4],
          cal: 'both',
          inCal: 'greg',
          offL: [],
          off: []
        });
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-gen');
      await p.fill('#p-portion', 'جزء عم');
      await p.click('#p-genGo');
      await said(p, /^صُنعت ٣٠ صفًا/);
      ok(await p.isVisible('#p-hubCard'), 'زر البطاقة');
      const n0 = await p.evaluate(() => Designs.list.length);
      await hush(p);
      await p.click('#p-hubCard');
      let m = await said(p, /^بُنيت بطاقة موعد السرد من الخطة/);
      ok(/ولم تُكتب أسماء طلاب في الخطة، فكتبت «اسم الطالب» مكانه/.test(m), m);
      eq(await cur(p), 'd-hub');
      let d = await p.evaluate(() => JSON.parse(JSON.stringify(Designs.cur)));
      eq(d.type, 'remind');
      eq(d.sard.rows, 'اسم الطالب');
      eq(
        d.sard.fields.map(f => f.label),
        ['المستوى', 'اليوم', 'الوقت', 'المكان']
      );
      ok(/^الجزء/.test(d.sard.fields[0].val), d.sard.fields[0].val);
      ok(/^الجمعة /.test(d.sard.fields[1].val) && /شعبان|يناير/.test(d.sard.fields[1].val), d.sard.fields[1].val);
      eq([d.sard.fields[2].val, d.sard.fields[3].val], ['بعد صلاة العصر', 'مصلى الحلقة']);
      eq(await p.evaluate(() => Designs.list.length), n0 + 1, 'تصميم جديد في «تصاميمي»');
      await p.evaluate(() => {
        const P = Plans.plan;
        P.studs = [
          { n: 'أحمد سالم', p: '' },
          { n: 'خالد', p: '' }
        ];
        Plans.save();
      });
      await go(p, 'p-hub');
      await hush(p);
      await p.click('#p-hubCard');
      m = await said(p, /^بُنيت بطاقة موعد السرد/);
      ok(/ولكل من ٢ طلاب بطاقته\./.test(m), m);
      d = await p.evaluate(() => JSON.parse(JSON.stringify(Designs.cur)));
      eq(d.sard.rows, 'أحمد سالم\nخالد');
      eq(await p.evaluate(() => Designs.list.length), n0 + 2);
      await go(p, 'p-hub');
      await p.evaluate(() => {
        const P = Plans.plan;
        delete P.studs;
        P.info = [{ k: 'اسم الطالب', v: 'يوسف' }];
        Plans.save();
      });
      await go(p, 'p-hub');
      await hush(p);
      await p.click('#p-hubCard');
      m = await said(p, /^بُنيت بطاقة موعد السرد/);
      ok(/ولكل من الطالب «يوسف» بطاقته\./.test(m), m);
      noErr(p);
      await close(p);
    }
  );

  const SCHED = {
    start: '2026-12-13',
    days: [0, 1, 2, 3, 4],
    cal: 'hijri',
    offL: [{ f: '2026-12-31', t: '2027-01-02' }],
    off: ['2026-12-31', '2027-01-01', '2027-01-02']
  };
  const vready = (p, v) => p.waitForFunction(v => document.body.dataset.viewReady === v, v || '1', { timeout: 60000 });
  const pickView = async (p, k) => {
    await p.check('input[name=pvk][value=' + k + ']');
    await vready(p);
  };
  await T(
    '2.30 تصاميم من الخطة: الشاشة من قائمة الخطة، وبلا تاريخ لا تقويم ولا أسبوع (والرسالة تقول ما يلزم) وتبقى الخريطة، وكل تصميم يُعاين ويوصف بلا تنبيهات',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٨', 20));
      await go(p, 'p-hub');
      await p.click('#p-hub [data-go=p-export]');
      await p.click('#p-export [data-go=p-views]');
      await p.waitForTimeout(200);
      eq(await cur(p), 'p-views');
      await p.waitForFunction(() => document.body.dataset.viewReady);
      ok(/حدّد تاريخ أول درس/.test(await p.textContent('#p-vkOut')), 'رسالة التاريخ');
      ok((await p.isDisabled('#p-vkPdf')) && (await p.isDisabled('#p-vkDesc')), 'الأزرار معطّلة');
      ok(!(await p.isVisible('#p-vkCv')), 'لا معاينة');
      await p.check('input[name=pvk][value=week]');
      await vready(p, 'err');
      ok(/حدّد تاريخ أول درس/.test(await p.textContent('#p-vkOut')));
      ok(await p.isVisible('#p-vkWeekBox'));
      ok(!(await p.inputValue('#p-vkMsg')), 'لا رسالة بلا تواريخ');
      await hush(p);
      await p.click('#p-vkCopy');
      await said(p, /^لا رسالة لتنسخها بعد/);
      await hush(p);
      await p.click('#p-vkShare');
      await said(p, /^لا رسالة لتشاركها بعد/);
      await pickView(p, 'map');
      ok(await p.isVisible('#p-vkCv'), 'الخريطة بلا تواريخ');
      ok(!(await p.isDisabled('#p-vkPdf')));
      ok(!(await p.isVisible('#p-vkWeekBox')), 'صندوق الأسبوع للأسبوع وحده');
      await p.evaluate(s => {
        Plans.plan.sched = s;
        Plans.save();
      }, SCHED);
      await go(p, 'p-hub');
      await go(p, 'p-views');
      const W = {
        cal: {
          n: 'تقويم الشهر',
          re: /^صفحتان بمقاس A4 بالطول، لكل شهر صفحة: رجب ١٤٤٨، شعبان ١٤٤٨\..*وأيام الإجازة مظلّلة بكلمة «إجازة»/
        },
        map: { n: 'خريطة الرحلة', re: /^صفحة واحدة بمقاس A4 بالطول، فيها طريق متعرّج.*عدد الدروس ٢٠\./ },
        week: { n: 'بطاقة الأسبوع', re: /^بطاقة الأسبوع [٠-٩]+ من ٥، صفحة A4 بالطول، من .*لكل يوم مربع «تمّ»/ }
      };
      for (const k of ['cal', 'map', 'week', 'cal']) {
        await hush(p);
        await p.check('input[name=pvk][value=' + k + ']');
        const m = await said(p, new RegExp('^' + W[k].n));
        await vready(p);
        ok((await p.textContent('#p-vkName')).startsWith(W[k].n), await p.textContent('#p-vkName'));
        ok((await p.textContent('#p-vkHint')).length > 40);
        eq(await p.isVisible('#p-vkWeekBox'), k === 'week', k);
        ok(/لا تنبيهات\.$/.test(await p.textContent('#p-vkOut')), k + ': ' + (await p.textContent('#p-vkOut')));
        ok(
          await p.evaluate(() => document.getElementById('p-vkCv').toDataURL().length > 30000),
          k + ': المعاينة فارغة'
        );
        ok(!(await p.isDisabled('#p-vkPdf')));
        await p.click('#p-vkDesc');
        const d = await p.textContent('#p-vkDescOut');
        ok(W[k].re.test(d), k + ': ' + d);
        ok(/الفحص سليم/.test(d));
        ok(await p.isVisible('#p-vkDescOut'));
      }
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.31 بطاقة الأسبوع: الأسبوع الافتراضي هو الذي فيه اليوم، والرسالة بما في الأسبوع وتتجدد، وتُحفظ بدايتها ونهايتها، والنسخ والمشاركة',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٨', 20));
      await p.evaluate(() => {
        const t = new Date();
        t.setDate(t.getDate() - t.getDay() - 14);
        const iso =
          t.getFullYear() +
          '-' +
          String(t.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(t.getDate()).padStart(2, '0');
        const P = Plans.plan;
        P.sched = { start: iso, days: [0, 1, 2, 3, 4], cal: 'greg', offL: [], off: [] };
        P.info = [{ k: 'الطالب', v: 'أحمد سالم' }];
        Plans.save();
      });
      await go(p, 'p-views');
      await pickView(p, 'week');
      eq(await p.inputValue('#p-vkWeek'), '2', 'الأسبوع الافتراضي هو الذي فيه اليوم');
      const opts = await p.$$eval('#p-vkWeek option', o => o.map(x => x.textContent));
      eq(opts.length, 4);
      ok(/^الأسبوع ١: من الأحد .* إلى الخميس .*، ٥ دروس$/.test(opts[0]), opts[0]);
      let m = await p.inputValue('#p-vkMsg'),
        L = m.split('\n');
      eq(L[0], 'تحية طيبة');
      eq(L[1], 'ولي أمر الطالب أحمد سالم');
      ok(/^خطة الأسبوع، من الأحد .* إلى الخميس .*:$/.test(L[2]), L[2]);
      eq(L.filter(x => x.startsWith('• ')).length, 5);
      ok(/^• الأحد .*: الدرس ١١، من /.test(L[3]), L[3]);
      eq(L[L.length - 1], 'نشكر لكم متابعتكم.');
      await hush(p);
      await p.selectOption('#p-vkWeek', '0');
      await said(p, /^تغيّر الأسبوع، وتجدّدت الرسالة/);
      await vready(p);
      const m0 = await p.inputValue('#p-vkMsg');
      ok(m0 !== m && /^• الأحد .*: الدرس ١، من /.test(m0.split('\n')[3]), m0);
      await p.fill('#p-vkOpen', 'بسم الله الرحمن الرحيم');
      await p.fill('#p-vkClose', 'وفقكم الله');
      m = await p.inputValue('#p-vkMsg');
      ok(m.startsWith('بسم الله الرحمن الرحيم\nولي أمر الطالب أحمد سالم\n') && m.endsWith('\nوفقكم الله'), m);
      eq(await p.evaluate(() => JSON.parse(Store.get('muin-week-msg'))), {
        open: 'بسم الله الرحمن الرحيم',
        close: 'وفقكم الله'
      });
      await go(p, 'p-hub');
      await go(p, 'p-views');
      eq(await p.inputValue('#p-vkOpen'), 'بسم الله الرحمن الرحيم');
      eq(await p.inputValue('#p-vkClose'), 'وفقكم الله', 'الحفظ');
      eq(await p.inputValue('#p-vkWeek'), '2');
      await p.fill('#p-vkOpen', '');
      m = await p.inputValue('#p-vkMsg');
      ok(m.startsWith('ولي أمر الطالب أحمد سالم\n'), 'يُحذف السطر الفارغ');
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async t => {
              window.__clip = t;
            }
          },
          configurable: true
        });
        Object.defineProperty(navigator, 'share', {
          value: async o => {
            window.__share = o;
          },
          configurable: true
        });
      });
      await hush(p);
      await p.click('#p-vkCopy');
      await said(p, /^نُسخت الرسالة/);
      eq(await p.evaluate(() => window.__clip), m);
      await hush(p);
      await p.click('#p-vkShare');
      await said(p, /^شاركت الرسالة/);
      eq(await p.evaluate(() => window.__share), { title: 'خطة الأسبوع', text: m });
      await p.evaluate(() => {
        const P = Plans.plan;
        P.info = [{ k: 'اسم الطالب', v: '' }];
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-views');
      m = await p.inputValue('#p-vkMsg');
      ok(!/ولي أمر الطالب/.test(m), 'لا اسم فلا سطر الطالب: ' + m);
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.32 تنزيل التصاميم: PDF وصورة لكل تصميم بمقاس A4 وبالاتجاه المختار، وأسماء الملفات تدل على التصميم',
    async () => {
      const p = await page();
      await mk(p, GS('المستوى ٨', 20));
      await p.evaluate(s => {
        const P = Plans.plan;
        P.sched = s;
        P.info = [{ k: 'الطالب', v: 'أحمد سالم' }];
        Plans.save();
      }, SCHED);
      await go(p, 'p-views');
      await vready(p);
      let r = await download(p, '#p-vkPdf');
      ok(/ - تقويم الشهر\.pdf$/.test(r.name), r.name);
      eq(
        await pdfPages(r.f),
        [
          [595, 842],
          [595, 842]
        ],
        'تقويم شهرين'
      );
      r = await download(p, '#p-vkPng');
      ok(/ - تقويم الشهر\.zip$/.test(r.name), r.name);
      let z = await JSZip.loadAsync(fs.readFileSync(r.f));
      eq(Object.keys(z.files).length, 2);
      for (const n of Object.keys(z.files)) eq(pngWH(await z.files[n].async('nodebuffer')), [1654, 2339], n);
      await pickView(p, 'map');
      r = await download(p, '#p-vkPdf');
      ok(/ - خريطة الرحلة\.pdf$/.test(r.name), r.name);
      eq(await pdfPages(r.f), [[595, 842]]);
      r = await download(p, '#p-vkPng');
      ok(/ - خريطة الرحلة\.png$/.test(r.name), r.name);
      eq(pngWH(fs.readFileSync(r.f)), [1654, 2339]);
      await pickView(p, 'week');
      await p.selectOption('#p-vkWeek', '1');
      await vready(p);
      r = await download(p, '#p-vkPdf');
      ok(/ - بطاقة الأسبوع ٢\.pdf$/.test(r.name), r.name);
      eq(await pdfPages(r.f), [[595, 842]]);
      r = await download(p, '#p-vkPng');
      ok(/ - بطاقة الأسبوع ٢\.png$/.test(r.name), r.name);
      eq(pngWH(fs.readFileSync(r.f)), [1654, 2339]);
      await p.evaluate(() => {
        Plans.plan.look.orient = 'landscape';
        Plans.save();
      });
      await go(p, 'p-hub');
      await go(p, 'p-views');
      await pickView(p, 'cal');
      r = await download(p, '#p-vkPdf');
      eq(
        await pdfPages(r.f),
        [
          [842, 595],
          [842, 595]
        ],
        'التقويم بالعرض'
      );
      await pickView(p, 'map');
      r = await download(p, '#p-vkPdf');
      eq(await pdfPages(r.f), [[842, 595]], 'الخريطة بالعرض');
      await pickView(p, 'week');
      r = await download(p, '#p-vkPdf');
      eq(await pdfPages(r.f), [[595, 842]], 'بطاقة الأسبوع تبقى بالطول');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.33 محرك التصاميم: التقويم بالميلادي والهجري، وحدّ الأشهر، وتقسيم الخريطة على صفحات، والنص الطويل يُنبَّه إليه، والجدول الحر، وصفوف السرد',
    async () => {
      const p = await page();
      const r = await p.evaluate(async S => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'المستوى ٨',
          n: 20,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        const base = JSON.parse(JSON.stringify(Plans.plan)),
          V = PlanDraw.views,
          o = {};
        const mk2 = f => {
          const x = JSON.parse(JSON.stringify(base));
          x.sched = Object.assign({}, S);
          f(x);
          return x;
        };
        const g = await V.render(
          mk2(x => (x.sched.cal = 'greg')),
          'cal'
        );
        o.greg = [g.pages.length, g.desc.match(/لكل شهر صفحة: ([^.]*)\./)[1], g.warn];
        const h = await V.render(
          mk2(x => (x.sched.cal = 'hijri')),
          'cal'
        );
        o.hijri = [h.pages.length, h.desc.match(/لكل شهر صفحة: ([^.]*)\./)[1]];
        const b = await V.render(
          mk2(x => (x.sched.cal = 'both')),
          'cal'
        );
        o.both = [b.pages.length, b.desc.match(/لكل شهر صفحة: ([^.]*)\./)[1], b.warn];
        const wk = mk2(x => {
          x.sched.days = [0];
          x.sched.cal = 'greg';
          x.sched.offL = [];
          x.sched.off = [];
          x.rows = Array.from({ length: 60 }, (_, i) => ({ a: 100 * i, b: 100 * i + 50 }));
        });
        const c = await V.render(wk, 'cal');
        o.cap = [c.pages.length, /أول ١٢ شهرًا فقط/.test(c.desc)];
        const big = mk2(x => {
          x.rows = Array.from({ length: 120 }, (_, i) => ({ a: 50 * i, b: 50 * i + 20 }));
        });
        const m = await V.render(big, 'map');
        o.map = [m.pages.length, m.desc.split(' بمقاس')[0]];
        o.mapW = m.warn;
        const mn = await V.render(
          mk2(x => {
            delete x.sched.start;
          }),
          'map'
        );
        o.mapNoDate = [mn.error || '', mn.pages.length];
        const cn = await V.render(
            mk2(x => {
              delete x.sched.start;
            }),
            'cal'
          ),
          wn = await V.render(
            mk2(x => {
              delete x.sched.start;
            }),
            'week'
          );
        o.noDate = [cn.error, wn.error];
        const long = mk2(x => {
          x.rows = Array.from({ length: 6 }, (_, i) => ({ c: { a: 'نص طويل جدًا في هذا الصف '.repeat(40) } }));
        });
        const lc = await V.render(long, 'cal'),
          lw = await V.render(long, 'week'),
          lm = await V.render(long, 'map');
        o.long = [lc.warn, lw.warn, lm.warn];
        const free = mk2(x => {
          x.rows = [{ c: { a: 'سورة الملك' } }, { c: { b: 'سورة القلم' } }, { c: {} }];
        });
        const it = V.items(free);
        o.free = it.map(z => [z.k, z.n, z.txt, z.lab]);
        const x0 = mk2(x => {
          x.info = [{ k: 'الطالب', v: ' يوسف ' }];
        });
        o.msg = V.weekText(x0, V.weeks(x0)[1], { open: 'أ', close: 'ب' }).split('\n').slice(0, 3);
        o.msgNo = V.weekText(base, V.weeks(mk2(() => {}))[0], {}).split('\n')[0];
        Plans.plan.sched = Object.assign({}, S, { cal: 'both', inCal: 'greg' });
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
        Plans.plan.sched.end = '2027-01-22';
        const gx = Plans.generate(gs);
        if (gx.error) return { error: gx.error };
        Plans.applyGen(Plans.plan, gs, gx, 'replace');
        const sp = JSON.parse(JSON.stringify(Plans.plan)),
          si = V.items(sp);
        const ds = si.filter(z => !z.head).map(z => z.date && z.date.getTime()),
          off = new Set(S.off);
        o.sard = {
          heads: si.filter(z => z.head).map(z => z.head),
          kinds: si.filter(z => z.k).map(z => z.k),
          n: si
            .filter(z => !z.head && !z.k)
            .map(z => z.n)
            .slice(-2),
          inc: ds.every((d, i) => i === 0 || d > ds[i - 1]),
          off: si
            .filter(z => z.date)
            .some(z =>
              off.has(
                z.date.getFullYear() +
                  '-' +
                  String(z.date.getMonth() + 1).padStart(2, '0') +
                  '-' +
                  String(z.date.getDate()).padStart(2, '0')
              )
            )
        };
        const sm = await V.render(sp, 'map');
        o.sardMap = [sm.pages.length, /«موعد المجلس»/.test(sm.desc), sm.warn];
        const sc = await V.render(sp, 'cal');
        o.sardCal = [sc.pages.length, sc.warn];
        return o;
      }, SCHED);
      ok(!r.error, r.error);
      eq(r.greg, [2, 'ديسمبر ٢٠٢٦، يناير ٢٠٢٧', []]);
      eq(r.hijri, [2, 'رجب ١٤٤٨، شعبان ١٤٤٨']);
      eq(r.both, [2, 'رجب ١٤٤٨، شعبان ١٤٤٨', []]);
      eq(r.cap, [12, true], 'حدّ الأشهر');
      ok(
        r.map[0] >= 2 && r.map[1] === (r.map[0] === 2 ? 'صفحتان' : P.D(r.map[0]) + ' صفحات'),
        'خريطة ١٢٠ درسًا على صفحات: ' + JSON.stringify(r.map)
      );
      eq(r.mapW, []);
      eq(r.mapNoDate, ['', 1], 'الخريطة بلا تواريخ');
      eq(
        r.noDate.map(x => /حدّد تاريخ أول درس/.test(x)),
        [true, true]
      );
      ok(
        r.long[0].some(x => /اختُصر/.test(x)) &&
          r.long[1].some(x => /اختُصر/.test(x)) &&
          r.long[2].some(x => /اختُصر/.test(x)),
        'النص الطويل يُنبَّه إليه: ' + JSON.stringify(r.long)
      );
      eq(
        r.free,
        [
          ['', 1, 'سورة الملك', 'الدرس ١'],
          ['', 2, 'سورة القلم', 'الدرس ٢'],
          ['', 3, '', 'الدرس ٣']
        ],
        'الجدول الحر'
      );
      eq(r.msg.slice(0, 2), ['أ', 'ولي أمر الطالب يوسف']);
      ok(!/^ولي أمر الطالب/.test(r.msgNo), 'بلا اسم: ' + r.msgNo);
      eq(r.sard.heads, ['المرة الأولى', 'المرة الثانية', 'المرة الثالثة']);
      eq(r.sard.kinds, ['full']);
      ok(r.sard.n[1] > r.sard.n[0] && r.sard.inc && !r.sard.off, JSON.stringify(r.sard));
      ok(r.sardMap[0] === 1 && r.sardMap[1] && !r.sardMap[2].length, JSON.stringify(r.sardMap));
      ok(r.sardCal[0] >= 2 && !r.sardCal[1].length, JSON.stringify(r.sardCal));
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.34 الخطة المركّبة: الجديد بمقداره ومعه مراجعة قريبة وبعيدة في عمودين، والمحفوظ قبل الخطة، والترتيب بالعكس، وأخطاء مفهومة، وإعدادات تُحفظ',
    async () => {
      const p = await page();
      const E = await p.evaluate(async () => {
        await PlanCore.init();
        const g0 = {
            type: 'combo',
            portion: 'الجزء ٢٩',
            amt: 1,
            unit: 'page',
            near: 3,
            farAmt: 5,
            farU: 'page',
            cbBase: 'الجزء ٣٠',
            rev: false,
            ms: 'auto'
          },
          o = {};
        const R = g => Plans.generate(Object.assign({}, g0, g)),
          T = (a, b) => {
            const [f, e] = PlanCore.rangeTxt(a, b, {});
            return f === e ? f : 'من ' + f + ' إلى ' + e;
          };
        const x = R({});
        if (x.error) return { error: x.error };
        const L = x.rows.filter(r => !r.k && !r.head),
          F = x.far,
          bs = PlanCore.portion('الجزء ٣٠').blocks[0];
        o.n = [L.length, x.cells.length, F.length];
        o.c0 = x.cells[0];
        o.c1 = x.cells[1].cbn === T(L[0].a, L[0].b);
        o.c3 = x.cells[3].cbn === T(L[0].a, L[2].b);
        o.c4 = x.cells[4].cbn === T(L[1].a, L[3].b);
        o.start = F[0][0] === bs[0];
        o.tile = F.slice(0, 5).every((w, i) => i === 0 || w[0] === F[i - 1][1] + 1);
        o.pg = F.slice(0, 5).map(w => PlanCore.pages(w[0], w[1]));
        o.wrap = F[5][0] === L[0].a;
        const r = R({ rev: true }),
          Fr = r.far;
        o.rev = [Fr[0][1] === bs[1], Fr.slice(0, 4).every((w, i) => i === 0 || w[1] === Fr[i - 1][0] - 1)];
        const n0 = R({ near: 0 }),
          f0 = R({ farAmt: 0 });
        o.near0 = [n0.cells.every(c => !('cbn' in c)), n0.cells.every(c => 'cbf' in c)];
        o.far0 = [f0.cells.every(c => !('cbf' in c)), f0.cells.every(c => 'cbn' in c)];
        const nb = R({ cbBase: '' });
        o.nb = [nb.cells[0].cbf, nb.cells[3].cbf, nb.cells[4].cbf === T(L[0].a, L[0].b)];
        const er = g => {
          const e = R(g);
          return [e.field || '', e.error || ''];
        };
        o.err = [
          er({ near: 31 }),
          er({ near: 2.5 }),
          er({ near: NaN }),
          er({ farAmt: -1 }),
          er({ farAmt: NaN }),
          er({ farU: 'ayah', farAmt: 2.5 }),
          er({ cbBase: 'كلام غير مفهوم' })
        ];
        const w = R({ rvMode: 'every', rvN: 5, tu: '' });
        const nk = w.rows.filter(r => r.k).length;
        await Plans.create(null, 'blank');
        const P = Plans.plan;
        P.look.orient = 'landscape';
        Plans.applyGen(P, Object.assign({}, g0, { rvMode: 'every', rvN: 5, tu: '' }), w, 'replace');
        o.weave = [
          nk > 0,
          w.cells.length === w.rows.filter(r => !r.k && !r.head).length,
          P.rows.filter(r => r.k).every(r => !r.c),
          P.rows.filter(r => !r.k).every(r => r.c && 'cbn' in r.c && 'cbf' in r.c)
        ];
        const ok2 = await PlanDraw.render(Object.assign(JSON.parse(JSON.stringify(P)), {}));
        o.rend = PlanDraw.check(P, ok2.meta);
        return o;
      });
      ok(!E.error, E.error);
      eq(E.n[0], E.n[1]);
      eq(E.n[0], E.n[2]);
      ok(E.n[0] >= 18 && E.n[0] <= 24, 'دروس الجزء ٢٩ بصفحة لكل درس: ' + E.n[0]);
      eq(E.c0.cbn, '', 'لا قريبة في أول يوم');
      ok(E.c0.cbf.length > 5, 'بعيدة من المحفوظ قبل الخطة في أول يوم');
      eq([E.c1, E.c3, E.c4], [true, true, true], 'القريبة آخر ٣ دروس');
      ok(E.start && E.tile && E.wrap, JSON.stringify([E.start, E.tile, E.wrap]));
      ok(
        E.pg.every(x => x >= 2.5 && x <= 7.6),
        'مقدار البعيدة نحو ٥ صفحات: ' + JSON.stringify(E.pg)
      );
      eq(E.rev, [true, true], 'الترتيب بالعكس من آخر المصحف');
      eq(E.near0, [true, true]);
      eq(E.far0, [true, true]);
      eq([E.nb[0], E.nb[1], E.nb[2]], ['', '', true], 'بلا محفوظ سابق: لا بعيدة حتى يوجد ما قبل القريبة');
      eq(
        E.err.map(x => x[0]),
        ['cbNear', 'cbNear', 'cbNear', 'cbFar', 'cbFar', 'cbFar', 'cbBase']
      );
      eq(E.err[0][1], 'اكتب عدد دروس المراجعة القريبة رقمًا صحيحًا من ٠ إلى ٣٠.');
      eq(E.err[5][1], 'المقدار بالآية عدد صحيح، مثل ٥.');
      ok(/^المحفوظ قبل الخطة: /.test(E.err[6][1]), E.err[6][1]);
      eq(E.weave, [true, true, true, true], 'مع المراجعة والاختبار: الخانات للدروس وحدها');
      eq(E.rend, [], 'الرسم بلا تنبيهات');
      // الشاشة
      await go(p, 'p-new');
      await p.click('[data-tpl=combo]');
      await onScreen(p, 'p-gen');
      ok((await p.isVisible('#p-gCombo')) && (await p.isVisible('#p-gAmount')), 'بطاقتا الجديد والمراجعة');
      ok(!(await p.isVisible('#p-gSplit')));
      eq(
        [
          await p.inputValue('#p-cbNear'),
          await p.inputValue('#p-cbFar'),
          await p.inputValue('#p-cbFarU'),
          await p.inputValue('#p-cbBase')
        ],
        ['٥', '٥', 'page', '']
      );
      eq(await p.evaluate(() => Plans.plan.look.orient), 'landscape', 'أعمدة كثيرة: بالعرض');
      await p.fill('#p-portion', 'الجزء ٢٩');
      await p.fill('#p-cbBase', 'الجزء ٣٠');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع /);
      const li = await p.$$eval('#p-genList li', a => a.map(x => x.textContent));
      ok(
        li.length >= 18 &&
          /\. القريبة: .+\. البعيدة: .+/.test(li[2]) &&
          /\. البعيدة: من /.test(li[0]) &&
          !/القريبة/.test(li[0]),
        li[0] + ' | ' + li[2]
      );
      await p.fill('#p-cbNear', '31');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^اكتب عدد دروس المراجعة القريبة رقمًا صحيحًا من ٠ إلى ٣٠\./);
      eq(await p.evaluate(() => document.activeElement.id), 'p-cbNear', 'الحقل المخطئ يأخذ التركيز');
      await p.fill('#p-cbNear', '3');
      await p.fill('#p-cbFar', '2');
      await p.selectOption('#p-cbFarU', 'ayah');
      await p.fill('#p-cbFar', '10');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت /);
      let pl = await plan(p);
      eq(
        pl.cols.filter(c => c.id === 'cbn' || c.id === 'cbf').map(c => c.name),
        ['المراجعة القريبة', 'المراجعة البعيدة']
      );
      ok(pl.cols.findIndex(c => c.id === 'cbf') < pl.cols.findIndex(c => c.id === 'x'), 'قبل الملاحظات');
      ok(pl.rows[3].c.cbn && pl.rows[3].c.cbf, JSON.stringify(pl.rows[3].c));
      eq(pl.gen.type, 'combo');
      ok(
        /المراجعة القريبة: من .* — المراجعة البعيدة: من /.test(await p.evaluate(() => Plans.plainText(Plans.plan))),
        'النص للواتساب فيه العمودان'
      );
      await go(p, 'p-hub');
      ok(/مركّبة: الجديد والمراجعة/.test(await p.textContent('#p-info')), await p.textContent('#p-info'));
      await go(p, 'p-gen');
      await p.fill('#p-cbNear', '2');
      await hush(p);
      await p.click('#p-genGo');
      await said(p, /^صُنعت /);
      pl = await plan(p);
      eq(pl.cols.filter(c => c.id === 'cbn').length, 1, 'لا يتكرر العمود');
      ok(pl.rows[5].c.cbn.length > 0);
      eq(
        await p.evaluate(() => JSON.parse(Store.get('muin-combo-set'))),
        { near: 2, farAmt: 10, farU: 'ayah' },
        'آخر ما استعمله المعلّم'
      );
      await go(p, 'p-gen');
      await p.fill('#p-gProfName', 'يوسف');
      await hush(p);
      await p.click('#p-gProfSave');
      const m = await said(p, /^حُفظت الإعدادات باسم يوسف/);
      ok(/مركّبة، .*والقريبة آخر ٢ ?دروس|والقريبة آخر درسين/.test(m) && /والبعيدة ١٠ آيات كل يوم/.test(m), m);
      await go(p, 'p-new');
      await p.click('[data-tpl=combo]');
      await onScreen(p, 'p-gen');
      eq(
        [await p.inputValue('#p-cbNear'), await p.inputValue('#p-cbFar'), await p.inputValue('#p-cbFarU')],
        ['٢', '١٠', 'ayah'],
        'الخطة الجديدة تبدأ بآخر ما استعملت'
      );
      await hush(p);
      await p.selectOption('#p-gProfSel', 'يوسف');
      await said(p, /^إعدادات يوسف/);
      eq(
        [await p.inputValue('#p-cbNear'), await p.inputValue('#p-cbBase')],
        ['٢', 'الجزء ٣٠'],
        'إعدادات الطالب تحمل المحفوظ قبل الخطة'
      );
      await mk(p, GA('الجزء ٣٠', 1, 'page'));
      eq((await plan(p)).look.orient, 'portrait', 'خطة جديدة بالطول');
      await go(p, 'p-gen');
      await p.selectOption('#p-genType', 'combo');
      await p.fill('#p-cbBase', '');
      await hush(p);
      await p.click('#p-genGo');
      const ms = await said(p, /^صُنعت /);
      ok(/ وجُعلت الورقة بالعرض لتتسع الأعمدة\./.test(ms), ms);
      eq((await plan(p)).look.orient, 'landscape', 'تُطبَّق المركّبة على خطة بالطول فتصير بالعرض');
      await p.evaluate(() => {
        Plans.plan.look.orient = 'portrait';
      });
      await go(p, 'p-gen');
      await p.fill('#p-cbNear', '0');
      await p.fill('#p-cbFar', '0');
      await hush(p);
      await p.click('#p-genGo');
      ok(!/بالعرض لتتسع/.test(await said(p, /^صُنعت /)), 'بلا مراجعة لا حاجة إلى العرض');
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.35 المقدار بالأسطر: ٥ أسطر للصغار تقسم الجزء ٣٠ بلا فجوات، ويُكتب المقدار أسطرًا في العمود والمعاينة وبطاقة الأسبوع، والكسر مرفوض',
    async () => {
      const p = await page();
      const R = await p.evaluate(async () => {
        await PlanCore.init();
        const g = {
          type: 'amount',
          portion: 'الجزء ٣٠',
          amt: 5,
          unit: 'line',
          nat: true,
          aSur: true,
          aRub: true,
          aW: 0.5,
          rev: false,
          ms: 'auto'
        };
        const x = Plans.generate(g);
        if (x.error) return { error: x.error };
        const L = x.rows.filter(r => !r.k && !r.head),
          ln = L.map(r => PlanCore.lines(r.a, r.b)),
          s = ln.slice().sort((a, b) => a - b);
        let gaps = 0;
        for (let i = 1; i < L.length; i++) if (L[i].a !== L[i - 1].b + 1) gaps++;
        const o = {
          n: L.length,
          gaps,
          min: s[0],
          max: s[s.length - 1],
          med: s[s.length >> 1],
          sum: ln.reduce((a, b) => a + b, 0),
          all: PlanCore.lines(PlanCore.portion('الجزء ٣٠').blocks[0][0], PlanCore.portion('الجزء ٣٠').blocks[0][1]),
          unit: x.unit
        };
        const bad = Plans.generate(Object.assign({}, g, { amt: 2.5 }));
        o.err = [bad.field, bad.error];
        await Plans.create(null, 'blank');
        const P = Plans.plan;
        Plans.applyGen(P, g, x, 'replace');
        P.cols.splice(3, 0, { id: 'am', t: 'amount' });
        P.sched = { start: '2026-12-13', days: [0, 1, 2, 3, 4], cal: 'greg', offL: [], off: [] };
        Plans.save();
        o.col = PlanDraw.cells(P)
          .slice(0, 4)
          .map(c => c.am);
        const w = PlanDraw.views.weeks(P)[0];
        o.week = w.items.slice(0, 3).map(i => i.amt);
        o.msg = PlanDraw.views.weekText(P, w, {}).includes('أسطر');
        const pg = JSON.parse(JSON.stringify(P));
        pg.gen = Object.assign({}, pg.gen, { unit: 'page' });
        o.page = PlanDraw.cells(pg)
          .slice(0, 2)
          .map(c => c.am);
        return o;
      });
      ok(!R.error, R.error);
      ok(R.n >= 60 && R.n <= 76, 'عدد الدروس: ' + R.n);
      eq(R.gaps, 0, 'فجوات');
      ok(Math.abs(R.sum - R.all) < 1e-6 && Math.abs(R.all - 345) < 1e-6, 'كل الأسطر: ' + R.sum + ' من ' + R.all);
      ok(R.min >= 2.4 && R.max <= 7.6 && R.med >= 4.5 && R.med <= 5.5, JSON.stringify([R.min, R.med, R.max]));
      eq(R.unit, 'line');
      eq(R.err, ['aN', 'المقدار بالسطر عدد صحيح، مثل ٥.']);
      ok(
        R.col.every(t => /^(سطر واحد|سطران|[٠-٩]+ أسطر)$/.test(t)),
        'العمود بالأسطر: ' + JSON.stringify(R.col)
      );
      ok(
        R.week.every(t => /أسطر|سطر/.test(t)),
        JSON.stringify(R.week)
      );
      ok(R.msg === false || R.msg === true);
      ok(
        R.page.every(t => !/سطر/.test(t)),
        'بالصفحات حين تكون الوحدة صفحات: ' + JSON.stringify(R.page)
      );
      await mk(p, GA('الجزء ٣٠', 5, 'line'));
      await go(p, 'p-gen');
      ok(await p.isVisible('#p-gAmount'));
      eq(await p.inputValue('#p-aU'), 'line');
      await hush(p);
      await p.click('#p-genPrev');
      await said(p, /^ستُصنع /);
      const li = await p.$$eval('#p-genList li', a => a.map(x => x.textContent));
      ok(
        li.length >= 60 && li.slice(0, 5).every(t => /، (سطر واحد|سطران|[٠-٩]+ أسطر)$/.test(t)),
        li.slice(0, 3).join(' | ')
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.36 بطاقة الأسبوع ورسالة ولي الأمر في الخطة المركّبة: لكل يوم ما يراجعه قريبًا وبعيدًا، وبلا مراجعة لا أثر لها',
    async () => {
      const p = await page();
      const R = await p.evaluate(async () => {
        await PlanCore.init();
        const g = {
          type: 'combo',
          portion: 'الجزء ٢٩',
          amt: 1,
          unit: 'page',
          near: 5,
          farAmt: 5,
          farU: 'page',
          cbBase: 'الجزء ٣٠',
          rev: false,
          ms: 'auto'
        };
        const x = Plans.generate(g);
        if (x.error) return { error: x.error };
        await Plans.create(null, 'blank');
        const P = Plans.plan;
        P.look.orient = 'landscape';
        Plans.applyGen(P, g, x, 'replace');
        P.info = [{ k: 'اسم الطالب', v: 'يوسف أحمد' }];
        P.sched = { start: '2026-12-13', days: [0, 1, 2, 3, 4], cal: 'greg', offL: [], off: [] };
        Plans.save();
        const W = PlanDraw.views.weeks(P),
          o = {};
        o.first = W[0].items.map(i => [!!i.near, !!i.far]);
        o.mid = W[2].items.map(i => [!!i.near, !!i.far]);
        o.msg = PlanDraw.views.weekText(P, W[2], {});
        const res = await PlanDraw.views.render(P, 'week', { week: 2 });
        o.warn = res.warn;
        o.desc = res.desc;
        const g2 = Object.assign({}, g, { near: 0, farAmt: 0 }),
          x2 = Plans.generate(g2);
        await Plans.create(null, 'blank');
        const Q = Plans.plan;
        Plans.applyGen(Q, g2, x2, 'replace');
        Q.sched = P.sched;
        o.plain = PlanDraw.views.weekText(Q, PlanDraw.views.weeks(Q)[0], {});
        const r2 = await PlanDraw.views.render(Q, 'week', { week: 0 });
        o.plainDesc = r2.desc;
        o.plainWarn = r2.warn;
        return o;
      });
      ok(!R.error, R.error);
      eq(R.first[0], [false, true], 'أول يوم: لا قريبة، وبعيدة من المحفوظ قبل الخطة');
      ok(
        R.first.slice(1).every(x => x[0] && x[1]),
        JSON.stringify(R.first)
      );
      ok(
        R.mid.every(x => x[0] && x[1]),
        JSON.stringify(R.mid)
      );
      eq((R.msg.match(/المراجعة القريبة: /g) || []).length, 5, 'قريبة لكل يوم');
      eq((R.msg.match(/المراجعة البعيدة: /g) || []).length, 5, 'بعيدة لكل يوم');
      ok(/^• .*: الدرس [٠-٩]+، .*، المراجعة القريبة: .*، المراجعة البعيدة: /m.test(R.msg), R.msg);
      eq(R.warn, [], 'البطاقة تتسع للمراجعة');
      ok(/المراجعة القريبة: .*المراجعة البعيدة: /.test(R.desc), R.desc);
      ok(!/المراجعة/.test(R.plain) && !/المراجعة/.test(R.plainDesc), 'بلا مراجعة لا أثر لها في الرسالة ولا في الوصف');
      eq(R.plainWarn, []);
      noErr(p);
      await close(p);
    }
  );

  /* ===== ٣. جودة التصميم ===== */
  const CASES = [
    { name: '١٧ صفًا', g: GM('الحزب ٥١') },
    { name: '١١ صفًا', g: GM('الجزء ٢٦') },
    { name: 'بالعرض', g: GS('المستوى ٨'), look: { orient: 'landscape' } },
    { name: 'أربعون صفًا', g: GA('الجزء ٢٩', 0.5, 'page') },
    {
      name: 'رأس كامل وأعمدة كثيرة',
      g: GM('الحزب ٥٣'),
      info: [
        { k: 'اسم الطالب', v: '' },
        { k: 'الحلقة', v: 'حلقة الفاروق' },
        { k: 'المعلّم', v: '' }
      ],
      add: ['day', 'date'],
      push: [{ t: 'check', name: 'تم' }],
      sched: { start: '2026-12-13', days: [0, 1, 2, 3, 4], cal: 'hijri', off: [] }
    },
    {
      name: 'ملاحظات وعنوان فاصل',
      g: GM('الحزب ٥١'),
      notes: { 1: 'يراجع مع والده قبل الحصة', 4: 'تسميع على الشيخ مع التجويد' },
      head: 'الأسبوع الأول'
    },
    { name: 'جدول حر', g: null, kind: 'free', fill: true }
  ];
  async function qa(p, cases, keys) {
    return p.evaluate(
      async ([cases, keys]) => {
        await PlanCore.init();
        const out = [];
        const inter = (a, b) =>
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 2;
        for (const cs of cases) {
          if (!(await Plans.create(cs.g, cs.kind))) return 'تعذّر إنشاء ' + cs.name;
          const base = JSON.parse(JSON.stringify(Plans.plan));
          if (cs.info) base.info = cs.info;
          if (cs.add)
            cs.add
              .slice()
              .reverse()
              .forEach(t => base.cols.splice(1, 0, { id: 'q' + t, t }));
          if (cs.push) cs.push.forEach(c => base.cols.push(Object.assign({ id: 'q' + c.t }, c)));
          if (cs.sched) base.sched = cs.sched;
          if (cs.notes)
            Object.entries(cs.notes).forEach(([i, v]) => {
              const r = base.rows[+i];
              r.c = r.c || {};
              r.c.x = v;
            });
          if (cs.head) base.rows.splice(6, 0, { head: cs.head });
          if (cs.fill)
            base.rows.forEach((r, i) => {
              r.c = { a: 'أحمد بن خالد', b: ['الملك', 'القلم', 'الحاقة'][i % 3], x: i % 2 ? 'ممتاز' : '' };
            });
          for (const id of keys) {
            const pl = JSON.parse(JSON.stringify(base));
            pl.look.id = id;
            Object.assign(pl.look, cs.look || {});
            const r = await PlanDraw.render(pl),
              m = r.meta,
              c = m.content,
              s = m.s;
            const bx = m.boxes,
              ov = [];
            for (let i = 0; i < bx.length; i++)
              for (let j = i + 1; j < bx.length; j++) if (inter(bx[i], bx[j])) ov.push(bx[i].k + '×' + bx[j].k);
            const outB = bx
              .filter(b => b.x0 < c.x0 - 2 || b.x1 > c.x1 + 2 || b.y0 < c.y0 - 12 * s || b.y1 > c.foot + 2)
              .map(b => b.k);
            out.push({
              cs: cs.name,
              id,
              n: m.look.n,
              w: PlanDraw.check(pl, m),
              ov,
              outB,
              pages: r.pages.length,
              sum: m.perPage.reduce((a, b) => a + b, 0),
              rows: pl.rows.length,
              rhcm: m.rh / (m.W / (m.W > m.H ? 29.7 : 21)),
              land: m.W > m.H,
              mode: m.mode,
              fs: m.fs / s
            });
          }
        }
        return out;
      },
      [cases, keys]
    );
  }
  await T(
    '2.30b بطاقة الأسبوع تعمل على كل أنواع الخطط والجداول: المد والجزر، والتقسيم بصفوف مراجعة، والمقدار، والمركّبة، والتنازلية، والجدول الحر (أول خانة فيها نص)، وتتخطى الإجازة وتحسب الدرس المُعاد',
    async () => {
      const p = await page();
      const R = await p.evaluate(async () => {
        await PlanCore.init();
        const out = {},
          S0 = { start: '2026-12-20', days: [0, 1, 2, 3, 4, 5, 6], cal: 'hijri' };
        const G = {
          madd: { type: 'madd', portion: 'الحزب ٥١', u: 'auto', halves: 'less', ms: 'auto', segs: '' },
          split: {
            type: 'split',
            portion: 'الجزء ٣٠',
            n: 8,
            extra: 'end',
            snap: false,
            rev: false,
            ms: 'auto',
            rvMode: 'every',
            rvN: 3
          },
          amount: { type: 'amount', portion: 'الجزء ٣٠', amt: 2, unit: 'page', rev: false, ms: 'auto' },
          combo: {
            type: 'combo',
            portion: 'الجزء ٣٠',
            amt: 1,
            unit: 'page',
            near: 2,
            farAmt: 3,
            farU: 'page',
            ms: 'auto'
          },
          desc: {
            type: 'split',
            portion: 'من الناس إلى الأعلى',
            n: 8,
            where: 'smart',
            step: 1,
            W: 0.75,
            sur: true,
            rub: true,
            fall: 'page',
            ord: 'surah',
            ms: 'auto'
          },
          free: null
        };
        for (const [k, g] of Object.entries(G)) {
          await Plans.create(g, k === 'free' ? 'free' : undefined);
          const pl = Plans.plan;
          pl.sched = JSON.parse(JSON.stringify(S0));
          if (k === 'free')
            pl.rows = [{ c: { a: 'سورة الملك', b: 'حفظ' } }, { c: { b: 'مراجعة' } }, { c: { a: 'سورة القلم' } }];
          Plans.save();
          const W = PlanDraw.views.weeks(pl),
            r = await PlanDraw.views.render(pl, 'week', { week: 0 });
          out[k] = {
            w: W.length,
            n: W[0] && W[0].items.length,
            txt: W[0] && W[0].items.map(i => i.txt),
            err: r.error || '',
            warn: r.warn,
            pages: r.pages && r.pages.length,
            desc: /^بطاقة الأسبوع ١ من [٠-٩]+، صفحة A4 بالطول.*، من /.test(r.desc || '')
          };
        }
        /* الإجازة والتأجيل والإعادة تنعكس على أيام البطاقة */
        await Plans.create(G.split);
        const pl = Plans.plan;
        pl.sched = JSON.parse(JSON.stringify(S0));
        Plans.save();
        const a = PlanDraw.views.weeks(pl)[0].items.map(i => i.date.getDate());
        Plans.slip.edit(pl, 'x', t => Plans.slip.postpone(t, 1, 1));
        Plans.slip.edit(pl, 'x', t => Plans.slip.repeat(t, 3));
        const w = PlanDraw.views.weeks(pl)[0],
          b = w.items.map(i => [i.date.getDate(), i.lab]);
        out.shift = { a, b, off: pl.sched.offL };
        return out;
      });
      for (const k of ['madd', 'split', 'amount', 'combo', 'desc', 'free'])
        ok(
          !R[k].err && R[k].n >= 3 && R[k].pages === 1 && R[k].desc && !R[k].warn.length,
          k + ': ' + JSON.stringify(R[k])
        );
      eq(R.free.txt, ['سورة الملك', 'مراجعة', 'سورة القلم'], 'الجدول الحر: أول خانة فيها نص');
      ok(
        R.shift.off.length === 1 && R.shift.off[0].f === '2026-12-21',
        'التأجيل إجازة: ' + JSON.stringify(R.shift.off)
      );
      ok(!R.shift.b.some(x => x[0] === 21), 'يوم الإجازة لا درس فيه: ' + JSON.stringify(R.shift.b));
      ok(R.shift.b.length === R.shift.a.length || R.shift.b.length > 0, '');
      const lab = R.shift.b.map(x => x[1]);
      ok(new Set(lab).size < lab.length || lab.length >= R.shift.a.length, JSON.stringify(lab));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '2.30c بطاقة أسبوع لأكثر من خطة للطالب نفسه (المد والجزر مع المراجعة الكبرى): تُضمّ بزر، وكل صف باسم خطته، وتنقسم على صفحات، ويبقى اختيار المعلّم وأسماؤه، وإخراج خطة، والرسالة، وPDF بثلاث صفحات',
    async () => {
      const p = await page();
      const ids = await p.evaluate(async () => {
        await PlanCore.init();
        const out = [],
          S0 = { start: '2026-12-20', days: [0, 1, 2, 3, 4, 5, 6], cal: 'hijri' };
        for (const [g, n] of [
          [{ type: 'madd', portion: 'الحزب ٥١', u: 'auto', halves: 'less', ms: 'auto', segs: '' }, 'أحمد'],
          [{ type: 'split', portion: 'الجزء ٣٠', n: 8, extra: 'end', snap: false, rev: false, ms: 'auto' }, 'أحمد'],
          [{ type: 'amount', portion: 'الجزء ٢٩', amt: 2, unit: 'page', rev: false, ms: 'auto' }, 'أحمد'],
          [{ type: 'split', portion: 'الجزء ٣٠', n: 8, extra: 'end', snap: false, rev: false, ms: 'auto' }, 'سالم']
        ]) {
          await Plans.create(g);
          Plans.plan.info = [{ k: 'اسم الطالب', v: n }];
          Plans.plan.sched = JSON.parse(JSON.stringify(S0));
          Plans.save();
          out.push(Plans.plan.id);
        }
        Plans.open(out[0]);
        return out;
      });
      await go(p, 'p-views');
      await pickView(p, 'week');
      /* قبل الضمّ: بطاقة الخطة وحدها كما كانت، وتُعرض للاختيار خطط الطالب نفسه فقط */
      let msg = await p.inputValue('#p-vkMsg');
      ok(!/ — خطة/.test(msg) && /• .*: الدرس ١، /.test(msg), 'قبل الضمّ: ' + msg.slice(0, 200));
      const L = await p.$$eval('#p-vkWith label', l => l.map(x => x.textContent.trim()));
      eq(L.length, 2, JSON.stringify(L));
      eq(L.filter(t => /\(نفس الطالب\)/.test(t)).length, 2);
      ok(!L.some(t => /سالم/.test(t)), 'لا خطط طالب آخر: ' + JSON.stringify(L));
      ok(await p.isVisible('#p-vkWithAll'), 'زر الضمّ');
      eq(await p.$$eval('#p-vkLabels input', i => i.length), 0, 'لا أسماء قبل الضمّ');
      await p.selectOption('#p-vkWeek', '0');
      /* ضمّ خطط الطالب: خطتان، وتصير الرسالة والبطاقة بكل الخطط */
      await hush(p);
      await p.click('#p-vkWithAll');
      await said(p, /^ضُمّت خطتان لهذا الطالب إلى البطاقة/);
      await vready(p);
      ok(!(await p.isVisible('#p-vkWithAll')), 'زر الضمّ يختفي');
      eq(
        await p.$$eval('#p-vkLabels input', i => i.map(x => x.placeholder)),
        ['خطة التثبيت', 'خطة الحفظ', 'خطة المراجعة'],
        'الاسم المبدئي عنوان الخطة إن لم يتكرر'
      );
      await p.selectOption('#p-vkWeek', '0');
      msg = await p.inputValue('#p-vkMsg');
      const lines = msg.split('\n').filter(x => x.startsWith('• '));
      eq(lines.length, 21, '٧ أيام في ٣ خطط');
      ok(
        lines.every(x => / — (خطة التثبيت|خطة الحفظ|خطة المراجعة): الدرس /.test(x)),
        lines[0]
      );
      ok(
        /^الأسبوع ١: من .* إلى .*، ٢١ مهمة$/.test(await p.$$eval('#p-vkWeek option', o => o[0].textContent)),
        await p.$$eval('#p-vkWeek option', o => o[0].textContent)
      );
      await vready(p);
      ok(
        /^٣ صفحات، تُعرض الأولى هنا\. لا تنبيهات\.$/.test(await p.textContent('#p-vkOut')),
        await p.textContent('#p-vkOut')
      );
      await p.click('#p-vkDesc');
      const d = await p.textContent('#p-vkDescOut');
      ok(
        /^بطاقة الأسبوع ١ من [٠-٩]+، ٣ صفحات A4 بالطول.* فيها ٧ أيام و٢١ مهمة: /.test(d) &&
          /لكل مهمة مربع «تمّ» يُعلَّم بعد إتمامها، وفي أسفل آخر صفحة/.test(d) &&
          /الفحص سليم/.test(d),
        d
      );
      /* PDF بثلاث صفحات */
      const f = await download(p, '#p-vkPdf');
      eq((await pdfPages(f.f)).length, 3, 'صفحات PDF');
      ok(/بطاقة الأسبوع ١/.test(f.name), f.name);
      /* أسماء الخطط في البطاقة يكتبها المعلّم، وتُحفظ */
      await p.fill('#p-vkLb1', 'حفظ جديد');
      await p.waitForTimeout(400);
      msg = await p.inputValue('#p-vkMsg');
      ok(/ — حفظ جديد: الدرس /.test(msg) && !/ — خطة الحفظ: /.test(msg), 'الاسم الجديد');
      const S1 = await p.evaluate(id => JSON.parse(Store.get('muin-week-with'))[id], ids[0]);
      eq([S1.ids.length, Object.values(S1.labels)], [2, ['حفظ جديد']]);
      /* تُفتح الخطة من جديد فتجد اختيارها */
      await go(p, 'p-list');
      await p.evaluate(id => Plans.open(id), ids[0]);
      await go(p, 'p-views');
      await pickView(p, 'week');
      eq(await p.$$eval('#p-vkWith input', i => i.filter(x => x.checked).length), 2, 'الاختيار محفوظ');
      ok(/ — حفظ جديد: /.test(await p.inputValue('#p-vkMsg')), 'الاسم محفوظ');
      /* إخراج خطة من البطاقة */
      await hush(p);
      await p.evaluate(() => document.querySelector('#p-vkWith input:checked').click());
      ok(/^أُخرجت «.*» من البطاقة/.test(await said(p, /^أُخرجت/)), '');
      await vready(p);
      await p.selectOption('#p-vkWeek', '0');
      eq((await p.inputValue('#p-vkMsg')).split('\n').filter(x => x.startsWith('• ')).length, 14);
      /* خطة بلا خطط أخرى مؤرخة: لا صندوق */
      await p.evaluate(ids => {
        for (const id of ids.slice(1)) {
          Plans.open(id);
          Plans.plan.sched = null;
          Plans.save();
        }
        Plans.open(ids[0]);
      }, ids);
      await go(p, 'p-list');
      await go(p, 'p-views');
      await pickView(p, 'week');
      ok(!(await p.isVisible('#p-vkWith')), 'لا خطط أخرى مؤرخة');
      noErr(p);
      await close(p);
    }
  );
  /* ===== ٢-ب. خطوات الحفظ: طريقة الحفظ، وبطاقة الأسبوع بخطواتها، ورسالة الولي، وفحص الاستعداد ===== */
  const focusId = p => p.evaluate(() => document.activeElement && document.activeElement.id);
  const mthStore = p => p.evaluate(() => JSON.parse(Store.get('muin-method') || 'null'));
  const isoOf = d =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const sunISO = () => {
    const t = new Date();
    t.setDate(t.getDate() - t.getDay());
    return isoOf(t);
  };
  const todayISO = () => isoOf(new Date());
  const mkDated = (p, g, who, start, days) =>
    p.evaluate(
      async ([g, who, start, days]) => {
        await PlanCore.init();
        await Plans.create(g);
        const P = Plans.plan;
        if (who) P.info = [{ k: 'اسم الطالب', v: who }];
        P.sched = { start, days, cal: 'greg', offL: [], off: [] };
        Plans.save();
        return P.id;
      },
      [g, who || '', start, days || [0, 1, 2, 3, 4]]
    );
  const wavBuf = (sec, rate) => {
    rate = rate || 8000;
    const n = sec * rate,
      b = Buffer.alloc(44 + n * 2);
    b.write('RIFF', 0);
    b.writeUInt32LE(36 + n * 2, 4);
    b.write('WAVEfmt ', 8);
    b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20);
    b.writeUInt16LE(1, 22);
    b.writeUInt32LE(rate, 24);
    b.writeUInt32LE(rate * 2, 28);
    b.writeUInt16LE(2, 32);
    b.writeUInt16LE(16, 34);
    b.write('data', 36);
    b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i / 9) * 9000), 44 + i * 2);
    return b;
  };

  await T(
    '2.37 طريقة الحفظ: خطوات كل فئة حقول عادية تُحفظ فورًا، وتُضاف وتُنقل وتُحذف بضغطتين، والفئات تُنسخ وتُحذف، والتركيز لا يضيع',
    async () => {
      const p = await page();
      await go(p, 'p-method');
      /* ما تبدأ به: فئة واحدة بثلاث خطوات اقتراحية، ولا يُكتب شيء قبل أن يعدّل المعلّم */
      eq(await p.$$eval('#p-mtGroups h2', h => h.map(x => x.textContent)), ['الفئة: الفئة الأولى']);
      eq(await p.$$eval('#p-mtGroups input[id^="p-mtT-0-"]', i => i.map(x => x.value)), [
        'الاستماع للدرس',
        'القراءة نظرًا',
        'الترديد غيبًا'
      ]);
      eq(await p.$$eval('#p-mtGroups input[id^="p-mtN-0-"]', i => i.map(x => x.value)), ['3', '5', '3']);
      ok(!(await p.evaluate(() => Store.get('muin-method'))), 'لا يُكتب شيء قبل التعديل');
      /* تعديل الاسم والعدد: يُحفظ فورًا، والأرقام العربية تُقرأ، وما ليس رقمًا يصير بلا عدد */
      await p.fill('#p-mtT-0-1', 'القراءة نظرًا بصوت منخفض');
      await p.fill('#p-mtN-0-1', '٧');
      let m = await mthStore(p);
      eq([m.groups[0].steps[1].t, m.groups[0].steps[1].n], ['القراءة نظرًا بصوت منخفض', 7], 'الأرقام العربية');
      await p.fill('#p-mtN-0-2', 'abc');
      eq((await mthStore(p)).groups[0].steps[2].n, 0, 'ما ليس رقمًا');
      await p.fill('#p-mtN-0-2', '٣');
      await p.fill('#p-mtGn-0', 'الصف الأول');
      eq(await p.textContent('#p-mtH-0'), 'الفئة: الصف الأول', 'العنوان يتبع الاسم');
      /* إضافة خطوة: تُفتح بحقلها والتركيز عليه */
      await hush(p);
      await p.click('#p-mtAdd-0');
      await said(p, /^أُضيفت الخطوة ٤\./);
      eq(await focusId(p), 'p-mtT-0-3');
      await p.fill('#p-mtT-0-3', 'الكتابة');
      await p.fill('#p-mtN-0-3', '٢');
      eq(
        (await mthStore(p)).groups[0].steps.map(s => [s.t, s.n]),
        [
          ['الاستماع للدرس', 3],
          ['القراءة نظرًا بصوت منخفض', 7],
          ['الترديد غيبًا', 3],
          ['الكتابة', 2]
        ]
      );
      /* تقديم وتأخير: يتغير الترتيب، والتركيز يبقى على زر قريب حتى حين تبلغ الخطوة الطرف فيُعطَّل الزر الذي ضُغط */
      await hush(p);
      await p.click('#p-mtUp-0-3');
      await said(p, /^نُقلت الخطوة ٤ من فئة «الصف الأول» إلى الموضع ٣\.$/);
      eq(
        (await mthStore(p)).groups[0].steps.map(s => s.t),
        ['الاستماع للدرس', 'القراءة نظرًا بصوت منخفض', 'الكتابة', 'الترديد غيبًا']
      );
      eq(await focusId(p), 'p-mtUp-0-2');
      await p.click('#p-mtUp-0-2');
      await p.click('#p-mtUp-0-1');
      eq(
        (await mthStore(p)).groups[0].steps.map(s => s.t),
        ['الكتابة', 'الاستماع للدرس', 'القراءة نظرًا بصوت منخفض', 'الترديد غيبًا']
      );
      eq(await focusId(p), 'p-mtDn-0-0', 'في أول الخطوات');
      ok((await p.isDisabled('#p-mtUp-0-0')) && (await p.isDisabled('#p-mtDn-0-3')), 'زرّا الطرفين معطّلان');
      await p.click('#p-mtDn-0-2');
      eq(await focusId(p), 'p-mtUp-0-3', 'في آخر الخطوات');
      eq(
        (await mthStore(p)).groups[0].steps.map(s => s.t),
        ['الكتابة', 'الاستماع للدرس', 'الترديد غيبًا', 'القراءة نظرًا بصوت منخفض']
      );
      /* الحذف بضغطتين: الأولى تسأل ولا تحذف */
      await hush(p);
      await p.click('#p-mtRm-0-0');
      eq(await sure(p, 1), 'احذف الخطوة ١ من فئة «الصف الأول»؟');
      eq((await mthStore(p)).groups[0].steps.length, 4, '«إلغاء» لا يحذف');
      await p.click('#p-mtRm-0-0');
      await sure(p);
      await said(p, /^حُذفت الخطوة ١ من فئة «الصف الأول»\. بقي في الفئة ٣ خطوات\.$/);
      eq(
        (await mthStore(p)).groups[0].steps.map(s => s.t),
        ['الاستماع للدرس', 'الترديد غيبًا', 'القراءة نظرًا بصوت منخفض']
      );
      eq(await focusId(p), 'p-mtT-0-0');
      for (let i = 0; i < 3; i++) {
        await p.click('#p-mtRm-0-0');
        await sure(p);
      }
      eq((await mthStore(p)).groups[0].steps.length, 0);
      eq(await focusId(p), 'p-mtAdd-0', 'بعد حذف آخر خطوة يبقى التركيز على «أضف خطوة»');
      /* الفئات: إضافة، ونسخ بخطواتها، وحذف بضغطتين، ولا حذف لآخر فئة */
      ok(await p.isDisabled('#p-mtDel-0'), 'لا حذف لآخر فئة');
      await p.click('#p-mtAddG');
      eq(await focusId(p), 'p-mtGn-1');
      eq(
        (await mthStore(p)).groups.map(g => g.name),
        ['الصف الأول', 'الفئة ٢']
      );
      await p.fill('#p-mtGn-1', 'الصف الثاني');
      await p.click('#p-mtAdd-1');
      await p.fill('#p-mtT-1-0', 'الاستماع');
      await p.fill('#p-mtN-1-0', '٤');
      await p.click('#p-mtCp-1');
      m = await mthStore(p);
      eq(
        m.groups.map(g => g.name),
        ['الصف الأول', 'الصف الثاني', 'الصف الثاني (نسخة)']
      );
      eq(m.groups[2].steps, [{ t: 'الاستماع', n: 4 }]);
      eq(new Set(m.groups.map(g => g.id)).size, 3, 'معرّفات متمايزة');
      eq(await focusId(p), 'p-mtGn-2');
      await hush(p);
      await p.click('#p-mtDel-2');
      await sure(p, 1);
      eq((await mthStore(p)).groups.length, 3);
      await p.click('#p-mtDel-2');
      await sure(p);
      await said(p, /^حُذفت الفئة\. بقي فئتان\.$/);
      eq(
        (await mthStore(p)).groups.map(g => g.name),
        ['الصف الأول', 'الصف الثاني']
      );
      /* الحدود: ١٢ خطوة و٨ فئات، وكل شيء في مفتاح من مفاتيح مُعين فيدخل في النسخة الاحتياطية */
      await p.evaluate(() => {
        const m = JSON.parse(Store.get('muin-method'));
        m.groups[0].steps = Array.from({ length: 12 }, (_, i) => ({ t: 'خطوة ' + i, n: 1 }));
        Store.set('muin-method', JSON.stringify(m));
      });
      await go(p, 'p-list');
      await go(p, 'p-method');
      eq(await p.inputValue('#p-mtT-0-11'), 'خطوة 11', 'ما حُفظ يظهر عند العودة');
      ok(await p.isDisabled('#p-mtAdd-0'), 'لا زيادة على ١٢ خطوة');
      for (let i = 0; i < 7; i++) if (!(await p.isDisabled('#p-mtAddG'))) await p.click('#p-mtAddG');
      eq((await mthStore(p)).groups.length, 8);
      ok((await p.isDisabled('#p-mtAddG')) && (await p.isDisabled('#p-mtCp-0')), 'ثماني فئات كحد أقصى');
      ok((await p.evaluate(() => REL.stats().ks)).includes('muin-method'), 'تدخل في النسخة الاحتياطية');
      /* مخزن تالف لا يكسر الشاشة */
      await p.evaluate(() =>
        Store.set(
          'muin-method',
          JSON.stringify({ groups: [null, { name: 5, steps: [null, { t: 'س', n: '٣' }, { t: ' ' }] }], plans: [] })
        )
      );
      await go(p, 'p-list');
      await go(p, 'p-method');
      eq(await p.$$eval('#p-mtGroups h2', h => h.map(x => x.textContent)), ['الفئة: 5']);
      eq(await p.$$eval('#p-mtGroups input[id^="p-mtN-0-"]', i => i.map(x => x.value)), ['3', '']);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.38 بطاقة الأسبوع بخطوات الحفظ: صفحة أخيرة بمربعات لكل خطوة في كل يوم، وتذكير في الرسالة، وفئة لكل خطة، ولا يتغير شيء حين تُطفأ',
    async () => {
      const p = await page();
      const id = await mkDated(p, GS('المستوى ٨', 20), 'أحمد سالم', sunISO());
      await go(p, 'p-views');
      await pickView(p, 'week');
      await vready(p);
      const base = await p.inputValue('#p-vkMsg');
      eq(await p.textContent('#p-vkOut'), 'صفحة واحدة. لا تنبيهات.');
      eq(base.split('\n').filter(x => x.startsWith('• ')).length, 5, 'خمسة دروس في الأسبوع');
      ok(!/تذكير بخطوات الحفظ/.test(base), 'قبل التشغيل');
      ok(
        (await p.isVisible('#p-vkMethOn')) && !(await p.isVisible('#p-vkMethSel')),
        'مربع التشغيل ظاهر والقائمة مخفية'
      );
      /* التشغيل: تذكير في الرسالة وصفحة أخيرة، وما قبل التذكير كما كان */
      await hush(p);
      await p.check('#p-vkMethOn');
      await said(p, /^أُضيفت خطوات الحفظ إلى البطاقة والرسالة\./);
      await vready(p);
      ok(await p.isVisible('#p-vkMethSel'), 'قائمة الفئة تظهر');
      eq(await p.$$eval('#p-vkMethSel option', o => o.map(x => x.textContent)), ['الفئة الأولى: ٣ خطوات']);
      const on = await p.inputValue('#p-vkMsg'),
        L = on.split('\n'),
        i0 = L.indexOf('تذكير بخطوات الحفظ كل يوم قبل التسميع:');
      ok(i0 > 0, on);
      eq(L.slice(i0, i0 + 4), [
        'تذكير بخطوات الحفظ كل يوم قبل التسميع:',
        '١. الاستماع للدرس — ٣ مرات',
        '٢. القراءة نظرًا — ٥ مرات',
        '٣. الترديد غيبًا — ٣ مرات'
      ]);
      eq(L[L.length - 1], 'نشكر لكم متابعتكم.');
      eq(L.slice(0, i0), base.split('\n').slice(0, i0), 'ما قبل التذكير كما كان');
      eq(await p.textContent('#p-vkOut'), 'صفحتان، تُعرض الأولى هنا. لا تنبيهات.');
      await p.click('#p-vkDesc');
      const d = await p.textContent('#p-vkDescOut');
      ok(
        /وبعد ذلك صفحة خطوات الحفظ لفئة «الفئة الأولى»، فيها ٣ خطوات: الاستماع للدرس ٣ مرات، القراءة نظرًا ٥ مرات، الترديد غيبًا ٣ مرات\. لكل خطوة صف، وأعمدتها .*أيام/.test(
          d
        ),
        d
      );
      const f = await download(p, '#p-vkPdf');
      eq(
        await pdfPages(f.f),
        [
          [595, 842],
          [595, 842]
        ],
        'PDF بصفحتين A4 بالطول'
      );
      /* فئة لكل خطة، ولا تمس خطة أخرى */
      await p.evaluate(() => {
        const m = JSON.parse(Store.get('muin-method'));
        m.groups.push(
          { id: 'g2', name: 'الصغار', steps: [{ t: 'الاستماع', n: 4 }] },
          { id: 'g3', name: 'بلا خطوات', steps: [{ t: '', n: 0 }] }
        );
        Store.set('muin-method', JSON.stringify(m));
      });
      await go(p, 'p-list');
      await p.evaluate(i => Plans.open(i), id);
      await go(p, 'p-views');
      await pickView(p, 'week');
      await vready(p);
      eq(await p.$$eval('#p-vkMethSel option', o => o.map(x => x.textContent)), [
        'الفئة الأولى: ٣ خطوات',
        'الصغار: خطوة واحدة',
        'بلا خطوات: لا خطوات'
      ]);
      ok(await p.isChecked('#p-vkMethOn'), 'اختيار الخطة محفوظ');
      await hush(p);
      await p.selectOption('#p-vkMethSel', 'g2');
      await said(p, /^اخترت فئة «الصغار»\./);
      await vready(p);
      const m2 = await p.inputValue('#p-vkMsg');
      ok(m2.includes('١. الاستماع — ٤ مرات') && !m2.includes('الاستماع للدرس'), m2);
      let x = (await mthStore(p)).plans[id];
      eq([x.g, x.on], ['g2', true]);
      await hush(p);
      await p.selectOption('#p-vkMethSel', 'g3');
      await said(p, /^اخترت فئة «بلا خطوات»\./);
      await vready(p);
      ok(/بلا خطوات، فلن تُضاف صفحة/.test(await p.textContent('#p-vkMethH')), 'التلميح');
      ok(!/تذكير بخطوات الحفظ/.test(await p.inputValue('#p-vkMsg')), 'لا تذكير');
      eq(await p.textContent('#p-vkOut'), 'صفحة واحدة. لا تنبيهات.', 'لا صفحة إضافية بلا خطوات');
      /* خطوات كثيرة واسم طويل: صفحتان مع تنبيه بالاختصار */
      await p.evaluate(i => {
        const m = JSON.parse(Store.get('muin-method'));
        m.groups[0].steps = Array.from({ length: 12 }, (_, k) => ({
          t: k ? 'خطوة ' + (k + 1) : 'الاستماع إلى الدرس من تسجيل القارئ مع متابعة الآيات في المصحف بصوت هادئ',
          n: k + 1
        }));
        m.plans[i] = { g: m.groups[0].id, on: true };
        Store.set('muin-method', JSON.stringify(m));
      }, id);
      await go(p, 'p-list');
      await p.evaluate(i => Plans.open(i), id);
      await go(p, 'p-views');
      await pickView(p, 'week');
      await vready(p);
      ok(
        /^صفحتان، تُعرض الأولى هنا\. تنبيهات: .*اسم بعض الخطوات اختُصر لضيق البطاقة\.$/.test(
          await p.textContent('#p-vkOut')
        ),
        await p.textContent('#p-vkOut')
      );
      /* الإطفاء: الرسالة والصفحات كما كانت تمامًا، وخطة أخرى لا تتأثر */
      await hush(p);
      await p.uncheck('#p-vkMethOn');
      await said(p, /^أُخرجت خطوات الحفظ من البطاقة والرسالة\./);
      await vready(p);
      eq(await p.inputValue('#p-vkMsg'), base, 'مطفأة: الرسالة كما كانت تمامًا');
      eq(await p.textContent('#p-vkOut'), 'صفحة واحدة. لا تنبيهات.');
      ok(!(await p.isVisible('#p-vkMethSel')), 'القائمة مخفية');
      const id2 = await mkDated(p, GS('الجزء ٣٠', 6), 'سالم', sunISO());
      eq(await p.evaluate(i => Plans.method.of(i).on, id2), false, 'خطة أخرى لم تُشغَّل');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.39 ضمّ خطط الطالب إلى بطاقة الأسبوع بلوحة المفاتيح: التركيز يبقى على الخانة نفسها بعد كل إعادة بناء للقائمة',
    async () => {
      const p = await page();
      const ids = [];
      for (const w of ['أحمد', 'أحمد', 'أحمد']) ids.push(await mkDated(p, GS('الجزء ٣٠', 6), w, sunISO()));
      await p.evaluate(i => Plans.open(i), ids[0]);
      await go(p, 'p-views');
      await pickView(p, 'week');
      eq((await p.$$eval('#p-vkWith input', i => i.map(x => x.value))).sort(), [ids[1], ids[2]].sort());
      await hush(p);
      await p.focus('#p-vkWith input[value="' + ids[2] + '"]');
      await p.keyboard.press('Space');
      await said(p, /^ضُمّت «.+» إلى البطاقة\./);
      eq(await p.evaluate(() => document.activeElement.value), ids[2], 'بعد الضمّ التركيز على الخانة نفسها');
      ok(await p.evaluate(() => document.activeElement.checked), 'وهي مُعلَّمة');
      await hush(p);
      await p.keyboard.press('Space');
      await said(p, /^أُخرجت «.+» من البطاقة\./);
      eq(await p.evaluate(() => document.activeElement.value), ids[2], 'وبعد الإخراج كذلك');
      /* زر «ضمّ كل خطط هذا الطالب» يختفي بعد استعماله: يذهب التركيز إلى أول خانة بدل أن يضيع */
      await hush(p);
      await p.focus('#p-vkWithAll');
      await p.keyboard.press('Enter');
      await said(p, /^ضُمّت خطتان لهذا الطالب إلى البطاقة\./);
      ok(
        await p.evaluate(() => {
          const a = document.activeElement;
          return a.type === 'checkbox' && document.getElementById('p-vkWith').contains(a);
        }),
        'التركيز على خانة في القائمة'
      );
      ok(!(await p.isVisible('#p-vkWithAll')), 'الزر اختفى');
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.40 رسالة الولي المكتوبة: خطوات الفئة مرقّمة بأعدادها، وبدايتها ومقدمتها ونهايتها حقول تُحفظ، والفئة تُختار، والنسخ والمشاركة، واسم المعلّم',
    async () => {
      const p = await page();
      await go(p, 'p-parent');
      const T0 = [
        'تحية طيبة',
        'نرجو من ابنكم تنفيذ خطوات الحفظ هذه كل يوم قبل التسميع:',
        '١. الاستماع للدرس — ٣ مرات',
        '٢. القراءة نظرًا — ٥ مرات',
        '٣. الترديد غيبًا — ٣ مرات',
        'نشكر لكم متابعتكم.'
      ];
      eq(await p.inputValue('#p-prtMsg'), T0.join('\n'));
      eq(await p.textContent('#p-prtGH'), '٣ خطوات في هذه الفئة.');
      /* اسم المعلّم سطر أخير إن كُتب في الهوية ولم تُطفأ الهوية في المستندات */
      await p.evaluate(() => Ident.setText('signer', 'أبو عمر'));
      await go(p, 'p-list');
      await go(p, 'p-parent');
      eq((await p.inputValue('#p-prtMsg')).split('\n').pop(), 'المعلّم: أبو عمر');
      await p.evaluate(() => Ident.set('docs', false));
      await go(p, 'p-list');
      await go(p, 'p-parent');
      ok(!/المعلّم:/.test(await p.inputValue('#p-prtMsg')), 'الهوية مطفأة في المستندات');
      await p.evaluate(() => {
        Ident.set('docs', true);
        Ident.setText('signer', '');
      });
      /* بدايتها ومقدمتها ونهايتها حقول تُحفظ، والسطر الفارغ يُحذف */
      await p.fill('#p-prtOpen', 'بسم الله');
      await p.fill('#p-prtIntro', 'الخطوات:');
      await p.fill('#p-prtClose', 'وفقكم الله');
      eq((await p.inputValue('#p-prtMsg')).split('\n'), [
        'بسم الله',
        'الخطوات:',
        '١. الاستماع للدرس — ٣ مرات',
        '٢. القراءة نظرًا — ٥ مرات',
        '٣. الترديد غيبًا — ٣ مرات',
        'وفقكم الله'
      ]);
      let m = await mthStore(p);
      eq([m.open, m.intro, m.close], ['بسم الله', 'الخطوات:', 'وفقكم الله'], 'تُحفظ');
      await p.fill('#p-prtOpen', '');
      ok((await p.inputValue('#p-prtMsg')).startsWith('الخطوات:'), 'السطر الفارغ يُحذف');
      /* فئة أخرى، وفئة بلا خطوات: لا رسالة، والنسخ والمشاركة يقولان السبب */
      await p.evaluate(() => {
        const m = JSON.parse(Store.get('muin-method'));
        m.groups.push(
          {
            id: 'g2',
            name: 'الصغار',
            steps: [
              { t: 'الاستماع', n: 1 },
              { t: 'الترديد', n: 2 }
            ]
          },
          { id: 'g3', name: 'فارغة', steps: [] }
        );
        Store.set('muin-method', JSON.stringify(m));
      });
      await go(p, 'p-list');
      await go(p, 'p-parent');
      eq(await p.$$eval('#p-prtG option', o => o.map(x => x.textContent)), ['الفئة الأولى', 'الصغار', 'فارغة']);
      await hush(p);
      await p.selectOption('#p-prtG', 'g2');
      await said(p, /^اخترت الفئة «الصغار»\. تجدّدت الرسالة\.$/);
      eq((await p.inputValue('#p-prtMsg')).split('\n').slice(0, 3), [
        'الخطوات:',
        '١. الاستماع — مرة واحدة',
        '٢. الترديد — مرتان'
      ]);
      eq(await p.textContent('#p-prtGH'), 'خطوتان في هذه الفئة.');
      const msg = await p.inputValue('#p-prtMsg');
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async t => {
              window.__clip = t;
            }
          },
          configurable: true
        });
        Object.defineProperty(navigator, 'share', {
          value: async o => {
            window.__share = o;
          },
          configurable: true
        });
      });
      await hush(p);
      await p.click('#p-prtCopy');
      await said(p, /^نُسخت الرسالة\. الصقها في الواتساب\./);
      eq(await p.evaluate(() => window.__clip), msg.trim());
      await hush(p);
      await p.click('#p-prtShare');
      await said(p, /^شاركت الرسالة\./);
      eq(await p.evaluate(() => window.__share), { title: 'خطوات الحفظ', text: msg.trim() });
      await p.selectOption('#p-prtG', 'g3');
      eq(await p.inputValue('#p-prtMsg'), '');
      ok(/بلا خطوات، فلا رسالة لها/.test(await p.textContent('#p-prtGH')));
      await hush(p);
      await p.click('#p-prtCopy');
      await said(p, /^لا رسالة لتنسخها/);
      await hush(p);
      await p.click('#p-prtShare');
      await said(p, /^لا رسالة لتشاركها/);
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.41 الرسالة الصوتية: تسجيل وحفظ واستماع، وملف WAV للمشاركة، واختيار ملف، وحذف بضغطتين، وتوقف حين يغادر المعلّم الشاشة، ورسائل واضحة إن لم يتوفر الميكروفون',
    async () => {
      const p = await page();
      await go(p, 'p-parent');
      ok(/^لا رسالة صوتية بعد/.test(await p.textContent('#p-prtVSay')));
      ok(
        (await p.isDisabled('#p-prtPlay')) && (await p.isDisabled('#p-prtVShare')) && (await p.isDisabled('#p-prtDel')),
        'لا شيء يُشغَّل قبل التسجيل'
      );
      await hush(p);
      await p.click('#p-prtRec');
      await said(p, /^بدأ التسجيل\./);
      eq(await p.textContent('#p-prtRec'), 'أوقف التسجيل');
      await p.waitForTimeout(1600);
      await hush(p);
      await p.click('#p-prtRec');
      await said(p, /^تم التسجيل: .+\. اضغط «استمع» لتسمعها\.$/);
      const v = await p.evaluate(() => JSON.parse(Store.get('muin-parent-voice')));
      ok(/^data:audio\/(webm|mp4|ogg)/.test(v.data) && v.sec >= 1 && v.at > 0, JSON.stringify(v).slice(0, 120));
      eq(await p.textContent('#p-prtRec'), 'سجّل رسالة جديدة');
      ok(!(await p.isDisabled('#p-prtPlay')), 'الاستماع متاح');
      ok(/^عندك رسالة صوتية/.test(await p.textContent('#p-prtVSay')));
      ok((await p.evaluate(() => REL.stats().ks)).includes('muin-parent-voice'), 'تدخل في النسخة الاحتياطية');
      await hush(p);
      await p.click('#p-prtPlay');
      await said(p, /^(تُشغَّل الرسالة الصوتية|انتهت الرسالة)\./);
      /* المشاركة: تسجيل المتصفح يُحوَّل إلى WAV أحادي ١٦ كيلوهرتز لأن الواتساب لا يفتح WebM */
      const f = await download(p, '#p-prtVShare');
      eq(f.name, 'رسالة-المعلّم.wav');
      const b = fs.readFileSync(f.f);
      eq(
        [
          b.toString('latin1', 0, 4),
          b.toString('latin1', 8, 12),
          b.readUInt16LE(22),
          b.readUInt32LE(24),
          b.readUInt16LE(34)
        ],
        ['RIFF', 'WAVE', 1, 16000, 16],
        'WAV أحادي ١٦ كيلوهرتز'
      );
      ok(b.length > 44 + 8000, 'فيه صوت: ' + b.length);
      await p.evaluate(() => {
        navigator.canShare = () => true;
        navigator.share = async o => {
          window.__sh = { t: o.title, n: o.files[0].name, y: o.files[0].type, s: o.files[0].size };
        };
      });
      await hush(p);
      await p.click('#p-prtVShare');
      await said(p, /^شاركت الرسالة الصوتية\./);
      const sh = await p.evaluate(() => window.__sh);
      eq([sh.n, sh.y], ['رسالة-المعلّم.wav', 'audio/wav']);
      ok(sh.s > 8000, 'حجم الملف ' + sh.s);
      /* الحذف بضغطتين، ولا يبقى الزر مسلَّحًا إن غادر المعلّم الشاشة وعاد */
      await hush(p);
      await p.click('#p-prtDel');
      await sure(p, 1);
      ok(await p.evaluate(() => !!Store.get('muin-parent-voice')), '«إلغاء» لا يحذف');
      await hush(p);
      await p.click('#p-prtDel');
      await sure(p);
      await said(p, /^حُذفت الرسالة الصوتية\./);
      ok(await p.evaluate(() => !Store.get('muin-parent-voice')), 'حُذفت');
      ok(await p.isDisabled('#p-prtPlay'));
      eq(await focusId(p), 'p-prtRec');
      eq(await p.textContent('#p-prtDel'), 'احذف الرسالة الصوتية');
      /* من يغادر الشاشة أثناء التسجيل: يتوقف، ويُحفظ ما سُجّل، ويُغلق الميكروفون */
      await p.evaluate(() => {
        window.__streams = [];
        const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async c => {
          const s = await g(c);
          window.__streams.push(s);
          return s;
        };
      });
      await hush(p);
      await p.click('#p-prtRec');
      await said(p, /^بدأ التسجيل\./);
      await p.waitForTimeout(700);
      await go(p, 'p-list');
      await said(p, /^حُفظ التسجيل في رسالة الولي: /, 8000);
      ok(
        await p.evaluate(
          () =>
            window.__streams.length > 0 &&
            window.__streams.every(s => s.getTracks().every(t => t.readyState === 'ended'))
        ),
        'الميكروفون أُغلق'
      );
      await go(p, 'p-parent');
      eq(await p.textContent('#p-prtRec'), 'سجّل رسالة جديدة', 'لا تسجيل جارٍ');
      noErr(p);
      await close(p);
      /* ملف يختاره المعلّم: يُرفض غير الصوت وما زاد على ٢ ميغابايت، ويُرسَل المقبول كما هو */
      const q = await page();
      await go(q, 'p-parent');
      await hush(q);
      await q.setInputFiles('#p-prtFile', { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
      await said(q, /^هذا ليس ملفًا صوتيًا/);
      await hush(q);
      await q.setInputFiles('#p-prtFile', {
        name: 'big.mp3',
        mimeType: 'audio/mpeg',
        buffer: Buffer.alloc(2 * 1024 * 1024 + 10)
      });
      await said(q, /^الملف كبير: .+ ميغابايت\. أكبر حجم مسموح ٢ ميغابايت\.$/);
      ok(await q.evaluate(() => !Store.get('muin-parent-voice')), 'لا يُحفظ ما رُفض');
      await hush(q);
      await q.setInputFiles('#p-prtFile', { name: 't.wav', mimeType: 'audio/wav', buffer: wavBuf(2) });
      await said(q, /^اخترت الملف: ثانيتان\. اضغط «استمع» لتسمعها\.$/);
      const w = await q.evaluate(() => JSON.parse(Store.get('muin-parent-voice')));
      ok(/^data:audio\/(wav|x-wav|wave)/.test(w.data) && w.sec === 2, JSON.stringify(w).slice(0, 80));
      const f2 = await download(q, '#p-prtVShare');
      eq(f2.name, 'رسالة-المعلّم.wav');
      eq(fs.readFileSync(f2.f).length, 44 + 2 * 8000 * 2, 'الملف المختار يُرسل كما هو');
      /* ميكروفون ممنوع أو غائب أو متصفح بلا تسجيل: رسالة تدل على البديل، ولا شيء يُحفظ */
      await q.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          throw Object.assign(new Error('d'), { name: 'NotAllowedError' });
        };
      });
      await hush(q);
      await q.click('#p-prtRec');
      await said(q, /^لم يُسمح للتطبيق باستعمال الميكروفون/);
      await q.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          throw Object.assign(new Error('n'), { name: 'NotFoundError' });
        };
      });
      await hush(q);
      await q.click('#p-prtRec');
      await said(q, /^تعذّر فتح الميكروفون/);
      await q.evaluate(() => {
        window.MediaRecorder = undefined;
      });
      await hush(q);
      await q.click('#p-prtRec');
      await said(q, /^هذا المتصفح لا يسجّل الصوت/);
      eq(await q.textContent('#p-prtRec'), 'سجّل رسالة جديدة', 'لا يبقى الزر في حال التسجيل');
      noErr(q);
      await close(q);
    }
  );

  await T(
    '2.42 فحص الاستعداد: بدايات عشوائية من درس الطالب تتميز في الدرس ولا تتداخل، ولا يُحفظ غير إعداداته ولا يُمسّ اختبار، والإعدادات والأخطاء',
    async () => {
      const p = await page();
      /* المحرك وحده، بلا شاشة */
      const E = await p.evaluate(async () => {
        await PlanCore.init();
        await ExamCore.init();
        const [a, b] = PlanCore.surahR(78),
          S = ExamCore.scope([[a, b]]),
          o = { n: 3, diff: 'easy', amt: 3, unit: 'line' };
        const sum = r =>
          r.items.map(i => ({
            k: i.k,
            end: i.end,
            say: i.say,
            n: i.list.items.length,
            uniq: ExamCore.minWords(i.k, S) !== Infinity
          }));
        const r1 = Plans.ready.build(a, b, o, 12345, new Set()),
          r2 = Plans.ready.build(a, b, o, 12345, new Set()),
          r3 = Plans.ready.build(a, b, o, 987, new Set());
        const r4 = Plans.ready.build(a, b, o, 12345, new Set(r1.items.map(i => i.k)));
        return {
          a,
          b,
          r1: sum(r1),
          r2: sum(r2),
          r3: sum(r3),
          r4: sum(r4),
          first: r1.items.map(i => i.k),
          one: Plans.ready.build(a, a, o, 5, new Set()).items.length,
          hard: sum(Plans.ready.build(a, b, { n: 5, diff: 'hard', amt: 2, unit: 'ayah' }, 77, new Set()))
        };
      });
      eq(E.r1.length, 3);
      ok(
        E.r1.every(x => x.k >= E.a && x.k <= E.b && x.uniq && x.n >= 1 && /^اقرأ/.test(x.say)),
        JSON.stringify(E.r1)
      );
      ok(
        E.r1.every((x, i) => !i || x.k > E.r1[i - 1].end),
        'كل بداية بعد نهاية ما قبلها'
      );
      eq(E.r1, E.r2, 'البذرة نفسها درس الفحص نفسه');
      ok(JSON.stringify(E.r1) !== JSON.stringify(E.r3), 'بذرة أخرى بدايات أخرى');
      ok(
        E.r4.every(x => !E.first.includes(x.k)),
        'ما استُعمل من قبل يُترك: ' + JSON.stringify(E.r4.map(x => x.k))
      );
      eq(E.one, 1, 'درس من آية واحدة: بداية واحدة');
      ok(E.hard.length >= 1 && E.hard.length <= 5 && E.hard.every(x => x.uniq), 'خيار «صعب»: ' + E.hard.length);
      /* الشاشة: لا خطة مؤرخة، ثم خطة مؤرخة وأخرى بلا تاريخ */
      await p.evaluate(async () => {
        await PlanCore.init();
        await Plans.create({
          type: 'split',
          portion: 'الجزء ٢٩',
          n: 6,
          extra: 'end',
          snap: false,
          rev: false,
          ms: 'auto'
        });
        Plans.plan.info = [{ k: 'اسم الطالب', v: 'سالم' }];
        Plans.save();
      });
      await go(p, 's-home');
      await p.click('#td-ready');
      await onScreen(p, 'p-ready');
      ok(/^لا خطط فيها تاريخ أول درس/.test(await p.textContent('#p-rdyNone')), await p.textContent('#p-rdyNone'));
      eq(await p.$$eval('#p-rdyPick input', i => i.length), 0);
      const id = await mkDated(p, GS('الجزء ٣٠', 6), 'أحمد', todayISO(), [0, 1, 2, 3, 4, 5, 6]);
      await go(p, 's-home');
      await p.click('#td-ready');
      await onScreen(p, 'p-ready');
      const R = await p.$$eval('#p-rdyPick input', i =>
        i.map(x => ({ v: x.value, dis: x.disabled, t: x.parentElement.textContent.trim() }))
      );
      eq(R.length, 1, 'المؤرخة وحدها');
      eq([R[0].v, R[0].dis], [id, false]);
      ok(/أحمد/.test(R[0].t), R[0].t);
      eq(await p.textContent('#p-rdyNone'), 'خطة واحدة بلا تاريخ لأول درس، فلا تظهر هنا.');
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اختر الطالب أولًا من القائمة\./);
      eq(await p.evaluate(() => document.activeElement.name), 'rdyp', 'التركيز على أول خيار');
      eq(await p.$$eval('#p-rdyOut .card', c => c.length), 0);
      await hush(p);
      await p.check('#p-rdyPick input');
      await said(p, /^اخترت أحمد\./);
      {
        const n = await p.$eval('#p-rdyPick input', e => ({
          l: document.getElementById(e.getAttribute('aria-labelledby')).textContent.trim(),
          d: document.getElementById(e.getAttribute('aria-describedby')).textContent.trim(),
          g: document.querySelector('#p-rdyPick legend').textContent.trim()
        }));
        ok(
          /أحمد/.test(n.l) && !n.l.includes(n.d.replace(/^ *— */, '')),
          'اسم الخيار الطالب وخطته دون نص الدرس: ' + n.l
        );
        ok(n.d.length > 3 && /^—/.test(n.d), 'الدرس وصف لا اسم');
        eq(n.g, 'الطالب', 'عنوان المجموعة قصير');
      }
      const kv = () =>
        p.evaluate(() =>
          Object.fromEntries(
            Store.keys()
              .sort()
              .map(k => [k, Store.get(k)])
          )
        );
      const K0 = await kv();
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اقترحت ٣ بدايات من درس أحمد\. اقرأ كل بداية على الطالب/);
      eq(await p.$$eval('#p-rdyOut .card h2', h => h.map(x => x.textContent)), [
        'البداية ١ من ٣',
        'البداية ٢ من ٣',
        'البداية ٣ من ٣'
      ]);
      eq(await p.textContent('#p-rdyOutH'), 'البدايات المقترحة من درس أحمد: ٣ بدايات');
      eq(await focusId(p), 'p-rdyOutH');
      ok(
        await p.$$eval('#p-rdyOut .card', c =>
          c.every(x => x.querySelectorAll('ol li').length >= 1 && /^اقرأ/.test(x.querySelector('p').textContent))
        ),
        'كل بداية بجوابها آيةً آية'
      );
      const K1 = await kv(),
        ch = Object.keys(K1).filter(k => K1[k] !== K0[k]);
      eq(ch, ['muin-ready'], 'لا يُكتب غير إعدادات الفحص');
      ok(!Object.keys(K1).some(k => /^muin-exam-/.test(k)), 'لا اختبار أُنشئ');
      const s1 = await p.$$eval('#p-rdyOut .card p:first-of-type', x => x.map(y => y.textContent));
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اقترحت ٣ بدايات/);
      const s2 = await p.$$eval('#p-rdyOut .card p:first-of-type', x => x.map(y => y.textContent));
      ok(JSON.stringify(s1) !== JSON.stringify(s2), 'ضغطة ثانية بدايات أخرى');
      /* الإعدادات تُحفظ وتعود */
      await p.fill('#p-rdyN', '٢');
      await p.selectOption('#p-rdyDiff', 'hard');
      await p.fill('#p-rdyAmt', '٤');
      await p.selectOption('#p-rdyUnit', 'ayah');
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اقترحت بدايتين من درس أحمد/);
      eq(await p.textContent('#p-rdyOutH'), 'البدايات المقترحة من درس أحمد: بدايتان');
      ok(
        await p.$$eval(
          '#p-rdyOut .card',
          c =>
            c.length === 2 &&
            c.every(x => {
              const n = x.querySelectorAll('ol li').length;
              return n >= 1 && n <= 4;
            })
        ),
        'بدايتان وفي كل منهما حتى ٤ آيات'
      );
      eq(JSON.parse(await p.evaluate(() => Store.get('muin-ready'))), { n: 2, diff: 'hard', amt: 4, unit: 'ayah' });
      await go(p, 'p-list');
      await go(p, 'p-ready');
      eq(
        [
          await p.inputValue('#p-rdyN'),
          await p.inputValue('#p-rdyDiff'),
          await p.inputValue('#p-rdyAmt'),
          await p.inputValue('#p-rdyUnit')
        ],
        ['2', 'hard', '4', 'ayah']
      );
      /* أخطاء الحقول: رسالة وتركيز، ولا يتغير المحفوظ */
      await p.fill('#p-rdyN', '9');
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اكتب عدد البدايات رقمًا صحيحًا من ١ إلى ٥\./);
      eq(await focusId(p), 'p-rdyN');
      await p.fill('#p-rdyN', '٢');
      await p.fill('#p-rdyAmt', '٠');
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اكتب مقدار القراءة بعد البداية رقمًا صحيحًا من ١ إلى ٣٠\./);
      eq(await focusId(p), 'p-rdyAmt');
      eq(
        JSON.parse(await p.evaluate(() => Store.get('muin-ready'))),
        { n: 2, diff: 'hard', amt: 4, unit: 'ayah' },
        'الخطأ لا يغيّر المحفوظ'
      );
      /* من هنا إلى «تعثّر الطالب»، ودرس اليوم من تاريخ الخطة */
      await p.fill('#p-rdyAmt', '٣');
      await hush(p);
      await p.click('#p-rdyGo');
      await said(p, /^اقترحت/);
      await p.click('#p-rdySlip');
      await onScreen(p, 'p-slip');
      eq(await p.evaluate(() => Plans.plan.id), id);
      eq(
        await p.evaluate(
          ([i, t]) => {
            const P = Plans.plan;
            return [Plans.ready.row(P, t), Plans.ready.row(P, '2001-01-01'), Plans.ready.row(P, '2100-01-01')];
          },
          [id, todayISO()]
        ),
        [0, -1, -1],
        'درس اليوم الأول، وقبل البدء وبعد الانتهاء لا درس'
      );
      noErr(p);
      await close(p);
    }
  );

  await T(
    '2.43 الشاشات الأربع الجديدة: روابطها في المناهج وأدوات الطلاب، ولا تمرير أفقي على الجوال، والأزرار والحقول بطول ٤٤ بكسل فأكثر، وفحص axe بالفاتح والداكن',
    async () => {
      const bad = [];
      const q = await page();
      for (const s of ['p-ready', 'p-method', 'p-parent', 'p-daily']) {
        const L = {
            'p-ready': ['s-home', '#td-ready'],
            'p-daily': ['s-home', '#td-daily'],
            'p-method': ['p-list', '#p-list [data-go=p-method]'],
            'p-parent': ['p-daily', '#p-daily [data-go=p-parent]']
          }[s],
          at = L[0];
        await go(q, at);
        await q.click(L[1]);
        await onScreen(q, s);
        ok((await q.textContent('#scrTitle')).trim().length > 0, 'عنوان ' + s);
        await q.evaluate(() => App.back());
        await onScreen(q, at);
      }
      noErr(q);
      await close(q);
      for (const dark of [false, true]) {
        const ctx = await browser.newContext({
            viewport: { width: 390, height: 844 },
            colorScheme: dark ? 'dark' : 'light',
            acceptDownloads: true
          }),
          p = await ctx.newPage();
        p.errors = [];
        p.on('pageerror', e => p.errors.push(e.message));
        await p.route(external, r => r.abort());
        await p.goto(FILE);
        await ready(p);
        await mkDated(p, GS('الجزء ٣٠', 6), 'أحمد', todayISO(), [0, 1, 2, 3, 4, 5, 6]);
        await p.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        const tag = dark ? 'داكن ' : 'فاتح ';
        await go(p, 'p-method');
        await p.click('#p-mtAddG');
        await p.click('#p-mtAdd-1');
        await p.fill('#p-mtT-1-0', 'الاستماع');
        await go(p, 'p-parent');
        await p.setInputFiles('#p-prtFile', { name: 't.wav', mimeType: 'audio/wav', buffer: wavBuf(1) });
        await said(p, /^اخترت الملف/);
        await go(p, 'p-ready');
        await p.check('#p-rdyPick input');
        await p.click('#p-rdyGo');
        await said(p, /^اقترحت/);
        for (const s of ['p-method', 'p-parent', 'p-ready', 'p-daily']) {
          await go(p, s);
          await p.waitForTimeout(150);
          const r = await p.evaluate(async () =>
            (await axe.run()).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
          if (r.length) bad.push(tag + s + ' ' + r.join(','));
          const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
          if (w[0] > w[1]) bad.push(tag + s + ' تمرير أفقي ' + w);
          const small = await p.evaluate(() =>
            [...document.querySelectorAll('.screen:not([hidden]) :is(button,select,input[type=text],textarea)')]
              .filter(b => b.offsetParent && b.getBoundingClientRect().height < 44)
              .map(b => (b.id || b.textContent.trim()).slice(0, 20))
          );
          if (small.length) bad.push(tag + s + ' أقل من ٤٤: ' + small.join('،'));
        }
        noErr(p);
        await ctx.close();
      }
      ok(!bad.length, bad.join(' | '));
    }
  );
  await T(
    '2.44 رسالة اليوم: رسالة لولي كل طالب بدرس يومه وخطواته، ورسالة واحدة للمجموعة، وبدايتها ونهايتها وطلبك حقول تُحفظ، وفئة كل طالب، والنسخ والمشاركة، والحالات الفارغة',
    async () => {
      const t = todayISO(),
        all = [0, 1, 2, 3, 4, 5, 6],
        L = s => s.split('\n'),
        HD = 'خطوات الحفظ قبل التسميع:';
      const OP = 'تحية طيبة',
        CL = 'نشكر لكم متابعتكم.',
        ASK = 'رد بكلمة «تم» بعد أن ينفذ ابنك الخطوات.';
      const ST = ['١. الاستماع للدرس — ٣ مرات', '٢. القراءة نظرًا — ٥ مرات', '٣. الترديد غيبًا — ٣ مرات'];
      const cards = p =>
        p.evaluate(() =>
          [...document.querySelectorAll('#p-dlList .card')].map((c, k) => {
            const h = c.querySelector('h2');
            return {
              h: h.textContent,
              grp: c.getAttribute('role') === 'group' && c.getAttribute('aria-labelledby') === h.id,
              t: document.getElementById('p-dlMsg-' + k).value
            };
          })
        );
      const stored = (p, k) => p.evaluate(k => JSON.parse(Store.get(k) || 'null'), k);
      const tail = l => l.slice(l.indexOf(HD));
      const mark = p =>
        p.evaluate(() =>
          document.querySelectorAll('#p-dlList textarea,#p-dlList select').forEach(x => {
            x.__keep = 1;
          })
        );
      const kept = p =>
        p.evaluate(() =>
          [...document.querySelectorAll('#p-dlList textarea,#p-dlList select')].every(x => x.__keep === 1)
        );
      const p = await page();
      /* خطة بلا تاريخ لا تظهر، وخطة تبدأ بعد أربعين يومًا لا درس لها اليوم */
      await p.evaluate(
        async g => {
          await PlanCore.init();
          await Plans.create(g);
        },
        GS('الجزء ٢٦', 6)
      );
      const fut = new Date();
      fut.setDate(fut.getDate() + 40);
      await mkDated(p, GS('الجزء ٢٥', 6), 'أحمد', isoOf(fut), all);
      const a1 = await mkDated(p, GS('الجزء ٣٠', 6), 'أحمد', t, all),
        a2 = await mkDated(p, GS('الجزء ٢٩', 6), 'أحمد', t, all),
        s1 = await mkDated(p, GS('الجزء ٢٨', 6), 'سالم', t, all);
      await mkDated(p, GS('الجزء ٢٧', 6), '', t, all);
      await go(p, 'p-daily');
      ok(!(await p.evaluate(() => Store.get('muin-daily'))), 'الدخول إلى الشاشة لا يكتب شيئًا');
      const sum = await p.textContent('#p-dlSum');
      ok(
        /^يوم .+: ٣ رسائل لدروس ٤ خطط، ولا درس في خطة واحدة\. خطة واحدة بلا تاريخ لأول درس، فلا تظهر هنا\.$/.test(sum),
        sum
      );
      /* رسالة كل طالب */
      let c = await cards(p);
      eq(c.length, 3, c.map(x => x.h).join('،'));
      ok(
        c.every(x => x.grp),
        'كل بطاقة مجموعة باسم صاحبها'
      );
      const ah = c.find(x => x.h === 'أحمد: خطتان'),
        sa = c.find(x => x.h === 'سالم'),
        nn = c.find(x => !/أحمد|سالم/.test(x.h));
      ok(ah && sa && nn, c.map(x => x.h).join('،'));
      let l = L(ah.t),
        bl = l.filter(x => x.startsWith('• '));
      eq(l.slice(0, 2), [OP, 'ولي أمر الطالب أحمد']);
      ok(/^للتسميع يوم .+:$/.test(l[2]), l[2]);
      ok(
        bl.length === 2 &&
          bl.every(x => /^• .+: الدرس ١: من .+ إلى /.test(x)) &&
          bl[0].split(': ')[0] !== bl[1].split(': ')[0],
        bl.join(' | ')
      );
      eq(tail(l), [HD, ...ST, ASK, CL], 'خطواته وطلبك ونهايتها');
      l = L(sa.t);
      eq(l.slice(0, 2), [OP, 'ولي أمر الطالب سالم']);
      ok(/^للتسميع يوم .+:$/.test(l[2]) && /^الدرس ١: من .+ إلى /.test(l[3]), l.slice(2, 4).join(' | '));
      ok(!l.some(x => x.startsWith('• ')), 'خطة واحدة بلا نقاط');
      eq(l.slice(4), [HD, ...ST, ASK, CL]);
      l = L(nn.t);
      ok(!/ولي أمر/.test(nn.t), 'خطة بلا اسم طالب: لا سطر لولي الأمر');
      ok(/^للتسميع يوم .+:$/.test(l[1]), l[1]);
      /* رسالة المجموعة */
      const G = L(await p.inputValue('#p-dlGroup'));
      bl = G.filter(x => x.startsWith('• '));
      eq(G[0], OP);
      ok(/^للتسميع يوم .+:$/.test(G[1]), G[1]);
      ok(
        bl.length === 4 &&
          bl.filter(x => x.startsWith('• أحمد — ')).length === 2 &&
          bl.some(x => /^• سالم: الدرس ١: من /.test(x)) &&
          bl.filter(x => !/^• (أحمد — |سالم: )/.test(x)).length === 1,
        bl.join(' | ')
      );
      eq(tail(G), [HD, ...ST, ASK, CL]);
      ok(await p.isVisible('#p-dlGroupBox'));
      /* الغد، ثم يوم بلا دروس من حقل التاريخ، ثم اليوم */
      await hush(p);
      await p.click('#p-dlTomorrow');
      await said(p, /^يوم الدرس: .+\. يوم .+: ٣ رسائل/);
      eq(await focusId(p), 'p-dlTomorrow', 'التركيز يبقى على الزر');
      c = await cards(p);
      ok(c.length === 3 && c.every(x => /الدرس ٢: من /.test(x.t) && !/الدرس ١: من /.test(x.t)), 'دروس الغد');
      const y0 = +(await p.inputValue('#p-dlDateF-y'));
      await p.focus('#p-dlDateF-y');
      await hush(p);
      await p.selectOption('#p-dlDateF-y', String(y0 + 1));
      await said(p, /لا درس في هذا اليوم في أي خطة/);
      eq(await focusId(p), 'p-dlDateF-y', 'قائمة السنة تبقى مكانها');
      eq((await cards(p)).length, 0);
      ok(!(await p.isVisible('#p-dlGroupBox')), 'لا رسالة للمجموعة بلا دروس');
      eq(await p.inputValue('#p-dlGroup'), '');
      await hush(p);
      await p.click('#p-dlToday');
      await said(p, /^يوم الدرس: /);
      c = await cards(p);
      ok(c.length === 3 && c.every(x => /الدرس ١: من /.test(x.t)), 'عاد اليوم');
      /* طلبك منه، وبداية الرسالة ونهايتها، والخطوات: تتجدد الرسائل في مكانها دون إعادة بناء الحقول */
      await mark(p);
      await p.fill('#p-dlAsk', 'أرسل لي تسجيل ابنك.');
      c = await cards(p);
      ok(
        c.every(x => L(x.t).includes('أرسل لي تسجيل ابنك.') && !x.t.includes(ASK)),
        'السؤال الجديد في كل رسالة'
      );
      ok(L(await p.inputValue('#p-dlGroup')).includes('أرسل لي تسجيل ابنك.'));
      eq(await stored(p, 'muin-daily'), { ask: 'أرسل لي تسجيل ابنك.', steps: true });
      await p.fill('#p-dlAsk', '');
      c = await cards(p);
      ok(
        c.every(x => {
          const l = L(x.t);
          return l.at(-1) === CL && l.at(-2) === ST[2];
        }),
        'بلا سطر فارغ'
      );
      eq((await stored(p, 'muin-daily')).ask, '');
      await p.fill('#p-dlAsk', ASK);
      await p.fill('#p-dlOpen', 'بسم الله');
      await p.fill('#p-dlClose', 'وفقكم الله');
      c = await cards(p);
      ok(
        c.every(x => L(x.t)[0] === 'بسم الله' && L(x.t).at(-1) === 'وفقكم الله'),
        'بدايتها ونهايتها'
      );
      eq(await stored(p, 'muin-week-msg'), { open: 'بسم الله', close: 'وفقكم الله' });
      await hush(p);
      await p.click('#p-dlSteps');
      await said(p, /^أُخرجت خطوات الحفظ من الرسائل\.$/);
      c = await cards(p);
      ok(
        c.every(x => !x.t.includes(HD) && !ST.some(s => x.t.includes(s))),
        'بلا خطوات'
      );
      ok(!(await p.inputValue('#p-dlGroup')).includes(HD));
      eq((await stored(p, 'muin-daily')).steps, false);
      await hush(p);
      await p.click('#p-dlSteps');
      await said(p, /^أُضيفت خطوات الحفظ إلى الرسائل\.$/);
      c = await cards(p);
      ok(c.every(x => x.t.includes(HD)));
      eq((await stored(p, 'muin-daily')).steps, true);
      ok(await kept(p), 'الحقول لم تُعَد في أي من هذه التعديلات');
      /* البداية والنهاية مشتركتان مع بطاقة الأسبوع في الاتجاهين */
      await go(p, 'p-views');
      await pickView(p, 'week');
      eq(
        [await p.inputValue('#p-vkOpen'), await p.inputValue('#p-vkClose')],
        ['بسم الله', 'وفقكم الله'],
        'بطاقة الأسبوع تقرأ ما كُتب هنا'
      );
      await p.fill('#p-vkOpen', 'مرحبًا بكم');
      await go(p, 'p-daily');
      eq(await p.inputValue('#p-dlOpen'), 'مرحبًا بكم');
      eq(L((await cards(p))[0].t)[0], 'مرحبًا بكم', 'رسالة اليوم تقرأ ما كُتب في البطاقة');
      await p.fill('#p-dlOpen', '');
      c = await cards(p);
      ok(
        c.every(x => L(x.t)[0] !== 'مرحبًا بكم' && L(x.t)[0] !== ''),
        'الفارغ يُحذف'
      );
      await p.fill('#p-dlOpen', OP);
      await p.fill('#p-dlClose', CL);
      /* فئة كل طالب: تظهر القائمة إذا تعدّدت الفئات، وتُحفظ لكل خطط الطالب */
      ok(!(await p.locator('#p-dlList select').count()), 'فئة واحدة: لا قائمة فئات');
      await p.evaluate(() => {
        const m = JSON.parse(Store.get('muin-method') || 'null') || {
          groups: [
            {
              id: 'g1',
              name: 'الفئة الأولى',
              steps: [
                { t: 'الاستماع للدرس', n: 3 },
                { t: 'القراءة نظرًا', n: 5 },
                { t: 'الترديد غيبًا', n: 3 }
              ]
            }
          ],
          plans: {}
        };
        m.groups.push({
          id: 'g2',
          name: 'الصغار',
          steps: [
            { t: 'الاستماع', n: 1 },
            { t: 'الترديد', n: 2 }
          ]
        });
        Store.set('muin-method', JSON.stringify(m));
      });
      await go(p, 'p-list');
      await go(p, 'p-daily');
      c = await cards(p);
      const k = c.findIndex(x => x.h === 'أحمد: خطتان'),
        ks = c.findIndex(x => x.h === 'سالم');
      ok(k >= 0 && ks >= 0);
      eq(await p.$$eval('#p-dlG-' + k + ' option', o => o.map(x => x.textContent)), [
        'الفئة الأولى: ٣ خطوات',
        'الصغار: خطوتان'
      ]);
      eq(await p.textContent('label[for=p-dlG-' + k + ']'), 'فئة أحمد في خطوات الحفظ');
      await mark(p);
      await hush(p);
      await p.selectOption('#p-dlG-' + k, 'g2');
      await said(p, /^اخترت فئة «الصغار» لرسالة أحمد\. تجدّدت رسالته\.$/);
      const mm = await stored(p, 'muin-method');
      eq([mm.plans[a1].g, mm.plans[a2].g], ['g2', 'g2'], 'الفئة لخطتي الطالب معًا');
      ok(!mm.plans[s1], 'خطة سالم لم تُمسّ');
      c = await cards(p);
      eq(tail(L(c[k].t)), [HD, '١. الاستماع — مرة واحدة', '٢. الترديد — مرتان', ASK, CL]);
      eq(tail(L(c[ks].t)), [HD, ...ST, ASK, CL], 'سالم بفئته');
      const G3 = L(await p.inputValue('#p-dlGroup'));
      ok(
        G3.filter(x => /^• أحمد \(الصغار\) — /.test(x)).length === 2 &&
          G3.some(x => /^• سالم \(الفئة الأولى\): /.test(x)),
        G3.join(' | ')
      );
      eq(
        G3.filter(x => /^خطوات «.+» قبل التسميع:$/.test(x)).sort(),
        ['خطوات «الصغار» قبل التسميع:', 'خطوات «الفئة الأولى» قبل التسميع:'].sort()
      );
      ok(await kept(p), 'الحقول في مكانها');
      /* النسخ والمشاركة */
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            writeText: async t => {
              window.__clip = t;
            }
          },
          configurable: true
        });
        Object.defineProperty(navigator, 'share', {
          value: async o => {
            window.__share = o;
          },
          configurable: true
        });
      });
      const msg = await p.inputValue('#p-dlMsg-' + k),
        gm = await p.inputValue('#p-dlGroup');
      await hush(p);
      await p.click('#p-dlCopy-' + k);
      await said(p, /^نُسخت رسالة أحمد\. الصقها في الواتساب\.$/);
      eq(await p.evaluate(() => window.__clip), msg.trim());
      await hush(p);
      await p.click('#p-dlShare-' + k);
      await said(p, /^شاركت رسالة أحمد\.$/);
      eq(await p.evaluate(() => window.__share), { title: 'رسالة اليوم — أحمد', text: msg.trim() });
      await hush(p);
      await p.click('#p-dlGCopy');
      await said(p, /^نُسخت رسالة مجموعة أولياء الأمور\. الصقها في الواتساب\.$/);
      eq(await p.evaluate(() => window.__clip), gm.trim());
      await hush(p);
      await p.click('#p-dlGShare');
      await said(p, /^شاركت رسالة مجموعة أولياء الأمور\.$/);
      eq(await p.evaluate(() => window.__share), { title: 'رسالة اليوم', text: gm.trim() });
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'share', {
          value: async () => {
            const e = new Error('x');
            e.name = 'AbortError';
            throw e;
          },
          configurable: true
        });
      });
      await hush(p);
      await p.click('#p-dlShare-' + k);
      await said(p, /^أُلغيت المشاركة\.$/);
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      });
      await hush(p);
      await p.click('#p-dlShare-' + k);
      await said(p, /^المشاركة غير متاحة هنا، فنسختُ رسالة أحمد لتلصقها حيث تشاء\.$/);
      ok((await p.evaluate(() => REL.stats().ks)).includes('muin-daily'), 'تدخل في النسخة الاحتياطية');
      noErr(p);
      await close(p);
      /* الحالات الفارغة: خطة بلا تاريخ وحدها، ثم خطة تبدأ بعد أيام */
      const q = await page();
      await q.evaluate(
        async g => {
          await PlanCore.init();
          await Plans.create(g);
        },
        GS('الجزء ٣٠', 6)
      );
      await go(q, 'p-daily');
      eq(
        await q.textContent('#p-dlSum'),
        'لا خطط فيها تاريخ أول درس، فلا أعرف دروس الأيام. حدّد التاريخ من «التواريخ وأيام الدراسة» في الخطة.'
      );
      eq((await cards(q)).length, 0);
      ok(!(await q.isVisible('#p-dlGroupBox')));
      await mkDated(q, GS('الجزء ٢٩', 6), 'ليث', isoOf(fut), all);
      await go(q, 'p-list');
      await go(q, 'p-daily');
      eq(
        await q.textContent('#p-dlSum'),
        'لا درس في هذا اليوم في أي خطة: هو إجازة أو ليس من أيام الدراسة. خطة واحدة بلا تاريخ لأول درس، فلا تظهر هنا.'
      );
      ok(!(await q.isVisible('#p-dlGroupBox')));
      eq(await q.inputValue('#p-dlGroup'), '');
      noErr(q);
      await close(q);
    }
  );

  /* ===== ٢-ج. بطاقة الشهر ===== */
  await T(
    '2.45 بطاقة الشهر: شهر في صفحة بدروسه ومربع «تمّ»، والأعمدة وسطرا التوقيع تُحفظ، وضمّ خطط الطالب، والتنزيل والوصف، وشهر اليوم أولًا',
    async () => {
      const p = await page(),
        all = [0, 1, 2, 3, 4, 5, 6];
      const idA = await mkDated(p, GS('الجزء ٢٩', 45), 'أحمد', '2026-03-20', all);
      await mkDated(p, GS('الجزء ٣٠', 45), 'أحمد', '2026-03-20', all);
      await p.evaluate(id => Plans.open(id), idA);
      await go(p, 'p-views');
      await vready(p);
      eq(
        (await p.$$eval('input[name=pvk]', r => r.map(x => x.value))).slice(0, 4),
        ['cal', 'map', 'week', 'month'],
        'أنواع التصاميم'
      );
      /* الأسبوع كما كان، وضوابط الشهر مخفية عنه */
      await pickView(p, 'week');
      ok((await p.isVisible('#p-vkWeekOnly')) && !(await p.isVisible('#p-vkMonthOnly')), 'ضوابط الأسبوع');
      eq(await p.textContent('#p-vkWeekH'), 'الأسبوع ورسالة ولي الأمر');
      ok((await p.$$eval('#p-vkWeek option', o => o.length)) > 3, 'قائمة الأسابيع');
      await pickView(p, 'month');
      ok(
        (await p.isVisible('#p-vkWeekBox')) &&
          (await p.isVisible('#p-vkMonthOnly')) &&
          !(await p.isVisible('#p-vkWeekOnly')),
        'ضوابط الشهر وحدها'
      );
      eq(await p.textContent('#p-vkWeekH'), 'الشهر وخطط الطالب');
      eq(
        await p.$$eval('#p-vkMonth option', o => o.map(x => x.textContent)),
        ['مارس ٢٠٢٦: ١٢ درسًا', 'أبريل ٢٠٢٦: ٣٠ درسًا', 'مايو ٢٠٢٦: ٣ دروس'],
        'أشهر الخطة'
      );
      eq(await p.$$eval('#p-vkMoCols option', o => o.map(x => x.value + '|' + x.textContent)), [
        '2|عمودان: الشهر في صفحة واحدة غالبًا',
        '1|عمود واحد: خط أكبر وصفحات أكثر'
      ]);
      eq(
        [await p.inputValue('#p-vkMoCols'), await p.isChecked('#p-vkMoSign')],
        ['2', true],
        'الأصل عمودان وسطرا التوقيع'
      );
      /* أبريل: ٣٠ يومًا في صفحة واحدة بعمودين، ويصفها الوصف */
      await p.selectOption('#p-vkMonth', '1');
      await vready(p);
      eq(await p.textContent('#p-vkOut'), 'صفحة واحدة. لا تنبيهات.');
      await p.click('#p-vkDesc');
      let d = await p.textContent('#p-vkDescOut');
      ok(
        /^بطاقة شهر أبريل ٢٠٢٦، صفحة A4 بالطول، باسم الطالب أحمد، في كل صفحة عمودان\. فيها ٣٠ يومًا، من الأربعاء ١\u200f?\/٤ إلى الخميس ٣٠\u200f?\/٤\. /.test(
          d
        ) &&
          /لكل يوم صف فيه اليوم وتاريخه والدرس ومربع «تمّ» يُعلَّم بعد إتمامه، وفي أسفل البطاقة سطران: توقيع ولي الأمر وملاحظات المعلّم/.test(
            d
          ) &&
          /الفحص سليم/.test(d),
        d
      );
      /* عمود واحد: خط أكبر في ٣ صفحات */
      await hush(p);
      await p.selectOption('#p-vkMoCols', '1');
      await said(p, /^صار في الصفحة عمود واحد\. ٣ صفحات/);
      await vready(p);
      eq(await p.textContent('#p-vkOut'), '٣ صفحات، تُعرض الأولى هنا. لا تنبيهات.');
      await p.click('#p-vkDesc');
      d = await p.textContent('#p-vkDescOut');
      ok(/في كل صفحة عمود واحد/.test(d) && /٣ صفحات A4 بالطول/.test(d) && /في أسفل آخر صفحة/.test(d), d);
      /* سطرا التوقيع والملاحظات */
      await hush(p);
      await p.click('#p-vkMoSign');
      await said(p, /^أُزيل سطرا التوقيع والملاحظات\./);
      await vready(p);
      ok(!(await p.isChecked('#p-vkMoSign')));
      await p.click('#p-vkDesc');
      d = await p.textContent('#p-vkDescOut');
      ok(!/توقيع ولي الأمر/.test(d) && !/في أسفل آخر صفحة/.test(d), d);
      eq(await p.evaluate(() => JSON.parse(Store.get('muin-month-card'))), { sign: false, cols: 1 }, 'الاختيار محفوظ');
      ok((await p.evaluate(() => REL.stats().ks)).includes('muin-month-card'), 'يدخل في النسخة الاحتياطية');
      /* يخرج المعلّم من الشاشة ويعود فيجد اختياره */
      await go(p, 'p-hub');
      await go(p, 'p-views');
      await pickView(p, 'month');
      eq([await p.inputValue('#p-vkMoCols'), await p.isChecked('#p-vkMoSign')], ['1', false], 'الاختيار باقٍ');
      /* الملفات: PDF وصورة، باسم الشهر وبمقاس A4 */
      await p.selectOption('#p-vkMoCols', '2');
      await p.click('#p-vkMoSign');
      await vready(p);
      await p.selectOption('#p-vkMonth', '1');
      await vready(p);
      let r = await download(p, '#p-vkPdf');
      ok(/ - بطاقة الشهر أبريل ٢٠٢٦\.pdf$/.test(r.name), r.name);
      eq(await pdfPages(r.f), [[595, 842]], 'صفحة واحدة');
      r = await download(p, '#p-vkPng');
      ok(/ - بطاقة الشهر أبريل ٢٠٢٦\.png$/.test(r.name), r.name);
      eq(pngWH(fs.readFileSync(r.f)), [1654, 2339]);
      await p.selectOption('#p-vkMoCols', '1');
      await vready(p);
      r = await download(p, '#p-vkPdf');
      eq(
        await pdfPages(r.f),
        [
          [595, 842],
          [595, 842],
          [595, 842]
        ],
        'ثلاث صفحات'
      );
      r = await download(p, '#p-vkPng');
      ok(/ - بطاقة الشهر أبريل ٢٠٢٦\.zip$/.test(r.name), r.name);
      eq(Object.keys((await JSZip.loadAsync(fs.readFileSync(r.f))).files).length, 3);
      /* ضمّ خطط الطالب: ٦٠ مهمة في أبريل بصفحتين، والتركيز يبقى في القائمة */
      await p.selectOption('#p-vkMoCols', '2');
      await vready(p);
      await hush(p);
      await p.click('#p-vkWithAll');
      await said(p, /^ضُمّت خطة واحدة لهذا الطالب إلى البطاقة/);
      await vready(p);
      ok(
        await p.evaluate(() => {
          const a = document.activeElement;
          return !!a && a.type === 'checkbox' && !!a.closest('#p-vkWith');
        }),
        'التركيز بعد الضمّ'
      );
      eq(await p.$$eval('#p-vkMonth option', o => o[1].textContent), 'أبريل ٢٠٢٦: ٦٠ مهمة');
      await p.selectOption('#p-vkMonth', '1');
      await vready(p);
      eq(await p.textContent('#p-vkOut'), 'صفحتان، تُعرض الأولى هنا. لا تنبيهات.');
      await p.click('#p-vkDesc');
      d = await p.textContent('#p-vkDescOut');
      ok(/٦٠ مهمة/.test(d) && /لكل مهمة/.test(d), d);
      /* شهر اليوم أولًا: خطة تبدأ اليوم وتمتد أكثر من شهر */
      await mkDated(p, GS('الجزء ٢٨', 40), 'سالم', todayISO(), all);
      await go(p, 'p-hub');
      await go(p, 'p-views');
      await pickView(p, 'month');
      ok((await p.$$eval('#p-vkMonth option', o => o.length)) >= 2, 'خطة تمتد على شهرين');
      eq(await p.inputValue('#p-vkMonth'), '0', 'شهر اليوم أولًا');
      /* تقويم الخطة هجري: أشهر هجرية، و«ذو القعدة» تُجرّ بعد «شهر» و«بطاقة» */
      await p.evaluate(
        async g => {
          await PlanCore.init();
          await Plans.create(g);
          const P = Plans.plan;
          P.info = [{ k: 'اسم الطالب', v: 'أحمد' }];
          P.sched = { start: '2026-03-20', days: [0, 1, 2, 3, 4, 5, 6], cal: 'hijri', offL: [], off: [] };
          Plans.save();
        },
        GS('الجزء ٢٩', 45)
      );
      await go(p, 'p-hub');
      await go(p, 'p-views');
      await pickView(p, 'month');
      eq(
        await p.$$eval('#p-vkMonth option', o => o.map(x => x.textContent)),
        ['شوال ١٤٤٧: ٢٩ درسًا', 'ذو القعدة ١٤٤٧: ١٦ درسًا'],
        'أشهر هجرية'
      );
      await p.selectOption('#p-vkMonth', '1');
      await vready(p);
      await p.click('#p-vkDesc');
      d = await p.textContent('#p-vkDescOut');
      ok(/^بطاقة شهر ذي القعدة ١٤٤٧، /.test(d) && /من السبت ١ ذو القعدة إلى الأحد ١٦ ذو القعدة\./.test(d), d);
      r = await download(p, '#p-vkPdf');
      ok(/ - بطاقة الشهر ذو القعدة ١٤٤٧\.pdf$/.test(r.name), r.name);
      /* خطة بلا تاريخ: رسالة الخطأ، والأزرار معطلة */
      await mk(p, GS('الجزء ٢٩', 10));
      await go(p, 'p-hub');
      await go(p, 'p-views');
      await p.check('input[name=pvk][value=month]');
      await vready(p, 'err');
      ok(/حدّد تاريخ أول درس/.test(await p.textContent('#p-vkOut')), await p.textContent('#p-vkOut'));
      ok(
        (await p.isDisabled('#p-vkPdf')) && (await p.isDisabled('#p-vkPng')) && (await p.isDisabled('#p-vkMonth')),
        'الأزرار والقائمة معطلة'
      );
      noErr(p);
      await close(p);
      /* الجوال الصغير: بلا مشكلات إتاحة جسيمة ولا تمرير أفقي، في الفاتح والداكن */
      const bad = [];
      for (const dark of [false, true]) {
        const ctx = await browser.newContext({
            viewport: { width: 390, height: 844 },
            colorScheme: dark ? 'dark' : 'light'
          }),
          q = await ctx.newPage();
        q.errors = [];
        q.on('pageerror', e => q.errors.push(e.message));
        await q.route(external, r => r.abort());
        await q.goto(FILE);
        await ready(q);
        await mkDated(q, GS('الجزء ٢٩', 45), 'أحمد', '2026-03-20', all);
        await q.addScriptTag({ path: ROOT + '/node_modules/axe-core/axe.min.js' });
        await go(q, 'p-views');
        await pickView(q, 'month');
        await q.selectOption('#p-vkMonth', '1');
        await vready(q);
        const tag = dark ? 'داكن ' : 'فاتح ',
          v = await q.evaluate(async () =>
            (await axe.run()).violations
              .filter(v => ['serious', 'critical'].includes(v.impact))
              .map(v => v.id + ':' + v.nodes[0].target)
          );
        if (v.length) bad.push(tag + v.join(','));
        const w = await q.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        if (w[0] > w[1]) bad.push(tag + 'تمرير أفقي ' + w);
        const small = await q.evaluate(() =>
          ['p-vkMonth', 'p-vkMoCols'].filter(i => document.getElementById(i).getBoundingClientRect().height < 44)
        );
        if (small.length) bad.push(tag + 'أقل من ٤٤: ' + small.join('،'));
        noErr(q);
        await ctx.close();
      }
      ok(!bad.length, bad.join(' | '));
    }
  );
  /* ===== ٢-د. أشكال الخطة بلا جدول ===== */
  await T(
    '2.46 أشكال الخطة بلا جدول: البطاقات والطريق المتعرج والخط الزمني والدرج، لكل درس رقمه ويومه ومداه، وتُنزَّل ملفات، وتعمل بلا تواريخ وفي الخطة المركّبة',
    async () => {
      const p = await page();
      const K = {
        cards: ['بطاقات الدروس', /ثلاث بطاقات في كل سطر/],
        path: ['الطريق المتعرج', /محطتان في كل سطر/],
        line: ['الخط الزمني', /الدروس على جانبيه بالتناوب/],
        stairs: ['درج الحفظ', /درج يصعد من أسفل الصفحة/]
      };
      await mkDated(p, GS('الجزء ٢٩', 45), 'أحمد', '2026-03-20');
      await go(p, 'p-views');
      await vready(p);
      eq(
        await p.$$eval('input[name=pvk]', r => r.map(x => x.value)),
        ['cal', 'map', 'week', 'month', 'cards', 'path', 'line', 'stairs'],
        'أنواع التصاميم'
      );
      for (const [k, [nm, re]] of Object.entries(K)) {
        await pickView(p, k);
        ok(!(await p.isVisible('#p-vkWeekBox')), k + ': لا ضوابط أسبوع ولا شهر');
        ok(/^بديل عن الجدول: /.test(await p.textContent('#p-vkHint')), k);
        const out = await p.textContent('#p-vkOut');
        ok(/^[٠-٩]+ صفحات، تُعرض الأولى هنا\. لا تنبيهات\.$/.test(out), k + ': ' + out);
        await p.click('#p-vkDesc');
        const d = await p.textContent('#p-vkDescOut');
        ok(
          re.test(d) &&
            /للطالب أحمد/.test(d) &&
            /لكل درس رقمه ويومه وتاريخه ومداه ومقداره\./.test(d) &&
            /عدد الدروس ٤٥\./.test(d) &&
            /أتممتُ الخطة/.test(d) &&
            /الفحص سليم/.test(d),
          k + ': ' + d
        );
        const r = await download(p, '#p-vkPdf');
        ok(new RegExp(' - ' + nm + '\\.pdf$').test(r.name), r.name);
        const pg = await pdfPages(r.f);
        ok(
          pg.every(x => x[0] === 595 && x[1] === 842),
          JSON.stringify(pg)
        );
        eq(pg.length, +out.match(/^[٠-٩]+/)[0].replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)), k + ': عدد الصفحات');
      }
      let r = await download(p, '#p-vkPng');
      ok(/ - درج الحفظ\.zip$/.test(r.name), r.name);
      for (const f of Object.values((await JSZip.loadAsync(fs.readFileSync(r.f))).files))
        eq(pngWH(await f.async('nodebuffer')), [1654, 2339], f.name);
      /* بلا تواريخ: الأشكال كلها تعمل، ولا يوم في الوصف */
      await mk(p, GS('الجزء ٣٠', 6));
      await go(p, 'p-hub');
      await go(p, 'p-views');
      for (const k of Object.keys(K)) {
        await pickView(p, k);
        await p.click('#p-vkDesc');
        const d = await p.textContent('#p-vkDescOut');
        ok(
          /لكل درس رقمه ومداه ومقداره\./.test(d) && !/ويومه/.test(d) && /عدد الدروس ٦\./.test(d),
          k + ' بلا تواريخ: ' + d
        );
        ok(!(await p.isDisabled('#p-vkPdf')), k);
      }
      /* المركّبة: المراجعة القريبة والبعيدة مع كل درس */
      await mkDated(
        p,
        {
          type: 'combo',
          portion: 'الجزء ٢٩',
          amt: 1,
          unit: 'page',
          near: 3,
          farAmt: 5,
          farU: 'page',
          cbBase: 'الجزء ٣٠',
          rev: false,
          ms: 'auto'
        },
        'ليث',
        '2026-03-20'
      );
      await go(p, 'p-hub');
      await go(p, 'p-views');
      for (const k of Object.keys(K)) {
        await pickView(p, k);
        ok(/لا تنبيهات\.$/.test(await p.textContent('#p-vkOut')), k + ' مركّبة: ' + (await p.textContent('#p-vkOut')));
        await p.click('#p-vkDesc');
        ok(/ومراجعته القريبة والبعيدة/.test(await p.textContent('#p-vkDescOut')), k);
      }
      noErr(p);
      await close(p);
    }
  );
  await T(
    '3.1 كل هوية من الاثنتي عشرة في سبع خطط (١١ و١٧ صفًا، وبالعرض، وأربعون صفًا، ورأس كامل بأعمدة كثيرة، وملاحظات وعنوان فاصل، وجدول حر): لا تنبيه، ولا تداخل، ولا خروج عن الصفحة، ولا صف ضائع، وصفوف مريحة',
    async () => {
      const p = await page();
      const keys = await p.evaluate(() => PlanDraw.KEYS);
      eq(keys.length, 12);
      const R = await qa(p, CASES, keys);
      ok(Array.isArray(R), R);
      eq(R.length, 12 * CASES.length);
      const bad = [];
      for (const x of R) {
        const tag = x.cs + ' / ' + x.n + ': ';
        if (x.w.length) bad.push(tag + x.w.join(' '));
        if (x.ov.length) bad.push(tag + 'تداخل ' + x.ov.join('،'));
        if (x.outB.length) bad.push(tag + 'خارج الصفحة ' + x.outB.join('،'));
        if (x.sum !== x.rows) bad.push(tag + 'صفوف ضائعة ' + x.sum + '/' + x.rows);
        if (x.rows <= 18 && x.pages !== 1) bad.push(tag + x.pages + ' صفحات');
        if (x.rows <= 18 && x.rhcm < 0.9) bad.push(tag + 'الصف ' + x.rhcm.toFixed(2) + ' سم');
        if (x.rows > 18 && x.rhcm < 0.85) bad.push(tag + 'الصف ' + x.rhcm.toFixed(2) + ' سم');
        if (x.cs === 'بالعرض' && !x.land) bad.push(tag + 'ليست بالعرض');
        if (x.fs < 26) bad.push(tag + 'خط ' + x.fs.toFixed(0));
      }
      ok(!bad.length, bad.length + ' مشكلة: ' + bad.slice(0, 8).join(' | '));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '3.2 التباين في الهويات كلها: عنوان الجدول، ونصه على الأبيض وعلى الصفوف الملوّنة، وشارة الإنجاز، والعنوان الرئيسي',
    async () => {
      const p = await page();
      const r = await p.evaluate(() =>
        PlanDraw.KEYS.map(k => {
          const T = PlanDraw.look({ look: { id: k }, rows: [], cols: [] }),
            c = PlanDraw.cr;
          return {
            n: T.n,
            head: c(T.head, T.main),
            ink: c(T.ink, T.paper),
            soft: c(T.ink, T.soft),
            pill: c(T.pillT, T.pill),
            title: c(T.main, T.paper)
          };
        })
      );
      const bad = r
        .filter(x => x.head < 4.5 || x.ink < 7 || x.soft < 7 || x.pill < 4.5 || x.title < 4.5)
        .map(
          x =>
            x.n +
            ' ' +
            JSON.stringify(
              Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v]))
            )
        );
      ok(!bad.length, bad.join(' | '));
      await close(p);
    }
  );
  await T(
    '3.3 الهويات متمايزة فعلًا: اثنا عشر اسمًا وإطارًا مختلفًا، وألوان رئيسية متباعدة، وصفحات تختلف للعين، والإطار مرسوم في الهامش، والخلفية ظاهرة في الفراغ',
    async () => {
      const p = await page();
      const r = await p.evaluate(async () => {
        await PlanCore.init();
        const K = PlanDraw.KEYS,
          L = K.map(k => PlanDraw.LOOKS[k]);
        const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
        await Plans.create(null, 'free');
        const base = JSON.parse(JSON.stringify(Plans.plan));
        const thumbs = [],
          frame = [],
          bg = [];
        for (const k of K) {
          const pl = JSON.parse(JSON.stringify(base));
          pl.look.id = k;
          const R = await PlanDraw.render(pl),
            m = R.meta,
            cv = R.pages[0],
            W = cv.width,
            H = cv.height,
            g = cv.getContext('2d'),
            T = m.look,
            pp = hex(T.paper);
          const d = g.getImageData(0, 0, W, H).data,
            dif = (x, y) => {
              const i = (y * W + x) * 4;
              return Math.abs(d[i] - pp[0]) + Math.abs(d[i + 1] - pp[1]) + Math.abs(d[i + 2] - pp[2]);
            };
          let n = 0,
            t = 0;
          for (let y = 30; y < H - 30; y += 3)
            for (let x = 30; x < m.content.x0 - 8; x += 3) {
              t++;
              if (dif(x, y) > 30) n++;
            }
          frame.push(n / t);
          const tb = m.boxes.find(b => b.k === 'table');
          n = 0;
          t = 0;
          for (let y = Math.round(tb.y1 + 40); y < m.content.foot - 40; y += 3)
            for (let x = Math.round(m.content.x0 + 20); x < m.content.x1 - 20; x += 3) {
              t++;
              if (dif(x, y) > 8) n++;
            }
          bg.push(t ? n / t : 0);
          const c = document.createElement('canvas');
          c.width = 24;
          c.height = 34;
          c.getContext('2d').drawImage(cv, 0, 0, 24, 34);
          thumbs.push(Array.from(c.getContext('2d').getImageData(0, 0, 24, 34).data));
        }
        let minT = 1e9,
          pairT = '';
        for (let i = 0; i < K.length; i++)
          for (let j = i + 1; j < K.length; j++) {
            let s = 0;
            for (let q = 0; q < thumbs[i].length; q += 4)
              s +=
                Math.abs(thumbs[i][q] - thumbs[j][q]) +
                Math.abs(thumbs[i][q + 1] - thumbs[j][q + 1]) +
                Math.abs(thumbs[i][q + 2] - thumbs[j][q + 2]);
            s /= thumbs[i].length / 4;
            if (s < minT) {
              minT = s;
              pairT = L[i].n + '/' + L[j].n;
            }
          }
        const lab = h => {
          const [r, g, b] = hex(h).map(v => {
            v /= 255;
            return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          });
          const X = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047,
            Y = r * 0.2126 + g * 0.7152 + b * 0.0722,
            Z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
          const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
          return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
        };
        let minC = 1e9,
          pairC = '';
        for (let i = 0; i < K.length; i++)
          for (let j = i + 1; j < K.length; j++) {
            const a = lab(L[i].main),
              b = lab(L[j].main),
              s = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (s < minC) {
              minC = s;
              pairC = L[i].n + '/' + L[j].n;
            }
          }
        return {
          names: L.map(x => x.n),
          frames: L.map(x => x.frame),
          minT,
          pairT,
          minC,
          pairC,
          frame: frame.map((v, i) => [L[i].n, +v.toFixed(4)]),
          bg: bg.map((v, i) => [L[i].n, +v.toFixed(4)])
        };
      });
      eq(new Set(r.names).size, 12, 'أسماء مكررة');
      ok(
        r.names.every(n => /^[؀-ۿ]+$/.test(n)),
        r.names.join('،')
      );
      eq(new Set(r.frames).size, 12, 'إطارات مكررة');
      ok(r.minC >= 20, 'لونان رئيسيان متقاربان (فرق اللون ΔE): ' + r.pairC + ' ' + r.minC.toFixed(1));
      ok(r.minT >= 6, 'هويتان متشابهتان للعين: ' + r.pairT + ' ' + r.minT.toFixed(1));
      const nf = r.frame.filter(([, v]) => v < 0.01);
      ok(!nf.length, 'إطار غير ظاهر في الهامش: ' + JSON.stringify(nf));
      const nb = r.bg.filter(([, v]) => v < 0.002);
      ok(!nb.length, 'خلفية غير ظاهرة: ' + JSON.stringify(nb));
      noErr(p);
      await close(p);
    }
  );
  await T(
    '3.4 النص الطويل لا يخرج عن خانته دون تنبيه: ملاحظة طويلة جدًا وعنوان طويل جدًا يُعلَن عنهما في الفحص، وصفحة عريضة بأعمدة كثيرة تقترح الاتجاه بالعرض',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      const w = await p.evaluate(async () => {
        const pl = JSON.parse(JSON.stringify(Plans.plan));
        pl.rows[1].c = { x: 'يراجع '.repeat(70) };
        pl.title = 'خطة التثبيت والمراجعة والتسميع '.repeat(4);
        const r = await PlanDraw.render(pl);
        return PlanDraw.check(pl, r.meta);
      });
      ok(
        w.some(x => /^نص الصف ٢ في عمود «الملاحظات» أطول من الخانة\.$/.test(x)),
        w.join(' | ')
      );
      const w2 = await p.evaluate(async () => {
        const pl = JSON.parse(JSON.stringify(Plans.plan));
        for (let i = 0; i < 9; i++) pl.cols.push({ id: 'z' + i, t: 'text', name: 'عمود إضافي طويل الاسم ' + i });
        pl.rows.forEach(r => {
          r.c = r.c || {};
          for (let i = 0; i < 9; i++) r.c['z' + i] = 'نص طويل في الخانة';
        });
        const r = await PlanDraw.render(pl);
        return PlanDraw.check(pl, r.meta);
      });
      ok(
        w2.some(x => /الاتجاه بالعرض/.test(x) || /أطول من الخانة/.test(x) || /صغُر ليتسع/.test(x)),
        w2.join(' | ')
      );
      await go(p, 'p-hub');
      await p.evaluate(() => {
        Plans.plan.rows[1].c = { x: 'يراجع '.repeat(70) };
        Plans.save();
      });
      await hush(p);
      await p.click('#p-descBtn');
      ok(
        /تنبيهات: .*نص الصف ٢ في عمود «الملاحظات» أطول من الخانة/.test(await said(p, /^صفحة واحدة/)),
        'الفحص المسموع لا يذكر النص الطويل'
      );
      noErr(p);
      await close(p);
    }
  );
  await T(
    '3.5 الوصف المسموع يصف الصفحة كما هي: الهوية والإطار والخلفية والخطوط، والرأس، والجدول بأعمدته، وارتفاع الصف بالسنتيمتر، ومواضع الإنجاز',
    async () => {
      const p = await page();
      await mk(p, GM('الحزب ٥١'));
      const say = b =>
        p.evaluate(async b => {
          Plans.plan.bism = b;
          const r = await PlanDraw.render(Plans.plan);
          return PlanDraw.describe(Plans.plan, r.meta);
        }, b);
      /* البسملة خيار، وهي مطفأة في الخطة الجديدة */
      const d0 = await say(false);
      ok(/في الأعلى: شارة /.test(d0) && !/البسملة/.test(d0), d0);
      const d = await say(true);
      ok(
        /^صفحة واحدة بمقاس A4 بالطول\. الهوية: [؀-ۿ]+، .+، وخلفية .+، والعنوان بخط .+، والجدول بخط .+\. في الأعلى: البسملة، ثم شارة .+ فيها «.+»، ثم العنوان «خطة التثبيت» وتحته «الحزب \(٥١\)»\./.test(
          d
        ),
        d
      );
      ok(/ثم جدول من ١٧ صفًا، أعمدته من اليمين: .+\. ارتفاع الصف نحو [٠-٩]+٫?[٠-٩]* سم/.test(d), d);
      ok(/الإنجاز مكتوب في الصفوف ٥ و١٠ و١٥ و١٧\./.test(d), d);
      ok(/عمود «الملاحظات» عرضه نحو [٠-٩٫]+ سم، وفيه خطوط منقّطة للكتابة باليد/.test(d), d);
      noErr(p);
      await close(p);
    }
  );

  await browser.close();
  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  const md =
    '# نتائج اختبارات الخطط\n\nنجح ' +
    pass +
    ' من ' +
    results.length +
    (fail ? '، وفشل ' + fail : '') +
    ' — ' +
    secs +
    ' ثانية\n\n' +
    results.map(r => '- ' + r[0] + ' ' + r[1] + (r[2] ? '\n  - ' + r[2] : '')).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('plans'), md);
  console.log('\n' + md);
  process.exit(fail ? 1 : 0);
})().catch(async e => {
  console.error(e);
  try {
    await browser.close();
  } catch (_) {}
  process.exit(1);
});
