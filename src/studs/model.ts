// الطلاب: قائمة واحدة يستعملها كل التطبيق، ومجموعاتهم، وإسناد خطط «مناهج الحلقة» إليهم.
// دوال خالصة لا تعرف شيئًا عن الصفحة ولا عن الحفظ. بلا درجات ولا متابعة أداء: هذه في نظام المعلّم الآخر.
import { AR, C0 } from '../lib/ar';
import { uid } from '../lib/id';
import { cleanName, nameKey } from '../lib/names';
export { AR, uid };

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
  /** يبدأ من منتصف الخطة: عدد الصفوف المُنجزة قبل بدايته، وأول آية في درس البداية */
  from?: number;
  fromA?: number | null;
  /** دروس فاتته جُمعت مع درس بعدها (صف الفائت، وصف الذي جُمع معه، وأول آية في كل منهما) */
  with?: { i: number; a?: number | null; to: number; toA?: number | null }[];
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
/** طالب مؤرشف: هو وإسناداته كما كانت، ويوم أرشفته (yyyy-mm-dd) */
export interface Arch {
  s: Stud;
  asg: Asg[];
  at: string;
}
export interface Studs {
  v: 1;
  list: Stud[];
  groups: Grp[];
  asg: Asg[];
  /** المؤرشفون: خارج القوائم كلها، ويبقى تاريخهم في الحضور والسرد والمقرأة برقمهم */
  arch: Arch[];
}

export const nStud = (n: number) => C0(n, 'لا طلاب', 'طالب واحد', 'طالبان', 'طلاب', 'طالبًا');
/** «أحمد ومحمد وخالد» */
export const andJoin = (L: string[]) => L.join(' و');
/** بعد حرف جر: «إلى طالبين» */
export const nStudG = (n: number) => (n === 2 ? 'طالبين' : nStud(n));
export const nGroups = (n: number) => C0(n, 'لا مجموعات', 'مجموعة واحدة', 'مجموعتان', 'مجموعات', 'مجموعة');
export const nPlans = (n: number) => C0(n, 'لا خطط', 'خطة واحدة', 'خطتان', 'خطط', 'خطة');

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v : '').slice(0, max);
const iso = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

/** إسنادات صالحة لطلاب معروفين (كما كانت تُنقّى في norm) */
function normAsgs(v: unknown, sids: Set<string>): Asg[] {
  const asg: Asg[] = [];
  for (const a of Array.isArray(v) ? (v as Asg[]) : []) {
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
  return asg;
}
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
  const asg = normAsgs(src.asg, sids);
  /* المؤرشفون: لا يتكرر رقم طالب حاضر، ولا يضيع إسناد مؤرشف */
  const arch: Arch[] = [];
  const seenA = new Set<string>(sids);
  for (const x of Array.isArray(src.arch) ? src.arch : []) {
    const t = x && typeof x === 'object' ? (x as Partial<Arch>) : null,
      st = t && t.s && typeof t.s === 'object' ? t.s : null;
    if (!t || !st || typeof st.id !== 'string' || !str(st.name, 80).trim() || seenA.has(st.id)) continue;
    seenA.add(st.id);
    arch.push({
      s: { id: st.id, name: str(st.name, 80), grp: gids.has(st.grp) ? st.grp : '', add: Number(st.add) || 0 },
      asg: normAsgs(t.asg, new Set([st.id])),
      at: iso(t.at)
    });
  }
  return { v: 1, list, groups, asg, arch };
}

/* ---------- الأسماء ---------- */
export { cleanName, nameKey };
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

/** يؤرشف الطالب: يخرج هو وإسناداته من القوائم إلى الأرشيف كما هي. لا يمسّ شيئًا آخر. false إن لم يوجد */
export function archStud(d: Studs, sid: string, at: string): boolean {
  const s = d.list.find(x => x.id === sid);
  if (!s) return false;
  d.arch.push({ s, asg: d.asg.filter(a => a.sid === sid), at });
  d.asg = d.asg.filter(a => a.sid !== sid);
  d.list = d.list.filter(x => x.id !== sid);
  return true;
}
/** يعيد مؤرشفًا برقمه وإسناداته. يعيد '' إن تمّ، وإلا سببًا بكلام المعلّم (والطالب يبقى في الأرشيف) */
export function restoreStud(d: Studs, sid: string): string {
  const i = d.arch.findIndex(x => x.s.id === sid);
  if (i < 0) return 'لم أجد هذا الطالب في المؤرشفين.';
  const a = d.arch[i];
  if (d.list.some(x => nameKey(x.name) === nameKey(a.s.name)))
    return 'في القائمة طالب باسم ' + a.s.name + ' الآن. غيّر أحد الاسمين ثم أعده.';
  d.arch.splice(i, 1);
  d.list.push(a.s);
  d.asg.push(...a.asg);
  return '';
}
/** يحذف مؤرشفًا نهائيًا. يعيد إسناداته (لتُحذف نسخها الخاصة)، أو null إن لم يوجد */
export function dropArch(d: Studs, sid: string): Asg[] | null {
  const i = d.arch.findIndex(x => x.s.id === sid);
  if (i < 0) return null;
  const gone = d.arch[i].asg;
  d.arch.splice(i, 1);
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
