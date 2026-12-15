// حالة مصمم الكتب: «كتبي»، والكتاب المفتوح وترتيب صفحاته، والتعديل والتراجع، والحفظ وما يأتي من النوافذ الأخرى.
// لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء (subscribe).
import * as M from './model';
import * as E from './engine';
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
/** صورة من الجهاز: تُصغَّر إلى ١٦٠٠ نقطة على الأكثر، وتُحفظ JPEG إلا ما فيه شفافية فيبقى PNG */
export async function setImage(lid: string, sid: string, file: File) {
  if (!/^image\//.test(file.type)) return announce('هذا الملف ليس صورة. اختر صورة.');
  if (file.size > 30e6) return announce('الصورة أكبر من ٣٠ ميغابايت. اختر صورة أصغر.');
  let url = '';
  try {
    url = await new Promise<string>((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => no(r.error);
      r.readAsDataURL(file);
    });
  } catch {
    return announce('تعذّرت قراءة الملف.');
  }
  const im = new Image();
  im.src = url;
  try {
    await im.decode();
  } catch {
    return announce('تعذّر فتح هذا الملف صورةً. جرّب صورة أخرى.');
  }
  const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight, 1)),
    w = Math.max(1, Math.round(im.naturalWidth * k)),
    h = Math.max(1, Math.round(im.naturalHeight * k)),
    cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.drawImage(im, 0, 0, w, h);
  let alpha = false;
  if (file.type !== 'image/jpeg') {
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
  const out = alpha ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.86),
    kb = Math.round((out.length * 0.75) / 1024),
    shape = w > h * 1.15 ? 'أفقية' : h > w * 1.15 ? 'عمودية' : 'مربعة تقريبًا',
    name = file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim(),
    alt0 = /[\u0600-\u06FF]/.test(name) ? name : '';
  return act(
    b => {
      const x = secOf(b, lid, sid);
      if (!x) return '';
      const had = (x.s.alt || '').trim();
      Object.assign(x.s, { img: out, iw: w, ih: h }, had ? {} : { alt: alt0 });
      return (
        'أُضيفت الصورة: ' +
        shape +
        '، وحجمها ' +
        AR(kb) +
        ' كيلوبايت.' +
        (had ? '' : alt0 ? ' وصفها الآن اسم ملفها «' + alt0 + '»، فغيّره إن شئت.' : ' اكتب وصفها ليُقرأ لك.')
      );
    },
    { lid }
  );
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
