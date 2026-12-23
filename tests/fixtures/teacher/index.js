// قراءة «بيانات المعلّم القديمة» المسجَّلة (record.js) ووضعها في متصفح الاختبار كما تركها إصدارها.
//
//   const T = require('./fixtures/teacher');
//   const { ctx, page } = await T.open(browser, 'd-2026-12-23');             الإصدار الحالي على بيانات ذلك اليوم وبساعته
//   const { ctx, page } = await T.open(browser, 'a-2026-12-11', { now: '2026-12-30T08:00:00+03:00' });
//   T.damage(kv, 'plans-index')                                              الأعطال الممكنة على نسخة من النصوص
//   await T.backup('b-2026-12-17')                                           ملف نسخة احتياطية (Buffer) فيه ما كان ذلك اليوم
const fs = require('fs'),
  path = require('path');
const { FILE, ORIGIN, external } = require('../../lib');
const ROOT = path.resolve(__dirname, '../../..');

const names = () =>
  fs
    .readdirSync(__dirname)
    .filter(f => /^[a-z]-.*\.json$/.test(f))
    .map(f => f.slice(0, -5))
    .sort();
const cache = {};
/** ما سُجّل في مرحلة: {name, rev, at, tz, note, db, ls, kv, meta, media}. نسخة جديدة في كل مرة */
const read = name =>
  JSON.parse((cache[name] = cache[name] || fs.readFileSync(path.join(__dirname, name + '.json'), 'utf8')));
const APPKEY = /^(muin-|ts-)/;
/** نصوص التطبيق في المرحلة بمفاتيحها، أينما كانت محفوظة */
const texts = d =>
  Object.keys(d.kv).length ? d.kv : Object.fromEntries(Object.entries(d.ls).filter(([k]) => APPKEY.test(k)));

/* ---------- أعطال وأحوال تحدث للمعلّم ولا يصنعها الإصدار بنفسه ---------- */
const edit = (kv, k, fn) => {
  const o = JSON.parse(kv[k]);
  kv[k] = JSON.stringify(fn(o) || o);
};
const DAMAGE = {
  /** فهرس الخطط مقطوع في منتصفه */
  'plans-index': kv => (kv['muin-plans'] = kv['muin-plans'].slice(0, 200)),
  /** فهرس الخطط ضاع كله وبقيت الخطط */
  'plans-index-gone': kv => delete kv['muin-plans'],
  'lessons-index': kv => (kv['ts-lessons-v2'] = kv['ts-lessons-v2'].slice(0, 40)),
  'exams-index': kv => (kv['muin-exams'] = kv['muin-exams'].slice(0, 40)),
  /** مفتاح الطلاب تالف */
  studs: kv => (kv['muin-studs'] = kv['muin-studs'].slice(0, -30)),
  /** نسخة طالب خاصة ضاعت وبقي إسنادها */
  'own-gone': kv => {
    const a = JSON.parse(kv['muin-studs']).asg.find(x => x.own && x.pid);
    delete kv['muin-plan-' + a.own];
  },
  /** خطة في المناهج ضاعت وبقي إسنادها */
  'plan-gone': kv => {
    const a = JSON.parse(kv['muin-studs']).asg.find(x => x.pid && !x.own);
    delete kv['muin-plan-' + a.pid];
    edit(kv, 'muin-plans', o => void (o.list = o.list.filter(m => m.id !== a.pid)));
  },
  /** حقول لا يعرفها هذا الإصدار (كتبها إصدار أحدث ثم رجع المعلّم إلى القديم) */
  future: kv => {
    edit(kv, 'muin-studs', o => {
      o.next = { a: 1 };
      o.list[0].phone = 'x';
      o.asg[0].tag = 'y';
    });
    edit(kv, 'muin-maqraa', o => void (o.next = 1));
    edit(kv, 'muin-curr', o => void (o.next = 1));
    edit(kv, 'muin-sard', o => void (o.next = 1));
  }
};
/** يطبّق العطل على نسخة من النصوص ويعيدها */
const damage = (kv, ...kinds) => {
  const o = { ...kv };
  for (const k of kinds) DAMAGE[k](o);
  return o;
};

/* ---------- في المتصفح ---------- */
const BLANK = ORIGIN
  ? ORIGIN + '/teacher-blank.html'
  : 'file://' + path.join(ROOT, 'tests/.fixtures/teacher-blank.html');
const HTML = '<!doctype html><meta charset="utf-8"><title>نافذة</title>';
/** (في الصفحة) يملأ localStorage والقاعدة بما سُجّل */
const fill = d =>
  new Promise((ok, no) => {
    for (const [k, v] of Object.entries(d.ls)) localStorage.setItem(k, v);
    const S = d.db >= 2 ? ['media', 'kv', 'meta'] : ['media'],
      q = indexedDB.open('tajweed-studio', d.db || 1);
    q.onupgradeneeded = () => S.forEach(s => q.result.createObjectStore(s));
    q.onerror = () => no(String(q.error));
    q.onsuccess = () => {
      const db = q.result,
        t = db.transaction(S, 'readwrite');
      for (const [k, m] of Object.entries(d.media)) {
        const blob = new Blob([Uint8Array.from(atob(m.b64), c => c.charCodeAt(0))], { type: m.type });
        t.objectStore('media').put({ blob, name: m.name, type: m.type }, k);
      }
      if (S.length > 1)
        for (const s of ['kv', 'meta']) for (const [k, v] of Object.entries(d[s])) t.objectStore(s).put(v, k);
      t.oncomplete = () => (db.close(), ok());
      t.onabort = () => no(String(t.error));
    };
  });
/** سياق فيه بيانات المرحلة، بلا فتح التطبيق بعد. o: {now, tz, kv: يبدّل النصوص, ctx: خيارات السياق} */
async function context(browser, name, o = {}) {
  const d = typeof name === 'string' ? read(name) : name;
  const ctx = await browser.newContext({
    timezoneId: o.tz || d.tz,
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
    ...(o.ctx || {})
  });
  await ctx.route(external, r => r.abort());
  if (ORIGIN)
    await ctx.route(BLANK, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HTML }));
  else {
    fs.mkdirSync(path.dirname(BLANK.slice(7)), { recursive: true });
    fs.writeFileSync(BLANK.slice(7), HTML);
  }
  /* الساعة ثابتة على يوم المرحلة (Date وحده، والمؤقتات تعمل) */
  if (o.now !== null) await ctx.clock.setFixedTime(new Date(o.now || d.at));
  if (o.kv) {
    if (Object.keys(d.kv).length) d.kv = o.kv;
    else {
      for (const k of Object.keys(d.ls)) if (APPKEY.test(k)) delete d.ls[k];
      Object.assign(d.ls, o.kv);
    }
  }
  const p = await ctx.newPage();
  await p.goto(BLANK);
  await p.evaluate(fill, d);
  await p.close();
  return ctx;
}
/** يفتح التطبيق على بيانات المرحلة. يُجمع في page.errors كل خطأ، وفي __ann كل إعلان */
async function open(browser, name, o = {}) {
  const ctx = await context(browser, name, o);
  return { ctx, page: await launch(ctx) };
}
async function launch(ctx) {
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.addInitScript(() => {
    window.__ann = [];
    addEventListener('DOMContentLoaded', () => {
      const s = document.getElementById('status');
      if (s)
        new MutationObserver(() => s.textContent && window.__ann.push(s.textContent)).observe(s, {
          childList: true,
          characterData: true,
          subtree: true
        });
    });
  });
  await page.goto(FILE);
  await page.waitForSelector('body[data-ready]', { timeout: 60000 });
  return page;
}
/** ما في المخزن الآن من نصوص بعد أن يُحفظ كل شيء */
const stored = page =>
  page.evaluate(async () => {
    await Store.flush();
    return Object.fromEntries(
      Store.keys()
        .sort()
        .map(k => [k, Store.get(k)])
    );
  });

/** ملف نسخة احتياطية (zip) كما كان المعلّم سيحفظها في تلك المرحلة. kv: نصوص بدل نصوصها */
async function backup(name, kv) {
  const JSZip = require(path.join(ROOT, 'node_modules/jszip'));
  const d = read(name),
    z = new JSZip(),
    store = Object.fromEntries(Object.entries(kv || texts(d)).filter(([k]) => !/^muin-bk-/.test(k))),
    IMG = { 'muin-id-logo': 'ident-logo', 'muin-id-sig': 'ident-sig' };
  let n = 0;
  for (const [k, id] of Object.entries(IMG))
    if (d.media[id]) store[k] = 'data:' + d.media[id].type + ';base64,' + d.media[id].b64;
  for (const [id, m] of Object.entries(d.media)) {
    if (Object.values(IMG).includes(id)) continue;
    z.file('media/' + id, Buffer.from(m.b64, 'base64'));
    z.file('media/' + id + '.json', JSON.stringify({ name: m.name || '', type: m.type || '' }));
    n++;
  }
  const c = re => Object.keys(store).filter(k => re.test(k)).length;
  z.file(
    'backup.json',
    JSON.stringify({
      app: 'muin',
      kind: 'backup',
      v: 1,
      created: +new Date(d.at),
      ver: d.rev,
      lessons: c(/^ts-lesson-(?!v1$)/),
      plans: c(/^muin-plan-/),
      exams: c(/^muin-exam-/),
      designs: c(/^muin-design-(?!v1$)/),
      books: c(/^muin-book-/),
      media: n,
      names: []
    })
  );
  z.file('storage.json', JSON.stringify(store));
  return z.generateAsync({ type: 'nodebuffer' });
}

module.exports = {
  names,
  read,
  texts,
  damage,
  DAMAGE: Object.keys(DAMAGE),
  fill,
  context,
  open,
  launch,
  stored,
  backup
};
