// اختبارات بلا متصفح: فاحص سلامة البيانات (src/integrity/check.ts).
// تشغيل: node tests/integrity.test.js   (يحتاج node ٢٢ بقراءة TypeScript مباشرة)
// كل تجربة تبني مخزنًا صغيرًا وتسأل: هل يرى الفاحص المشكلة المقصودة، ولا يرى غيرها؟
const fs = require('fs'),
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

const stud = (id, name, grp = '') => ({ id, name, grp, add: 1 });
const asg = (id, sid, pid = 'p1', o = {}) => ({
  id,
  sid,
  pid,
  own: null,
  name: 'خطة',
  sched: null,
  dead: '',
  after: 'x',
  prev: null,
  rolled: false,
  add: 1,
  ...o
});
/** مخزن سليم: طالبان، خطة واحدة، إسناد، حضور، سرد، مقرأة */
const base = () => ({
  'muin-studs': {
    v: 1,
    list: [stud('s1', 'أحمد'), stud('s2', 'خالد', 'g1')],
    groups: [{ id: 'g1', name: 'الأولى' }],
    asg: [asg('a1', 's1')],
    arch: []
  },
  'muin-plans': { cur: null, list: [{ id: 'p1', name: 'خطة الملك' }] },
  'muin-curr': {
    v: 1,
    root: [{ t: 'f', id: 'f1' }],
    f: { f1: { id: 'f1', name: 'الفرع', lvl: null, lv: '', items: [{ t: 'p', id: 'p1' }] } },
    lad: []
  },
  'muin-att': { v: 1, after: 15, since: '', eff: {}, days: { '2026-03-01': { s1: 'p' } }, miss: [] },
  'muin-sard': { v: 1, students: [{ id: 'r1', sid: 's1', name: 'أحمد' }] },
  'muin-maqraa': { groups: [{ id: 'q1', name: 'م', members: [{ id: 'm1', name: 'خالد', sid: 's2' }] }], fams: [] }
});
const run = async store => {
  const { check } = await import(path.join(ROOT, 'src/integrity/check.ts'));
  return check(k => (k in store ? store[k] : null));
};
const errs = r => r.issues.filter(i => i.level === 'error');
const notes = r => r.issues.filter(i => i.level === 'note');

(async () => {
  await T('1.1 مخزن سليم: لا مشاكل ولا ملاحظات، وكل جدول يُعدّ', async () => {
    const r = await run(base());
    eq(r.issues, []);
    eq(r.tables.find(t => t.id === 'students').count, 2);
    eq(r.tables.find(t => t.id === 'attendance').count, 1);
    eq(r.empty, []);
  });
  await T('1.2 مخزن فارغ (تثبيت جديد): لا مشاكل، وتُذكر المفاتيح التي لا بيانات فيها', async () => {
    const r = await run({});
    eq(r.issues, []);
    ok(r.empty.includes('muin-studs'), r.empty);
  });
  await T('2.1 حضور لطالب محذوف: مشكلة تسمّي اليوم', async () => {
    const s = base();
    s['muin-att'].days['2026-03-02'] = { s9: 'a' };
    const r = await run(s);
    eq(errs(r).length, 1);
    ok(
      /الحضور والغياب/.test(errs(r)[0].text) && /s9/.test(errs(r)[0].text) && /2026-03-02/.test(errs(r)[0].text),
      errs(r)[0].text
    );
  });
  await T('2.2 الطالب المؤرشف مقبول مرجعًا: حضوره وسرده لا يُعدّان يتيمين', async () => {
    const s = base();
    s['muin-studs'].list = [stud('s2', 'خالد', 'g1')];
    s['muin-studs'].arch = [{ s: stud('s1', 'أحمد'), asg: [asg('a1', 's1')], at: '2026-03-05' }];
    s['muin-studs'].asg = [];
    const r = await run(s);
    eq(r.issues, []);
  });
  await T('2.3 إسناد لطالب غير موجود، وإسناد لخطة حُذفت: مشكلتان', async () => {
    const s = base();
    s['muin-studs'].asg.push(asg('a2', 'zz'), asg('a3', 's2', 'p404'));
    const r = await run(s);
    eq(errs(r).length, 2);
    ok(errs(r).some(i => /طالب الإسناد/.test(i.text)) && errs(r).some(i => /خطة الإسناد/.test(i.text)), errs(r));
  });
  await T('2.4 إسناد بلا خطة (pid فارغ) مع نسخة خاصة سليمة: مقبول، فتلك حالة «حُذفت خطة المنهج»', async () => {
    const s = base();
    s['muin-studs'].asg = [asg('a1', 's1', null, { own: 'p1' })];
    eq((await run(s)).issues, []);
  });
  await T('2.5 مجلس سرد وعضو مقرأة بلا ربط: ملاحظة لا مشكلة. وربط بطالب غير موجود: مشكلة', async () => {
    const s = base();
    s['muin-sard'].students.push({ id: 'r2', sid: '', name: 'سالم' }, { id: 'r3', sid: 'gone', name: 'ماجد' });
    s['muin-maqraa'].groups[0].members.push({ id: 'm2', name: 'عمر', sid: '' });
    const r = await run(s);
    eq(notes(r).length, 2);
    eq(errs(r).length, 1);
    ok(/ماجد/.test(errs(r)[0].text), errs(r)[0].text);
  });
  await T('2.6 درس فائت يشير إلى إسناد حذف: مشكلة. وطالبه المؤرشف: لا', async () => {
    const s = base();
    s['muin-att'].miss = [
      { aid: 'a1', sid: 's1', d: '2026-03-01', i: 3, a: null, text: '', st: '' },
      { aid: 'a404', sid: 's1', d: '2026-03-02', i: 4, a: null, text: '', st: '' }
    ];
    const r = await run(s);
    eq(errs(r).length, 1);
    ok(/a404/.test(errs(r)[0].text), errs(r)[0].text);
  });
  await T('2.7 فرع فيه خطة ليست في قائمة الخطط، أو فرع غير موجود، أو جذر يشير إلى فرع محذوف', async () => {
    const s = base();
    s['muin-curr'].f.f1.items.push({ t: 'p', id: 'gone' }, { t: 'f', id: 'nope' });
    s['muin-curr'].root.push({ t: 'f', id: 'f9' });
    const r = await run(s);
    eq(errs(r).length, 3);
  });
  await T('2.8 مجموعة طالب محذوفة: مشكلة', async () => {
    const s = base();
    s['muin-studs'].list[0].grp = 'g404';
    const r = await run(s);
    eq(errs(r).length, 1);
    ok(/مجموعة الطالب/.test(errs(r)[0].text), errs(r)[0].text);
  });
  await T('3.1 معرّف يتكرر في جدول: مشكلة. وطالب في القائمة والمؤرشفين معًا: مشكلة', async () => {
    const s = base();
    s['muin-studs'].list.push(stud('s1', 'مكرر'));
    s['muin-studs'].arch = [{ s: stud('s2', 'خالد'), asg: [], at: '2026-03-05' }];
    const r = await run(s);
    ok(
      errs(r).some(i => /المعرّف نفسه/.test(i.text)),
      errs(r)
    );
    ok(
      errs(r).some(i => /في القائمة وفي المؤرشفين/.test(i.text)),
      errs(r)
    );
  });
  await T('3.2 اسمان متطابقان (ولو اختلف التشكيل والهمزة): ملاحظة واحدة', async () => {
    const s = base();
    s['muin-studs'].list.push(stud('s3', 'أَحمد'), stud('s4', 'احمد'));
    const r = await run(s);
    eq(notes(r).length, 1);
    ok(/3 طلاب بالاسم نفسه/.test(notes(r)[0].text), notes(r)[0].text);
  });
  await T('4.1 بيانات ناقصة أو بأنواع خاطئة لا تعطّل الفاحص', async () => {
    const r = await run({
      'muin-studs': { list: 'x', asg: [null, 5, {}], arch: [{}] },
      'muin-att': { days: [1], miss: 'y' },
      'muin-sard': [],
      'muin-curr': { f: { a: 1 } }
    });
    ok(Array.isArray(r.issues), 'لم يرجع تقريرًا');
  });
  await T('5.1 الجداول المسجَّلة كلها لها قسم ومفتاح مسجَّلان في keys.ts وparts.config.json', async () => {
    const { TABLES } = await import(path.join(ROOT, 'src/integrity/check.ts'));
    const keysSrc = fs.readFileSync(path.join(ROOT, 'src/data/keys.ts'), 'utf8');
    const parts = JSON.parse(fs.readFileSync(path.join(ROOT, 'parts.config.json'), 'utf8'));
    const slugs = new Set((parts.parts || parts).map(p => p.slug));
    for (const t of TABLES) {
      ok(keysSrc.includes("'" + t.key + "'"), 'المفتاح ' + t.key + ' غير مسجَّل في keys.ts');
      ok(slugs.has(t.part), 'القسم ' + t.part + ' غير موجود في parts.config.json');
    }
  });

  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات فاحص سلامة البيانات\n\nنجح ${pass} وفشل ${fail}\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? '\n    ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(resFile('integrity'), md);
  console.log(md);
  process.exit(fail ? 1 : 0);
})();
