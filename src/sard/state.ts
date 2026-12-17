// حالة مجالس السرد: القراءة والحفظ وما يأتي من النوافذ الأخرى، وتعديل الطلاب والسلّم والنصوص، والعدّادان،
// والمشاركة. لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء.
import * as M from './model';
import * as E from './engine';
import type { Row, Sard, Scheme, Student } from './model';
import { Store } from '../data/store';
import { announce } from '../design/state';

export { announce };
const AR = M.AR;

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
  d: M.fresh(),
  /** الطالب المفتوح ('' في التعليمات العامة) */
  sel: ''
};

/* ---------- القراءة والحفظ ---------- */
const restoring = () => !!window.__restoring;
const read = () => M.norm(M.parse(Store.get(M.KEY)));
export function init() {
  st.d = read();
  Store.on(c => {
    if (restoring() || !c.keys.includes(M.KEY)) return;
    st.d = read();
    if (st.sel && !cur() && /^r-(student|card)$/.test(App.current())) {
      st.sel = '';
      App.go('r-list');
    }
    bump();
  });
}
function save() {
  if (restoring()) return false;
  st.d.upd = Date.now();
  return Store.set(M.KEY, JSON.stringify(st.d), 'مجالس السرد');
}
export function change(fn: (d: Sard) => void) {
  fn(st.d);
  save();
  bump();
}

/* ---------- الطلاب ---------- */
export const cur = (): Student | null => st.d.students.find(s => s.id === st.sel) || null;
const RANK: Record<M.Status, number> = { set: 0, wait: 1, again: 2, done: 3 };
/** الأقرب موعدًا أولًا، ومن سرد في آخر القائمة */
export function sorted() {
  return [...st.d.students].sort(
    (a, b) =>
      (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) ||
      (M.when(a) || '9999').localeCompare(M.when(b) || '9999') ||
      RANK[a.status] - RANK[b.status] ||
      a.add - b.add
  );
}
export function summary() {
  const ss = st.d.students;
  if (!ss.length)
    return 'لا طلاب بعد. حين يُتمّ طالب مستوى، أضفه هنا باسمه ومستواه ومقرره، فيُحسب موعده التقديري، وتجهز رسالة تعليماته وتصميمها.';
  const by = (k: M.Status) => ss.filter(s => s.status === k).length,
    parts = (
      [
        ['wait', 'بموعد تقديري'],
        ['set', 'بموعد مؤكد'],
        ['again', 'بحاجة إلى موعد جديد'],
        ['done', 'بعد المجلس']
      ] as Array<[M.Status, string]>
    )
      .filter(([k]) => by(k))
      .map(([k, t]) => (by(k) === 1 ? 'واحد' : by(k) === 2 ? 'اثنان' : AR(by(k))) + ' ' + t),
    next = sorted().find(s => s.status !== 'done' && M.when(s));
  const one = parts.length === 1 ? parts[0].replace(/^\S+ /, '') : '';
  return (
    'عندك ' +
    M.nStudents(ss.length) +
    (one ? (ss.length === 1 ? ' ' : ss.length === 2 ? '، كلاهما ' : '، كلهم ') + one : ': ' + parts.join('، و')) +
    '.' +
    (next ? ' أقرب موعد: ' + next.name + '، ' + M.whenText(next) + '.' : '')
  );
}
/** المقرر الذي كُتب لهذا المستوى من قبل */
export const curFor = (level: string) => st.d.levels[M.levelKey(level)] || '';
export const estFor = () => M.estimate(M.today(), st.d.prep, st.d.days);
export function daysText(days = st.d.days) {
  const ds = M.WEEK.filter(d => days.includes(d)).map(d => M.DAYS[d]);
  return ds.length ? ds.join(' و') : 'لم تختر أيامًا';
}
export const prepText = (n = st.d.prep) =>
  n === 0
    ? 'دون مدة'
    : n === 7
      ? 'أسبوع'
      : n === 14
        ? 'أسبوعين'
        : n === 1
          ? 'يوم واحد'
          : n === 2
            ? 'يومين'
            : AR(n) + (n <= 10 ? ' أيام' : ' يومًا');
export function add(o: { name: string; level: string; cur: string; est: string }) {
  const now = Date.now(),
    s: Student = {
      id: M.uid(),
      name: o.name.trim(),
      level: o.level.trim(),
      cur: o.cur.trim(),
      est: o.est || estFor(),
      date: '',
      time: '',
      status: 'wait',
      m: 0,
      a: 0,
      row: '',
      sch: '',
      note: '',
      add: now,
      upd: now
    };
  change(d => {
    d.students.push(s);
    if (s.level && s.cur) d.levels[M.levelKey(s.level)] = s.cur;
  });
  return s;
}
export function update(id: string, p: Partial<Student>) {
  change(d => {
    const s = d.students.find(x => x.id === id);
    if (!s) return;
    Object.assign(s, p);
    s.upd = Date.now();
    if (p.date !== undefined && p.date && s.status === 'wait') s.status = 'set';
    if (s.level.trim() && s.cur.trim() && (p.cur !== undefined || p.level !== undefined))
      d.levels[M.levelKey(s.level)] = s.cur.trim();
  });
}
export function remove(id: string) {
  const s = st.d.students.find(x => x.id === id);
  change(d => {
    d.students = d.students.filter(x => x.id !== id);
  });
  if (st.sel === id) st.sel = '';
  return s;
}

/* ---------- المجلس: العدّادان والإلغاء ---------- */
export const schemeNow = () => M.schemeOf(st.d, cur());
export function countLine(s: Student) {
  const r = M.resultOf(st.d, s);
  return (
    'الأخطاء: ' +
    AR(s.m) +
    '، والتنبيهات: ' +
    AR(s.a) +
    '. النتيجة الآن: ' +
    (r
      ? (r.word.trim() || 'بلا كلمة') + '، ' + E.colOf(r.color).l + (r.pass ? '' : '، لا يجتاز')
      : 'لا صف لهذين العددين في السلّم')
  );
}
export function bumpCount(k: 'm' | 'a', by: number) {
  const s = cur();
  if (!s) return;
  const sc = M.schemeOf(st.d, s),
    was = M.limitHit(sc, s.m, s.a),
    n = Math.max(0, s[k] + by);
  if (n === s[k]) return announce(k === 'm' ? 'لا أخطاء لتنقصها.' : 'لا تنبيهات لتنقصها.');
  update(s.id, { [k]: n, sch: s.sch || st.d.scheme, row: '' });
  const now = cur()!,
    hit = M.limitHit(sc, now.m, now.a),
    head = (k === 'm' ? 'الأخطاء ' : 'التنبيهات ') + AR(n) + '. ';
  if (hit && !was) announce(head + 'بلغ الحد: ' + hit + '. ألغِ المجلس، أو أكمل إن شئت.');
  else announce(head + countLine(now).replace(/^.*?النتيجة الآن: /, 'النتيجة الآن: '));
}
export function finish() {
  const s = cur();
  if (!s) return;
  update(s.id, { status: 'done', sch: s.sch || st.d.scheme, date: s.date || M.today() });
}
export function cancel() {
  const s = cur();
  if (!s) return;
  update(s.id, { status: 'again', m: 0, a: 0, row: '', date: '', time: '' });
  announce(
    'أُلغي مجلس ' +
      s.name +
      '، وصار في «يحتاج موعدًا جديدًا». رسالة الإلغاء لولي الأمر جاهزة تحت هذا الزر. وحين تتفقان على موعد، اختره في «موعد المجلس المتفق عليه».'
  );
}

/* ---------- سلّم النتائج ---------- */
export const scheme = (): Scheme => M.schemeOf(st.d, null);
function edit(fn: (sc: Scheme) => void) {
  change(d => {
    const sc = d.schemes.find(x => x.id === d.scheme) || d.schemes[0];
    fn(sc);
    sc.upd = Date.now();
  });
}
export const setRow = (i: number, p: Partial<Row>) =>
  edit(sc => {
    const r = sc.rows[i];
    if (!r) return;
    Object.assign(r, p);
    if (r.m1 != null && r.m1 < r.m0) r.m1 = r.m0;
    if (r.a1 != null && r.a1 < r.a0) r.a1 = r.a0;
  });
export function addRow() {
  let n = 0;
  edit(sc => {
    const last = sc.rows[sc.rows.length - 1],
      m0 = last ? (last.m1 ?? last.m0) + 1 : 0,
      used = new Set(sc.rows.map(r => r.color)),
      color = E.COLOR_KEYS.find(k => !used.has(k)) || 'violet';
    sc.rows.push({ id: M.uid(), word: '', color, m0, m1: m0, a0: 0, a1: null, pass: true, msg: '' });
    n = sc.rows.length;
  });
  return n;
}
export function delRow(i: number) {
  const r = scheme().rows[i];
  edit(sc => {
    sc.rows.splice(i, 1);
  });
  return r;
}
export function moveRow(i: number, by: number) {
  const j = i + by,
    rows = scheme().rows;
  if (j < 0 || j >= rows.length) return false;
  edit(sc => {
    const [r] = sc.rows.splice(i, 1);
    sc.rows.splice(j, 0, r);
  });
  return true;
}
export const setLim = (k: 'limM' | 'limA', v: number | null) =>
  edit(sc => {
    sc[k] = v != null && v >= 1 ? v : null;
  });
export function saveAs(name: string) {
  const nm = name.trim();
  if (!nm) return (announce('اكتب اسمًا للنسخة أولًا.'), false);
  const src = scheme(),
    copy: Scheme = { ...JSON.parse(JSON.stringify(src)), id: M.uid(), name: nm, upd: Date.now() };
  copy.rows.forEach(r => (r.id = M.uid()));
  change(d => {
    d.schemes.push(copy);
    d.scheme = copy.id;
  });
  announce('حفظت نسخة من السلّم باسم «' + nm + '»، وصارت هي السلّم المستعمل. السلّم السابق باقٍ في القائمة.');
  return true;
}
export function pickScheme(id: string) {
  const sc = st.d.schemes.find(x => x.id === id);
  if (!sc) return;
  change(d => {
    d.scheme = id;
  });
  announce('صار السلّم المستعمل «' + sc.name + '». ' + schemeShort(sc));
}
export function renameScheme(name: string) {
  edit(sc => {
    sc.name = name.slice(0, 60);
  });
}
export function delScheme() {
  if (st.d.schemes.length < 2) return announce('هذا هو السلّم الوحيد، فلا يُحذف.');
  const sc = scheme();
  change(d => {
    d.schemes = d.schemes.filter(x => x.id !== sc.id);
    d.scheme = d.schemes[0].id;
    d.students.forEach(s => {
      if (s.sch === sc.id) s.sch = '';
    });
  });
  announce('حذفت السلّم «' + sc.name + '». صار المستعمل «' + scheme().name + '».');
}
export function schemeShort(sc = scheme()) {
  const n = sc.rows.length;
  return (
    (n === 1 ? 'صف واحد' : n === 2 ? 'صفان' : AR(n) + ' صفوف') +
    '. ' +
    (sc.limM == null && sc.limA == null
      ? 'بلا حد للإلغاء.'
      : 'يُلغى المجلس إذا بلغ ' +
        [sc.limM != null && M.nMistakes(sc.limM), sc.limA != null && M.nAlerts(sc.limA)].filter(Boolean).join(' أو ') +
        '.')
  );
}

/* ---------- الإعدادات والنصوص والشكل ---------- */
export const setDays = (days: number[]) =>
  change(d => {
    d.days = [...new Set(days)].sort();
  });
export const setPrep = (n: number) =>
  change(d => {
    d.prep = Math.max(0, Math.min(365, Math.round(n)));
  });
export const setTexts = (p: Partial<M.Texts>) =>
  change(d => {
    Object.assign(d.texts, p);
  });
export const setLook = (p: Partial<M.Look>) =>
  change(d => {
    Object.assign(d.look, p);
  });
export const setILook = (p: Partial<M.ILook>) =>
  change(d => {
    Object.assign(d.ilook, p);
  });

/* ---------- الصور والمشاركة ---------- */
export async function cardFile(s: Student) {
  await E.fonts();
  const cv = document.createElement('canvas'),
    D = E.cardData(st.d, s),
    rep = E.drawCard(cv, D);
  return { file: new File([await E.toBlob(cv)], E.cardName(s), { type: 'image/png' }), rep, D };
}
export async function instrFiles(s: Student | null) {
  await E.fonts();
  const D = E.instrData(st.d, s),
    L = E.layoutInstr(D),
    files: File[] = [];
  for (let i = 0; i < L.pages.length; i++) {
    const cv = document.createElement('canvas');
    E.drawInstr(cv, D, L, i);
    files.push(new File([await E.toBlob(cv)], E.instrName(s, i, L.pages.length), { type: 'image/png' }));
  }
  return { files, D, L };
}
export async function copy(t: string) {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    try {
      const a = document.createElement('textarea');
      a.value = t;
      a.setAttribute('readonly', '');
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.append(a);
      a.select();
      const ok = document.execCommand('copy');
      a.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
const nImages = (n: number) => (n === 1 ? 'الصورة' : n === 2 ? 'الصورتين' : AR(n) + ' صور');
/** المشاركة: الصور والنص معًا إن أمكن، وإلا تُنزَّل الصور ويُنسخ النص */
export async function share(files: File[], text: string, what: string) {
  const t = text.trim();
  if (navigator.share) {
    const can = !files.length || (navigator.canShare && navigator.canShare({ files }));
    if (can) {
      try {
        await navigator.share({ title: what, ...(files.length ? { files } : {}), ...(t ? { text: t } : {}) });
        announce('شاركت ' + what + '.');
        return 'shared';
      } catch (e) {
        if (e && (e as Error).name === 'AbortError') {
          announce('أُلغيت المشاركة.');
          return 'aborted';
        }
      }
    }
  }
  const got: string[] = [];
  for (const f of files) {
    const r = await Files.save(f.name, f);
    if (r === 'declined') return (announce('أُلغي الحفظ.'), 'aborted');
    if (r === 'saved' || r === 'downloaded') got.push(f.name);
  }
  const ok = t ? await copy(t) : false;
  const a = files.length
    ? got.length
      ? 'المشاركة غير متاحة هنا، فنزّلت ' + nImages(got.length) + (got.length === 1 ? ': ' + got[0] : '') + '.'
      : 'تعذّر تنزيل ' + nImages(files.length) + '.'
    : '';
  const b = t
    ? ok
      ? files.length
        ? ' ونسخت نص الرسالة، فألصقه معها في الواتساب.'
        : 'نسخت الرسالة. ألصقها في الواتساب.'
      : ' وتعذّر نسخ النص، فانسخه من خانته.'
    : '';
  announce((a + b).trim());
  return 'fallback';
}
export async function saveFiles(files: File[]) {
  const got: string[] = [];
  for (const f of files) {
    const r = await Files.save(f.name, f);
    if (r === 'declined') return announce('أُلغي الحفظ.');
    if (r === 'saved' || r === 'downloaded') got.push(f.name);
  }
  announce(
    got.length === files.length
      ? got.length === 1
        ? Files.say('downloaded', got[0])
        : 'نزّلت ' + nImages(got.length) + '. ستجدها في مجلد التنزيلات.'
      : 'تعذّر حفظ بعض الصور، حاول مرة أخرى.'
  );
}
