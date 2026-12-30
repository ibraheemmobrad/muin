// اختبارات فاحص الحدود (tools/parts-check.mjs): بلا متصفح، على مشروع صغير يُبنى في مجلد مؤقت.
// الفكرة: الفاحص يجب أن يمسك المخالفة الجديدة ولا يزعجنا بالقديمة المسجَّلة، وإلا لا قيمة له.
// تشغيل: node tests/parts-check.test.js
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { results: resFile } = require('./lib');
const ROOT = path.resolve(__dirname, '..');
const results = [];
const T = async (name, fn) => {
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 600)]);
  }
};
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));

/** مشروع تجريبي: جزءان (orders يستعمل clients) ومشترك، وملفات نظيفة */
const part = (slug, o = {}) => ({
  slug,
  name: slug,
  owns: [],
  uses: [],
  paths: ['src/' + slug],
  tables: ['muin-' + slug],
  check: 'x',
  passes: false,
  ...o
});
function make(files, parts) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'parts-'));
  const put = (f, s) => {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), s);
  };
  put('parts.config.json', JSON.stringify(parts));
  for (const [f, s] of Object.entries(files)) put(f, s);
  return { d, put };
}
const base = () => ({
  'src/clients/a.ts': "export const a = 1;\nStore.set('muin-clients', '1');\n",
  'src/orders/b.ts': "import { a } from '../clients/a';\nStore.set('muin-orders', String(a));\n",
  'src/data/store.ts': 'export const Store = {};\n'
});
const parts0 = () => [part('clients'), part('orders', { uses: ['clients'] })];

(async () => {
  const mod = await import(path.join(ROOT, 'tools/parts-check.mjs'));
  const run = (d, parts, baseline = []) => {
    const r = mod.analyze(d, parts);
    return { ...r, ...mod.compare(r.violations, baseline) };
  };

  await T('1 مشروع نظيف: لا مخالفات', () => {
    const { d } = make(base(), parts0());
    const r = run(d, parts0());
    eq([...r.violations.keys()], [], 'مخالفات');
    eq(r.errors, [], 'أخطاء');
  });

  await T('2 استيراد ملف من جزء ليس في uses: يُمسك', () => {
    const p = [part('clients'), part('orders')];
    const { d } = make(base(), p);
    const r = run(d, p);
    ok(
      r.fresh.some(([k]) => k === 'use:src/orders/b.ts->src/clients/a.ts'),
      [...r.violations.keys()]
    );
  });

  await T('3 استعمال واجهة قسم آخر (Clients.x / Studs.x) دون uses: يُمسك، ومع uses لا', () => {
    const f = { ...base(), 'src/orders/c.js': 'const n = Studs.list();\n' };
    const p = [part('students', { paths: ['src/studs'], tables: ['muin-studs'] }), part('orders', { uses: [] })];
    const { d } = make({ ...f, 'src/studs/s.ts': 'export const s = 1;\n' }, p);
    ok(
      run(d, p).fresh.some(([k]) => k === 'global:src/orders/c.js->Studs'),
      'لم يُمسك'
    );
    const p2 = [p[0], part('orders', { uses: ['students'] })];
    ok(!run(d, p2).fresh.some(([k]) => k.startsWith('global:')), 'أُمسك رغم uses');
  });

  await T('4 كتابة مباشرة في جدول جزء آخر: تُمسك (حتى لو الجزء في uses)', () => {
    const f = { ...base(), 'src/orders/b.ts': "Store.set('muin-clients', '2');\n" };
    const { d } = make(f, parts0());
    ok(
      run(d, parts0()).fresh.some(([k]) => k === 'write:src/orders/b.ts->muin-clients'),
      'لم تُمسك'
    );
  });

  await T('5 كتابة عبر ثابت معرَّف في الملف نفسه: تُمسك', () => {
    const f = { ...base(), 'src/orders/b.ts': "const K = 'muin-clients';\nStore.set(K, '2');\n" };
    const { d } = make(f, parts0());
    ok(
      run(d, parts0()).fresh.some(([k]) => k === 'write:src/orders/b.ts->muin-clients'),
      'لم تُمسك'
    );
  });

  await T('6 كتابة جزء في جدوله هو، وقراءة جدول غيره: لا مخالفة', () => {
    const f = {
      ...base(),
      'src/orders/b.ts': "Store.set('muin-orders', '1');\nconst x = Store.get('muin-clients');\n"
    };
    const { d } = make(f, parts0());
    ok(![...run(d, parts0()).violations.keys()].some(k => k.startsWith('write:')), 'مخالفة كاذبة');
  });

  await T('7 جدول بمعرّف (muin-plan-<id>) يُطابق مفتاحًا مبنيًّا من بادئة', () => {
    const p = [part('plans', { tables: ['muin-plan-<id>'] }), part('orders')];
    const f = { 'src/plans/a.ts': 'export const a = 1;\n', 'src/orders/b.ts': "Store.set('muin-plan-' + id, '1');\n" };
    const { d } = make(f, p);
    ok(
      run(d, p).fresh.some(([k]) => k === 'write:src/orders/b.ts->muin-plan-<id>'),
      'لم تُمسك'
    );
  });

  await T('8 دائرة في uses: تُمسك', () => {
    const p = [part('clients', { uses: ['orders'] }), part('orders', { uses: ['clients'] })];
    const { d } = make(base(), p);
    ok(
      run(d, p).fresh.some(([k]) => k === 'cycle:uses:clients,orders'),
      'لم تُمسك'
    );
  });

  await T('9 دائرة اعتماد فعلية في الملفات: تُمسك', () => {
    const f = {
      'src/clients/a.ts': "import { b } from '../orders/b';\nexport const a = b;\n",
      'src/orders/b.ts': "import { a } from '../clients/a';\nexport const b = a;\n"
    };
    const p = [part('clients', { uses: ['orders'] }), part('orders', { uses: [] })];
    const { d } = make(f, p);
    const r = run(d, p);
    ok(
      r.fresh.some(([k]) => k === 'cycle:seen:clients,orders'),
      [...r.violations.keys()]
    );
  });

  await T('10 مجلد جديد في src بلا جزء ولا مشترك: يُمسك. والمشترك لا', () => {
    const { d, put } = make(base(), parts0());
    put('src/extra/x.ts', 'export const x = 1;\n');
    const r = run(d, parts0());
    ok(
      r.fresh.some(([k]) => k === 'folder:src/extra'),
      [...r.violations.keys()]
    );
    ok(!r.fresh.some(([k]) => k.includes('src/data')), 'المشترك أُمسك');
  });

  await T('11 المخالفة القديمة المسجَّلة لا تفشل، والجديدة بجانبها تفشل', () => {
    const p = [part('clients'), part('orders')];
    const { d } = make(base(), p);
    const old = ['use:src/orders/b.ts->src/clients/a.ts'];
    eq(run(d, p, old).fresh.length, 0, 'القديمة');
    fs.writeFileSync(path.join(d, 'src/orders/c.ts'), "import { a } from '../clients/a';\nexport const c = a;\n");
    eq(
      run(d, p, old).fresh.map(([k]) => k),
      ['use:src/orders/c.ts->src/clients/a.ts'],
      'الجديدة'
    );
  });

  await T('12 ما زال في القائمة وزال من الكود: يُذكر ولا يفشل', () => {
    const { d } = make(base(), parts0());
    const r = run(d, parts0(), ['use:src/gone.ts->src/also-gone.ts']);
    eq(r.fresh.length, 0);
    eq(r.gone, ['use:src/gone.ts->src/also-gone.ts']);
  });

  await T('13 خطأ في الإعداد: جزء مكرر، uses مجهول، مسار غير موجود', () => {
    const p = [part('clients'), part('clients'), part('orders', { uses: ['nope'], paths: ['src/missing'] })];
    const { d } = make(base(), p);
    const e = mod.analyze(d, p).errors.join(' | ');
    ok(/مكرر/.test(e) && /غير معرَّف/.test(e) && /غير موجود/.test(e), e);
  });

  await T('14 التعليقات لا تُحسب: «Studs.x» داخل تعليق لا مخالفة', () => {
    const f = { ...base(), 'src/orders/c.js': '// Studs.list() مذكور في تعليق\n/* Curr.x */\nconst a = 1;\n' };
    const p = [part('students', { paths: ['src/studs'] }), part('orders')];
    const { d } = make({ ...f, 'src/studs/s.ts': 'export const s = 1;\n' }, p);
    ok(![...run(d, p).violations.keys()].some(k => k.startsWith('global:')), 'مخالفة كاذبة من تعليق');
  });

  await T('15 على المشروع الحقيقي: لا مخالفة جديدة عن parts.baseline.json، والإعداد سليم', () => {
    const { parts, baseline } = mod.load(ROOT);
    ok(baseline, 'لا parts.baseline.json');
    const r = mod.analyze(ROOT, parts);
    eq(r.errors, [], 'أخطاء الإعداد');
    eq(
      mod.compare(r.violations, baseline).fresh.map(([k]) => k),
      [],
      'مخالفات جديدة'
    );
  });

  const out = results.map(r => `- ${r[0]} ${r[1]}${r[2] ? '\n    ' + r[2] : ''}`).join('\n');
  const np = results.filter(r => r[0] === '✅').length;
  fs.writeFileSync(resFile('parts-check'), `# فاحص حدود الأجزاء\n\nنجح ${np} من ${results.length}\n\n${out}\n`);
  console.log(out);
  console.log(`\nنجح ${np} من ${results.length}`);
  process.exit(np === results.length ? 0 : 1);
})();
