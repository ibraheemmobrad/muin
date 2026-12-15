// حالة مصمم الكتب: «كتبي»، والكتاب المفتوح وترتيب صفحاته، والتعديل والتراجع، والحفظ وما يأتي من النوافذ الأخرى.
// لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء (subscribe).
import * as M from './model';
import * as E from './engine';
import * as D from './docx';
import type { Book, Lesson, Sec, SecKind } from './model';
import { Store } from '../data/store';
import { announce } from '../design/state';

export { announce };
const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

/* ---------- الاشتراك ---------- */
type Fn = () => void;
const subs = new Set<Fn>();
let ver = 0;
export const subscribe = (f: Fn) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const version = () => ver;
export function bump() {
  ver++;
  subs.forEach(f => f());
}

export const st = {
  idx: { cur: null, list: [] } as M.Index,
  b: null as Book | null,
  /** الدرس المفتوح في شاشة الدرس */
  lid: '',
  hist: [] as string[],
  fut: [] as string[],
  /** آخر خانة عُدّلت ووقتها: الكتابة المتصلة في خانة واحدة خطوة تراجع واحدة */
  lastKey: '',
  lastT: 0,
  lay: null as E.Lay | null,
  /** يزيد كلما رُتّبت الصفحات من جديد */
  laid: 0,
  busy: false,
  prog: ''
};

/* ---------- الحفظ ---------- */
const restoring = () => !!window.__restoring;
function upsert(e: M.Entry) {
  const i = st.idx.list.findIndex(x => x.id === e.id);
  if (i < 0) st.idx.list.unshift(e);
  else st.idx.list[i] = e;
}
function saveIdx() {
  if (restoring()) return;
  Store.set(M.IDX, JSON.stringify(st.idx), 'الكتاب');
}
function persist() {
  const b = st.b;
  if (!b || restoring()) return;
  b.upd = Date.now();
  upsert(M.entryOf(b));
  st.idx.cur = b.id;
  if (Store.set(M.key(b.id), JSON.stringify(b), 'الكتاب')) saveIdx();
}
export const readBook = (id: string) => M.normBook(M.parse(Store.get(M.key(id))), id);
/** الفهرس كما في المخزن مع إصلاحه: يُحذف منه ما لا كتاب له، ويُضاف إليه كتاب ليس فيه */
function readIdx() {
  const idx = M.normIdx(M.parse(Store.get(M.IDX))) || { cur: null, list: [] };
  let fixed = false;
  const list: M.Entry[] = [];
  for (const e of idx.list) {
    const b = readBook(e.id);
    if (b) list.push(M.entryOf(b));
    else fixed = true;
  }
  const have = new Set(list.map(e => e.id));
  for (const k of Store.keys()) {
    if (!M.BKEY.test(k)) continue;
    const id = k.slice(M.PRE.length),
      b = have.has(id) ? null : readBook(id);
    if (!b) continue;
    list.push(M.entryOf(b));
    have.add(id);
    fixed = true;
  }
  idx.list = list;
  if (idx.cur && !have.has(idx.cur)) idx.cur = null;
  return { idx, fixed };
}
export function init() {
  const r = readIdx();
  st.idx = r.idx;
  if (r.fixed && r.idx.list.length) saveIdx();
  Store.on(changed);
}
function changed(c: { keys: string[] }) {
  if (restoring()) return;
  const b = st.b,
    mine = b && c.keys.includes(M.key(b.id));
  if (!mine && !c.keys.includes(M.IDX)) return;
  st.idx = readIdx().idx;
  if (b) {
    const now = readBook(b.id);
    if (!now) {
      st.b = null;
      st.lay = null;
      st.hist = [];
      st.fut = [];
      if (/^b-(?!list)/.test(App.current())) {
        App.go('b-list');
        announce('حُذف هذا الكتاب في نافذة أخرى.');
      }
    } else if (mine) {
      st.b = now;
      later();
    }
  }
  bump();
}

/* ---------- ترتيب الصفحات ---------- */
let tok = 0,
  tmr: ReturnType<typeof setTimeout> | undefined;
/** يرتّب صفحات الكتاب المفتوح من جديد */
export async function relayout() {
  clearTimeout(tmr);
  const b = st.b;
  if (!b) return null;
  const my = ++tok;
  try {
    const lay = await E.layout(b);
    if (my !== tok || st.b !== b) return null;
    st.lay = lay;
    st.laid++;
    bump();
    return lay;
  } catch {
    return null;
  }
}
export const later = () => {
  clearTimeout(tmr);
  tmr = setTimeout(() => void relayout(), 400);
};

/* ---------- «كتبي» ---------- */
function opened(b: Book) {
  st.b = b;
  st.hist = [];
  st.fut = [];
  st.lay = null;
  st.lid = M.lessonsOf(b)[0] ? M.lessonsOf(b)[0].id : '';
}
export function open(id: string) {
  if (st.b && st.b.id === id) return true;
  const b = readBook(id);
  if (!b) return false;
  opened(b);
  if (st.idx.cur !== id) {
    st.idx.cur = id;
    saveIdx();
  }
  bump();
  void relayout();
  return true;
}
export function create(kind: string) {
  const b = M.fresh(kind, Date.now(), Ident.org(), Ident.name());
  opened(b);
  persist();
  bump();
  void relayout();
  return b;
}
export const nameNow = () => (st.b ? M.nameOf(st.b) : '');
export function duplicate() {
  const s = st.b;
  if (!s) return null;
  const now = Date.now(),
    b: Book = { ...(JSON.parse(JSON.stringify(s)) as Book), id: M.uid(), created: now, upd: now };
  b.name = nameNow() + ' (نسخة)';
  opened(b);
  persist();
  bump();
  void relayout();
  return b;
}
export function remove() {
  const b = st.b;
  if (!b) return '';
  const nm = nameNow();
  st.idx.list = st.idx.list.filter(x => x.id !== b.id);
  st.idx.cur = st.idx.list[0] ? st.idx.list[0].id : null;
  if (!restoring()) {
    Store.remove(M.key(b.id));
    saveIdx();
  }
  st.b = null;
  st.lay = null;
  st.hist = [];
  st.fut = [];
  bump();
  return nm;
}
export const sorted = () => [...st.idx.list].sort((a, b) => (b.upd || 0) - (a.upd || 0));

/* ---------- التعديل والتراجع ---------- */
const snap = () => JSON.stringify(st.b);
function remember(key: string) {
  const now = Date.now();
  if (key && key === st.lastKey && now - st.lastT < 2500) {
    st.lastT = now;
    return;
  }
  st.hist.push(snap());
  if (st.hist.length > 40) st.hist.shift();
  st.fut = [];
  st.lastKey = key;
  st.lastT = now;
}
/** تعديل في خانة (كتابة): يُحفظ، وتُرتّب الصفحات بعد توقف الكتابة */
export function edit(key: string, fn: (b: Book) => void) {
  const b = st.b;
  if (!b) return;
  remember(key);
  fn(b);
  persist();
  bump();
  later();
}
/** خطوة كاملة (إضافة أو نقل أو حذف أو تغيير في الشكل): تُرتّب الصفحات، ويُقال ما تغيّر */
export async function act(fn: (b: Book) => string | void, o: { lid?: string; quiet?: boolean } = {}) {
  const b = st.b;
  if (!b) return;
  remember('');
  st.lastKey = '';
  const prev = st.lay,
    m = fn(b) || '';
  persist();
  bump();
  const lay = await relayout();
  if (!o.quiet) announce([m, lay ? effect(prev, lay, o.lid) : ''].filter(Boolean).join(' '));
}
export async function undo() {
  const s = st.hist.pop();
  if (!s || !st.b) return announce('لا شيء تتراجع عنه.');
  st.fut.push(snap());
  restore(s);
  await relayout();
  announce('تراجعت عن آخر تعديل.' + (st.lay ? ' ' + E.nPagesIn(st.lay.pages.length) : ''));
}
export async function redo() {
  const s = st.fut.pop();
  if (!s || !st.b) return announce('لا شيء تعيده.');
  st.hist.push(snap());
  restore(s);
  await relayout();
  announce('أعدت التعديل.' + (st.lay ? ' ' + E.nPagesIn(st.lay.pages.length) : ''));
}
function restore(s: string) {
  const b = M.normBook(JSON.parse(s), st.b!.id);
  if (!b) return;
  st.b = b;
  st.lastKey = '';
  if (!M.lessonsOf(b).some(l => l.id === st.lid)) st.lid = M.lessonsOf(b)[0] ? M.lessonsOf(b)[0].id : '';
  persist();
  bump();
}

/* ---------- أين الدرس في الصفحات ---------- */
export function pagesOf(a: E.LessonAt) {
  const n = a.p1 - a.p0 + 1;
  return n === 1
    ? 'في الصفحة ' + AR(a.p0)
    : n === 2
      ? 'في الصفحتين ' + AR(a.p0) + ' و' + AR(a.p1)
      : 'في ' + E.nPagesG(n) + '، من ' + AR(a.p0) + ' إلى ' + AR(a.p1);
}
export function whereText(lid: string, lay = st.lay) {
  const a = lay && lay.lessons.find(l => l.id === lid);
  return a ? 'الدرس ' + AR(a.n) + ' ' + pagesOf(a) + '.' : '';
}
function effect(prev: E.Lay | null, lay: E.Lay, lid?: string) {
  const out: string[] = [];
  if (prev && prev.pages.length !== lay.pages.length)
    out.push('صار الكتاب ' + E.nPagesG(lay.pages.length) + ' بعد أن كان ' + E.nPagesG(prev.pages.length) + '.');
  if (lid) out.push(whereText(lid, lay));
  const old = new Set((prev ? prev.probs : []).map(p => p.msg)),
    fresh = lay.probs.filter(p => p.lvl !== 'info' && !old.has(p.msg) && (!lid || !p.lesson || p.lesson === lid));
  if (fresh.length) out.push('وفي الفحص: ' + fresh[0].msg);
  return out.join(' ');
}

/* ---------- البحث في الكتاب ---------- */
export function findLesson(b: Book, lid: string) {
  let n = 0;
  for (let u = 0; u < b.units.length; u++)
    for (let i = 0; i < b.units[u].lessons.length; i++, n++)
      if (b.units[u].lessons[i].id === lid) return { u, i, n, l: b.units[u].lessons[i] };
  return null;
}
export const lessonNo = (lid: string) => {
  const f = st.b && findLesson(st.b, lid);
  return f ? f.n + 1 : 0;
};
export const lessonName = (l: Lesson, n: number) => 'الدرس ' + AR(n) + (l.t.trim() ? ': ' + l.t.trim() : '');
export const secName = (s: Sec) =>
  (M.isKnown(s.k) ? M.KINDS[s.k].label : 'قسم') +
  (s.title.trim() ? ' «' + s.title.trim() + '»' : s.k === 'box' && s.style ? ' «' + M.BOX[s.style] + '»' : '');
function secOf(b: Book, lid: string, sid: string) {
  const f = findLesson(b, lid);
  const i = f ? f.l.secs.findIndex(s => s.id === sid) : -1;
  return f && i >= 0 ? { f, i, s: f.l.secs[i] } : null;
}

/* ---------- بيانات الكتاب والشكل ---------- */
export type InfoKey = 'title' | 'sub' | 'org' | 'level' | 'author' | 'year' | 'name';
export const setInfo = (k: InfoKey, v: string) =>
  edit('info-' + k, b => {
    b[k] = v.replace(/[\r\n]+/g, ' ');
  });
const lookSay: Record<string, (b: Book) => string> = {
  id: b => 'الهوية: ' + E.lookOf(b).n + '.',
  color: b => M.COLOR_LABEL[b.look.color] + '.',
  tint: b => M.TINT_LABEL[b.look.tint] + '.',
  size: b => 'المقاس ' + (b.look.size === 'a5' ? 'A5' : 'A4') + '.',
  fs: b => 'حجم الخط ' + M.FS_LABEL[b.look.fs] + '.',
  tf: b => 'خط العناوين: ' + fontLabel(b.look.tf, E.lookOf(b).tf) + '.',
  bf: b => 'خط النص: ' + fontLabel(b.look.bf, E.lookOf(b).bf) + '.',
  newPage: b => (b.look.newPage ? 'كل درس يبدأ في صفحة جديدة.' : 'الدرس يبدأ بعد الذي قبله في الصفحة نفسها إن اتسعت.'),
  header: b => (b.look.header ? 'اسم الكتاب أعلى كل صفحة.' : 'لا شيء أعلى الصفحات.')
};
export const fontLabel = (k: string, def: string) =>
  k ? E.fontNames()[k] || k : 'خط الهوية (' + (E.fontNames()[def] || def) + ')';
export function setLook<K extends keyof M.Look>(k: K, v: M.Look[K]) {
  return act(b => {
    b.look = M.normLook({ ...b.look, [k]: v });
    return lookSay[k] ? lookSay[k](b) : '';
  });
}

/* ---------- الوحدات والدروس ---------- */
export function setUnitsOn(on: boolean) {
  return act(b => {
    b.unitsOn = on;
    return on ? 'الكتاب مقسّم إلى وحدات، وفيه ' + E.nUnits(b.units.length) + '.' : 'الدروس متتابعة بلا وحدات.';
  });
}
export const setUnitTitle = (u: number, v: string) =>
  edit('unit-' + u, b => {
    if (b.units[u]) b.units[u].t = v.replace(/[\r\n]+/g, ' ');
  });
export const setLessonTitle = (lid: string, v: string) =>
  edit('lt-' + lid, b => {
    const f = findLesson(b, lid);
    if (f) f.l.t = v.replace(/[\r\n]+/g, ' ');
  });
/** درس جديد من نموذج الدرس، في آخر الوحدة u (أو آخر الكتاب) */
export async function addLesson(u = -1) {
  let id = '';
  await act(
    b => {
      const ui = u < 0 ? b.units.length - 1 : u,
        l = M.freshLesson(b.tpl);
      b.units[ui].lessons.push(l);
      id = l.id;
      st.lid = id;
      return 'أُضيف الدرس ' + AR(lessonNo(id)) + ' بأقسام نموذج الدرس.';
    },
    { lid: '' }
  );
  return id;
}
export function moveLesson(lid: string, by: -1 | 1) {
  return act(
    b => {
      const f = findLesson(b, lid);
      if (!f) return '';
      const U = b.units,
        list = U[f.u].lessons;
      const j = f.i + by;
      if (j >= 0 && j < list.length) {
        [list[f.i], list[j]] = [list[j], list[f.i]];
        return 'صار الدرس ' + AR(f.n + 1 + by) + '.';
      }
      const v = f.u + by;
      if (v < 0 || v >= U.length) return by < 0 ? 'هذا أول درس في الكتاب.' : 'هذا آخر درس في الكتاب.';
      list.splice(f.i, 1);
      if (by < 0) U[v].lessons.push(f.l);
      else U[v].lessons.unshift(f.l);
      return b.unitsOn ? 'انتقل الدرس إلى الوحدة ' + AR(v + 1) + '.' : 'صار الدرس ' + AR(f.n + 1 + by) + '.';
    },
    { lid }
  );
}
export function delLesson(lid: string) {
  return act(b => {
    const f = findLesson(b, lid);
    if (!f) return '';
    b.units[f.u].lessons.splice(f.i, 1);
    if (st.lid === lid) {
      const all = M.lessonsOf(b);
      st.lid = all[Math.min(f.n, all.length - 1)] ? all[Math.min(f.n, all.length - 1)].id : '';
    }
    return 'حُذف ' + lessonName(f.l, f.n + 1) + '. يمكنك التراجع.';
  });
}
export function addUnit() {
  return act(b => {
    b.units.push({ id: M.uid('u'), t: '', lessons: [M.freshLesson(b.tpl)] });
    b.unitsOn = true;
    return 'أُضيفت الوحدة ' + AR(b.units.length) + '، وفيها درس جديد. اكتب عنوانها.';
  });
}
export function moveUnit(u: number, by: -1 | 1) {
  return act(b => {
    const v = u + by;
    if (v < 0 || v >= b.units.length) return by < 0 ? 'هذه أول وحدة.' : 'هذه آخر وحدة.';
    [b.units[u], b.units[v]] = [b.units[v], b.units[u]];
    return 'صارت الوحدة ' + AR(v + 1) + '.';
  });
}
/** تُحذف الوحدة وتنتقل دروسها إلى الوحدة التي قبلها، فلا يضيع درس */
export function delUnit(u: number) {
  return act(b => {
    if (b.units.length < 2) return 'لا بد أن يبقى في الكتاب وحدة واحدة على الأقل.';
    const [x] = b.units.splice(u, 1),
      to = Math.max(0, u - 1);
    if (u === 0) b.units[0].lessons.unshift(...x.lessons);
    else b.units[to].lessons.push(...x.lessons);
    return (
      'حُذفت الوحدة' +
      (x.lessons.length ? '، وانتقلت دروسها إلى الوحدة ' + AR(to + 1) + '.' : '.') +
      (b.units.length === 1 ? ' بقيت وحدة واحدة.' : '')
    );
  });
}

/* ---------- الأقسام ---------- */
export function setSec(lid: string, sid: string, patch: Partial<Sec>, key = '') {
  edit(key || 'sec-' + sid + '-' + Object.keys(patch).join(), b => {
    const x = secOf(b, lid, sid);
    if (!x) return;
    Object.assign(x.s, patch);
    if (x.s.k === 'poem' && 't' in patch) x.s.rows = M.poemRows(x.s.t || '');
    if (x.s.k === 'table' && ('t' in patch || 'sep' in patch))
      x.s.rows = M.tableRows(x.s.t || M.rowsText({ ...x.s, sep: ':' }), x.s.sep || ':');
  });
}
/** تغيير يُقال أثره (السورة والآيات، ونوع المربع، والترقيم) */
export function setSecNow(lid: string, sid: string, patch: Partial<Sec>, msg: (s: Sec) => string) {
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      Object.assign(x.s, patch);
      if (x.s.k === 'table' && 'sep' in patch)
        x.s.rows = M.tableRows(x.s.t || M.rowsText({ ...x.s, sep: ':' }), x.s.sep || ':');
      return msg(x.s);
    },
    { lid }
  );
}
/** صورة: تُصغَّر إلى ١٦٠٠ نقطة على الأكثر، وتُحفظ JPEG إلا ما فيه شفافية فيبقى PNG. ولا شيء إن لم تُفتح */
async function prepImage(blob: Blob): Promise<{ img: string; iw: number; ih: number } | null> {
  const u = URL.createObjectURL(blob),
    im = new Image();
  im.src = u;
  try {
    await im.decode();
  } catch {
    URL.revokeObjectURL(u);
    return null;
  }
  const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight, 1)),
    w = Math.max(1, Math.round(im.naturalWidth * k)),
    h = Math.max(1, Math.round(im.naturalHeight * k)),
    cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.drawImage(im, 0, 0, w, h);
  URL.revokeObjectURL(u);
  let alpha = false;
  if (blob.type !== 'image/jpeg') {
    const d = c.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 4 * 5)
      if (d[i] < 250) {
        alpha = true;
        break;
      }
  }
  if (!alpha) {
    c.globalCompositeOperation = 'destination-over';
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
  }
  return { img: alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.86), iw: w, ih: h };
}
const shapeOf = (w: number, h: number) => (w > h * 1.15 ? 'أفقية' : h > w * 1.15 ? 'عمودية' : 'مربعة تقريبًا');
const kbOf = (img: string) => Math.round((img.length * 0.75) / 1024);
/** صورة من الجهاز في قسم صورة */
export async function setImage(lid: string, sid: string, file: File) {
  if (!/^image\//.test(file.type)) return announce('هذا الملف ليس صورة. اختر صورة.');
  if (file.size > 30e6) return announce('الصورة أكبر من ٣٠ ميغابايت. اختر صورة أصغر.');
  const x0 = await prepImage(file);
  if (!x0) return announce('تعذّر فتح هذا الملف صورةً. جرّب صورة أخرى.');
  const name = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim(),
    alt0 = /[؀-ۿ]/.test(name) ? name : '';
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      const had = (x.s.alt || '').trim();
      Object.assign(x.s, x0, had ? {} : { alt: alt0 });
      return (
        'أُضيفت الصورة: ' +
        shapeOf(x0.iw, x0.ih) +
        '، وحجمها ' +
        AR(kbOf(x0.img)) +
        ' كيلوبايت.' +
        (had ? '' : alt0 ? ' وصفها الآن اسم ملفها «' + alt0 + '»، فغيّره إن شئت.' : ' اكتب وصفها ليُقرأ لك.')
      );
    },
    { lid }
  );
}

/* ---------- الاستيراد من وورد ---------- */
const cnt = (n: number, w: [string, string, string, string]) =>
  n === 1 ? w[0] : n === 2 ? w[1] : AR(n) + ' ' + (n <= 10 ? w[2] : w[3]);
/** ما نُقل من الملف، بالعدد */
function docSay(r: D.Docx, bad: number) {
  const ls = r.units.flatMap(u => u.lessons),
    ss = ls.flatMap(l => l.secs),
    k = (x: string) => ss.filter(s => s.k === x),
    paras = k('para').reduce((a, s) => a + (s.t || '').split('\n').filter(Boolean).length, 0),
    imgs = k('image'),
    noAlt = imgs.filter(s => !(s.alt || '').trim()).length,
    nu = r.units.filter(u => u.t).length,
    what = [
      paras && cnt(paras, ['فقرة واحدة', 'فقرتان', 'فقرات', 'فقرة']),
      k('head').length && cnt(k('head').length, ['عنوان فرعي واحد', 'عنوانان فرعيان', 'عناوين فرعية', 'عنوانًا فرعيًا']),
      k('list').length && cnt(k('list').length, ['قائمة واحدة', 'قائمتان', 'قوائم', 'قائمة']),
      k('table').length && cnt(k('table').length, ['جدول واحد', 'جدولان', 'جداول', 'جدولًا']),
      imgs.length && cnt(imgs.length, ['صورة واحدة', 'صورتان', 'صور', 'صورة'])
    ].filter(Boolean);
  return (
    [nu && cnt(nu, ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة']), cnt(ls.length, ['درس واحد', 'درسان', 'دروس', 'درسًا'])]
      .filter(Boolean)
      .join('، و') +
    (what.length ? '، فيها ' + what.join('، و') : '') +
    '.' +
    (bad ? ' ولم أنقل ' + cnt(bad, ['صورة واحدة', 'صورتين', 'صور', 'صورة']) + ' لأن صيغتها لا تُفتح في المتصفح.' : '') +
    (noAlt ? ' ' + cnt(noAlt, ['صورة واحدة', 'صورتان', 'صور', 'صورة']) + ' بلا وصف، فاكتبه في قسمها.' : '') +
    (r.intro ? ' والنص الذي قبل أول عنوان صار مقدمة الكتاب.' : '') +
    ' راجع الدروس، وحوّل أي قسم إلى نوع آخر إن شئت، كأن تجعل فقرة حديثًا.'
  );
}
/** كتاب جديد من ملف وورد، أو دروس منه تُضاف إلى الكتاب المفتوح */
export async function importDocx(file: File, into: boolean, go?: () => void) {
  if (!/\.docx$/i.test(file.name))
    return announce('اختر ملف وورد بصيغة docx. إن كان بصيغة doc القديمة فاحفظه من وورد بصيغة docx أولًا.');
  if (into && !st.b) return;
  st.busy = true;
  st.prog = 'أقرأ ملف وورد…';
  bump();
  announce(st.prog);
  let r: D.Docx | null = null,
    bad = 0;
  try {
    await Libs.load('jszip');
    r = await D.parseDocx(file);
    for (const it of r.imgs) {
      const f = r.zip.file(it.path),
        x = f ? await prepImage(await f.async('blob')) : null;
      if (x) Object.assign(it.sec, x);
      else {
        bad++;
        for (const u of r.units) for (const l of u.lessons) l.secs = l.secs.filter(s => s !== it.sec);
      }
    }
  } catch {
    r = null;
  }
  st.busy = false;
  st.prog = '';
  bump();
  if (!r) return announce('تعذّرت قراءة الملف. تأكد أنه ملف وورد بصيغة docx.');
  const res = r,
    ls = res.units.flatMap(u => u.lessons);
  if (!ls.length && !res.intro) return announce('لم أجد في الملف نصًا أنقله.');
  const titled = res.units.some(u => u.t);
  if (!into) {
    create('blank');
    if (go) go();
    return act(b => {
      b.title = res.title || file.name.replace(/\.docx$/i, '').trim();
      if (ls.length) b.units = res.units;
      b.unitsOn = titled;
      b.front.intro = res.intro;
      return 'صنعت كتاب «' + b.title + '» من الملف: ' + docSay(res, bad);
    });
  }
  return act(b => {
    if (b.unitsOn && titled) b.units.push(...res.units);
    else b.units[b.units.length - 1].lessons.push(...ls);
    if (res.intro && !b.front.intro.trim()) b.front.intro = res.intro;
    return 'أضفت من الملف ' + docSay(res, bad);
  });
}
/** جدول من ملف نصي أو CSV: سطر لكل صف، والخانات بفاصلة أو فاصلة منقوطة أو مسافة جدولة */
export async function tableFromFile(lid: string, sid: string, file: File) {
  const buf = new Uint8Array(await file.arrayBuffer());
  let t = '';
  if (buf[0] === 0xff && buf[1] === 0xfe) t = new TextDecoder('utf-16le').decode(buf);
  else
    try {
      t = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      t = new TextDecoder('windows-1256').decode(buf);
    }
  t = t.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const lines = t.split('\n').filter(x => x.trim()),
    sep = lines.some(x => x.includes('\t'))
      ? '\t'
      : lines.some(x => x.includes(';')) && !lines.some(x => x.includes(','))
        ? ';'
        : ',';
  const cells = (x: string) => {
    const out: string[] = [];
    let cur = '',
      q = false;
    for (let i = 0; i < x.length; i++) {
      const ch = x[i];
      if (q) {
        if (ch === '"' && x[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"' && !cur.trim()) q = true;
      else if (ch === sep) {
        out.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    out.push(cur.trim());
    return out.map(c => c.replace(/\|/g, '/'));
  };
  const rows = lines
    .map(cells)
    .filter(r => r.some(Boolean))
    .slice(0, 400);
  if (!rows.length) return announce('الملف فارغ.');
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      x.s.sep = '|';
      x.s.t = rows.map(r => r.join(' | ')).join('\n');
      x.s.rows = M.tableRows(x.s.t, '|');
      const n = x.s.rows.length - (x.s.head ? 1 : 0),
        c = x.s.rows[0] ? x.s.rows[0].length : 0;
      return (
        'ملأت الجدول من الملف: ' +
        cnt(c, ['عمود واحد', 'عمودان', 'أعمدة', 'عمودًا']) +
        '، و' +
        cnt(Math.max(0, n), ['صف واحد', 'صفان', 'صفوف', 'صفًا']) +
        (x.s.head ? ' بعد صف العناوين' : '') +
        '.'
      );
    },
    { lid }
  );
}

/* ---------- تحويل القسم ونسخه ---------- */
/** أنواع النص يتحول بعضها إلى بعض، فيبقى النص والعنوان */
export const TEXT_KINDS: SecKind[] = ['para', 'list', 'box', 'head', 'hadith', 'dhikr', 'poem', 'quiz', 'table'];
export function convertSec(lid: string, sid: string, k: SecKind) {
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x || x.s.k === k) return '';
      const o = x.s,
        t = o.k === 'poem' || o.k === 'table' ? o.t || M.rowsText(o) : o.t || '',
        n = M.freshSec(k, { title: o.title });
      n.id = o.id;
      if (o.tid) n.tid = o.tid;
      n.t = k === 'head' ? t.replace(/\n+/g, ' ') : t;
      if (k === 'poem') n.rows = M.poemRows(n.t);
      if (k === 'table') {
        n.sep = o.k === 'table' ? o.sep : t.includes('|') ? '|' : t.includes(':') ? ':' : '،';
        n.rows = M.tableRows(n.t, n.sep || ':');
      }
      if ((o.k === 'hadith' || o.k === 'dhikr') && (k === 'hadith' || k === 'dhikr')) n.src = o.src;
      x.f.l.secs[x.i] = n;
      return 'صار القسم ' + M.KINDS[k].label + '.';
    },
    { lid }
  );
}
const cloneSec = (s: Sec): Sec => ({ ...(JSON.parse(JSON.stringify(s)) as Sec), id: M.uid('s') });
const cloneLesson = (l: Lesson): Lesson => ({ id: M.uid('l'), t: l.t, secs: l.secs.map(cloneSec) });
export function copySec(lid: string, sid: string, to: string) {
  return act(
    b => {
      const x = secOf(b, lid, sid),
        g = findLesson(b, to);
      if (!x || !g) return '';
      g.l.secs.push(cloneSec(x.s));
      return 'نُسخ القسم إلى آخر الدرس ' + AR(g.n + 1) + '.';
    },
    { lid: to }
  );
}
/** نسخة من الدرس: بعده في الكتاب نفسه، أو في آخر كتاب آخر */
export async function copyLesson(lid: string, to: string) {
  const b = st.b,
    f = b && findLesson(b, lid);
  if (!b || !f) return;
  if (to === b.id) {
    let n = 0;
    await act(
      x => {
        const g = findLesson(x, lid);
        if (!g) return '';
        const c = cloneLesson(g.l);
        x.units[g.u].lessons.splice(g.i + 1, 0, c);
        n = g.n + 2;
        return 'نُسخ الدرس، والنسخة بعده: الدرس ' + AR(n) + '.';
      },
      { lid }
    );
    return;
  }
  const t = readBook(to);
  if (!t) return announce('تعذّر فتح الكتاب الآخر.');
  t.units[t.units.length - 1].lessons.push(cloneLesson(f.l));
  t.upd = Date.now();
  if (!Store.set(M.key(t.id), JSON.stringify(t), 'الكتاب')) return;
  upsert(M.entryOf(t));
  saveIdx();
  bump();
  announce(
    'نُسخ ' +
      lessonName(f.l, f.n + 1) +
      ' إلى كتاب «' +
      M.nameOf(t) +
      '»، فصار فيه الدرس ' +
      AR(M.lessonsOf(t).length) +
      '. وبقي هذا الكتاب مفتوحًا.'
  );
}

/* ---------- «قوالبي» ---------- */
export const utpls = () => M.normUTpls(M.parse(Store.get(M.UTPL)));
function saveUTpls(list: M.UTpl[], msg: string) {
  if (Store.set(M.UTPL, JSON.stringify({ v: 1, list }), 'القوالب')) {
    bump();
    announce(msg);
  }
}
export function saveUTpl(name: string) {
  const b = st.b;
  if (!b) return;
  const nm = name.replace(/\s+/g, ' ').trim() || M.nameOf(b),
    old = utpls(),
    had = old.some(t => t.name === nm),
    { intro: _i, ...front } = b.front;
  void _i;
  saveUTpls(
    [
      {
        id: M.uid('t'),
        name: nm,
        slots: JSON.parse(JSON.stringify(b.tpl)),
        look: { ...b.look },
        front,
        created: Date.now()
      },
      ...old.filter(t => t.name !== nm)
    ].slice(0, 50),
    (had ? 'حُدّث القالب «' : 'حُفظ القالب «') +
      nm +
      '»: نموذج الدرس بأقسامه، وشكل الكتاب، وأول الكتاب. تجده في «كتبي» تحت «قوالبي».'
  );
}
export function delUTpl(id: string) {
  const old = utpls(),
    t = old.find(x => x.id === id);
  if (t)
    saveUTpls(
      old.filter(x => x.id !== id),
      'حُذف القالب «' + t.name + '». كتبك التي بدأتها منه باقية.'
    );
}
export function createFrom(id: string) {
  const t = utpls().find(x => x.id === id);
  if (!t) return null;
  const b = M.fresh('blank', Date.now(), Ident.org(), Ident.name());
  b.title = t.name;
  b.tpl = t.slots;
  b.look = t.look;
  b.front = { ...b.front, ...t.front, intro: '' };
  b.units[0].lessons = [M.freshLesson(b.tpl)];
  opened(b);
  persist();
  bump();
  void relayout();
  return b;
}
export async function addSec(lid: string, k: SecKind) {
  let id = '';
  await act(
    b => {
      const f = findLesson(b, lid);
      if (!f) return '';
      const s = M.freshSec(k);
      f.l.secs.push(s);
      id = s.id;
      return 'أُضيف قسم «' + M.KINDS[k].label + '» في آخر الدرس.';
    },
    { lid }
  );
  return id;
}
export function moveSec(lid: string, sid: string, by: -1 | 1) {
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      const L = x.f.l.secs,
        j = x.i + by;
      if (j < 0 || j >= L.length) return by < 0 ? 'هذا أول قسم في الدرس.' : 'هذا آخر قسم في الدرس.';
      [L[x.i], L[j]] = [L[j], L[x.i]];
      return 'صار ' + secName(x.s) + ' القسم ' + AR(j + 1) + ' من ' + AR(L.length) + '.';
    },
    { lid }
  );
}
export function delSec(lid: string, sid: string) {
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      x.f.l.secs.splice(x.i, 1);
      return 'حُذف ' + secName(x.s) + '. يمكنك التراجع.';
    },
    { lid }
  );
}

/* ---------- نموذج الدرس ---------- */
export const setSlot = (sid: string, patch: Partial<Sec>) =>
  edit('slot-' + sid + Object.keys(patch).join(), b => {
    const s = b.tpl.find(x => x.id === sid);
    if (s) Object.assign(s, patch);
  });
export function addSlot(k: SecKind) {
  return act(b => {
    const s = M.freshSec(k);
    s.tid = s.id;
    b.tpl.push(s);
    return (
      'أُضيف «' +
      M.KINDS[k].label +
      '» إلى نموذج الدرس. الدروس الجديدة تأخذه، وللدروس الموجودة اضغط «طبّق النموذج على كل الدروس».'
    );
  });
}
export function moveSlot(sid: string, by: -1 | 1) {
  return act(b => {
    const i = b.tpl.findIndex(x => x.id === sid),
      j = i + by;
    if (i < 0 || j < 0 || j >= b.tpl.length) return by < 0 ? 'هذا أول قسم في النموذج.' : 'هذا آخر قسم في النموذج.';
    [b.tpl[i], b.tpl[j]] = [b.tpl[j], b.tpl[i]];
    return 'صار ' + secName(b.tpl[j]) + ' القسم ' + AR(j + 1) + ' في النموذج.';
  });
}
export function delSlot(sid: string) {
  return act(b => {
    const i = b.tpl.findIndex(x => x.id === sid);
    if (i < 0) return '';
    const [s] = b.tpl.splice(i, 1);
    return 'حُذف ' + secName(s) + ' من النموذج. الدروس الموجودة لا تتغير.';
  });
}
/** يُضاف إلى كل درس ما ينقصه من أقسام النموذج، وتُرتّب أقسام النموذج فيه بترتيبه. لا يُحذف شيء ولا يُمس ما كُتب */
export function applyTpl() {
  return act(b => {
    let added = 0,
      touched = 0;
    for (const l of M.lessonsOf(b)) {
      const before = l.secs.map(s => s.id).join();
      const own = new Map(l.secs.filter(s => s.tid).map(s => [s.tid!, s]));
      for (const t of b.tpl)
        if (!own.has(t.id) && M.isKnown(t.k)) {
          own.set(t.id, M.fromSlot(t));
          added++;
        }
      /* أقسام النموذج بترتيبه، ثم أقسام الدرس الأخرى في أماكنها بعدها */
      const inTpl = b.tpl.map(t => own.get(t.id)).filter((s): s is Sec => !!s),
        rest = l.secs.filter(s => !s.tid || !b.tpl.some(t => t.id === s.tid));
      l.secs = [...inTpl, ...rest];
      if (l.secs.map(s => s.id).join() !== before) touched++;
    }
    return touched
      ? 'طُبّق النموذج على ' +
          E.nLessonsG(touched) +
          (added ? '، وأُضيف ' + (added === 1 ? 'قسم واحد' : added === 2 ? 'قسمان' : AR(added) + ' أقسام') : '') +
          '. لم يُحذف شيء مما كتبت.'
      : 'كل الدروس على النموذج، فلم يتغير شيء.';
  });
}

/* ---------- الملف ---------- */
const bad = /[\\/:*?"<>|]+/g;
export const fname = () => nameNow().replace(bad, ' ').trim().slice(0, 80) || 'كتاب';
/** التنزيل: PDF للطباعة أو أخف، أو كتيّب A5 على ورق A4، أو صور الصفحات */
export type Out = 'print' | 'light' | 'booklet' | 'images';
const OUT: Record<Out, { what: string; ext: string; dpi: number; suf: string }> = {
  print: { what: 'ملف PDF', ext: '.pdf', dpi: 300, suf: '' },
  light: { what: 'ملف PDF', ext: '.pdf', dpi: 150, suf: '' },
  booklet: { what: 'الكتيّب', ext: '.pdf', dpi: 300, suf: ' - كتيب' },
  images: { what: 'صور الصفحات', ext: '.zip', dpi: 150, suf: ' - صور' }
};
export async function out(kind: Out) {
  const b = st.b,
    o = OUT[kind];
  if (!b || st.busy) return;
  st.busy = true;
  st.prog = 'جارٍ ترتيب الصفحات…';
  bump();
  announce('جارٍ تجهيز ' + o.what + '…');
  try {
    const lay = (await relayout()) || st.lay;
    if (!lay) throw new Error('layout');
    let said = 0;
    const step = (i: number, n: number) => {
      st.prog = (kind === 'booklet' ? 'الوجه ' : 'الصفحة ') + AR(i) + ' من ' + AR(n);
      bump();
      if (n >= 8 && i < n && i - said >= Math.ceil(n / 3)) {
        said = i;
        announce((kind === 'booklet' ? 'أُعدّ ' : 'أُعدّت ') + AR(i) + ' من ' + AR(n) + '…');
      }
    };
    const blob =
      kind === 'booklet'
        ? await E.booklet(lay, o.dpi, step)
        : kind === 'images'
          ? await E.images(lay, o.dpi, step)
          : await E.pdf(lay, b, o.dpi, step);
    const name = fname() + o.suf + o.ext,
      r = await Files.save(name, blob),
      probs = lay.probs.filter(p => p.lvl !== 'info'),
      done = r === 'saved' || r === 'downloaded',
      sheets = Math.ceil(lay.pages.length / 4);
    announce(
      Files.say(r, name) +
        (done && kind === 'booklet'
          ? ' فيه ' +
            (sheets === 1 ? 'ورقة واحدة' : sheets === 2 ? 'ورقتان' : AR(sheets) + (sheets > 10 ? ' ورقة' : ' أوراق')) +
            '. اطبعه على الوجهين مع القلب على الحافة القصيرة، ثم ضع الأوراق بعضها فوق بعض واطوِها معًا من الوسط.'
          : '') +
        (done && probs.length ? ' وفي الفحص ' + E.nNotes(probs.length) + '، تجدها في «الصفحات والفحص».' : '')
    );
  } catch {
    announce('حدث خطأ أثناء تجهيز الملف، حاول مجددًا.');
  } finally {
    st.busy = false;
    st.prog = '';
    bump();
  }
}
export const pdf = (dpi: number) => out(dpi >= 300 ? 'print' : 'light');

/* ---------- أول الكتاب ---------- */
export function setFront(k: 'cover' | 'info' | 'toc', on: boolean) {
  const W: Record<string, [string, string]> = {
    cover: ['للكتاب غلاف.', 'لا غلاف للكتاب.'],
    info: ['في أول الكتاب صفحة بيانات الطالب.', 'لا صفحة بيانات.'],
    toc: ['في أول الكتاب فهرس الدروس.', 'لا فهرس.']
  };
  return act(b => {
    b.front[k] = on;
    return (
      W[k][on ? 0 : 1] +
      (k === 'toc' && on && M.lessonsOf(b).length < 2 ? ' يظهر حين يكون في الكتاب درسان أو أكثر.' : '')
    );
  });
}
export const setFrontText = (k: 'intro' | 'fields', v: string) =>
  edit('front-' + k, b => {
    b.front[k] = v.replace(/\r\n?/g, '\n');
  });
