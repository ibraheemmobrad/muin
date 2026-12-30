// محرّك الخطط كله مقارنًا ببصمات أُخذت من plans-core.js قبل نقله إلى TypeScript (fixtures/plans-core.json):
// كل دالة يصدّرها المحرّك على مئات المدخلات. حرف واحد مختلف يغيّر البصمة.
// تشغيل: node tests/plans-core.test.js   (بلا بناء ولا متصفح)   و--save لكتابة البصمات من جديد حين يتغير السلوك بقصد
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
const { PlanCore: P } = require('./plans-node.js');
const GOLD = path.join(__dirname, 'fixtures/plans-core.json');

/** عشوائية ثابتة: المدخلات نفسها في كل تشغيل */
let seed = 20261223;
const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
/** نتيجة الدالة، ومعها ما يُعلَّق على المصفوفة من خصائص (dev وrecv)، أو خطؤها */
const val = v =>
  JSON.stringify(v, (_k, x) =>
    Array.isArray(x) && Object.keys(x).length !== x.length
      ? { L: x.slice(), dev: x.dev, recv: x.recv }
      : x === undefined
        ? '∅'
        : x
  );
const POR = [
  'الحزب ٥١',
  'الأحزاب ٥٣ إلى ٦٠',
  'الأحزاب ٦٠ إلى ٥٣',
  'المستوى ٨',
  'المستوى ٣ ب: الأحزاب ٥٧ و٥٩ و٦٠',
  'المستوى ٣ ب',
  'الجزء ٣٠',
  'جزء عم',
  'الأجزاء ١ و٣٠',
  'الصفحة ٥٠٢',
  'الصفحات ١ إلى ٥',
  'سورة الملك',
  'سورة البقرة',
  'من الحجرات ١٢ إلى الذاريات ٣٠',
  'من المرسلات إلى الجن',
  'من الناس إلى الأعلى',
  'سورة الكهف ١-١٠',
  'الملك، القلم، والحاقة',
  'للحزب ٥٣',
  '',
  'كذا',
  'الحزب ٦١',
  'الجزء ٣١',
  'الصفحة ٦٠٥',
  'الحزب',
  'سورة',
  'المستوى ٦١',
  'البقرة ٢٨٧',
  '2:255',
  'صفحة ٣ - ٥'
];
const POS = [
  'الحجرات ١٢',
  'من البقرة',
  'إلى آل عمران ٢٠٠',
  'سورة يس الآية ٣٠',
  'الصفحة ٣٠٠',
  'الجزء ٥',
  'الحزب ١٠',
  '18:10',
  '115:1',
  'الفاتحة ٨',
  '',
  'لا شيء',
  'النبأ',
  'سبأ ٥٤',
  'الصفحة ٠',
  'الجزء ٣١',
  'الحزب ٦١',
  'هود ۱۰'
];

async function collect() {
  await P.init();
  const out = {},
    N = P.N;
  const put = (k, f) => {
    const h = crypto.createHash('sha256');
    let n = 0;
    const add = g => {
      let s;
      try {
        s = val(g());
      } catch (e) {
        s = '!' + e.message;
      }
      h.update(s + '\n');
      n++;
    };
    f(add);
    out[k] = n + ':' + h.digest('hex').slice(0, 24);
  };
  const ranges = Array.from({ length: 220 }, () => {
    const a = rnd(N - 1),
      b = Math.min(N - 1, a + rnd(rnd(4) ? 180 : 1500));
    return [a, b];
  });
  put('واجهة المحرّك', add => add(() => Object.keys(P).map(k => k + ':' + typeof P[k])));
  put('الجداول', add => [P.PG, P.RB, P.HZ, P.JZ, P.GROW, P.N, P.ready()].forEach(x => add(() => x)));
  for (const f of ['pageOf', 'hizbOf', 'juzOf', 'rubOf', 'surahOf', 'sa', 'isPS', 'isPE', 'startKind', 'endKind'])
    put(f, add => {
      for (let k = 0; k < N; k++) add(() => P[f](k));
    });
  for (const [f, n] of [
    ['hizbR', 60],
    ['juzR', 30],
    ['surahR', 114],
    ['pageR', 604],
    ['rubR', 240],
    ['sname', 114],
    ['cntAyah', 114],
    ['ordinal', 99],
    ['segName', 40]
  ])
    put(f, add => {
      for (let i = 1; i <= n; i++) add(() => P[f](i));
    });
  for (const f of ['lines', 'pages', 'tpages', 'where', 'locTxt', 'unitsOf'])
    put(f, add => ranges.forEach(([a, b]) => add(() => P[f](a, b))));
  put('rangeTxt', add =>
    ranges.forEach(([a, b]) =>
      [undefined, { pos: 'glued' }, { pos: 'paren', digits: 'en' }, { pos: 'space' }].forEach(st =>
        add(() => P.rangeTxt(a, b, st))
      )
    )
  );
  put('amountTxt', add =>
    ranges.forEach(([a, b]) => [undefined, 'line', 'page'].forEach(u => add(() => P.amountTxt(a, b, u))))
  );
  put('D', add =>
    [0, 15, 604].forEach(n => [undefined, { digits: 'en' }, { digits: 'ar' }].forEach(s => add(() => P.D(n, s))))
  );
  put('pos', add => POS.forEach(t => [undefined, 'from', 'to'].forEach(r => add(() => P.pos(t, r)))));
  put('range', add => [...POR, ...POS].forEach(t => add(() => P.range(t))));
  put('rangeBack', add => [...POR, ...POS].forEach(t => add(() => P.rangeBack(t))));
  put('portion', add => POR.forEach(t => add(() => P.portion(t))));
  put('levelTitle', add => [null, { n: 8 }, { n: 3, sfx: 'ب' }, { n: 21 }].forEach(l => add(() => P.levelTitle(l))));
  /* المد والجزر */
  const RULES = [
    [
      [3, 3],
      [6, 4]
    ],
    [[0, 3]],
    [[4, 30]],
    [
      [4, 3],
      [4, 5]
    ],
    [
      [8, 4],
      [2.4, 3]
    ],
    [],
    null
  ];
  put('checkRules', add => RULES.forEach(R => add(() => P.checkRules(R))));
  put('rulesTxt', add =>
    [
      P.GROW.gentle,
      P.GROW.fast,
      [
        [1, 2],
        [2, 11],
        [11, 3]
      ]
    ].forEach(R => add(() => P.rulesTxt(R)))
  );
  const GR = [
    undefined,
    { speed: 'off' },
    { speed: 'fast', when: 'always', cap: 10 },
    { speed: 'medium' },
    { rules: [[2, 3]], min: 4 },
    { speed: 'لا' }
  ];
  put('growOn', add => GR.forEach(g => [3, 9, 20].forEach(n => add(() => P.growOn(n, g)))));
  put('maddPattern', add => {
    for (let n = 0; n <= 24; n++)
      for (const h of ['less', 'more-first']) for (const g of GR) add(() => P.maddPattern(n, h, g));
  });
  put('maddBounds', add => ranges.forEach(([a, b]) => [1, 2, 5].forEach(u => add(() => P.maddBounds(a, b, u)))));
  put('madd', add =>
    ranges
      .slice(0, 80)
      .forEach(([a, b]) =>
        [{}, { u: 2 }, { u: 5, halves: 'more-first' }, { grow: GR[2] }].forEach(o => add(() => P.madd(a, b, o)))
      )
  );
  /* التقسيم والمقادير */
  const blocks = POR.map(t => P.portion(t))
    .filter(p => p.blocks && p.blocks.reduce((t, [a, b]) => t + b - a, 0) < 2500)
    .map(p => p.blocks);
  const SO = [
    {},
    { extra: 'start' },
    { extra: 'spread', snap: true },
    { extra: 'end', reverse: true },
    { desc: true },
    { desc: true, sur: true, rub: true, W: 0.75 },
    ...['spread', 'start', 'end', 'all', 'chosen', 'smart'].flatMap(where => [
      { where, step: 1, W: 0.75, sur: true, rub: true, fall: 'page', chosen: [2, 4] },
      { where, step: 0.5, base: 1, W: 0.25, sur: true, fall: 'ayah', reverse: true, chosen: [] }
    ])
  ];
  put('split', add => blocks.forEach(B => [1, 5, 13].forEach(n => SO.forEach(o => add(() => P.split(B, n, o))))));
  put('amounts', add =>
    [3.2, 20, 41].forEach(T => [4, 20].forEach(n => SO.forEach(o => add(() => P.amounts(T, n, o)))))
  );
  put('cutLen', add => ranges.forEach(([a, b]) => [1, 3, 9].forEach(c => add(() => P.cutLen(a, b, c)))));
  put('byAmount', add =>
    blocks.forEach(B =>
      [
        ['ayah', 7],
        ['surah', 2],
        ['rub', 1],
        ['rub', 3],
        ['page', 1],
        ['page', 3],
        ['page', 0.5]
      ].forEach(([u, n]) => [{}, { reverse: true }].forEach(o => add(() => P.byAmount(B, n, u, o))))
    )
  );
  const WO = [
    {},
    { reverse: true },
    { desc: true },
    { nat: false },
    { fall: 'ayah', W: 0.25 },
    { sur: false, rub: false }
  ];
  put('walker', add =>
    blocks.forEach(B =>
      [
        ['page', 1],
        ['page', 0.5],
        ['line', 5],
        ['ayah', 6],
        ['surah', 1],
        ['rub', 1],
        ['rub', 3]
      ].forEach(([unit, n]) =>
        WO.forEach(o =>
          add(() => {
            const w = P.walker(B, { unit, ...o }),
              L = [];
            for (let i = 0, r; i < 60 && (r = w.next(n)); i++) L.push(r);
            return L;
          })
        )
      )
    )
  );
  put('byTargets', add =>
    blocks.forEach(B =>
      [() => 1, i => 0.5 + (i % 3) / 2, i => 2 + i / 10].forEach(t => WO.forEach(o => add(() => P.byTargets(B, t, o))))
    )
  );
  put('descPieces', add => blocks.forEach(B => add(() => P.descPieces(B))));
  put('pieceStart', add =>
    blocks.forEach(B => ranges.slice(0, 30).forEach(([k]) => add(() => P.pieceStart(P.descPieces(B), k))))
  );
  /* تعديل الحدود */
  const Ms = blocks
    .slice(0, 14)
    .map(B => P.split([B[0]], 7, { where: 'all', W: 0.75, sur: true, rub: true, fall: 'page' }));
  put('unitR', add =>
    ['hizb', 'juz', 'rub', 'page', 'surah'].forEach(u =>
      ranges.forEach(([k]) => add(() => [P.unitR(u, k), P.unitName(u, k)]))
    )
  );
  put('unitName', add =>
    ['hizb', 'juz', 'rub', 'page', 'surah'].forEach(u => ranges.forEach(([k]) => add(() => P.unitName(u, k))))
  );
  put('edgeAt', add =>
    ranges.forEach(([a, b]) =>
      ['left', 'right'].forEach(s => [0.3, 1, 2.5].forEach(x => add(() => P.edgeAt(a, b, s, x, a, b))))
    )
  );
  const pins = [false, true, false, false, false, true, false];
  put('recut', add =>
    Ms.forEach(M =>
      [[], pins].forEach(p =>
        [{}, { W: 0.2, sur: false }].forEach(o => add(() => P.recut(M[0][0], M[M.length - 1][1], M, p, o)))
      )
    )
  );
  put('shift', add =>
    Ms.forEach(M =>
      M.forEach((r, m) =>
        ['left', 'right'].forEach(s =>
          ['none', 'next', 'after'].forEach(rule =>
            [-9, -2, 3, 40].forEach(d => add(() => P.shift(M, m, s, r[s === 'right' ? 1 : 0] + d, { rule, pins })))
          )
        )
      )
    )
  );
  put('nearEnds', add =>
    ranges.forEach(([a, b]) =>
      ['left', 'right'].forEach(s => add(() => P.nearEnds(a, b, s, Math.max(0, a - 200), Math.min(N - 1, b + 200), 2)))
    )
  );
  put('advice', add => Ms.forEach(M => [undefined, pins].forEach(p => add(() => P.advice(M, p)))));
  const rowsOf = M => M.map(([a, b]) => ({ a, b }));
  put('validate', add =>
    Ms.forEach((M, i) => {
      const R = rowsOf(M),
        B = [[M[0][0], M[M.length - 1][1]]];
      for (const rows of [
        R,
        R.slice(1),
        [...R, R[0]],
        [R[0], ...R],
        [{ head: 'س' }, { k: 'rev' }, { a: null, b: null }, { a: 9, b: 3 }, ...R],
        R.slice().reverse()
      ])
        for (const o of [undefined, { needPos: true }, { seq: true, blocks: B }, { seq: true, desc: true, blocks: B }])
          add(() => [i, P.validate(rows, o)]);
    })
  );
  return out;
}

collect().then(got => {
  if (process.argv.includes('--save')) {
    fs.writeFileSync(GOLD, JSON.stringify(got, null, 1) + '\n');
    return console.log('كُتبت بصمات ' + Object.keys(got).length);
  }
  const want = JSON.parse(fs.readFileSync(GOLD, 'utf8')),
    keys = [...new Set([...Object.keys(want), ...Object.keys(got)])];
  const R = keys.map(k =>
    got[k] === want[k] ? ['✅', k + ' (' + want[k].split(':')[0] + ')'] : ['❌', k, got[k] + ' بدل ' + want[k]]
  );
  /* كل ما يصدّره المحرّك له بصمة، فلا تُضاف دالة بلا اختبار */
  const bare = Object.keys(P).filter(
    k => !want[k] && !['init', 'ready', 'PG', 'RB', 'HZ', 'JZ', 'N', 'GROW'].includes(k)
  );
  R.push(bare.length ? ['❌', 'كل دالة لها بصمة', bare.join('، ')] : ['✅', 'كل دالة لها بصمة']);
  const fail = R.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات محرّك الخطط (node)\n\nنجح ${R.length - fail} وفشل ${fail}\n\n` +
    R.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('plans-core'), md);
  console.log(md);
  process.exit(fail ? 1 : 0);
});
