// اختبارات بلا متصفح: سجلّ مفاتيح التخزين، وقراءة الأرقام، وتواريخ اليوم المحلي (src/data/keys.ts وdigits.ts وdates.ts)
// تشغيل: node tests/keys.test.js        (لا يحتاج بناءً ولا متصفحًا)
// الفكرة: كل مفتاح يكتبه التطبيق يجب أن يكون مسجَّلًا في keys.ts، وكل مسجَّل يدخل النسخة الاحتياطية إلا مفاتيحها هي،
// فلا يُضاف مفتاح يضيع من النسخ الاحتياطية دون أن يفشل هذا الاختبار.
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
  ok(
    Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b),
    (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)
  );
const load = f => import(path.join(ROOT, 'src/data', f));

function walk(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) {
      if (f.name !== 'styles') walk(p, out);
    } else if (/\.(ts|tsx|js)$/.test(f.name) && !/\.d\.ts$/.test(f.name)) out.push(p);
  }
  return out;
}
// ما يشبه مفتاحًا وليس مفتاح تخزين: حدث، واسم ذاكرة مؤقتة، وبادئات تُركَّب منها المفاتيح
const NOT_KEYS = new Set(['muin-rename', 'muin-portable', 'muin-data', 'muin-']);

(async () => {
  const K = await load('keys.ts');
  const D = await load('digits.ts');
  const DT = await load('dates.ts');

  await T('1.1 كل مفتاح في الشيفرة مسجَّل في keys.ts (مفتاح جديد بلا تسجيل يفشل هنا)', () => {
    const lit = /['"`]((?:muin|ts)-[A-Za-z0-9_.\-]*)['"`]/g;
    const miss = [];
    for (const f of walk(path.join(ROOT, 'src'))) {
      if (/sw\.js$/.test(f)) continue;
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(lit)) {
        const k = m[1];
        if (NOT_KEYS.has(k)) continue;
        /* بادئة مفتاح مركّب (muin-plan- + id): يكفي أن يطابقها نمط */
        if (k.endsWith('-')) {
          if (!K.KEYS.some(i => typeof i.key !== 'string' && i.key.test(k + 'x')))
            miss.push(path.relative(ROOT, f) + ': ' + k);
        } else if (!K.keyInfo(k)) miss.push(path.relative(ROOT, f) + ': ' + k);
      }
    }
    ok(!miss.length, 'مفاتيح غير مسجَّلة: ' + [...new Set(miss)].join(' | '));
  });

  await T('1.2 كل مسجَّل يطابق APP_KEY، ولا يخرج من النسخة الاحتياطية إلا muin-bk-*', () => {
    for (const i of K.KEYS) {
      const sample =
        typeof i.key === 'string'
          ? i.key
          : i.key.source
              .replace(/^\^/, '')
              .replace(/\(\?[!=][^)]*\)/g, '')
              .replace(/\.\+|\.\*/g, 'x1')
              .replace(/\\/g, '');
      ok(K.APP_KEY.test(sample), 'لا يطابق APP_KEY: ' + sample);
      eq(K.inBackup(sample), !/^muin-bk-/.test(sample), 'النسخة الاحتياطية: ' + sample);
    }
  });

  await T('1.3 شرط النسخة الاحتياطية في release.js هو نفسه ما في السجل', () => {
    const rel = fs.readFileSync(path.join(ROOT, 'src/release.js'), 'utf8');
    const m = /const OURS = k => (\/.+?\/)\.test\(k\) && !(\/.+?\/)\.test\(k\);/.exec(rel);
    ok(m, 'تغيّر شكل OURS في release.js: حدّث هذا الاختبار');
    eq(m[1], String(K.APP_KEY));
    eq(m[2], String(K.NO_BACKUP));
  });

  await T('1.4 لا مفتاحان مسجَّلان يتداخلان (كل مفتاح له صاحب واحد)', () => {
    const exact = K.KEYS.filter(i => typeof i.key === 'string').map(i => i.key);
    eq(new Set(exact).size, exact.length, 'مفتاح مكرر');
    for (const k of exact) {
      const hits = K.KEYS.filter(i => (typeof i.key === 'string' ? i.key === k : i.key.test(k)));
      eq(hits.length, 1, 'يطابقه أكثر من سجل: ' + k);
    }
  });

  await T('1.5 صيغ المفاتيح: ما كان JSON يُفحص، وما سواه لا', () => {
    eq(K.formatOf('muin-sard'), 'json');
    eq(K.formatOf('muin-plan-abc'), 'json');
    eq(K.formatOf('ts-lesson-x1'), 'json');
    eq(K.formatOf('muin-apptheme'), 'text');
    eq(K.formatOf('muin-corrupt-muin-sard'), 'text');
    eq(K.formatOf('muin-غير-مسجل'), 'text');
    eq(K.validJson('{"a":1}'), true);
    eq(K.validJson('{"a":'), false);
  });

  await T('2.1 الأرقام: عربية وفارسية ولاتينية وفاصل عشري عربي', () => {
    eq(D.natDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
    eq(D.natDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
    eq(D.natDigits('٣٫٥ صفحة'), '3.5 صفحة');
    eq(D.toNum('٣٫٥'), 3.5);
    eq(D.toNum('۱۲'), 12);
    eq(D.toNum('١٬٢٣٤'), 1234);
    eq(D.toNum(' 7 '), 7);
    eq(D.toNum(''), NaN);
    eq(D.toNum('abc'), NaN);
    eq(D.toNum('١٢أ'), NaN);
    eq(D.toNum(null), NaN);
    eq(D.toInt('٢٥', 0), 25);
    eq(D.toInt('٢٫٩', 0), 2);
    eq(D.toInt('س', 7), 7);
  });

  await T('3.1 اليوم المحلي: بعد منتصف الليل بدقائق هو اليوم الجديد لا أمس (toISOString يخطئ شرق UTC)', () => {
    eq(DT.isoLocal(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
    eq(DT.isoLocal(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
    eq(DT.isoLocal(new Date(2026, 2, 1, 1, 0)), '2026-03-01');
    // التاريخ الذي يُرجعه الظهر المحلي يطابق ما كُتب، ولا ينزلق
    eq(DT.isoLocal(DT.dateOfIso('2026-02-28')), '2026-02-28');
    eq(DT.dateOfIso('2026-02-30'), null);
    eq(DT.dateOfIso('2026-13-01'), null);
    eq(DT.dateOfIso('٢٠٢٦-٠١-٠١'), null);
    eq(DT.dateOfIso(''), null);
  });

  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.filter(r => r[0] === '❌').length;
  const md =
    `# نتائج اختبارات السجلّ والأرقام والتواريخ\n\nنجح ${pass} وفشل ${fail}\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(resFile('keys'), md);
  console.log(md);
  process.exit(fail ? 1 : 0);
})();
