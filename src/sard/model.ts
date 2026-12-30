// مجالس السرد: الطلاب الذين أتمّوا مستوى ومواعيدهم، وسلّم النتائج، ونصوص الرسائل، وشكل البطاقات.
// كلها في مفتاح واحد. لا درجات ولا سجل: الطالب يبقى في القائمة حتى يحذفه المعلّم.
import { natDigits } from '../data/digits';
import { AR, cnt } from '../lib/ar';
import { uid } from '../lib/id';
import { DAYS, dateOf, dayText, iso, strip, today } from '../lib/date';
export const KEY = 'muin-sard';

/** الأرقام العربية والفارسية إلى لاتينية، لقراءة ما يكتبه المعلّم */
export const LAT = (s: string) => natDigits(s);
export { AR };
export { uid };
export { DAYS, dateOf, dayText, iso, today };

/* ---------- الطالب ---------- */
/** ينتظر: له موعد تقديري. مؤكد: اتُّفق على يومه وساعته. سرد: انتهى مجلسه وله نتيجة. موعد جديد: أُلغي مجلسه */
export type Status = 'wait' | 'set' | 'done' | 'again';
export const STATUS: Record<Status, string> = {
  wait: 'ينتظر موعده',
  set: 'موعده مؤكد',
  done: 'سرد، ونتيجته جاهزة',
  again: 'يحتاج موعدًا جديدًا'
};
/** الحالة تُستنتج من حال المجلس: بلا موعد ينتظر، وله موعد مؤكد، وبعد النتيجة سرد، وبعد الإلغاء يحتاج موعدًا */
export function settle(s: { status: Status; date: string }): Status {
  if (s.status === 'done') return 'done';
  if (s.date) return 'set';
  return s.status === 'again' ? 'again' : 'wait';
}
export const STATUS_KEYS = Object.keys(STATUS) as Status[];
/** محاولة من محاولات المجلس: أُلغيت (بلغ الحد أو تعذّر) أو انتهت بنتيجة */
export interface Try {
  id: string;
  /** يوم المحاولة وساعتها إن عُرفا */
  date: string;
  time: string;
  m: number;
  a: number;
  row: string;
  sch: string;
  res: 'cancel' | 'done';
  /** سبب الإلغاء بكلام المعلّم */
  why: string;
  at: number;
}
/** خطوة من خطوات تجهيز المجلس يضعها المعلّم (أرسلتُ التعليمات…) */
export interface Step {
  id: string;
  name: string;
}
export const STEPS0: Step[] = [
  { id: 'st1', name: 'أرسلتُ التعليمات' },
  { id: 'st2', name: 'اتفقتُ على الموعد' },
  { id: 'st3', name: 'أرسلتُ التذكير' },
  { id: 'st4', name: 'أرسلتُ البطاقة' }
];
export interface Student {
  id: string;
  /** رقم الطالب في قائمة الطلاب إن رُبط، وإلا '' */
  sid?: string;
  name: string;
  /** المستوى كما يكتبه المعلّم: «٨» أو «الثامن» أو «المستوى الثامن» */
  level: string;
  /** المقرر: «من سورة الملك إلى سورة الناس» أو ما يشاء */
  cur: string;
  /** الموعد التقديري (yyyy-mm-dd) */
  est: string;
  /** الموعد المتفق عليه ووقته، وقد يكونان فارغين */
  date: string;
  time: string;
  status: Status;
  /** عدد الأخطاء والتنبيهات في المجلس */
  m: number;
  a: number;
  /** صف النتيجة الذي اختاره المعلّم بنفسه، وإلا فبحسب العددين */
  row: string;
  /** السلّم الذي سرد به (يبقى إن تغيّر السلّم الحالي) */
  sch: string;
  /** عبارة خاصة بهذا الطالب في البطاقة والرسالة */
  note: string;
  /** رقم المستوى في مناهج الحلقة إن عُرف، وإلا '' */
  lv: string;
  /** محاولات هذا المجلس السابقة: الملغاة والمنتهية */
  tries: Try[];
  /** حدّ الإلغاء الخاص بهذا الطالب (٠: الحدّ العام في الإعداد) */
  lim: number;
  /** الخطوات المنجزة (أرقامها) */
  steps: string[];
  add: number;
  upd: number;
}

/* ---------- سلّم النتائج ---------- */
export interface Row {
  id: string;
  word: string;
  /** مفتاح من الألوان الزاهية، أو رمز لون مثل #12a4ff */
  color: string;
  /** الأخطاء من… إلى… (إلى فارغة: فأكثر)، والتنبيهات كذلك */
  m0: number;
  m1: number | null;
  a0: number;
  a1: number | null;
  pass: boolean;
  /** رسالة هذه النتيجة لولي الأمر */
  msg: string;
}
export interface Scheme {
  id: string;
  name: string;
  rows: Row[];
  /** يُلغى المجلس إذا بلغ أحد العددين حدّه (فارغ: لا حد) */
  limM: number | null;
  limA: number | null;
  upd: number;
}

/* ---------- الشكل والنصوص ---------- */
export type Dir = 'trip' | 'big';
export type Bg = 'color' | 'dark' | 'light';
export type Size = 'chat' | 'status';
export interface Look {
  dir: Dir;
  bg: Bg;
  size: Size;
  title: string;
  showM: boolean;
  showA: boolean;
  showHijri: boolean;
  showTeacher: boolean;
  showOrg: boolean;
}
export interface ILook {
  color: string;
  size: Size;
  title: string;
}
export interface Texts {
  open: string;
  instr: string;
  close: string;
  /** رسالة إلغاء المجلس لولي الأمر */
  later: string;
  /** رسالة الاتفاق على الموعد قبل المجلس بيوم */
  agree: string;
  /** ما يُكتب في تأكيد الموعد بعد الاتفاق */
  confirm: string;
  /** ما يُكتب في التذكير يوم المجلس أو قبله */
  remind: string;
}
export type Kind = 'appt' | 'remind';
/** بطاقة الموعد والتذكير: لونها وعنوانها ونوعها. الشكل والخلفية والمقاس مشتركة مع بطاقة النتيجة */
export interface ALook {
  color: string;
  title: string;
  kind: Kind;
}
export interface Sard {
  v: 1;
  students: Student[];
  schemes: Scheme[];
  scheme: string;
  /** أيام المجالس: ٠ الأحد … ٥ الجمعة، ٦ السبت */
  days: number[];
  /** مدة الاستعداد بالأيام قبل أقرب مجلس */
  prep: number;
  /** آخر مقرر كُتب لكل مستوى */
  levels: Record<string, string>;
  look: Look;
  ilook: ILook;
  alook: ALook;
  texts: Texts;
  /** الأوقات المتاحة لكل يوم مجلس (yyyy-mm-dd ← ['16:00', …]) */
  slots: Record<string, string[]>;
  /** خطوات تجهيز المجلس */
  steps: Step[];
  /** ينبّه التطبيق إذا بلغ المجلس هذا العدد من الإلغاءات (٠: لا تنبيه) */
  maxTries: number;
  upd: number;
}

/** ترتيب الأسبوع كما يُعرض: من الأحد */
export const WEEK = [0, 1, 2, 3, 4, 5, 6];

export const TEXTS0: Texts = {
  open: 'تحية طيبة،',
  instr: [
    'اقرأ المقرر كاملًا مرتين على الأقل قبل يوم المجلس.',
    'ادخل المجلس قبل موعده بخمس دقائق، من مكان هادئ.',
    'جهّز السماعة والميكروفون، وتأكد من الاتصال قبل الدخول.',
    'اسرد من حفظك دون أن تنظر في المصحف.',
    'إذا بلغت الأخطاء حدّ الإلغاء يتوقف المجلس، ونتفق على موعد آخر.'
  ].join('\n'),
  close: 'ونشكر لكم تعاونكم.',
  later:
    'توقّف مجلس السرد اليوم ليستعد أكثر، وهذا يحدث لكثير من الحفّاظ. نراجع معه المواضع، ونتفق معكم على موعد جديد قريبًا.',
  agree: 'نرجو أن تخبرونا بالموعد المناسب لكم، لنؤكده لكم.',
  confirm: 'نرجو أن يدخل الطالب قبل الموعد بخمس دقائق، من مكان هادئ، والسماعة جاهزة.',
  remind: 'نذكّركم بموعد مجلس السرد. نرجو أن يدخل الطالب قبل الموعد بخمس دقائق.'
};
export const LOOK0: Look = {
  dir: 'trip',
  bg: 'color',
  size: 'chat',
  title: 'مجلس السرد',
  showM: false,
  showA: false,
  showHijri: true,
  showTeacher: true,
  showOrg: true
};
export const ILOOK0: ILook = { color: 'violet', size: 'chat', title: 'تعليمات مجلس السرد' };
export const ALOOK0: ALook = { color: 'sky', title: 'موعد مجلس السرد', kind: 'appt' };

/** السلّم الأول: كما وصفه المعلّم (الأخضر بلا خطأ، والأزرق خطأ، والأصفر خطآن، والأحمر ثلاثة ولا يجتاز) */
export function scheme0(): Scheme {
  const r = (word: string, color: string, m0: number, m1: number | null, pass: boolean, msg: string): Row => ({
    id: uid(),
    word,
    color,
    m0,
    m1,
    a0: 0,
    a1: null,
    pass,
    msg
  });
  return {
    id: uid(),
    name: 'سلّمي',
    rows: [
      r('إتقان تام', 'emerald', 0, 0, true, 'سرد المقرر كاملًا دون أي خطأ. أحسن، وننتظره في المستوى التالي.'),
      r('متقن', 'royal', 1, 1, true, 'سرد المقرر كاملًا بخطأ واحد فقط. أحسن، وننتظره في المستوى التالي.'),
      r(
        'مجتاز',
        'sun',
        2,
        2,
        true,
        'سرد المقرر كاملًا واجتاز المجلس. نراجع معه موضعي الخطأ، ثم ننتقل إلى المستوى التالي.'
      ),
      r(
        'موعد جديد',
        'crimson',
        3,
        null,
        false,
        'لم يكتمل المجلس هذه المرة. نراجع معه المواضع، ونتفق معكم على موعد جديد قريبًا.'
      )
    ],
    limM: 3,
    limA: null,
    upd: Date.now()
  };
}

export function fresh(): Sard {
  const s = scheme0();
  return {
    v: 1,
    students: [],
    schemes: [s],
    scheme: s.id,
    days: [5, 6],
    prep: 7,
    levels: {},
    look: { ...LOOK0 },
    ilook: { ...ILOOK0 },
    alook: { ...ALOOK0 },
    texts: { ...TEXTS0 },
    slots: {},
    steps: STEPS0.map(x => ({ ...x })),
    maxTries: 0,
    upd: 0
  };
}

/* ---------- القراءة الآمنة (بيانات قديمة أو ناقصة أو من نسخة احتياطية) ---------- */
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const int = (v: unknown, d: number, lo = 0, hi = 999) =>
  typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d;
const intN = (v: unknown, lo = 0, hi = 999) =>
  typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : null;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const pick = <T extends string>(v: unknown, ks: readonly T[], d: T): T => (ks.includes(v as T) ? (v as T) : d);

export function normRow(x: unknown): Row | null {
  const o = obj(x);
  if (!o) return null;
  const m0 = int(o.m0, 0),
    a0 = int(o.a0, 0);
  let m1 = intN(o.m1),
    a1 = intN(o.a1);
  if (m1 != null && m1 < m0) m1 = m0;
  if (a1 != null && a1 < a0) a1 = a0;
  return {
    id: str(o.id) || uid(),
    word: str(o.word).slice(0, 60),
    color: str(o.color, 'emerald').slice(0, 20),
    m0,
    m1,
    a0,
    a1,
    pass: bool(o.pass, true),
    msg: str(o.msg).slice(0, 2000)
  };
}
export function normScheme(x: unknown): Scheme | null {
  const o = obj(x);
  if (!o || !Array.isArray(o.rows)) return null;
  const rows = o.rows.map(normRow).filter((r): r is Row => !!r);
  return {
    id: str(o.id) || uid(),
    name: str(o.name, 'سلّم').slice(0, 60) || 'سلّم',
    rows,
    limM: intN(o.limM, 1),
    limA: intN(o.limA, 1),
    upd: int(o.upd, 0, 0, 9e15)
  };
}
export function normTry(x: unknown): Try | null {
  const o = obj(x);
  if (!o) return null;
  return {
    id: str(o.id) || uid(),
    date: ISO.test(str(o.date)) ? str(o.date) : '',
    time: TIME.test(str(o.time)) ? str(o.time) : '',
    m: int(o.m, 0),
    a: int(o.a, 0),
    row: str(o.row),
    sch: str(o.sch),
    res: o.res === 'done' ? 'done' : 'cancel',
    why: str(o.why).slice(0, 300),
    at: int(o.at, 0, 0, 9e15)
  };
}
export function normStudent(x: unknown): Student | null {
  const o = obj(x);
  if (!o || typeof o.id !== 'string' || !o.id) return null;
  return {
    id: o.id,
    sid: str(o.sid).slice(0, 60),
    name: str(o.name).slice(0, 80),
    level: str(o.level).slice(0, 60),
    cur: str(o.cur).slice(0, 300),
    est: ISO.test(str(o.est)) ? str(o.est) : '',
    date: ISO.test(str(o.date)) ? str(o.date) : '',
    time: TIME.test(str(o.time)) ? str(o.time) : '',
    status: pick(o.status, STATUS_KEYS, 'wait'),
    m: int(o.m, 0),
    a: int(o.a, 0),
    row: str(o.row),
    sch: str(o.sch),
    note: str(o.note).slice(0, 400),
    lv: str(o.lv).slice(0, 60),
    tries: (Array.isArray(o.tries) ? o.tries : [])
      .map(normTry)
      .filter((t): t is Try => !!t)
      .slice(-200),
    lim: int(o.lim, 0, 0, 20),
    steps: (Array.isArray(o.steps) ? o.steps : []).filter((x): x is string => typeof x === 'string').slice(0, 40),
    add: int(o.add, 0, 0, 9e15),
    upd: int(o.upd, 0, 0, 9e15)
  };
}
export function norm(x: unknown): Sard {
  const d = fresh(),
    o = obj(x);
  if (!o) return d;
  if (Array.isArray(o.students))
    d.students = o.students.map(normStudent).filter((s): s is Student => !!s && !!s.name.trim());
  if (Array.isArray(o.schemes)) {
    const ss = o.schemes.map(normScheme).filter((s): s is Scheme => !!s);
    if (ss.length) d.schemes = ss;
  }
  d.scheme = d.schemes.some(s => s.id === o.scheme) ? (o.scheme as string) : d.schemes[0].id;
  if (Array.isArray(o.days)) d.days = [...new Set(o.days.filter(n => Number.isInteger(n) && n >= 0 && n <= 6))];
  d.prep = int(o.prep, 7, 0, 365);
  const lv = obj(o.levels);
  if (lv)
    for (const [k, v] of Object.entries(lv)) if (typeof v === 'string' && k) d.levels[k.slice(0, 60)] = v.slice(0, 300);
  if (Array.isArray(o.steps)) {
    const seen = new Set<string>(),
      ss: Step[] = [];
    for (const x of o.steps) {
      const q = obj(x);
      if (!q || typeof q.id !== 'string' || !q.id || seen.has(q.id)) continue;
      seen.add(q.id);
      ss.push({ id: q.id.slice(0, 40), name: str(q.name).slice(0, 80) });
    }
    d.steps = ss.slice(0, 20);
  }
  d.maxTries = int(o.maxTries, 0, 0, 20);
  const L = obj(o.look);
  if (L)
    d.look = {
      dir: pick(L.dir, ['trip', 'big'] as const, 'trip'),
      bg: pick(L.bg, ['color', 'dark', 'light'] as const, 'color'),
      size: pick(L.size, ['chat', 'status'] as const, 'chat'),
      title: str(L.title, LOOK0.title).slice(0, 60),
      showM: bool(L.showM, false),
      showA: bool(L.showA, false),
      showHijri: bool(L.showHijri, true),
      showTeacher: bool(L.showTeacher, true),
      showOrg: bool(L.showOrg, true)
    };
  const I = obj(o.ilook);
  if (I)
    d.ilook = {
      color: str(I.color, ILOOK0.color).slice(0, 20) || ILOOK0.color,
      size: pick(I.size, ['chat', 'status'] as const, 'chat'),
      title: str(I.title, ILOOK0.title).slice(0, 80)
    };
  const T = obj(o.texts);
  if (T)
    d.texts = {
      open: str(T.open, TEXTS0.open).slice(0, 1000),
      instr: str(T.instr, TEXTS0.instr).slice(0, 8000),
      close: str(T.close, TEXTS0.close).slice(0, 1000),
      later: str(T.later, TEXTS0.later).slice(0, 2000),
      agree: str(T.agree, TEXTS0.agree).slice(0, 2000),
      confirm: str(T.confirm, TEXTS0.confirm).slice(0, 2000),
      remind: str(T.remind, TEXTS0.remind).slice(0, 2000)
    };
  const A = obj(o.alook);
  if (A)
    d.alook = {
      color: str(A.color, ALOOK0.color).slice(0, 20) || ALOOK0.color,
      title: str(A.title, ALOOK0.title).slice(0, 80),
      kind: pick(A.kind, ['appt', 'remind'] as const, 'appt')
    };
  const sl = obj(o.slots);
  if (sl)
    for (const [k, v] of Object.entries(sl).slice(0, 120))
      if (ISO.test(k) && Array.isArray(v)) {
        const ts = [...new Set(v.filter((t): t is string => typeof t === 'string' && TIME.test(t)))]
          .sort()
          .slice(0, 48);
        if (ts.length) d.slots[k] = ts;
      }
  d.upd = int(o.upd, 0, 0, 9e15);
  return d;
}
export const parse = (s: string | null) => {
  try {
    return s == null ? null : JSON.parse(s);
  } catch {
    return null;
  }
};

/* ---------- المستوى والمقرر ---------- */
const ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];
export function ordinal(n: number) {
  if (n <= 10) return ORD[n];
  const u = n % 10,
    t = Math.floor(n / 10),
    T = ['', 'عشر', 'العشرون', 'الثلاثون', 'الأربعون', 'الخمسون', 'الستون'];
  if (n < 20) return (u === 1 ? 'الحادي' : ORD[u]) + ' عشر';
  if (!u) return T[t] || AR(n);
  return (u === 1 ? 'الحادي' : ORD[u]) + ' و' + (T[t] || AR(t * 10));
}
/** «٨» ← «المستوى الثامن»، و«الثامن» ← «المستوى الثامن»، وما أوله «المستوى» أو غيره يبقى كما هو */
export function levelTitle(l: string) {
  const t = String(l || '').trim();
  if (!t) return '';
  const n = LAT(t).match(/^(?:ال)?(?:مستوى\s*)?(\d{1,2})$/);
  if (n && +n[1] >= 1 && +n[1] <= 60) return 'المستوى ' + ordinal(+n[1]);
  if (/^(?:ال)?مستوى/.test(t)) return t.replace(/^مستوى/, 'المستوى');
  if (ORD.includes(t) || /^ال(حادي|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع)\s/.test(t)) return 'المستوى ' + t;
  return t;
}
/** مفتاح تذكّر المقرر: المستوى نفسه بأي طريقة كُتب */
export const levelKey = (l: string) => levelTitle(l).replace(/\s+/g, ' ');
/** «من سورة الملك إلى سورة الناس» ← من وإلى، لمسار الرحلة */
export function route(cur: string): { from: string; to: string } | null {
  const m = String(cur || '')
    .trim()
    .match(/^(?:من\s+)?(.+?)\s+(?:إلى|الى|حتى)\s+(.+)$/);
  if (!m) return null;
  const clip = (s: string) => s.replace(/^(?:سورة|سوره)\s+/, '').trim();
  const from = clip(m[1]),
    to = clip(m[2]);
  return from && to && from.length <= 24 && to.length <= 24 ? { from, to } : null;
}

/* ---------- التواريخ ---------- */
/** أقرب يوم مجلس بعد مدة الاستعداد. بلا أيام مجالس: بعد المدة نفسها */
export function estimate(from: string, prep: number, days: number[]) {
  const d = dateOf(from) || dateOf(today())!;
  d.setDate(d.getDate() + Math.max(0, prep));
  if (days.length) for (let i = 0; i < 7 && !days.includes(d.getDay()); i++) d.setDate(d.getDate() + 1);
  return iso(d);
}
export function hijri(s: string) {
  const d = dateOf(s);
  if (!d) return '';
  try {
    return strip(
      new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-arab', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(d)
    );
  } catch {
    return '';
  }
}
/** «٤:٣٠ عصرًا»، و«٤ عصرًا» للساعة تمامًا */
export function timeText(t: string) {
  if (!TIME.test(t || '')) return '';
  const [h, m] = t.split(':').map(Number),
    h12 = h % 12 || 12,
    p = part(h);
  return m ? AR(h12) + ':' + AR(String(m).padStart(2, '0')) + ' ' + p : AR(h12) + ' ' + p;
}
export const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر'
];
const part = (h: number) => (h < 4 ? 'ليلًا' : h < 12 ? 'صباحًا' : h < 15 ? 'ظهرًا' : h < 18 ? 'عصرًا' : 'مساءً');
/** «٤ عصرًا» */
export const hourText = (h: number) => AR(h % 12 || 12) + ' ' + part(h);
/** أيام المجالس في الأسابيع القادمة من اليوم، ومعها الموعد الحالي إن لم يكن منها */
export function upcoming(days: number[], cur: string, weeks = 10) {
  const out: string[] = [],
    d = dateOf(today())!,
    n = days.length ? weeks * 7 : 21;
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i, 12);
    if (!days.length || days.includes(x.getDay())) out.push(iso(x));
  }
  if (cur && ISO.test(cur) && !out.includes(cur)) out.push(cur);
  return out.sort();
}
/** كم يومًا بين اليوم والتاريخ (سالب لما مضى) */
export function daysTo(s: string) {
  const a = dateOf(today()),
    b = dateOf(s);
  return a && b ? Math.round((b.getTime() - a.getTime()) / 864e5) : NaN;
}
/** «اليوم» أو «غدًا» أو «أمس»، وإلا '' */
export function relDay(s: string) {
  const n = daysTo(s);
  return n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === -1 ? 'أمس' : '';
}
/** «غدًا، الجمعة ١٨ ديسمبر» */
export const dayLine = (s: string) => (relDay(s) ? relDay(s) + '، ' : '') + dayText(s);
/** كلمة التذكير: «اليوم»، «غدًا»، «بعد يومين»، «بعد ٥ أيام»، وما مضى '' */
export function soonWord(s: string) {
  const n = daysTo(s);
  if (!(n >= 0)) return '';
  return n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : 'بعد ' + AR(n) + (n <= 10 ? ' أيام' : ' يومًا');
}
/** موعد الطالب: المتفق عليه إن كان، وإلا التقديري */
export const when = (s: Student) => s.date || s.est;
export function whenText(s: Student) {
  const d = when(s);
  if (!d) return 'بلا موعد';
  return (s.date ? '' : 'تقديريًا ') + dayText(d) + (s.date && s.time ? '، ' + timeText(s.time) : '');
}

/* ---------- أين المجلس من الزمن ---------- */
/** فات: موعده المتفق عليه مضى ولا نتيجة. اليوم. قادم: موعده مؤكد. بلا موعد: تقديري فقط. موعد جديد: بعد الإلغاء. مضى: سرد وله نتيجة */
export type Phase = 'late' | 'today' | 'soon' | 'open' | 'again' | 'past';
export const PHASES: Phase[] = ['late', 'today', 'again', 'soon', 'open', 'past'];
export const PHASE: Record<Phase, string> = {
  late: 'فات موعده',
  today: 'اليوم',
  again: 'يحتاج موعدًا جديدًا',
  soon: 'موعده مؤكد',
  open: 'ينتظر موعده',
  past: 'مضى'
};
export function phaseOf(s: Pick<Student, 'status' | 'date'>, now = today()): Phase {
  if (s.status === 'done') return 'past';
  if (s.date) return s.date < now ? 'late' : s.date === now ? 'today' : 'soon';
  return s.status === 'again' ? 'again' : 'open';
}
/** الأقسام التي تُعرض في القائمة بترتيبها: ما يحتاج انتباهك الآن، ثم القادم، ثم ما مضى */
export type Group = 'now' | 'again' | 'soon' | 'past';
export const GROUPS: Group[] = ['now', 'again', 'soon', 'past'];
export const GROUP: Record<Group, string> = {
  now: 'اليوم وما فات موعده',
  again: 'يحتاجون موعدًا جديدًا',
  soon: 'القادمة',
  past: 'الماضية'
};
export const groupOf = (s: Pick<Student, 'status' | 'date'>, now = today()): Group => {
  const p = phaseOf(s, now);
  return p === 'late' || p === 'today' ? 'now' : p === 'soon' || p === 'open' ? 'soon' : p;
};
/** كم يومًا مضى على موعد المجلس (٠ أو أقل: لم يمضِ) */
export const lateDays = (s: Pick<Student, 'date'>, now = today()) => {
  const a = dateOf(now),
    b = dateOf(s.date);
  return a && b ? Math.round((a.getTime() - b.getTime()) / 864e5) : 0;
};
const TRY_ORD = [
  '',
  'الأولى',
  'الثانية',
  'الثالثة',
  'الرابعة',
  'الخامسة',
  'السادسة',
  'السابعة',
  'الثامنة',
  'التاسعة',
  'العاشرة'
];
/** «المحاولة الثانية»، وبعد العاشرة «المحاولة رقم ١١» */
export const tryWord = (n: number) => 'المحاولة ' + (n >= 1 && n <= 10 ? TRY_ORD[n] : 'رقم ' + AR(n));

/* ---------- النتيجة ---------- */
export const schemeOf = (d: Sard, s?: Student | null) =>
  (s && d.schemes.find(x => x.id === s.sch)) || d.schemes.find(x => x.id === d.scheme) || d.schemes[0];
const inR = (n: number, lo: number, hi: number | null) => n >= lo && (hi == null || n <= hi);
/** أول صف يقع فيه العددان */
export const rowFor = (sc: Scheme, m: number, a: number) =>
  sc.rows.find(r => inR(m, r.m0, r.m1) && inR(a, r.a0, r.a1)) || null;
export function resultOf(d: Sard, s: Student) {
  const sc = schemeOf(d, s);
  return (s.row && sc.rows.find(r => r.id === s.row)) || rowFor(sc, s.m, s.a);
}
/** هل بلغ المجلس حدّ الإلغاء؟ يعيد السبب أو '' */
export function limitHit(sc: Scheme, m: number, a: number) {
  const w: string[] = [];
  if (sc.limM != null && m >= sc.limM) w.push(nMistakes(m));
  if (sc.limA != null && a >= sc.limA) w.push(nAlerts(a));
  return w.join(' و');
}
export const nMistakes = (n: number) => (n ? cnt(n, 'خطأ واحد', 'خطآن', 'أخطاء', 'خطأً') : 'بلا أخطاء');
export const nAlerts = (n: number) => (n ? cnt(n, 'تنبيه واحد', 'تنبيهان', 'تنبيهات', 'تنبيهًا') : 'بلا تنبيهات');
export const nStudents = (n: number) => (n ? cnt(n, 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا') : 'لا طلاب');
export const rangeText = (lo: number, hi: number | null, one: (n: number) => string) =>
  hi == null ? (lo ? 'من ' + AR(lo) + ' فأكثر' : 'أي عدد') : lo === hi ? one(lo) : 'من ' + AR(lo) + ' إلى ' + AR(hi);
