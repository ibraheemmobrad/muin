// اختبارات بلا متصفح: حدود الوحدات (من يستورد ممّن)، ومطابقة الأنواع المكتوبة لما في السكربتات القديمة، وأدوات src/lib.
// تشغيل: node tests/arch.test.js        (لا يحتاج بناءً ولا متصفحًا)
// الاتجاه المسموح: lib ← data ← ui المشتركة ← الأقسام ← app. فلا يعود المشروع إلى أقسام داخلة بعضها في بعض.
const fs = require('fs'),
  path = require('path'),
  acorn = require('acorn'),
  { results: resFile } = require('./lib');
const ROOT = path.resolve(__dirname, '..'),
  SRC = path.join(ROOT, 'src');
const results = [];
const T = async (name, fn) => {
  try {
    await fn();
    results.push(['✅', name]);
  } catch (e) {
    results.push(['❌', name, String((e && e.message) || e).slice(0, 900)]);
  }
};
const ok = (c, m) => {
  if (!c) throw new Error(typeof m === 'string' ? m : JSON.stringify(m));
};
const eq = (a, b, m) =>
  ok(JSON.stringify(a) === JSON.stringify(b), (m ? m + ': ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));

const walk = d =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(SRC).filter(f => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f));
const read = f => fs.readFileSync(f, 'utf8');
/** الشيفرة بلا تعليقات، فلا يُحسب ما ذُكر في تعليق */
const code = f =>
  read(f)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const rel = f => path.relative(SRC, f).split(path.sep).join('/');
const resolve = (from, spec) => {
  const b = path.resolve(path.dirname(from), spec);
  return [b, b + '.ts', b + '.tsx'].find(x => fs.existsSync(x) && fs.statSync(x).isFile());
};
/** استيرادات الملف داخل المشروع: import وexport … from وimport(…) */
const importsOf = f =>
  [...code(f).matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]/g)]
    .map(m => [m[1], resolve(f, m[1])])
    .filter(([s]) => !s.endsWith('.css'));
const graph = new Map(files.map(f => [rel(f), importsOf(f)]));
const sec = r => (r.includes('/') ? r.split('/')[0] : '(جذر)');
/** أقسام التطبيق: كل مجلد سوى الطبقات المشتركة */
const LAYERS = ['lib', 'data', 'ui', 'app', '(جذر)'];

/** دورات في رسم بياني: مجموعات مترابطة ترابطًا تامًا أكبر من عنصر */
function cycles(adj) {
  const idx = {},
    low = {},
    st = [],
    on = {},
    out = [];
  let i = 0;
  const go = v => {
    idx[v] = low[v] = i++;
    st.push(v);
    on[v] = true;
    for (const w of adj[v] || []) {
      if (idx[w] === undefined) {
        go(w);
        low[v] = Math.min(low[v], low[w]);
      } else if (on[w]) low[v] = Math.min(low[v], idx[w]);
    }
    if (low[v] === idx[v]) {
      const c = [];
      let w;
      do {
        w = st.pop();
        on[w] = false;
        c.push(w);
      } while (w !== v);
      if (c.length > 1) out.push(c.sort());
    }
  };
  for (const v of Object.keys(adj)) if (idx[v] === undefined) go(v);
  return out;
}

(async () => {
  await T('1.1 كل استيراد يُعرف ملفه (وإلا فالفحوص التالية ناقصة)', () => {
    const miss = [...graph].flatMap(([f, L]) => L.filter(([, t]) => !t).map(([s]) => f + ' → ' + s));
    ok(!miss.length, miss.join(' | '));
    ok(files.length > 30 && [...graph.values()].flat().length > 100, 'لم يُقرأ المصدر: ' + files.length);
  });

  await T('1.2 لا دورة استيراد بين الملفات', () => {
    eq(cycles(Object.fromEntries([...graph].map(([f, L]) => [f, L.map(([, t]) => rel(t))]))), []);
  });

  await T('1.3 لا دورة بين المجلدات', () => {
    const adj = {};
    for (const [f, L] of graph)
      for (const [, t] of L)
        if (t.startsWith(SRC) && sec(rel(t)) !== sec(f)) (adj[sec(f)] = adj[sec(f)] || new Set()).add(sec(rel(t)));
    eq(cycles(adj), []);
  });

  await T(
    '1.4 اتجاه الطبقات: lib لا يستورد إلا lib، وdata لا يعرف واجهة ولا قسمًا، وui لا يعرف قسمًا، ولا أحد يستورد app إلا main',
    () => {
      const may = { lib: ['lib'], data: ['lib', 'data'], ui: ['lib', 'data', 'ui'] },
        bad = [];
      for (const [f, L] of graph)
        for (const [, t] of L) {
          if (!t.startsWith(SRC)) continue;
          const a = sec(f),
            b = sec(rel(t));
          if (may[a] && !may[a].includes(b)) bad.push(f + ' → ' + rel(t));
          if (b === 'app' && a !== 'app' && f !== 'main.ts') bad.push(f + ' → ' + rel(t));
        }
      ok(!bad.length, bad.join(' | '));
    }
  );

  await T('1.5 لا يستورد قسم من قسم: المشترك في lib وdata وui، وما سواه عبر window بنوعه (والمستثنى مسمّى)', () => {
    /* الإملاء خدمة في التصميم يستعملها محرر الكتب: تُنقل حين يُعاد بناء شاشتيهما */
    const ALLOW = ['book/mount.tsx → design/state.ts', 'book/ui.tsx → design/ui.tsx'];
    const found = [];
    for (const [f, L] of graph)
      for (const [, t] of L) {
        if (!t.startsWith(SRC)) continue;
        const a = sec(f),
          b = sec(rel(t));
        if (a !== b && !LAYERS.includes(a) && !LAYERS.includes(b)) found.push(f + ' → ' + rel(t));
      }
    const bad = found.filter(x => !ALLOW.includes(x));
    ok(!bad.length, bad.join(' | '));
    const gone = ALLOW.filter(x => !found.includes(x));
    ok(!gone.length, 'استثناء لم يعد لازمًا، احذفه: ' + gone.join(' | '));
  });

  await T('1.6 lib بلا أعلام التطبيق ولا مخزنه ولا أقسامه العامة', () => {
    const bad = files
      .filter(f => sec(rel(f)) === 'lib' && /\b(window|Store|App|Plans|Studs|Files)\b/.test(code(f)))
      .map(rel);
    ok(!bad.length, bad.join(' | '));
  });

  await T('1.7 السكربتات القديمة لا تذكر اسمًا غير معرّف: لا في قسمها ولا في الأقسام قبلها ولا في globals.d.ts', () => {
    const mts = fs.readFileSync(path.join(ROOT, 'tools/vite-muin.mts'), 'utf8'),
      legacy = [...mts.match(/LEGACY = \[([\s\S]*?)\]/)[1].matchAll(/'([a-z-]+)'/g)].map(m => m[1]),
      list = legacy.map(n => 'src/' + n + '.js').filter(f => fs.existsSync(path.join(ROOT, f)));
    /* القائمة قصرت عمدًا في إعادة بناء الواجهة (تعود ملفاتها تدريجيًا): يكفي أن تُقرأ */
    ok(list.length > 2, 'لم أقرأ قائمة السكربتات القديمة: ' + legacy);
    const flags =
      '--ignoreConfig --noEmit --allowJs --checkJs --strict false --target es2022 --module esnext --moduleResolution bundler --allowImportingTsExtensions --lib es2022,dom,dom.iterable --types --skipLibCheck --pretty false'.split(
        ' '
      );
    flags.splice(flags.indexOf('--types') + 1, 0, '');
    const r = require('child_process').spawnSync(
      path.join(ROOT, 'node_modules/.bin/tsc'),
      [...flags, ...list, 'src/globals.d.ts'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }
    );
    /* الفحص غير الصارم يذكر مئات الملاحظات في الشيفرة القديمة: غيابها كلها يعني أنه لم يعمل */
    ok(/src\/[\w-]+\.js\(\d+,\d+\): error TS/.test(r.stdout), 'لم يعمل المدقّق: ' + (r.stdout + r.stderr).slice(0, 300));
    /* مكتبات التصدير تعرّف أسماءها، وStore يضعه boot.ts، وmodule للاختبارات في node */
    const KNOWN = new Set(['Store', 'Media', 'JSZip', 'jspdf', 'PptxGenJS', 'Mp4Muxer', 'WebMMuxer', 'module']),
      bad = new Set();
    for (const f of files) for (const m of fs.readFileSync(f, 'utf8').matchAll(/window\.(\w+) = /g)) KNOWN.add(m[1]);
    /* ما يعرّفه كل سكربت لغيره: أسماؤه في أعلى الملف، وما يضعه على window */
    for (const f of list) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      for (const st of acorn.parse(src, { ecmaVersion: 'latest' }).body) {
        if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') KNOWN.add(st.id.name);
        for (const d of st.declarations || [])
          (d.id.type === 'Identifier' ? [d.id] : d.id.properties.map(x => x.value)).forEach(x => KNOWN.add(x.name));
      }
      for (const m of src.matchAll(/window\.(\w+) = /g)) KNOWN.add(m[1]);
    }
    for (const m of r.stdout.matchAll(
      /^(src\/[\w-]+\.js\(\d+),\d+\): error TS(?:2304|2552|2580|2591): Cannot find name '([^']+)'/gm
    ))
      if (!KNOWN.has(m[2])) bad.add(m[1] + '): ' + m[2]);
    ok(!bad.size, [...bad].slice(0, 20).join(' | '));
  });

  await T('2.1 أداة واحدة لكل عمل في TypeScript: AR وrestoring ومنطقة الإعلان وأيام الأسبوع وnameKey', () => {
    const one = {
      AR: [/\bAR = \(/, ['lib/ar.ts']],
      restoring: [/window\.__restoring/, ['data/restoring.ts']],
      'منطقة الإعلان': [/getElementById\('status'\)/, ['data/say.ts']],
      الأيام: [/= \['الأحد'/, ['lib/date.ts']],
      nameKey: [/\bnameKey = \(s/, ['lib/names.ts']],
      المشاركة: [/navigator\.clipboard\.writeText/, ['data/share.ts']]
    };
    for (const [k, [re, want]] of Object.entries(one))
      eq(
        files
          .filter(f => re.test(code(f)))
          .map(rel)
          .sort(),
        want,
        k
      );
  });

  await T('2.2 لا تحويل as unknown as في الأقسام: الواجهات بينها مكتوبة الأنواع', () => {
    const bad = files.filter(f => /as unknown as/.test(code(f))).map(rel);
    ok(!bad.length, bad.join(' | '));
  });

  /* أسماء ما يضعه plans.js على window.Plans، من شجرته النحوية */
  const planKeys = () => {
    const ast = acorn.parse(read(path.join(SRC, 'plans.js')), { ecmaVersion: 'latest' });
    let obj = null;
    const visit = n => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(visit);
      if (
        n.type === 'AssignmentExpression' &&
        n.left.type === 'MemberExpression' &&
        n.left.object.name === 'window' &&
        n.left.property.name === 'Plans'
      )
        obj = n.right;
      for (const k in n) if (k !== 'loc') visit(n[k]);
    };
    visit(ast);
    const map = o =>
      Object.fromEntries(o.properties.map(p => [p.key.name, p.value.type === 'ObjectExpression' ? map(p.value) : 1]));
    return map(obj);
  };
  /** أسماء حقول واجهة في globals.d.ts من مستواها الأول */
  const typed = name => {
    const s = read(path.join(SRC, 'globals.d.ts')).replace(/\/\*[\s\S]*?\*\//g, '');
    const at = s.indexOf('interface ' + name + ' {');
    ok(at >= 0, 'لا واجهة ' + name);
    let d = 0,
      body = '';
    for (let i = s.indexOf('{', at); i < s.length; i++) {
      const c = s[i];
      if ('}])'.includes(c)) d--;
      if (d === 0 && c === '}') break;
      if (d === 1) body += c;
      if ('{[('.includes(c)) d++;
    }
    return [...body.matchAll(/^ {2}(\w+)\??\s*[:(]/gm)].map(m => m[1]);
  };
  await T('2.3 كل ما تعد به أنواع Plans موجود في plans.js', () => {
    const P = planKeys(),
      F = typed('PlansFacade'),
      A = typed('PlansAsg');
    ok(F.length >= 6 && A.length >= 18, 'لم تُقرأ الأنواع: ' + F.length + '، ' + A.length);
    eq(
      F.filter(k => !(k in P)),
      [],
      'PlansFacade'
    );
    eq(
      A.filter(k => !(k in P.asg)),
      [],
      'PlansAsg'
    );
  });

  const load = f => import(path.join(SRC, 'lib', f));
  await T('3.1 العدّ بالعربية: المفرد والمثنى والجمع والتمييز، والصفر', async () => {
    const { AR, cnt, C0 } = await load('ar.ts');
    const n = x => cnt(x, 'درس واحد', 'درسان', 'دروس', 'درسًا');
    eq([1, 2, 3, 10, 11, 100].map(n), ['درس واحد', 'درسان', '٣ دروس', '١٠ دروس', '١١ درسًا', '١٠٠ درسًا']);
    eq(C0(0, 'لا طلاب', 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا'), 'لا طلاب');
    eq(AR('ص 12'), 'ص ١٢');
  });

  await T('3.2 التاريخ: يوم الجهاز، وما ليس تاريخًا لا يُقرأ، و«قبل …»', async () => {
    const D = await load('date.ts');
    eq(D.iso(new Date(2026, 0, 5, 0, 10)), '2026-01-05');
    eq(D.iso(D.dateOf('2026-02-28')), '2026-02-28');
    eq(D.dateOf('٢٠٢٦-٠١-٠١'), null);
    eq(D.ago(Date.now()), 'الآن');
    eq(D.ago(Date.now() - 2 * 3600e3), 'قبل ساعتين');
    eq(D.DAYS.length, 7);
  });

  await T('3.3 الأسماء: الهمزة والتشكيل لا يفرّقان، والملتبس لا يُربط', async () => {
    const { nameKey, findName } = await load('names.ts');
    eq(nameKey('١- أَحمد  فاطمة'), nameKey('احمد فاطمه'));
    eq(findName('أحمد', ['أحمد', 'احمد']), 'أحمد', 'المطابق حرفًا أولًا');
    eq(findName('احمد', ['أحمد', 'خالد']), 'أحمد');
    eq(findName('أحمد علي', ['أحمد']), null);
    eq(findName('إحمد', ['أحمد', 'احمد']), null, 'كتابتان في الخطط');
    eq(findName('احمد', ['أحمد'], ['احمد', 'أحمد']), null, 'كتابتان في المقرأة');
    eq(findName('  ', ['']), null);
  });

  const pass = results.filter(r => r[0] === '✅').length,
    fail = results.length - pass;
  const md =
    `# نتائج اختبارات البنية وحدود الوحدات\n\nنجح ${pass} وفشل ${fail}\n\n` +
    results.map(r => `- ${r[0]} ${r[1]}${r[2] ? ' — ' + r[2] : ''}`).join('\n') +
    '\n';
  fs.writeFileSync(resFile('arch'), md);
  console.log(md);
  process.exit(fail ? 1 : 0);
})();
