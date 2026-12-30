// منطق الخطط في node بلا متصفح، مقارنًا بلقطة ذهبية أُخذت من plans.js قبل تقسيمه (fixtures/plans-logic.json):
// التواريخ، وصنع الخطط بأنواعها، والتعثّر، والإسناد، والنص. ما اختلف فيه حرف يفشل، فيُنقل المنطق بأمان.
// تشغيل: node tests/plans-logic.test.js          (ثوانٍ، لا يحتاج بناءً ولا متصفحًا)
//        node tests/plans-logic.test.js --save   لكتابة اللقطة من جديد: حين يتغير السلوك بقصد فقط، ويُعلَّل ذلك
// تُعاد المقارنة في أكثر من منطقة زمنية: التاريخ يوم لا لحظة، فلا يجوز أن يغيّره توقيت الجهاز.
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  { spawnSync } = require('child_process');
const GOLD = path.join(__dirname, 'fixtures/plans-logic.json');
const SAVE = process.argv.includes('--save'),
  EMIT = process.argv.includes('--emit');
const ZONES = ['Asia/Riyadh', 'UTC', 'America/New_York', 'Pacific/Auckland'];
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

/** ساعة ثابتة وعشوائية ثابتة داخل القسم: لا تعتمد النتيجة على يوم التشغيل */
const fixed = ctx =>
  require('vm').runInContext(
    `(() => {
      const D = Date, T = new D(2026, 11, 23, 9, 30).getTime();
      class F extends D { constructor(...a) { a.length ? super(...a) : super(T); } static now() { return T; } }
      globalThis.Date = F;
      let s = 7;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })()`,
    ctx
  );
/** معرّفات الخطط المولَّدة لا تُقارن */
const clean = x =>
  JSON.parse(
    JSON.stringify(x, (k, v) =>
      k === 'id' && typeof v === 'string' && v.length > 5
        ? '#'
        : k === 'upd'
          ? 0
          : typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)
            ? new Date(v).toDateString()
            : v
    ) ?? 'null'
  );

const PLANS = {
  split: { type: 'split', portion: 'الجزء ٣٠', n: 8, extra: 'end', snap: false, rev: false, ms: 'auto' },
  splitWhere: {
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
  },
  splitSmart: {
    type: 'split',
    portion: 'المستوى ٨',
    n: 20,
    where: 'smart',
    step: 1,
    W: 0.75,
    sur: true,
    rub: true,
    fall: 'page',
    base: 0,
    ms: 'auto'
  },
  splitSurah: {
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
  splitRev: { type: 'split', portion: 'الجزء ٢٩', n: 6, extra: 'end', snap: false, rev: true, ord: 'rev', ms: 'auto' },
  splitRv: {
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
  amount: { type: 'amount', portion: 'الجزء ٢٩', amt: 2, unit: 'page', rev: false, ms: 'auto' },
  amountLine: {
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
  },
  amountSurah: {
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
  combo: {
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
  comboNoBase: {
    type: 'combo',
    portion: 'الجزء ٣٠',
    amt: 1,
    unit: 'page',
    near: 2,
    farAmt: 3,
    farU: 'page',
    ms: 'auto'
  },
  madd: { type: 'madd', portion: 'الحزب ٥١', u: 'auto', halves: 'less', ms: 'auto', segs: '' },
  sard: {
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
  },
  list: { type: 'list', list: 'من النبأ إلى عبس\nالفجر\nمن الملك ١ إلى الملك ١٥', ms: 'auto' }
};
const QUICK = [
  'تثبيت الحزب ٥٣',
  'مراجعة المستوى ٨ في ١٢ درسًا',
  'حفظ جزء عم صفحة لكل درس من الناس',
  'حفظ الجزء ٢٩ نصف صفحة لكل يوم',
  'حفظ سورة البقرة ٥ آيات لكل درس',
  'مراجعة الجزء ۳۰ بالعكس',
  'خطة مد وجزر الحزب 60',
  'مراجعة',
  'سورة الملك',
  '',
  'حفظ سورة لا وجود لها'
];
const DATED = {
  start: '2026-12-20',
  days: [0, 1, 2, 3, 4],
  cal: 'hijri',
  off: ['2026-12-29'],
  offL: [{ f: '2026-12-29', t: '' }]
};

async function collect() {
  const { load } = require('./plans-vm.js');
  const out = {};
  const asgs = {},
    names = { s1: 'أحمد', s2: 'سالم' };
  const Studs = {
    KEY: 'muin-studs',
    roll() {},
    d: { asg: [], list: Object.entries(names).map(([id, name]) => ({ id, name })), groups: [] },
    asg: id => (asgs[id] ? JSON.parse(JSON.stringify(asgs[id])) : null),
    nameOf: s => names[s] || '',
    byName: n => Studs.d.list.find(s => s.name === n) || null,
    setAsg: (id, p) => !!asgs[id] && !!Object.assign(asgs[id], JSON.parse(JSON.stringify(p)))
  };
  const give = a => ((asgs[a.id] = a), Studs.d.asg.push(a));
  const mk = async (keys, studs) => load({ before: fixed, window: studs ? { Studs } : {}, keys });
  let x = await mk();
  const P = () => x.Plans;

  /* ١) صنع الخطط: صفوفها وخاناتها ونصها */
  for (const [k, g] of Object.entries(PLANS)) {
    if (!(await P().create(g))) {
      out['صنع/' + k] = clean(P().generate(g));
      continue;
    }
    P().plan.sched = JSON.parse(JSON.stringify(DATED));
    out['صنع/' + k] = clean(P().plan);
    out['نص/' + k] = P().plainText(P().plan);
    out['صف/' + k] = P().plan.rows.map((_r, i) => P().rowText(i));
  }
  /* خطة السرد تُحسب على أيام الدراسة: لها أول درس وآخر موعد */
  await P().create(PLANS.split);
  P().plan.sched = { ...JSON.parse(JSON.stringify(DATED)), end: '2027-01-20' };
  out['صنع/sard بموعد'] = clean(P().generate(PLANS.sard));
  for (const q of QUICK) out['سطر/' + q] = clean(P().parseQuick(q));
  for (const [k, g] of Object.entries({
    بلا_مقرر: { type: 'split', portion: '', n: 5 },
    مقرر_غلط: { type: 'split', portion: 'كذا', n: 5 },
    عدد_غلط: { type: 'split', portion: 'الجزء ٣٠', n: 0 },
    قريب_غلط: { ...PLANS.combo, near: 31 },
    بعيد_غلط: { ...PLANS.combo, farAmt: -1 }
  }))
    out['خطأ/' + k] = clean(P().generate(g));

  /* ٢) التواريخ: كل يوم في سبع سنين بالتقويمين */
  const A = P().asg;
  for (const cal of ['hijri', 'greg']) {
    const L = [];
    for (let d = '2024-01-01'; d <= '2030-12-31'; d = A.addDays(d, 1)) L.push(A.dateSay(d, cal));
    out['تاريخ/' + cal] = { n: L.length, first: L[0], last: L[L.length - 1], all: sha(L.join('\n')) };
  }
  out['تاريخ/اليوم'] = A.today();
  out['تاريخ/إجازات'] = [
    A.offOf([
      { f: '2026-12-29', t: '' },
      { f: '2027-03-26', t: '2027-04-02' },
      { f: '2027-05-05', t: '2027-05-01' },
      { f: '' },
      null
    ]),
    A.offOf(null),
    A.offOf([{ f: '2020-01-01', t: '2029-01-01' }]).length
  ];
  out['تاريخ/أول يوم دراسة'] = ['2026-12-23', '2026-12-25', '2026-12-26'].map(d => A.studyFrom(d, [0, 1, 2, 3, 4]));

  {
    /* off المحفوظة منزاحة يومًا (حسبها إصدار سابق في أوكلاند) وoffL صحيحة: الدروس تتبع offL */
    await P().create(PLANS.split);
    const p = P().plan;
    p.sched = {
      start: '2026-12-20',
      days: [0, 1, 2, 3, 4],
      cal: 'hijri',
      offL: [{ f: '2026-12-22', t: '' }],
      off: ['2026-12-21']
    };
    const a = P().slip.dates(p);
    p.sched = { start: '2026-12-20', days: [0, 1, 2, 3, 4], cal: 'hijri', off: ['2026-12-21'] };
    const b = P().slip.dates(p);
    x.keys.set('muin-hol', JSON.stringify({ list: [{ f: '2026-12-20', t: '2026-12-21' }] }));
    out['تاريخ/إجازة محفوظة'] = [a, b, P().slip.dates(p)];
    x.keys.delete('muin-hol');
    P().slip.dates(p);
  }
  /* ٣) التعثّر: كل عملية على كل صف */
  const S = P().slip,
    fresh = async k => {
      await P().create(PLANS[k]);
      P().plan.sched = JSON.parse(JSON.stringify(DATED));
      return JSON.stringify(P().plan);
    };
  for (const k of ['split', 'combo', 'madd', 'splitRv', 'splitSurah']) {
    const js = await fresh(k),
      n = JSON.parse(js).rows.length,
      R = [];
    for (let i = -1; i <= n; i++)
      for (const [op, f] of [
        ['أعد', p => S.repeat(p, i)],
        ['أجّل١', p => S.postpone(p, i, 1)],
        ['أجّل٣', p => S.postpone(p, i, 3)],
        ['قسّم', p => S.split(p, i)]
      ]) {
        const p = JSON.parse(js),
          r = f(p);
        R.push([i, op, clean(r), S.last(p), p.sched.offL, sha(JSON.stringify(clean(p)))]);
      }
    out['تعثّر/' + k] = R;
    const p = JSON.parse(js);
    out['تعثّر/تواريخ/' + k] = [S.dates(p), S.rowAt(p, S.dates(p)[2]), S.rowAt(p, '2026-12-25'), S.last(p), S.who(p)];
  }
  {
    const p = JSON.parse(await fresh('split'));
    S.postpone(p, 1, 2);
    S.postpone(p, 1, 1);
    S.postpone(p, 4, 1);
    out['تعثّر/تأجيل متتابع'] = [p.sched.offL, p.sched.off, S.last(p)];
    const bare = JSON.parse(await fresh('split'));
    bare.sched = null;
    out['تعثّر/بلا تاريخ'] = [
      S.postpone(bare, 0, 1),
      S.dates(bare),
      S.last(bare),
      S.postpone(p, 0, 0),
      S.postpone(p, 0, 61),
      S.postpone(p, 0, 1.5)
    ].map(clean);
    const old = JSON.parse(await fresh('split'));
    old.sched = { start: '2026-12-20', offT: '٢٠٢٦-١٢-٢٢\n2026-12-27 إلى 2026-12-28\nكلام' };
    out['تعثّر/إجازات قديمة نصًا'] = [clean(S.postpone(old, 0, 1)), old.sched];
  }

  /* ٤) الإسناد: الحال كل يوم، والتواريخ، والنسخة الخاصة والرجوع عنها، وآخر موعد */
  x = await mk({}, true);
  await P().create(PLANS.split);
  const pid = P().plan.id;
  await P().create(PLANS.amount);
  const pid2 = P().plan.id;
  give({ id: 'a1', sid: 's1', pid, own: null, sched: JSON.parse(JSON.stringify(DATED)), dead: '2026-12-30' });
  give({ id: 'a2', sid: 's2', pid: pid2, own: null, sched: null });
  give({ id: 'a3', sid: 's2', pid: 'لا-وجود', own: null, sched: null });
  const B = new Proxy({}, { get: (_, k) => P().asg[k] }),
    B2 = own => own && P().asg.own('a1'),
    ids = { [pid]: '#١', [pid2]: '#٢' },
    snap = v =>
      JSON.parse(
        JSON.stringify(v ?? null)
          .replaceAll(pid, ids[pid])
          .replaceAll(pid2, ids[pid2])
      );
  out['إسناد/حال'] = snap(
    ['2026-12-19', '2026-12-20', '2026-12-25', '2026-12-29', '2026-12-30', '2026-12-31', '2027-02-01'].map(d => [
      d,
      B.info('a1', d)
    ])
  );
  out['إسناد/بلا تاريخ'] = snap([B.info('a2', '2026-12-23'), B.info('a3', '2026-12-23'), B.info('لا', '2026-12-23')]);
  out['إسناد/منظر'] = snap(clean(B.view('a1')));
  out['إسناد/أيام'] = [B.days('a1'), B.days('a2'), snap(B.defaults(pid)), B.lastIf(pid, '2027-01-03', [0, 2])];
  out['إسناد/تاريخ جديد'] = [
    B.sched('a2', s => {
      s.start = '2027-01-03';
      s.days = [1, 3];
      s.offL = [{ f: '2027-01-06', t: '' }];
    }),
    asgs.a2.sched,
    snap(B.info('a2', '2027-01-04'))
  ];
  const own = B.own('a1');
  out['إسناد/نسخة'] = [
    !!own,
    asgs.a1.own === own,
    B.own('a1') === own,
    snap(B.info('a1', '2026-12-23')),
    P()
      .metas()
      .map(m => [m.name, m.n, !!m.own])
  ];
  out['إسناد/رجوع'] = [B.unown('a1'), asgs.a1.own, x.keys.has('muin-plan-' + own), snap(B.info('a1', '2026-12-23'))];
  /* تعديل خطة الطالب المفتوحة: تصير نسخة خاصة، ثم ترجع مرتبطة حين يعود التعديل */
  const step = () => [!!asgs.a1.own, clean(P().plan).rows.length, P().metas().length];
  B.open('a1');
  const was = JSON.stringify(P().plan.rows);
  const T = [];
  P().plan.sched.start = '2026-12-21';
  P().save();
  T.push(step(), asgs.a1.sched.start);
  P().plan.rows.pop();
  P().save();
  T.push(step());
  P().plan.rows = JSON.parse(was);
  P().save();
  T.push(step());
  out['إسناد/تحوّل'] = T;
  out['إسناد/آخر موعد'] = [
    clean(B.fit('a1')),
    clean(B.fit('a2')),
    clean(B.fit('a3')),
    snap(B.info('a1', '2026-12-23')),
    snap(clean(B.view('a1'))).rows
  ];
  const e = P().slip.edit(B.view('a2'), 'إعادة', p => P().slip.repeat(p, 0));
  out['إسناد/تعثّر'] = snap([e.ok, e.at, e.was && [e.was.last, e.was.n], e.now && [e.now.last, e.now.n], !!asgs.a2.own]);
  out['مقرأة/أسبوع'] = P().mq.week('2026-12-20', '2026-12-26');
  out['مقرأة/طلاب'] = P().mq.students();
  /* ٥) تعذّر الحفظ في كل خطوة: ما يعود، وما يبقى في المخزن وفي الإسناد. لا يُمحى شيء محفوظ */
  const ACT = {
    نسخة: () => B.own('a1'),
    رجوع: () => B.unown('a1'),
    تواريخ: () =>
      B.sched('a1', s => {
        s.start = '2027-02-01';
      }),
    موعد: () => B.fit('a1'),
    تعثّر: () => P().slip.edit(B.view('a1'), 'إعادة', p => P().slip.repeat(p, 0)),
    فتح: () => B.open('a1')
  };
  for (const own0 of [false, true])
    for (const [act, run] of Object.entries(ACT))
      for (const fail of ['المخزن', 'الإسناد', 'لا شيء']) {
        x = await mk({}, true);
        Studs.d.asg.length = 0;
        for (const k in asgs) delete asgs[k];
        await P().create(PLANS.split);
        const tpl = P().plan.id;
        give({
          id: 'a1',
          sid: 's1',
          pid: tpl,
          own: null,
          sched: JSON.parse(JSON.stringify(DATED)),
          dead: '2026-12-30'
        });
        B2(own0);
        await P().create(PLANS.amount);
        const set = x.Store.set,
          setA = Studs.setAsg,
          keys0 = [...x.keys.keys()].filter(k => k.startsWith('muin-plan-'));
        const tpl0 = x.keys.get('muin-plan-' + tpl);
        if (fail === 'المخزن') x.Store.set = (k, v) => (k.startsWith('muin-plan-') ? false : set(k, v));
        if (fail === 'الإسناد') Studs.setAsg = () => false;
        const res = P() && ACT[act]();
        x.Store.set = set;
        Studs.setAsg = setA;
        const gone = keys0.filter(k => !x.keys.has(k)).length,
          v = P().asg.view('a1');
        /* «ارجع إلى خطة المنهج» يحذف النسخة الخاصة بطلب المعلّم، بعد أن يُكتب الإسناد */
        if (fail !== 'لا شيء' && gone && !(act === 'رجوع' && fail === 'المخزن'))
          throw new Error('ضاعت خطة محفوظة: ' + act + ' مع تعذّر ' + fail);
        if (x.keys.get('muin-plan-' + tpl) !== tpl0) throw new Error('تغيّرت خطة المنهج: ' + act);
        out['حفظ/' + act + '/' + (own0 ? 'خاصة' : 'مرتبطة') + '/' + fail] = [
          typeof res === 'string' ? !!res : clean(res && res.ok ? { ...res, was: 0, now: 0, key: 0 } : res),
          !!asgs.a1.own,
          asgs.a1.sched && asgs.a1.sched.start,
          x.keys.size,
          gone,
          v && v.rows.length,
          v && v.sched && v.sched.start
        ];
      }
  return JSON.parse(JSON.stringify(out));
}

if (EMIT)
  collect().then(
    o => process.stdout.write(JSON.stringify(o)),
    e => (console.error(e), process.exit(1))
  );
else {
  /* أوكلاند تسبق UTC بثلاث عشرة ساعة صيفًا: فيها ينكشف كل يوم أُخذ من toISOString (كانت الإجازة تنزاح يومًا) */
  const run = tz => {
    const r = spawnSync(process.execPath, [__filename, '--emit'], {
      env: { ...process.env, TZ: tz },
      maxBuffer: 1 << 28,
      encoding: 'utf8'
    });
    if (r.status) throw new Error(tz + ': ' + r.stderr.slice(0, 1500));
    return JSON.parse(r.stdout);
  };
  if (SAVE) {
    const o = run(ZONES[0]);
    /* النص الطويل يُحفظ كما هو إن كان قصيرًا، وإلا بصمته: فيبقى الملف مقروءًا وصغيرًا */
    fs.writeFileSync(
      GOLD,
      '{\n' +
        Object.entries(o)
          .map(([k, v]) => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v))
          .join(',\n') +
        '\n}\n'
    );
    console.log('كُتبت ' + Object.keys(o).length + ' لقطة، ' + fs.statSync(GOLD).size + ' بايت');
    process.exit(0);
  }
  const want = JSON.parse(fs.readFileSync(GOLD, 'utf8')),
    results = [];
  for (const tz of ZONES) {
    let got;
    try {
      got = run(tz);
    } catch (e) {
      results.push(['❌', tz, e.message]);
      continue;
    }
    const groups = {};
    for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
      const a = JSON.stringify(got[k]) || '(غائب)',
        b = JSON.stringify(want[k]) || '(غائب)',
        G = (groups[k.split('/')[0]] ||= { n: 0, bad: [] });
      G.n++;
      if (a !== b) {
        let i = 0;
        while (a[i] === b[i]) i++;
        G.bad.push(
          k +
            ' عند ' +
            i +
            ': «' +
            a.slice(Math.max(0, i - 30), i + 60) +
            '» بدل «' +
            b.slice(Math.max(0, i - 30), i + 60) +
            '»'
        );
      }
    }
    for (const [g, G] of Object.entries(groups))
      results.push([G.bad.length ? '❌' : '✅', tz + ' — ' + g + ' (' + G.n + ')', G.bad.slice(0, 3).join(' | ')]);
  }
  const fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات منطق الخطط (node)\n\nنجح ${results.length - fail} وفشل ${fail}\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(require('./lib').results('plans-logic'), md);
  console.log(md);
  process.exit(fail ? 1 : 0);
}
