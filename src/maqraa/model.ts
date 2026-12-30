// المِقرأة: نموذج البيانات، وأسابيع الدوري، وتكوين الأزواج، ونصوص الرسائل. بلا DOM، فيُختبر وحده.
// لا درجات ولا ردود تُحفظ، ولا أرقام هواتف: الرسالة تُنسخ أو تُشارك، ويصل ردّ الولي في الواتساب نفسه.
import { AR } from '../lib/ar';
import { uid } from '../lib/id';
import { iso, dateOf, today, dayText } from '../lib/date';
export { AR, uid, today, dayText };

/** دوري: يلتقي كل طالب بزملائه كلهم أسبوعًا بعد أسبوع. الكبير مع الصغير: بترتيبك، الأقوى مع الأحدث. ثابتة: أنت تحدد الأزواج */
export type Method = 'round' | 'big' | 'fixed';
/** ماذا يسمّع الأقران: المراجعة، أو الجديد، أو الاثنان */
export type What = 'rev' | 'new' | 'both';
/** نصيب الولي في مقرأة البيت */
export type Portion = 'same' | 'half' | 'ayat' | 'listen';
export interface Member {
  id: string;
  name: string;
  /** رقم الطالب في قائمة الطلاب إن رُبط، وإلا '' (فيبقى الاسم هو الصلة كما كان) */
  sid?: string;
}
/** تعديلات أسبوع واحد: الغائبون، وشريك اختاره المعلّم لطالب */
export interface Week {
  absent: string[];
  set: [string, string][];
}
export interface Group {
  id: string;
  name: string;
  method: Method;
  /** بترتيب المعلّم: في «الكبير مع الصغير» الأقوى أولًا */
  members: Member[];
  /** أزواج «ثابتة» */
  fixed: [string, string][];
  /** أزواج تبقى معًا كل أسبوع، ويدور الباقون */
  lock: [string, string][];
  /** أول أسبوع للدوري (أحد) */
  start: string;
  what: What;
  times: number;
  color: string;
  /** تعديلات كل أسبوع بتاريخ أحده */
  wk: Record<string, Week>;
}
export interface Family {
  id: string;
  name: string;
  /** رقم الطالب في قائمة الطلاب إن رُبط، وإلا '' */
  sid?: string;
  /** من يحفظ معه: أبوه، أمه… */
  who: string;
  portion: Portion;
  /** عدد الآيات حين يكون النصيب آيات */
  n: number;
  color: string;
}
export interface Texts {
  rules: string;
  ask: string;
  homeAsk: string;
  /** سطر مقرأة البيت في «رسالة اليوم» */
  homeLine: boolean;
}
export interface Maqraa {
  groups: Group[];
  fams: Family[];
  texts: Texts;
}
/** درس يوم من خطة الطالب */
export interface Item {
  iso: string;
  day: string;
  kind: 'new' | 'rev' | 'other';
  text: string;
}

export const T0: Texts = {
  rules: 'يتصل كل طالب بشريكه في وقت يناسبهما، ويسمّع كل منهما للآخر، وينبّهه إلى خطئه بلطف.',
  ask: 'ردّوا بكلمة «سمّعنا» بعد كل تسميع.',
  homeAsk: 'ردّوا بكلمة «سمّعنا» بعد التسميع.',
  homeLine: false
};
export const METHODS: Record<Method, string> = {
  round: 'دوري',
  big: 'الكبير مع الصغير',
  fixed: 'أزواج ثابتة'
};
export const METHOD_HINT: Record<Method, string> = {
  round: 'يتغير الشريك كل أسبوع بترتيب ثابت، حتى يلتقي كل طالب بزملائه كلهم.',
  big: 'رتّب الطلاب من الأقوى إلى الأحدث، فيكون الأقوى مع الأحدث، ويتغير الشريك كل أسبوع بين النصفين.',
  fixed: 'تختار شريك كل طالب بنفسك، ويبقى معه كل أسبوع.'
};
export const WHATS: Record<What, string> = { rev: 'المراجعة', new: 'الجديد', both: 'الجديد والمراجعة' };
export const PORTIONS: Record<Portion, string> = {
  same: 'الدرس كاملًا',
  half: 'نصف الدرس',
  ayat: 'عدد من الآيات',
  listen: 'الاستماع فقط'
};
export const WHO = ['أبوه', 'أمه', 'أخوه', 'أخته', 'جدّه', 'جدّته'];
export const COLORS = ['emerald', 'sky', 'violet', 'orange', 'fuchsia', 'turq', 'royal', 'crimson', 'sun', 'lime'];

/* ---------- التحقق مما يُقرأ من التخزين ---------- */
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const pairList = (v: unknown, ok: (id: string) => boolean) =>
  arr(v)
    .filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string'))
    .filter(([a, b]) => a !== b && ok(a) && ok(b))
    .map(([a, b]) => [a, b] as [string, string]);
function normGroup(x: unknown, i: number): Group | null {
  if (!x || typeof x !== 'object') return null;
  const g = x as Record<string, unknown>,
    seen = new Set<string>();
  const members = arr(g.members)
    .map(m => (m && typeof m === 'object' ? (m as Record<string, unknown>) : {}))
    .map(m => ({
      id: str(m.id),
      name: str(m.name).replace(/\s+/g, ' ').trim(),
      ...(str(m.sid) ? { sid: str(m.sid) } : {})
    }))
    .filter(m => m.id && m.name && !seen.has(m.id) && (seen.add(m.id), true));
  const has = (id: string) => seen.has(id);
  const wk: Record<string, Week> = {};
  if (g.wk && typeof g.wk === 'object')
    for (const [k, v] of Object.entries(g.wk as Record<string, unknown>)) {
      if (!ISO.test(k) || !v || typeof v !== 'object') continue;
      const w = v as Record<string, unknown>;
      wk[k] = {
        absent: arr(w.absent).filter((a): a is string => typeof a === 'string' && has(a)),
        set: pairList(w.set, has)
      };
    }
  const method = (['round', 'big', 'fixed'] as Method[]).includes(g.method as Method) ? (g.method as Method) : 'round';
  const what = (['rev', 'new', 'both'] as What[]).includes(g.what as What) ? (g.what as What) : 'rev';
  return {
    id: str(g.id) || uid(),
    name: str(g.name).trim() || 'مجموعة ' + AR(i + 1),
    method,
    members,
    fixed: pairList(g.fixed, has),
    lock: pairList(g.lock, has),
    start: ISO.test(str(g.start)) ? weekOf(str(g.start)) : weekOf(today()),
    what,
    times: Math.min(7, Math.max(1, Math.round(Number(g.times)) || 2)),
    color: COLORS.includes(str(g.color)) ? str(g.color) : COLORS[i % COLORS.length],
    wk
  };
}
function normFam(x: unknown, i: number): Family | null {
  if (!x || typeof x !== 'object') return null;
  const f = x as Record<string, unknown>,
    name = str(f.name).replace(/\s+/g, ' ').trim();
  if (!name) return null;
  return {
    id: str(f.id) || uid(),
    name,
    ...(str(f.sid) ? { sid: str(f.sid) } : {}),
    who: str(f.who).trim() || 'أبوه',
    portion: (['same', 'half', 'ayat', 'listen'] as Portion[]).includes(f.portion as Portion)
      ? (f.portion as Portion)
      : 'same',
    n: Math.min(50, Math.max(1, Math.round(Number(f.n)) || 3)),
    color: COLORS.includes(str(f.color)) ? str(f.color) : COLORS[(i + 3) % COLORS.length]
  };
}
export function norm(x: unknown): Maqraa {
  const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {},
    t = o.texts && typeof o.texts === 'object' ? (o.texts as Record<string, unknown>) : {};
  return {
    groups: arr(o.groups)
      .map(normGroup)
      .filter((g): g is Group => !!g),
    fams: arr(o.fams)
      .map(normFam)
      .filter((f): f is Family => !!f),
    texts: {
      rules: str(t.rules, T0.rules),
      ask: str(t.ask, T0.ask),
      homeAsk: str(t.homeAsk, T0.homeAsk),
      homeLine: t.homeLine === true
    }
  };
}

/* ---------- الأسابيع: من الأحد إلى السبت ---------- */
export function addDays(s: string, n: number) {
  const d = dateOf(s) || dateOf(today())!;
  d.setDate(d.getDate() + n);
  return iso(d);
}
/** أحد الأسبوع الذي فيه اليوم */
export const weekOf = (s: string) => addDays(s, -(dateOf(s) || dateOf(today())!).getDay());
/** كم أسبوعًا من أسبوع a إلى أسبوع b */
export const weeksBetween = (a: string, b: string) =>
  Math.round((dateOf(weekOf(b))!.getTime() - dateOf(weekOf(a))!.getTime()) / (7 * 864e5));
/** «من الأحد ١٣ ديسمبر إلى السبت ١٩ ديسمبر» */
export const weekText = (w: string) => 'من ' + dayText(w) + ' إلى ' + dayText(addDays(w, 6));
/** اسم الأسبوع بالنسبة إلى هذا الأسبوع */
export function weekName(w: string) {
  const n = weeksBetween(today(), w);
  return n === 0
    ? 'هذا الأسبوع'
    : n === 1
      ? 'الأسبوع القادم'
      : n === -1
        ? 'الأسبوع الماضي'
        : n > 0
          ? 'بعد ' + (n === 2 ? 'أسبوعين' : AR(n) + ' أسابيع')
          : 'قبل ' + (n === -2 ? 'أسبوعين' : AR(-n) + ' أسابيع');
}

/* ---------- الأزواج ---------- */
/** جولة r من الدوري بطريقة الدائرة: الأول ثابت والباقون يدورون، فلا يتكرر زوج قبل أن تكتمل الدورة. null للعدد الفردي */
export function roundPairs(ids: string[], r: number): [string | null, string | null][] {
  const a: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids],
    n = a.length;
  if (n < 2) return [];
  const rest = a.slice(1),
    k = ((r % (n - 1)) + (n - 1)) % (n - 1),
    rot = [...rest.slice(rest.length - k), ...rest.slice(0, rest.length - k)],
    line = [a[0], ...rot],
    out: [string | null, string | null][] = [];
  for (let i = 0; i < n / 2; i++) out.push([line[i], line[n - 1 - i]]);
  return out;
}
/** كم أسبوعًا تكتمل فيها الدورة */
export const cycleOf = (g: Group) => {
  const n = free(g).length;
  return g.method === 'round'
    ? Math.max(1, n % 2 ? n : n - 1)
    : g.method === 'big'
      ? Math.max(1, Math.floor(n / 2))
      : 1;
};
const lockedIds = (g: Group) => new Set(g.lock.flat());
/** الطلاب الذين يدورون: كلهم إلا المثبَّتين في أزواج */
const free = (g: Group) => g.members.map(m => m.id).filter(id => !lockedIds(g).has(id));
/** المنفردون يُضمّون اثنين اثنين بترتيبهم، ويُضم الأخير إن بقي وحده إلى زوج فيصيرون ثلاثة */
function settle(units: string[][], singles: string[], at: number) {
  for (let i = 0; i + 1 < singles.length; i += 2) units.push([singles[i], singles[i + 1]]);
  if (singles.length % 2) {
    const x = singles[singles.length - 1],
      pairs = units.filter(u => u.length === 2);
    if (pairs.length) pairs[((at % pairs.length) + pairs.length) % pairs.length].push(x);
    else units.push([x]);
  }
  return units;
}
/** أزواج الأسبوع w: مصفوفة من وحدات فيها طالبان، أو ثلاثة، أو طالب واحد إن لم يبق غيره */
export function pairsOf(g: Group, w: string): string[][] {
  const wk = g.wk[w] || { absent: [], set: [] },
    absent = new Set(wk.absent),
    ids = free(g),
    C = cycleOf(g),
    /* رقم الأسبوع في الدورة: فتعود الأزواج كلها كما بدأت بعد تمامها */
    r = ((weeksBetween(g.start, w) % C) + C) % C;
  let units: string[][] = [],
    singles: string[] = [];
  /* ١) الأساس بحسب الطريقة، على الجميع (ومنهم الغائبون) فلا تتغير أزواج الحاضرين بغياب أحد */
  if (g.method === 'round') {
    for (const [a, b] of roundPairs(ids, r))
      if (a && b) units.push([a, b]);
      else singles.push((a || b)!);
  } else if (g.method === 'big') {
    const h = Math.floor(ids.length / 2),
      top = ids.slice(0, h),
      bottom = ids.slice(ids.length - h).reverse();
    top.forEach((a, i) => units.push([a, bottom[(((i + r) % h) + h) % h]]));
    if (ids.length % 2) singles.push(ids[h]);
  } else {
    const used = new Set<string>();
    for (const [a, b] of g.fixed)
      if (ids.includes(a) && ids.includes(b) && !used.has(a) && !used.has(b)) {
        units.push([a, b]);
        used.add(a).add(b);
      }
    singles = ids.filter(id => !used.has(id));
    units = settle(units, singles, 0);
    singles = [];
  }
  /* ٢) المثبَّتون معًا */
  for (const [a, b] of g.lock) units.unshift([a, b]);
  /* ٣) من بقي وحده في الأساس (عدد فردي) */
  if (singles.length) units = settle(units, singles, r);
  /* ٤) الغائبون يخرجون، ومن بقي وحده بعدهم يُضم إلى غيره */
  const left: string[] = [];
  units = units
    .map(u => u.filter(id => !absent.has(id)))
    .filter(u => {
      if (u.length === 1) left.push(u[0]);
      return u.length > 1;
    });
  units = settle(units, left, r);
  /* ٥) شريك اختاره المعلّم لهذا الأسبوع: يتبادل مع شريك الطالب مكانيهما */
  for (const [a, c] of wk.set) {
    const ua = units.find(u => u.includes(a)),
      uc = units.find(u => u.includes(c));
    if (!ua || !uc || ua === uc) continue;
    const b = ua.find(x => x !== a)!;
    ua[ua.indexOf(b)] = c;
    uc[uc.indexOf(c)] = b;
  }
  return units;
}

/* ---------- النصوص ---------- */
/** «أحمد وسالم» و«أحمد وسالم وخالد» */
export const andList = (L: string[]) =>
  L.length < 2 ? L[0] || '' : L.slice(0, -1).join('، ') + ' و' + L[L.length - 1];
export const timesText = (n: number) =>
  n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : n <= 10 ? AR(n) + ' مرات' : AR(n) + ' مرة';
/** ما يسمّعه الطالب: المطلوب، فإن لم يكن في خطته شيء منه فدروس الأسبوع كلها */
export function pick(items: Item[], what: What) {
  const want = what === 'both' ? items : items.filter(x => x.kind === what);
  return { items: want.length ? want : items, fell: !want.length && !!items.length };
}
const NONE: Record<What, string> = { rev: 'مراجعة', new: 'حفظ جديد', both: 'دروس' };
/** عنوان ما يسمّعه الطالب: المطلوب، أو «دروس الأسبوع» إن لم يكن في خطته شيء منه */
export const reciteLabel = (items: Item[], what: What) =>
  pick(items, what).fell ? 'دروس الأسبوع، فليس في خطته ' + NONE[what] : WHATS[what];
const vague: Record<What, string> = {
  rev: 'ما راجعه هذا الأسبوع',
  new: 'ما حفظه هذا الأسبوع',
  both: 'ما حفظه وراجعه هذا الأسبوع'
};
const KIND: Record<Item['kind'], string> = { new: 'حفظ', rev: 'مراجعة', other: '' };
/** في الأسطر حفظ ومراجعة معًا؟ فيُذكر نوع كل سطر */
export const isMixed = (items: Item[]) => items.some(x => x.kind === 'new') && items.some(x => x.kind === 'rev');
/** سطر يوم: «الأحد: من الملك ١ إلى الملك ١٥»، و«الأحد (مراجعة): …» إن اختلطت الأنواع ولم يُسمَّ السطر */
export const dayLine = (x: Item, mixed: boolean) =>
  x.day + (mixed && KIND[x.kind] && !x.text.includes(': ') ? ' (' + KIND[x.kind] + ')' : '') + ': ' + x.text;
/** أسطر ما يسمّعه طالب: «الأحد: من الملك ١ إلى الملك ١٥» */
export function reciteLines(items: Item[], what: What) {
  const p = pick(items, what),
    mixed = isMixed(p.items);
  if (!p.items.length) return [vague[what] + '.'];
  return p.items.map(x => '• ' + dayLine(x, mixed));
}
const nameOf = (g: Group, id: string) => g.members.find(m => m.id === id)?.name || '';
export interface Msg {
  open: string;
  close: string;
}
const join = (L: (string | false | undefined)[]) =>
  L.map(x => String(x || '').trim())
    .filter(Boolean)
    .join('\n');
/** رسالة ولي طالب في مقرأة الأقران */
export function peerText(
  g: Group,
  w: string,
  id: string,
  unit: string[],
  itemsOf: (name: string) => Item[],
  t: Texts,
  m: Msg
) {
  const me = nameOf(g, id),
    others = unit.filter(x => x !== id).map(x => nameOf(g, x)),
    L: string[] = [m.open, 'ولي أمر الطالب ' + me, 'مقرأة الأقران، ' + weekName(w) + ' (' + weekText(w) + '):'];
  if (!others.length) {
    L.push('لا شريك للطالب ' + me + ' في المقرأة هذا الأسبوع، فيسمّع للمعلّم.');
    return join([...L, m.close]);
  }
  L.push(
    others.length === 1
      ? 'شريك ' + me + ' هذا الأسبوع: ' + others[0] + '.'
      : 'شريكا ' + me + ' هذا الأسبوع: ' + andList(others) + '.',
    (others.length === 1 ? 'يسمّع كل منهما للآخر ' : 'يسمّع كل منهم للآخرَين ') + timesText(g.times) + ' هذا الأسبوع.'
  );
  for (const x of [id, ...unit.filter(y => y !== id)]) {
    const n = nameOf(g, x);
    L.push('ما يسمّعه ' + n + ' (' + reciteLabel(itemsOf(n), g.what) + '):', ...reciteLines(itemsOf(n), g.what));
  }
  return join([...L, t.rules, t.ask, m.close]);
}
/** رسالة واحدة لمجموعة أولياء الأمور: الأزواج كلهم */
export function groupText(g: Group, w: string, units: string[][], t: Texts, m: Msg) {
  const L = [m.open, 'مقرأة الأقران: ' + g.name + '، ' + weekName(w) + ' (' + weekText(w) + '):'];
  units.forEach(u => {
    const n = u.map(x => nameOf(g, x));
    L.push('• ' + (n.length === 1 ? n[0] + ': يسمّع للمعلّم' : n[0] + ' مع ' + andList(n.slice(1))));
  });
  const ab = (g.wk[w]?.absent || []).map(x => nameOf(g, x)).filter(Boolean);
  if (ab.length) L.push('غائب هذا الأسبوع: ' + andList(ab) + '.');
  L.push('يسمّع كل طالب لشريكه ' + timesText(g.times) + ' هذا الأسبوع، من ' + WHATS[g.what] + '.');
  return join([...L, t.rules, t.ask, m.close]);
}
/** نص يُرسل مع بطاقة الزوج */
export function pairText(g: Group, w: string, unit: string[], t: Texts, m: Msg) {
  const n = unit.map(x => nameOf(g, x));
  return join([
    m.open,
    'مقرأة الأقران، ' + weekName(w) + ' (' + weekText(w) + '): ' + andList(n) + '.',
    (n.length > 2 ? 'يسمّع كل منهم للآخرَين ' : 'يسمّع كل منهما للآخر ') +
      timesText(g.times) +
      ' هذا الأسبوع، من ' +
      WHATS[g.what] +
      '.',
    t.rules,
    t.ask,
    m.close
  ]);
}
/** من يحفظ مع الطالب، وهل هو مؤنث («أمه»، «أخته»، «جدّته»، «فاطمة») لتصريف الفعل */
export const whoOf = (f: Family) => f.who.trim() || 'وليّه';
const fem = (w: string) => /^\S*(ة|ته)(\s|$)/.test(w) || /^[أا]مّ?ه?(\s|$)/.test(w);
/** نصيب الولي في جملة بضمير الغائب، فتصلح لمن يقرأ الرسالة أيًّا كان: «يحفظ أبوه معه نصف درسه» */
export function portionText(f: Family) {
  const w = whoOf(f),
    v = fem(w) ? 'ت' : 'ي';
  return f.portion === 'listen'
    ? v + 'ستمع ' + w + ' إلى تسميعه'
    : v +
        'حفظ ' +
        w +
        ' معه ' +
        (f.portion === 'same'
          ? 'درسه كاملًا'
          : f.portion === 'half'
            ? 'نصف درسه'
            : (f.n === 1 ? 'آية واحدة' : f.n === 2 ? 'آيتين' : AR(f.n) + (f.n <= 10 ? ' آيات' : ' آية')) + ' من درسه');
}
const portionTail = (f: Family) => (f.portion === 'listen' ? ' كل يوم.' : '، ثم يسمّع كل منهما للآخر.');
/** رسالة مقرأة البيت لأسبوع */
export function homeText(f: Family, w: string, items: Item[], t: Texts, m: Msg) {
  const L: string[] = [
    m.open,
    'ولي أمر الطالب ' + f.name,
    'مقرأة البيت، ' + weekName(w) + ' (' + weekText(w) + '):',
    portionText(f) + portionTail(f)
  ];
  const own = items.filter(x => x.kind !== 'rev');
  const use = own.length ? own : items;
  if (use.length) L.push('دروس ' + f.name + ':', ...use.map(x => '• ' + dayLine(x, isMixed(use))));
  return join([...L, t.homeAsk, m.close]);
}
/** سطر مقرأة البيت في «رسالة اليوم» */
export const dailyLine = (f: Family) => 'مقرأة البيت: ' + portionText(f) + portionTail(f);
