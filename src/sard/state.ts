// حالة مجالس السرد: القراءة والحفظ وما يأتي من النوافذ الأخرى، وتعديل الطلاب والسلّم والنصوص، والعدّادان،
// والمشاركة. لا يعرف شيئًا عن React: الشاشات تقرأ من st وتستدعي الدوال، وتُرسم من جديد حين يتغير شيء.
import * as M from './model';
import * as E from './engine';
import type { Row, Sard, Scheme, Student } from './model';
import { Store } from '../data/store';
import { announce } from '../data/say';
import { restoring } from '../data/restoring';
import { nameKey } from '../lib/names';

export { announce };
export { copy, share, saveFiles } from '../data/share';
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
  sel: '',
  /** محاولة سابقة تُعرض بطاقتها بدل الحالية ('': بطاقة الحال الحالية) */
  cardTry: ''
};

/* ---------- القراءة والحفظ ---------- */
const read = () => M.norm(M.parse(Store.get(M.KEY)));
export function init() {
  st.d = read();
  Store.on(c => {
    if (restoring() || !c.keys.includes(M.KEY)) return;
    st.d = read();
    if (st.sel && !cur() && /^r-(student|card|appt)$/.test(App.current())) {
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
/** القائمة مقسومة: اليوم وما فات، ثم من يحتاج موعدًا، ثم القادمة، ثم الماضية (الأحدث أولًا) */
export function groups(list: Student[] = st.d.students) {
  const now = M.today(),
    by = (g: M.Group) => list.filter(s => M.groupOf(s, now) === g),
    asc = (a: Student, b: Student) =>
      (M.when(a) || '9999').localeCompare(M.when(b) || '9999') || RANK[a.status] - RANK[b.status] || a.add - b.add;
  return M.GROUPS.map(id => ({
    id,
    title: M.GROUP[id],
    list:
      id === 'past'
        ? by(id).sort((a, b) => (M.when(b) || '').localeCompare(M.when(a) || '') || b.upd - a.upd)
        : by(id).sort(asc)
  })).filter(g => g.list.length);
}
/** ما يقال عن موعد الطالب في القائمة: «فات موعده منذ ٣ أيام»، «اليوم، الساعة ٤»، أو موعده العادي */
export function whenLine(s: Student) {
  const p = M.phaseOf(s);
  if (p === 'late') {
    const n = M.lateDays(s);
    return 'فات موعده ' + (n === 1 ? 'أمس' : n === 2 ? 'منذ يومين' : 'منذ ' + AR(n) + (n <= 10 ? ' أيام' : ' يومًا'));
  }
  return s.status === 'done' ? '' : M.whenText(s);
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
export function add(o: { name: string; level: string; cur: string; est: string; sid?: string; lv?: string }) {
  const now = Date.now(),
    name = o.name.trim(),
    s: Student = {
      id: M.uid(),
      sid: o.sid ?? window.Studs?.byName(name)?.id ?? '',
      name,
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
      lv: o.lv ?? '',
      tries: [],
      lim: 0,
      steps: [],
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
    if (p.date !== undefined && p.status === undefined) s.status = M.settle(s);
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
/** محاولة من حال المجلس الآن، تُحفظ في سجل محاولاته */
const tryOf = (s: Student, res: M.Try['res'], why: string): M.Try => ({
  id: M.uid(),
  date: s.date,
  time: s.time,
  m: s.m,
  a: s.a,
  row: s.row,
  sch: s.sch || st.d.scheme,
  res,
  why: why.trim().slice(0, 300),
  at: Date.now()
});
export function finish() {
  const s = cur();
  if (!s) return;
  /* محاولة منتهية واحدة: إعادة الفتح ثم الإنهاء تحل محل السابقة */
  update(s.id, {
    status: 'done',
    sch: s.sch || st.d.scheme,
    date: s.date || M.today(),
    tries: [...s.tries.filter(t => t.res !== 'done'), tryOf({ ...s, date: s.date || M.today() }, 'done', '')]
  });
}
/** كم مرة أُلغي مجلسه */
export const cancels = (s: Student) => s.tries.filter(t => t.res === 'cancel').length;
/** حدّ الإلغاء لهذا الطالب: حدّه الخاص إن وُضع، وإلا الحدّ العام (٠: بلا تنبيه) */
export const limitOf = (s: Student) => s.lim || st.d.maxTries;
/** رقم المحاولة الجارية: ما أُلغي قبلها ثم واحد */
export const attemptNo = (s: Student) => cancels(s) + 1;
/** كم إلغاءً بقي قبل الحدّ (null: لا حدّ) */
export const triesLeft = (s: Student) => {
  const l = limitOf(s);
  return l ? Math.max(0, l - cancels(s)) : null;
};
/** «بقي إلغاءان قبل الحد»، أو «لا حدّ لإلغاءاته» */
export function triesLeftText(s: Student) {
  const left = triesLeft(s);
  return left === null
    ? 'لا حدّ لإلغاءاته.'
    : left === 0
      ? 'بلغ حدّ الإلغاء.'
      : 'بقي ' + (left === 1 ? 'إلغاء واحد' : left === 2 ? 'إلغاءان' : AR(left) + ' إلغاءات') + ' قبل الحد.';
}
export function setStudLim(id: string, n: number | null) {
  update(id, { lim: Math.max(0, Math.min(20, Math.round(n ?? 0) || 0)) });
}
export function cancel(why = '') {
  const s = cur();
  if (!s) return;
  update(s.id, {
    status: 'again',
    m: 0,
    a: 0,
    row: '',
    date: '',
    time: '',
    tries: [...s.tries, tryOf(s, 'cancel', why)].slice(-200)
  });
  const n = cancels(cur()!),
    lim = limitOf(cur()!);
  announce(
    'أُلغي مجلس ' +
      s.name +
      '، وصار في «يحتاج موعدًا جديدًا». رسالة الإلغاء لولي الأمر جاهزة تحت هذا الزر. وحين تتفقان على موعد، اختره في «موعد المجلس المتفق عليه».' +
      (lim && n >= lim ? ' تنبيه: هذا الإلغاء رقم ' + AR(n) + '، وقد بلغ الحد الذي ضبطته.' : '')
  );
}
export function dropTry(sid: string, tid: string) {
  const s = st.d.students.find(x => x.id === sid);
  if (!s) return;
  if (st.cardTry === tid) st.cardTry = '';
  update(sid, { tries: s.tries.filter(t => t.id !== tid) });
}
/** يعرض بطاقة هذه المحاولة السابقة ('' ترجع إلى الحال الحالية) */
export function viewTry(tid: string) {
  st.cardTry = tid;
  bump();
}
/** رقم المحاولة بين محاولات الطالب (من الأولى) */
export const tryNo = (s: Student, tid: string) => s.tries.findIndex(t => t.id === tid) + 1;
/* الطالب كما تُرسم له البطاقة: بحاله الآن، أو بما كانت عليه محاولته المختارة. يبقى الكائن نفسه ما لم يتغير شيء */
let cs: { k: string; v: Student | null } = { k: '', v: null };
export function cardStud(): Student | null {
  const s = cur();
  const t = s && st.cardTry ? s.tries.find(x => x.id === st.cardTry) : undefined;
  if (!s || !t) return s;
  const k = ver + '|' + s.id + '|' + t.id;
  if (cs.k !== k)
    cs = {
      k,
      v: {
        ...s,
        status: 'done',
        m: t.m,
        a: t.a,
        row: t.row,
        sch: t.sch,
        date: t.date || s.date,
        time: t.time || s.time
      }
    };
  return cs.v;
}
/* ---------- خطوات تجهيز المجلس ---------- */
export const stepsLeft = (s: Student) => st.d.steps.filter(x => !s.steps.includes(x.id)).length;
export function toggleStep(sid: string, id: string) {
  const s = st.d.students.find(x => x.id === sid);
  if (!s) return;
  update(sid, { steps: s.steps.includes(id) ? s.steps.filter(x => x !== id) : [...s.steps, id] });
}
export function addStep(name: string) {
  const n = name.trim();
  if (!n) return false;
  change(d => {
    d.steps.push({ id: 'st' + M.uid(), name: n.slice(0, 80) });
  });
  return true;
}
export function renameStep(id: string, name: string) {
  change(d => {
    const x = d.steps.find(y => y.id === id);
    if (x) x.name = name.slice(0, 80);
  });
}
export function delStep(id: string) {
  change(d => {
    d.steps = d.steps.filter(x => x.id !== id);
    for (const s of d.students) s.steps = s.steps.filter(x => x !== id);
  });
}
export function setMaxTries(n: number) {
  change(d => {
    d.maxTries = Math.max(0, Math.min(20, Math.round(n) || 0));
  });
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
export const setALook = (p: Partial<M.ALook>) =>
  change(d => {
    Object.assign(d.alook, p);
  });
export const setILook = (p: Partial<M.ILook>) =>
  change(d => {
    Object.assign(d.ilook, p);
  });

/* ---------- مجالس الغد: الأيام والأوقات والاتفاق ---------- */
const addDays = (iso: string, n: number) => {
  const d = M.dateOf(iso)!;
  d.setDate(d.getDate() + n);
  return M.iso(d);
};
export const tomorrow = () => addDays(M.today(), 1);
/** طلاب اليوم الذين لم يسردوا بعد: من اتُّفق على ساعته أولًا بترتيب الساعات */
export function onDay(day: string) {
  return st.d.students
    .filter(s => s.status !== 'done' && s.status !== 'again' && M.when(s) === day)
    .sort(
      (a, b) => (a.date && a.time ? a.time : '99').localeCompare(b.date && b.time ? b.time : '99') || a.add - b.add
    );
}
/** من يحتاج موعدًا جديدًا: أُلغي مجلسه، أو فات موعده التقديري أو المتفق عليه ولم يسرد */
export function needNew() {
  const td = M.today();
  return st.d.students
    .filter(
      s =>
        s.status === 'again' ||
        (s.status === 'wait' && !s.date && !!s.est && s.est < td) ||
        (s.status !== 'done' && !!s.date && s.date < td)
    )
    .sort((a, b) => a.upd - b.upd);
}
/** أيام الشاشة: الغد دائمًا، وكل يوم قادم فيه طلاب، وأيام المجالس في الأسبوعين القادمين */
export function soonDays() {
  const td = M.today(),
    set = new Set([tomorrow()]);
  for (const s of st.d.students) {
    const w = M.when(s);
    if (s.status !== 'done' && s.status !== 'again' && w && w >= td) set.add(w);
  }
  if (st.d.days.length) for (const x of M.upcoming(st.d.days, '', 2)) set.add(x);
  return [...set].sort().map(iso => ({ iso, n: onDay(iso).length }));
}
/** الغد إن كان فيه طلاب، وإلا أقرب يوم فيه طلاب، وإلا الغد */
export function soonDefault(days = soonDays()) {
  const tm = tomorrow();
  if (days.some(x => x.iso === tm && x.n)) return tm;
  return (days.find(x => x.n) || { iso: tm }).iso;
}
const agreedNow = (s: M.Student) => !!s.date && !!s.time;
function timesLine(n: number, a: number) {
  if (!n) return '';
  if (a === n) return n === 1 ? 'ساعته محددة' : 'ساعاتهم كلها محددة';
  if (!a) return n === 1 ? 'لم تُحدَّد ساعته بعد' : 'لم تُحدَّد ساعاتهم بعد';
  const w = (k: number) => (k === 1 ? 'واحد' : k === 2 ? 'اثنين' : AR(k));
  return 'حُددت ساعة ' + w(a) + ' منهم، وبقي ' + (n - a === 2 ? 'اثنان' : w(n - a));
}
export const slotsText = (day: string) => (st.d.slots[day] || []).map(M.timeText).join('، ');
/** ملخص اليوم في أول الشاشة */
export function soonSummary(day: string) {
  const L = onDay(day),
    a = L.filter(agreedNow).length,
    sl = st.d.slots[day] || [],
    free = E.freeSlots(st.d, day),
    ag = needNew().length;
  return (
    M.dayLine(day) +
    ': ' +
    (L.length ? M.nStudents(L.length) + '، ' + timesLine(L.length, a) : 'لا طلاب') +
    '.' +
    (sl.length ? ' المتاح من الأوقات: ' + (free.length ? free.map(M.timeText).join('، ') : 'لا شيء') + '.' : '') +
    (ag ? ' يحتاج موعدًا جديدًا: ' + M.nStudents(ag) + '.' : '')
  );
}
/** سطر «مجالس الغد» في القائمة */
export function soonShort() {
  const L = onDay(tomorrow()),
    ag = needNew().length;
  return (
    (L.length
      ? 'غدًا ' + M.nStudents(L.length) + '، ' + timesLine(L.length, L.filter(agreedNow).length)
      : 'لا مجالس غدًا') + (ag ? '. يحتاج موعدًا جديدًا: ' + M.nStudents(ag) : '')
  );
}
/** أوقات المجالس: تُحفظ لكل يوم، وما مضى عليه أكثر من ٤٥ يومًا يُحذف */
function prune(d: Sard) {
  const old = addDays(M.today(), -45);
  for (const k of Object.keys(d.slots)) if (k < old || !d.slots[k].length) delete d.slots[k];
}
export function addSlot(day: string, t: string, next = '') {
  if (!M.TIME.test(t)) return (announce('اختر الساعة أولًا.'), false);
  const cur = st.d.slots[day] || [];
  if (cur.includes(t)) return (announce(M.timeText(t) + ' في أوقات هذا اليوم من قبل.'), false);
  change(d => {
    prune(d);
    d.slots[day] = [...cur, t].sort();
  });
  announce(
    'أضفت ' +
      M.timeText(t) +
      '. أوقات اليوم: ' +
      slotsText(day) +
      '.' +
      (next ? ' الساعة في القائمة الآن ' + M.timeText(next) + '، فاضغط «أضف هذا الوقت» لتضيفه.' : '')
  );
  return true;
}
export function delSlot(day: string, t: string) {
  change(d => {
    d.slots[day] = (d.slots[day] || []).filter(x => x !== t);
    prune(d);
  });
  announce(
    'حذفت ' + M.timeText(t) + '. ' + (slotsText(day) ? 'بقي: ' + slotsText(day) + '.' : 'لا أوقات لهذا اليوم الآن.')
  );
}
/** آخر يوم له أوقات غير هذا اليوم: لتُستعمل أوقاته */
export const lastSlotDay = (day: string) =>
  Object.keys(st.d.slots)
    .filter(k => k !== day && st.d.slots[k].length)
    .sort()
    .pop() || '';
export function copySlots(from: string, to: string) {
  const ts = st.d.slots[from] || [];
  if (!ts.length) return;
  change(d => {
    d.slots[to] = [...new Set([...(d.slots[to] || []), ...ts])].sort();
    prune(d);
  });
  announce('صارت أوقات ' + M.dayLine(to) + ': ' + slotsText(to) + '.');
}
/** الساعة المتفق عليها: يصير اليوم موعده المتفق عليه إن لم يكن له يوم */
export function agreeTime(id: string, day: string, time: string) {
  const s = st.d.students.find(x => x.id === id);
  if (!s) return;
  const p: Partial<Student> = { time };
  if (time && !s.date) p.date = day;
  if ((p.date || s.date) && s.status !== 'done') p.status = 'set';
  update(id, p);
  const now = st.d.students.find(x => x.id === id)!;
  if (!time) return announce('لم تُحدَّد ساعة ' + now.name + ' بعد.');
  const clash = st.d.students.filter(
    x => x.id !== id && x.date === now.date && x.time === time && x.status !== 'again'
  );
  announce(
    'موعد ' +
      now.name +
      ': ' +
      M.dayLine(now.date) +
      '، الساعة ' +
      M.timeText(time) +
      '.' +
      (clash.length ? ' تنبيه: هذه الساعة متفق عليها مع ' + clash.map(x => x.name).join(' و') + ' أيضًا.' : '')
  );
}
/** اليوم المتفق عليه: الساعة تبقى إن كانت. وبلا يوم يرجع الطالب إلى موعده التقديري */
export function agreeDay(id: string, day: string) {
  const s = st.d.students.find(x => x.id === id);
  if (!s) return;
  if (day) update(id, { date: day, status: s.status === 'done' ? 'done' : 'set' });
  else update(id, { date: '', time: '', status: s.status === 'set' ? 'wait' : s.status });
}

/* ---------- الصور والمشاركة ---------- */
export async function cardFile(s: Student) {
  await E.fonts();
  const cv = document.createElement('canvas'),
    D = E.cardData(st.d, s),
    rep = E.drawCard(cv, D);
  return { file: new File([await E.toBlob(cv)], E.cardName(s), { type: 'image/png' }), rep, D };
}
/** بيانات النسخة بنوع بطاقة الموعد المطلوب (تأكيد أو تذكير) بدل النوع الافتراضي في الإعدادات */
export const withKind = (kind: M.Kind): M.Sard => ({ ...st.d, alook: { ...st.d.alook, kind } });
export async function apptFile(s: Student, kind?: M.Kind) {
  await E.fonts();
  const cv = document.createElement('canvas'),
    D = E.apptData(kind ? withKind(kind) : st.d, s),
    rep = E.drawAppt(cv, D);
  return { file: new File([await E.toBlob(cv)], E.apptName(s, D.kind), { type: 'image/png' }), rep, D };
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
/* ---------- الربط بقائمة الطلاب ---------- */
const U = () => window.Studs || null;
/** طالب «الطلاب» الذي يقابل طالب السرد: برقمه، وإلا باسمه */
export function studOf(s: Student) {
  const u = U();
  return (s.sid && u?.stud(s.sid)) || u?.byName(s.name) || null;
}
/** مجالس هذا الطالب في السرد: برقمه، أو باسمه إن لم يُربط. وله أكثر من مجلس: لكل مستوى مجلسه */
export const councils = (sid: string, name: string) =>
  st.d.students.filter(x => (x.sid ? x.sid === sid : nameKey(x.name) === nameKey(name)));
/** هل له مجلس لم يُنجَز بعد (ينتظر أو مؤكد أو يحتاج موعدًا) */
export const inSard = (sid: string, name: string) => councils(sid, name).some(x => x.status !== 'done');
const days = (a: string, b: string) =>
  Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5);
export interface Fill {
  sid: string;
  name: string;
  level: string;
  cur: string;
  est: string;
  /** ما يُقال عن خطته */
  say: string;
  /** هل له خطة في مستوى */
  plan: boolean;
  /** رقم المستوى في مناهج الحلقة */
  lv: string;
}
/** ما تعرفه خطط الطالب: مستواه، ومقرره المحفوظ لهذا المستوى، وموعده التقديري بعد آخر درس */
export function fillFor(sid: string): Fill | null {
  const u = U(),
    s = u?.stud(sid);
  if (!u || !s) return null;
  const L = u.levelInfo(sid),
    t = M.today(),
    level = L ? L.sard : '';
  return {
    sid,
    name: s.name,
    level,
    cur: level ? curFor(level) || L?.course.trim() || '' : '',
    lv: L?.lid || '',
    est: L ? M.estimate(L.last > t ? L.last : t, st.d.prep, st.d.days) : estFor(),
    plan: !!L,
    say: L
      ? (L.status === 'done' ? 'أتمّ «' + L.name + '» (' : 'تنتهي «' + L.name + '» (') + M.dayText(L.last) + ')'
      : 'لا خطة له في مستوى'
  };
}
/** يضيف الطالب إلى السرد بما في خططه */
export function addFrom(sid: string) {
  const f = fillFor(sid);
  return f ? add({ name: f.name, level: f.level, cur: f.cur, est: f.est, sid, lv: f.lv }) : null;
}
/** من أتمّ مستواه أو يقارب (خلال أسبوعين) وليس في السرد */
export function ready() {
  const u = U(),
    t = M.today(),
    out: Array<Fill & { done: boolean; last: string }> = [];
  for (const x of u?.all().list || []) {
    if (inSard(x.id, x.name)) continue;
    const L = u!.levelInfo(x.id);
    /* مجلس هذا المستوى جرى من قبل: لا يُقترح مرة ثانية */
    if (L && councils(x.id, x.name).some(c => M.levelKey(c.level) === M.levelKey(L.sard))) continue;
    if (!L || (L.status === 'done' ? false : L.status === 'up' || days(t, L.last) > 14)) continue;
    const f = fillFor(x.id);
    if (f) out.push({ ...f, done: L.status === 'done', last: L.last });
  }
  return out.sort((a, b) => Number(b.done) - Number(a.done) || a.last.localeCompare(b.last));
}
/** طلاب سرد بلا رقم لهم اسم مطابق في قائمة الطلاب */
export function linkable() {
  const u = U();
  return st.d.students.filter(x => !x.sid && u?.byName(x.name));
}
export function linkAll() {
  const u = U(),
    L = linkable();
  change(d => {
    for (const x of d.students) {
      const o = !x.sid && u?.byName(x.name);
      if (o) x.sid = o.id;
    }
  });
  return L.length;
}
/** طلاب سرد ليسوا في قائمة الطلاب أصلًا (لا برقم ولا باسم) */
export const missing = () => st.d.students.filter(x => x.name.trim() && !studOf(x) && !archived(x));
/** مجلس طالب مؤرشف: بقي برقمه، فلا يُطلب إضافته من جديد */
const archived = (x: { sid?: string }) => !!(x.sid && U()?.isArchived(x.sid));
/** يضيفهم إلى قائمة الطلاب ويربطهم بها */
export function addMissing() {
  const u = U(),
    L = missing();
  if (!u || !L.length) return 0;
  /* كل من بلا رقم صالح: من في القائمة باسمه يُربط، ومن ليس فيها يُضاف */
  const ids = u.ensure([
    ...new Set(
      st.d.students.filter(x => x.name.trim() && !(x.sid && u.stud(x.sid)) && !archived(x)).map(x => x.name.trim())
    )
  ]);
  change(d => {
    for (const x of d.students) {
      const id = ids[x.name.trim()];
      if (id && !(x.sid && u.stud(x.sid)) && !archived(x)) x.sid = id;
    }
  });
  return L.length;
}

/** حُذف طالب من «الطلاب»: تبقى مجالسه (مواعيد المعلّم)، لكن بلا ربط، فتتبع الاسم إن عاد */
export function unlink(sid: string) {
  if (!sid || !st.d.students.some(x => x.sid === sid)) return 0;
  let n = 0;
  change(d => {
    for (const x of d.students)
      if (x.sid === sid) {
        x.sid = '';
        n++;
      }
  });
  return n;
}
