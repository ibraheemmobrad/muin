// الطلاب: قائمة واحدة يستعملها كل التطبيق، ومجموعاتهم، وإسناد خطط «مناهج الحلقة» إليهم.
// دوال خالصة لا تعرف شيئًا عن الصفحة ولا عن الحفظ. بلا درجات ولا متابعة أداء: هذه في نظام المعلّم الآخر.

export interface Stud {
  id: string;
  name: string;
  /** رقم المجموعة، أو '' */
  grp: string;
  add: number;
}
export interface Grp {
  id: string;
  name: string;
}
/** إجازة أو غياب: من f إلى t (أو يوم واحد) */
export interface OffL {
  f: string;
  t: string;
  w?: number;
}
/** تواريخ خطة الطالب: كما في الخطة نفسها */
export interface Sched {
  start?: string;
  days?: number[];
  cal?: string;
  inCal?: string;
  offL?: OffL[];
  off?: string[];
  end?: string;
  [k: string]: unknown;
}
/** ما يحدث بعد انتهاء الخطة */
export type After = 'none' | 'next' | 'again';
export interface Asg {
  id: string;
  sid: string;
  /** خطة المنهج (null إن حُذفت وبقيت للطالب نسخته الخاصة) */
  pid: string | null;
  /** نسخة الطالب الخاصة إن تغيّرت دروسه عن المنهج */
  own: string | null;
  /** اسم الخطة يوم أُسندت (يُعرض إن حُذفت خطة المنهج) */
  name: string;
  /** تواريخ الطالب ما دامت خطته مرتبطة بالمنهج (النسخة الخاصة تحفظ تواريخها فيها) */
  sched: Sched | null;
  /** آخر موعد إن حُدّد */
  dead: string;
  after: After;
  /** الإسناد الذي جاء هذا بعده (تبدأ الخطة التالية) */
  prev: string | null;
  /** صُنع ما بعده */
  rolled: boolean;
  add: number;
}
export interface Studs {
  v: 1;
  list: Stud[];
  groups: Grp[];
  asg: Asg[];
}

export const AR = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const C0 = (n: number, z: string, one: string, two: string, few: string, many: string) =>
  n === 0 ? z : n === 1 ? one : n === 2 ? two : AR(n) + ' ' + (n <= 10 ? few : many);
export const nStud = (n: number) => C0(n, 'لا طلاب', 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا');
/** «أحمد ومحمد وخالد» */
export const andJoin = (L: string[]) => L.join(' و');
/** بعد حرف جر: «إلى طالبين» */
export const nStudG = (n: number) => (n === 2 ? 'طالبين' : nStud(n));
export const nGroups = (n: number) => C0(n, 'لا مجموعات', 'مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة');
export const nPlans = (n: number) => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة');

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v : '').slice(0, max);
const iso = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export function norm(o: unknown): Studs {
  const src = (o && typeof o === 'object' ? o : {}) as Partial<Studs>;
  const groups: Grp[] = [];
  for (const g of Array.isArray(src.groups) ? src.groups : [])
    if (g && typeof g.id === 'string' && !groups.some(x => x.id === g.id))
      groups.push({ id: g.id, name: str(g.name, 80) });
  const gids = new Set(groups.map(g => g.id));
  const list: Stud[] = [];
  /* طالب بلا اسم (من بيانات تالفة) يُترك: لا يُصنع بلا اسم من الشاشات */
  for (const s of Array.isArray(src.list) ? src.list : [])
    if (s && typeof s.id === 'string' && str(s.name, 80).trim() && !list.some(x => x.id === s.id))
      list.push({
        id: s.id,
        name: str(s.name, 80),
        grp: gids.has(s.grp) ? s.grp : '',
        add: Number(s.add) || 0
      });
  const sids = new Set(list.map(s => s.id));
  const asg: Asg[] = [];
  for (const a of Array.isArray(src.asg) ? src.asg : []) {
    if (!a || typeof a.id !== 'string' || !sids.has(a.sid) || asg.some(x => x.id === a.id)) continue;
    const pid = typeof a.pid === 'string' && a.pid ? a.pid : null,
      own = typeof a.own === 'string' && a.own ? a.own : null;
    if (!pid && !own) continue;
    asg.push({
      id: a.id,
      sid: a.sid,
      pid,
      own,
      name: str(a.name, 160),
      sched: a.sched && typeof a.sched === 'object' ? a.sched : null,
      dead: iso(a.dead),
      after: a.after === 'next' || a.after === 'again' ? a.after : 'none',
      prev: typeof a.prev === 'string' ? a.prev : null,
      rolled: !!a.rolled,
      add: Number(a.add) || 0
    });
  }
  return { v: 1, list, groups, asg };
}

/* ---------- الأسماء ---------- */
/** الاسم كما يُحفظ: بلا مسافات زائدة، وبلا ترقيم في أوله («١- »، «2. »، «• ») */
export const cleanName = (s: string) =>
  s
    .replace(/[\u200e\u200f]/g, '')
    .replace(/^\s*(?:[0-9٠-٩]+\s*[-.)،:]|[-•*–])\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
/** للمقارنة: بلا تشكيل ولا تطويل، والهمزات ألفًا */
export const nameKey = (s: string) =>
  cleanName(s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة(?=\s|$)/g, 'ه');
/** الأسماء من نص: سطر لكل اسم، أو مفصولة بفواصل */
export function parseNames(t: string): string[] {
  const out: string[] = [],
    seen = new Set<string>();
  for (const part of t.split(/[\n\r،,؛;]+/)) {
    const n = cleanName(part);
    if (!n || seen.has(nameKey(n))) continue;
    seen.add(nameKey(n));
    out.push(n);
  }
  return out;
}
export const byName = (d: Studs, name: string) => d.list.find(s => nameKey(s.name) === nameKey(name)) || null;

export function addStuds(d: Studs, names: string[], grp = ''): { added: Stud[]; dup: string[] } {
  const added: Stud[] = [],
    dup: string[] = [];
  for (const n of names) {
    if (byName(d, n)) {
      dup.push(n);
      continue;
    }
    const s: Stud = { id: 's' + uid(), name: n, grp: d.groups.some(g => g.id === grp) ? grp : '', add: Date.now() };
    d.list.push(s);
    added.push(s);
  }
  return { added, dup };
}
/** يعيد سبب التعذّر، أو '' */
export function rename(d: Studs, sid: string, name: string): string {
  const s = d.list.find(x => x.id === sid),
    n = cleanName(name);
  if (!s) return 'الطالب غير موجود.';
  if (!n) return 'اكتب اسم الطالب.';
  const o = byName(d, n);
  if (o && o.id !== sid) return 'في القائمة طالب بهذا الاسم.';
  s.name = n;
  return '';
}
/** يحذف الطالب وإسناداته. يعيد إسناداته المحذوفة (لتُحذف نسخها الخاصة) */
export function delStud(d: Studs, sid: string): Asg[] {
  const gone = d.asg.filter(a => a.sid === sid);
  d.asg = d.asg.filter(a => a.sid !== sid);
  d.list = d.list.filter(s => s.id !== sid);
  return gone;
}

/* ---------- المجموعات ---------- */
export function addGroup(d: Studs, name: string): string {
  const id = 'g' + uid();
  d.groups.push({ id, name: cleanName(name) || 'مجموعة ' + AR(d.groups.length + 1) });
  return id;
}
export function delGroup(d: Studs, gid: string) {
  d.groups = d.groups.filter(g => g.id !== gid);
  for (const s of d.list) if (s.grp === gid) s.grp = '';
}
export const groupName = (d: Studs, gid: string) => d.groups.find(g => g.id === gid)?.name.trim() || '';
const cmp = (a: string, b: string) => a.localeCompare(b, 'ar');
/** الطلاب في مجموعاتهم: المجموعات بأسمائها، ومن بلا مجموعة في الآخر. وفي كل مجموعة بالأسماء */
export function grouped(d: Studs): Array<{ g: Grp | null; list: Stud[] }> {
  const out: Array<{ g: Grp | null; list: Stud[] }> = [];
  for (const g of [...d.groups].sort((a, b) => cmp(a.name, b.name)))
    out.push({ g, list: d.list.filter(s => s.grp === g.id).sort((a, b) => cmp(a.name, b.name)) });
  const none = d.list.filter(s => !s.grp).sort((a, b) => cmp(a.name, b.name));
  if (none.length || !out.length) out.push({ g: null, list: none });
  return out;
}

/* ---------- الإسناد ---------- */
export const asgOf = (d: Studs, sid: string) => d.asg.filter(a => a.sid === sid);
export const asgOfPlan = (d: Studs, pid: string) => d.asg.filter(a => a.pid === pid);
export function addAsg(
  d: Studs,
  o: { sid: string; pid: string; name: string; sched: Sched; dead?: string; after?: After; prev?: string | null }
): Asg {
  const a: Asg = {
    id: 'a' + uid(),
    sid: o.sid,
    pid: o.pid,
    own: null,
    name: o.name,
    sched: o.sched,
    dead: o.dead || '',
    after: o.after || 'none',
    prev: o.prev || null,
    rolled: false,
    add: Date.now()
  };
  d.asg.push(a);
  return a;
}
export function removeAsg(d: Studs, id: string): Asg | null {
  const a = d.asg.find(x => x.id === id) || null;
  if (a) d.asg = d.asg.filter(x => x.id !== id);
  return a;
}
/** حُذفت خطة المنهج: يُزال إسنادها المرتبط، ومن له نسخة خاصة تبقى له بلا منهج */
export function dropPlan(d: Studs, pid: string, name: string): { removed: Asg[]; kept: Asg[] } {
  const removed = d.asg.filter(a => a.pid === pid && !a.own),
    kept = d.asg.filter(a => a.pid === pid && a.own);
  d.asg = d.asg.filter(a => !(a.pid === pid && !a.own));
  for (const a of kept) {
    a.pid = null;
    a.name = name || a.name;
  }
  return { removed, kept };
}
