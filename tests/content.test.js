// اختبار المحتوى (بلا متصفح، فلا يحتاج القفل): يفحص المصدر على محظورات المعلّم الدينية وعلى توحيد المصطلحات.
// تشغيل: node tests/content.test.js     السياسة: docs/glossary.md وreports/content-audit.md
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..');
const results = [];
const T = (name, fn) => {
  try {
    const bad = fn();
    results.push(
      bad && bad.length
        ? ['❌', name, bad.slice(0, 8).join(' | ') + (bad.length > 8 ? ` … (+${bad.length - 8})` : '')]
        : ['✅', name]
    );
  } catch (e) {
    results.push(['❌', name, String(e.message || e)]);
  }
};
function walk(d, out = []) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|html|mts)$/.test(f.name)) out.push(p);
  }
  return out;
}
const FILES = walk(path.join(ROOT, 'src')).concat(walk(path.join(ROOT, 'tools')));
const rel = f => path.relative(ROOT, f).replace(/\\/g, '/');
const SRC = FILES.map(f => ({ f: rel(f), lines: fs.readFileSync(f, 'utf8').split('\n') }));
/** أسطر المصدر المطابقة لتعبير، مع استثناء مسمّى معلَّل: [ملف، نمط] */
function scan(re, allow = []) {
  const out = [];
  for (const { f, lines } of SRC)
    lines.forEach((l, i) => {
      if (!re.test(l)) return;
      if (allow.some(([af, ar]) => f === af && (!ar || ar.test(l)))) return;
      out.push(`${f}:${i + 1}`);
    });
  return out;
}

/* ١) لا نص ديني يولّده التطبيق: لا تحية ولا دعاء ولا ذكر ولا ثناء. ما يكتبه المعلّم بيده لا يدخل هنا */
const RELIGIOUS =
  /السلام عليكم|ورحمة الله|جزاك|بارك الله|زادك الله|وفّق(ك|ه|كم) الله|ونفع به|سائلين الله|أهل القرآن|سبحانك|أستغفرك|بإذن الله|ﷺ|رضي الله|إن شاء الله|الحمد لله|سبحان الله/;
T('١-١ لا تحية ولا دعاء ولا ذكر في نصوص يولّدها التطبيق', () =>
  scan(RELIGIOUS, [
    /* نسبة الطريقة لصاحبها في «عن التطبيق»: ليست نصًّا يولّده التطبيق في ناتج المعلّم. قراره إن أبقاها */
    ['src/index.html', /الحوطي رحمه الله/],
    ['src/plans-core.js', /الحوطي رحمه الله/]
  ])
);
/* البسملة: خيار يفعّله المعلّم فقط. تُرسم من المواضع المسمّاة، وبشرط خيار غير مفعّل افتراضيًا */
T('١-٢ البسملة لا تظهر إلا في المواضع المسمّاة (خيار غير مفعّل افتراضيًا)', () =>
  scan(/بسم الله/, [
    ['src/design/engine.ts', /بسم الله الرحمن الرحيم/],
    ['src/plans.js', /بسم الله الرحمن الرحيم/]
  ])
);
T('١-٣ البسملة خيار غير مفعّل في الجديد: التصميم والخطة والاختبار', () => {
  const bad = [];
  if (!/noBism\(freshLook\(\)\)/.test(fs.readFileSync(path.join(ROOT, 'src/design/model.ts'), 'utf8')))
    bad.push('design/model.ts fresh');
  if (!/bism: false,\n\s+info: \[\{ k: 'اسم الطالب'/.test(fs.readFileSync(path.join(ROOT, 'src/plans.js'), 'utf8')))
    bad.push('plans.js fresh');
  if (!/blocks: null,\n\s+bism: false,/.test(fs.readFileSync(path.join(ROOT, 'src/exam.js'), 'utf8')))
    bad.push('exam.js fresh');
  /* القديم يبقى كما كان: غياب الحقل يعني ظاهرة */
  if (!/plan\.bism !== false/.test(fs.readFileSync(path.join(ROOT, 'src/plans-draw.js'), 'utf8')))
    bad.push('plans-draw: غياب الحقل لا يعني ظاهرة');
  return bad;
});

/* ٢) لا نغمات يولّدها التطبيق */
T('٢-١ لا توليد نغمات ولا أوصاف لها', () =>
  scan(/createOscillator|إكسيليفون|أجراس|نغمات|الجرس الهادئ|P\.(bell|xylo|wood)/, [
    ['tests/content.test.js'],
    /* صفّارة مؤقّت الممتحن: نغمة واحدة وظيفية تنبّه حين ينتهي الوقت (لا لحن). يرفع أمرها إلى المعلّم في التقرير */
    ['src/exam.js', /createOscillator/],
    /* تعليق يشرح ما حُذف */
    ['src/tj-app.js', /لا نغمات يولّدها التطبيق/]
  ])
);

/* ٣) الأيقونتان: لا شكل إنسان ولا عين */
T('٣-١ أيقونتا users وeye بديلتان (قائمة، مكبّر)', () => {
  const s = fs.readFileSync(path.join(ROOT, 'tools/ui-icons.mts'), 'utf8'),
    bad = [];
  if (/M2\.5 20a6\.5|cx="17" cy="9"/.test(s)) bad.push('users: شكل أشخاص');
  if (/s3\.5-7 10-7/.test(s)) bad.push('eye: شكل عين');
  return bad;
});

/* ٤) المصحف: لا آية مكتوبة بالحروف في المصدر خارج القوائم المسمّاة (يُجلب النص من بيانات المجمع) */
T('٤-١ لا نص قرآني (٥ كلمات متتالية فأكثر) مكتوب في المصدر', () => {
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'vendor/quran/hafs.json.gz'))));
  const norm = t =>
    t
      .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u08f0-\u08f2]/g, '')
      .replace(/[ٱأإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064a\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const Q = ' ' + d.i.map(norm).join(' ') + ' ';
  const out = [];
  for (const { f, lines } of SRC) {
    if (f === 'src/quran.js') continue;
    lines.forEach((l, i) => {
      const w = norm(l).split(' ');
      for (let k = 0; k + 5 <= w.length; k++)
        if (Q.includes(' ' + w.slice(k, k + 5).join(' ') + ' ')) {
          out.push(`${f}:${i + 1}`);
          break;
        }
    });
  }
  return out;
});

/* ٥) المصطلحات (docs/glossary.md) */
const UI = FILES.filter(f => !/(tests|data\/quran|quran\.js)/.test(f));
T('٥-١ «اضغط» وحدها: لا «انقر» ولا «المس» في نصوص الواجهة', () => scan(/[«"'>\s](انقر|المس)[ .،»"'<]/, []));
T('٥-٢ «المعلّم» بالشدّة في نصوص الواجهة (عدا حقل [اسم المعلم] المستبدل)', () => {
  const out = [];
  for (const { f, lines } of SRC)
    lines.forEach((l, i) => {
      const t = l.replace(/اسم المعلم/g, '');
      if (/المعلم(?!ّ)/.test(t) && !/^\s*(\/\/|\/\*|\*)/.test(l)) out.push(`${f}:${i + 1}`);
    });
  return out;
});

const bad = results.filter(r => r[0] === '❌');
console.log(results.map(r => r.join(' ')).join('\n'));
console.log(`\n${results.length - bad.length}/${results.length} نجحت`);
process.exit(bad.length ? 1 : 0);
