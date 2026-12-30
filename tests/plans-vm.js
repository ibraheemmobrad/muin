// يشغّل قسم الخطط كله (quran ومحرّك الخطط وplans-draw وplans) في node دون متصفح: الصفحة عناصر صمّاء، والمخزن خريطة.
// الغاية منطق الخطط (التواريخ والتعثّر والإسناد والملء والنص) عبر window.Plans كما تراه بقية الأقسام، لا الشاشات.
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..');
const R = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** عنصر أصمّ: يقبل أي قراءة وكتابة واستدعاء، وقوائمه فارغة */
function dumb() {
  const own = {
    textContent: '',
    value: '',
    hidden: false,
    checked: false,
    innerHTML: '',
    className: '',
    children: [],
    options: [],
    childNodes: [],
    dataset: {},
    style: {}
  };
  const f = function () {};
  return new Proxy(f, {
    get(_t, k) {
      if (k in own) return own[k];
      if (k === Symbol.iterator) return [][Symbol.iterator].bind([]);
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'then') return undefined;
      return (own[k] = dumb());
    },
    set(_t, k, v) {
      own[k] = v;
      return true;
    },
    apply: () => dumb(),
    construct: () => dumb()
  });
}

/** يحمّل القسم. o.keys: ما في المخزن. يعيد {Plans, Store, window, keys} */
async function load(o = {}) {
  const keys = new Map(Object.entries(o.keys || {})),
    els = new Map();
  const document = {
    getElementById: id => els.get(id) || (els.set(id, dumb()), els.get(id)),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => dumb(),
    addEventListener() {},
    body: dumb(),
    head: dumb(),
    documentElement: dumb(),
    fonts: { load: async () => [], ready: Promise.resolve() },
    hidden: false
  };
  const Store = {
    get: k => (keys.has(k) ? keys.get(k) : null),
    set: (k, v) => (keys.set(k, v), true),
    remove: k => keys.delete(k),
    keys: () => [...keys.keys()],
    /* الكتابة هنا فورية: ما يُنتظر تأكّده يتأكد */
    saved: async () => ({ ok: true, why: '' }),
    on() {}
  };
  const w = {
    document,
    Store,
    console,
    Intl,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    TextEncoder,
    TextDecoder,
    Blob,
    URL,
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    navigator: {},
    location: { href: 'http://x/' },
    requestAnimationFrame: f => setTimeout(f, 0),
    App: { go() {}, back: () => true, tab() {}, reveal() {}, current: () => '', on() {}, onBack() {}, retitle() {} },
    Files: { save: async () => 'downloaded', say: () => '', cap: async () => null },
    Ident: {
      ready: Promise.resolve(),
      name: () => '',
      org: () => '',
      text: () => '',
      setText() {},
      paintDoc() {},
      describe: () => '',
      has: () => false,
      get: () => null,
      set() {}
    },
    Libs: { load: async () => {} },
    ...(o.window || {})
  };
  w.window = w;
  w.globalThis = w;
  const ctx = vm.createContext(w);
  const run = (p, s = R(p)) => vm.runInContext(s, ctx, { filename: p });
  run('src/quran.js');
  ctx.__d = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'vendor/quran/hafs.json.gz'))).toString();
  run('data', 'const __o = JSON.parse(__d); Q.index(__o); Q.data = __o; Q.load = async () => {};');
  if (o.before) await o.before(ctx);
  /* المحرّك وحدات TypeScript: يُجمع سكربتًا واحدًا ليعمل داخل السياق نفسه، كما يضعه boot.ts قبل الأقسام */
  const { build } = require('rolldown');
  const b = await build({
    input: '\0p',
    plugins: [
      {
        name: 'p',
        resolveId: i => (i === '\0p' ? i : null),
        load: i =>
          i === '\0p'
            ? `export { PlanCore } from ${JSON.stringify(path.join(ROOT, 'src/plans/core/index.ts'))};export { PlanLogic } from ${JSON.stringify(path.join(ROOT, 'src/plans/logic/index.ts'))};`
            : null
      }
    ],
    write: false,
    logLevel: 'silent',
    output: { format: 'iife', name: '__core' }
  });
  run(
    'src/plans/core',
    b.output[0].code + '\nglobalThis.PlanCore = __core.PlanCore;globalThis.PlanLogic = __core.PlanLogic;'
  );
  for (const p of ['plans-draw', 'plans']) run('src/' + p + '.js');
  await run('init', 'PlanCore.init()');
  return { Plans: w.Plans, Store, window: w, keys, run: s => run('test', s) };
}
module.exports = { load, ROOT };
