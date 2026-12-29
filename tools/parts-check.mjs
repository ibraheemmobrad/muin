// فاحص حدود الأجزاء: يقرأ parts.config.json ويمسك أي ترابط جديد بين أجزاء التطبيق لم يُصرَّح به.
//
// ما يفحصه (كل مخالفة لها مفتاح ثابت يُسجَّل في parts.baseline.json إن كانت قديمة):
//   use:<ملف>-><ملف>     ملف في جزء يستورد ملفًا من جزء آخر ليس في uses له
//   global:<ملف>-><اسم>   ملف يستعمل واجهة جزء آخر (Studs وCurr وPlans…) وهي ليست في uses له
//   write:<ملف>-><جدول>   ملف يكتب مباشرة في جدول يملكه جزء آخر
//   cycle:<أجزاء>         أجزاء تعتمد على بعضها في دائرة (في uses أو فيما يُرى في الملفات)
//   folder:<مسار>        مجلد أو ملف في src لا يتبع جزءًا مسجَّلًا ولا هو من المشترك
//   config:<سبب>         خطأ في parts.config.json نفسه (لا يُسجَّل في baseline أبدًا)
//
// حدود الفحص (يُعلنها التقرير ولا يخفيها):
//   - ملف يخدم أكثر من جزء (plans.js فيه الخطط ورسائل الأولياء وفحص الاستعداد) يُسمح له بما يُسمح به لأيٍّ منها.
//   - الكتابة تُلتقط حين يظهر اسم المفتاح حرفيًا في السطر نفسه مع set/del، أو في ثابت معرَّف في الملف نفسه.
//   - واجهات الأقسام تُلتقط بأسمائها العامة (GLOBALS أدناه).
//
// تشغيل:  node tools/parts-check.mjs            (يخرج بالرمز 1 إن وُجدت مخالفة جديدة)
//         node tools/parts-check.mjs --init     (ينشئ parts.baseline.json من الموجود الآن، مرة واحدة)
//         node tools/parts-check.mjs --shrink   (يحذف من baseline ما لم يعد مخالفة، ولا يضيف شيئًا)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** ما ليس جزءًا يراه المستخدم: بنية مشتركة يستعملها الجميع، ولا تُفحص حدودها */
export const SHARED_DIRS = ['src/data', 'src/lib', 'src/ui', 'src/app', 'src/styles'];
export const SHARED_FILES = ['src/main.ts', 'src/globals.d.ts', 'src/index.html', 'src/libs.js', 'src/quran.js'];
/** واجهة كل قسم على window: من الأجزاء من يوفّرها (الأول هو الأصل وإليه يُنسب الاعتماد) */
export const GLOBALS = {
  Studs: ['students', 'attendance'],
  Curr: ['curriculum'],
  Plans: ['plans', 'parent-messages', 'readiness'],
  PlanCore: ['plans'],
  PlanDraw: ['plans', 'parent-messages'],
  Sard: ['sard'],
  Maqraa: ['maqraa'],
  Exams: ['exams'],
  ExamCore: ['exams'],
  Designs: ['design'],
  Books: ['books'],
  TjFind: ['tajweed-finder'],
  TjBridge: ['tajweed-series'],
  Ident: ['identity'],
  Snap: ['backup'],
  REL: ['backup']
};

const CODE = /\.(ts|tsx|js|mjs)$/;
const SKIP_DIR = new Set(['node_modules', '.git', 'dist', 'site']);
const norm = p => p.split(path.sep).join('/');

function walk(root, rel, out = []) {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name) || e.name.startsWith('.')) continue;
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) walk(root, r, out);
    else out.push(r);
  }
  return out;
}

/** يزيل التعليقات دون المساس بالنصوص (تقريبًا كافٍ للبحث عن أسماء) */
function stripComments(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

const tableRe = t => new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<id>/g, '.+') + '$');

/**
 * يحلّل المشروع ويعيد كل المخالفات.
 * @param {string} root جذر المشروع
 * @param {Array} parts محتوى parts.config.json
 * @returns {{violations: Map<string,string>, errors: string[], observed: Map<string,Set<string>>}}
 *   violations: مفتاح → شرح بالعربي. errors: أخطاء الإعداد. observed: الاعتماد المرئي بين الأجزاء.
 */
export function analyze(root, parts) {
  const violations = new Map();
  const errors = [];
  const add = (k, why) => violations.set(k, why);
  const slugs = new Set();
  for (const p of parts) {
    if (!/^[a-z0-9-]+$/.test(p.slug || '')) errors.push(`config:اسم جزء غير صالح: ${p.slug}`);
    if (slugs.has(p.slug)) errors.push(`config:اسم جزء مكرر: ${p.slug}`);
    slugs.add(p.slug);
  }
  const by = Object.fromEntries(parts.map(p => [p.slug, p]));
  for (const p of parts) {
    for (const u of p.uses || []) if (!by[u]) errors.push(`config:${p.slug} يستعمل جزءًا غير معرَّف: ${u}`);
    for (const x of p.paths || []) if (!fs.existsSync(path.join(root, x))) errors.push(`config:مسار ${p.slug} غير موجود: ${x}`);
  }
  const allowedOf = o => new Set(o.flatMap(s => [s, ...((by[s] && by[s].uses) || [])]));

  /* من يملك أي ملف: ملف يطابق مسار جزء، أو يقع تحت مجلده */
  const files = walk(root, 'src').filter(f => CODE.test(f) || f === 'src/index.html');
  const ownersOf = f => parts.filter(p => (p.paths || []).some(x => f === x || f.startsWith(x + '/'))).map(p => p.slug);
  const isShared = f => SHARED_FILES.includes(f) || SHARED_DIRS.some(d => f.startsWith(d + '/'));
  const owners = new Map(files.map(f => [f, ownersOf(f)]));

  /* مجلدات وملفات بلا جزء ولا مشترك */
  const orphan = new Set();
  for (const f of walk(root, 'src')) {
    if (/\.(css|woff2?|ttf|png|svg|json|webmanifest|ico)$/.test(f)) continue;
    if (ownersOf(f).length || isShared(f)) continue;
    const parts2 = f.split('/');
    orphan.add(parts2.length > 2 ? parts2.slice(0, 2).join('/') : f);
  }
  for (const o of orphan) add('folder:' + o, `«${o}» ليس تابعًا لأي جزء مسجَّل ولا من المشترك: سجّله في parts.config.json`);

  /* الاعتماد: استيراد ملفات، واستعمال واجهات الأقسام */
  const observed = new Map(parts.map(p => [p.slug, new Set()]));
  const have = new Set(files);
  const resolve = (from, spec) => {
    const base = norm(path.posix.normalize(path.posix.join(path.posix.dirname(from), spec)));
    for (const c of [base, base + '.ts', base + '.tsx', base + '.js', base + '/index.ts', base + '/index.tsx']) if (have.has(c)) return c;
    return null;
  };
  const edge = (from, to, single) => {
    if (single && from !== to) observed.get(from).add(to);
  };
  const gre = new RegExp('(?<![.\\w$])(?:window\\.)?(' + Object.keys(GLOBALS).join('|') + ')\\b(?=\\s*[.?\\[(])', 'g');
  const tables = parts.flatMap(p => (p.tables || []).map(t => ({ t, slug: p.slug, re: tableRe(t) })));
  const tableOf = lit => {
    const probe = /-$/.test(lit) ? lit + 'x' : lit;
    return tables.find(x => x.re.test(probe));
  };
  for (const f of files) {
    const own = owners.get(f);
    if (!own.length || !CODE.test(f)) continue;
    const ok = allowedOf(own);
    const single = own.length === 1;
    const src = stripComments(fs.readFileSync(path.join(root, f), 'utf8'));
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"]+)['"]/g)) {
      const to = resolve(f, m[1]);
      if (!to) continue;
      const tw = owners.get(to);
      if (!tw.length || tw.some(s => own.includes(s))) continue;
      single && tw.forEach(s => edge(own[0], s, true));
      if (!tw.some(s => ok.has(s))) add(`use:${f}->${to}`, `${f} يستورد ${to} من «${tw.join('، ')}» وليس في uses لجزء «${own.join('، ')}»`);
    }
    const seen = new Set();
    for (const m of src.matchAll(gre)) {
      const g = m[1];
      if (seen.has(g)) continue;
      seen.add(g);
      const prov = GLOBALS[g];
      if (prov.some(s => own.includes(s))) continue;
      single && edge(own[0], prov[0], true);
      if (!prov.some(s => ok.has(s))) add(`global:${f}->${g}`, `${f} يستعمل ${g} (من «${prov[0]}») وليس في uses لجزء «${own.join('، ')}»`);
    }
    /* الكتابة المباشرة في جدول جزء آخر */
    const consts = new Map();
    for (const m of src.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*['"`]((?:muin|ts)-[^'"`]*)['"`]/g)) consts.set(m[1], m[2]);
    const hit = lit => {
      const tb = tableOf(lit);
      if (!tb || own.includes(tb.slug)) return;
      add(`write:${f}->${tb.t}`, `${f} يكتب مباشرة في «${tb.t}» وهو جدول «${tb.slug}»: على جزء «${own.join('، ')}» أن يمرّ عبر واجهته`);
    };
    for (const line of src.split('\n')) {
      if (!/\b(?:set|setItem|del|remove|put|commit)\s*\(/.test(line)) continue;
      for (const m of line.matchAll(/['"`]((?:muin|ts)-[A-Za-z0-9_<>${}.:-]*)/g)) hit(m[1].replace(/\$\{[^}]*\}?.*$/, ''));
      for (const m of line.matchAll(/\b(?:set|setItem|del|remove|put|commit)\s*\(\s*(\w+)/g)) if (consts.has(m[1])) hit(consts.get(m[1]));
    }
  }

  /* الدوائر: في uses، وفيما رُئي بين ملفات تخدم جزءًا واحدًا */
  const cycles = graph => {
    const idx = new Map(), low = new Map(), onS = new Set(), st = [], out = [];
    let i = 0;
    const go = v => {
      idx.set(v, i); low.set(v, i); i++; st.push(v); onS.add(v);
      for (const w of graph.get(v) || []) {
        if (!idx.has(w)) { go(w); low.set(v, Math.min(low.get(v), low.get(w))); }
        else if (onS.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
      }
      if (low.get(v) === idx.get(v)) {
        const c = [];
        let w;
        do { w = st.pop(); onS.delete(w); c.push(w); } while (w !== v);
        if (c.length > 1) out.push(c.sort());
      }
    };
    for (const v of graph.keys()) if (!idx.has(v)) go(v);
    return out;
  };
  const declared = new Map(parts.map(p => [p.slug, new Set((p.uses || []).filter(u => by[u]))]));
  for (const c of cycles(declared)) add('cycle:uses:' + c.join(','), `في uses دائرة: ${c.join(' ⇄ ')}`);
  for (const c of cycles(observed)) add('cycle:seen:' + c.join(','), `في الملفات دائرة اعتماد بين: ${c.join(' ⇄ ')}`);
  return { violations, errors, observed };
}

/** يقارن بالمسجَّل القديم: الجديد يفشل، والقديم الذي زال يُذكر */
export function compare(violations, baseline) {
  const old = new Set(baseline);
  const fresh = [...violations].filter(([k]) => !old.has(k));
  const gone = baseline.filter(k => !violations.has(k));
  return { fresh, gone };
}

export function load(root) {
  const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const parts = read('parts.config.json');
  const bf = path.join(root, 'parts.baseline.json');
  return { parts, baseline: fs.existsSync(bf) ? read('parts.baseline.json') : null };
}

function cli() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const a = process.argv.slice(2);
  const { parts, baseline } = load(root);
  const r = analyze(root, parts);
  if (r.errors.length) {
    console.log('❌ خطأ في parts.config.json:\n' + r.errors.map(e => ' - ' + e.replace(/^config:/, '')).join('\n'));
    process.exit(1);
  }
  const bf = path.join(root, 'parts.baseline.json');
  if (a.includes('--init')) {
    if (baseline) return console.log('parts.baseline.json موجود: لا يُعاد إنشاؤه (القائمة تنقص ولا تزيد). استعمل --shrink.');
    fs.writeFileSync(bf, JSON.stringify([...r.violations.keys()].sort(), null, 1) + '\n');
    return console.log(`سُجِّلت ${r.violations.size} مخالفة قديمة في parts.baseline.json`);
  }
  if (!baseline) {
    console.log('❌ لا parts.baseline.json: شغّل --init مرة واحدة');
    process.exit(1);
  }
  const { fresh, gone } = compare(r.violations, baseline);
  if (a.includes('--shrink')) {
    const keep = baseline.filter(k => r.violations.has(k));
    fs.writeFileSync(bf, JSON.stringify(keep, null, 1) + '\n');
    return console.log(`حُذف ${gone.length} من القائمة القديمة، وبقي ${keep.length}`);
  }
  if (gone.length) console.log(`ℹ️ ${gone.length} مخالفة قديمة زالت: شغّل --shrink لحذفها من القائمة`);
  if (fresh.length) {
    console.log(`❌ ${fresh.length} مخالفة جديدة في حدود الأجزاء:\n` + fresh.map(([k, w]) => ` - [${k}] ${w}`).join('\n'));
    console.log('\nإمّا أن تمرّ عبر واجهة الجزء الآخر، أو تُضاف العلاقة إلى uses في parts.config.json بعد موافقة صاحب المشروع.');
    process.exit(1);
  }
  console.log(`✅ حدود الأجزاء سليمة (${r.violations.size} مخالفة قديمة مسجَّلة، لا جديد)`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) cli();
