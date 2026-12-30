// حالة مكتشف الأمثلة: الاختيارات المحفوظة، والمواضع التي استبعدها المعلّم، والنتيجة الأخيرة،
// وحقل الشريحة الذي يُدرج فيه المثال. لا يعرف شيئًا عن React.
import { links } from '../lib/links';
import * as F from './finder';
import { Store } from '../data/store';
import { announce } from '../data/say';
import { restoring } from '../data/restoring';

export { announce };
export const KEY = 'muin-tjfind';
const AR = F.AR;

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

/* ---------- الاختيارات ---------- */
export type Kind = 'surah' | 'surahs' | 'juz' | 'all';
export interface Prefs {
  rule: F.RuleKey;
  kind: Kind;
  s1: number;
  s2: number;
  juz: number;
  next: string;
  where: '' | 'one' | 'two';
  src: '' | 'n' | 't';
  wasl: '' | 'al' | 'other';
  jalala: boolean;
  perLetter: boolean;
  short: boolean;
  /** أقصى عدد يُعرض */
  max: number;
  /** ما يُدرج في الشريحة: الآية كاملة أو العبارة وحدها */
  what: 'ayah' | 'phrase';
  num: boolean;
  append: boolean;
  /** المواضع المستبعدة (مفتاح كل موضع) */
  ex: string[];
}
export const P0: Prefs = {
  rule: 'n-ikhfa',
  kind: 'surah',
  s1: 67,
  s2: 114,
  juz: 30,
  next: '',
  where: '',
  src: '',
  wasl: '',
  jalala: false,
  perLetter: false,
  short: false,
  max: 50,
  what: 'ayah',
  num: true,
  append: false,
  ex: []
};
/** أقصى عدد يُعرض: القائمة الطويلة جدًا تثقل قارئ الشاشة، والملخص يذكر العدد كله دائمًا */
export const MAXES = [10, 25, 50, 100, 250, 500];
const int = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= lo && n <= hi ? n : d;
};
const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
export function norm(x: unknown): Prefs {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return {
    rule: F.RULE[o.rule as F.RuleKey] ? (o.rule as F.RuleKey) : P0.rule,
    kind: pick(o.kind, ['surah', 'surahs', 'juz', 'all'] as const, P0.kind),
    s1: int(o.s1, 1, 114, P0.s1),
    s2: int(o.s2, 1, 114, P0.s2),
    juz: int(o.juz, 1, 30, P0.juz),
    next: typeof o.next === 'string' && o.next.length <= 2 ? o.next : '',
    where: pick(o.where, ['', 'one', 'two'] as const, ''),
    src: pick(o.src, ['', 'n', 't'] as const, ''),
    wasl: pick(o.wasl, ['', 'al', 'other'] as const, ''),
    jalala: o.jalala === true,
    perLetter: o.perLetter === true,
    short: o.short === true,
    max: MAXES.includes(Number(o.max)) ? Number(o.max) : P0.max,
    what: pick(o.what, ['ayah', 'phrase'] as const, 'ayah'),
    num: o.num !== false,
    append: o.append === true,
    ex: Array.isArray(o.ex)
      ? [...new Set(o.ex.filter((k): k is string => typeof k === 'string' && /^\d+\.\d+\.[a-z-]+$/.test(k)))]
      : []
  };
}

export interface Shown {
  q: F.Query;
  res: F.Result;
  sum: string;
  range: string;
}
export const st = {
  p: { ...P0 } as Prefs,
  /** حقل الشريحة الذي يُدرج فيه المثال ('' حين يُفتح المكتشف من قائمة الدروس) */
  target: '',
  fin: null as F.Finder | null,
  shown: null as Shown | null,
  busy: false
};

const read = () => {
  try {
    return norm(JSON.parse(Store.get(KEY) || 'null'));
  } catch {
    return { ...P0 };
  }
};
export function init() {
  st.p = read();
  Store.on(c => {
    if (restoring() || !c.keys.includes(KEY)) return;
    st.p = read();
    st.shown = null;
    bump();
  });
}
function save() {
  if (restoring()) return false;
  return Store.set(KEY, JSON.stringify(st.p), 'مكتشف الأمثلة');
}
/** تغيير اختيار: تُمسح النتيجة القديمة حتى لا تُقرأ نتيجة لا توافق الاختيار */
export function set(patch: Partial<Prefs>, keep = false) {
  Object.assign(st.p, patch);
  if (patch.rule) {
    const R = F.RULE[patch.rule];
    if (!R.filters.includes('next')) st.p.next = '';
    else if (st.p.next && R.letters && !R.letters.includes(st.p.next)) st.p.next = '';
    else if (!R.letters) st.p.next = '';
  }
  if (!keep) st.shown = null;
  save();
  bump();
}

/* ---------- المصحف ---------- */
/** يُحمَّل نص المصحف وبيانات الصفحات مرة واحدة */
export async function ensure() {
  if (st.fin) return st.fin;
  await PlanCore.init();
  const d = Q.data!;
  st.fin = F.makeFinder({ u: d.u, start: d.start });
  return st.fin;
}
export const sname = (s: number) => PlanCore.sname(s);
/** المدى بأرقام الآيات واسمه في الملخص */
export function range(p = st.p): { g1: number; g2: number; name: string } {
  const d = Q.data!,
    end = (s: number) => (s < 114 ? d.start[s] - 1 : d.u.length - 1);
  if (p.kind === 'all') return { g1: 0, g2: d.u.length - 1, name: 'في المصحف كله' };
  if (p.kind === 'juz') {
    const [g1, g2] = PlanCore.juzR(p.juz);
    return { g1, g2, name: 'في الجزء ' + AR(p.juz) };
  }
  if (p.kind === 'surahs' && p.s1 !== p.s2) {
    const [a, b] = p.s1 < p.s2 ? [p.s1, p.s2] : [p.s2, p.s1];
    return { g1: d.start[a - 1], g2: end(b), name: 'من سورة ' + sname(a) + ' إلى سورة ' + sname(b) };
  }
  return { g1: d.start[p.s1 - 1], g2: end(p.s1), name: 'في سورة ' + sname(p.s1) };
}
export function query(p = st.p): F.Query {
  const { g1, g2 } = range(p),
    R = F.RULE[p.rule],
    has = (f: F.Filter) => R.filters.includes(f);
  return {
    rule: p.rule,
    g1,
    g2,
    next: has('next') ? p.next : '',
    where: has('where') ? p.where : '',
    src: has('src') ? p.src : '',
    wasl: has('wasl') ? p.wasl : '',
    jalala: has('jalala') ? p.jalala : false,
    perLetter: p.perLetter && !!R.filters.includes('next'),
    short: p.short,
    max: p.max
  };
}
/** يبحث ويحفظ النتيجة لتُعرض */
export async function run() {
  st.busy = true;
  bump();
  try {
    const f = await ensure(),
      q = query(),
      r = range(),
      res = f.query(q, new Set(st.p.ex));
    st.shown = { q, res, range: r.name, sum: F.summary(q, res, r.name) };
    return st.shown;
  } finally {
    st.busy = false;
    bump();
  }
}

/* ---------- الموضع ---------- */
export const ref = (g: number) => {
  const { s, a } = st.fin!.sOf(g);
  return { s, a, name: sname(s) };
};
/** موضع الآية في مصحف المدينة: الصفحة والسطر الذي تبدأ فيه */
export const place = (g: number) => PlanCore.where(g, g).from;
export function line(h: F.Hit) {
  const r = ref(h.g),
    b = F.brief(h),
    pl = place(h.g);
  return (
    '﴿' +
    st.fin!.phrase(h) +
    '﴾: ' +
    F.RULE[h.r].t +
    (b ? '، ' + b : '') +
    '، ' +
    r.name +
    ' ' +
    AR(r.a) +
    '، الصفحة ' +
    AR(pl.p)
  );
}
export const verse = (g: number) => Q.data!.u[g];
/** نص الموضع للنسخ: العبارة والحكم، ثم الآية بموضعها */
export function copyText(h: F.Hit) {
  const r = ref(h.g),
    b = F.brief(h);
  return (
    '﴿' +
    st.fin!.phrase(h) +
    '﴾: ' +
    F.RULE[h.r].t +
    (b ? ' (' + b + ')' : '') +
    '\n﴿' +
    verse(h.g) +
    '﴾ [سورة ' +
    r.name +
    ': ' +
    AR(r.a) +
    ']'
  );
}
/** القائمة كلها للنسخ والمشاركة */
export function listText(sh: Shown) {
  /* أول جملة من الملخص، ومعها «أعرض أول ١٠ منها» أو «مثالًا لكل حرف» إن لم تُعرض المواضع كلها */
  const parts = sh.sum.split('. '),
    head =
      parts[0].replace(/\.$/, '') +
      '.' +
      (sh.res.hits.length < sh.res.all.length ? ' ' + parts[parts.length - 1].replace(/\.?$/, '.') : '');
  const lines = sh.res.hits.map((h, i) => {
    const r = ref(h.g),
      b = F.brief(h);
    return AR(i + 1) + '. ﴿' + st.fin!.phrase(h) + '﴾' + (b ? ' — ' + b : '') + ' — ' + r.name + ' ' + AR(r.a);
  });
  return [head, ...lines, '', 'النص من مصحف المدينة (مجمع الملك فهد لطباعة المصحف الشريف، رواية حفص).'].join('\n');
}

/* ---------- الاستبعاد ---------- */
export function exclude(h: F.Hit) {
  if (st.p.ex.includes(h.key)) return;
  set({ ex: [...st.p.ex, h.key] }, true);
}
/** المستبعد من الحكم الحالي */
export const excludedHere = () => st.p.ex.filter(k => k.endsWith('.' + st.p.rule));
export function restore() {
  const n = excludedHere().length;
  set({ ex: st.p.ex.filter(k => !k.endsWith('.' + st.p.rule)) }, true);
  return n;
}

/* ---------- الإدراج في الشريحة ---------- */
const COLOR: Record<string, string> = {
  noon: 'yellow',
  meem: 'green',
  more: 'blue',
  madd: 'pink',
  idgh: 'orange',
  hafs: 'purple'
};
export function insert(h: F.Hit) {
  const B = links().tjBridge;
  if (!B || !st.target) return 'افتح شريحة واضغط «أدرج مثالًا» بجانب حقل الآيات أولًا.';
  const r = ref(h.g),
    p = st.p;
  return B.insert({
    k: st.target,
    item: { s: r.s, a: r.a, u: verse(h.g) },
    whole: p.what === 'ayah',
    phrase: st.fin!.phrase(h),
    w: h.w,
    num: p.num,
    append: p.append,
    color: COLOR[F.RULE[h.r].g] || 'yellow',
    name: F.RULE[h.r].t
  });
}
export { AR };
