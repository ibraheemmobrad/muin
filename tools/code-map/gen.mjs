// يقرأ المشروع ويكتب بيانات «خريطة الكود»: الأقسام، والملفات ودوالها وأنواعها، والجداول (مفاتيح التخزين)،
// والشاشات، والاختبارات، والمخالفات. للقراءة فقط: لا يغيّر شيئًا في المشروع.
// التشغيل: node tools/code-map/gen.mjs [مجلد_الإخراج]   (الافتراضي code-map-out)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const out = path.resolve(root, process.argv[2] || 'code-map-out');
const require = createRequire(path.join(root, 'package.json'));
/* مكتبة typescript في هذا المشروع (٧) بلا واجهة برمجية، فنأخذ نسخة تحليل متاحة: محلية أو عامة */
const loadTs = () => {
  for (const spec of ['typescript', '/opt/node22/lib/node_modules/typescript', process.env.TS_API || '']) {
    if (!spec) continue;
    try {
      const m = require(spec);
      if (typeof m.createSourceFile === 'function') return m;
    } catch {
      /* التالي */
    }
  }
  throw new Error('لا توجد نسخة typescript بواجهة برمجية: ثبّت typescript@5 أو ضع مساره في TS_API');
};
const ts = loadTs();
const checker = await import(pathToFileURL(path.join(root, 'tools/parts-check.mjs')).href);

const cfg = JSON.parse(fs.readFileSync('parts.config.json', 'utf8'));
const parts = cfg.parts || cfg;
const baseline = JSON.parse(fs.readFileSync('parts.baseline.json', 'utf8'));
const SKIP = new Set(['node_modules', '.git', 'dist', 'site', 'code-map-out', 'fonts']);
const CODE = /\.(ts|tsx|js|mjs|css)$/;
const BIG = 400_000;
const norm = p => p.split(path.sep).join('/');

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, acc);
    else acc.push(norm(path.relative(root, f)));
  }
  return acc;
}
const all = [
  ...walk('src').filter(f => CODE.test(f) || f === 'src/index.html'),
  ...walk('tools').filter(f => /\.(mjs|sh)$/.test(f) && !f.startsWith('tools/code-map/')),
  ...fs
    .readdirSync('tests')
    .filter(f => /\.(test\.js|js)$/.test(f) && !/results/.test(f))
    .map(f => 'tests/' + f)
].sort();
const idx = new Map(all.map((f, i) => [f, i]));

const ownersOf = f => parts.filter(p => (p.paths || []).some(x => f === x || f.startsWith(x + '/'))).map(p => p.slug);

/* ---- التحليل الشجري للتصريحات ---- */
const squash = s => s.replace(/\s+/g, ' ').trim();
const docOf = (src, node) => {
  const ranges = ts.getLeadingCommentRanges(src, node.getFullStart()) || [];
  const txt = ranges
    .map(r => src.slice(r.pos, r.end))
    .map(c =>
      c
        .replace(/^\/\*\*?/, '')
        .replace(/\*\/$/, '')
        .split('\n')
        .map(l => l.replace(/^\s*(\*|\/\/)\s?/, ''))
        .join(' ')
    )
    .join(' ');
  return squash(txt).slice(0, 400);
};
const lineOf = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;

function collect(sf, src) {
  const list = [];
  const push = (node, name, kind, sig, extra = {}) =>
    list.push({
      n: name,
      k: kind,
      l: lineOf(sf, node.getStart(sf)),
      e: lineOf(sf, node.getEnd()),
      x: !!(node.modifiers || []).some(m => m.kind === ts.SyntaxKind.ExportKeyword),
      sig: sig.slice(0, 700),
      doc: docOf(src, node),
      ...extra
    });
  const members = lit => {
    const out = [];
    for (const m of lit.properties) {
      const nm = m.name ? m.name.getText(sf) : '';
      if (!nm) continue;
      let k = 'قيمة';
      let sig = nm;
      if (ts.isMethodDeclaration(m) || ts.isGetAccessor(m)) {
        k = ts.isGetAccessor(m) ? 'قراءة' : 'دالة';
        sig = squash(src.slice(m.getStart(sf), m.body ? m.body.getStart(sf) : m.getEnd()));
      } else if (
        ts.isPropertyAssignment(m) &&
        (ts.isArrowFunction(m.initializer) || ts.isFunctionExpression(m.initializer))
      ) {
        k = 'دالة';
        const f = m.initializer;
        sig = squash(nm + ': ' + src.slice(f.getStart(sf), f.body.getStart(sf)));
      } else if (ts.isShorthandPropertyAssignment(m)) sig = nm;
      out.push({
        n: nm,
        k,
        l: lineOf(sf, m.getStart(sf)),
        e: lineOf(sf, m.getEnd()),
        sig: sig.slice(0, 300),
        doc: docOf(src, m)
      });
    }
    return out.slice(0, 120);
  };
  const stmt = s => {
    if (ts.isFunctionDeclaration(s) && s.name) {
      push(s, s.name.text, 'دالة', squash(src.slice(s.getStart(sf), s.body ? s.body.getStart(sf) : s.getEnd())));
    } else if (ts.isClassDeclaration(s) && s.name) {
      push(s, s.name.text, 'صنف', 'class ' + s.name.text);
    } else if (ts.isInterfaceDeclaration(s)) {
      push(s, s.name.text, 'نوع بيانات', s.getText(sf), { shape: true });
    } else if (ts.isTypeAliasDeclaration(s)) {
      push(s, s.name.text, 'نوع بيانات', s.getText(sf), { shape: true });
    } else if (ts.isEnumDeclaration(s)) {
      push(s, s.name.text, 'تعداد', s.getText(sf), { shape: true });
    } else if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const init = d.initializer;
        const nm = d.name.text;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          push(
            s,
            nm,
            'دالة',
            ts.isBlock(init.body)
              ? squash('const ' + nm + ' = ' + src.slice(init.getStart(sf), init.body.getStart(sf)))
              : squash('const ' + nm + ' = ' + init.getText(sf))
          );
        } else if (init && ts.isObjectLiteralExpression(init) && init.properties.length > 1) {
          push(s, nm, 'كائن', 'const ' + nm + ' = { … ' + init.properties.length + ' عنصرًا }', {
            members: members(init)
          });
        } else {
          const t = init ? squash(init.getText(sf)).slice(0, 160) : '';
          push(s, nm, 'ثابت', 'const ' + nm + (t ? ' = ' + t : ''));
        }
      }
    } else if (ts.isExpressionStatement(s)) {
      /* (function(){ … })() أو (() => { … })(): ندخل جسمها */
      let ex = s.expression;
      while (ts.isParenthesizedExpression(ex)) ex = ex.expression;
      if (ts.isCallExpression(ex)) {
        let fn = ex.expression;
        while (ts.isParenthesizedExpression(fn)) fn = fn.expression;
        if ((ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)) && fn.body && ts.isBlock(fn.body))
          fn.body.statements.forEach(stmt);
      }
    }
  };
  sf.statements.forEach(stmt);
  return list;
}

const headComment = src => {
  const m = src.match(/^(?:\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*))+/);
  if (!m) return '';
  return squash(
    m[0]
      .split('\n')
      .map(l => l.replace(/^\s*(\/\/+|\/\*+|\*+\/?)\s?/, '').replace(/\*\/\s*$/, ''))
      .join(' ')
  ).slice(0, 600);
};
const resolve = (from, spec) => {
  const base = norm(path.posix.normalize(path.posix.join(path.posix.dirname(from), spec)));
  for (const c of [base, base + '.ts', base + '.tsx', base + '.js', base + '/index.ts', base + '/index.tsx'])
    if (idx.has(c)) return idx.get(c);
  return null;
};
const GL = checker.GLOBALS || {};
const gre = new RegExp('(?<![.\\w$])(?:window\\.)?(' + Object.keys(GL).join('|') + ')\\b(?=\\s*[.?\\[(])', 'g');

/* ---- سجلّ المفاتيح ---- */
const keysSrc = ts.transpileModule(fs.readFileSync('src/data/keys.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const sandbox = { exports: {}, module: { exports: {} } };
vm.runInNewContext(keysSrc, sandbox);
const KEYS = (sandbox.exports.KEYS || sandbox.module.exports.KEYS || []).map(k => ({
  key: k.key instanceof RegExp ? null : k.key,
  re: k.key instanceof RegExp ? k.key.source : null,
  owner: k.owner,
  fmt: k.fmt,
  note: k.note
}));
const keyMatches = (k, lit) => {
  const probe = /-$/.test(lit) ? lit + 'x' : lit;
  if (k.key) return k.key === lit;
  try {
    return new RegExp(k.re).test(probe);
  } catch {
    return false;
  }
};
const partTables = parts.flatMap(p =>
  (p.tables || []).map(t => ({
    slug: p.slug,
    t,
    re: new RegExp('^' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/<[^>]+>/g, '.*') + '$')
  }))
);

/* ---- الملفات ---- */
const files = [];
const sources = [];
const WRITE = /\b(?:set|setItem|del|remove|put|commit)\s*\(/;
for (const f of all) {
  const src = fs.readFileSync(f, 'utf8');
  const big = src.length > BIG;
  const rec = {
    i: idx.get(f),
    p: f,
    part: ownersOf(f),
    lines: src.split('\n').length,
    bytes: src.length,
    kind: /\.tsx?$/.test(f)
      ? 'TypeScript'
      : /\.css$/.test(f)
        ? 'تنسيق'
        : f.startsWith('tests/')
          ? 'اختبار'
          : f.startsWith('tools/')
            ? 'أداة'
            : /\.html$/.test(f)
              ? 'صفحة'
              : 'JavaScript قديم',
    summary: headComment(src),
    exports: [],
    imports: [],
    globals: [],
    keys: [],
    wkeys: [],
    big
  };
  if (/\.(ts|tsx|js|mjs)$/.test(f) && !big) {
    const sf = ts.createSourceFile(
      f,
      src,
      ts.ScriptTarget.Latest,
      true,
      f.endsWith('x') ? ts.ScriptKind.TSX : f.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
    );
    rec.exports = collect(sf, src);
    const im = new Set();
    for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"]+)['"]/g)) {
      const t = resolve(f, m[1]);
      if (t !== null) im.add(t);
    }
    rec.imports = [...im];
    rec.globals = [...new Set([...src.matchAll(gre)].map(m => m[1]))];
    const k = new Set(),
      w = new Set();
    const consts = new Map();
    for (const m of src.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*['"`]((?:muin|ts)-[^'"`]*)['"`]/g))
      consts.set(m[1], m[2]);
    for (const line of src.split('\n')) {
      if (WRITE.test(line))
        for (const m of line.matchAll(/\b(?:set|setItem|del|remove|put|commit)\s*\(\s*(\w+)/g))
          if (consts.has(m[1])) w.add(consts.get(m[1]).replace(/\$\{[^}]*\}?.*$/, ''));
      for (const m of line.matchAll(/['"`]((?:muin|ts)-[A-Za-z0-9_<>${}.:-]*)/g)) {
        const lit = m[1].replace(/\$\{[^}]*\}?.*$/, '');
        k.add(lit);
        if (WRITE.test(line)) w.add(lit);
      }
    }
    rec.keys = [...k];
    rec.wkeys = [...w];
  }
  files.push(rec);
  if (!big) sources.push({ i: rec.i, s: src });
}
const importedBy = new Map();
for (const r of files) for (const t of r.imports) (importedBy.get(t) || importedBy.set(t, []).get(t)).push(r.i);
for (const r of files) r.by = importedBy.get(r.i) || [];

/* ---- الشاشات ---- */
const html = fs.readFileSync('src/index.html', 'utf8');
const tabName = {};
const screens = [];
for (const m of html.matchAll(/<section class="screen"([^>]*)>/g)) {
  const a = m[1];
  const id = (a.match(/id="([^"]+)"/) || [])[1];
  const title = (a.match(/data-title="([^"]*)"/) || [])[1] || '';
  const tab = (a.match(/data-tab="([^"]+)"/) || [])[1] || '';
  if (/data-root/.test(a) && tab && !tabName[tab]) tabName[tab] = title;
  const used = files
    .filter(r => r.p !== 'src/index.html' && sources.length && r.p.startsWith('src/') && !r.big)
    .map(r => r);
  screens.push({ id, title, tab, files: [] });
}
for (const s of screens) {
  const re = new RegExp('[\'"`]' + s.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"`]');
  s.files = sources.filter(x => files[x.i].p.startsWith('src/') && re.test(x.s)).map(x => x.i);
  const own = [...new Set(s.files.flatMap(i => files[i].part))];
  s.part = own[0] || '';
  s.parts = own;
}

/* ---- الاختبارات ---- */
const tests = [];
for (const r of files.filter(r => r.p.startsWith('tests/') && r.p.endsWith('.test.js'))) {
  const src = sources.find(x => x.i === r.i)?.s || '';
  const titles = [...src.matchAll(/\bT\(\s*['"`]([^'"`]+)/g)].map(m => m[1]);
  const hit = new Set();
  for (const m of src.matchAll(gre)) hit.add(m[1]);
  const touches = new Set();
  for (const g of hit) {
    const n = [...src.matchAll(new RegExp('\\b' + g + '\\.', 'g'))].length;
    if (n >= 3) (GL[g] || []).forEach(s => touches.add(s));
  }
  const byName = [
    [/studs|archive|identity/, ['students', 'attendance']],
    [/^tests\/plans|plans-/, ['plans', 'parent-messages', 'readiness']],
    [/sard/, ['sard']],
    [/maqraa/, ['maqraa']],
    [/exam/, ['exams']],
    [/book/, ['books']],
    [/design/, ['design']],
    [/cut/, ['recording-cut']],
    [/tjfind/, ['tajweed-finder']],
    [/tajweed/, ['tajweed-studio', 'tajweed-series']],
    [/release|data|keys/, ['backup']],
    [/update|upgrade/, ['install-update']],
    [/search/, ['search']],
    [/parts/, []]
  ];
  for (const [re, ps] of byName) if (re.test(r.p)) ps.forEach(x => touches.add(x));
  tests.push({ i: r.i, file: r.p, lines: r.lines, titles, parts: [...touches] });
}

/* ---- التحليل الفعلي للحدود ---- */
let analysis = { violations: [], observed: new Map() };
try {
  const L = await checker.load(root);
  analysis = checker.analyze(root, L.parts || L);
} catch (e) {
  console.error('تحذير: تعذّر تحليل الحدود:', String(e).slice(0, 200));
}
const vio = [];
const V = analysis.violations;
const vEntries =
  V instanceof Map
    ? [...V.entries()]
    : Array.isArray(V)
      ? V.map(v => (Array.isArray(v) ? v : [v.id || v.key, v.text || v.msg]))
      : Object.entries(V || {});
for (const [id, text] of vEntries)
  vio.push({ id, text: String(text || ''), old: (baseline.violations || baseline || []).includes?.(id) ?? false });
const observed = {};
for (const [k, v] of analysis.observed || []) observed[k] = [...v];

/* ---- الأقسام ---- */
const usedBy = {};
for (const p of parts) for (const u of p.uses || []) (usedBy[u] ||= []).push(p.slug);
const partRecs = parts.map(p => ({
  slug: p.slug,
  name: p.name,
  owns: p.owns || [],
  uses: p.uses || [],
  usedBy: usedBy[p.slug] || [],
  observed: observed[p.slug] || [],
  paths: p.paths || [],
  tables: p.tables || [],
  check: p.check || '',
  passes: !!p.passes,
  files: files.filter(r => r.part.includes(p.slug)).map(r => r.i),
  screens: screens.filter(s => s.parts.includes(p.slug)).map(s => s.id),
  tests: tests.filter(t => t.parts.includes(p.slug)).map(t => t.i)
}));

const keyRecs = KEYS.map(k => {
  const lit = k.key || k.re;
  const who = [...new Set(partTables.filter(t => (k.key ? t.re.test(k.key) : false) || t.t === lit).map(t => t.slug))];
  const src = files.filter(r => r.p.startsWith('src/'));
  const touched = src.filter(r => r.keys.some(x => keyMatches(k, x))).map(r => r.i);
  const wrote = src.filter(r => r.wkeys.some(x => keyMatches(k, x))).map(r => r.i);
  return { ...k, parts: who, files: touched, writers: wrote };
});

const counts = {
  parts: parts.length,
  files: files.length,
  lines: files.reduce((a, r) => a + r.lines, 0),
  screens: screens.length,
  keys: keyRecs.length,
  tests: tests.reduce((a, t) => a + t.titles.length, 0),
  violations: vio.length
};
fs.mkdirSync(out, { recursive: true });
const lines = arr => '[\n' + arr.map(x => JSON.stringify(x)).join(',\n') + '\n]\n';
fs.writeFileSync(
  path.join(out, 'map.json'),
  JSON.stringify({
    generated: new Date().toISOString().slice(0, 10),
    counts,
    tabName,
    parts: partRecs,
    screens,
    keys: keyRecs,
    tests,
    violations: vio
  })
);
fs.writeFileSync(path.join(out, 'files.json'), lines(files));
fs.writeFileSync(path.join(out, 'source.json'), lines(sources));
console.log(JSON.stringify(counts), 'bytes:', fs.statSync(path.join(out, 'source.json')).size);
